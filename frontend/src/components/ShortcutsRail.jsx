import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronDown, ChevronUp } from 'lucide-react'
import api from '../api/axios'
import { useAuth } from '../context/AuthContext'
import { useUnread } from '../context/UnreadContext'
import GroupThumb from './GroupThumb'
import CampusLink from './CampusLink'
import { Avatar } from './ui'
import { NAV, CAMPUS_LINKS, isNavActive, badgeText } from '../lib/shellNav'

const SHORTCUTS = [
  { ...NAV.friends,     tone: 'bg-action-soft text-action' },
  { ...NAV.groups,      tone: 'bg-good-soft text-good' },
  { ...NAV.chats,       tone: 'bg-action-soft text-action', badge: 'unread' },
  { ...NAV.meetings,    tone: 'bg-bad-soft text-bad' },
  { ...NAV.leaderboard, tone: 'bg-lamp-soft text-lamp' },
]

const GROUPS_PREVIEW = 6

const ROW = 'flex w-full items-center gap-3 rounded-lg px-2 py-2 text-sm font-semibold text-ink transition-colors hover:bg-sunken'

function UnreadPill({ text, label }) {
  if (!text) return null
  return (
    <span className="flex h-5 min-w-5 flex-shrink-0 items-center justify-center rounded-full bg-bad px-1.5 text-[11px] font-bold leading-none text-white"
      aria-label={label}>{text}</span>
  )
}

/**
 * Left rail: profile, shortcuts, the groups you're in (GET /groups/my) with unread
 * counts, and Westfield State links. Meant for <SocialLayout left={...}>.
 */
export default function ShortcutsRail() {
  const { profile } = useAuth()
  const { pathname } = useLocation()
  const { counts, total } = useUnread()
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAll, setShowAll] = useState(false)
  const isDemo = !profile || profile.id === 'demo'

  useEffect(() => {
    if (isDemo) return
    let alive = true
    api.get('/groups/my')
      .then(res => { if (alive) setGroups(Array.isArray(res.data) ? res.data : []) })
      .catch(() => { if (alive) setGroups([]) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [isDemo])

  // Unread chats first, then alphabetical.
  const sorted = [...groups].sort((a, b) =>
    (counts[b.id] ?? 0) - (counts[a.id] ?? 0) || (a.name ?? '').localeCompare(b.name ?? ''))
  const visible = showAll ? sorted : sorted.slice(0, GROUPS_PREVIEW)

  return (
    <nav className="pb-6" aria-label="Shortcuts">
      <Link to="/profile" className={ROW} aria-current={pathname === '/profile' ? 'page' : undefined}>
        <Avatar name={profile?.name} src={profile?.profilePicURL} size="sm" className="!h-9 !w-9" />
        <span className="min-w-0 flex-1 truncate">{profile?.name ?? 'Your profile'}</span>
      </Link>

      <ul className="mt-0.5 space-y-0.5">
        {SHORTCUTS.map(item => {
          const Icon = item.icon
          const active = isNavActive(pathname, item)
          const badge = item.badge === 'unread' ? badgeText(total) : null
          return (
            <li key={item.to}>
              <Link to={item.to} className={`${ROW} ${active ? 'bg-sunken' : ''}`} aria-current={active ? 'page' : undefined}>
                <span className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full ${item.tone}`}>
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                <UnreadPill text={badge} label={badge ? `${badge} unread messages` : undefined} />
              </Link>
            </li>
          )
        })}
      </ul>

      <div className="mx-2 my-3 border-t border-line" />

      <div className="flex items-center justify-between px-2 pb-1">
        <h2 className="text-base font-bold text-muted">Your groups</h2>
        <Link to="/group-chat" className="rounded-md px-1.5 py-0.5 text-sm font-semibold text-action hover:bg-sunken">See all</Link>
      </div>

      {isDemo ? null : loading ? (
        <ul className="space-y-1 px-2 py-1" aria-hidden="true">
          {[0, 1, 2].map(i => (
            <li key={i} className="flex items-center gap-3 py-1">
              <span className="h-9 w-9 animate-pulse rounded-lg bg-sunken" />
              <span className="h-3 w-32 animate-pulse rounded bg-sunken" />
            </li>
          ))}
        </ul>
      ) : groups.length === 0 ? (
        <p className="px-2 py-2 text-sm text-muted">
          You haven't joined a group yet. <Link to="/study-groups" className="font-semibold text-action hover:underline">Find one</Link>
        </p>
      ) : (
        <>
          <ul className="space-y-0.5">
            {visible.map(g => {
              const unread = badgeText(counts[g.id])
              const active = pathname === `/group-chat/${g.id}`
              return (
                <li key={g.id}>
                  <Link to={`/group-chat/${g.id}`} className={`${ROW} ${active ? 'bg-sunken' : ''}`} aria-current={active ? 'page' : undefined}>
                    <GroupThumb group={g} size="h-9 w-9" />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate ${unread ? 'font-bold' : ''}`}>{g.name}</span>
                      {g.course?.courseCode && <span className="block truncate text-2xs font-normal text-muted">{g.course.courseCode}</span>}
                    </span>
                    <UnreadPill text={unread} label={unread ? `${unread} unread` : undefined} />
                  </Link>
                </li>
              )
            })}
          </ul>
          {sorted.length > GROUPS_PREVIEW && (
            <button onClick={() => setShowAll(s => !s)} className={ROW} aria-expanded={showAll}>
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-sunken">
                {showAll ? <ChevronUp className="h-[18px] w-[18px]" /> : <ChevronDown className="h-[18px] w-[18px]" />}
              </span>
              {showAll ? 'See less' : `See ${sorted.length - GROUPS_PREVIEW} more`}
            </button>
          )}
        </>
      )}

      <div className="mx-2 my-3 border-t border-line" />

      <h2 className="px-2 pb-1 text-base font-bold text-muted">Westfield State</h2>
      <ul className="space-y-0.5">
        {CAMPUS_LINKS.map(l => {
          const Icon = l.icon
          return (
            <li key={l.href}>
              <CampusLink link={l} className={ROW}>
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-owl text-white">
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
              </CampusLink>
            </li>
          )
        })}
      </ul>

      <p className="mt-4 px-2 text-2xs text-muted">StudyNest, for Westfield State students</p>
    </nav>
  )
}
