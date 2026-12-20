import { useState } from 'react'
import AuthLayout from '../components/AuthLayout'
import { Alert } from '../components/ui'
import { Link, useLocation } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { resendVerification } from '../api/auth'

function VerifyPending() {
  const { state } = useLocation()
  const [email, setEmail]         = useState(state?.email ?? '')
  const [loading, setLoading]     = useState(false)
  const [status, setStatus]       = useState(null) // 'success' | 'error'
  const [errorMsg, setErrorMsg]   = useState('')

  const handleResend = async (e) => {
    e.preventDefault()
    if (!email) return
    setLoading(true)
    setStatus(null)
    setErrorMsg('')
    try {
      await resendVerification(email)
      setStatus('success')
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to resend. Please try again.'
      setErrorMsg(msg)
      setStatus('error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout footer={<Link to="/login" className="font-semibold text-action hover:underline">Back to log in</Link>}>
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-action-soft text-action"><MailCheck className="h-6 w-6" /></span>
      <h1 className="mt-6 font-display text-3xl font-semibold tracking-tight text-ink">Check your email</h1>
      <p className="mt-2 text-muted">
        We sent a link to {state?.email ? <span className="font-semibold text-ink">{state.email}</span> : 'your WSU email'}. Open it to activate your account, then log in.
      </p>

      <div className="mt-8 border-t border-line pt-6">
        <p className="mb-4 text-sm text-muted">Nothing yet? Check your junk folder, or send a new link.</p>
        {status === 'success' ? (
          <Alert tone="good">New link sent. It can take a minute to arrive.</Alert>
        ) : (
          <form onSubmit={handleResend} className="space-y-3">
            <label className="sr-only" htmlFor="resend-email">WSU email</label>
            <input id="resend-email" type="email" required placeholder="you@westfield.ma.edu" className="form-input"
              value={email} onChange={e => setEmail(e.target.value)} />
            {status === 'error' && <Alert>{errorMsg}</Alert>}
            <button type="submit" disabled={loading || !email} className="btn-secondary w-full">{loading ? 'Sending…' : 'Send a new link'}</button>
          </form>
        )}
      </div>
    </AuthLayout>
  )
}

export default VerifyPending
