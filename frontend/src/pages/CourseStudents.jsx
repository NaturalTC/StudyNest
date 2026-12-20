import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, UserPlus, Check, Users } from 'lucide-react'
import AppShell from '../components/AppShell'
import { Avatar, EmptyState, Spinner, Alert } from '../components/ui'
import { subjectTone, deptOf } from '../lib/subjects'
import api from '../api/axios'

function FriendButton({ student, onAction }) {
  const [loading, setLoading] = useState(false)

  const handle = async (action) => {
    setLoading(true)
    try {
      await onAction(student, action)
    } finally {
      setLoading(false)
    }
  }

  const { friendshipStatus, friendshipDirection } = student

  if (friendshipStatus === 'ACCEPTED') {
    return (
      <button disabled={loading} onClick={() => handle('remove')} aria-label={`Remove ${student.name} as a friend`}
        className="group btn-sm btn bg-good-soft text-good hover:bg-bad-soft hover:text-bad">
        <Check className="h-3.5 w-3.5 group-hover:hidden" />
        <span className="group-hover:hidden">Friends</span>
        <span className="hidden group-hover:inline">Remove</span>
      </button>
    )
  }

  if (friendshipStatus === 'PENDING' && friendshipDirection === 'SENT') {
    return (
      <button disabled={loading} onClick={() => handle('cancel')} aria-label={`Cancel friend request to ${student.name}`}
        className="group btn-sm btn bg-sunken text-muted hover:bg-bad-soft hover:text-bad">
        <span className="group-hover:hidden">Requested</span>
        <span className="hidden group-hover:inline">Cancel</span>
      </button>
    )
  }

  if (friendshipStatus === 'PENDING' && friendshipDirection === 'RECEIVED') {
    return (
      <div className="flex gap-1.5">
        <button disabled={loading} onClick={() => handle('decline')} className="btn-ghost btn-sm">Decline</button>
        <button disabled={loading} onClick={() => handle('accept')} className="btn-primary btn-sm">Accept</button>
      </div>
    )
  }

  return (
    <button disabled={loading} onClick={() => handle('add')} className="btn-secondary btn-sm">
      <UserPlus className="h-3.5 w-3.5" /> {loading ? 'Sending…' : 'Add'}
    </button>
  )
}

function CourseStudents() {
  const { courseId } = useParams()
  const navigate     = useNavigate()

  const [students, setStudents]       = useState([])
  const [courseName, setCourseName]   = useState('')
  const [courseCode, setCourseCode]   = useState('')
  const [sections, setSections]       = useState([])
  const [activeSection, setActiveSection] = useState('all')
  const [loading, setLoading]         = useState(true)
  const [error, setError]             = useState('')

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const [studentsRes, coursesRes] = await Promise.all([
          api.get(`/courses/${courseId}/students`),
          api.get('/courses'),
        ])

        const course = coursesRes.data.find(c => c.id === Number(courseId))
        if (course) {
          setCourseName(course.courseName)
          setCourseCode(course.courseCode)
        }

        setStudents(studentsRes.data)

        const uniqueSections = [...new Set(studentsRes.data.map(s => s.section))].sort()
        setSections(uniqueSections)
      } catch (err) {
        setError('Failed to load students.')
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [courseId])

  const visible = activeSection === 'all'
    ? students
    : students.filter(s => s.section === activeSection)

  const handleFriendAction = async (student, action) => {
    if (action === 'add') {
      const res = await api.post(`/friends/request/${student.profileId}`)
      setStudents(prev => prev.map(s =>
        s.profileId === student.profileId
          ? { ...s, friendshipStatus: 'PENDING', friendshipDirection: 'SENT', friendshipId: res.data.friendshipId }
          : s
      ))
    } else if (action === 'cancel' || action === 'remove') {
      await api.delete(`/friends/${student.friendshipId}`)
      setStudents(prev => prev.map(s =>
        s.profileId === student.profileId
          ? { ...s, friendshipStatus: null, friendshipDirection: null, friendshipId: null }
          : s
      ))
    } else if (action === 'accept') {
      const res = await api.patch(`/friends/${student.friendshipId}/accept`)
      setStudents(prev => prev.map(s =>
        s.profileId === student.profileId
          ? { ...s, friendshipStatus: 'ACCEPTED', friendshipDirection: null, friendshipId: res.data.friendshipId }
          : s
      ))
    } else if (action === 'decline') {
      await api.patch(`/friends/${student.friendshipId}/decline`)
      setStudents(prev => prev.map(s =>
        s.profileId === student.profileId
          ? { ...s, friendshipStatus: null, friendshipDirection: null, friendshipId: null }
          : s
      ))
    }
  }

  return (
    <AppShell>
      <button onClick={() => navigate(-1)} className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <header className="mb-8 flex items-center gap-4">
        <span className={`flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-xl font-display text-sm font-bold ${subjectTone(courseCode)}`}>
          {deptOf(courseCode).slice(0, 4) || 'C'}
        </span>
        <div className="min-w-0">
          <p className="text-2xs font-bold text-muted">{courseCode}</p>
          <h1 className="page-title">{courseName || 'Course roster'}</h1>
          {!loading && (
            <p className="mt-1 text-sm text-muted">
              {students.length} {students.length === 1 ? 'student' : 'students'} enrolled
              {activeSection !== 'all' && `, ${visible.length} in section ${activeSection}`}
            </p>
          )}
        </div>
      </header>

      {!loading && sections.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-semibold text-muted">Section</span>
          <div className="seg">
            {['all', ...sections].map(sec => (
              <button key={sec} onClick={() => setActiveSection(sec)} aria-pressed={activeSection === sec}
                className={`seg-btn ${activeSection === sec ? 'seg-on' : ''}`}>
                {sec === 'all' ? 'All' : sec}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-24"><Spinner className="h-8 w-8" /></div>
      ) : error ? (
        <Alert>{error}</Alert>
      ) : visible.length === 0 ? (
        <div className="panel">
          <EmptyState icon={Users} title="No classmates here yet"
            body={activeSection !== 'all' ? `Nobody else has added section ${activeSection}.` : 'Nobody else has added this course yet.'} />
        </div>
      ) : (
        <ul className="panel divide-y divide-line">
          {visible.map(student => (
            <li key={`${student.profileId}-${student.section}`} className="flex items-center gap-3 px-4 py-3 sm:px-5">
              <Avatar name={student.name} src={student.profilePicURL} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ink">{student.name}</p>
                <p className="truncate text-xs text-muted">{[student.major, student.year].filter(Boolean).join(', ')}</p>
              </div>
              <span className="chip hidden bg-sunken text-muted sm:inline-flex">Section {student.section}</span>
              <FriendButton student={student} onAction={handleFriendAction} />
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  )
}

export default CourseStudents
