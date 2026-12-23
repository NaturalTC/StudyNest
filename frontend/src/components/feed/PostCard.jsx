import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Globe2, Users, MessageCircle, MoreHorizontal, Trash2 } from 'lucide-react'
import { Avatar, Modal } from '../ui'
import { useToast } from '../../context/ToastContext'
import { setReaction, clearReaction, errorMessage } from '../../lib/feedApi'
import { applyReaction, topReactions } from './reactions'
import ReactionButton from './ReactionButton'
import Comments from './Comments'
import RelativeTime from './RelativeTime'
import LinkifiedText from './LinkifiedText'

const CLAMP_CHARS = 420
const CLAMP_LINES = 7

// Cut long posts at a word boundary near CLAMP_CHARS (or after CLAMP_LINES lines).
function clampText(text) {
  const lines = text.split('\n')
  let cut = text.length
  if (lines.length > CLAMP_LINES) cut = lines.slice(0, CLAMP_LINES).join('\n').length
  if (cut > CLAMP_CHARS) {
    const space = text.lastIndexOf(' ', CLAMP_CHARS)
    cut = space > CLAMP_CHARS * 0.6 ? space : CLAMP_CHARS
  }
  return cut < text.length ? text.slice(0, cut).trimEnd() : null
}

function AudienceChip({ post }) {
  if (post.groupId == null) {
    return (
      <span className="inline-flex items-center gap-1" title="Everyone at Westfield">
        <Globe2 className="h-3 w-3" aria-hidden="true" /> Everyone
      </span>
    )
  }
  return (
    <Link to={`/group-chat/${post.groupId}`}
      className="inline-flex min-w-0 items-center gap-1 rounded-full bg-sunken px-2 py-px font-semibold text-ink hover:bg-action-soft hover:text-action">
      <Users className="h-3 w-3 flex-shrink-0" aria-hidden="true" />
      <span className="truncate">{post.groupName ?? 'Study group'}</span>
    </Link>
  )
}

function PostMenu({ onDelete }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(o => !o)}
        aria-label="Post options" aria-haspopup="menu" aria-expanded={open}
        className="-mr-1 rounded-full p-2 text-muted transition-colors hover:bg-sunken hover:text-ink">
        <MoreHorizontal className="h-5 w-5" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-20 mt-1 w-48 animate-fade-in rounded-xl border border-line bg-surface p-1.5 shadow-pop">
          <button type="button" role="menuitem" autoFocus
            onClick={() => { setOpen(false); onDelete() }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold text-bad hover:bg-bad-soft">
            <Trash2 className="h-4 w-4" /> Delete post
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * One feed post. Owns its reaction calls (optimistic, rolled back on error) and
 * reports changes up through onChange(updater) / onDelete().
 */
export default function PostCard({ post, onChange, onDelete }) {
  const { addToast } = useToast()
  const [expanded, setExpanded] = useState(false)
  const [showInput, setShowInput] = useState(false)
  const [focusNonce, setFocusNonce] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const inputRef = useRef(null)
  const reactSeq = useRef(0)
  const pending = !!post.pending

  useEffect(() => {
    if (focusNonce) inputRef.current?.focus()
  }, [focusNonce])

  const react = async (type) => {
    const before = post
    const seq = ++reactSeq.current
    onChange(p => applyReaction(p, type))
    try {
      const updated = type ? await setReaction(post.id, type) : await clearReaction(post.id)
      // Ignore stale responses if the user changed their reaction again meanwhile.
      if (seq === reactSeq.current && updated) onChange(p => ({ ...p, ...updated, recentComments: p.recentComments, commentCount: p.commentCount }))
    } catch (err) {
      if (seq === reactSeq.current) {
        onChange(p => ({ ...p, reactionCounts: before.reactionCounts, totalReactions: before.totalReactions, myReaction: before.myReaction }))
      }
      addToast({ title: "Couldn't save your reaction", description: errorMessage(err), type: 'error' })
    }
  }

  const focusComment = () => {
    setShowInput(true)
    setFocusNonce(n => n + 1)
  }

  const clamped = expanded ? null : clampText(post.content ?? '')
  const tops = topReactions(post.reactionCounts)
  const author = post.author ?? {}
  const sub = [author.major, author.year].filter(Boolean).join(' · ')

  return (
    <article aria-label={`Post by ${author.name}`}
      className={`rounded-xl border border-line/70 bg-surface shadow-lift transition-opacity ${pending ? 'opacity-70' : ''}`}>
      {/* Header */}
      <header className="flex items-start gap-3 px-4 pt-4">
        <Avatar name={author.name} src={author.profilePicURL} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-ink">{author.name}</p>
          <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-2xs text-muted">
            {sub && <><span className="truncate">{sub}</span><span aria-hidden="true">·</span></>}
            {pending ? <span>Posting…</span> : <RelativeTime value={post.createdAt} className="hover:underline" />}
            <span aria-hidden="true">·</span>
            <AudienceChip post={post} />
          </div>
        </div>
        {post.mine && !pending && <PostMenu onDelete={() => setConfirming(true)} />}
      </header>

      {/* Body */}
      <div className="whitespace-pre-line break-words px-4 pb-3 pt-3 text-[0.9375rem] leading-relaxed text-ink">
        <LinkifiedText text={clamped ?? post.content ?? ''} />
        {clamped && (
          <>
            {'… '}
            <button type="button" onClick={() => setExpanded(true)} className="font-semibold text-ink hover:underline">
              See more
            </button>
          </>
        )}
      </div>

      {/* Summary row */}
      {(post.totalReactions > 0 || post.commentCount > 0) && (
        <div className="mx-4 flex items-center justify-between gap-3 py-2 text-xs text-muted">
          {post.totalReactions > 0 ? (
            <span className="flex items-center gap-1.5"
              aria-label={`${post.totalReactions} ${post.totalReactions === 1 ? 'reaction' : 'reactions'}: ${tops.map(r => r.label).join(', ')}`}>
              <span className="flex -space-x-1" aria-hidden="true">
                {tops.map(r => (
                  <span key={r.type} className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-sunken text-[13px] ring-2 ring-surface">
                    {r.emoji}
                  </span>
                ))}
              </span>
              <span aria-hidden="true">{post.totalReactions}</span>
            </span>
          ) : <span />}
          {post.commentCount > 0 && (
            <button type="button" onClick={focusComment} className="hover:text-ink hover:underline">
              {post.commentCount} {post.commentCount === 1 ? 'comment' : 'comments'}
            </button>
          )}
        </div>
      )}

      {/* Action bar */}
      <div className="mx-3 flex items-center gap-1 border-t border-line py-1">
        <ReactionButton current={post.myReaction} onReact={react} disabled={pending} />
        <button type="button" onClick={focusComment} disabled={pending}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold text-muted transition-colors hover:bg-sunken disabled:opacity-50">
          <MessageCircle className="h-[18px] w-[18px]" aria-hidden="true" /> Comment
        </button>
      </div>

      {!pending && (
        <Comments post={post} onPostChange={onChange} inputRef={inputRef}
          showInput={showInput || post.commentCount > 0} />
      )}

      <Modal open={confirming} onClose={() => setConfirming(false)} title="Delete post?" size="sm">
        <p className="text-sm text-muted">This removes the post and its comments for everyone. You can't undo this.</p>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => setConfirming(false)}>Cancel</button>
          <button type="button" className="btn-danger" autoFocus onClick={() => { setConfirming(false); onDelete() }}>
            <Trash2 className="h-4 w-4" /> Delete
          </button>
        </div>
      </Modal>
    </article>
  )
}
