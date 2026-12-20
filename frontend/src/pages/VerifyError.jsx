import { Link } from 'react-router-dom'
import { XCircle } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'

function VerifyError() {
  return (
    <AuthLayout>
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-bad-soft text-bad"><XCircle className="h-6 w-6" /></span>
      <h1 className="mt-6 font-display text-3xl font-semibold tracking-tight text-ink">That link didn't work</h1>
      <p className="mt-2 text-muted">It may have expired or already been used. If you already verified, just log in. Otherwise, request a new link from the log in page.</p>
      <div className="mt-8 flex flex-col gap-3">
        <Link to="/login" className="btn-primary btn-lg w-full">Go to log in</Link>
        <Link to="/register" className="btn-secondary btn-lg w-full">Create a new account</Link>
      </div>
    </AuthLayout>
  )
}

export default VerifyError
