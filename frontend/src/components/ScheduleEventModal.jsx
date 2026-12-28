import { useState } from 'react'
import { BellRing } from 'lucide-react'
import { useEvents } from '../context/EventsContext'
import { Modal, Field, Alert } from './ui'

function defaultDatetime() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(12, 0, 0, 0)
  // local wall time, not toISOString (that's UTC and would show 5 PM instead of noon)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function ScheduleEventModal({ groupId, groupName, onClose }) {
  const { addEvent } = useEvents()
  const [form, setForm]       = useState({ title: '', datetime: defaultDatetime(), notes: '' })
  const [loading, setLoading] = useState(false)
  const [done, setDone]       = useState(false)
  const [error, setError]     = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      await addEvent(groupId, groupName, {
        title:     form.title,
        eventDate: form.datetime,
        notes:     form.notes,
      })
      setDone(true)
      setTimeout(onClose, 1800)
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't save the reminder. Check your connection and try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal title="Add a reminder" size="sm" onClose={onClose}>
      {done ? (
        <div className="flex flex-col items-center py-8 text-center">
          <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-good-soft text-good"><BellRing className="h-6 w-6" /></span>
          <p className="font-semibold text-ink">Reminder added</p>
          <p className="mt-1 text-sm text-muted">You'll find it under Reminders in your notifications.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <p className="-mt-2 text-sm text-muted">For {groupName}</p>
          <Alert>{error}</Alert>
          <Field label="What's it for">
            {(id) => <input id={id} type="text" required placeholder="Midterm review" className="form-input"
              value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} />}
          </Field>
          <Field label="Date and time">
            {(id) => <input id={id} type="datetime-local" required className="form-input"
              value={form.datetime} onChange={e => setForm(p => ({ ...p, datetime: e.target.value }))} />}
          </Field>
          <Field label="Notes (optional)">
            {(id) => <textarea id={id} rows={3} className="form-input resize-none"
              value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} />}
          </Field>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? 'Saving…' : 'Add reminder'}</button>
          </div>
        </form>
      )}
    </Modal>
  )
}

export default ScheduleEventModal
