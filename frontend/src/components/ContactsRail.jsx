import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, UserPlus, Check, MessageCircle } from 'lucide-react'
import api from '../api/axios'
import { useAuth } from '../context/AuthContext'
import { useMeetings } from '../context/MeetingsContext'
import { useToast } from '../context/ToastContext'
import { Avatar } from './ui'

const FRIENDS_PREVIEW = 12
const SUGGESTIONS_PREVIEW = 3

function sessionWhen(iso) {
  const d = new Date(iso)
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1)
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (d.toDateString() === today.toDateString()) return `Today, ${time}`
  if (d.toDateString() === tomorrow.toDateString()) return `Tomorrow, ${time}`
  return `${d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}, ${time}`
}

function SectionHead({ id, title, to, linkLabel = 'See all' }) {
  return (
    <div className="flex items-center justify-between px-2 pb-1">
      <h2 id={id} className="text-base font-bold text-muted">{title}</h2>
      {to && <Link to={to} className="rounded-md px-1.5 py-0.5 text-sm font-semibold text-action hover:bg-sunken">{linkLabel}</Link>}
    </div>
  )
}

function SkeletonRows({ n = 3 }) {
  return (
    <ul className="space-y-1 px-2 py-1" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <li key={i} className="flex items-center gap-3 py-1">
          <span className="h-9 w-9 animate-pulse rounded-full bg-sunken" />
          <span className="h-3 w-36 animate-pulse rounded bg-sunken" />
        </li>
      ))}
    </ul>
  )
}

/**
 * Right rail: next 3 study sessions (MeetingsContext / GET /meetings/upcoming),
 * friends as contacts (GET /friends, click opens /dm/{profileId}) and suggested
 * classmates (GET /friends/suggestions, Add sends POST /friends/request/{profileId}).
 */
export default function ContactsRail() {
  const { profile } = useAuth()
  const { upcoming, loadingUpcoming, fetchUpcoming } = useMeetings()
  const { addToast } = useToast()
  const isDemo = !profile || profile.id === 'demo'

  const [friends, setFriends] = useState([])
  const [suggestions, setSuggestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [requested, setRequested] = useState(() => new Set())
  const [pending, setPending] = useState(null)

  useEffect(() => {
    if (isDemo) return
    fetchUpcoming()
  }, [isDemo, fetchUpcoming])

  useEffect(() => {
    if (isDemo) return
    let alive = true
    Promise.all([
      api.get('/friends').catch(() => ({ data: [] })),
      api.get('/friends/suggestions').catch(() => ({ data: [] })),
    ]).then(([fr, sug]) => {
      if (!alive) return
      const list = Array.isArray(fr.data) ? fr.data : []
      setFriends([...list].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '')))
      setSuggestions(Array.isArray(sug.data) ? sug.data : [])
      setLoading(false)
    })
    return () => { alive = false }
  }, [isDemo])

  const addFriend = async (person) => {
    setPending(person.profileId)
    try {
      await api.post(`/friends/request/${person.profileId}`)
      setRequested(prev => new Set(prev).add(person.profileId))
      addToast?.({ title: 'Friend request sent', description: `${person.name} will see it in their requests.`, type: 'success' })
    } catch (err) {
      if (err.response?.status === 409) setRequested(prev => new Set(prev).add(person.profileId))
      else addToast?.({ title: 'Couldn’t send request', description: 'Try again in a moment.', type: 'error' })
    } finally {
      setPending(null)
    }
  }

  const sessions = upcoming.slice(0, 3)
  const friendsShown = friends.slice(0, FRIENDS_PREVIEW)
  const suggestionsShown = suggestions.slice(0, SUGGESTIONS_PREVIEW)

  const row = 'flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-sunken'

  return (
    <div className="space-y-1 pb-6">
      {/* Upcoming sessions */}
      <section aria-labelledby="rail-sessions">
        <SectionHead id="rail-sessions" title="Upcoming sessions" to="/meetings" />
        {loadingUpcoming && sessions.length === 0 ? <SkeletonRows n={2} /> : sessions.length === 0 ? (
          <p className="px-2 py-2 text-sm text-muted">
            Nothing scheduled. <Link to="/meetings" className="font-semibold text-action hover:underline">Plan a session</Link>
          </p>
        ) : (
          <ul className="space-y-0.5">
            {sessions.map(s => {
              const d = new Date(s.scheduledAt)
              const to = s.studyGroup?.id ? `/group-chat/${s.studyGroup.id}` : '/meetings'
              return (
                <li key={s.id}>
                  <Link to={to} className={row}>
                    <span className="flex h-10 w-10 flex-shrink-0 flex-col items-center justify-center overflow-hidden rounded-lg bg-surface text-center shadow-lift ring-1 ring-line">
                      <span className="text-[9px] font-bold uppercase leading-3 text-bad">{d.toLocaleDateString([], { month: 'short' })}</span>
                      <span className="text-sm font-bold leading-4 text-ink">{d.getDate()}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink">{s.studyGroup?.name ?? 'Study session'}</span>
                      <span className="block truncate text-2xs font-semibold text-action">{sessionWhen(s.scheduledAt)}</span>
                      {s.location && (
                        <span className="flex items-center gap-1 truncate text-2xs text-muted"><MapPin className="h-3 w-3 flex-shrink-0" aria-hidden="true" />{s.location}</span>
                      )}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <div className="mx-2 !my-3 border-t border-line" />

      {/* Friends */}
      <section aria-labelledby="rail-friends">
        <SectionHead id="rail-friends" title="Friends" to="/friends" />
        {isDemo ? null : loading ? <SkeletonRows /> : friends.length === 0 ? (
          <p className="px-2 py-2 text-sm text-muted">
            No friends yet. <Link to="/friends" className="font-semibold text-action hover:underline">Find classmates</Link>
          </p>
        ) : (
          <ul className="space-y-0.5">
            {friendsShown.map(f => (
              <li key={f.friendshipId ?? f.profileId}>
                <Link to={`/dm/${f.profileId}`} className={`${row} group`} aria-label={`Message ${f.name}`}>
                  <Avatar name={f.name} src={f.profilePicURL} size="sm" className="!h-9 !w-9" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-ink">{f.name}</span>
                    {f.major && <span className="block truncate text-2xs text-muted">{f.major}</span>}
                  </span>
                  <MessageCircle className="h-4 w-4 flex-shrink-0 text-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true" />
                </Link>
              </li>
            ))}
            {friends.length > FRIENDS_PREVIEW && (
              <li><Link to="/friends" className={`${row} font-semibold text-action`}>See all {friends.length} friends</Link></li>
            )}
          </ul>
        )}
      </section>

      {/* Suggested classmates */}
      {!isDemo && !loading && suggestionsShown.length > 0 && (
        <>
          <div className="mx-2 !my-3 border-t border-line" />
          <section aria-labelledby="rail-suggested">
            <SectionHead id="rail-suggested" title="Suggested classmates" to="/friends" />
            <ul className="space-y-0.5">
              {suggestionsShown.map(s => {
                const sent = requested.has(s.profileId)
                return (
                  <li key={s.profileId} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-sunken">
                    <Avatar name={s.name} src={s.profilePicURL} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{s.name}</span>
                      <span className="block truncate text-2xs text-muted">
                        {s.sharedGroupName ? `Also in ${s.sharedGroupName}` : [s.major, s.year].filter(Boolean).join(', ') || 'Westfield State'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => addFriend(s)}
                      disabled={sent || pending === s.profileId}
                      className={`btn-sm btn flex-shrink-0 ${sent ? 'bg-sunken text-muted' : 'bg-action-soft text-action hover:bg-action hover:text-white dark:hover:text-owl'}`}
                      aria-label={sent ? `Request sent to ${s.name}` : `Add ${s.name} as a friend`}
                    >
                      {sent ? <><Check className="h-3.5 w-3.5" /> Sent</> : <><UserPlus className="h-3.5 w-3.5" /> Add</>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  )
}
