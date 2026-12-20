import { useState, useEffect } from 'react'
import { Users, MessageCircle, Plus, CalendarCheck, Flame, Trophy } from 'lucide-react'
import AppShell from '../components/AppShell'
import { Avatar, PageHeader, EmptyState, Spinner } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import api from '../api/axios'

const RANK_LABELS = [
  { min: 0,    label: 'Hatchling',     chip: 'bg-sunken text-muted' },
  { min: 100,  label: 'Fledgling',     chip: 'bg-good-soft text-good' },
  { min: 300,  label: 'Night Owl',     chip: 'bg-action-soft text-action' },
  { min: 600,  label: 'Nest Guardian', chip: 'bg-[#ECE6FB] text-[#4C2F9E] dark:bg-[#2A2050] dark:text-[#C7B6FF]' },
  { min: 1000, label: 'Wise Owl',      chip: 'bg-lamp-soft text-lamp' },
]

function getRankLabel(points) {
  return [...RANK_LABELS].reverse().find(r => points >= r.min) ?? RANK_LABELS[0]
}

const HOW_TO_EARN = [
  { icon: Users,         action: 'Join a study group',     pts: '+10' },
  { icon: Plus,          action: 'Create a study group',   pts: '+15' },
  { icon: CalendarCheck, action: 'Attend a study session', pts: '+25' },
  { icon: MessageCircle, action: 'Send a chat message',    pts: '+1 each' },
  { icon: Flame,         action: 'Log in each day',        pts: '+5 a day' },
]

function Leaderboard() {
  const { profile } = useAuth()
  const [leaders, setLeaders]   = useState([])
  const [loading, setLoading]   = useState(true)

  const MOCK_LEADERS = [
    { id: 'u1', name: 'Sarah K.',     major: 'Computer Science', points: 1520 },
    { id: 'u2', name: 'Marcus T.',    major: 'Biology',          points: 1210 },
    { id: 'u3', name: 'Priya M.',     major: 'Psychology',       points: 980  },
    { id: 'u4', name: 'Jordan L.',    major: 'Business',         points: 740  },
    { id: 'u5', name: 'Alex R.',      major: 'Criminal Justice', points: 610  },
    { id: 'u6', name: 'Taylor W.',    major: 'Education',        points: 430  },
    { id: 'u7', name: 'Casey B.',     major: 'Nursing',          points: 295  },
    { id: 'u8', name: 'Morgan D.',    major: 'History',          points: 180  },
    { id: 'u9', name: 'Riley S.',     major: 'Communication',    points: 90   },
  ]

  useEffect(() => {
    setLoading(true)
    api.get('/leaderboard')
      .then(res => setLeaders(Array.isArray(res.data) ? res.data : res.data?.leaderboard ?? []))
      .catch(() => setLeaders(MOCK_LEADERS))
      .finally(() => setLoading(false))
  }, [])

  const myRank = leaders.findIndex(u => u.id === profile?.id || u.name === profile?.name) + 1
  const myPoints = profile?.points ?? 0

  const topThree = leaders.slice(0, 3)

  const current = getRankLabel(myPoints)
  const next    = RANK_LABELS[RANK_LABELS.findIndex(r => r.label === current.label) + 1]
  const pct     = next ? Math.min(100, Math.round(((myPoints - current.min) / (next.min - current.min)) * 100)) : 100
  const isMeFn  = (u) => u.id === profile?.id || u.name === profile?.name

  return (
    <AppShell>
      <PageHeader title="Leaderboard" subtitle="Points come from showing up for your groups. Here's who's putting in the hours." />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_20rem]">
        <div>
          {loading ? (
            <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>
          ) : leaders.length === 0 ? (
            <div className="panel"><EmptyState icon={Trophy} title="No rankings yet" body="Join a group or send a message to get on the board." /></div>
          ) : (
            <>
              {/* Top three */}
              <ol className="mb-6 grid grid-cols-3 gap-3">
                {topThree.map((user, i) => (
                  <li key={user.id ?? i}
                    className={`panel relative flex flex-col items-center overflow-hidden px-3 pb-4 pt-5 text-center ${i === 0 ? 'border-lamp/60 bg-lamp-soft/50' : ''} ${isMeFn(user) ? 'ring-2 ring-action' : ''}`}>
                    <span className={`absolute left-3 top-1 font-display text-4xl font-bold leading-none sm:text-5xl ${i === 0 ? 'text-lamp' : 'text-line'}`} aria-label={`Rank ${i + 1}`}>{i + 1}</span>
                    <Avatar name={user.name} src={user.profilePicURL} size="lg" className="mt-3" />
                    <p className="mt-3 w-full truncate text-sm font-bold text-ink">{user.name ?? 'Student'}</p>
                    <p className="text-xs font-semibold tabular-nums text-muted">{(user.points ?? 0).toLocaleString()} pts</p>
                  </li>
                ))}
              </ol>

              <ol className="panel divide-y divide-line overflow-hidden">
                {leaders.map((user, idx) => {
                  const isMe = isMeFn(user)
                  const tier = getRankLabel(user.points ?? 0)
                  return (
                    <li key={user.id ?? idx} className={`flex items-center gap-4 px-5 py-3 ${isMe ? 'bg-action-soft/60' : ''}`}>
                      <span className={`w-7 text-right text-sm font-bold tabular-nums ${idx < 3 ? 'text-lamp' : 'text-muted'}`}>{idx + 1}</span>
                      <Avatar name={user.name} src={user.profilePicURL} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">
                          {user.name ?? 'Student'}{isMe && <span className="ml-1.5 font-normal text-muted">(you)</span>}
                        </p>
                      </div>
                      <span className={`chip hidden sm:inline-flex ${tier.chip}`}>{tier.label}</span>
                      <span className="w-16 text-right text-sm font-bold tabular-nums text-ink">{(user.points ?? 0).toLocaleString()}</span>
                    </li>
                  )
                })}
              </ol>
            </>
          )}
        </div>

        <aside className="space-y-5">
          <section className="panel p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-bold text-ink">Your standing</h2>
              <span className="text-xs text-muted">{myRank > 0 ? `#${myRank} of ${leaders.length}` : 'Unranked'}</span>
            </div>
            <p className="mt-3 font-display text-4xl font-bold tabular-nums text-lamp">{myPoints}<span className="ml-1.5 font-body text-sm font-semibold text-muted">pts</span></p>
            <div className="mt-4 flex items-center justify-between text-xs">
              <span className={`chip ${current.chip}`}>{current.label}</span>
              {next && <span className="text-muted">{next.label}</span>}
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Progress to ${next?.label ?? 'top tier'}`}>
              <div className="h-full rounded-full bg-lamp transition-[width] duration-700" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted">{next ? `${next.min - myPoints} points to ${next.label}` : 'Top tier reached'}</p>
          </section>

          <section className="panel p-5">
            <h2 className="mb-3 text-sm font-bold text-ink">How to earn points</h2>
            <ul className="space-y-2.5">
              {HOW_TO_EARN.map((item) => {
                const Icon = item.icon
                return (
                  <li key={item.action} className="flex items-center gap-3 text-sm">
                    <Icon className="h-4 w-4 flex-shrink-0 text-muted" />
                    <span className="flex-1 text-ink">{item.action}</span>
                    <span className="font-semibold tabular-nums text-lamp">{item.pts}</span>
                  </li>
                )
              })}
            </ul>
          </section>

          <section className="panel p-5">
            <h2 className="mb-3 text-sm font-bold text-ink">Tiers</h2>
            <ul className="space-y-2">
              {RANK_LABELS.map(r => (
                <li key={r.label} className="flex items-center justify-between text-sm">
                  <span className={`chip ${r.chip}`}>{r.label}</span>
                  <span className="tabular-nums text-muted">{r.min}+</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </AppShell>
  )
}

export default Leaderboard
