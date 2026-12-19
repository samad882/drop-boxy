import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Eye,
  EyeOff,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  Loader2,
  Lock,
  Moon,
  Shuffle,
  Sun,
} from 'lucide-react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import {
  addRecentRoom,
  generateRoomCode,
  getRecentRooms,
  normalizeRoomId,
  saveOwnerToken,
} from '../lib/roomUtils'
import { useTheme } from '../lib/useTheme'

function BrandMark() {
  return (
    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0061FF] text-white shadow-[0_1px_2px_rgba(0,97,255,0.3)]">
      <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M21 8.5L12 3L3 8.5L12 14L21 8.5Z" strokeLinejoin="round" />
        <path d="M3 15.5L12 21L21 15.5" strokeLinejoin="round" />
        <path d="M3 12L12 17.5L21 12" strokeLinejoin="round" />
      </svg>
    </div>
  )
}

function WorkspacePreview() {
  const sampleRows = [
    {
      name: 'Design assets',
      meta: '4 items',
      time: 'Folder',
      icon: Folder,
      cls: 'border-blue-200/70 bg-blue-50 text-[#0061FF] dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-400',
    },
    {
      name: 'Q4-Proposal.pdf',
      meta: '2.4 MB',
      time: 'Just now',
      icon: FileText,
      cls: 'border-red-200/70 bg-red-50 text-red-600 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400',
    },
    {
      name: 'Budget-2026.xlsx',
      meta: '840 KB',
      time: '2 min ago',
      icon: FileSpreadsheet,
      cls: 'border-emerald-200/70 bg-emerald-50 text-emerald-600 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-400',
    },
    {
      name: 'Homepage-hero.png',
      meta: '1.8 MB',
      time: '5 min ago',
      icon: FileImage,
      cls: 'border-sky-200/70 bg-sky-50 text-sky-600 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-400',
    },
    {
      name: 'Client-handoff.zip',
      meta: '14.2 MB',
      time: '12 min ago',
      icon: FileArchive,
      cls: 'border-amber-200/70 bg-amber-50 text-amber-600 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-400',
    },
  ]

  return (
    <div className="overflow-hidden rounded-xl border border-[#e4e7ec] bg-white shadow-[0_12px_36px_rgba(16,24,40,0.08)] dark:border-[#30363d] dark:bg-[#161b22] dark:shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
      {/* Window chrome */}
      <div className="flex items-center justify-between border-b border-[#e4e7ec] bg-[#f9fafb] px-4 py-2.5 dark:border-[#30363d] dark:bg-[#0d1117]">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#e4e7ec] dark:bg-[#30363d]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#e4e7ec] dark:bg-[#30363d]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#e4e7ec] dark:bg-[#30363d]" />
        </div>
        <div className="flex items-center gap-1.5 rounded-md border border-[#e4e7ec] bg-white px-3 py-1 font-mono text-[11px] text-[#475467] dark:border-[#30363d] dark:bg-[#161b22] dark:text-[#8b949e]">
          <Lock className="h-3 w-3 text-[#667085]" />
          dropboxy.app/team-assets
        </div>
        <span className="inline-flex items-center rounded border border-[#d0d5dd] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#344054] dark:border-[#30363d] dark:bg-[#21262d] dark:text-[#c9d1d9]">
          Author
        </span>
      </div>

      {/* Breadcrumb + live dot */}
      <div className="flex items-center justify-between border-b border-[#f2f4f7] px-4 py-2 text-xs dark:border-[#21262d]">
        <span className="font-medium text-[#344054] dark:text-[#c9d1d9]">Root</span>
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#667085] dark:text-[#8b949e]">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Synced live
        </span>
      </div>

      {/* File rows */}
      <div className="divide-y divide-[#f2f4f7] dark:divide-[#21262d]">
        {sampleRows.map((row) => {
          const Icon = row.icon
          return (
            <div key={row.name} className="flex items-center gap-3 px-4 py-2.5">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${row.cls}`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-[#101828] dark:text-[#e6edf3]">
                {row.name}
              </span>
              <span className="hidden text-xs tabular-nums text-[#667085] sm:inline dark:text-[#8b949e]">
                {row.meta}
              </span>
              <span className="w-20 text-right text-[11px] tabular-nums text-[#98a2b3] dark:text-[#6e7681]">
                {row.time}
              </span>
            </div>
          )
        })}
      </div>

      {/* Bottom status */}
      <div className="flex items-center justify-between border-t border-[#e4e7ec] bg-[#f9fafb] px-4 py-2 text-[11px] text-[#667085] dark:border-[#30363d] dark:bg-[#0d1117]/60 dark:text-[#8b949e]">
        <span className="tabular-nums">5 items · 19.2 MB total</span>
        <span>Only author can delete</span>
      </div>
    </div>
  )
}

export default function Home() {
  const navigate = useNavigate()
  const { dark, toggleTheme } = useTheme()
  const [roomInput, setRoomInput] = useState('')
  const [roomPassword, setRoomPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [recentRooms] = useState(() => getRecentRooms())

  const hostLabel = typeof window !== 'undefined' ? `${window.location.host}/` : 'dropboxy.app/'

  const handleOpenRoom = async (e) => {
    e.preventDefault()
    setError('')

    const roomId = normalizeRoomId(roomInput)
    if (!roomId) {
      setError('Enter a valid room name (letters, numbers, hyphens, or underscores).')
      return
    }

    if (!isSupabaseConfigured) {
      setError(
        'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env and restart the dev server.'
      )
      return
    }

    setLoading(true)
    try {
      const { data: existingRows, error: fetchError } = await supabase.rpc('get_room_info', {
        p_room_id: roomId,
      })

      if (fetchError) throw fetchError

      const existing = Array.isArray(existingRows) ? existingRows[0] : existingRows

      if (!existing) {
        const ownerToken = crypto.randomUUID()
        const trimmedPassword = roomPassword.trim()
        const { data: created, error: createError } = await supabase.rpc('create_room', {
          p_room_id: roomId,
          p_owner_token: ownerToken,
          p_password: trimmedPassword || null,
        })

        if (createError) throw createError
        if (created) {
          saveOwnerToken(roomId, ownerToken)
        }
      }

      addRecentRoom(roomId)
      navigate(`/${roomId}`)
    } catch (err) {
      setError(err.message || 'Could not open room. Check your Supabase schema.')
    } finally {
      setLoading(false)
    }
  }

  const handleRandomCode = () => {
    setRoomInput(generateRoomCode())
    setError('')
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f8fa] text-[#101828] dark:bg-[#0d1117] dark:text-[#e6edf3]">
      {/* Slim header */}
      <header className="border-b border-[#e4e7ec] bg-white dark:border-[#30363d] dark:bg-[#161b22]">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <span className="text-[15px] font-semibold tracking-tight">DropBoxy</span>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium sm:inline-flex ${
                isSupabaseConfigured
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-400'
                  : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-400'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isSupabaseConfigured ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              {isSupabaseConfigured ? 'Connected' : 'Setup needed'}
            </span>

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

      {/* Main split workspace */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-5 py-12 lg:py-16">
        <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12">
          {/* Left: Room opener */}
          <div className="lg:col-span-5">
            {!isSupabaseConfigured && (
              <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <p>
                  Run <code className="font-mono font-medium">supabase/schema.sql</code> and fill in{' '}
                  <code className="font-mono font-medium">.env</code>, then restart{' '}
                  <code className="font-mono font-medium">npm run dev</code>.
                </p>
              </div>
            )}

            <h1 className="text-3xl font-semibold tracking-tight text-[#101828] sm:text-[38px] sm:leading-[1.12] dark:text-[#e6edf3]">
              Shared file rooms, without sign-ups.
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-[#475467] dark:text-[#8b949e]">
              Pick a short URL, drop files or folders, and send the link. Anyone in the room can
              upload and download. Only the creator can lock or delete it.
            </p>

            <form
              onSubmit={handleOpenRoom}
              className="mt-7 rounded-xl border border-[#e4e7ec] bg-white p-4 shadow-[0_1px_3px_rgba(16,24,40,0.06)] dark:border-[#30363d] dark:bg-[#161b22] dark:shadow-none"
            >
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="room-code-input"
                  className="text-xs font-medium text-[#344054] dark:text-[#c9d1d9]"
                >
                  Room URL
                </label>
                <button
                  type="button"
                  onClick={handleRandomCode}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#0061FF] hover:underline dark:text-blue-400"
                >
                  <Shuffle className="h-3 w-3" />
                  Random
                </button>
              </div>

              <div className="flex items-center overflow-hidden rounded-lg border border-[#d0d5dd] bg-white transition focus-within:border-[#0061FF] focus-within:ring-2 focus-within:ring-[#0061FF]/15 dark:border-[#30363d] dark:bg-[#0d1117]">
                <span className="hidden select-none border-r border-[#e4e7ec] bg-[#f9fafb] px-2.5 py-2.5 font-mono text-xs text-[#667085] sm:inline dark:border-[#30363d] dark:bg-[#161b22] dark:text-[#8b949e]">
                  {hostLabel}
                </span>
                <span className="select-none pl-2.5 font-mono text-xs text-[#667085] sm:hidden">
                  /
                </span>
                <input
                  id="room-code-input"
                  type="text"
                  value={roomInput}
                  onChange={(e) => {
                    setRoomInput(e.target.value)
                    if (error) setError('')
                  }}
                  placeholder="team-assets or 123"
                  className="w-full bg-transparent px-2.5 py-2.5 text-sm text-[#101828] outline-none placeholder:text-[#98a2b3] dark:text-[#e6edf3]"
                  autoFocus
                />
              </div>

              <div className="mt-3">
                <label
                  htmlFor="room-password-input"
                  className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#344054] dark:text-[#c9d1d9]"
                >
                  <span>Password</span>
                  <span className="font-normal text-[#98a2b3] dark:text-[#6e7681]">
                    Optional · new rooms only
                  </span>
                </label>
                <div className="flex items-center rounded-lg border border-[#d0d5dd] bg-white px-2.5 transition focus-within:border-[#0061FF] focus-within:ring-2 focus-within:ring-[#0061FF]/15 dark:border-[#30363d] dark:bg-[#0d1117]">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#98a2b3]" />
                  <input
                    id="room-password-input"
                    type={showPassword ? 'text' : 'password'}
                    value={roomPassword}
                    onChange={(e) => setRoomPassword(e.target.value)}
                    placeholder="Leave blank for open room"
                    className="w-full bg-transparent px-2 py-2 text-sm text-[#101828] outline-none placeholder:text-[#98a2b3] dark:text-[#e6edf3]"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="cursor-pointer rounded p-1 text-[#98a2b3] hover:text-[#475467] dark:hover:text-[#e6edf3]"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              {error && (
                <p className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#0061FF] px-4 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(0,97,255,0.25)] transition hover:bg-[#0052d6] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    Open or create room
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {/* Recent rooms */}
            {recentRooms.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#667085] dark:text-[#8b949e]">
                  <Clock className="h-3 w-3" />
                  Recent rooms
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {recentRooms.map((id) => (
                    <Link
                      key={id}
                      to={`/${id}`}
                      className="rounded-md border border-[#e4e7ec] bg-white px-2.5 py-1 font-mono text-xs text-[#344054] transition hover:border-[#0061FF]/50 hover:text-[#0061FF] dark:border-[#30363d] dark:bg-[#161b22] dark:text-[#c9d1d9] dark:hover:border-blue-500/50 dark:hover:text-blue-400"
                    >
                      /{id}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Realistic live workspace preview */}
          <div className="lg:col-span-7">
            <WorkspacePreview />
          </div>
        </div>
      </main>

      {/* Quiet minimal footer */}
      <footer className="border-t border-[#e4e7ec] bg-white/60 dark:border-[#30363d] dark:bg-[#161b22]/50">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-xs text-[#667085] dark:text-[#8b949e]">
          <span>DropBoxy — Simple room-based file sharing</span>
          <span>No account required · Real-time sync · Author-only delete &amp; password</span>
        </div>
      </footer>
    </div>
  )
}
