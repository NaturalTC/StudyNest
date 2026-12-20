import { Link } from 'react-router-dom'
import heroPhoto from '../assets/DroneShow_Sept2025-63-X4.jpg'

// Landing hero: the 2025 drone show over the campus globe.
// The headline sits in the night sky; the one page-load animation lives here.
function HeroSection() {
  return (
    <section className="relative isolate flex min-h-[100svh] items-end overflow-hidden bg-owl text-white sm:items-center">
      <img
        src={heroPhoto}
        alt=""
        className="absolute inset-0 -z-10 h-full w-full object-cover object-[62%_100%]"
        fetchpriority="high"
      />
      {/* Darken the sky behind the text, leave the globe bright */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#010B26]/90 via-[#010B26]/55 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-gradient-to-t from-[#010B26]/85 to-transparent sm:hidden" />

      <div className="mx-auto w-full max-w-6xl px-5 pb-16 pt-28 sm:px-8 sm:pb-0 sm:pt-16">
        <div className="max-w-2xl">
          <h1 className="animate-rise font-display text-[2.75rem] font-semibold leading-[1.02] tracking-tight sm:text-6xl lg:text-[5rem]">
            Your classmates are already studying. Join them.
          </h1>
          <p className="animate-rise mt-6 max-w-lg text-base leading-relaxed text-white/80 sm:text-lg" style={{ animationDelay: '120ms' }}>
            StudyNest connects Westfield State students by course and section,
            so the people from your 9 a.m. lecture are a message away.
          </p>
          <div className="animate-rise mt-9 flex flex-col gap-3 sm:flex-row sm:items-center" style={{ animationDelay: '240ms' }}>
            <Link to="/register" className="btn-lg btn bg-lamp text-owl hover:brightness-105">
              Create your account
            </Link>
            <Link to="/login" className="btn-lg btn text-white ring-1 ring-inset ring-white/35 hover:bg-white/10">
              Log in
            </Link>
          </div>
          <p className="animate-rise mt-5 text-sm text-white/60" style={{ animationDelay: '320ms' }}>
            Free for anyone with a @westfield.ma.edu email.
          </p>
        </div>
      </div>
    </section>
  )
}

export default HeroSection
