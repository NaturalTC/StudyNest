import { Info, CheckCircle2, Award, AlertTriangle, XCircle, X } from 'lucide-react'

const TYPE_STYLES = {
  system:  { icon: null,          tone: '' },
  info:    { icon: Info,          tone: 'bg-action-soft text-action' },
  success: { icon: CheckCircle2,  tone: 'bg-good-soft text-good' },
  badge:   { icon: Award,         tone: 'bg-lamp-soft text-lamp' },
  warning: { icon: AlertTriangle, tone: 'bg-lamp-soft text-lamp' },
  error:   { icon: XCircle,       tone: 'bg-bad-soft text-bad' },
}

function Toast({ toast, onDismiss }) {
  const s = TYPE_STYLES[toast.type] ?? TYPE_STYLES.info
  const Icon = s.icon

  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className={`flex w-[22rem] max-w-[calc(100vw-2rem)] items-start gap-3 rounded-xl border border-line bg-surface p-3 pr-2 shadow-pop
        ${toast.removing ? 'opacity-0 transition-opacity duration-300' : 'animate-toast-in'}`}
    >
      {Icon && (
        <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${s.tone}`}>
          <Icon className="h-4 w-4" />
        </span>
      )}
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-sm font-semibold leading-snug text-ink">{toast.title}</p>
        {toast.description && <p className="mt-0.5 text-xs leading-snug text-muted">{toast.description}</p>}
      </div>
      <button onClick={() => onDismiss(toast.id)} className="rounded-md p-1 text-muted hover:bg-sunken hover:text-ink" aria-label="Dismiss">
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}

export default function ToastContainer({ toasts, onDismiss }) {
  if (toasts.length === 0) return null
  return (
    <div className="pointer-events-none fixed bottom-20 right-4 z-[100] flex flex-col gap-2 lg:bottom-6 lg:right-6" aria-live="polite">
      {toasts.map(toast => (
        <div key={toast.id} className="pointer-events-auto">
          <Toast toast={toast} onDismiss={onDismiss} />
        </div>
      ))}
    </div>
  )
}
