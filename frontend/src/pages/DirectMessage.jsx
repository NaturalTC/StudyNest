import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Client } from '@stomp/stompjs'
import { ArrowLeft, SendHorizontal } from 'lucide-react'
import AppShell from '../components/AppShell'
import ChatMessage from '../components/ChatMessage'
import { Avatar, Spinner } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import api from '../api/axios'

// "3:04 PM" today, "Yesterday, 3:04 PM", otherwise "Mar 4, 3:04 PM"
function formatTime(isoStr) {
  const d    = isoStr ? new Date(isoStr) : new Date()
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

  const today     = new Date(); today.setHours(0, 0, 0, 0)
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1)
  const dDay      = new Date(d);    dDay.setHours(0, 0, 0, 0)

  if (dDay.getTime() === today.getTime())     return time
  if (dDay.getTime() === yesterday.getTime()) return `Yesterday, ${time}`
  return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`
}

function DirectMessage() {
  const { profileId } = useParams()
  const navigate      = useNavigate()
  const { profile }   = useAuth()

  const targetProfileId = parseInt(profileId, 10)
  const myId            = profile?.id

  const dmRoomId = myId && targetProfileId
    ? `dm-${Math.min(myId, targetProfileId)}-${Math.max(myId, targetProfileId)}`
    : null

  const [targetProfile, setTargetProfile] = useState(null)
  const [messages,      setMessages]      = useState([])
  const [input,         setInput]         = useState('')
  const [loading,       setLoading]       = useState(true)
  const [connected,     setConnected]     = useState(false)

  const stompClientRef = useRef(null)
  const messagesEndRef = useRef(null)
  const inputRef       = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    if (!dmRoomId) return
    setLoading(true)

    const load = async () => {
      try {
        const [profileRes, historyRes] = await Promise.all([
          api.get(`/profiles/${targetProfileId}`),
          api.get(`/dm/${dmRoomId}/messages`),
        ])
        setTargetProfile(profileRes.data)

        const history = historyRes.data.map(msg => ({
          id:        msg.id,
          sender:    msg.sender?.name ?? msg.senderName ?? 'Unknown',
          text:      msg.content,
          timestamp: formatTime(msg.sentAt),
        }))
        setMessages(history)
      } catch (err) {
        console.error('Failed to load DM:', err)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [dmRoomId, targetProfileId])

  useEffect(() => {
    if (!dmRoomId) return
    const token = localStorage.getItem('token')

    const client = new Client({
      brokerURL: (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/^http/, 'ws') + '/ws',
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 5000,
      onConnect: () => {
        setConnected(true)
        client.publish({
          destination: `/app/dm/enter/${dmRoomId}`,
          body: JSON.stringify({ profileId: myId }),
        })
        client.subscribe(`/topic/dm/${dmRoomId}`, (frame) => {
          const dto = JSON.parse(frame.body)
          setMessages(prev => [...prev, {
            id:        `ws-${Date.now()}-${Math.random()}`,
            sender:    dto.senderName,
            text:      dto.content,
            timestamp: formatTime(dto.sentAt),
          }])
        })
      },
      onDisconnect: () => setConnected(false),
      onStompError:  (frame) => console.error('STOMP error:', frame),
    })

    client.activate()
    stompClientRef.current = client

    return () => {
      try {
        client.publish({
          destination: `/app/dm/leave/${dmRoomId}`,
          body: JSON.stringify({}),
        })
      } catch { /* client may have already disconnected */ }
      client.deactivate()
      setConnected(false)
    }
  }, [dmRoomId, myId])

  const sendMessage = (content) => {
    if (!content.trim() || !connected || !dmRoomId) return
    stompClientRef.current.publish({
      destination: `/app/dm/${dmRoomId}`,
      body: JSON.stringify({
        senderName: profile?.name ?? 'Unknown',
        content:    content.trim(),
        dmRoomId,
      }),
    })
  }

  const handleSend = (e) => {
    e.preventDefault()
    if (!input.trim() || !connected) return
    sendMessage(input)
    setInput('')
    if (inputRef.current) {
      inputRef.current.style.height   = ''
      inputRef.current.style.overflowY = 'hidden'
    }
    inputRef.current?.focus()
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) handleSend(e)
  }


  const picByName = { [targetProfile?.name]: targetProfile?.profilePicURL, [profile?.name]: profile?.profilePicURL }

  return (
    <AppShell bleed>
      <section className="flex h-[calc(100dvh-7rem-env(safe-area-inset-bottom))] flex-col bg-paper md:h-[calc(100dvh-3.5rem)]">
        <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => navigate(-1)} className="rounded-lg p-1.5 text-muted hover:bg-sunken hover:text-ink" aria-label="Go back">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <Avatar name={targetProfile?.name} src={targetProfile?.profilePicURL} size="md" />
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-ink">{targetProfile?.name ?? 'Loading…'}</h1>
              <p className="flex items-center gap-1.5 truncate text-xs text-muted">
                <span className={`h-2 w-2 flex-shrink-0 rounded-full ${connected ? 'bg-good' : 'bg-line'}`} aria-hidden="true" />
                <span className="mr-1">{connected ? 'Live' : 'Connecting'}</span>
                {targetProfile?.major && <span>{targetProfile.major}</span>}
              </p>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto scroll-thin px-4 py-5 sm:px-6" aria-live="polite">
          {loading ? (
            <div className="flex justify-center py-12"><Spinner /></div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center">
              <Avatar name={targetProfile?.name} src={targetProfile?.profilePicURL} size="xl" />
              <p className="mt-4 font-semibold text-ink">Start a conversation with {targetProfile?.name ?? 'this student'}</p>
              <p className="mt-1 text-sm text-muted">Only the two of you can see these messages.</p>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl">
              {messages.map((message, i) => {
                const prev = messages[i - 1]
                return (
                  <ChatMessage key={message.id} message={message} isOwn={message.sender === profile?.name}
                    avatarSrc={picByName[message.sender]}
                    grouped={prev && prev.sender === message.sender && prev.sender !== 'system'} />
                )
              })}
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="border-t border-line bg-surface px-4 py-3 sm:px-6">
          <form onSubmit={handleSend} className="mx-auto flex max-w-3xl items-end gap-2 rounded-xl border border-line bg-surface p-1.5 pl-3 focus-within:border-action focus-within:ring-4 focus-within:ring-action/15">
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              aria-label={`Message ${targetProfile?.name ?? ''}`}
              onChange={e => {
                setInput(e.target.value)
                e.target.style.height = 'auto'
                const next = e.target.scrollHeight
                e.target.style.height = `${Math.min(next, 160)}px`
                e.target.style.overflowY = next > 160 ? 'auto' : 'hidden'
              }}
              onKeyDown={handleKeyDown}
              placeholder={connected ? `Message ${targetProfile?.name ?? ''}` : 'Connecting to chat…'}
              disabled={!connected}
              className="min-h-[2.25rem] min-w-0 flex-1 resize-none overflow-hidden bg-transparent py-1.5 text-sm text-ink placeholder:text-muted/70 focus:outline-none disabled:opacity-60"
            />
            <button type="submit" disabled={!input.trim() || !connected}
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-action text-white transition-colors hover:bg-action/90 disabled:bg-sunken disabled:text-muted dark:text-owl" aria-label="Send message">
              <SendHorizontal className="h-4 w-4" />
            </button>
          </form>
          <p className="mx-auto mt-1.5 hidden max-w-3xl text-2xs text-muted sm:block">Enter to send, Shift + Enter for a new line</p>
        </div>
      </section>
    </AppShell>
  )
}

export default DirectMessage
