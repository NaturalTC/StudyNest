import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { Client } from '@stomp/stompjs'
import api from '../api/axios'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'

const NotificationContext = createContext(null)

export function NotificationProvider({ children }) {
  const { profile } = useAuth()
  const { addToast } = useToast()
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const stompClientRef = useRef(null)

  const isLoggedIn = !!profile && profile.id !== 'demo'

  const fetchNotifications = useCallback(async () => {
    if (!isLoggedIn) return
    try {
      const res = await api.get('/notifications')
      const data = res.data
      setNotifications(data)
      setUnreadCount(data.filter(n => !n.read).length)
    } catch (err) {
      // Background poll: log it, but don't toast every 30 seconds
      console.warn('Could not load notifications', err)
    }
  }, [isLoggedIn])

  useEffect(() => {
    // kick off the first fetch from a callback so setState never runs synchronously in the effect
    if (!isLoggedIn) return
    const initial = setTimeout(fetchNotifications, 0)
    const interval = setInterval(fetchNotifications, 30000)
    return () => { clearTimeout(initial); clearInterval(interval) }
  }, [fetchNotifications, isLoggedIn])

  useEffect(() => {
    if (!isLoggedIn || !profile?.id) return
    const token = localStorage.getItem('token')

    const client = new Client({
      brokerURL: (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/^http/, 'ws') + '/ws',
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 5000,
      onConnect: () => {
        client.subscribe(`/topic/notifications/${profile.id}`, (frame) => {
          const notification = JSON.parse(frame.body)
          setNotifications(prev => [notification, ...prev])
          setUnreadCount(prev => prev + 1)
        })
      },
      onStompError: (frame) => console.error('Notification WS error:', frame),
    })

    client.activate()
    stompClientRef.current = client

    return () => {
      client.deactivate()
      stompClientRef.current = null
    }
  }, [isLoggedIn, profile?.id])

  const failed = (title) => addToast({ title, description: 'Check your connection and try again.', type: 'error' })

  const markAsRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`)
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
      setUnreadCount(prev => Math.max(0, prev - 1))
    } catch {
      failed("Couldn't mark that notification as read.")
    }
  }

  const markAllAsRead = async () => {
    if (unreadCount === 0) return
    try {
      await api.patch('/notifications/read-all')
      setNotifications(prev => prev.map(n => ({ ...n, read: true })))
      setUnreadCount(0)
    } catch {
      failed("Couldn't mark notifications as read.")
    }
  }

  const clearAll = async () => {
    try {
      await api.delete('/notifications')
      setNotifications([])
      setUnreadCount(0)
    } catch {
      failed("Couldn't clear notifications.")
    }
  }

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, markAsRead, markAllAsRead, clearAll, refresh: fetchNotifications }}>
      {children}
    </NotificationContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useNotifications = () => useContext(NotificationContext)
