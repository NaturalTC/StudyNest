import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MessageCircle, BellPlus, X } from 'lucide-react'
import { useEvents } from '../context/EventsContext'
import { useAuth } from '../context/AuthContext'
import { Avatar } from './ui'
import GroupThumb from './GroupThumb'

function formatEventDate(isoStr) {
  const d    = new Date(isoStr)
  const now  = new Date(); now.setHours(0, 0, 0, 0)
  const tom  = new Date(now); tom.setDate(tom.getDate() + 1)
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (d.toDateString() === now.toDateString()) return `Today at ${time}`
  if (d.toDateString() === tom.toDateString()) return `Tomorrow at ${time}`
  return `${d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} at ${time}`
}

// Right-hand panel in a group chat: members, the user's other groups, and reminders.
function MembersSidebar({ activeGroupId, members, myGroups, onSchedule }) {
  const [tab, setTab] = useState('members')
  const { getGroupEvents, removeEvent } = useEvents()
  const { profile } = useAuth()
  const navigate = useNavigate()

  const events = getGroupEvents(activeGroupId)

  const tabs = [
    { key: 'members', label: 'Members', count: members.length },
    { key: 'events',  label: 'Reminders', count: events.length },
    { key: 'groups',  label: 'Groups', count: myGroups.length },
  ]

  return (
    <aside className="flex h-full flex-col">
      <div className="border-b border-line px-4 pb-3 pt-4">
        <div className="seg w-full" role="tablist">
          {tabs.map(t => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
              className={`seg-btn flex-1 px-2 text-xs ${tab === t.key ? 'seg-on' : ''}`}>
              {t.label}{t.count > 0 && <span className="ml-1 text-muted">{t.count}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto scroll-thin p-3">
        {tab === 'members' && (
          members.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">No members yet.</p>
          ) : (
            <ul className="space-y-0.5">
              {members.map(member => {
                const isMe = member.id === profile?.id
                return (
                  <li key={member.id} className="group flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-sunken/60">
                    <Avatar name={member.name} src={member.profilePicURL} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">
                        {member.name}{isMe && <span className="ml-1 font-normal text-muted">(you)</span>}
                      </p>
                      {member.major && <p className="truncate text-2xs text-muted">{member.major}</p>}
                    </div>
                    {!isMe && (
                      <button onClick={() => navigate(`/dm/${member.id}`)} aria-label={`Message ${member.name}`}
                        className="rounded-md p-1.5 text-muted opacity-0 transition-opacity hover:bg-surface hover:text-action focus-visible:opacity-100 group-hover:opacity-100">
                        <MessageCircle className="h-4 w-4" />
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )
        )}

        {tab === 'groups' && (
          <>
            <ul className="space-y-0.5">
              {myGroups.map(group => {
                const isActive = group.id === activeGroupId
                return (
                  <li key={group.id}>
                    <Link to={`/group-chat/${group.id}`} aria-current={isActive ? 'page' : undefined}
                      className={`flex items-center gap-3 rounded-lg px-2 py-2 ${isActive ? 'bg-action-soft' : 'hover:bg-sunken/60'}`}>
                      <GroupThumb group={group} size="h-8 w-8" />
                      <span className="min-w-0">
                        <span className={`block truncate text-sm font-semibold ${isActive ? 'text-action' : 'text-ink'}`}>{group.name}</span>
                        <span className="block truncate text-2xs text-muted">{group.course?.courseCode}</span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
            <Link to="/study-groups" className="mt-3 block px-2 text-xs font-semibold text-action hover:underline">Browse all groups</Link>
          </>
        )}

        {tab === 'events' && (
          <>
            {events.length === 0 ? (
              <p className="px-2 py-6 text-center text-sm text-muted">No reminders for this group.</p>
            ) : (
              <ul className="mb-3 space-y-2">
                {events.map(ev => (
                  <li key={ev.id} className="group rounded-lg border border-line p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{ev.title}</p>
                        <p className="mt-0.5 text-2xs font-semibold text-action">{formatEventDate(ev.eventDate)}</p>
                        {ev.notes && <p className="mt-1 text-2xs text-muted line-clamp-2">{ev.notes}</p>}
                      </div>
                      <button onClick={() => removeEvent(activeGroupId, ev.id)} aria-label={`Remove ${ev.title}`}
                        className="rounded p-1 text-muted opacity-0 transition-opacity hover:text-bad focus-visible:opacity-100 group-hover:opacity-100">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {onSchedule && (
              <button onClick={onSchedule} className="btn-secondary btn-sm w-full"><BellPlus className="h-3.5 w-3.5" /> Add a reminder</button>
            )}
          </>
        )}
      </div>
    </aside>
  )
}

export default MembersSidebar
