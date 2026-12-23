// Time helpers for the home feed.
// Backend times are zone-less Eastern wall-time strings ("2026-12-22T15:04:05").
// new Date() on a zone-less ISO date-time parses it as local time, same as the rest of the app.

export function parseLocal(value) {
  if (value instanceof Date) return value
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

function dayOffset(d, now) {
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((a - b) / 86_400_000)
}

// "Just now", "5m", "2h", "Yesterday", "Dec 14", "Dec 14, 2025"
export function relativeTime(value, now = new Date()) {
  const d = parseLocal(value)
  if (!d) return ''
  const mins = Math.floor((now - d) / 60_000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h`
  if (dayOffset(d, now) === -1) return 'Yesterday'
  return d.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
  })
}

// "Tuesday, December 22, 2026 at 3:04 PM"
export function fullTimestamp(value) {
  const d = parseLocal(value)
  if (!d) return ''
  return d.toLocaleString([], {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

// Session card label: { day: "Today" | "Tomorrow" | "Thu" | "Jan 6", time: "3:00 PM" }
export function sessionWhen(value, now = new Date()) {
  const d = parseLocal(value)
  if (!d) return { day: '', time: '' }
  const off = dayOffset(d, now)
  let day
  if (sameDay(d, now)) day = 'Today'
  else if (off === 1) day = 'Tomorrow'
  else if (off > 1 && off < 7) day = d.toLocaleDateString([], { weekday: 'short' })
  else day = d.toLocaleDateString([], { month: 'short', day: 'numeric' })
  return { day, time: d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }
}

// Shared minute ticker so every relative timestamp refreshes together with one interval.
// The snapshot is the current minute, so it's stable between renders within a minute.
const listeners = new Set()
let timer = null

export function subscribeMinute(cb) {
  listeners.add(cb)
  if (!timer) timer = setInterval(() => listeners.forEach(l => l()), 30_000)
  return () => {
    listeners.delete(cb)
    if (listeners.size === 0) { clearInterval(timer); timer = null }
  }
}

export function getMinuteTick() {
  return Math.floor(Date.now() / 60_000) * 60_000
}
