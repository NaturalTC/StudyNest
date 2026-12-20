import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, MessagesSquare, UserRound } from 'lucide-react'
import AppShell from '../components/AppShell'
import GroupThumb from '../components/GroupThumb'
import { PageHeader, EmptyState, Spinner } from '../components/ui'
import api from '../api/axios'
import { useUnread } from '../context/UnreadContext'

export default function GroupChatIndex() {
    const [groups, setGroups]   = useState([])
    const [loading, setLoading] = useState(true)
    const { counts, refresh } = useUnread()

    useEffect(() => {
        api.get('/groups/my')
            .then(res => setGroups(res.data))
            .catch(() => {})
            .finally(() => setLoading(false))
        refresh()
    }, [refresh])

    return (
        <AppShell>
            <PageHeader
                title="Chats"
                subtitle="Every group you're in has its own chat."
                actions={<Link to="/friends" className="btn-secondary"><UserRound className="h-4 w-4" /> Message a friend</Link>}
            />

            <div className="max-w-3xl">
                {loading ? (
                    <div className="flex justify-center py-20"><Spinner /></div>
                ) : groups.length === 0 ? (
                    <div className="panel">
                        <EmptyState icon={MessagesSquare} title="No chats yet"
                            body="Join a study group and its chat shows up here."
                            action={<Link to="/study-groups" className="btn-primary">Find a group</Link>} />
                    </div>
                ) : (
                    <ul className="panel divide-y divide-line overflow-hidden">
                        {groups.map(group => {
                            const n = group.members?.length ?? 0
                            const unread = counts[group.id] ?? 0
                            return (
                                <li key={group.id}>
                                    <Link to={`/group-chat/${group.id}`} className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-sunken/60">
                                        <GroupThumb group={group} />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-bold text-ink">{group.name}</p>
                                            <p className="mt-0.5 truncate text-xs text-muted">{group.course?.courseCode}, {n} {n === 1 ? 'member' : 'members'}</p>
                                        </div>
                                        {unread > 0 && (
                                            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-action px-2 text-2xs font-bold text-white dark:text-owl"
                                                aria-label={`${unread} unread`}>{unread > 99 ? '99+' : unread}</span>
                                        )}
                                        <ChevronRight className="h-4 w-4 flex-shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                                    </Link>
                                </li>
                            )
                        })}
                    </ul>
                )}
            </div>
        </AppShell>
    )
}
