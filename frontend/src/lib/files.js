// Chat attachments: what can be shared and how to describe it.
// The server checks all of this again (extension and content type); this just fails fast.

export const MAX_FILE_BYTES = 10 * 1024 * 1024

export const FILE_EXTENSIONS = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'csv', 'txt', 'zip']

// For <input accept>: extensions plus the usual content types
export const FILE_ACCEPT = [
  ...FILE_EXTENSIONS.map(e => `.${e}`),
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'text/plain',
  'application/zip',
].join(',')

export function extensionOf(name = '') {
  const dot = name.lastIndexOf('.')
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase()
}

export function isAllowedFile(name) {
  return FILE_EXTENSIONS.includes(extensionOf(name))
}

// 2516582 -> "2.4 MB"
export function formatBytes(bytes) {
  if (bytes == null || Number.isNaN(bytes)) return ''
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let value = bytes / 1024
  let i = 0
  while (value >= 1024 && i < units.length - 1) { value /= 1024; i++ }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[i]}`
}

// "doc" | "sheet" | "slides" | "archive" | "other", from the name, falling back to the content type
export function fileKind(name, type = '') {
  const ext = extensionOf(name)
  if (['pdf', 'doc', 'docx', 'txt'].includes(ext) || type === 'application/pdf' || type.includes('word') || type === 'text/plain') return 'doc'
  if (['xls', 'xlsx', 'csv'].includes(ext) || type.includes('sheet') || type.includes('excel') || type === 'text/csv') return 'sheet'
  if (['ppt', 'pptx'].includes(ext) || type.includes('presentation') || type.includes('powerpoint')) return 'slides'
  if (ext === 'zip' || type.includes('zip')) return 'archive'
  return 'other'
}
