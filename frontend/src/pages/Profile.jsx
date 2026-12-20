import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Camera, Pencil, Users, Lock, MessagesSquare } from 'lucide-react'
import AppShell from '../components/AppShell'
import { Avatar, EmptyState, Spinner, Modal, Alert, Field } from '../components/ui'
import { subjectTone, deptOf } from '../lib/subjects'
import BadgeIcon from '../components/BadgeIcon'
import { useAuth } from '../context/AuthContext'
import { useBadges } from '../context/BadgesContext'
import api from '../api/axios'

const YEAR_OPTIONS = ['Freshman', 'Sophomore', 'Junior', 'Senior']

const CATEGORY_ORDER = ['groups', 'messages', 'sessions', 'points']

const CATEGORY_META = {
  groups:   { label: 'Study Groups',   hint: 'Join or create study groups. Earn a badge for joining your first group and creating your first group.' },
  messages: { label: 'Messages Sent',  hint: 'Send messages in any group chat. Earn a badge at 10 messages sent.' },
  sessions: { label: 'Study Sessions', hint: 'Schedule a study session to earn your first session badge.' },
  points:   { label: 'Points Earned',  hint: 'Earn points through your StudyNest activity. First milestone at 100 points.' },
}

function Profile() {
    const { profile, setProfile } = useAuth()
    const { earned: badges }      = useBadges()

    const [groups, setGroups]               = useState([])
    const [dataLoading, setDataLoading]     = useState(true)
    const [showBadgesModal, setShowBadgesModal] = useState(false)

    const topBadges = [...badges]
        .sort((a, b) => b.tier - a.tier || new Date(b.earnedAt) - new Date(a.earnedAt))
        .slice(0, 7)

    const earnedByCategory = badges.reduce((acc, badge) => {
        if (!acc[badge.category]) acc[badge.category] = []
        acc[badge.category].push(badge)
        return acc
    }, {})

    const [editOpen, setEditOpen]       = useState(false)
    const [editForm, setEditForm]       = useState({ name: '', major: '', year: '', bio: '' })
    const [editLoading, setEditLoading] = useState(false)
    const [editError, setEditError]     = useState('')

    const [picLoading, setPicLoading] = useState(false)
    const [picError, setPicError]     = useState('')

    const handlePicUpload = async (e) => {
        const file = e.target.files?.[0]
        if (!file) return
        setPicError('')
        setPicLoading(true)
        try {
            const formData = new FormData()
            formData.append('file', file)
            const res = await api.post('/profiles/picture', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            })
            setProfile(res.data)
        } catch (err) {
            setPicError(err.response?.data?.message || 'Upload failed.')
        } finally {
            setPicLoading(false)
            e.target.value = ''
        }
    }

    useEffect(() => {
        api.get('/groups/my')
            .then(res => setGroups(res.data))
            .catch(() => setGroups([]))
            .finally(() => setDataLoading(false))
    }, [])

    const openEdit = () => {
        setEditForm({
            name:  profile?.name  ?? '',
            major: profile?.major ?? '',
            year:  profile?.year  ?? '',
            bio:   profile?.bio   ?? '',
        })
        setEditError('')
        setEditOpen(true)
    }

    const handleEditSubmit = async (e) => {
        e.preventDefault()
        setEditLoading(true)
        setEditError('')
        try {
            const res = await api.put('/profiles', editForm)
            setProfile(res.data)
            setEditOpen(false)
        } catch (err) {
            setEditError(err.response?.data?.message || 'Failed to update profile.')
        } finally {
            setEditLoading(false)
        }
    }

    return (
        <AppShell>
            {/* ── Identity ── */}
            <section className="panel overflow-hidden">
                <div className="h-24 bg-owl sm:h-28" aria-hidden="true">
                    <div className="h-full w-full opacity-[0.12]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '18px 18px' }} />
                </div>
                <div className="px-6 pb-6 sm:px-8">
                    <div className="-mt-12 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                        <label className="group relative w-fit cursor-pointer rounded-full ring-4 ring-surface" aria-label="Change profile photo">
                            <input type="file" accept="image/*" className="sr-only" onChange={handlePicUpload} disabled={picLoading} />
                            <Avatar name={profile?.name} src={profile?.profilePicURL} size="xl" />
                            <span className={`absolute inset-0 flex items-center justify-center rounded-full bg-owl/50 text-white transition-opacity ${picLoading ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'}`}>
                                {picLoading ? <Spinner className="h-6 w-6" /> : <Camera className="h-6 w-6" />}
                            </span>
                        </label>
                        <button onClick={openEdit} className="btn-secondary btn-sm w-fit"><Pencil className="h-3.5 w-3.5" /> Edit profile</button>
                    </div>

                    <h1 className="mt-4 font-display text-2xl font-semibold text-ink sm:text-3xl">{profile?.name}</h1>
                    <p className="mt-1 text-muted">
                        {[profile?.major, profile?.year].filter(Boolean).join(', ')}
                    </p>
                    {profile?.bio && <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink/80">{profile.bio}</p>}
                    <Alert className="mt-3">{picError}</Alert>

                    <dl className="mt-6 grid grid-cols-3 divide-x divide-line rounded-xl bg-sunken/60">
                        <div className="px-4 py-3">
                            <dt className="text-2xs font-semibold text-muted">Study groups</dt>
                            <dd className="mt-0.5 text-xl font-bold tabular-nums text-ink">{dataLoading ? '–' : groups.length}</dd>
                        </div>
                        <div className="px-4 py-3">
                            <dt className="text-2xs font-semibold text-muted">Points</dt>
                            <dd className="mt-0.5 text-xl font-bold tabular-nums text-lamp">{profile?.points ?? 0}</dd>
                        </div>
                        <div className="px-4 py-3">
                            <dt className="text-2xs font-semibold text-muted">Badges</dt>
                            <dd className="mt-0.5">
                                {badges.length === 0 ? (
                                    <span className="text-xl font-bold text-ink">0</span>
                                ) : (
                                    <button onClick={() => setShowBadgesModal(true)} className="flex items-center -space-x-2.5" aria-label={`View all ${badges.length} badges`}>
                                        {[...topBadges].reverse().map((badge, i) => (
                                            <span key={badge.id} className="relative" style={{ zIndex: i }}><BadgeIcon badge={badge} size="sm" /></span>
                                        ))}
                                    </button>
                                )}
                            </dd>
                        </div>
                    </dl>
                    {badges.length === 0 && (
                        <button onClick={() => setShowBadgesModal(true)} className="mt-2 text-xs font-semibold text-action hover:underline">How to earn badges</button>
                    )}
                </div>
            </section>

            {/* ── Groups ── */}
            <section className="mt-10">
                <div className="mb-4 flex items-end justify-between">
                    <h2 className="text-lg font-bold text-ink">Your study groups</h2>
                    <Link to="/study-groups" className="text-sm font-semibold text-action hover:underline">Browse all groups</Link>
                </div>

                {dataLoading ? (
                    <div className="flex justify-center py-16"><Spinner /></div>
                ) : groups.length === 0 ? (
                    <div className="panel">
                        <EmptyState icon={Users} title="You haven't joined a group yet"
                            body="Groups are tied to a course. Join one for a class you're taking to chat and plan sessions."
                            action={<Link to="/study-groups" className="btn-primary">Find a group</Link>} />
                    </div>
                ) : (
                    <ul className="panel divide-y divide-line">
                        {groups.map(group => (
                            <li key={group.id} className="flex items-center gap-4 px-5 py-4">
                                {group.groupPicURL ? (
                                    <img src={group.groupPicURL} alt="" className="h-11 w-11 flex-shrink-0 rounded-lg object-cover" />
                                ) : (
                                    <span className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg font-display text-sm font-bold ${subjectTone(group.course?.courseCode)}`}>
                                        {deptOf(group.course?.courseCode).slice(0, 4)}
                                    </span>
                                )}
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-bold text-ink">{group.name}</p>
                                    <p className="truncate text-xs text-muted">{group.course?.courseCode}, {group.members?.length ?? 0} members</p>
                                </div>
                                <Link to={`/group-chat/${group.id}`} className="btn-secondary btn-sm"><MessagesSquare className="h-3.5 w-3.5" /> Open chat</Link>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {/* ── Badges ── */}
            {showBadgesModal && (
                <Modal title="Badges" onClose={() => setShowBadgesModal(false)}>
                    <p className="-mt-2 mb-5 text-sm text-muted">{badges.length} earned so far.</p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {CATEGORY_ORDER.map(cat => {
                            const meta      = CATEGORY_META[cat]
                            const catBadges = [...(earnedByCategory[cat] ?? [])].sort((a, b) => a.tier - b.tier)
                            return catBadges.length > 0 ? (
                                <div key={cat} className="rounded-xl border border-line p-4">
                                    <p className="mb-3 text-sm font-semibold text-ink">{meta.label}</p>
                                    <div className="flex -space-x-3">
                                        {catBadges.map((badge, i) => (
                                            <span key={badge.id} className="relative" style={{ zIndex: i }}><BadgeIcon badge={badge} size="md" /></span>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div key={cat} className="rounded-xl bg-sunken p-4">
                                    <p className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-muted"><Lock className="h-3.5 w-3.5" /> {meta.label}</p>
                                    <p className="text-xs leading-relaxed text-muted">{meta.hint}</p>
                                </div>
                            )
                        })}
                    </div>
                </Modal>
            )}

            {/* ── Edit profile ── */}
            {editOpen && (
                <Modal title="Edit profile" onClose={() => setEditOpen(false)}>
                    <Alert className="mb-4">{editError}</Alert>
                    <form onSubmit={handleEditSubmit} className="space-y-5">
                        <Field label="Full name">
                            {(id) => <input id={id} type="text" required className="form-input" value={editForm.name}
                                onChange={e => setEditForm(p => ({ ...p, name: e.target.value }))} />}
                        </Field>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Major">
                                {(id) => <input id={id} type="text" required className="form-input" value={editForm.major}
                                    onChange={e => setEditForm(p => ({ ...p, major: e.target.value }))} />}
                            </Field>
                            <Field label="Year">
                                {(id) => (
                                    <select id={id} required className="form-input" value={editForm.year}
                                        onChange={e => setEditForm(p => ({ ...p, year: e.target.value }))}>
                                        <option value="">Choose</option>
                                        {YEAR_OPTIONS.map(y => <option key={y} value={y}>{y}</option>)}
                                    </select>
                                )}
                            </Field>
                        </div>
                        <Field label="Bio (optional)">
                            {(id) => <textarea id={id} rows={3} placeholder="What you're studying, when you like to meet, what you can help with"
                                className="form-input resize-none" value={editForm.bio}
                                onChange={e => setEditForm(p => ({ ...p, bio: e.target.value }))} />}
                        </Field>
                        <div className="flex gap-3 pt-1">
                            <button type="button" onClick={() => setEditOpen(false)} className="btn-secondary flex-1">Cancel</button>
                            <button type="submit" disabled={editLoading} className="btn-primary flex-1">{editLoading ? 'Saving…' : 'Save changes'}</button>
                        </div>
                    </form>
                </Modal>
            )}
        </AppShell>
    )
}

export default Profile
