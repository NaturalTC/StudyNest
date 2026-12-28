/**
 * /meetings page — shows the logged-in student's upcoming sessions across every group
 * they belong to, grouped into Today / Tomorrow / This Week / Later. The session creator
 * sees three actions per row: Edit details, Reschedule, and Cancel; everyone gets
 * "Open chat" and "Add to calendar" (Google / Outlook / .ics). Schedule and edit flows both reuse MeetingScheduleModal —
 * the mode prop drives which fields are shown.
 */
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarPlus, CalendarDays, MapPin, Clock, MessagesSquare, Pencil, CalendarClock, X } from 'lucide-react'
import AppShell from '../components/AppShell'
import { PageHeader, EmptyState, Spinner, Alert } from '../components/ui'
import MeetingScheduleModal from '../components/MeetingScheduleModal'
import AddToCalendar from '../components/AddToCalendar'
import { useAuth } from '../context/AuthContext'
import { useMeetings } from '../context/MeetingsContext'
import api from '../api/axios'

// "3:00 PM – 4:00 PM" when duration is set, "3:00 PM" when it isn't.
// The date itself is shown in the calendar tile next to it.
function formatLong(isoStr, durationMinutes) {
  const d = new Date(isoStr)
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (durationMinutes && Number.isFinite(durationMinutes)) {
    const end = new Date(d.getTime() + durationMinutes * 60_000)
    const endTime = end.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    return `${time} – ${endTime}`
  }
  return time
}

// "45 min", "1 hr", "1 hr 30 min". Returns null for missing/invalid input so the caller
// can render nothing instead of "0 min" or "NaN min".
function formatDuration(minutes) {
  if (!minutes || !Number.isFinite(minutes)) return null
  if (minutes < 60) return `${minutes} min`
  const hrs = Math.floor(minutes / 60)
  const rem = minutes % 60
  return rem === 0 ? `${hrs} hr` : `${hrs} hr ${rem} min`
}

// Maps a session's scheduledAt to one of four labels driving the section headers.
// Uses local-midnight boundaries so a 1 AM meeting still counts as "Today" and an
// 11 PM meeting today doesn't slip into "Tomorrow".
function relativeBucket(isoStr) {
  const d = new Date(isoStr)
  const now = new Date()
  const today = new Date(now); today.setHours(0, 0, 0, 0)
  const tom   = new Date(today); tom.setDate(tom.getDate() + 1)
  const week  = new Date(today); week.setDate(week.getDate() + 7)

  if (d < tom)  return 'Today'
  if (d < new Date(tom.getTime() + 86400000)) return 'Tomorrow'
  if (d < week) return 'This week'
  return 'Later'
}

// Fallback error reference when the server didn't send one (kept out of the component body)
function localErrorRef() {
  return `LOCAL-${Date.now().toString(36).toUpperCase()}`
}

function Meetings() {
  const { profile } = useAuth()
  const { upcoming, loadingUpcoming, fetchUpcoming, cancelSession } = useMeetings()

  const [groups, setGroups]         = useState([])
  const [groupsLoading, setGroupsLoading] = useState(true)
  const [showModal, setShowModal]   = useState(false)
  // editing = { session, mode } where mode is 'reschedule' or 'details', or null when not editing
  const [editing,   setEditing]     = useState(null)
  const [cancelError, setCancelError] = useState(null)

  useEffect(() => {
    fetchUpcoming()
  }, [fetchUpcoming])

  useEffect(() => {
    // groupsLoading already starts as true and this only runs on mount
    api.get('/groups/my')
      .then(res => setGroups(Array.isArray(res.data) ? res.data : []))
      .catch(() => setGroups([]))
      .finally(() => setGroupsLoading(false))
  }, [])

  const buckets = useMemo(() => {
    const order = ['Today', 'Tomorrow', 'This week', 'Later']
    const map = Object.fromEntries(order.map(k => [k, []]))
    for (const s of upcoming) map[relativeBucket(s.scheduledAt)].push(s)
    return order.map(label => ({ label, sessions: map[label] }))
                .filter(b => b.sessions.length > 0)
  }, [upcoming])

  const handleCancel = async (session) => {
    setCancelError(null)
    if (!window.confirm('Cancel this meeting? All members will lose this on their list.')) return
    try {
      await cancelSession(session.id, session.studyGroup?.id)
    } catch (err) {
      const data = err?.response?.data ?? {}
      const status = err?.response?.status
      const isNetwork = !err?.response
      const ref = localErrorRef()
      console.error(`[${data.reference ?? ref}]`, err)
      setCancelError({
        message:   data.message ?? (isNetwork ? 'Network error — check your connection and try again.' : 'Failed to cancel meeting.'),
        code:      data.code ?? (isNetwork ? 'NETWORK' : status ? `HTTP_${status}` : 'UNKNOWN'),
        reference: data.reference ?? ref,
      })
    }
  }

  const isOwner = (session) => session.scheduledBy?.id === profile?.id

  const noGroups = !groupsLoading && groups.length === 0

  return (
    <AppShell>
      <PageHeader
        title="Meetings"
        subtitle="Upcoming study sessions across all of your groups."
        actions={
          <button onClick={() => setShowModal(true)} disabled={groupsLoading || groups.length === 0} className="btn-primary">
            <CalendarPlus className="h-4 w-4" /> Schedule
          </button>
        }
      />

      {cancelError && (
        <Alert className="mb-5">
          {cancelError.message}
          <span className="mt-1 block select-all text-2xs opacity-75">Code {cancelError.code}{cancelError.reference ? `, ref ${cancelError.reference}` : ''}</span>
        </Alert>
      )}

      {loadingUpcoming ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : upcoming.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={CalendarDays}
            title="Nothing on the calendar"
            body={noGroups ? 'Meetings belong to study groups. Join one, then schedule a session with your group.' : 'Pick a group and a time, and everyone in the group gets notified.'}
            action={noGroups
              ? <Link to="/study-groups" className="btn-primary">Find a group</Link>
              : <button onClick={() => setShowModal(true)} className="btn-primary"><CalendarPlus className="h-4 w-4" /> Schedule a meeting</button>}
          />
        </div>
      ) : (
        <div className="space-y-10">
          {buckets.map(bucket => (
            <section key={bucket.label}>
              <h2 className="mb-3 text-sm font-bold text-muted">{bucket.label}</h2>
              <ul className="space-y-3">
                {bucket.sessions.map(s => {
                  const d = new Date(s.scheduledAt)
                  return (
                    <li key={s.id} className="panel flex gap-4 p-4 sm:gap-5 sm:p-5">
                      {/* Date tile */}
                      <div className="flex w-14 flex-shrink-0 flex-col items-center overflow-hidden rounded-lg border border-line text-center">
                        <span className="w-full bg-owl py-0.5 text-2xs font-bold text-white">{d.toLocaleDateString([], { month: 'short' })}</span>
                        <span className="font-display text-2xl font-bold leading-9 text-ink">{d.getDate()}</span>
                        <span className="pb-1 text-2xs font-semibold text-muted">{d.toLocaleDateString([], { weekday: 'short' })}</span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <p className="font-bold text-ink">{s.studyGroup?.name ?? 'Study session'}</p>
                          {s.studyGroup?.course?.courseCode && <span className="chip bg-sunken text-muted">{s.studyGroup.course.courseCode}</span>}
                        </div>
                        <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                          <li className="flex items-center gap-1.5 font-semibold text-action">
                            <Clock className="h-3.5 w-3.5" /> {formatLong(s.scheduledAt, s.durationMinutes)}
                            {formatDuration(s.durationMinutes) && <span className="font-normal text-muted">({formatDuration(s.durationMinutes)})</span>}
                          </li>
                          {s.location && <li className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {s.location}</li>}
                        </ul>
                        {s.notes && <p className="mt-2 text-sm text-ink/80 line-clamp-2">{s.notes}</p>}
                        <p className="mt-2 text-xs text-muted">Scheduled by {isOwner(s) ? 'you' : (s.scheduledBy?.name ?? 'a group member')}</p>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {s.studyGroup?.id && (
                            <Link to={`/group-chat/${s.studyGroup.id}`} className="btn-secondary btn-sm"><MessagesSquare className="h-3.5 w-3.5" /> Open chat</Link>
                          )}
                          <AddToCalendar session={s} />
                          {isOwner(s) && (
                            <>
                              <button onClick={() => setEditing({ session: s, mode: 'details' })} className="btn-ghost btn-sm"><Pencil className="h-3.5 w-3.5" /> Edit</button>
                              <button onClick={() => setEditing({ session: s, mode: 'reschedule' })} className="btn-ghost btn-sm"><CalendarClock className="h-3.5 w-3.5" /> Reschedule</button>
                              <button onClick={() => handleCancel(s)} className="btn-ghost btn-sm text-bad hover:bg-bad-soft hover:text-bad"><X className="h-3.5 w-3.5" /> Cancel meeting</button>
                            </>
                          )}
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {showModal && (
        <MeetingScheduleModal groups={groups} onClose={() => setShowModal(false)} onScheduled={fetchUpcoming} />
      )}
      {editing && (
        <MeetingScheduleModal groups={groups} editingSession={editing.session} mode={editing.mode}
          onClose={() => setEditing(null)} onScheduled={fetchUpcoming} />
      )}
    </AppShell>
  )
}

export default Meetings
