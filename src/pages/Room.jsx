import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  EyeOff,
  FolderPlus,
  KeyRound,
  Loader2,
  Lock,
  LockOpen,
  Moon,
  Plus,
  Shield,
  Sun,
  Trash2,
  X,
} from 'lucide-react'
import DropZone from '../components/DropZone'
import FileList from '../components/FileList'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import {
  addRecentRoom,
  formatBytes,
  getOwnerToken,
  getRoomPassword,
  joinFolderPath,
  normalizeFolderPath,
  normalizeRoomId,
  removeOwnerToken,
  removeRecentRoom,
  removeRoomPassword,
  sanitizeFileName,
  saveOwnerToken,
  saveRoomPassword,
} from '../lib/roomUtils'
import { useTheme } from '../lib/useTheme'

const BUCKET_NAME = 'room-files'

function BrandMark() {
  return (
    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0061FF] text-white shadow-[0_1px_2px_rgba(0,97,255,0.28)]">
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M21 8.5L12 3L3 8.5L12 14L21 8.5Z" strokeLinejoin="round" />
        <path d="M3 15.5L12 21L21 15.5" strokeLinejoin="round" />
        <path d="M3 12L12 17.5L21 12" strokeLinejoin="round" />
      </svg>
    </div>
  )
}

export default function Room() {
  const { roomId: rawRoomId = '' } = useParams()
  const roomId = normalizeRoomId(rawRoomId)
  return <RoomView key={roomId} roomId={roomId} />
}

function RoomView({ roomId }) {
  const navigate = useNavigate()
  const { dark, toggleTheme } = useTheme()
  const channelRef = useRef(null)

  const [roomExists, setRoomExists] = useState(null) // null = loading
  const [roomDeletedLive, setRoomDeletedLive] = useState(false)
  const [isOwner, setIsOwner] = useState(false)
  const [isLocked, setIsLocked] = useState(false)
  const [hasAccess, setHasAccess] = useState(false)

  // Unlock form state (for guests entering a locked room)
  const [unlockInput, setUnlockInput] = useState('')
  const [showUnlockPwd, setShowUnlockPwd] = useState(false)
  const [unlocking, setUnlocking] = useState(false)
  const [unlockError, setUnlockError] = useState('')

  // Author password management modal
  const [pwdModalOpen, setPwdModalOpen] = useState(false)
  const [newPwdInput, setNewPwdInput] = useState('')
  const [showNewPwd, setShowNewPwd] = useState(false)
  const [savingPwd, setSavingPwd] = useState(false)

  // Create-room-here optional password
  const [createPwdInput, setCreatePwdInput] = useState('')
  const [showCreatePwd, setShowCreatePwd] = useState(false)

  const [files, setFiles] = useState([])
  const [extraFolders, setExtraFolders] = useState([])
  const [currentFolder, setCurrentFolder] = useState('/')
  const [searchQuery, setSearchQuery] = useState('')
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [uploading, setUploading] = useState(false)
  const [progressText, setProgressText] = useState('')
  const [deletingId, setDeletingId] = useState(null)
  const [confirmDeleteRoom, setConfirmDeleteRoom] = useState(false)
  const [deletingRoom, setDeletingRoom] = useState(false)
  const [copied, setCopied] = useState(false)
  const [creatingRoom, setCreatingRoom] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)

  const totalBytes = useMemo(
    () => files.reduce((sum, f) => sum + Number(f.size_bytes || 0), 0),
    [files]
  )

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(timer)
  }, [toast])

  const fetchFilesSecurely = useCallback(async () => {
    const token = getOwnerToken(roomId)
    const savedPwd = getRoomPassword(roomId)
    const { data, error: filesError } = await supabase.rpc('get_room_files', {
      p_room_id: roomId,
      p_password: savedPwd || null,
      p_owner_token: token || null,
    })
    if (filesError) throw filesError
    return data || []
  }, [roomId])

  const fetchRoomData = useCallback(async () => {
    const { data: infoRows, error: roomError } = await supabase.rpc('get_room_info', {
      p_room_id: roomId,
    })

    if (roomError) throw roomError

    const info = Array.isArray(infoRows) ? infoRows[0] : infoRows
    if (!info) {
      return {
        exists: false,
        isLocked: false,
        isOwner: false,
        hasAccess: false,
        files: [],
      }
    }

    addRecentRoom(roomId)

    const token = getOwnerToken(roomId)
    let ownerCheck = false
    if (token) {
      const { data, error: rpcError } = await supabase.rpc('is_room_owner', {
        p_room_id: roomId,
        p_owner_token: token,
      })
      if (!rpcError) ownerCheck = Boolean(data)
    }

    const locked = Boolean(info.is_locked)
    const savedPwd = getRoomPassword(roomId)

    if (!locked || ownerCheck || savedPwd) {
      try {
        const fileRows = await fetchFilesSecurely()
        return {
          exists: true,
          isLocked: locked,
          isOwner: ownerCheck,
          hasAccess: true,
          files: fileRows,
        }
      } catch {
        removeRoomPassword(roomId)
        return {
          exists: true,
          isLocked: locked,
          isOwner: ownerCheck,
          hasAccess: false,
          files: [],
        }
      }
    }

    return {
      exists: true,
      isLocked: true,
      isOwner: false,
      hasAccess: false,
      files: [],
    }
  }, [roomId, fetchFilesSecurely])

  const applyRoomState = useCallback((result) => {
    setRoomExists(result.exists)
    setIsLocked(result.isLocked)
    setIsOwner(result.isOwner)
    setHasAccess(result.hasAccess)
    setFiles(result.files)
  }, [])

  const loadRoom = useCallback(async () => {
    if (!isSupabaseConfigured || !roomId) return
    setError('')
    setRoomExists(null)
    setRoomDeletedLive(false)

    try {
      const result = await fetchRoomData()
      applyRoomState(result)
    } catch (err) {
      setError(err.message || 'Failed to load room. Check your Supabase setup.')
      setRoomExists(false)
    }
  }, [roomId, fetchRoomData, applyRoomState])

  useEffect(() => {
    if (!isSupabaseConfigured || !roomId) return
    let cancelled = false
    fetchRoomData()
      .then((result) => {
        if (cancelled) return
        applyRoomState(result)
      })
      .catch((err) => {
        if (cancelled) return
        setError(err.message || 'Failed to load room. Check your Supabase setup.')
        setRoomExists(false)
      })
    return () => {
      cancelled = true
    }
  }, [roomId, fetchRoomData, applyRoomState])

  // Realtime sync
  useEffect(() => {
    if (!isSupabaseConfigured || !roomId || !roomExists) return

    const channel = supabase
      .channel(`room-live-${roomId}`)
      .on('broadcast', { event: 'files_changed' }, async () => {
        if (!hasAccess) return
        try {
          const updated = await fetchFilesSecurely()
          setFiles(updated)
        } catch {
          removeRoomPassword(roomId)
          setHasAccess(false)
          setIsLocked(true)
          setFiles([])
        }
      })
      .on('broadcast', { event: 'room_lock_changed' }, async ({ payload }) => {
        const nextLocked = Boolean(payload?.isLocked)
        setIsLocked(nextLocked)

        if (isOwner) return

        if (nextLocked) {
          removeRoomPassword(roomId)
          setHasAccess(false)
          setFiles([])
          showToast('Author updated the room password. Unlock to continue.', 'error')
        } else {
          try {
            const updated = await fetchFilesSecurely()
            setHasAccess(true)
            setFiles(updated)
            showToast('Author unlocked this room.')
          } catch {
            // Keep locked state if fetch fails
          }
        }
      })
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'rooms',
          filter: `id=eq.${roomId}`,
        },
        () => {
          removeRoomPassword(roomId)
          removeRecentRoom(roomId)
          setRoomDeletedLive(true)
          setRoomExists(false)
          setHasAccess(false)
          setFiles([])
          setIsOwner(false)
        }
      )
      .subscribe()

    channelRef.current = channel

    return () => {
      channelRef.current = null
      supabase.removeChannel(channel)
    }
  }, [roomId, roomExists, hasAccess, isOwner, fetchFilesSecurely, showToast])

  const broadcastFilesChanged = () => {
    channelRef.current?.send({
      type: 'broadcast',
      event: 'files_changed',
      payload: {},
    })
  }

  const broadcastLockChanged = (lockedState) => {
    channelRef.current?.send({
      type: 'broadcast',
      event: 'room_lock_changed',
      payload: { isLocked: lockedState },
    })
  }

  const handleCreateRoomHere = async (e) => {
    if (e) e.preventDefault()
    if (!isSupabaseConfigured || !roomId) return
    setCreatingRoom(true)
    setError('')
    try {
      const token = crypto.randomUUID()
      const trimmedPwd = createPwdInput.trim()
      const { data: created, error: createError } = await supabase.rpc('create_room', {
        p_room_id: roomId,
        p_owner_token: token,
        p_password: trimmedPwd || null,
      })

      if (createError) throw createError
      if (created) saveOwnerToken(roomId, token)
      setCreatePwdInput('')
      await loadRoom()
      showToast(trimmedPwd ? `Locked room /${roomId} created` : `Room /${roomId} created`)
    } catch (err) {
      setError(err.message || 'Could not create room.')
    } finally {
      setCreatingRoom(false)
    }
  }

  const handleUnlockRoom = async (e) => {
    e.preventDefault()
    setUnlockError('')

    const candidate = unlockInput.trim()
    if (!candidate) {
      setUnlockError('Enter the room password.')
      return
    }

    setUnlocking(true)
    try {
      const { data: valid, error: verifyError } = await supabase.rpc('verify_room_password', {
        p_room_id: roomId,
        p_password: candidate,
      })

      if (verifyError) throw verifyError

      if (!valid) {
        setUnlockError('Incorrect password. Try again.')
        return
      }

      saveRoomPassword(roomId, candidate)
      const fileRows = await fetchFilesSecurely()
      setFiles(fileRows)
      setHasAccess(true)
      setUnlockInput('')
      showToast('Room unlocked')
    } catch (err) {
      setUnlockError(err.message || 'Could not verify password.')
    } finally {
      setUnlocking(false)
    }
  }

  const handleSavePassword = async (e) => {
    e.preventDefault()
    const token = getOwnerToken(roomId)
    if (!token) return

    const nextPwd = newPwdInput.trim()
    if (!nextPwd) {
      showToast('Enter a password or click Remove password.', 'error')
      return
    }

    setSavingPwd(true)
    try {
      const { error: rpcError } = await supabase.rpc('set_room_password_with_token', {
        p_room_id: roomId,
        p_owner_token: token,
        p_password: nextPwd,
      })
      if (rpcError) throw rpcError

      setIsLocked(true)
      setNewPwdInput('')
      setPwdModalOpen(false)
      broadcastLockChanged(true)
      showToast('Room password updated')
    } catch (err) {
      showToast(err.message || 'Could not update password.', 'error')
    } finally {
      setSavingPwd(false)
    }
  }

  const handleRemovePassword = async () => {
    const token = getOwnerToken(roomId)
    if (!token) return

    setSavingPwd(true)
    try {
      const { error: rpcError } = await supabase.rpc('set_room_password_with_token', {
        p_room_id: roomId,
        p_owner_token: token,
        p_password: null,
      })
      if (rpcError) throw rpcError

      setIsLocked(false)
      setNewPwdInput('')
      setPwdModalOpen(false)
      broadcastLockChanged(false)
      showToast('Password removed — room is now open')
    } catch (err) {
      showToast(err.message || 'Could not remove password.', 'error')
    } finally {
      setSavingPwd(false)
    }
  }

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}/${roomId}`
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      showToast('Link copied to clipboard')
      setTimeout(() => setCopied(false), 1800)
    } catch {
      showToast(`Copy link: ${shareUrl}`, 'error')
    }
  }

  const handleCreateFolder = (e) => {
    e.preventDefault()
    const cleaned = newFolderName.trim().replace(/[\\/]+/g, '-')
    if (!cleaned) return
    const nextPath = joinFolderPath(currentFolder, cleaned)
    setExtraFolders((prev) => (prev.includes(nextPath) ? prev : [...prev, nextPath]))
    setNewFolderName('')
    setCreatingFolder(false)
    setCurrentFolder(nextPath)
    showToast(`Opened folder "${cleaned}" — upload a file to persist it`)
  }

  const handleFilesSelected = async (selectedFiles) => {
    if (!isSupabaseConfigured || !roomId || !selectedFiles.length) return
    setUploading(true)
    setError('')

    let uploadedCount = 0
    const failures = []
    const token = getOwnerToken(roomId)
    const savedPwd = getRoomPassword(roomId)

    try {
      for (let i = 0; i < selectedFiles.length; i += 1) {
        const file = selectedFiles[i]
        setProgressText(`Uploading ${i + 1} of ${selectedFiles.length}: ${file.name}`)

        let targetFolder = normalizeFolderPath(currentFolder)
        if (file.webkitRelativePath) {
          const parts = file.webkitRelativePath.split('/').filter(Boolean)
          parts.pop()
          if (parts.length > 0) {
            targetFolder = normalizeFolderPath(`${targetFolder}${parts.join('/')}/`)
          }
        }

        const uniquePrefix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
        const storagePath = `${roomId}/${uniquePrefix}_${sanitizeFileName(file.name)}`

        const { error: uploadError } = await supabase.storage
          .from(BUCKET_NAME)
          .upload(storagePath, file, {
            cacheControl: '3600',
            upsert: false,
            contentType: file.type || 'application/octet-stream',
          })

        if (uploadError) {
          console.error('Storage upload error:', uploadError)
          failures.push(`${file.name} (${uploadError.message || 'storage upload failed'})`)
          continue
        }

        const { data: urlData } = supabase.storage.from(BUCKET_NAME).getPublicUrl(storagePath)

        const { data: inserted, error: insertError } = await supabase.rpc('add_file_to_room', {
          p_room_id: roomId,
          p_file_name: file.name,
          p_storage_path: storagePath,
          p_file_url: urlData.publicUrl,
          p_folder_path: targetFolder,
          p_size_bytes: file.size || 0,
          p_mime_type: file.type || 'application/octet-stream',
          p_password: savedPwd || null,
          p_owner_token: token || null,
        })

        if (insertError) {
          console.error('Database insert error:', insertError)
          await supabase.storage.from(BUCKET_NAME).remove([storagePath])
          if (insertError.message?.toLowerCase().includes('password')) {
            removeRoomPassword(roomId)
            setHasAccess(false)
            setIsLocked(true)
            setFiles([])
            showToast('Room password changed — unlock again.', 'error')
            return
          }
          failures.push(`${file.name} (${insertError.message || 'database save failed'})`)
          continue
        }

        uploadedCount += 1
        setFiles((prev) => {
          if (prev.some((f) => f.id === inserted.id)) return prev
          return [inserted, ...prev]
        })
      }

      if (uploadedCount > 0) {
        broadcastFilesChanged()
        showToast(`Uploaded ${uploadedCount} ${uploadedCount === 1 ? 'file' : 'files'}`)
      }
      if (failures.length > 0) {
        setError(`Failed to upload: ${failures.join('; ')}`)
      }
    } finally {
      setUploading(false)
      setProgressText('')
    }
  }

  const handleDeleteFile = async (file) => {
    const token = getOwnerToken(roomId)
    if (!token) {
      showToast('Only the room author can delete files.', 'error')
      return
    }

    setDeletingId(file.id)
    setError('')
    try {
      const { data: storagePath, error: rpcError } = await supabase.rpc(
        'delete_file_with_token',
        {
          p_file_id: file.id,
          p_owner_token: token,
        }
      )

      if (rpcError) throw rpcError

      if (storagePath) {
        await supabase.storage.from(BUCKET_NAME).remove([storagePath])
      }

      setFiles((prev) => prev.filter((f) => f.id !== file.id))
      broadcastFilesChanged()
      showToast(`Deleted "${file.file_name}"`)
    } catch (err) {
      showToast(err.message || 'Could not delete file.', 'error')
    } finally {
      setDeletingId(null)
    }
  }

  const handleDeleteRoom = async () => {
    const token = getOwnerToken(roomId)
    if (!token) return

    setDeletingRoom(true)
    setError('')
    try {
      const { data: storagePaths, error: rpcError } = await supabase.rpc(
        'delete_room_with_token',
        {
          p_room_id: roomId,
          p_owner_token: token,
        }
      )

      if (rpcError) throw rpcError

      if (Array.isArray(storagePaths) && storagePaths.length > 0) {
        await supabase.storage.from(BUCKET_NAME).remove(storagePaths)
      }

      removeOwnerToken(roomId)
      removeRoomPassword(roomId)
      removeRecentRoom(roomId)
      setConfirmDeleteRoom(false)
      navigate('/')
    } catch (err) {
      showToast(err.message || 'Could not delete room.', 'error')
    } finally {
      setDeletingRoom(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f8fa] text-[#101828] dark:bg-[#0d1117] dark:text-[#e6edf3]">
      {/* Slim workspace header */}
      <header className="sticky top-0 z-30 border-b border-[#e4e7ec] bg-white/95 backdrop-blur dark:border-[#30363d] dark:bg-[#161b22]/95">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-5">
          {/* Left: brand + room path */}
          <div className="flex min-w-0 items-center gap-2">
            <Link to="/" className="flex shrink-0 items-center gap-2 hover:opacity-90">
              <BrandMark />
              <span className="hidden text-sm font-semibold tracking-tight sm:inline">
                DropBoxy
              </span>
            </Link>

            <span className="text-[#d0d5dd] dark:text-[#484f58]">/</span>

            <div className="flex min-w-0 items-center gap-1.5">
              {isLocked && <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />}
              <span className="truncate font-mono text-sm font-medium text-[#101828] dark:text-[#e6edf3]">
                {roomId || 'invalid'}
              </span>
            </div>

            {roomExists && (
              <button
                type="button"
                onClick={handleCopyLink}
                className="ml-1 hidden cursor-pointer items-center gap-1 rounded-md border border-[#e4e7ec] bg-[#f9fafb] px-2 py-1 text-[11px] font-medium text-[#475467] transition hover:border-[#d0d5dd] hover:bg-[#f2f4f7] sm:inline-flex dark:border-[#30363d] dark:bg-[#21262d] dark:text-[#c9d1d9] dark:hover:bg-[#30363d]"
                title="Copy shareable room link"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy link
                  </>
                )}
              </button>
            )}
          </div>

          {/* Right: role + author controls + theme */}
          <div className="flex shrink-0 items-center gap-2">
            {roomExists && (
              <span
                className={`hidden items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium md:inline-flex ${
                  isOwner
                    ? 'border-[#d0d5dd] bg-[#f9fafb] text-[#344054] dark:border-[#30363d] dark:bg-[#21262d] dark:text-[#e6edf3]'
                    : 'border-[#e4e7ec] bg-white text-[#667085] dark:border-[#30363d] dark:bg-transparent dark:text-[#8b949e]'
                }`}
              >
                {isOwner && <Shield className="h-3 w-3 text-[#0061FF] dark:text-blue-400" />}
                {isOwner ? 'Author' : 'Guest'}
              </span>
            )}

            {roomExists && isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setNewPwdInput('')
                    setShowNewPwd(false)
                    setPwdModalOpen(true)
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs font-medium text-[#344054] shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition hover:bg-[#f9fafb] dark:border-[#30363d] dark:bg-[#21262d] dark:text-[#c9d1d9] dark:hover:bg-[#30363d]"
                  title="Manage room password"
                >
                  {isLocked ? (
                    <Lock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  ) : (
                    <KeyRound className="h-3.5 w-3.5 text-[#667085] dark:text-[#8b949e]" />
                  )}
                  <span className="hidden sm:inline">{isLocked ? 'Locked' : 'Password'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmDeleteRoom(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:border-red-900/60 dark:bg-[#21262d] dark:text-red-400 dark:hover:bg-red-950/40"
                  title="Delete room"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Delete</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="cursor-pointer rounded-md border border-[#e4e7ec] bg-white p-1.5 text-[#475467] transition hover:bg-[#f2f4f7] dark:border-[#30363d] dark:bg-[#21262d] dark:text-[#8b949e] dark:hover:bg-[#30363d] dark:hover:text-[#e6edf3]"
              aria-label="Toggle color theme"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-5 py-6">
        {!isSupabaseConfigured ? (
          <div className="mx-auto mt-10 max-w-md rounded-xl border border-amber-200 bg-amber-50 p-6 text-center dark:border-amber-900/60 dark:bg-amber-950/30">
            <AlertCircle className="mx-auto h-7 w-7 text-amber-600 dark:text-amber-400" />
            <h1 className="mt-3 text-base font-semibold text-amber-900 dark:text-amber-100">
              Supabase setup required
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-amber-800 dark:text-amber-200/80">
              Run <code className="font-mono font-medium">supabase/schema.sql</code> in Supabase SQL
              Editor, paste your credentials into <code className="font-mono font-medium">.env</code>,
              and restart <code className="font-mono font-medium">npm run dev</code>.
            </p>
          </div>
        ) : !roomId ? (
          <div className="mx-auto mt-10 max-w-sm rounded-xl border border-[#e4e7ec] bg-white p-6 text-center dark:border-[#30363d] dark:bg-[#161b22]">
            <p className="text-sm font-medium">Invalid room URL.</p>
            <Link
              to="/"
              className="mt-4 inline-flex items-center rounded-lg bg-[#0061FF] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0052d6]"
            >
              Back to home
            </Link>
          </div>
        ) : roomExists === null ? (
          <div className="flex flex-col items-center justify-center py-24 text-[#667085] dark:text-[#8b949e]">
            <Loader2 className="h-6 w-6 animate-spin text-[#0061FF]" />
            <p className="mt-2.5 text-xs font-medium">Loading /{roomId}...</p>
          </div>
        ) : roomExists === false ? (
          <form
            onSubmit={handleCreateRoomHere}
            className="mx-auto mt-10 max-w-md rounded-xl border border-[#e4e7ec] bg-white p-6 shadow-[0_1px_3px_rgba(16,24,40,0.06)] dark:border-[#30363d] dark:bg-[#161b22] dark:shadow-none"
          >
            <BrandMark />
            <h1 className="mt-4 text-lg font-semibold text-[#101828] dark:text-[#e6edf3]">
              {roomDeletedLive
                ? `Room /${roomId} was deleted`
                : `Create room /${roomId}`}
            </h1>
            <p className="mt-1 text-sm text-[#475467] dark:text-[#8b949e]">
              {roomDeletedLive
                ? 'The author closed this room. You can recreate it below.'
                : 'This room does not exist yet. Create it to become the author and start sharing.'}
            </p>

            <div className="mt-5">
              <label className="mb-1.5 block text-xs font-medium text-[#344054] dark:text-[#c9d1d9]">
                Password <span className="font-normal text-[#98a2b3]">(optional)</span>
              </label>
              <div className="flex items-center rounded-lg border border-[#d0d5dd] bg-white px-2.5 focus-within:border-[#0061FF] focus-within:ring-2 focus-within:ring-[#0061FF]/15 dark:border-[#30363d] dark:bg-[#0d1117]">
                <Lock className="h-3.5 w-3.5 shrink-0 text-[#98a2b3]" />
                <input
                  type={showCreatePwd ? 'text' : 'password'}
                  value={createPwdInput}
                  onChange={(e) => setCreatePwdInput(e.target.value)}
                  placeholder="Leave blank for open access"
                  className="w-full bg-transparent px-2 py-2 text-sm outline-none placeholder:text-[#98a2b3]"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowCreatePwd((prev) => !prev)}
                  className="cursor-pointer rounded p-1 text-[#98a2b3] hover:text-[#475467] dark:hover:text-[#e6edf3]"
                >
                  {showCreatePwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            {error && <p className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}

            <div className="mt-5 flex items-center justify-end gap-2">
              <Link
                to="/"
                className="rounded-lg border border-[#d0d5dd] px-3.5 py-2 text-xs font-medium text-[#344054] hover:bg-[#f9fafb] dark:border-[#30363d] dark:text-[#c9d1d9] dark:hover:bg-[#21262d]"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={creatingRoom}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0061FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0052d6] disabled:opacity-50"
              >
                {creatingRoom && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Create room
              </button>
            </div>
          </form>
        ) : !hasAccess ? (
          <form
            onSubmit={handleUnlockRoom}
            className="mx-auto mt-10 max-w-sm rounded-xl border border-[#e4e7ec] bg-white p-6 shadow-[0_1px_3px_rgba(16,24,40,0.06)] dark:border-[#30363d] dark:bg-[#161b22] dark:shadow-none"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-400">
              <Lock className="h-5 w-5" />
            </div>
            <h1 className="mt-4 text-base font-semibold text-[#101828] dark:text-[#e6edf3]">
              Password required
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#475467] dark:text-[#8b949e]">
              <code className="font-mono font-medium text-[#344054] dark:text-[#c9d1d9]">
                /{roomId}
              </code>{' '}
              is protected by its author. Enter the password to view and upload files.
            </p>

            <div className="mt-5 flex items-center rounded-lg border border-[#d0d5dd] bg-white px-2.5 focus-within:border-[#0061FF] focus-within:ring-2 focus-within:ring-[#0061FF]/15 dark:border-[#30363d] dark:bg-[#0d1117]">
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#98a2b3]" />
              <input
                type={showUnlockPwd ? 'text' : 'password'}
                value={unlockInput}
                onChange={(e) => {
                  setUnlockInput(e.target.value)
                  if (unlockError) setUnlockError('')
                }}
                placeholder="Room password"
                className="w-full bg-transparent px-2 py-2.5 text-sm outline-none placeholder:text-[#98a2b3]"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowUnlockPwd((prev) => !prev)}
                className="cursor-pointer rounded p-1 text-[#98a2b3] hover:text-[#475467] dark:hover:text-[#e6edf3]"
              >
                {showUnlockPwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>

            {unlockError && (
              <p className="mt-2.5 text-xs font-medium text-red-600 dark:text-red-400">
                {unlockError}
              </p>
            )}

            <button
              type="submit"
              disabled={unlocking}
              className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#0061FF] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#0052d6] disabled:opacity-50"
            >
              {unlocking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <LockOpen className="h-4 w-4" />
                  Unlock room
                </>
              )}
            </button>
          </form>
        ) : (
          <>
            {error && (
              <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="break-words">{error}</span>
              </div>
            )}

            {/* Meta bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[#667085] dark:text-[#8b949e]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Live
                </span>
                <span>·</span>
                <span className="tabular-nums">
                  {files.length} {files.length === 1 ? 'file' : 'files'}
                </span>
                {files.length > 0 && (
                  <>
                    <span>·</span>
                    <span className="tabular-nums">{formatBytes(totalBytes)}</span>
                  </>
                )}
                {isLocked && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                      <Lock className="h-3 w-3" />
                      Password on
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#f9fafb] sm:hidden dark:border-[#30363d] dark:bg-[#21262d] dark:text-[#c9d1d9]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Share'}
                </button>

                {creatingFolder ? (
                  <form onSubmit={handleCreateFolder} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder="Folder name"
                      className="w-36 rounded-md border border-[#d0d5dd] bg-white px-2.5 py-1 text-xs outline-none focus:border-[#0061FF] dark:border-[#30363d] dark:bg-[#0d1117]"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-[#0061FF] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#0052d6]"
                    >
                      <Plus className="h-3 w-3" />
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCreatingFolder(false)
                        setNewFolderName('')
                      }}
                      className="cursor-pointer rounded-md p-1 text-[#667085] hover:bg-[#e4e7ec] dark:hover:bg-[#21262d]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCreatingFolder(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs font-medium text-[#344054] shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition hover:bg-[#f9fafb] dark:border-[#30363d] dark:bg-[#21262d] dark:text-[#c9d1d9] dark:hover:bg-[#30363d]"
                  >
                    <FolderPlus className="h-3.5 w-3.5 text-[#0061FF] dark:text-blue-400" />
                    New folder
                  </button>
                )}
              </div>
            </div>

            {/* Compact bar when files exist, spacious dropzone when empty */}
            <DropZone
              currentFolder={currentFolder}
              compact={files.length > 0}
              disabled={!roomExists}
              uploading={uploading}
              progressText={progressText}
              onFilesSelected={handleFilesSelected}
            />

            <FileList
              files={files}
              extraFolders={extraFolders}
              currentFolder={currentFolder}
              onNavigateFolder={setCurrentFolder}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              isOwner={isOwner}
              deletingId={deletingId}
              onDeleteFile={handleDeleteFile}
            />
          </>
        )}
      </main>

      {/* Author Password Management Modal */}
      {pwdModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => !savingPwd && setPwdModalOpen(false)}
        >
          <form
            onSubmit={handleSavePassword}
            className="w-full max-w-sm rounded-xl border border-[#e4e7ec] bg-white p-5 shadow-2xl dark:border-[#30363d] dark:bg-[#161b22]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#101828] dark:text-[#e6edf3]">
                  {isLocked ? 'Room password' : 'Protect room with a password'}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#667085] dark:text-[#8b949e]">
                  Only you can change or remove it. As the author, you bypass the lock in this
                  browser.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPwdModalOpen(false)}
                className="cursor-pointer rounded p-1 text-[#98a2b3] hover:bg-[#f2f4f7] hover:text-[#344054] dark:hover:bg-[#21262d] dark:hover:text-[#e6edf3]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex items-center rounded-lg border border-[#d0d5dd] bg-white px-2.5 focus-within:border-[#0061FF] focus-within:ring-2 focus-within:ring-[#0061FF]/15 dark:border-[#30363d] dark:bg-[#0d1117]">
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#98a2b3]" />
              <input
                type={showNewPwd ? 'text' : 'password'}
                value={newPwdInput}
                onChange={(e) => setNewPwdInput(e.target.value)}
                placeholder={isLocked ? 'New password' : 'Create password'}
                className="w-full bg-transparent px-2 py-2 text-sm outline-none placeholder:text-[#98a2b3]"
                autoFocus
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowNewPwd((prev) => !prev)}
                className="cursor-pointer rounded p-1 text-[#98a2b3] hover:text-[#475467] dark:hover:text-[#e6edf3]"
              >
                {showNewPwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>

            <div className="mt-5 flex items-center justify-between gap-2">
              {isLocked ? (
                <button
                  type="button"
                  disabled={savingPwd}
                  onClick={handleRemovePassword}
                  className="cursor-pointer text-xs font-medium text-red-600 hover:underline disabled:opacity-50 dark:text-red-400"
                >
                  Remove password
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingPwd}
                  onClick={() => setPwdModalOpen(false)}
                  className="cursor-pointer rounded-md border border-[#d0d5dd] px-3 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#f9fafb] dark:border-[#30363d] dark:text-[#c9d1d9] dark:hover:bg-[#21262d]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#0061FF] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0052d6] disabled:opacity-50"
                >
                  {savingPwd && <Loader2 className="h-3 w-3 animate-spin" />}
                  Save
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Delete Room Confirmation Modal */}
      {confirmDeleteRoom && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => !deletingRoom && setConfirmDeleteRoom(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-[#e4e7ec] bg-white p-5 shadow-2xl dark:border-[#30363d] dark:bg-[#161b22]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-sm font-semibold text-[#101828] dark:text-[#e6edf3]">
              Delete room /{roomId}?
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#667085] dark:text-[#8b949e]">
              All {files.length} {files.length === 1 ? 'file' : 'files'} in this room will be
              permanently removed for everyone with the link.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingRoom}
                onClick={() => setConfirmDeleteRoom(false)}
                className="cursor-pointer rounded-md border border-[#d0d5dd] px-3 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#f9fafb] dark:border-[#30363d] dark:text-[#c9d1d9] dark:hover:bg-[#21262d]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingRoom}
                onClick={handleDeleteRoom}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deletingRoom && <Loader2 className="h-3 w-3 animate-spin" />}
                Delete permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle bottom toast */}
      {toast && (
        <div
          className={`fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg border px-3.5 py-2 text-xs font-medium shadow-lg ${
            toast.type === 'error'
              ? 'border-red-800 bg-red-950 text-red-100'
              : 'border-[#30363d] bg-[#161b22] text-[#e6edf3]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  )
}
