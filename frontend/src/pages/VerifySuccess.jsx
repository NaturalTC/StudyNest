import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'

function VerifySuccess() {
  return (
    <AuthLayout>
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-good-soft text-good"><CheckCircle2 className="h-6 w-6" /></span>
      <h1 className="mt-6 font-display text-3xl font-semibold tracking-tight text-ink">You're verified</h1>
      <p className="mt-2 text-muted">Your account is active. Log in to set up your profile and find your first study group.</p>
      <Link to="/login" className="btn-primary btn-lg mt-8 w-full">Log in</Link>
    </AuthLayout>
  )
}

export default VerifySuccess
