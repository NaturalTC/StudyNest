import { Link } from 'react-router-dom'
import OwlLogo from './OwlLogo'
import sidePhoto from '../assets/CampusGreenGlobeFall2016_11-X2.jpg'

/**
 * Split layout for sign-in flows: campus photo on the left (desktop only),
 * the form on the right. `title`/`subtitle` head the form column.
 */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen bg-surface">
      <aside className="relative hidden w-[44%] max-w-[46rem] overflow-hidden bg-owl lg:block">
        <img src={sidePhoto} alt="" className="absolute inset-0 h-full w-full object-cover object-[35%_50%]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#010B26]/90 via-[#010B26]/30 to-[#010B26]/40" />
        <Link to="/" className="absolute left-8 top-7 flex items-center gap-2.5 text-white" aria-label="StudyNest home">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/25 backdrop-blur"><OwlLogo size={26} /></span>
          <span className="font-display text-xl font-semibold">StudyNest</span>
        </Link>
        <p className="absolute bottom-10 left-8 right-8 max-w-md font-display text-3xl font-semibold leading-tight text-white">
          The library stays open late. Your study group can too.
        </p>
      </aside>

      <main className="flex flex-1 flex-col">
        <div className="flex h-16 items-center px-5 sm:px-8 lg:hidden">
          <Link to="/" className="flex items-center gap-2.5" aria-label="StudyNest home">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-owl"><OwlLogo size={26} /></span>
            <span className="font-display text-xl font-semibold text-ink">StudyNest</span>
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
          <div className="w-full max-w-sm">
            {title && <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">{title}</h1>}
            {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
            <div className={title || subtitle ? 'mt-8' : ''}>{children}</div>
            {footer && <div className="mt-8 text-sm text-muted">{footer}</div>}
          </div>
        </div>
      </main>
    </div>
  )
}
