// Small shared building blocks used across pages.
import { useEffect, useState, useId } from 'react'
import { X, Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react'

export function Modal({ open = true, onClose, title, children, size = 'md', header }) {
  useEffect(() => {
    if (!open) return
    const k = (e) => { if (e.key === 'Escape') onClose?.() }
    document.addEventListener('keydown', k)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = prev }
  }, [open, onClose])
  if (!open) return null
  const width = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl' }[size]
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-owl/40 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.() }}>
      <div role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}
        className={`w-full ${width} max-h-[92vh] overflow-y-auto scroll-thin rounded-t-2xl bg-surface shadow-pop sm:rounded-2xl animate-rise`}>
        {header}
        {title && (
          <div className="flex items-start justify-between gap-4 px-6 pt-6">
            <h2 className="font-display text-xl font-semibold text-ink">{title}</h2>
            <button onClick={onClose} className="-mr-2 -mt-1 rounded-lg p-2 text-muted hover:bg-sunken hover:text-ink" aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
        <div className="px-6 pb-6 pt-4">{children}</div>
      </div>
    </div>
  )
}

export function PasswordInput({ id, className = '', ...props }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input id={id} type={show ? 'text' : 'password'} className={`form-input pr-11 ${className}`} {...props} />
      <button type="button" onClick={() => setShow(s => !s)}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted hover:text-ink"
        aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  )
}

export function Alert({ tone = 'bad', children, className = '' }) {
  if (!children) return null
  const styles = tone === 'good' ? 'bg-good-soft text-good' : 'bg-bad-soft text-bad'
  const Icon = tone === 'good' ? CheckCircle2 : AlertCircle
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-sm ${styles} ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 flex-shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function Field({ label, hint, children, id: idProp }) {
  const auto = useId()
  const id = idProp ?? auto
  return (
    <div>
      {label && <label htmlFor={id} className="form-label">{label}</label>}
      {typeof children === 'function' ? children(id) : children}
      {hint && <p className="mt-1.5 text-2xs text-muted">{hint}</p>}
    </div>
  )
}

function initialsOf(name) {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase()
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase()
}

// Deterministic tint per person so avatars without photos are distinguishable.
const TINTS = [
  'bg-[#DCE6FF] text-[#1F3FA8]',
  'bg-[#FDEBC8] text-[#7A5200]',
  'bg-[#D9F2E6] text-[#17663F]',
  'bg-[#F6DCE8] text-[#8A2452]',
  'bg-[#E6E0FA] text-[#4B2F9E]',
  'bg-[#D7EEF4] text-[#1A5D70]',
]
function tintFor(name = '') {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return TINTS[h % TINTS.length]
}

const SIZES = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-lg',
  xl: 'w-24 h-24 text-3xl',
}

export function Avatar({ name, src, size = 'md', className = '', ring = false }) {
  const base = `${SIZES[size]} rounded-full flex-shrink-0 overflow-hidden flex items-center justify-center font-bold ${ring ? 'ring-2 ring-surface' : ''} ${className}`
  if (src) return <img src={src} alt="" className={`${base} object-cover`} />
  const text = size === 'xs' ? initialsOf(name).charAt(0) : initialsOf(name)
  return <span className={`${base} ${tintFor(name)}`} aria-hidden="true">{text}</span>
}

export function PageHeader({ title, subtitle, actions, children }) {
  return (
    <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="mt-1.5 text-muted max-w-xl">{subtitle}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-shrink-0 items-center gap-2">{actions}</div>}
    </header>
  )
}

export function EmptyState({ icon: Icon, title, body, action }) {
  return (
    <div className="flex flex-col items-center text-center px-6 py-14">
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-sunken text-muted">
          <Icon className="h-6 w-6" strokeWidth={1.75} />
        </div>
      )}
      <p className="font-semibold text-ink">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Spinner({ className = 'w-6 h-6' }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block animate-spin rounded-full border-2 border-line border-t-action ${className}`}
    />
  )
}

export function ConnectionProblem({ onRetry }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-5">
      <div className="max-w-sm text-center">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Can't reach StudyNest</h1>
        <p className="mt-2 text-muted">The server didn't respond. Check your connection, then try again.</p>
        <button onClick={onRetry} className="btn-primary btn-lg mt-8">Try again</button>
      </div>
    </div>
  )
}

export function FullPageSpinner() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-paper">
      <Spinner className="w-8 h-8" />
    </div>
  )
}
