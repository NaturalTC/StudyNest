import { Link } from 'react-router-dom'
import OwlLogo from './OwlLogo'

function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-owl"><OwlLogo size={22} /></span>
          <div>
            <p className="font-display text-lg font-semibold leading-none text-ink">StudyNest</p>
            <p className="mt-1 text-xs text-muted">Built by Westfield State software engineering students.</p>
          </div>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-muted" aria-label="Footer">
          <a href="/#how-it-works" className="hover:text-ink">How it works</a>
          <Link to="/register" className="hover:text-ink">Create account</Link>
          <Link to="/login" className="hover:text-ink">Log in</Link>
          <Link to="/forgot-password" className="hover:text-ink">Reset password</Link>
        </nav>
      </div>
    </footer>
  )
}

export default Footer
