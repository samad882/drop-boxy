import { useRef, useState } from 'react'
import { FolderUp, Loader2, Upload } from 'lucide-react'

export default function DropZone({
  currentFolder,
  compact = false,
  disabled,
  uploading,
  progressText,
  onFilesSelected,
}) {
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef(null)
  const folderInputRef = useRef(null)

  const handleDragOver = (e) => {
    e.preventDefault()
    if (!disabled && !uploading) setIsDragging(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    if (e.currentTarget.contains(e.relatedTarget)) return
    setIsDragging(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    if (disabled || uploading) return
    const dropped = Array.from(e.dataTransfer?.files || [])
    if (dropped.length > 0) {
      onFilesSelected(dropped)
    }
  }

  const handleInputChange = (e) => {
    const picked = Array.from(e.target.files || [])
    if (picked.length > 0) {
      onFilesSelected(picked)
    }
    e.target.value = ''
  }

  const inputs = (
    <>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleInputChange}
        disabled={disabled || uploading}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        directory=""
        className="hidden"
        onChange={handleInputChange}
        disabled={disabled || uploading}
      />
    </>
  )

  if (compact) {
    return (
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-2.5 transition-colors ${
          isDragging
            ? 'border-[#0061FF] bg-blue-50/80 dark:border-blue-400 dark:bg-blue-950/30'
            : 'border-[#d0d5dd] bg-white dark:border-[#30363d] dark:bg-[#161b22]'
        } ${disabled ? 'opacity-60' : ''}`}
      >
        {inputs}

        <div className="flex min-w-0 items-center gap-2.5 text-sm text-[#475467] dark:text-[#8b949e]">
          {uploading ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#0061FF]" />
          ) : (
            <Upload className="h-4 w-4 shrink-0 text-[#667085] dark:text-[#8b949e]" />
          )}
          <span className="truncate text-xs sm:text-sm">
            {uploading
              ? progressText || 'Uploading...'
              : 'Drop files here to upload to '}
            {!uploading && (
              <code className="rounded bg-[#f2f4f7] px-1.5 py-0.5 font-mono text-xs text-[#344054] dark:bg-[#21262d] dark:text-[#c9d1d9]">
                {currentFolder}
              </code>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            disabled={disabled || uploading}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs font-medium text-[#344054] shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition hover:bg-[#f9fafb] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#30363d] dark:bg-[#21262d] dark:text-[#c9d1d9] dark:hover:bg-[#30363d]"
          >
            <FolderUp className="h-3.5 w-3.5" />
            Folder
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || uploading}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#0061FF] px-3 py-1.5 text-xs font-medium text-white shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition hover:bg-[#0052d6] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload files
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`rounded-xl border border-dashed px-6 py-12 text-center transition-colors ${
        isDragging
          ? 'border-[#0061FF] bg-blue-50/70 dark:border-blue-400 dark:bg-blue-950/25'
          : 'border-[#d0d5dd] bg-white hover:border-[#98a2b3] dark:border-[#30363d] dark:bg-[#161b22] dark:hover:border-[#484f58]'
      } ${disabled ? 'opacity-60' : ''}`}
    >
      {inputs}

      <div className="mx-auto mb-3.5 flex h-11 w-11 items-center justify-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] text-[#344054] shadow-[0_1px_2px_rgba(16,24,40,0.05)] dark:border-[#30363d] dark:bg-[#21262d] dark:text-[#c9d1d9]">
        {uploading ? (
          <Loader2 className="h-5 w-5 animate-spin text-[#0061FF]" />
        ) : (
          <Upload className="h-5 w-5" />
        )}
      </div>

      <h2 className="text-sm font-semibold text-[#101828] dark:text-[#e6edf3]">
        {uploading ? progressText || 'Uploading files...' : 'Drop files or folders here'}
      </h2>
      <p className="mt-1 text-xs text-[#667085] dark:text-[#8b949e]">
        Files will be added to{' '}
        <code className="rounded bg-[#f2f4f7] px-1.5 py-0.5 font-mono text-[11px] text-[#344054] dark:bg-[#21262d] dark:text-[#c9d1d9]">
          {currentFolder}
        </code>{' '}
        and shared immediately with everyone in this room.
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || uploading}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0061FF] px-3.5 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition hover:bg-[#0052d6] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5" />
          Select files
        </button>

        <button
          type="button"
          onClick={() => folderInputRef.current?.click()}
          disabled={disabled || uploading}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#d0d5dd] bg-white px-3.5 py-2 text-xs font-semibold text-[#344054] shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition hover:bg-[#f9fafb] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#30363d] dark:bg-[#21262d] dark:text-[#c9d1d9] dark:hover:bg-[#30363d]"
        >
          <FolderUp className="h-3.5 w-3.5" />
          Select folder
        </button>
      </div>
    </div>
  )
}
