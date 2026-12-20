import { Link } from 'react-router-dom'
import OwlLogo from './OwlLogo'
import { useAuth } from '../context/AuthContext'

/**
 * Public header. `overlay` makes it transparent with light text,
 * for sitting on top of the landing page photo.
 */
function Header({ overlay = false }) {
  const { profile } = useAuth()

  return (
    <header className={`${overlay ? 'absolute text-white' : 'sticky border-b border-line bg-surface/90 text-ink backdrop-blur'} inset-x-0 top-0 z-50`}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5" aria-label="StudyNest home">
          <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${overlay ? 'bg-white/10 ring-1 ring-white/25 backdrop-blur' : 'bg-owl'}`}>
            <OwlLogo size={26} />
          </span>
          <span className="font-display text-xl font-semibold tracking-tight">StudyNest</span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          {profile ? (
            <Link to="/study-groups" className={overlay ? 'btn bg-white text-owl hover:bg-white/90' : 'btn-primary'}>Open StudyNest</Link>
          ) : (
            <>
              <Link to="/login" className={`btn ${overlay ? 'text-white hover:bg-white/10' : 'text-ink hover:bg-sunken'}`}>Log in</Link>
              <Link to="/register" className={overlay ? 'btn bg-white text-owl hover:bg-white/90' : 'btn-primary'}>Sign up</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}

export default Header
