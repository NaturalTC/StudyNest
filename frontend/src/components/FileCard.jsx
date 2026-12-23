import { FileText, FileSpreadsheet, Presentation, FileArchive, File, Download } from 'lucide-react'
import { extensionOf, fileKind, formatBytes } from '../lib/files'

const ICONS = {
  doc:     { Icon: FileText,        tint: 'bg-action-soft text-action' },
  sheet:   { Icon: FileSpreadsheet, tint: 'bg-good-soft text-good' },
  slides:  { Icon: Presentation,    tint: 'bg-lamp-soft text-lamp' },
  archive: { Icon: FileArchive,     tint: 'bg-sunken text-muted' },
  other:   { Icon: File,            tint: 'bg-sunken text-muted' },
}

/**
 * A shared document: type icon, name, size and an Open link.
 * In chat, `own` mirrors the bubble corner for the sender's side. `list` makes it
 * full width with plain corners, and `meta` adds "who, when" (both for the Files panel).
 */
function FileCard({ url, name, size, type, own = false, list = false, meta }) {
  const { Icon, tint } = ICONS[fileKind(name, type)]
  const ext = extensionOf(name).toUpperCase()
  const shape = list ? 'w-full' : `w-72 max-w-full ${own ? 'rounded-tr-sm' : 'rounded-tl-sm'}`
  const details = [ext, formatBytes(size), meta].filter(Boolean).join(', ')
  return (
    <a href={url} target="_blank" rel="noopener noreferrer"
      className={`group flex w-72 max-w-full items-center gap-3 rounded-xl border border-line bg-surface p-2.5 text-left transition-colors hover:border-action/40 hover:bg-sunken/60 ${shape}`}>
      <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg ${tint}`}>
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink" title={name}>{name || 'File'}</span>
        <span className="block truncate text-2xs text-muted">{details}</span>
      </span>
      <span className="flex flex-shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-action group-hover:bg-action-soft">
        <Download className="h-3.5 w-3.5" />Open
      </span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

export default FileCard
