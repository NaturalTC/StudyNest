import { Link } from 'react-router-dom'
import { Users, MessagesSquare, Sparkles, CalendarDays, Trophy } from 'lucide-react'
import OwlLogo from './OwlLogo'

const STEPS = [
  { title: 'Sign up with your WSU email', body: 'Use your @westfield.ma.edu address. We verify it so everyone here is a Westfield State student.' },
  { title: 'Find your course', body: 'Search by course code and see the groups already studying for it, or start the first one.' },
  { title: 'Show up together', body: 'Chat with the group, schedule a session in the library, and keep each other on track.' },
]

const FEATURES = [
  { icon: Users,          title: 'Groups for every course', body: 'Each group is tied to a course, so you land with people working on the same material. Lock a group with a password if you want it private.' },
  { icon: MessagesSquare, title: 'Live group chat',         body: 'Messages arrive instantly and stay saved, so anyone who missed the conversation can catch up.' },
  { icon: Sparkles,       title: 'AI help inside the chat', body: 'Stuck on a problem? Ask the study assistant and the answer posts to the whole group.' },
  { icon: CalendarDays,   title: 'Meetings and reminders',  body: 'Pick a time and place, and everyone in the group gets notified.' },
  { icon: Trophy,         title: 'Points for showing up',   body: 'Creating and joining groups, chatting and scheduling sessions earn points, from Hatchling up to Wise Owl.' },
]

// A static preview of the real chat UI, built from the same tokens.
function ChatPreview() {
  const line = (who, text, tint, own) => (
    <div className={`flex gap-2.5 ${own ? 'justify-end' : ''}`}>
      {!own && <span className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${tint}`}>{who}</span>}
      <span className={`max-w-[78%] rounded-xl px-3 py-2 text-[13px] leading-snug ${own ? 'rounded-tr-sm bg-action text-white dark:text-owl' : 'rounded-tl-sm border border-line bg-surface text-ink'}`}>{text}</span>
    </div>
  )
  return (
    <div className="panel overflow-hidden shadow-pop" aria-hidden="true">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#ECE6FB] font-display text-[11px] font-bold text-[#4C2F9E] dark:bg-[#2A2050] dark:text-[#C7B6FF]">MATH</span>
        <div>
          <p className="text-sm font-bold text-ink">Calc I problem set crew</p>
          <p className="flex items-center gap-1.5 text-xs text-muted"><span className="h-2 w-2 rounded-full bg-good" /> Live, 3 members</p>
        </div>
      </div>
      <div className="space-y-3 bg-paper px-4 py-5">
        {line('BL', 'Can we meet before Thursday’s quiz?', 'bg-[#F6DCE8] text-[#8A2452]')}
        {line('SR', 'Library 2nd floor after 4 works for me', 'bg-[#D9F2E6] text-[#17663F]')}
        {line('', 'I’ll book a room', '', true)}
        <div className="flex gap-2.5">
          <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-lamp-soft text-lamp"><Sparkles className="h-3.5 w-3.5" /></span>
          <span className="max-w-[78%] rounded-xl rounded-tl-sm border border-lamp/30 bg-lamp-soft/50 px-3 py-2 text-[13px] leading-snug text-ink">
            For nested chain rule problems, differentiate the outside function first and leave the inside alone until the end.
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-line bg-surface px-4 py-3">
        <span className="flex-1 rounded-lg border border-line px-3 py-2 text-[13px] text-muted">Message Calc I problem set crew</span>
      </div>
    </div>
  )
}

function FeaturesSection() {
  return (
    <>
      {/* How it works: a real three-step sequence, beside a preview of the product */}
      <section id="how-it-works" className="scroll-mt-16 bg-paper px-5 py-24 sm:px-8">
        <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-2">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-[2.75rem] sm:leading-[1.1]">
              From roster to study session in an afternoon
            </h2>
            <ol className="mt-10 space-y-8">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-5">
                  <span className="font-display text-3xl font-bold leading-none text-lamp">{i + 1}</span>
                  <div>
                    <h3 className="font-bold text-ink">{s.title}</h3>
                    <p className="mt-1 max-w-md text-muted">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <ChatPreview />
        </div>
      </section>

      {/* What's inside */}
      <section className="border-t border-line bg-surface px-5 py-24 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <h2 className="max-w-xl font-display text-3xl font-semibold tracking-tight text-ink sm:text-[2.75rem] sm:leading-[1.1]">
            What you get
          </h2>
          <ul className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon
              return (
                <li key={f.title}>
                  <Icon className="h-6 w-6 text-action" strokeWidth={1.75} />
                  <h3 className="mt-4 font-bold text-ink">{f.title}</h3>
                  <p className="mt-1.5 text-muted">{f.body}</p>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      {/* Closing call to action */}
      <section className="bg-owl px-5 py-20 text-white sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            <OwlLogo size={56} className="flex-shrink-0" />
            <div>
              <h2 className="font-display text-3xl font-semibold tracking-tight">Study with the Owls.</h2>
              <p className="mt-1 text-white/70">Made at Westfield State, for Westfield State.</p>
            </div>
          </div>
          <Link to="/register" className="btn-lg btn bg-lamp text-owl hover:brightness-105">Create your account</Link>
        </div>
      </section>
    </>
  )
}

export default FeaturesSection
