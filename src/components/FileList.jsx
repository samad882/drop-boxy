import { useEffect, useMemo, useState } from 'react'
import {
  ChevronRight,
  Download,
  Eye,
  File,
  FileArchive,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  LayoutGrid,
  List,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import {
  formatBytes,
  formatDate,
  getFileKind,
  isImageFile,
  isTextFile,
  normalizeFolderPath,
} from '../lib/roomUtils'

const KIND_STYLES = {
  pdf: {
    icon: FileText,
    box: 'bg-red-50 text-red-600 border-red-200/70 dark:bg-red-950/40 dark:text-red-400 dark:border-red-900/50',
  },
  doc: {
    icon: FileText,
    box: 'bg-blue-50 text-blue-600 border-blue-200/70 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900/50',
  },
  sheet: {
    icon: FileSpreadsheet,
    box: 'bg-emerald-50 text-emerald-600 border-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/50',
  },
  slide: {
    icon: FileText,
    box: 'bg-orange-50 text-orange-600 border-orange-200/70 dark:bg-orange-950/40 dark:text-orange-400 dark:border-orange-900/50',
  },
  image: {
    icon: FileImage,
    box: 'bg-sky-50 text-sky-600 border-sky-200/70 dark:bg-sky-950/40 dark:text-sky-400 dark:border-sky-900/50',
  },
  archive: {
    icon: FileArchive,
    box: 'bg-amber-50 text-amber-600 border-amber-200/70 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/50',
  },
  code: {
    icon: FileCode2,
    box: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#21262d] dark:text-[#c9d1d9] dark:border-[#30363d]',
  },
  text: {
    icon: FileText,
    box: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#21262d] dark:text-[#8b949e] dark:border-[#30363d]',
  },
  file: {
    icon: File,
    box: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#21262d] dark:text-[#8b949e] dark:border-[#30363d]',
  },
}

function FileBadge({ file, size = 'sm' }) {
  const kind = getFileKind(file)
  const meta = KIND_STYLES[kind] || KIND_STYLES.file
  const Icon = meta.icon
  const dims = size === 'sm' ? 'h-8 w-8 rounded-md' : 'h-10 w-10 rounded-lg'
  const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'

  return (
    <div className={`flex shrink-0 items-center justify-center border ${dims} ${meta.box}`}>
      <Icon className={iconSize} />
    </div>
  )
}

function getDirectChildren(files, extraFolders, currentFolder, searchQuery) {
  const base = normalizeFolderPath(currentFolder)
  const query = (searchQuery || '').trim().toLowerCase()
  const folderMap = new Map()
  const directFiles = []

  const registerFolderPath = (rawPath, incrementCount) => {
    const normalized = normalizeFolderPath(rawPath)
    if (!normalized.startsWith(base) || normalized === base) return
    const rest = normalized.slice(base.length)
    const firstSegment = rest.split('/').filter(Boolean)[0]
    if (!firstSegment) return
    const childPath = `${base}${firstSegment}/`
    const existing = folderMap.get(childPath) || { name: firstSegment, path: childPath, count: 0 }
    if (incrementCount) existing.count += 1
    folderMap.set(childPath, existing)
  }

  for (const folder of extraFolders) {
    registerFolderPath(folder, false)
  }

  for (const file of files) {
    const fileFolder = normalizeFolderPath(file.folder_path)
    if (query) {
      if ((file.file_name || '').toLowerCase().includes(query)) {
        directFiles.push(file)
      }
      continue
    }

    if (fileFolder === base) {
      directFiles.push(file)
    } else if (fileFolder.startsWith(base)) {
      registerFolderPath(fileFolder, true)
    }
  }

  let folders = Array.from(folderMap.values()).sort((a, b) => a.name.localeCompare(b.name))
  if (query) {
    folders = folders.filter((f) => f.name.toLowerCase().includes(query))
  }
  return { folders, directFiles }
}

function PreviewModal({ file, onClose }) {
  const [textContent, setTextContent] = useState('')
  const [textError, setTextError] = useState('')
  const [loadingText, setLoadingText] = useState(
    () => isTextFile(file) && !(file.size_bytes && file.size_bytes > 512 * 1024)
  )

  const image = isImageFile(file)
  const text = isTextFile(file)
  const tooLargeForPreview = Boolean(text && file.size_bytes && file.size_bytes > 512 * 1024)

  useEffect(() => {
    if (!text || tooLargeForPreview) return
    let cancelled = false
    fetch(file.file_url)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load preview')
        return res.text()
      })
      .then((content) => {
        if (!cancelled) setTextContent(content)
      })
      .catch(() => {
        if (!cancelled) setTextError('Could not load text preview. Try downloading the file instead.')
      })
      .finally(() => {
        if (!cancelled) setLoadingText(false)
      })
    return () => {
      cancelled = true
    }
  }, [file.file_url, text, tooLargeForPreview])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#30363d] bg-[#161b22] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#30363d] bg-[#0d1117] px-4 py-3">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-medium text-[#e6edf3]">{file.file_name}</h3>
            <p className="mt-0.5 text-xs tabular-nums text-[#8b949e]">
              {formatBytes(file.size_bytes)} · {formatDate(file.created_at)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={file.file_url}
              download={file.file_name}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0061FF] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#0052d6]"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </a>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-md p-1.5 text-[#8b949e] transition hover:bg-[#21262d] hover:text-[#e6edf3]"
              aria-label="Close preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-[#0d1117]/60 p-5">
          {image ? (
            <img
              src={file.file_url}
              alt={file.file_name}
              className="mx-auto max-h-[68vh] rounded-md object-contain shadow-lg"
            />
          ) : text ? (
            tooLargeForPreview ? (
              <p className="py-12 text-center text-sm text-amber-400">
                File is larger than 512 KB. Please download it to view the full contents.
              </p>
            ) : loadingText ? (
              <p className="py-12 text-center text-sm text-[#8b949e]">Loading preview...</p>
            ) : textError ? (
              <p className="py-12 text-center text-sm text-amber-400">{textError}</p>
            ) : (
              <pre className="overflow-x-auto rounded-lg border border-[#30363d] bg-[#0d1117] p-4 font-mono text-xs leading-relaxed text-[#e6edf3]">
                {textContent}
              </pre>
            )
          ) : (
            <p className="py-12 text-center text-sm text-[#8b949e]">
              Preview isn&apos;t available for this file type. Use Download above.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

export default function FileList({
  files,
  extraFolders,
  currentFolder,
  onNavigateFolder,
  searchQuery,
  onSearchChange,
  isOwner,
  deletingId,
  onDeleteFile,
}) {
  const [viewMode, setViewMode] = useState('list')
  const [previewFile, setPreviewFile] = useState(null)

  const { folders, directFiles } = useMemo(
    () => getDirectChildren(files, extraFolders, currentFolder, searchQuery),
    [files, extraFolders, currentFolder, searchQuery]
  )

  const breadcrumbs = useMemo(() => {
    const segments = normalizeFolderPath(currentFolder).split('/').filter(Boolean)
    const items = [{ label: 'Root', path: '/' }]
    let acc = '/'
    for (const seg of segments) {
      acc += `${seg}/`
      items.push({ label: seg, path: acc })
    }
    return items
  }, [currentFolder])

  const isSearching = Boolean(searchQuery?.trim())
  const isEmpty = folders.length === 0 && directFiles.length === 0

  return (
    <div className="overflow-hidden rounded-xl border border-[#e4e7ec] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-[#30363d] dark:bg-[#161b22] dark:shadow-none">
      {/* Browser toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e7ec] bg-[#f9fafb] px-4 py-2.5 dark:border-[#30363d] dark:bg-[#0d1117]/60">
        <nav className="flex flex-wrap items-center gap-0.5 text-xs" aria-label="Folder breadcrumbs">
          {breadcrumbs.map((crumb, idx) => (
            <span key={crumb.path} className="inline-flex items-center gap-0.5">
              {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-[#98a2b3]" />}
              <button
                type="button"
                onClick={() => onNavigateFolder(crumb.path)}
                className={`cursor-pointer rounded px-1.5 py-1 transition ${
                  idx === breadcrumbs.length - 1
                    ? 'font-semibold text-[#101828] dark:text-[#e6edf3]'
                    : 'font-medium text-[#667085] hover:bg-[#e4e7ec]/60 hover:text-[#101828] dark:text-[#8b949e] dark:hover:bg-[#21262d] dark:hover:text-[#e6edf3]'
                }`}
              >
                {crumb.label}
              </button>
            </span>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#98a2b3]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter files..."
              className="w-36 rounded-md border border-[#d0d5dd] bg-white py-1 pr-6 pl-8 text-xs text-[#101828] outline-none transition placeholder:text-[#98a2b3] focus:w-48 focus:border-[#0061FF] sm:w-44 dark:border-[#30363d] dark:bg-[#0d1117] dark:text-[#e6edf3]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-[#98a2b3] hover:text-[#475467] dark:hover:text-[#e6edf3]"
                aria-label="Clear search"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="inline-flex rounded-md border border-[#d0d5dd] bg-white p-0.5 dark:border-[#30363d] dark:bg-[#0d1117]">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`cursor-pointer rounded px-1.5 py-1 transition ${
                viewMode === 'list'
                  ? 'bg-[#f2f4f7] text-[#101828] dark:bg-[#21262d] dark:text-[#e6edf3]'
                  : 'text-[#667085] hover:text-[#101828] dark:text-[#8b949e] dark:hover:text-[#e6edf3]'
              }`}
              title="List view"
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`cursor-pointer rounded px-1.5 py-1 transition ${
                viewMode === 'grid'
                  ? 'bg-[#f2f4f7] text-[#101828] dark:bg-[#21262d] dark:text-[#e6edf3]'
                  : 'text-[#667085] hover:text-[#101828] dark:text-[#8b949e] dark:hover:text-[#e6edf3]'
              }`}
              title="Grid view"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty state */}
      {isEmpty ? (
        <div className="px-6 py-12 text-center">
          <FolderOpen className="mx-auto h-8 w-8 text-[#d0d5dd] dark:text-[#484f58]" />
          <p className="mt-2.5 text-sm font-medium text-[#344054] dark:text-[#c9d1d9]">
            {isSearching ? `No files match "${searchQuery}"` : 'No items in this folder'}
          </p>
          {isSearching && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="mt-2 cursor-pointer text-xs font-medium text-[#0061FF] hover:underline"
            >
              Clear filter
            </button>
          )}
        </div>
      ) : viewMode === 'list' ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e4e7ec] text-[11px] font-medium uppercase tracking-wider text-[#667085] dark:border-[#30363d] dark:text-[#8b949e]">
                <th className="px-4 py-2.5 font-medium">Name</th>
                <th className="w-28 px-4 py-2.5 font-medium">Size</th>
                <th className="w-44 px-4 py-2.5 font-medium">Added</th>
                <th className="w-32 px-4 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2f4f7] dark:divide-[#21262d]">
              {folders.map((folder) => (
                <tr
                  key={folder.path}
                  onClick={() => onNavigateFolder(folder.path)}
                  className="cursor-pointer transition-colors hover:bg-[#f9fafb] dark:hover:bg-[#1f242c]"
                >
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-blue-200/70 bg-blue-50 text-[#0061FF] dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-400">
                        <Folder className="h-4 w-4 fill-current/15" />
                      </div>
                      <span className="truncate font-medium text-[#101828] dark:text-[#e6edf3]">
                        {folder.name}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-xs tabular-nums text-[#667085] dark:text-[#8b949e]">
                    {folder.count} {folder.count === 1 ? 'item' : 'items'}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-[#98a2b3] dark:text-[#6e7681]">Folder</td>
                  <td className="px-4 py-2.5 text-right text-xs text-[#98a2b3]">
                    <ChevronRight className="ml-auto h-4 w-4" />
                  </td>
                </tr>
              ))}

              {directFiles.map((file) => {
                const canPreview = isImageFile(file) || isTextFile(file)
                return (
                  <tr
                    key={file.id}
                    className="group transition-colors hover:bg-[#f9fafb] dark:hover:bg-[#1f242c]"
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        {isImageFile(file) ? (
                          <button
                            type="button"
                            onClick={() => setPreviewFile(file)}
                            className="h-8 w-8 shrink-0 cursor-pointer overflow-hidden rounded-md border border-[#e4e7ec] bg-[#f2f4f7] dark:border-[#30363d] dark:bg-[#21262d]"
                          >
                            <img
                              src={file.file_url}
                              alt={file.file_name}
                              className="h-full w-full object-cover"
                              loading="lazy"
                            />
                          </button>
                        ) : (
                          <FileBadge file={file} size="sm" />
                        )}
                        <div className="min-w-0">
                          <p
                            className="max-w-[340px] truncate font-medium text-[#101828] dark:text-[#e6edf3]"
                            title={file.file_name}
                          >
                            {file.file_name}
                          </p>
                          {isSearching && (
                            <p className="font-mono text-[11px] text-[#667085] dark:text-[#8b949e]">
                              {normalizeFolderPath(file.folder_path)}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-xs tabular-nums text-[#475467] dark:text-[#8b949e]">
                      {formatBytes(file.size_bytes)}
                    </td>
                    <td className="px-4 py-2.5 text-xs tabular-nums text-[#667085] dark:text-[#8b949e]">
                      {formatDate(file.created_at)}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center justify-end gap-0.5">
                        {canPreview && (
                          <button
                            type="button"
                            onClick={() => setPreviewFile(file)}
                            className="cursor-pointer rounded-md p-1.5 text-[#667085] transition hover:bg-[#e4e7ec]/70 hover:text-[#101828] dark:text-[#8b949e] dark:hover:bg-[#30363d] dark:hover:text-[#e6edf3]"
                            title="Preview"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                        )}
                        <a
                          href={file.file_url}
                          download={file.file_name}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-md p-1.5 text-[#667085] transition hover:bg-blue-50 hover:text-[#0061FF] dark:text-[#8b949e] dark:hover:bg-blue-950/40 dark:hover:text-blue-400"
                          title="Download"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                        {isOwner && (
                          <button
                            type="button"
                            disabled={deletingId === file.id}
                            onClick={() => onDeleteFile(file)}
                            className="cursor-pointer rounded-md p-1.5 text-[#667085] transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40 dark:text-[#8b949e] dark:hover:bg-red-950/40 dark:hover:text-red-400"
                            title="Delete file"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {folders.map((folder) => (
            <button
              key={folder.path}
              type="button"
              onClick={() => onNavigateFolder(folder.path)}
              className="group flex cursor-pointer items-center gap-3 rounded-lg border border-[#e4e7ec] bg-[#f9fafb] p-3 text-left transition hover:border-[#0061FF]/50 hover:bg-blue-50/40 dark:border-[#30363d] dark:bg-[#0d1117]/60 dark:hover:border-blue-500/50 dark:hover:bg-blue-950/20"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-blue-200/70 bg-blue-50 text-[#0061FF] dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-400">
                <Folder className="h-4 w-4 fill-current/15" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[#101828] dark:text-[#e6edf3]">
                  {folder.name}
                </p>
                <p className="text-[11px] tabular-nums text-[#667085] dark:text-[#8b949e]">
                  {folder.count} {folder.count === 1 ? 'item' : 'items'}
                </p>
              </div>
            </button>
          ))}

          {directFiles.map((file) => {
            const canPreview = isImageFile(file) || isTextFile(file)
            return (
              <div
                key={file.id}
                className="flex flex-col overflow-hidden rounded-lg border border-[#e4e7ec] bg-white transition hover:border-[#98a2b3] dark:border-[#30363d] dark:bg-[#0d1117]/40 dark:hover:border-[#484f58]"
              >
                {isImageFile(file) ? (
                  <button
                    type="button"
                    onClick={() => setPreviewFile(file)}
                    className="aspect-[16/10] w-full cursor-pointer overflow-hidden border-b border-[#e4e7ec] bg-[#f2f4f7] dark:border-[#30363d] dark:bg-[#21262d]"
                  >
                    <img
                      src={file.file_url}
                      alt={file.file_name}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  </button>
                ) : (
                  <div className="flex aspect-[16/10] w-full items-center justify-center border-b border-[#e4e7ec] bg-[#f9fafb] dark:border-[#30363d] dark:bg-[#0d1117]/60">
                    <FileBadge file={file} size="md" />
                  </div>
                )}

                <div className="flex flex-1 flex-col justify-between p-3">
                  <div>
                    <p
                      className="truncate text-sm font-medium text-[#101828] dark:text-[#e6edf3]"
                      title={file.file_name}
                    >
                      {file.file_name}
                    </p>
                    <p className="mt-0.5 text-[11px] tabular-nums text-[#667085] dark:text-[#8b949e]">
                      {formatBytes(file.size_bytes)}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-end gap-0.5 border-t border-[#f2f4f7] pt-2 dark:border-[#21262d]">
                    {canPreview && (
                      <button
                        type="button"
                        onClick={() => setPreviewFile(file)}
                        className="cursor-pointer rounded p-1.5 text-[#667085] hover:bg-[#f2f4f7] hover:text-[#101828] dark:text-[#8b949e] dark:hover:bg-[#21262d] dark:hover:text-[#e6edf3]"
                        title="Preview"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <a
                      href={file.file_url}
                      download={file.file_name}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded p-1.5 text-[#667085] hover:bg-blue-50 hover:text-[#0061FF] dark:text-[#8b949e] dark:hover:bg-blue-950/40 dark:hover:text-blue-400"
                      title="Download"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                    {isOwner && (
                      <button
                        type="button"
                        disabled={deletingId === file.id}
                        onClick={() => onDeleteFile(file)}
                        className="cursor-pointer rounded p-1.5 text-[#667085] hover:bg-red-50 hover:text-red-600 disabled:opacity-40 dark:text-[#8b949e] dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        title="Delete file"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {previewFile && (
        <PreviewModal key={previewFile.id} file={previewFile} onClose={() => setPreviewFile(null)} />
      )}
    </div>
  )
}
