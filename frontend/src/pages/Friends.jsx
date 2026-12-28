import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Search, X, MessageCircle, UserPlus, Users } from 'lucide-react'
import AppShell from '../components/AppShell'
import { Avatar, PageHeader, EmptyState, Spinner, Modal } from '../components/ui'
import api from '../api/axios'

function ProfileModal({ person, onClose, onAction, friendState }) {
  const navigate = useNavigate()
  const { status, direction } = friendState ?? {}
  const [loading, setLoading] = useState(false)

  const handle = async (action) => {
    setLoading(true)
    try { await onAction(person, action) } finally { setLoading(false) }
  }

  return (
    <Modal size="sm" onClose={onClose} header={
      <div className="flex justify-end px-3 pt-3">
        <button onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-sunken hover:text-ink" aria-label="Close"><X className="h-5 w-5" /></button>
      </div>
    }>
      <div className="-mt-4 flex flex-col items-center text-center">
        <Avatar name={person.name} src={person.profilePicURL} size="xl" />
        <h2 className="mt-4 font-display text-2xl font-semibold text-ink">{person.name}</h2>
        <p className="mt-1 text-sm text-muted">{[person.major, person.year].filter(Boolean).join(', ')}</p>
        {person.bio && <p className="mt-3 text-sm leading-relaxed text-ink/80">{person.bio}</p>}
        {person.sharedGroupName && (
          <span className="chip mt-3 bg-good-soft text-good"><Users className="h-3 w-3" /> Also in {person.sharedGroupName}</span>
        )}
      </div>

      <div className="mt-6">
        {status === 'ACCEPTED' ? (
          <div className="flex flex-col gap-2">
            <button onClick={() => navigate(`/dm/${person.profileId}`)} className="btn-primary w-full"><MessageCircle className="h-4 w-4" /> Message</button>
            <button disabled={loading} onClick={() => handle('remove')} className="btn-ghost w-full text-bad hover:bg-bad-soft hover:text-bad">Remove friend</button>
          </div>
        ) : status === 'PENDING' && direction === 'SENT' ? (
          <button disabled={loading} onClick={() => handle('cancel')} className="btn-secondary w-full">Cancel request</button>
        ) : status === 'PENDING' && direction === 'RECEIVED' ? (
          <div className="flex gap-2">
            <button disabled={loading} onClick={() => handle('decline')} className="btn-secondary flex-1">Decline</button>
            <button disabled={loading} onClick={() => handle('accept')} className="btn-primary flex-1">Accept</button>
          </div>
        ) : (
          <button disabled={loading} onClick={() => handle('add')} className="btn-primary w-full">
            <UserPlus className="h-4 w-4" /> {loading ? 'Sending…' : 'Add friend'}
          </button>
        )}
      </div>
    </Modal>
  )
}

function PersonRow({ person, onTap, badge, actionSlot }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-5">
      <button onClick={() => onTap(person)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <Avatar name={person.name} src={person.profilePicURL} size="md" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-ink hover:text-action">{person.name}</span>
          <span className="block truncate text-xs text-muted">
            {[person.major, person.year].filter(Boolean).join(', ')}
            {badge && <span className="text-good">{person.major || person.year ? ', ' : ''}{badge}</span>}
          </span>
        </span>
      </button>
      {actionSlot && <div className="flex-shrink-0">{actionSlot}</div>}
    </li>
  )
}

function Friends() {
  const navigate = useNavigate()

  const [friends,      setFriends]      = useState([])
  const [incoming,     setIncoming]     = useState([])
  const [outgoing,     setOutgoing]     = useState([])
  const [suggestions,  setSuggestions]  = useState([])
  const [loading,      setLoading]      = useState(true)

  const [activeTab,     setActiveTab]     = useState('friends')
  // The top-bar search links here with ?q=; follow it when it changes.
  const [searchParams] = useSearchParams()
  const urlQuery = searchParams.get('q') ?? ''
  const [search, setSearch] = useState(urlQuery)
  const [seenQuery, setSeenQuery] = useState(urlQuery)
  if (urlQuery !== seenQuery) { setSeenQuery(urlQuery); setSearch(urlQuery) }
  const [searchResults, setSearchResults] = useState(null)
  const [searchLoading, setSearchLoading] = useState(false)
  const searchTimeout = useRef(null)

  const [selected,      setSelected]      = useState(null)
  const [actionLoading, setActionLoading] = useState(null)

  const friendState = (profileId) => {
    const f = friends.find(f => f.profileId === profileId)
    if (f) return { status: 'ACCEPTED', direction: null, friendshipId: f.friendshipId }
    const i = incoming.find(f => f.profileId === profileId)
    if (i) return { status: 'PENDING', direction: 'RECEIVED', friendshipId: i.friendshipId }
    const o = outgoing.find(f => f.profileId === profileId)
    if (o) return { status: 'PENDING', direction: 'SENT', friendshipId: o.friendshipId }
    return null
  }

  useEffect(() => {
    const load = async () => {
      try {
        const [fr, inc, out, sug] = await Promise.all([
          api.get('/friends').catch(() => ({ data: [] })),
          api.get('/friends/requests/incoming').catch(() => ({ data: [] })),
          api.get('/friends/requests/outgoing').catch(() => ({ data: [] })),
          api.get('/friends/suggestions').catch(() => ({ data: [] })),
        ])
        setFriends(fr.data)
        setIncoming(inc.data)
        setOutgoing(out.data)
        setSuggestions(sug.data)
      } catch (err) {
        console.error('Failed to load friends data:', err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  useEffect(() => {
    clearTimeout(searchTimeout.current)
    if (!search.trim()) { setSearchResults(null); return }

    setSearchLoading(true)
    searchTimeout.current = setTimeout(async () => {
      try {
        const res = await api.get(`/friends/search?q=${encodeURIComponent(search)}`)
        setSearchResults(res.data)
      } catch { setSearchResults([]) }
      finally { setSearchLoading(false) }
    }, 300)
  }, [search])

  const handleAction = async (person, action) => {
    setActionLoading(person.profileId)
    try {
      if (action === 'add') {
        const res = await api.post(`/friends/request/${person.profileId}`)
        setOutgoing(prev => [...prev, res.data])
        setSuggestions(prev => prev.filter(s => s.profileId !== person.profileId))
      } else if (action === 'cancel' || action === 'remove') {
        const fid = friendState(person.profileId)?.friendshipId
        await api.delete(`/friends/${fid}`)
        setFriends(prev => prev.filter(f => f.profileId !== person.profileId))
        setOutgoing(prev => prev.filter(f => f.profileId !== person.profileId))
      } else if (action === 'accept') {
        const fid = friendState(person.profileId)?.friendshipId
        const res = await api.patch(`/friends/${fid}/accept`)
        setFriends(prev => [...prev, res.data])
        setIncoming(prev => prev.filter(f => f.profileId !== person.profileId))
      } else if (action === 'decline') {
        const fid = friendState(person.profileId)?.friendshipId
        await api.patch(`/friends/${fid}/decline`)
        setIncoming(prev => prev.filter(f => f.profileId !== person.profileId))
      }
      setSelected(null)
    } catch (err) {
      if (err.response?.status === 409) {
        // Request already exists — remove from suggestions so the button disappears
        setSuggestions(prev => prev.filter(s => s.profileId !== person.profileId))
        setSelected(null)
      }
    } finally { setActionLoading(null) }
  }

  const tabs = [
    { id: 'friends',     label: 'Friends',            count: friends.length },
    { id: 'requests',    label: 'Requests',            count: incoming.length },
    { id: 'sent',        label: 'Sent',                count: outgoing.length },
    { id: 'suggestions', label: 'Suggested',          count: suggestions.length },
  ]

  const listData = activeTab === 'friends'     ? friends
                 : activeTab === 'requests'    ? incoming
                 : activeTab === 'sent'        ? outgoing
                 : suggestions

  const EMPTY = {
    friends:     ['No friends yet', 'Search for a classmate by name, or check Suggested for people in your groups.'],
    requests:    ['No requests waiting', 'When someone adds you, it shows up here.'],
    sent:        ['No pending requests', 'Requests you send stay here until they accept.'],
    suggestions: ['No suggestions yet', 'Join a study group and we’ll suggest people from it.'],
  }

  return (
    <AppShell>
      <PageHeader title="Friends" subtitle="Keep up with classmates from your courses and groups." />

      <div className="relative mb-6">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input type="search" aria-label="Search students by name" placeholder="Search students by name"
          className="form-input pl-10" value={search} onChange={e => setSearch(e.target.value)} />
        {search && (
          <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted hover:text-ink" aria-label="Clear search">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {searchResults !== null ? (
        <>
          <p className="mb-3 text-sm text-muted" aria-live="polite">
            {searchLoading ? 'Searching…' : `${searchResults.length} ${searchResults.length === 1 ? 'result' : 'results'} for “${search}”`}
          </p>
          {searchLoading ? (
            <div className="flex justify-center py-12"><Spinner /></div>
          ) : searchResults.length === 0 ? (
            <div className="panel"><EmptyState icon={Search} title="Nobody by that name" body="Check the spelling, or try a first name only." /></div>
          ) : (
            <ul className="panel divide-y divide-line">
              {searchResults.map(person => (
                <PersonRow key={person.profileId} person={person} onTap={setSelected}
                  badge={person.sharedGroupName ? `in ${person.sharedGroupName}` : null} />
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <div className="seg mb-5 max-w-full overflow-x-auto" role="tablist">
            {tabs.map(tab => (
              <button key={tab.id} role="tab" aria-selected={activeTab === tab.id} onClick={() => setActiveTab(tab.id)}
                className={`seg-btn flex items-center gap-1.5 ${activeTab === tab.id ? 'seg-on' : ''}`}>
                {tab.label}
                {tab.count > 0 && (
                  <span className={`rounded-full px-1.5 text-2xs font-bold ${tab.id === 'requests' ? 'bg-bad text-white' : 'bg-line text-ink'}`}>{tab.count}</span>
                )}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="flex justify-center py-24"><Spinner className="h-8 w-8" /></div>
          ) : listData.length === 0 ? (
            <div className="panel"><EmptyState icon={Users} title={EMPTY[activeTab][0]} body={EMPTY[activeTab][1]} /></div>
          ) : (
            <ul className="panel divide-y divide-line">
              {activeTab === 'friends' && friends.map(f => (
                <PersonRow key={f.friendshipId} person={f} onTap={setSelected}
                  actionSlot={<button onClick={() => navigate(`/dm/${f.profileId}`)} className="btn-secondary btn-sm"><MessageCircle className="h-3.5 w-3.5" /> Message</button>} />
              ))}
              {activeTab === 'requests' && incoming.map(f => (
                <PersonRow key={f.friendshipId} person={f} onTap={setSelected}
                  actionSlot={
                    <div className="flex gap-1.5">
                      <button disabled={actionLoading === f.profileId} onClick={() => handleAction(f, 'decline')} className="btn-ghost btn-sm">Decline</button>
                      <button disabled={actionLoading === f.profileId} onClick={() => handleAction(f, 'accept')} className="btn-primary btn-sm">Accept</button>
                    </div>
                  } />
              ))}
              {activeTab === 'sent' && outgoing.map(f => (
                <PersonRow key={f.friendshipId} person={f} onTap={setSelected}
                  actionSlot={<span className="chip bg-sunken text-muted">Pending</span>} />
              ))}
              {activeTab === 'suggestions' && suggestions.map(s => (
                <PersonRow key={s.profileId} person={s} onTap={setSelected}
                  badge={s.sharedGroupName ? `in ${s.sharedGroupName}` : null}
                  actionSlot={
                    <button disabled={actionLoading === s.profileId} onClick={() => handleAction(s, 'add')} className="btn-secondary btn-sm">
                      <UserPlus className="h-3.5 w-3.5" /> Add
                    </button>
                  } />
              ))}
            </ul>
          )}
        </>
      )}

      {selected && (
        <ProfileModal person={selected} onClose={() => setSelected(null)} onAction={handleAction} friendState={friendState(selected.profileId)} />
      )}
    </AppShell>
  )
}

export default Friends
