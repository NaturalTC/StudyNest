import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Search, X, Camera, Users } from 'lucide-react'
import AppShell from '../components/AppShell'
import StudyGroupCard from '../components/StudyGroupCard'
import { PageHeader, EmptyState, Spinner, Modal, PasswordInput, Alert, Field, Avatar } from '../components/ui'
import { subjectTone, deptOf } from '../lib/subjects'
import api from '../api/axios'
import { useNotifications } from '../context/NotificationContext'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

function StudyGroups() {
  const { refresh: refreshNotifications } = useNotifications()
  const { addToast } = useToast()
  const showError = (title, err) => addToast({ title, description: err.response?.data?.message || 'Check your connection and try again.', type: 'error' })
  const { profile, refreshProfile } = useAuth()
  const [groups, setGroups]               = useState([])
  const [courses, setCourses]             = useState([])
  const [joinedGroupIds, setJoinedGroupIds] = useState(new Set())
  const [loading, setLoading]             = useState(true)
  // The top-bar search links here with ?q=; follow it when it changes.
  const [searchParams] = useSearchParams()
  const urlQuery = searchParams.get('q') ?? ''
  const [search, setSearch] = useState(urlQuery)
  const [seenQuery, setSeenQuery] = useState(urlQuery)
  if (urlQuery !== seenQuery) { setSeenQuery(urlQuery); setSearch(urlQuery) }
  const [activeFilter, setActiveFilter]   = useState('all')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [selectedGroup, setSelectedGroup] = useState(null)
  const [createForm, setCreateForm]       = useState({ name: '', courseId: '', password: '' })
  const [createLoading, setCreateLoading] = useState(false)
  const [createError, setCreateError]     = useState('')
  const [joinLoading, setJoinLoading]     = useState(null)
  const [passwordPromptGroup, setPasswordPromptGroup] = useState(null)
  const [groupPassword, setGroupPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [picLoading, setPicLoading]       = useState(false)
  const [picError, setPicError]           = useState('')

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [coursesRes, groupsRes, myGroupsRes] = await Promise.all([
          api.get('/courses'),
          api.get('/groups'),
          api.get('/groups/my').catch(() => ({ data: [] })),
        ])

        setCourses(coursesRes.data)
        setGroups(groupsRes.data)
        setJoinedGroupIds(new Set(myGroupsRes.data.map(g => g.id)))
      } catch (err) {
        console.error('Failed to load study groups:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchAll()
  }, [])

  const coursesWithGroups = courses.filter(c => groups.some(g => g.course?.id === c.id))

  const filteredGroups = groups.filter(g => {
    const matchesCourse = activeFilter === 'all' || g.course?.id === Number(activeFilter)
    const matchesSearch =
      g.name?.toLowerCase().includes(search.toLowerCase()) ||
      g.course?.courseName?.toLowerCase().includes(search.toLowerCase()) ||
      g.course?.courseCode?.toLowerCase().includes(search.toLowerCase())
    return matchesCourse && matchesSearch
  })

  const handleJoin = async (group) => {
    if (joinedGroupIds.has(group.id)) return
    // Private groups: ask for the password up front instead of failing first
    if (group.hasPassword) {
      setPasswordPromptGroup(group)
      setGroupPassword('')
      setPasswordError('')
      return
    }
    setJoinLoading(group.id)
    try {
      await api.post(`/groups/${group.id}/join`, {})
      setJoinedGroupIds(prev => new Set([...prev, group.id]))
      refreshNotifications()
      refreshProfile()
    } catch (err) {
      if (err.response?.status === 403) {
        setPasswordPromptGroup(group)
        setGroupPassword('')
        setPasswordError('')
      } else {
        showError("Couldn't join the group", err)
      }
    } finally {
      setJoinLoading(null)
    }
  }

  const handleJoinWithPassword = async (e) => {
    e.preventDefault()
    setPasswordLoading(true)
    setPasswordError('')
    try {
      await api.post(`/groups/${passwordPromptGroup.id}/join`, { password: groupPassword })
      setJoinedGroupIds(prev => new Set([...prev, passwordPromptGroup.id]))
      refreshNotifications()
      setPasswordPromptGroup(null)
      setGroupPassword('')
    } catch (err) {
      if (err.response?.status === 403) {
        setPasswordError('Incorrect password. Please try again.')
      } else {
        setPasswordError(err.response?.data?.message || 'Failed to join group.')
      }
    } finally {
      setPasswordLoading(false)
    }
  }

  const closePasswordPrompt = () => {
    setPasswordPromptGroup(null)
    setGroupPassword('')
    setPasswordError('')
  }

  const handleLeave = async (group) => {
    setJoinLoading(group.id)
    try {
      await api.delete(`/groups/${group.id}/leave`)
      setJoinedGroupIds(prev => { const next = new Set(prev); next.delete(group.id); return next })
    } catch (err) {
      showError("Couldn't leave the group", err)
    } finally {
      setJoinLoading(null)
    }
  }

  const handleDelete = async (group) => {
    if (!window.confirm(`Delete "${group.name}"? This cannot be undone.`)) return
    try {
      await api.delete(`/groups/${group.id}`)
      setGroups(prev => prev.filter(g => g.id !== group.id))
      setJoinedGroupIds(prev => { const next = new Set(prev); next.delete(group.id); return next })
    } catch (err) {
      showError("Couldn't delete the group", err)
    }
  }

  const handleGroupPicUpload = async (group, file) => {
    if (!file) return
    setPicLoading(group.id)
    setPicError('')
    try {
      const form = new FormData()
      form.append('file', file)
      await api.post(`/groups/${group.id}/picture`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      // Re-fetch all groups so every card gets the fresh URL
      const res = await api.get('/groups')
      setGroups(res.data)
      if (selectedGroup?.id === group.id) {
        setSelectedGroup(res.data.find(g => g.id === group.id) ?? null)
      }
    } catch (err) {
      setPicError(err.response?.data?.message || 'Failed to upload picture.')
    } finally {
      setPicLoading(null)
    }
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    setCreateLoading(true)
    setCreateError('')
    try {
      const res = await api.post('/groups', {
        name: createForm.name,
        courseId: Number(createForm.courseId),
        password: createForm.password || null,
      })
      const newGroup = res.data
      setGroups(prev => [...prev, newGroup])
      setJoinedGroupIds(prev => new Set([...prev, newGroup.id]))
      refreshProfile()
      setShowCreateModal(false)
      setCreateForm({ name: '', courseId: '', password: '' })
    } catch (err) {
      setCreateError(err.response?.data?.message || 'Failed to create group.')
    } finally {
      setCreateLoading(false)
    }
  }

  const closeCreate = () => { setShowCreateModal(false); setCreateError('') }
  const closeDetails = () => { setSelectedGroup(null); setPicError('') }

  return (
    <AppShell>
      <PageHeader
        title="Study groups"
        subtitle="Find a group for one of your courses, or start one for your section."
        actions={<button onClick={() => setShowCreateModal(true)} className="btn-primary"><Plus className="h-4 w-4" /> New group</button>}
      />

      <div className="mb-6 flex flex-col gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            aria-label="Search groups"
            placeholder="Search by group name, course name, or code"
            className="form-input pl-10"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted hover:text-ink" aria-label="Clear search">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {!loading && coursesWithGroups.length > 0 && (
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 scroll-thin" role="group" aria-label="Filter by course">
            {[{ id: 'all', courseCode: 'All courses' }, ...coursesWithGroups].map(c => {
              const on = activeFilter === String(c.id)
              return (
                <button
                  key={c.id}
                  onClick={() => setActiveFilter(String(c.id))}
                  aria-pressed={on}
                  className={`flex-shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    on ? 'border-ink bg-ink text-paper' : 'border-line bg-surface text-muted hover:text-ink'
                  }`}
                >
                  {c.courseCode}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-24"><Spinner className="h-8 w-8" /></div>
      ) : filteredGroups.length > 0 ? (
        <>
          <p className="mb-4 text-sm text-muted">
            {filteredGroups.length} {filteredGroups.length === 1 ? 'group' : 'groups'}
          </p>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {filteredGroups.map(group => (
              <StudyGroupCard
                key={group.id}
                group={group}
                joined={joinedGroupIds.has(group.id)}
                joinLoading={joinLoading === group.id}
                picLoading={picLoading === group.id}
                onJoin={handleJoin}
                onLeave={handleLeave}
                onDelete={handleDelete}
                onUploadPic={handleGroupPicUpload}
                isCreator={profile?.id === group.createdBy?.id}
                onViewDetails={setSelectedGroup}
              />
            ))}
          </div>
        </>
      ) : (
        <div className="panel">
          <EmptyState
            icon={Users}
            title={groups.length === 0 ? 'No study groups yet' : 'No groups match that search'}
            body={groups.length === 0
              ? 'Start the first one for your course. Classmates in your section will be able to find it here.'
              : 'Try a different course code, or start a group yourself.'}
            action={<button onClick={() => setShowCreateModal(true)} className="btn-primary"><Plus className="h-4 w-4" /> New group</button>}
          />
        </div>
      )}

      {/* Group details */}
      {selectedGroup && (
        <Modal
          onClose={closeDetails}
          header={
            <div className={`relative h-36 ${selectedGroup.groupPicURL ? '' : subjectTone(selectedGroup.course?.courseCode)}`}>
              {selectedGroup.groupPicURL ? (
                <img src={selectedGroup.groupPicURL} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="absolute -bottom-4 left-6 select-none font-display text-[5.5rem] font-bold leading-none opacity-90">
                  {deptOf(selectedGroup.course?.courseCode)}
                </span>
              )}
              <div className="absolute right-3 top-3 flex gap-2">
                {profile?.id === selectedGroup.createdBy?.id && (
                  <label className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-surface/90 px-3 text-xs font-semibold text-ink hover:bg-surface">
                    <input
                      type="file" accept="image/*" className="hidden"
                      onChange={e => { const f = e.target.files?.[0]; if (f) handleGroupPicUpload(selectedGroup, f); e.target.value = '' }}
                      disabled={picLoading === selectedGroup.id}
                    />
                    {picLoading === selectedGroup.id ? <Spinner className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
                    Photo
                  </label>
                )}
                <button onClick={closeDetails} className="flex h-9 w-9 items-center justify-center rounded-full bg-surface/90 text-ink hover:bg-surface" aria-label="Close">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          }
        >
          <Alert className="mb-4">{picError}</Alert>
          <p className="pt-2 text-2xs font-bold text-muted">{selectedGroup.course?.courseCode}</p>
          <h2 className="mt-0.5 font-display text-2xl font-semibold text-ink">{selectedGroup.name}</h2>
          <p className="mt-1 text-sm text-muted">{selectedGroup.course?.courseName}</p>

          <h3 className="mt-6 mb-3 text-sm font-semibold text-ink">
            Members <span className="font-normal text-muted">({selectedGroup.members?.length ?? 0})</span>
          </h3>
          <ul className="flex flex-wrap gap-2">
            {(selectedGroup.members ?? []).map((m, i) => (
              <li key={i} className="flex items-center gap-2 rounded-full bg-sunken py-1 pl-1 pr-3 text-xs font-semibold text-ink">
                <Avatar name={m.name} src={m.profilePicURL} size="xs" />
                {m.name}
              </li>
            ))}
          </ul>

          <div className="mt-8 flex gap-3">
            <button onClick={closeDetails} className="btn-secondary flex-1">Close</button>
            {joinedGroupIds.has(selectedGroup.id) ? (
              <button onClick={() => { handleLeave(selectedGroup); setSelectedGroup(null) }} className="btn-danger flex-1">Leave group</button>
            ) : (
              <button onClick={() => { handleJoin(selectedGroup); setSelectedGroup(null) }} className="btn-primary flex-1">Join group</button>
            )}
          </div>
        </Modal>
      )}

      {/* Password prompt */}
      {passwordPromptGroup && (
        <Modal title="This group needs a password" size="sm" onClose={closePasswordPrompt}>
          <p className="mb-5 text-sm text-muted">
            Ask a member of <span className="font-semibold text-ink">{passwordPromptGroup.name}</span> for the password.
          </p>
          <Alert className="mb-4">{passwordError}</Alert>
          <form onSubmit={handleJoinWithPassword} className="space-y-5">
            <Field label="Group password">
              {(id) => (
                <PasswordInput id={id} required autoFocus value={groupPassword} onChange={e => setGroupPassword(e.target.value)} />
              )}
            </Field>
            <div className="flex gap-3">
              <button type="button" onClick={closePasswordPrompt} className="btn-secondary flex-1">Cancel</button>
              <button type="submit" disabled={passwordLoading || !groupPassword} className="btn-primary flex-1">
                {passwordLoading ? 'Joining…' : 'Join group'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Create group */}
      {showCreateModal && (
        <Modal title="New study group" onClose={closeCreate}>
          <Alert className="mb-4">{createError}</Alert>
          <form onSubmit={handleCreate} className="space-y-5">
            <Field label="Group name">
              {(id) => (
                <input id={id} type="text" required placeholder="CAIS 236 Thursday crew" className="form-input"
                  value={createForm.name} onChange={e => setCreateForm(p => ({ ...p, name: e.target.value }))} />
              )}
            </Field>
            <Field label="Course">
              {(id) => (
                <select id={id} required className="form-input" value={createForm.courseId}
                  onChange={e => setCreateForm(p => ({ ...p, courseId: e.target.value }))}>
                  <option value="">Choose a course</option>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.courseCode}: {c.courseName}</option>)}
                </select>
              )}
            </Field>
            <Field label="Password (optional)" hint="Leave blank and anyone can join. Set one and members need it to get in.">
              {(id) => (
                <PasswordInput id={id} placeholder="No password" value={createForm.password}
                  onChange={e => setCreateForm(p => ({ ...p, password: e.target.value }))} />
              )}
            </Field>
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={closeCreate} className="btn-secondary flex-1">Cancel</button>
              <button type="submit" disabled={createLoading} className="btn-primary flex-1">
                {createLoading ? 'Creating…' : 'Create group'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </AppShell>
  )
}

export default StudyGroups
