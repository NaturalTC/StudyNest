import { useState } from 'react'
import { CalendarCheck } from 'lucide-react'
import { useMeetings } from '../context/MeetingsContext'
import { Modal, Alert, Field } from './ui'

const DURATION_OPTIONS = [15, 30, 45, 60, 75, 90, 120, 150, 180]

function defaultDatetime() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(12, 0, 0, 0)
  // local wall time, not toISOString (that's UTC and would show 5 PM instead of noon)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// Converts an ISO/LocalDateTime string into the value format that <input type="datetime-local">
// expects (YYYY-MM-DDTHH:mm in local time).
function toLocalInputValue(isoStr) {
  const d = new Date(isoStr)
  if (isNaN(d.getTime())) return defaultDatetime()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// Schedules or edits a real meeting against the /meetings backend.
//
// Modes (controlled by props):
//   • create     — no editingSession. Creates a new session with all fields.
//   • reschedule — editingSession provided, mode='reschedule' (default). ONLY changes the date/time.
//   • details    — editingSession provided, mode='details'. ONLY changes duration / location / notes.
function MeetingScheduleModal({ groups, defaultGroupId, editingSession, mode = 'reschedule', onClose, onScheduled }) {
  const { scheduleSession, rescheduleSession } = useMeetings()
  const isEditing       = Boolean(editingSession)
  const isDetailsOnly   = isEditing && mode === 'details'
  const isRescheduling  = isEditing && mode === 'reschedule'

  const [groupId,  setGroupId]  = useState(
    editingSession?.studyGroup?.id ?? defaultGroupId ?? groups?.[0]?.id ?? ''
  )
  const [datetime, setDatetime] = useState(
    editingSession ? toLocalInputValue(editingSession.scheduledAt) : defaultDatetime()
  )
  const [duration, setDuration] = useState(editingSession?.durationMinutes ?? 60)
  const [location, setLocation] = useState(editingSession?.location ?? '')
  const [notes,    setNotes]    = useState(editingSession?.notes ?? '')
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState(null)
  const [done,     setDone]     = useState(false)

  const setClientError = (message) =>
    setError({ message, code: 'CLIENT_VALIDATION', reference: null })

  const setServerError = (err) => {
    const data = err?.response?.data ?? {}
    const status = err?.response?.status
    const isNetwork = !err?.response
    const fallback = isEditing
      ? (isDetailsOnly ? 'Failed to update details.' : 'Failed to reschedule.')
      : 'Failed to schedule session.'
    const ref = `LOCAL-${Date.now().toString(36).toUpperCase()}`
    console.error(`[${data.reference ?? ref}]`, err)
    setError({
      message:   data.message ?? (isNetwork ? 'Network error — check your connection and try again.' : fallback),
      code:      data.code ?? (isNetwork ? 'NETWORK' : status ? `HTTP_${status}` : 'UNKNOWN'),
      reference: data.reference ?? ref,
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)

    if (!isEditing && !groupId) {
      setClientError('Please choose a group before scheduling.')
      return
    }

    // Time validation only matters when actually setting a time
    let localScheduledAt = null
    if (!isDetailsOnly) {
      const when = new Date(datetime)
      if (isNaN(when.getTime())) {
        setClientError('Please pick a valid date and time.')
        return
      }
      if (when.getTime() <= Date.now()) {
        setClientError('Session must be scheduled for a future time — meetings cannot start in the past.')
        return
      }
      // Send the input value as-is (local time, no timezone). Going through Date.toISOString()
      // converts to UTC and shifts the wall-clock hours, which the backend then stores as
      // LocalDateTime — losing the offset and showing up wrong on read-back.
      localScheduledAt = datetime.length === 16 ? `${datetime}:00` : datetime
    }

    setLoading(true)
    try {
      // Mode-specific payloads. Backend treats null/missing fields on PATCH as "leave alone",
      // so sending only the fields that belong to the current mode ensures other fields stay put.
      if (isRescheduling) {
        await rescheduleSession(editingSession.id, { scheduledAt: localScheduledAt })
      } else if (isDetailsOnly) {
        await rescheduleSession(editingSession.id, {
          scheduledAt: null,
          durationMinutes: duration ? Number(duration) : null,
          location,
          notes,
        })
      } else {
        await scheduleSession(Number(groupId), {
          scheduledAt: localScheduledAt,
          durationMinutes: duration ? Number(duration) : null,
          location,
          notes,
        })
      }
      setDone(true)
      if (onScheduled) onScheduled()
      setTimeout(onClose, 1500)
    } catch (err) {
      setServerError(err)
    } finally {
      setLoading(false)
    }
  }

  const heading =
    !isEditing      ? 'Schedule a meeting'
    : isDetailsOnly ? 'Edit meeting details'
    :                 'Reschedule meeting'

  const subheading =
    !isEditing      ? 'Everyone in the group gets a notification.'
    : isDetailsOnly ? `${editingSession.studyGroup?.name ?? 'Study group'}. The time stays the same.`
    :                 `${editingSession.studyGroup?.name ?? 'Study group'}. Members will be notified of the new time.`

  const successText =
    !isEditing      ? 'Meeting scheduled'
    : isDetailsOnly ? 'Details saved'
    :                 'Meeting rescheduled'

  const submitText =
    !isEditing      ? 'Schedule meeting'
    : isDetailsOnly ? 'Save details'
    :                 'Reschedule'

  return (
    <Modal title={heading} size="sm" onClose={onClose}>
      {done ? (
        <div className="flex flex-col items-center py-8 text-center">
          <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-good-soft text-good"><CalendarCheck className="h-6 w-6" /></span>
          <p className="font-semibold text-ink">{successText}</p>
          <p className="mt-1 text-sm text-muted">{isDetailsOnly ? 'Your changes are saved.' : 'Group members have been notified.'}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <p className="-mt-2 text-sm text-muted">{subheading}</p>
          {error && (
            <Alert>
              {error.message}
              {error.code !== 'CLIENT_VALIDATION' && (
                <span className="mt-1 block select-all text-2xs opacity-75">Code {error.code}{error.reference ? `, ref ${error.reference}` : ''}</span>
              )}
            </Alert>
          )}

          {!isEditing && (
            <Field label="Study group">
              {(id) => (
                <select id={id} required className="form-input" value={groupId} onChange={e => setGroupId(e.target.value)}>
                  <option value="" disabled>Choose a group</option>
                  {(groups ?? []).map(g => (
                    <option key={g.id} value={g.id}>{g.name}{g.course?.courseCode ? ` (${g.course.courseCode})` : ''}</option>
                  ))}
                </select>
              )}
            </Field>
          )}

          {!isDetailsOnly && (
            <Field label="Date and time">
              {(id) => <input id={id} type="datetime-local" required className="form-input" value={datetime} onChange={e => setDatetime(e.target.value)} />}
            </Field>
          )}

          {!isRescheduling && (
            <>
              <Field label="Length">
                {(id) => (
                  <select id={id} className="form-input" value={duration ?? ''} onChange={e => setDuration(e.target.value ? Number(e.target.value) : null)}>
                    <option value="">Not set</option>
                    {DURATION_OPTIONS.map(m => (
                      <option key={m} value={m}>
                        {m < 60 ? `${m} min` : m % 60 === 0 ? `${m / 60} hr` : `${Math.floor(m / 60)} hr ${m % 60} min`}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label="Where (optional)" hint={
                <>Meeting at Ely Library?{' '}
                  <a href="https://libcal.westfield.ma.edu/reserve/spaces/studyroom" target="_blank" rel="noopener noreferrer"
                    className="font-semibold text-action hover:underline">Book a study room<span className="sr-only"> (opens in a new tab)</span></a>
                </>
              }>
                {(id) => <input id={id} type="text" placeholder="Ely Library room 204, or a Zoom link" className="form-input" value={location} onChange={e => setLocation(e.target.value)} />}
              </Field>
              <Field label="Notes (optional)">
                {(id) => <textarea id={id} rows={3} placeholder="Chapters to review, what to bring" className="form-input resize-none" value={notes} onChange={e => setNotes(e.target.value)} />}
              </Field>
            </>
          )}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? 'Saving…' : submitText}</button>
          </div>
        </form>
      )}
    </Modal>
  )
}

export default MeetingScheduleModal
