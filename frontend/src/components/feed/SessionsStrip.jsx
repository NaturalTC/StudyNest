import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, CalendarDays } from 'lucide-react'
import { getUpcomingSessions } from '../../lib/feedApi'
import { sessionWhen } from '../../lib/feedTime'
import { subjectTone } from '../../lib/subjects'

function initial(name = '') {
  return name.trim().charAt(0).toUpperCase() || 'G'
}

function SessionCard({ s }) {
  const g = s.studyGroup ?? {}
  const { day, time } = sessionWhen(s.scheduledAt)
  const Wrapper = g.id ? Link : 'div'
  return (
    <li className="w-36 flex-shrink-0 snap-start sm:w-40">
      <Wrapper {...(g.id && { to: `/group-chat/${g.id}` })}
        aria-label={`${g.name ?? 'Study session'}, ${day} at ${time}${s.location ? `, ${s.location}` : ''}`}
        className="group relative flex h-48 flex-col overflow-hidden rounded-xl border border-line/70 bg-surface shadow-lift transition-shadow hover:shadow-pop">
        {/* Banner */}
        <div className="relative h-20 bg-gradient-to-br from-owl to-action/70">
          <span className="absolute right-2 top-2 rounded-full bg-black/25 px-2 py-0.5 text-2xs font-bold text-white backdrop-blur-sm">
            {day}
          </span>
        </div>
        {/* Group avatar, story-style ring */}
        <div className="absolute left-3 top-12 rounded-full bg-lamp p-[3px]">
          {g.groupPicURL ? (
            <img src={g.groupPicURL} alt="" className="h-11 w-11 rounded-full border-2 border-surface object-cover" />
          ) : (
            <span className={`flex h-11 w-11 items-center justify-center rounded-full border-2 border-surface font-display text-lg font-bold ${subjectTone(g.course?.courseCode)}`}>
              {initial(g.name)}
            </span>
          )}
        </div>
        <div className="flex min-h-0 flex-1 flex-col px-3 pb-3 pt-7">
          <p className="line-clamp-2 text-xs font-bold leading-snug text-ink group-hover:underline">{g.name ?? 'Study session'}</p>
          <p className="mt-auto text-xs font-semibold text-action">{time}</p>
          {s.location && (
            <p className="mt-0.5 flex items-center gap-1 truncate text-2xs text-muted">
              <MapPin className="h-3 w-3 flex-shrink-0" aria-hidden="true" />
              <span className="truncate">{s.location}</span>
            </p>
          )}
        </div>
      </Wrapper>
    </li>
  )
}

// Story-style strip of your upcoming study sessions. Renders nothing when there are none.
export default function SessionsStrip() {
  const [sessions, setSessions] = useState(null)

  useEffect(() => {
    let alive = true
    getUpcomingSessions()
      .then(list => { if (alive) setSessions(Array.isArray(list) ? list : []) })
      .catch(() => { if (alive) setSessions([]) })
    return () => { alive = false }
  }, [])

  if (sessions === null) {
    return (
      <div className="flex gap-2 overflow-hidden" aria-hidden="true">
        {[0, 1, 2, 3].map(i => <div key={i} className="h-48 w-36 flex-shrink-0 animate-pulse rounded-xl bg-sunken sm:w-40" />)}
      </div>
    )
  }
  if (sessions.length === 0) return null

  return (
    <section aria-labelledby="upcoming-sessions-title">
      <div className="mb-2 flex items-center justify-between px-1">
        <h2 id="upcoming-sessions-title" className="flex items-center gap-1.5 text-sm font-bold text-ink">
          <CalendarDays className="h-4 w-4 text-muted" aria-hidden="true" /> Upcoming sessions
        </h2>
        <Link to="/meetings" className="text-xs font-semibold text-action hover:underline">See all</Link>
      </div>
      <ul className="scroll-thin -mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2">
        {sessions.map(s => <SessionCard key={s.id} s={s} />)}
      </ul>
    </section>
  )
}
