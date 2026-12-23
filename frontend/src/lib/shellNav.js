import {
  House, Users, MessagesSquare, CalendarDays, Trophy, UserRound,
  GraduationCap, LayoutDashboard, Globe,
} from 'lucide-react'

// Primary destinations. `match` lists extra path prefixes that count as active.
export const NAV = {
  home:        { label: 'Home',         short: 'Home',     to: '/home',         icon: House },
  groups:      { label: 'Study groups', short: 'Groups',   to: '/study-groups', icon: Users },
  chats:       { label: 'Chats',        short: 'Chats',    to: '/group-chat',   icon: MessagesSquare, match: ['/group-chat', '/dm'] },
  meetings:    { label: 'Meetings',     short: 'Meetings', to: '/meetings',     icon: CalendarDays },
  leaderboard: { label: 'Leaderboard',  short: 'Ranks',    to: '/leaderboard',  icon: Trophy },
  friends:     { label: 'Friends',      short: 'Friends',  to: '/friends',      icon: UserRound },
}

// Center tabs in the top bar.
export const TOP_TABS = [NAV.home, NAV.groups, NAV.chats, NAV.meetings, NAV.leaderboard]

// Westfield State's own sites. They open in a new tab.
export const CAMPUS_LINKS = [
  { label: 'Plato',              href: 'https://www.westfield.ma.edu/plato/', icon: GraduationCap },
  { label: 'myWestfield',        href: 'https://my.westfield.ma.edu',         icon: LayoutDashboard },
  { label: 'University website', href: 'https://www.westfield.ma.edu',        icon: Globe },
]

export function isNavActive(pathname, item) {
  return (item.match ?? [item.to]).some(p => pathname === p || pathname.startsWith(p + '/'))
}

export function badgeText(n) {
  if (!n || n <= 0) return null
  return n > 99 ? '99+' : String(n)
}
