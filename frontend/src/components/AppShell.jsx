import { useState, useRef, useEffect } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Users, MessagesSquare, CalendarDays, UserRound, Trophy, Bell, Moon, Sun,
  LogOut, KeyRound, CalendarClock, Award, UserPlus, MessageCircle, CalendarX, X,
  GraduationCap, LayoutDashboard, Globe, ExternalLink, AlarmClock, AtSign,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useEvents } from '../context/EventsContext'
import { useNotifications } from '../context/NotificationContext'
import { useUnread } from '../context/UnreadContext'
import OwlLogo from './OwlLogo'
import { Avatar } from './ui'

const NAV = [
  { label: 'Study groups', to: '/study-groups', icon: Users },
  { label: 'Chats',        to: '/group-chat',   icon: MessagesSquare, match: ['/group-chat', '/dm'], badge: 'unread' },
  { label: 'Meetings',     to: '/meetings',     icon: CalendarDays },
  { label: 'Friends',      to: '/friends',      icon: UserRound },
  { label: 'Leaderboard',  to: '/leaderboard',  icon: Trophy },
]

// Westfield State's own sites. They open in a new tab.
const CAMPUS_LINKS = [
  { label: 'Plato',            href: 'https://www.westfield.ma.edu/plato/', icon: GraduationCap },
  { label: 'myWestfield',      href: 'https://my.westfield.ma.edu',         icon: LayoutDashboard },
  { label: 'University website', href: 'https://www.westfield.ma.edu',        icon: Globe },
]

function CampusLink({ link, className }) {
  const Icon = link.icon
  return (
    <a href={link.href} target="_blank" rel="noopener noreferrer" className={`group ${className}`}>
      <Icon className="h-4 w-4 flex-shrink-0 text-muted" />
      <span className="flex-1">{link.label}</span>
      <ExternalLink className="h-3.5 w-3.5 text-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}

const NOTIF_ICON = {
  SESSION_SCHEDULED:   CalendarClock,
  SESSION_RESCHEDULED: CalendarClock,
  SESSION_CANCELLED:   CalendarX,
  BADGE_EARNED:        Award,
  MEMBER_JOINED:       UserPlus,
  DIRECT_MESSAGE:      MessageCircle,
  SESSION_REMINDER:    AlarmClock,
  MENTION:             AtSign,
}

function formatEventDate(isoStr) {
  const d   = new Date(isoStr)
  const now = new Date(); now.setHours(0, 0, 0, 0)
  const tom = new Date(now); tom.setDate(tom.getDate() + 1)
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (d.toDateString() === now.toDateString()) return `Today at ${time}`
  if (d.toDateString() === tom.toDateString()) return `Tomorrow at ${time}`
  return `${d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} at ${time}`
}

function formatTimeAgo(isoStr) {
  const mins = Math.floor((Date.now() - new Date(isoStr).getTime()) / 60000)
  if (mins < 1)  return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)  return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

function useClickAway(ref, onAway) {
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) onAway() }
    const k = (e) => { if (e.key === 'Escape') onAway() }
    document.addEventListener('mousedown', h)
    document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k) }
  }, [ref, onAway])
}

function NotificationsMenu({ align = 'left' }) {
  const navigate = useNavigate()
  const { getUpcoming, removeEvent } = useEvents()
  const { notifications, unreadCount, markAllAsRead, clearAll } = useNotifications()
  const [open, setOpen] = useState(false)
  const [tab, setTab]   = useState('notifications')
  const [, setTick]     = useState(0)
  const ref = useRef(null)
  useClickAway(ref, () => setOpen(false))

  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 60000)
    return () => clearInterval(id)
  }, [])

  const upcoming = getUpcoming()
  const total    = unreadCount + upcoming.length

  const toggle = () => {
    const next = !open
    setOpen(next)
    if (next) markAllAsRead()
  }

  const go = (n) => {
    setOpen(false)
    if (n.type === 'DIRECT_MESSAGE' && n.relatedEntityId) navigate(`/dm/${n.relatedEntityId}`)
    else if (['MEMBER_JOINED', 'SESSION_SCHEDULED', 'SESSION_RESCHEDULED', 'SESSION_CANCELLED', 'MENTION'].includes(n.type) && n.relatedEntityId)
      navigate(`/group-chat/${n.relatedEntityId}`)
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={toggle}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink transition-colors"
        aria-label={total > 0 ? `Notifications, ${total} new` : 'Notifications'}
        aria-expanded={open}
      >
        <Bell className="h-[18px] w-[18px]" />
        {total > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-bad text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-surface">
            {total > 9 ? '9+' : total}
          </span>
        )}
      </button>

      {open && (
        <div className={`absolute ${align === 'left' ? 'left-0' : 'right-0'} top-11 z-50 w-[22rem] max-w-[calc(100vw-1.5rem)] panel shadow-pop overflow-hidden animate-fade-in`}>
          <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
            <div className="seg">
              <button onClick={() => setTab('notifications')} className={`seg-btn ${tab === 'notifications' ? 'seg-on' : ''}`}>
                Activity{unreadCount > 0 && <span className="ml-1.5 text-bad">{unreadCount}</span>}
              </button>
              <button onClick={() => setTab('events')} className={`seg-btn ${tab === 'events' ? 'seg-on' : ''}`}>
                Reminders{upcoming.length > 0 && <span className="ml-1.5 text-action">{upcoming.length}</span>}
              </button>
            </div>
            {tab === 'notifications' && notifications.length > 0 && (
              <button onClick={clearAll} className="btn-ghost btn-sm">Clear all</button>
            )}
          </div>

          {tab === 'notifications' && (notifications.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted">You're all caught up.</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto scroll-thin divide-y divide-line">
              {notifications.map(n => {
                const Icon = NOTIF_ICON[n.type] ?? Bell
                return (
                  <li key={n.id}>
                    <button onClick={() => go(n)} className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-sunken ${!n.read ? 'bg-action-soft/50' : ''}`}>
                      <span className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-sunken text-action">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm text-ink ${!n.read ? 'font-semibold' : ''}`}>{n.message}</span>
                        <span className="mt-0.5 block text-2xs text-muted">{formatTimeAgo(n.createdAt)}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ))}

          {tab === 'events' && (upcoming.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm text-muted">No reminders coming up.</p>
              <p className="mt-1 text-2xs text-muted">Schedule one from a group chat.</p>
            </div>
          ) : (
            <ul className="max-h-80 overflow-y-auto scroll-thin divide-y divide-line">
              {upcoming.map(ev => (
                <li key={ev.id} className="flex items-start gap-3 px-4 py-3">
                  <span className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-sunken text-action">
                    <CalendarClock className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{ev.title}</p>
                    <p className="text-2xs font-semibold text-action">{formatEventDate(ev.eventDate)}</p>
                    <p className="truncate text-2xs text-muted">{ev.groupName}</p>
                  </div>
                  <button onClick={() => removeEvent(ev.groupId, ev.id)} className="rounded p-1 text-muted hover:text-bad" aria-label={`Remove reminder ${ev.title}`}>
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          ))}
        </div>
      )}
    </div>
  )
}

function AccountMenu({ placement = 'up' }) {
  const { profile, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useClickAway(ref, () => setOpen(false))

  const item = 'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink hover:bg-sunken transition-colors'

  return (
    <div className="relative" ref={ref}>
      {placement === 'up' ? (
        <button
          onClick={() => setOpen(o => !o)}
          className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-sunken transition-colors"
          aria-expanded={open}
        >
          <Avatar name={profile?.name} src={profile?.profilePicURL} size="sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-ink">{profile?.name}</span>
            <span className="block truncate text-2xs text-muted">
              <span className="font-semibold text-lamp">{profile?.points ?? 0} pts</span>
              {profile?.major ? ` in ${profile.major}` : ''}
            </span>
          </span>
        </button>
      ) : (
        <button onClick={() => setOpen(o => !o)} className="rounded-full" aria-label="Account menu" aria-expanded={open}>
          <Avatar name={profile?.name} src={profile?.profilePicURL} size="sm" />
        </button>
      )}

      {open && (
        <div className={`absolute z-50 w-60 panel shadow-pop p-1.5 animate-fade-in ${placement === 'up' ? 'bottom-full left-0 mb-2' : 'right-0 top-11'}`}>
          <button className={item} onClick={() => { setOpen(false); navigate('/profile') }}>
            <UserRound className="h-4 w-4 text-muted" /> Your profile
          </button>
          <button className={item} onClick={() => { setOpen(false); navigate('/change-password') }}>
            <KeyRound className="h-4 w-4 text-muted" /> Change password
          </button>
          <button className={item} onClick={toggleTheme}>
            {theme === 'dark' ? <Sun className="h-4 w-4 text-muted" /> : <Moon className="h-4 w-4 text-muted" />}
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
          {placement === 'down' && (
            <>
              <div className="my-1 border-t border-line" />
              {CAMPUS_LINKS.map(l => <CampusLink key={l.href} link={l} className={item} />)}
            </>
          )}
          <div className="my-1 border-t border-line" />
          <button className={`${item} text-bad`} onClick={() => { setOpen(false); logout() }}>
            <LogOut className="h-4 w-4" /> Log out
          </button>
        </div>
      )}
    </div>
  )
}

function useIsActive() {
  const { pathname } = useLocation()
  return (item) => (item.match ?? [item.to]).some(p => pathname === p || pathname.startsWith(p + '/'))
}

/**
 * Logged-in app frame: sidebar on desktop, top bar + bottom tabs on mobile.
 * `bleed` removes the content padding/max-width (used by full-height chat views).
 */
export default function AppShell({ children, bleed = false }) {
  const isActive = useIsActive()
  const { total: unreadTotal } = useUnread()
  const badgeFor = (item) => (item.badge === 'unread' && unreadTotal > 0 ? (unreadTotal > 99 ? '99+' : String(unreadTotal)) : null)

  return (
    <div className="min-h-screen bg-paper">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-16 items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2.5" aria-label="StudyNest home">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-owl">
              <OwlLogo size={26} />
            </span>
            <span className="font-display text-xl font-semibold tracking-tight text-ink">StudyNest</span>
          </Link>
          <NotificationsMenu align="left" />
        </div>

        <nav className="flex-1 space-y-0.5 px-3 pt-4" aria-label="Main">
          {NAV.map(item => {
            const active = isActive(item)
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  active ? 'bg-action-soft text-action' : 'text-muted hover:bg-sunken hover:text-ink'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                {active && <span className="absolute -left-3 top-1.5 bottom-1.5 w-1 rounded-r bg-action" />}
                <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.25 : 2} />
                <span className="flex-1">{item.label}</span>
                {badgeFor(item) && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-action px-1.5 text-[11px] font-bold text-white dark:text-owl"
                    aria-label={`${badgeFor(item)} unread messages`}>{badgeFor(item)}</span>
                )}
              </NavLink>
            )
          })}

          <div className="pt-6">
            <h2 className="px-3 pb-1.5 text-2xs font-semibold text-muted">Westfield State</h2>
            {CAMPUS_LINKS.map(l => (
              <CampusLink key={l.href} link={l}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold text-muted transition-colors hover:bg-sunken hover:text-ink" />
            ))}
          </div>
        </nav>

        <div className="border-t border-line p-3">
          <AccountMenu placement="up" />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-surface/90 px-4 backdrop-blur lg:hidden">
        <Link to="/" className="flex items-center gap-2" aria-label="StudyNest home">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-owl">
            <OwlLogo size={22} />
          </span>
          <span className="font-display text-lg font-semibold text-ink">StudyNest</span>
        </Link>
        <div className="flex items-center gap-1">
          <NotificationsMenu align="right" />
          <AccountMenu placement="down" />
        </div>
      </header>

      <main className={`lg:pl-64 ${bleed ? '' : 'pb-24 lg:pb-12'}`}>
        {bleed ? children : (
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">{children}</div>
        )}
      </main>

      {/* Mobile bottom tabs */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Main">
        {NAV.map(item => {
          const active = isActive(item)
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${active ? 'text-action' : 'text-muted'}`}
              aria-current={active ? 'page' : undefined}
            >
              <span className="relative">
                <Icon className="h-5 w-5" strokeWidth={active ? 2.25 : 2} />
                {badgeFor(item) && (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-action px-1 text-[10px] font-bold leading-none text-white ring-2 ring-surface dark:text-owl"
                    aria-label={`${badgeFor(item)} unread messages`}>{badgeFor(item)}</span>
                )}
              </span>
              {item.label === 'Study groups' ? 'Groups' : item.label}
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
