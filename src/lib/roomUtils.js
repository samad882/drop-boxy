export function normalizeRoomId(raw) {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
}

export function generateRoomCode() {
  const words = ['box', 'drop', 'team', 'desk', 'sync', 'pack', 'hub', 'share']
  const word = words[Math.floor(Math.random() * words.length)]
  const num = Math.floor(100 + Math.random() * 900)
  return `${word}-${num}`
}

export function normalizeFolderPath(raw) {
  const trimmed = (raw || '/').trim().replace(/\\/g, '/')
  if (!trimmed || trimmed === '/') return '/'
  const cleaned = trimmed
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean)
    .join('/')
  return cleaned ? `/${cleaned}/` : '/'
}

export function joinFolderPath(base, segment) {
  const safeBase = normalizeFolderPath(base)
  const safeSegment = segment.trim().replace(/[\\/]+/g, '-').replace(/^-+|-+$/g, '')
  if (!safeSegment) return safeBase
  return `${safeBase}${safeSegment}/`
}

export function sanitizeFileName(name) {
  return name.replace(/[^a-zA-Z0-9._-]+/g, '_')
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const value = bytes / 1024 ** idx
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`
}

export function formatDate(isoString) {
  if (!isoString) return ''
  try {
    return new Date(isoString).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  } catch {
    return ''
  }
}

export function getOwnerTokenKey(roomId) {
  return `dropboxy_owner_${roomId}`
}

export function getOwnerToken(roomId) {
  try {
    return localStorage.getItem(getOwnerTokenKey(roomId))
  } catch {
    return null
  }
}

export function saveOwnerToken(roomId, token) {
  try {
    localStorage.setItem(getOwnerTokenKey(roomId), token)
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function removeOwnerToken(roomId) {
  try {
    localStorage.removeItem(getOwnerTokenKey(roomId))
  } catch {
    // Ignore storage errors
  }
}

export function getRoomPasswordKey(roomId) {
  return `dropboxy_pwd_${roomId}`
}

export function getRoomPassword(roomId) {
  try {
    return sessionStorage.getItem(getRoomPasswordKey(roomId)) || ''
  } catch {
    return ''
  }
}

export function saveRoomPassword(roomId, password) {
  try {
    if (password) {
      sessionStorage.setItem(getRoomPasswordKey(roomId), password)
    } else {
      sessionStorage.removeItem(getRoomPasswordKey(roomId))
    }
  } catch {
    // Ignore storage errors
  }
}

export function removeRoomPassword(roomId) {
  try {
    sessionStorage.removeItem(getRoomPasswordKey(roomId))
  } catch {
    // Ignore storage errors
  }
}

const RECENT_ROOMS_KEY = 'dropboxy_recent_rooms'

export function getRecentRooms() {
  try {
    const raw = localStorage.getItem(RECENT_ROOMS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.slice(0, 5) : []
  } catch {
    return []
  }
}

export function addRecentRoom(roomId) {
  if (!roomId) return
  try {
    const existing = getRecentRooms().filter((id) => id !== roomId)
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify([roomId, ...existing].slice(0, 5)))
  } catch {
    // Ignore storage errors
  }
}

export function removeRecentRoom(roomId) {
  try {
    const next = getRecentRooms().filter((id) => id !== roomId)
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(next))
  } catch {
    // Ignore storage errors
  }
}

export function getFileKind(file) {
  const name = (file.file_name || '').toLowerCase()
  const mime = (file.mime_type || '').toLowerCase()
  if (mime.includes('pdf') || name.endsWith('.pdf')) return 'pdf'
  if (isImageFile(file)) return 'image'
  if (/\.(xls|xlsx|csv|ods)$/.test(name) || mime.includes('sheet')) return 'sheet'
  if (/\.(doc|docx|rtf|odt)$/.test(name) || mime.includes('word')) return 'doc'
  if (/\.(ppt|pptx|key)$/.test(name) || mime.includes('presentation')) return 'slide'
  if (/\.(zip|rar|7z|tar|gz)$/.test(name)) return 'archive'
  if (/\.(js|jsx|ts|tsx|css|html|json|py|java|c|cpp|sql|yml|yaml|sh|md)$/.test(name)) {
    return 'code'
  }
  if (mime.startsWith('text/') || name.endsWith('.txt')) return 'text'
  return 'file'
}

export function isImageFile(file) {
  if (file.mime_type?.startsWith('image/')) return true
  return /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(file.file_name || '')
}

export function isTextFile(file) {
  if (file.mime_type?.startsWith('text/')) return true
  if (file.mime_type === 'application/json') return true
  return /\.(txt|md|json|js|jsx|ts|tsx|css|html|xml|csv|yml|yaml|sql|py|java|c|cpp)$/i.test(
    file.file_name || ''
  )
}
