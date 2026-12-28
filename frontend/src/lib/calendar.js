// "Add to calendar" helpers for meeting sessions: Google / Outlook links and an RFC 5545
// .ics file. Pure functions only (no React, no DOM except downloadIcs) so they can be
// checked from plain node.
//
// The backend stores scheduledAt as a zone-less LocalDateTime in campus (Eastern) time,
// e.g. "2026-07-15T15:00:00". Everything here converts that wall-clock time to a real UTC
// instant first, so the event lands at 3 PM Eastern no matter where the viewer is.

export const CAMPUS_TZ = 'America/New_York'
export const DEFAULT_DURATION_MIN = 60
export const REMINDER_MIN = 60

const pad = (n, w = 2) => String(n).padStart(w, '0')

// Offset of `tz` from UTC at a given instant, in ms (EDT = -4h, EST = -5h).
function tzOffsetMs(utcMs, tz) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(utcMs))
  const get = (t) => Number(parts.find(p => p.type === t).value)
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
  return asUtc - Math.floor(utcMs / 1000) * 1000
}

/**
 * Turns a zone-less "YYYY-MM-DDTHH:mm[:ss[.SSS]]" string (or [y,m,d,h,mi,s] array, which is
 * what Jackson emits without JavaTimeModule) holding wall-clock time in `tz` into a Date.
 * Strings that already carry a zone (Z or ±hh:mm) are taken at face value.
 * Returns null for anything unparseable.
 */
export function wallTimeToDate(value, tz = CAMPUS_TZ) {
  if (value == null) return null
  let y, mo, d, h = 0, mi = 0, s = 0
  if (Array.isArray(value)) {
    [y, mo, d, h = 0, mi = 0, s = 0] = value
  } else {
    const str = String(value).trim()
    if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
      const z = new Date(str)
      return Number.isNaN(z.getTime()) ? null : z
    }
    const m = str.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?$/)
    if (!m) return null
    ;[y, mo, d, h, mi, s] = [m[1], m[2], m[3], m[4] ?? 0, m[5] ?? 0, m[6] ?? 0].map(Number)
  }
  const naive = Date.UTC(y, mo - 1, d, h, mi, s)
  if (Number.isNaN(naive)) return null
  // Guess with the offset at the naive instant, then re-check with the offset at the
  // guess. Keep the refined value only if it round-trips; otherwise the wall time was
  // skipped by spring-forward (e.g. 2:30 AM) and the first guess lands just after the
  // jump (3:30 AM EDT). An ambiguous fall-back time (1:30 AM) resolves to the EDT one.
  const first = naive - tzOffsetMs(naive, tz)
  const off2 = tzOffsetMs(first, tz)
  const second = naive - off2
  return new Date(tzOffsetMs(second, tz) === off2 ? second : first)
}

// 20260715T190000Z
export function toUtcStamp(date) {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`
    + `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
}

// 2026-07-15T19:00:00Z (what Outlook's deeplink wants)
const toIsoNoMs = (date) => date.toISOString().replace(/\.\d{3}Z$/, 'Z')

/**
 * Normalises a MeetingSession (as returned by /meetings) into a calendar event.
 * origin defaults to window.location.origin when running in a browser.
 */
export function meetingToEvent(session, { origin } = {}) {
  if (!session) return null
  const start = wallTimeToDate(session.scheduledAt)
  if (!start) return null
  const minutes = Number.isFinite(session.durationMinutes) && session.durationMinutes > 0
    ? session.durationMinutes : DEFAULT_DURATION_MIN
  const end = new Date(start.getTime() + minutes * 60_000)

  const group = session.studyGroup ?? {}
  const groupName = group.name?.trim() || 'Study group'
  const course = group.course?.courseCode?.trim()
  const title = `${groupName}: Study session`

  const base = origin ?? (typeof window !== 'undefined' ? window.location.origin : '')
  const url = group.id != null && base ? `${base}/group-chat/${group.id}` : ''

  const descParts = []
  if (course) descParts.push(`Course: ${course}`)
  if (session.notes?.trim()) descParts.push(session.notes.trim())
  if (url) descParts.push(`Open the group in StudyNest: ${url}`)

  return {
    uid: `studynest-meeting-${session.id ?? toUtcStamp(start)}@studynest`,
    title,
    start,
    end,
    location: session.location?.trim() || '',
    description: descParts.join('\n\n'),
    url,
  }
}

export function googleCalendarUrl(ev) {
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.title,
    dates: `${toUtcStamp(ev.start)}/${toUtcStamp(ev.end)}`,
    ctz: CAMPUS_TZ,
  })
  if (ev.description) p.set('details', ev.description)
  if (ev.location) p.set('location', ev.location)
  return `https://calendar.google.com/calendar/render?${p}`
}

// host: 'live' for personal Outlook.com, 'office' for Microsoft 365 (school/work) accounts.
export function outlookCalendarUrl(ev, host = 'live') {
  const domain = host === 'office' ? 'outlook.office.com' : 'outlook.live.com'
  const p = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: ev.title,
    startdt: toIsoNoMs(ev.start),
    enddt: toIsoNoMs(ev.end),
  })
  if (ev.description) p.set('body', ev.description)
  if (ev.location) p.set('location', ev.location)
  // URLSearchParams writes spaces as "+", which Outlook shows literally; use %20.
  return `https://${domain}/calendar/0/deeplink/compose?${p.toString().replace(/\+/g, '%20')}`
}

// RFC 5545 3.3.11 TEXT escaping: backslash, semicolon, comma, newline.
export function escapeIcsText(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
}

const encoder = new TextEncoder()

// RFC 5545 3.1: lines longer than 75 octets are split with CRLF + one space. Counts
// UTF-8 bytes and never cuts through a multi-byte character (or surrogate pair).
export function foldIcsLine(line) {
  if (encoder.encode(line).length <= 75) return line
  const out = []
  let cur = ''
  let curBytes = 0
  let limit = 75
  for (const ch of line) { // for..of iterates by code point
    const b = encoder.encode(ch).length
    if (curBytes + b > limit) {
      out.push(cur)
      cur = ''
      curBytes = 0
      limit = 74 // continuation lines start with a space, which counts toward 75
    }
    cur += ch
    curBytes += b
  }
  out.push(cur)
  return out.join('\r\n ')
}

/** Builds a complete VCALENDAR string with CRLF line endings. */
export function buildIcs(ev, { now = new Date() } = {}) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//StudyNest//Westfield State Study Groups//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${ev.uid}`,
    `DTSTAMP:${toUtcStamp(now)}`,
    `DTSTART:${toUtcStamp(ev.start)}`,
    `DTEND:${toUtcStamp(ev.end)}`,
    `SUMMARY:${escapeIcsText(ev.title)}`,
  ]
  if (ev.location) lines.push(`LOCATION:${escapeIcsText(ev.location)}`)
  if (ev.description) lines.push(`DESCRIPTION:${escapeIcsText(ev.description)}`)
  if (ev.url) lines.push(`URL:${ev.url}`)
  lines.push(
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(ev.title)}`,
    `TRIGGER:-PT${REMINDER_MIN}M`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  )
  return lines.map(foldIcsLine).join('\r\n') + '\r\n'
}

export function icsFilename(ev) {
  const slug = ev.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'meeting'
  return `${slug}-${toUtcStamp(ev.start).slice(0, 8)}.ics`
}

/** Browser only: saves the event as an .ics file (Apple Calendar, Thunderbird, etc.). */
export function downloadIcs(ev) {
  const blob = new Blob([buildIcs(ev)], { type: 'text/calendar;charset=utf-8' })
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = icsFilename(ev)
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Give Safari a moment to start the download before the URL goes away.
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}
