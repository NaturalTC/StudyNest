import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import api from '../api/axios'
import { useAuth } from './AuthContext'

/**
 * Unread message counts per group chat, from GET /groups/unread.
 * Refreshed every 30 seconds, and whenever a chat is marked read.
 */
const UnreadContext = createContext(null)

export function UnreadProvider({ children }) {
  const { profile } = useAuth()
  const [counts, setCounts] = useState({})
  const isLoggedIn = !!profile && profile.id !== 'demo'
  const markTimer = useRef(null)

  const refresh = useCallback(() => {
    if (!isLoggedIn) return Promise.resolve()
    return api.get('/groups/unread')
      .then(res => setCounts(res.data ?? {}))
      .catch(err => console.warn('Could not load unread counts', err))
  }, [isLoggedIn])

  useEffect(() => {
    if (!isLoggedIn) return
    const first = setTimeout(refresh, 0)
    const interval = setInterval(refresh, 30000)
    return () => { clearTimeout(first); clearInterval(interval) }
  }, [isLoggedIn, refresh])

  // Debounced so a burst of incoming messages sends one request
  const markRead = useCallback((groupId) => {
    if (!isLoggedIn || !groupId) return
    setCounts(prev => (prev[groupId] ? { ...prev, [groupId]: 0 } : prev))
    clearTimeout(markTimer.current)
    markTimer.current = setTimeout(() => {
      api.post(`/groups/${groupId}/read`).catch(err => console.warn('Could not mark chat read', err))
    }, 400)
  }, [isLoggedIn])

  const total = Object.values(counts).reduce((sum, n) => sum + (n || 0), 0)

  return (
    <UnreadContext.Provider value={{ counts, total, refresh, markRead }}>
      {children}
    </UnreadContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useUnread = () => useContext(UnreadContext)
