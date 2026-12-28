import { createContext, useContext, useState } from 'react'
import api from '../api/axios'

const EventsContext = createContext(null)
const STORAGE_KEY = 'wsu-events'

function load() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {} }
  catch { return {} }
}

export function EventsProvider({ children }) {
  const [byGroup, setByGroup] = useState(load)

  const persist = (data) => {
    setByGroup(data)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  }

  const addEvent = async (groupId, groupName, { title, eventDate, notes }) => {
    const ev = {
      id:        `local-${Date.now()}`,
      title,
      eventDate,
      notes:     notes || '',
      groupId,
      groupName,
    }
    // Let a failed request reach the caller instead of pretending it saved
    await api.post('/meetings', {
      groupId,
      // send the wall-clock time as typed; the backend stores meeting times without a zone
      scheduledAt: eventDate.length === 16 ? `${eventDate}:00` : eventDate.slice(0, 19),
      location:    title,
      notes:       notes || null,
    })
    persist({ ...byGroup, [groupId]: [...(byGroup[groupId] ?? []), ev] })
    return ev
  }

  const removeEvent = (groupId, eventId) => {
    persist({ ...byGroup, [groupId]: (byGroup[groupId] ?? []).filter(e => e.id !== eventId) })
  }

  const getGroupEvents = (groupId) => {
    const now = new Date(); now.setHours(0, 0, 0, 0)
    return (byGroup[groupId] ?? [])
      .filter(e => new Date(e.eventDate) >= now)
      .sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate))
  }

  const getUpcoming = () => {
    const now = new Date(); now.setHours(0, 0, 0, 0)
    return Object.values(byGroup)
      .flat()
      .filter(e => new Date(e.eventDate) >= now)
      .sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate))
      .slice(0, 20)
  }

  return (
    <EventsContext.Provider value={{ addEvent, removeEvent, getGroupEvents, getUpcoming }}>
      {children}
    </EventsContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useEvents = () => useContext(EventsContext)
