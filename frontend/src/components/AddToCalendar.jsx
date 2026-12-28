// "Add to calendar" dropdown for a meeting session: Google, Outlook (personal and
// Microsoft 365), or an .ics download for Apple Calendar and everything else.
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { CalendarPlus, ChevronDown, Download, ExternalLink } from 'lucide-react'
import { meetingToEvent, googleCalendarUrl, outlookCalendarUrl, downloadIcs } from '../lib/calendar'

function AddToCalendar({ session, className = '' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const menuId = useId()
  const event = useMemo(() => meetingToEvent(session), [session])

  useEffect(() => {
    if (!open) return
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const key = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', away)
    document.addEventListener('touchstart', away)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', away)
      document.removeEventListener('touchstart', away)
      document.removeEventListener('keydown', key)
    }
  }, [open])

  if (!event) return null

  const item = 'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-ink hover:bg-sunken transition-colors'
  const links = [
    { label: 'Google Calendar', href: googleCalendarUrl(event) },
    { label: 'Outlook.com', href: outlookCalendarUrl(event, 'live') },
    { label: 'Outlook (school / work)', href: outlookCalendarUrl(event, 'office') },
  ]

  return (
    <div className={`relative ${className}`} ref={ref}>
      <button type="button" onClick={() => setOpen(o => !o)} className="btn-ghost btn-sm"
        aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined}>
        <CalendarPlus className="h-3.5 w-3.5" /> Add to calendar
        <ChevronDown className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div id={menuId} role="menu" aria-label="Add to calendar"
          className="absolute left-0 top-full z-40 mt-1.5 w-60 max-w-[calc(100vw-2rem)] panel shadow-pop p-1.5 animate-fade-in">
          {links.map(l => (
            <a key={l.label} role="menuitem" href={l.href} target="_blank" rel="noopener noreferrer"
              className={item} onClick={() => setOpen(false)}>
              <ExternalLink className="h-4 w-4 flex-shrink-0 text-muted" />
              <span className="flex-1">{l.label}</span>
            </a>
          ))}
          <div className="my-1 border-t border-line" />
          <button type="button" role="menuitem" className={item}
            onClick={() => { downloadIcs(event); setOpen(false) }}>
            <Download className="h-4 w-4 flex-shrink-0 text-muted" />
            <span className="flex-1">
              Apple / other (.ics)
              <span className="block text-2xs text-muted">Includes a reminder 1 hour before</span>
            </span>
          </button>
        </div>
      )}
    </div>
  )
}

export default AddToCalendar
