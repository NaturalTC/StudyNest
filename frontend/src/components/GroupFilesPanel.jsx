import { useEffect, useState } from 'react'
import { X, FolderOpen } from 'lucide-react'
import FileCard from './FileCard'
import { EmptyState, Spinner } from './ui'
import api from '../api/axios'

function shortDate(iso) {
  return iso ? new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' }) : ''
}

/**
 * Everything shared in a group chat: photos as a thumbnail grid, documents as cards.
 * A drawer on the right from sm up, a bottom sheet on phones. Mount it only while open.
 * `refreshKey` changes whenever a new attachment arrives in the chat, so the list stays current.
 */
function GroupFilesPanel({ groupId, refreshKey, onClose }) {
  const [items, setItems] = useState(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    api.get(`/groups/${groupId}/files`)
      .then(res => { if (!cancelled) { setItems(res.data); setError(false) } })
      .catch(() => { if (!cancelled) setError(true) })
    return () => { cancelled = true }
  }, [groupId, refreshKey])

  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [onClose])

  const photos = (items ?? []).filter(i => i.kind === 'photo')
  const files  = (items ?? []).filter(i => i.kind === 'file')

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end" role="dialog" aria-modal="true" aria-label="Shared files">
      <div className="absolute inset-0 bg-owl/40" onClick={onClose} />
      <div className="relative flex max-h-[85dvh] w-full flex-col rounded-t-2xl bg-surface shadow-pop animate-fade-in sm:h-full sm:max-h-none sm:w-96 sm:rounded-none sm:border-l sm:border-line">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-ink">Files</h2>
            {items && items.length > 0 && (
              <p className="text-2xs text-muted">
                {files.length} {files.length === 1 ? 'file' : 'files'}, {photos.length} {photos.length === 1 ? 'photo' : 'photos'}
              </p>
            )}
          </div>
          <button onClick={onClose} className="-mr-1.5 rounded-lg p-1.5 text-muted hover:bg-sunken hover:text-ink" aria-label="Close files">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto scroll-thin px-5 py-4">
          {error && !items ? (
            <p className="py-10 text-center text-sm text-muted">Couldn't load the files. Check your connection and try again.</p>
          ) : !items ? (
            <div className="flex justify-center py-12"><Spinner /></div>
          ) : items.length === 0 ? (
            <EmptyState icon={FolderOpen} title="No files yet"
              body="Share notes, slides or study guides with the paperclip in chat." />
          ) : (
            <div className="space-y-6">
              {files.length > 0 && (
                <section>
                  <h3 className="mb-2 text-2xs font-bold uppercase tracking-wide text-muted">Documents</h3>
                  <ul className="space-y-2">
                    {files.map(f => (
                      <li key={f.id}>
                        <FileCard url={f.url} name={f.fileName} size={f.fileSize} type={f.fileType}
                          meta={`${f.senderName ?? 'Unknown'}, ${shortDate(f.sentAt)}`} list />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {photos.length > 0 && (
                <section>
                  <h3 className="mb-2 text-2xs font-bold uppercase tracking-wide text-muted">Photos</h3>
                  <ul className="grid grid-cols-3 gap-2">
                    {photos.map(p => (
                      <li key={p.id}>
                        <a href={p.url} target="_blank" rel="noopener noreferrer"
                          className="block aspect-square overflow-hidden rounded-lg border border-line bg-sunken hover:opacity-90"
                          title={`${p.senderName ?? 'Unknown'}, ${shortDate(p.sentAt)}`}>
                          <img src={p.url} alt={`Photo from ${p.senderName ?? 'a member'}`} loading="lazy" className="h-full w-full object-cover" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default GroupFilesPanel
