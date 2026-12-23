import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { Client } from '@stomp/stompjs'
import { SendHorizontal, Smile, Sparkles, BellPlus, PanelRight, X, ImagePlus, Paperclip, FolderOpen } from 'lucide-react'
import AppShell from '../components/AppShell'
import ChatMessage from '../components/ChatMessage'
import MembersSidebar from '../components/MembersSidebar'
import ScheduleEventModal from '../components/ScheduleEventModal'
import GroupThumb from '../components/GroupThumb'
import MentionPicker from '../components/MentionPicker'
import { useMentionPicker } from '../lib/mentions'
import GroupFilesPanel from '../components/GroupFilesPanel'
import { FILE_ACCEPT, MAX_FILE_BYTES, isAllowedFile } from '../lib/files'
import { Spinner } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../context/NotificationContext'
import api from '../api/axios'
import { useUnread } from '../context/UnreadContext'
import { useToast } from '../context/ToastContext'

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

const QUICK_EMOJIS = ['👍', '😂', '🔥']

function GroupChat() {
  const { groupId } = useParams()
  const parsedGroupId = parseInt(groupId)
  const { profile, refreshProfile } = useAuth()
  const { refresh: refreshNotifications } = useNotifications()

  const [group, setGroup]         = useState(null)
  const [myGroups, setMyGroups]   = useState([])
  const [messages, setMessages]   = useState([])
  const { markRead } = useUnread()
  const [input, setInput]         = useState('')
  const [loading, setLoading]     = useState(true)
  const [connected, setConnected] = useState(false)
  const [sidebarOpen,   setSidebarOpen]   = useState(false)
  const [scheduleOpen,  setScheduleOpen]  = useState(false)
  const [emojiOpen,     setEmojiOpen]     = useState(false)
  const [aiOpen,        setAiOpen]        = useState(false)
  const [aiInput,       setAiInput]       = useState('')
  const [aiLoading,     setAiLoading]     = useState(false)
  const [uploading,     setUploading]     = useState(false)
  const { addToast } = useToast()
  const fileInputRef   = useRef(null)
  const [fileUploading, setFileUploading] = useState(false)
  const [filesOpen,     setFilesOpen]     = useState(false)
  const docInputRef    = useRef(null)

  const stompClientRef = useRef(null)
  const messagesEndRef = useRef(null)
  const inputRef       = useRef(null)
  const emojiRef       = useRef(null)
  const mentions = useMentionPicker({ members: group?.members, me: profile?.name, value: input, setValue: setInput, inputRef })

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Anything that shows up while this chat is open counts as read
  useEffect(() => {
    if (messages.length > 0) markRead(parsedGroupId)
  }, [messages.length, parsedGroupId, markRead])
  useEffect(() => () => markRead(parsedGroupId), [parsedGroupId, markRead])

  // Load group info, chat history, and the user's group list
  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const [groupRes, historyRes, myGroupsRes] = await Promise.all([
          api.get(`/groups/${parsedGroupId}`),
          api.get(`/groups/${parsedGroupId}/messages`),
          api.get('/groups/my').catch(() => ({ data: [] })),
        ])

        setGroup(groupRes.data)
        setMyGroups(myGroupsRes.data)

        const history = historyRes.data.map(msg => ({
          id: msg.id,
          sender: msg.sender?.name ?? msg.senderName ?? 'Unknown',
          text: msg.content,
          imageUrl: msg.imageUrl,
          fileUrl: msg.fileUrl,
          fileName: msg.fileName,
          fileSize: msg.fileSize,
          fileType: msg.fileType,
          timestamp: formatTime(msg.sentAt),
        }))

        setMessages([
          {
            id: 'welcome',
            sender: 'system',
            text: `Welcome to ${groupRes.data.name}`,
            timestamp: formatTime(),
          },
          ...history,
        ])
      } catch (err) {
        console.error('Failed to load group chat:', err)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [parsedGroupId])

  // WebSocket connection
  useEffect(() => {
    const token = localStorage.getItem('token')

    const wsUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8080')
      .replace(/^http/, 'ws') + '/ws'

    const client = new Client({
      brokerURL: wsUrl,
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 5000,
      onConnect: () => {
        setConnected(true)
        client.subscribe(`/topic/chat/${parsedGroupId}`, (frame) => {
          const dto = JSON.parse(frame.body)
          setMessages(prev => [...prev, {
            id: `ws-${Date.now()}-${Math.random()}`,
            sender: dto.senderName,
            text: dto.content,
            imageUrl: dto.imageUrl,
            fileUrl: dto.fileUrl,
            fileName: dto.fileName,
            fileSize: dto.fileSize,
            fileType: dto.fileType,
            timestamp: formatTime(dto.sentAt),
          }])
        })
      },
      onDisconnect: () => setConnected(false),
      onStompError: (frame) => console.error('STOMP error:', frame),
    })

    client.activate()
    stompClientRef.current = client

    return () => {
      client.deactivate()
      setConnected(false)
    }
  }, [parsedGroupId])

  useEffect(() => {
    const handler = (e) => { if (emojiRef.current && !emojiRef.current.contains(e.target)) setEmojiOpen(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const sendMessage = (content) => {
    if (!content.trim() || !connected) return
    stompClientRef.current.publish({
      destination: `/app/chat/${parsedGroupId}`,
      body: JSON.stringify({
        studyGroupId: parsedGroupId,
        senderName: profile?.name ?? 'Unknown',
        content: content.trim(),
      }),
    })
  }

  const handleSendMessage = (e) => {
    e.preventDefault()
    if (!input.trim() || !connected) return
    sendMessage(input)
    refreshProfile()
    setInput('')
    if (inputRef.current) {
      inputRef.current.style.height = ''
      inputRef.current.style.overflowY = 'hidden'
    }
    inputRef.current?.focus()
  }

  // Photos go over REST; the server broadcasts them back through the chat socket.
  // Whatever's typed in the box is sent as the caption.
  const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
  const handlePhotoPicked = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!PHOTO_TYPES.includes(file.type)) {
      addToast({ title: "That file can't be sent", description: 'Send a JPEG, PNG, GIF or WebP image.', type: 'error' })
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      addToast({ title: 'That photo is too large', description: 'Photos can be up to 5 MB.', type: 'error' })
      return
    }
    const form = new FormData()
    form.append('file', file)
    if (input.trim()) form.append('caption', input.trim())
    setUploading(true)
    try {
      await api.post(`/groups/${parsedGroupId}/messages/image`, form, { headers: { 'Content-Type': 'multipart/form-data' } })
      setInput('')
      refreshProfile()
    } catch (err) {
      addToast({ title: "Couldn't send the photo", description: err.response?.data?.message || 'Check your connection and try again.', type: 'error' })
    } finally {
      setUploading(false)
    }
  }

  // Documents work the same way: REST upload, then the server broadcasts the message.
  const handleFilePicked = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!isAllowedFile(file.name)) {
      addToast({ title: "That file can't be sent", description: 'Send a PDF, Word, PowerPoint, Excel, CSV, text or zip file.', type: 'error' })
      return
    }
    if (file.size > MAX_FILE_BYTES) {
      addToast({ title: 'That file is too large', description: 'Files can be up to 10 MB.', type: 'error' })
      return
    }
    const form = new FormData()
    form.append('file', file)
    if (input.trim()) form.append('caption', input.trim())
    setFileUploading(true)
    try {
      await api.post(`/groups/${parsedGroupId}/messages/file`, form, { headers: { 'Content-Type': 'multipart/form-data' } })
      setInput('')
      refreshProfile()
    } catch (err) {
      addToast({ title: "Couldn't send the file", description: err.response?.data?.message || 'Check your connection and try again.', type: 'error' })
    } finally {
      setFileUploading(false)
    }
  }

  const handleEmojiSend = (emoji) => {
    sendMessage(emoji)
    refreshProfile()
    setEmojiOpen(false)
    inputRef.current?.focus()
  }

  const handleAskAi = async (e) => {
    e.preventDefault()
    const question = aiInput.trim()
    if (!question || aiLoading || !connected) return
    setAiInput('')
    setAiLoading(true)
    try {
      await api.post('/ai/chat', {
        groupId: parsedGroupId,
        profileId: profile?.id,
        message: question,
      })
      // Backend broadcasts the question + AI reply via WebSocket — they arrive through
      // the existing /topic/chat/{groupId} subscription, so no local state update needed.
    } catch {
      setMessages(prev => [...prev, {
        id: `ai-error-${Date.now()}`,
        sender: 'AI Assistant',
        text: 'Sorry, I had trouble answering that. Please try again.',
        timestamp: formatTime(),
      }])
    } finally {
      setAiLoading(false)
    }
  }

  const closeFiles = useCallback(() => setFilesOpen(false), [])

  const handleKeyDown = (e) => {
    if (mentions.onKeyDown(e)) return
    if (e.key === 'Enter' && !e.shiftKey) {
      handleSendMessage(e)
    }
  }

  const courseCode   = group?.course?.courseCode ?? ''
  const memberCount  = group?.members?.length ?? 0
  const sharedCount  = messages.filter(m => m.fileUrl || m.imageUrl).length
  const picByName    = Object.fromEntries((group?.members ?? []).map(m => [m.name, m.profilePicURL]))
  const memberNames  = (group?.members ?? []).map(m => m.name)

  return (
    <AppShell bleed>
      <div className="flex h-[calc(100dvh-7rem-env(safe-area-inset-bottom))] md:h-[calc(100dvh-3.5rem)]">

        {/* ── Thread ── */}
        <section className="flex min-w-0 flex-1 flex-col bg-paper">
          <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              {group && <GroupThumb group={group} size="h-10 w-10" />}
              <div className="min-w-0">
                <h1 className="truncate text-base font-bold text-ink">{group?.name ?? 'Loading…'}</h1>
                <p className="flex items-center gap-1.5 truncate text-xs text-muted">
                  <span className={`h-2 w-2 flex-shrink-0 rounded-full ${connected ? 'bg-good' : 'bg-line'}`} aria-hidden="true" />
                  <span className="mr-1">{connected ? 'Live' : 'Connecting'}</span>
                  <span>{courseCode}, {memberCount} {memberCount === 1 ? 'member' : 'members'}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-shrink-0 items-center gap-1">
              <button onClick={() => setScheduleOpen(true)} className="btn-ghost btn-sm" aria-label="Add a reminder">
                <BellPlus className="h-4 w-4" /><span className="hidden sm:inline">Reminder</span>
              </button>
              <button onClick={() => setFilesOpen(true)} className="btn-ghost btn-sm" aria-label="Shared files">
                <FolderOpen className="h-4 w-4" /><span className="hidden sm:inline">Files</span>
              </button>
              <button onClick={() => setAiOpen(p => !p)} aria-pressed={aiOpen}
                className={`btn-sm btn ${aiOpen ? 'bg-lamp-soft text-lamp' : 'text-muted hover:bg-sunken hover:text-ink'}`}>
                <Sparkles className="h-4 w-4" /><span className="hidden sm:inline">Ask AI</span>
              </button>
              <button onClick={() => setSidebarOpen(true)} className="btn-ghost btn-sm xl:hidden" aria-label="Show members and details">
                <PanelRight className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto scroll-thin px-4 py-5 sm:px-6" aria-live="polite">
            {loading ? (
              <div className="flex justify-center py-12"><Spinner /></div>
            ) : (
              <div className="mx-auto max-w-3xl">
                {messages.map((message, i) => {
                  const prev = messages[i - 1]
                  return (
                    <ChatMessage
                      key={message.id}
                      message={message}
                      isOwn={message.sender === profile?.name}
                      avatarSrc={picByName[message.sender]}
                      onMediaLoad={() => messagesEndRef.current?.scrollIntoView({ block: 'end' })}
                      grouped={prev && prev.sender === message.sender && prev.sender !== 'system'}
                      memberNames={memberNames}
                      myName={profile?.name}
                    />
                  )
                })}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Ask AI */}
          {aiOpen && (
            <div className="border-t border-line bg-lamp-soft/40 px-4 py-3 sm:px-6">
              <form onSubmit={handleAskAi} className="mx-auto flex max-w-3xl items-center gap-2">
                <Sparkles className="h-4 w-4 flex-shrink-0 text-lamp" />
                <input type="text" value={aiInput} onChange={e => setAiInput(e.target.value)}
                  aria-label="Question for the AI study assistant"
                  placeholder="Ask a study question. The answer posts to the whole group."
                  disabled={aiLoading || !connected} className="form-input min-w-0 flex-1 py-2" />
                <button type="submit" disabled={!aiInput.trim() || aiLoading || !connected} className="btn-sm btn bg-lamp text-owl hover:brightness-105 min-w-[4.5rem]">
                  {aiLoading ? <Spinner className="h-4 w-4" /> : 'Ask'}
                </button>
                <button type="button" onClick={() => setAiOpen(false)} className="rounded-md p-1.5 text-muted hover:text-ink" aria-label="Close AI">
                  <X className="h-4 w-4" />
                </button>
              </form>
            </div>
          )}

          {/* Composer */}
          <div className="border-t border-line bg-surface px-4 py-3 sm:px-6">
            <form onSubmit={handleSendMessage} className="mx-auto flex max-w-3xl items-end gap-2 rounded-xl border border-line bg-surface p-1.5 focus-within:border-action focus-within:ring-4 focus-within:ring-action/15">
              <div className="relative" ref={emojiRef}>
                <button type="button" onClick={() => setEmojiOpen(p => !p)} disabled={!connected}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink disabled:opacity-50" aria-label="Quick reactions">
                  <Smile className="h-5 w-5" />
                </button>
                {emojiOpen && (
                  <div className="absolute bottom-full left-0 mb-2 flex gap-1 panel p-1.5 shadow-pop animate-fade-in">
                    {QUICK_EMOJIS.map(emoji => (
                      <button key={emoji} type="button" onClick={() => handleEmojiSend(emoji)} className="rounded-lg p-1.5 text-xl hover:bg-sunken" aria-label={`Send ${emoji}`}>
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button type="button" onClick={() => fileInputRef.current?.click()} disabled={!connected || uploading}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink disabled:opacity-50"
                aria-label={uploading ? 'Sending photo' : 'Send a photo'}>
                {uploading ? <Spinner className="h-4 w-4" /> : <ImagePlus className="h-5 w-5" />}
              </button>
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" className="hidden" onChange={handlePhotoPicked} />
              <button type="button" onClick={() => docInputRef.current?.click()} disabled={!connected || fileUploading}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink disabled:opacity-50"
                aria-label={fileUploading ? 'Sending file' : 'Attach a file'}>
                {fileUploading ? <Spinner className="h-4 w-4" /> : <Paperclip className="h-5 w-5" />}
              </button>
              <input ref={docInputRef} type="file" accept={FILE_ACCEPT} className="hidden" onChange={handleFilePicked} />
              <div className="relative flex min-w-0 flex-1">
              <MentionPicker {...mentions.picker} />
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                aria-label={`Message ${group?.name ?? 'group'}`}
                onChange={e => {
                  setInput(e.target.value)
                  e.target.style.height = 'auto'
                  const next = e.target.scrollHeight
                  e.target.style.height = `${Math.min(next, 160)}px`
                  e.target.style.overflowY = next > 160 ? 'auto' : 'hidden'
                  mentions.onInput(e.target)
                }}
                onClick={e => mentions.onInput(e.target)}
                onBlur={mentions.close}
                onKeyDown={handleKeyDown}
                aria-controls={mentions.picker.open ? 'mention-picker' : undefined}
                aria-activedescendant={mentions.picker.open ? `mention-${mentions.picker.options[mentions.picker.activeIndex].key}` : undefined}
                aria-autocomplete="list"
                placeholder={connected ? `Message ${group?.name ?? 'your group'}` : 'Connecting to chat…'}
                disabled={!connected}
                className="min-h-[2.25rem] min-w-0 flex-1 resize-none overflow-hidden bg-transparent px-1 py-1.5 text-sm text-ink placeholder:text-muted/70 focus:outline-none disabled:opacity-60"
              />
              </div>
              <button type="submit" disabled={!input.trim() || !connected}
                className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-action text-white transition-colors hover:bg-action/90 disabled:bg-sunken disabled:text-muted dark:text-owl" aria-label="Send message">
                <SendHorizontal className="h-4 w-4" />
              </button>
            </form>
            <p className="mx-auto mt-1.5 hidden max-w-3xl text-2xs text-muted sm:block">Enter to send, Shift + Enter for a new line</p>
          </div>
        </section>

        {/* ── Details: desktop ── */}
        <div className="hidden w-80 flex-shrink-0 border-l border-line bg-surface xl:block">
          <MembersSidebar activeGroupId={parsedGroupId} currentGroup={group} members={group?.members ?? []}
            myGroups={myGroups} onSchedule={() => setScheduleOpen(true)} />
        </div>

        {/* ── Details: drawer ── */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 flex xl:hidden" role="dialog" aria-modal="true" aria-label="Group details">
            <div className="absolute inset-0 bg-owl/40" onClick={() => setSidebarOpen(false)} />
            <div className="relative ml-auto flex h-full w-80 max-w-[85vw] flex-col bg-surface shadow-pop animate-fade-in">
              <button onClick={() => setSidebarOpen(false)} className="absolute right-3 top-3 z-10 rounded-lg p-1.5 text-muted hover:bg-sunken hover:text-ink" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
              <div className="h-full pt-10">
                <MembersSidebar activeGroupId={parsedGroupId} currentGroup={group} members={group?.members ?? []}
                  myGroups={myGroups} onSchedule={() => { setSidebarOpen(false); setScheduleOpen(true) }} />
              </div>
            </div>
          </div>
        )}
      </div>

      {filesOpen && (
        <GroupFilesPanel groupId={parsedGroupId} refreshKey={sharedCount} onClose={closeFiles} />
      )}

      {scheduleOpen && group && (
        <ScheduleEventModal groupId={parsedGroupId} groupName={group.name}
          onClose={() => { setScheduleOpen(false); refreshNotifications() }} />
      )}
    </AppShell>
  )
}

export default GroupChat
