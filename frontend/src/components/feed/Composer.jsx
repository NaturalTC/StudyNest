import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Globe2, Users } from 'lucide-react'
import { Avatar } from '../ui'
import { useAuth } from '../../context/AuthContext'
import { getMyGroups } from '../../lib/feedApi'

const MAX = 5000
const WARN_AT = MAX - 300

/**
 * "What are you studying?" box. Collapsed it's a pill; expanded it's a textarea with an
 * audience picker. onSubmit({ content, groupId, groupName }) resolves true once saved;
 * on false the draft comes back so nothing is lost.
 * ref exposes { focus() } so the empty state can open it.
 */
export default function Composer({ onSubmit, ref }) {
  const { profile } = useAuth()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [audience, setAudience] = useState('')
  const [groups, setGroups] = useState([])
  const taRef = useRef(null)
  const cardRef = useRef(null)

  const firstName = (profile?.name ?? '').trim().split(/\s+/)[0] || 'there'

  useImperativeHandle(ref, () => ({
    focus: () => {
      setOpen(true)
      cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      requestAnimationFrame(() => taRef.current?.focus())
    },
  }), [])

  useEffect(() => {
    let alive = true
    getMyGroups()
      .then(g => { if (alive) setGroups(Array.isArray(g) ? g : []) })
      .catch(() => {})
    return () => { alive = false }
  }, [])

  useEffect(() => {
    const el = taRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 96), 360)}px`
  }, [text, open])

  const trimmed = text.trim()
  const over = text.length > MAX
  const canPost = trimmed.length > 0 && !over

  // Optimistic: the parent shows the post right away, so close now and only
  // reopen with the draft if the server rejects it.
  const submit = async () => {
    if (!canPost) return
    const group = groups.find(g => String(g.id) === audience)
    const draft = text
    setText('')
    setOpen(false)
    const ok = await onSubmit({ content: trimmed, groupId: group ? group.id : null, groupName: group?.name ?? null })
    if (!ok) {
      setText(t => t || draft)
      setOpen(true)
      requestAnimationFrame(() => taRef.current?.focus())
    }
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit() }
    if (e.key === 'Escape' && !text.trim()) { e.preventDefault(); setOpen(false) }
  }

  const AudienceIcon = audience ? Users : Globe2

  return (
    <section ref={cardRef} aria-label="Create a post" className="rounded-xl border border-line/70 bg-surface p-4 shadow-lift">
      <div className="flex items-start gap-3">
        <Avatar name={profile?.name} src={profile?.profilePicURL} size="md" />
        {!open ? (
          <button type="button" onClick={() => { setOpen(true); requestAnimationFrame(() => taRef.current?.focus()) }}
            className="flex h-10 flex-1 items-center rounded-full bg-sunken px-4 text-left text-sm text-muted transition-colors hover:bg-line/70">
            What are you studying, {firstName}?
          </button>
        ) : (
          <div className="min-w-0 flex-1">
            <textarea ref={taRef} value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={`What are you studying, ${firstName}?`}
              aria-label="Post text"
              className="block w-full resize-none rounded-xl bg-sunken px-4 py-3 text-base text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-action/30" />
          </div>
        )}
      </div>

      {open && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 sm:pl-[52px]">
          <label className="relative inline-flex items-center">
            <span className="sr-only">Audience</span>
            <AudienceIcon className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted" aria-hidden="true" />
            <select value={audience} onChange={(e) => setAudience(e.target.value)} 
              className="max-w-[16rem] appearance-none truncate rounded-lg bg-sunken py-1.5 pl-8 pr-7 text-xs font-semibold text-ink hover:bg-line/70 focus:outline-none focus:ring-2 focus:ring-action/30">
              <option value="">Everyone at Westfield</option>
              {groups.length > 0 && (
                <optgroup label="Your groups">
                  {groups.map(g => <option key={g.id} value={String(g.id)}>{g.name}</option>)}
                </optgroup>
              )}
            </select>
            <span className="pointer-events-none absolute right-2.5 text-[9px] text-muted" aria-hidden="true">▼</span>
          </label>

          <div className="flex items-center gap-3">
            {text.length > WARN_AT && (
              <span className={`text-xs font-semibold tabular-nums ${over ? 'text-bad' : 'text-muted'}`} aria-live="polite">
                {over ? `${text.length - MAX} over limit` : `${MAX - text.length} left`}
              </span>
            )}
            {!text && (
              <button type="button" onClick={() => setOpen(false)} className="btn-ghost btn-sm">Cancel</button>
            )}
            <button type="button" onClick={submit} disabled={!canPost} className="btn-primary btn-sm min-w-[72px]">
              Post
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
