import { useState, useRef, useEffect, useId } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, X, Users, UserRound, ArrowRight } from 'lucide-react'
import api from '../api/axios'
import GroupThumb from './GroupThumb'
import { Avatar, Spinner } from './ui'

const MAX_EACH = 5

function matchesGroup(g, q) {
  const s = q.toLowerCase()
  return g.name?.toLowerCase().includes(s)
    || g.course?.courseCode?.toLowerCase().includes(s)
    || g.course?.courseName?.toLowerCase().includes(s)
}

/**
 * "Search StudyNest": people come from GET /friends/search, groups from GET /groups
 * (loaded once on first focus and filtered locally). Arrow keys move through results,
 * Enter opens the highlighted one or the best match.
 */
export default function GlobalSearch({ autoFocus = false, onDone, className = '' }) {
  const navigate = useNavigate()
  const listId = useId()
  const wrapRef = useRef(null)
  const inputRef = useRef(null)
  const timer = useRef(null)
  const seq = useRef(0)
  const groupsLoaded = useRef(false)

  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [people, setPeople] = useState([])
  const [peopleLoading, setPeopleLoading] = useState(false)
  const [groups, setGroups] = useState([])
  const [myGroupIds, setMyGroupIds] = useState(() => new Set())

  useEffect(() => {
    const away = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', away)
    return () => { document.removeEventListener('mousedown', away); clearTimeout(timer.current) }
  }, [])

  const loadGroups = () => {
    if (groupsLoaded.current) return
    groupsLoaded.current = true
    Promise.all([
      api.get('/groups').catch(() => ({ data: [] })),
      api.get('/groups/my').catch(() => ({ data: [] })),
    ]).then(([all, mine]) => {
      setGroups(Array.isArray(all.data) ? all.data : [])
      setMyGroupIds(new Set((Array.isArray(mine.data) ? mine.data : []).map(g => g.id)))
    })
  }

  const onChange = (value) => {
    setQ(value)
    setOpen(true)
    setActive(-1)
    clearTimeout(timer.current)
    const term = value.trim()
    const id = ++seq.current
    if (!term) { setPeople([]); setPeopleLoading(false); return }
    setPeopleLoading(true)
    timer.current = setTimeout(() => {
      api.get(`/friends/search?q=${encodeURIComponent(term)}`)
        .then(res => { if (id === seq.current) setPeople(Array.isArray(res.data) ? res.data : []) })
        .catch(() => { if (id === seq.current) setPeople([]) })
        .finally(() => { if (id === seq.current) setPeopleLoading(false) })
    }, 250)
  }

  const term = q.trim()
  const groupHits = term ? groups.filter(g => matchesGroup(g, term)).slice(0, MAX_EACH) : []
  const peopleHits = term ? people.slice(0, MAX_EACH) : []
  const results = [
    ...peopleHits.map(p => ({ kind: 'person', key: `p${p.profileId}`, item: p })),
    ...groupHits.map(g => ({ kind: 'group', key: `g${g.id}`, item: g })),
  ]

  const finish = (path) => {
    setOpen(false)
    setQ('')
    setPeople([])
    setActive(-1)
    inputRef.current?.blur()
    navigate(path)
    onDone?.()
  }

  const pathFor = (r) => {
    if (r.kind === 'person') return `/friends?q=${encodeURIComponent(r.item.name ?? term)}`
    if (myGroupIds.has(r.item.id)) return `/group-chat/${r.item.id}`
    return `/study-groups?q=${encodeURIComponent(r.item.name ?? term)}`
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault(); setOpen(true)
      setActive(i => (results.length ? (i + 1) % results.length : -1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive(i => (results.length ? (i <= 0 ? results.length - 1 : i - 1) : -1))
    } else if (e.key === 'Enter') {
      if (!term) return
      e.preventDefault()
      const pick = results[active] ?? results[0]
      if (pick) finish(pathFor(pick))
      else finish(`/friends?q=${encodeURIComponent(term)}`)
    } else if (e.key === 'Escape') {
      if (open) { e.stopPropagation(); setOpen(false) } else onDone?.()
    }
  }

  const showPanel = open && term.length > 0
  const optionId = (i) => `${listId}-opt-${i}`

  const row = 'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors'

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-label="Search StudyNest"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showPanel && active >= 0 ? optionId(active) : undefined}
        placeholder="Search StudyNest"
        autoFocus={autoFocus}
        autoComplete="off"
        value={q}
        onFocus={() => { loadGroups(); setOpen(true) }}
        onChange={e => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        className="h-10 w-full rounded-full border border-transparent bg-sunken pl-9 pr-9 text-sm text-ink placeholder:text-muted transition-colors focus:border-action focus:bg-surface focus:outline-none focus:ring-4 focus:ring-action/15 [&::-webkit-search-cancel-button]:hidden"
      />
      {q && (
        <button type="button" onClick={() => { onChange(''); inputRef.current?.focus() }}
          className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-line hover:text-ink"
          aria-label="Clear search">
          <X className="h-4 w-4" />
        </button>
      )}

      {showPanel && (
        <div className="absolute left-0 right-0 top-12 z-50 min-w-[18rem] overflow-hidden rounded-xl border border-line bg-surface p-1.5 shadow-pop animate-fade-in">
          <ul id={listId} role="listbox" aria-label="Search results" className="max-h-[60vh] overflow-y-auto scroll-thin">
            {results.map((r, i) => {
              const on = i === active
              const first = i === 0 || results[i - 1].kind !== r.kind
              return (
                <li key={r.key} role="presentation">
                  {first && (
                    <p className="px-2.5 pb-1 pt-2 text-2xs font-semibold uppercase tracking-wide text-muted" aria-hidden="true">
                      {r.kind === 'person' ? 'People' : 'Study groups'}
                    </p>
                  )}
                  <div
                    id={optionId(i)}
                    role="option"
                    aria-selected={on}
                    onMouseDown={e => e.preventDefault()}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => finish(pathFor(r))}
                    className={`${row} cursor-pointer ${on ? 'bg-sunken' : 'hover:bg-sunken'}`}
                  >
                    {r.kind === 'person' ? (
                      <>
                        <Avatar name={r.item.name} src={r.item.profilePicURL} size="md" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-ink">{r.item.name}</span>
                          <span className="block truncate text-2xs text-muted">
                            {[r.item.major, r.item.year].filter(Boolean).join(', ') || 'Student'}
                            {r.item.sharedGroupName ? `, also in ${r.item.sharedGroupName}` : ''}
                          </span>
                        </span>
                        <UserRound className="h-4 w-4 flex-shrink-0 text-muted" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        <span className="overflow-hidden rounded-full"><GroupThumb group={r.item} size="h-10 w-10" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-ink">{r.item.name}</span>
                          <span className="block truncate text-2xs text-muted">
                            {r.item.course?.courseCode}
                            {myGroupIds.has(r.item.id) ? ', you’re a member' : ''}
                          </span>
                        </span>
                        <Users className="h-4 w-4 flex-shrink-0 text-muted" aria-hidden="true" />
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>

          {peopleLoading && results.length === 0 && (
            <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted"><Spinner className="h-4 w-4" /> Searching…</div>
          )}
          {!peopleLoading && results.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-muted">No people or groups match “{term}”.</p>
          )}

          <div className="mt-1 border-t border-line pt-1">
            <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => finish(`/friends?q=${encodeURIComponent(term)}`)}
              className={`${row} text-sm font-semibold text-action hover:bg-sunken`}>
              <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-action-soft"><Search className="h-4 w-4" /></span>
              <span className="min-w-0 flex-1 truncate">See all people named “{term}”</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="sr-only" aria-live="polite">
            {peopleLoading ? 'Searching' : `${results.length} ${results.length === 1 ? 'result' : 'results'}`}
          </p>
        </div>
      )}
    </div>
  )
}
