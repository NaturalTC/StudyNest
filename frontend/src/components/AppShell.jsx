import { useState, useRef, useEffect, useCallback } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell, Moon, Sun, LogOut, KeyRound, CalendarClock, Award, UserPlus, MessageCircle,
  CalendarX, X, AlarmClock, AtSign, Search, Menu, ArrowLeft, ChevronRight,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useEvents } from '../context/EventsContext'
import { useNotifications } from '../context/NotificationContext'
import { useUnread } from '../context/UnreadContext'
import OwlLogo from './OwlLogo'
import CampusLink from './CampusLink'
import GlobalSearch from './GlobalSearch'
import { Avatar } from './ui'
import { NAV, TOP_TABS, CAMPUS_LINKS, isNavActive, badgeText } from '../lib/shellNav'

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

// Round icon button used on the right side of the top bar.
const ROUND_BTN = 'relative flex h-10 w-10 items-center justify-center rounded-full bg-sunken text-ink transition-colors hover:bg-line'
const ROUND_BTN_ON = 'relative flex h-10 w-10 items-center justify-center rounded-full bg-action-soft text-action transition-colors'

// Visual only: the owning button's aria-label carries the count.
function CountBadge({ text }) {
  if (!text) return null
  return (
    <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-bad px-1 text-[10px] font-bold leading-none text-white ring-2 ring-surface"
      aria-hidden="true">{text}</span>
  )
}

function NotificationsMenu() {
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
        className={open ? ROUND_BTN_ON : ROUND_BTN}
        aria-label={total > 0 ? `Notifications, ${total} new` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="true"
        title="Notifications"
      >
        <Bell className="h-5 w-5" />
        <CountBadge text={total > 0 ? (total > 9 ? '9+' : String(total)) : null} />
      </button>

      {open && (
        <div className="fixed inset-x-2 top-[3.75rem] z-50 overflow-hidden rounded-xl border border-line bg-surface shadow-pop animate-fade-in sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[24rem]">
          <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-3">
            <h2 className="text-lg font-bold text-ink">Notifications</h2>
            {tab === 'notifications' && notifications.length > 0 && (
              <button onClick={clearAll} className="btn-ghost btn-sm">Clear all</button>
            )}
          </div>
          <div className="px-3 pb-2">
            <div className="seg">
              <button onClick={() => setTab('notifications')} className={`seg-btn ${tab === 'notifications' ? 'seg-on' : ''}`}>
                Activity{unreadCount > 0 && <span className="ml-1.5 text-bad">{unreadCount}</span>}
              </button>
              <button onClick={() => setTab('events')} className={`seg-btn ${tab === 'events' ? 'seg-on' : ''}`}>
                Reminders{upcoming.length > 0 && <span className="ml-1.5 text-action">{upcoming.length}</span>}
              </button>
            </div>
          </div>

          {tab === 'notifications' && (notifications.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted">You're all caught up.</p>
          ) : (
            <ul className="max-h-[calc(100dvh-15rem)] overflow-y-auto sm:max-h-[26rem] scroll-thin px-1.5 pb-1.5">
              {notifications.map(n => {
                const Icon = NOTIF_ICON[n.type] ?? Bell
                return (
                  <li key={n.id}>
                    <button onClick={() => go(n)} className="flex w-full items-start gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-sunken">
                      <span className="mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-action-soft text-action">
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm text-ink ${!n.read ? 'font-semibold' : ''}`}>{n.message}</span>
                        <span className={`mt-0.5 block text-2xs ${!n.read ? 'font-semibold text-action' : 'text-muted'}`}>{formatTimeAgo(n.createdAt)}</span>
                      </span>
                      {!n.read && <span className="mt-3 h-2.5 w-2.5 flex-shrink-0 rounded-full bg-action" aria-label="Unread" />}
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
            <ul className="max-h-[calc(100dvh-15rem)] overflow-y-auto sm:max-h-[26rem] scroll-thin px-1.5 pb-1.5">
              {upcoming.map(ev => (
                <li key={ev.id} className="flex items-start gap-3 rounded-lg px-2.5 py-2.5 hover:bg-sunken">
                  <span className="mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-lamp-soft text-lamp">
                    <CalendarClock className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{ev.title}</p>
                    <p className="text-2xs font-semibold text-action">{formatEventDate(ev.eventDate)}</p>
                    <p className="truncate text-2xs text-muted">{ev.groupName}</p>
                  </div>
                  <button onClick={() => removeEvent(ev.groupId, ev.id)} className="rounded-full p-1.5 text-muted hover:bg-line hover:text-bad" aria-label={`Remove reminder ${ev.title}`}>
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

/** Account actions shared by the avatar menu (desktop) and the Menu sheet (mobile). */
function AccountMenuBody({ onPick, extra = null }) {
  const { profile, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const go = (path) => { onPick(); navigate(path) }

  const item = 'flex w-full items-center gap-3 rounded-lg px-2 py-2 text-sm font-semibold text-ink transition-colors hover:bg-sunken'
  const iconWrap = 'flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-sunken text-ink'
  const FriendsIcon = NAV.friends.icon

  return (
    <>
      <button onClick={() => go('/profile')} className="flex w-full items-center gap-3 rounded-xl p-2 text-left shadow-lift ring-1 ring-line transition-colors hover:bg-sunken">
        <Avatar name={profile?.name} src={profile?.profilePicURL} size="md" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-bold text-ink">{profile?.name ?? 'Your profile'}</span>
          <span className="block truncate text-2xs text-muted">
            <span className="font-semibold text-lamp">{profile?.points ?? 0} pts</span>
            {profile?.major ? ` in ${profile.major}` : ''}
          </span>
        </span>
        <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
      </button>

      <div className="mt-2 space-y-0.5">
        <button className={item} onClick={() => go('/friends')}>
          <span className={iconWrap}><FriendsIcon className="h-[18px] w-[18px]" /></span> Friends
        </button>
        {extra}
        <button className={item} onClick={() => go('/change-password')}>
          <span className={iconWrap}><KeyRound className="h-[18px] w-[18px]" /></span> Change password
        </button>
        <button className={item} onClick={toggleTheme} aria-pressed={theme === 'dark'}>
          <span className={iconWrap}>{theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}</span>
          <span className="flex-1 text-left">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>
      </div>

      <div className="my-2 border-t border-line" />
      <p className="px-2 pb-1 text-2xs font-semibold text-muted">Westfield State</p>
      {CAMPUS_LINKS.map(l => {
        const Icon = l.icon
        return (
          <CampusLink key={l.href} link={l} className={item}>
            <span className={iconWrap}><Icon className="h-[18px] w-[18px]" aria-hidden="true" /></span>
          </CampusLink>
        )
      })}

      <div className="my-2 border-t border-line" />
      <button className={item} onClick={() => { onPick(); logout() }}>
        <span className={iconWrap}><LogOut className="h-[18px] w-[18px]" /></span> Log out
      </button>
    </>
  )
}

function AccountMenu() {
  const { profile } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useClickAway(ref, () => setOpen(false))

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(o => !o)} className="flex rounded-full" aria-label="Account menu" aria-expanded={open} aria-haspopup="true" title="Account">
        <Avatar name={profile?.name} src={profile?.profilePicURL} size="md" className={open ? 'ring-2 ring-action' : ''} />
      </button>
      {open && (
        <div className="fixed inset-x-2 top-[3.75rem] z-50 max-h-[calc(100dvh-8.5rem)] overflow-y-auto md:max-h-[calc(100dvh-4.5rem)] scroll-thin rounded-xl border border-line bg-surface p-2 shadow-pop animate-fade-in sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-80">
          <AccountMenuBody onPick={() => setOpen(false)} />
        </div>
      )}
    </div>
  )
}

/** Center tab with an active underline and a hover tooltip. */
function TopTab({ item, active, badge }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      className="group relative flex h-14 w-14 items-center justify-center lg:w-[72px] xl:w-[88px]"
      aria-label={badge ? `${item.label}, ${badge} unread` : item.label}
      aria-current={active ? 'page' : undefined}
    >
      <span className={`relative flex h-12 w-full items-center justify-center rounded-lg transition-colors ${
        active ? 'text-action' : 'text-muted group-hover:bg-sunken group-hover:text-ink'
      }`}>
        <Icon className="h-6 w-6" strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
        {badge && (
          <span className="absolute left-1/2 top-1 ml-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-bad px-1 text-[10px] font-bold leading-none text-white ring-2 ring-surface"
            aria-hidden="true">{badge}</span>
        )}
      </span>
      <span className={`absolute inset-x-1 bottom-0 h-[3px] rounded-t-full bg-action transition-opacity ${active ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true" />
      <span aria-hidden="true" className="pointer-events-none absolute top-full z-50 mt-1.5 whitespace-nowrap rounded-md bg-ink px-2.5 py-1 text-2xs font-semibold text-paper opacity-0 shadow-pop transition-opacity delay-300 group-hover:opacity-100 group-focus-visible:opacity-100">
        {item.label}
      </span>
    </NavLink>
  )
}

function Brand() {
  return (
    <Link to="/home" className="flex flex-shrink-0 items-center gap-2 rounded-full" aria-label="StudyNest home">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-owl">
        <OwlLogo size={28} />
      </span>
      <span className={`font-display text-xl font-semibold tracking-tight text-ink md:hidden xl:inline`}>StudyNest</span>
    </Link>
  )
}

function TopBar() {
  const { pathname } = useLocation()
  const { total: unreadTotal } = useUnread()
  const [mobileSearch, setMobileSearch] = useState(false)
  const chatsBadge = badgeText(unreadTotal)
  const chatsActive = isNavActive(pathname, NAV.chats)

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-line bg-surface shadow-lift">
      {/* Mobile search takeover */}
      {mobileSearch && (
        <div className="absolute inset-0 z-10 flex items-center gap-2 bg-surface px-2 md:hidden">
          <button onClick={() => setMobileSearch(false)} className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-ink hover:bg-sunken" aria-label="Close search">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <GlobalSearch autoFocus className="flex-1" onDone={() => setMobileSearch(false)} />
        </div>
      )}

      <div className="flex h-full items-center justify-between gap-2 px-3 md:grid md:grid-cols-[1fr_auto_1fr] md:px-4">
        {/* Left: brand + search */}
        <div className="flex min-w-0 items-center gap-2">
          <Brand />
          <GlobalSearch className="hidden w-44 md:block lg:w-56 xl:w-60" />
        </div>

        {/* Center: primary tabs */}
        <nav className="hidden h-full items-stretch gap-1 md:flex" aria-label="Main">
          {TOP_TABS.map(item => (
            <TopTab key={item.to} item={item} active={isNavActive(pathname, item)}
              badge={item === NAV.chats ? chatsBadge : null} />
          ))}
        </nav>

        {/* Right: round actions */}
        <div className="flex items-center justify-end gap-2">
          <button onClick={() => setMobileSearch(true)} className={`${ROUND_BTN} md:hidden`} aria-label="Search StudyNest">
            <Search className="h-5 w-5" />
          </button>
          <Link to={NAV.chats.to} className={`${chatsActive ? ROUND_BTN_ON : ROUND_BTN} hidden md:flex`}
            aria-label={chatsBadge ? `Messages, ${chatsBadge} unread` : 'Messages'} title="Messages">
            <MessageCircle className="h-5 w-5" />
            <CountBadge text={chatsBadge} />
          </Link>
          <NotificationsMenu />
          <AccountMenu />
        </div>
      </div>
    </header>
  )
}

function MobileMenu({ open, onClose, toggleRef }) {
  const ref = useRef(null)
  const navigate = useNavigate()
  useEffect(() => {
    if (!open) return
    // The Menu tab toggles on its own, so clicks on it don't count as "away".
    const h = (e) => {
      if (ref.current?.contains(e.target) || toggleRef.current?.contains(e.target)) return
      onClose()
    }
    const k = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('mousedown', h)
    document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k) }
  }, [open, onClose, toggleRef])
  if (!open) return null
  const extra = [NAV.leaderboard].map(it => {
    const Icon = it.icon
    return (
      <button key={it.to} onClick={() => { onClose(); navigate(it.to) }}
        className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-sm font-semibold text-ink transition-colors hover:bg-sunken">
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-sunken text-ink"><Icon className="h-[18px] w-[18px]" /></span> {it.label}
      </button>
    )
  })
  return (
    <div className="fixed inset-0 z-[35] bg-ink/30 md:hidden">
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Menu"
        className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto scroll-thin rounded-t-2xl bg-surface p-3 pb-[calc(env(safe-area-inset-bottom)+4.5rem)] shadow-pop animate-fade-in">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-xl font-bold text-ink">Menu</h2>
          <button onClick={onClose} className={ROUND_BTN} aria-label="Close menu"><X className="h-5 w-5" /></button>
        </div>
        <AccountMenuBody onPick={onClose} extra={extra} />
      </div>
    </div>
  )
}

function MobileTabs() {
  const { pathname } = useLocation()
  const { total: unreadTotal } = useUnread()
  const [menuOpen, setMenuOpen] = useState(false)
  const toggleRef = useRef(null)
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const chatsBadge = badgeText(unreadTotal)
  const tabs = [NAV.home, NAV.groups, NAV.chats, NAV.meetings]
  const tabCls = (active) => `relative flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${active ? 'text-action' : 'text-muted'}`

  return (
    <>
      <MobileMenu open={menuOpen} onClose={closeMenu} toggleRef={toggleRef} />
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Main">
        {tabs.map(item => {
          const active = !menuOpen && isNavActive(pathname, item)
          const Icon = item.icon
          const badge = item === NAV.chats ? chatsBadge : null
          return (
            <NavLink key={item.to} to={item.to} className={tabCls(active)} aria-current={active ? 'page' : undefined}
              aria-label={badge ? `${item.label}, ${badge} unread` : undefined}>
              {active && <span className="absolute inset-x-4 top-0 h-[3px] rounded-b-full bg-action" aria-hidden="true" />}
              <span className="relative">
                <Icon className="h-6 w-6" strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
                {badge && (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-bad px-1 text-[10px] font-bold leading-none text-white ring-2 ring-surface"
                    aria-hidden="true">{badge}</span>
                )}
              </span>
              {item.short}
            </NavLink>
          )
        })}
        <button ref={toggleRef} onClick={() => setMenuOpen(o => !o)} className={tabCls(menuOpen)} aria-expanded={menuOpen} aria-haspopup="dialog">
          {menuOpen && <span className="absolute inset-x-4 top-0 h-[3px] rounded-b-full bg-action" aria-hidden="true" />}
          <Menu className="h-6 w-6" strokeWidth={menuOpen ? 2.4 : 2} aria-hidden="true" />
          Menu
        </button>
      </nav>
    </>
  )
}

/**
 * Logged-in app frame: sticky top bar on every size, bottom tabs on mobile.
 * - default: children sit in a centered container.
 * - `wide`: no container, for pages that bring their own layout (e.g. <SocialLayout>).
 * - `bleed`: no container and no bottom padding (full-height chat views size themselves
 *   to 100dvh minus the 3.5rem top bar, and minus the 3.5rem bottom tabs below md).
 */
export default function AppShell({ children, bleed = false, wide = false }) {
  return (
    <div className="min-h-screen bg-paper">
      <TopBar />
      <main className={bleed ? '' : 'pb-24 md:pb-12'}>
        {bleed || wide ? children : (
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
        )}
      </main>
      <MobileTabs />
    </div>
  )
}
