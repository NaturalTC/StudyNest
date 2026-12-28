import { useEffect, useRef, useState } from 'react'
import { SendHorizontal } from 'lucide-react'
import { Avatar, Spinner } from '../ui'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { addComment, deleteComment, getComments, errorMessage } from '../../lib/feedApi'
import RelativeTime from './RelativeTime'
import LinkifiedText from './LinkifiedText'

const MAX = 2000

function CommentBubble({ comment, canDelete, onDelete, deleting }) {
  return (
    <li className={`flex gap-2 ${deleting ? 'opacity-50' : ''}`}>
      <Avatar name={comment.author?.name} src={comment.author?.profilePicURL} size="sm" className="mt-0.5" />
      <div className="min-w-0">
        <div className="inline-block max-w-full rounded-2xl bg-sunken px-3 py-2">
          <p className="text-xs font-bold text-ink">{comment.author?.name}</p>
          <p className="whitespace-pre-line break-words text-sm text-ink">
            <LinkifiedText text={comment.content} />
          </p>
        </div>
        <div className="mt-0.5 flex items-center gap-3 px-3 text-2xs font-semibold text-muted">
          <RelativeTime value={comment.createdAt} />
          {canDelete && (
            <button type="button" onClick={onDelete} disabled={deleting}
              className="hover:text-bad hover:underline" aria-label={`Delete comment by ${comment.author?.name}`}>
              Delete
            </button>
          )}
        </div>
      </div>
    </li>
  )
}

/**
 * Comment thread under a post: the post's recentComments, "View all" to load the rest,
 * and the "Write a comment…" box (Enter sends, Shift+Enter for a new line).
 */
export default function Comments({ post, onPostChange, inputRef, showInput }) {
  const { profile } = useAuth()
  const { addToast } = useToast()
  const [all, setAll] = useState(null)        // full list once "View all" is used
  const [loadingAll, setLoadingAll] = useState(false)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const localRef = useRef(null)
  const taRef = inputRef ?? localRef

  // Grow the textarea with its content.
  useEffect(() => {
    const el = taRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [text, taRef])

  const recent = post.recentComments ?? []
  const shown = all ?? recent
  const hidden = Math.max(0, post.commentCount - shown.length)

  const loadAll = async () => {
    setLoadingAll(true)
    try {
      setAll(await getComments(post.id))
    } catch (err) {
      addToast({ title: "Couldn't load comments", description: errorMessage(err), type: 'error' })
    } finally {
      setLoadingAll(false)
    }
  }

  const send = async () => {
    const content = text.trim()
    if (!content || content.length > MAX || sending) return
    setSending(true)
    try {
      const c = await addComment(post.id, content, profile && {
        id: profile.id, name: profile.name, major: profile.major, year: profile.year, profilePicURL: profile.profilePicURL,
      })
      setText('')
      setAll(prev => prev && [...prev, c])
      onPostChange(p => ({ ...p, commentCount: p.commentCount + 1, recentComments: [...(p.recentComments ?? []), c].slice(-2) }))
    } catch (err) {
      addToast({ title: "Couldn't post your comment", description: errorMessage(err), type: 'error' })
    } finally {
      setSending(false)
      taRef.current?.focus()
    }
  }

  const remove = async (c) => {
    setDeletingId(c.id)
    try {
      await deleteComment(c.id)
      setAll(prev => prev && prev.filter(x => x.id !== c.id))
      onPostChange(p => ({
        ...p,
        commentCount: Math.max(0, p.commentCount - 1),
        recentComments: (p.recentComments ?? []).filter(x => x.id !== c.id),
      }))
    } catch (err) {
      addToast({ title: "Couldn't delete comment", description: errorMessage(err), type: 'error' })
    } finally {
      setDeletingId(null)
    }
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send()
    }
  }

  if (!showInput && shown.length === 0) return null
  const over = text.length > MAX

  return (
    <div className="space-y-3 border-t border-line px-4 pb-4 pt-3">
      {hidden > 0 && (
        <button type="button" onClick={loadAll} disabled={loadingAll}
          className="flex items-center gap-2 text-sm font-semibold text-muted hover:text-ink hover:underline">
          {loadingAll && <Spinner className="h-3.5 w-3.5" />}
          View {recent.length > 0 ? 'all ' : ''}{post.commentCount} {post.commentCount === 1 ? 'comment' : 'comments'}
        </button>
      )}

      {shown.length > 0 && (
        <ul className="space-y-2.5" aria-label="Comments">
          {shown.map(c => (
            <CommentBubble key={c.id} comment={c}
              canDelete={c.mine || post.mine}
              deleting={deletingId === c.id}
              onDelete={() => remove(c)} />
          ))}
        </ul>
      )}

      {showInput && (
        <div className="flex items-start gap-2">
          <Avatar name={profile?.name} src={profile?.profilePicURL} size="sm" />
          <div className={`flex min-w-0 flex-1 items-end rounded-2xl bg-sunken pr-1 transition-shadow focus-within:ring-2 ${over ? 'ring-2 ring-bad/40' : 'focus-within:ring-action/30'}`}>
            <textarea ref={taRef} rows={1} value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Write a comment…"
              aria-label="Write a comment"
              disabled={sending}
              className="max-h-40 min-h-[38px] flex-1 resize-none bg-transparent px-3 py-2 text-sm text-ink placeholder:text-muted focus:outline-none" />
            {text.length > MAX - 200 && (
              <span className={`mb-2.5 text-2xs font-semibold ${over ? 'text-bad' : 'text-muted'}`} aria-live="polite">
                {MAX - text.length}
              </span>
            )}
            <button type="button" onClick={send} disabled={!text.trim() || over || sending}
              aria-label="Send comment"
              className="mb-0.5 rounded-full p-2 text-action transition-colors hover:bg-action-soft disabled:text-muted/50 disabled:hover:bg-transparent">
              {sending ? <Spinner className="h-4 w-4" /> : <SendHorizontal className="h-4 w-4" />}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
