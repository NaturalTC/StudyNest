import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import api from '../api/axios'
import { XCircle } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'
import { Spinner } from '../components/ui'

function VerifyEmail() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [status, setStatus] = useState('verifying') // 'verifying' | 'error'
  const [errorMsg, setErrorMsg] = useState('')
  const called = useRef(false)

  useEffect(() => {
    // Strict Mode double-invocation guard
    if (called.current) return
    called.current = true

    const token = searchParams.get('token')
    if (!token) {
      setErrorMsg('Verification link is missing a token.')
      setStatus('error')
      return
    }

    api.post(`/auth/verify?token=${token}`)
      .then(() => navigate('/verify-success', { replace: true }))
      .catch(err => {
        const msg = err.response?.data?.message || err.response?.data || 'This link is invalid or has already been used.'
        setErrorMsg(typeof msg === 'string' ? msg : 'Verification failed.')
        setStatus('error')
      })
  }, [])

  return (
    <AuthLayout>
      {status === 'verifying' ? (
        <div className="flex flex-col items-start" aria-live="polite">
          <Spinner className="h-8 w-8" />
          <h1 className="mt-6 font-display text-3xl font-semibold tracking-tight text-ink">Verifying your email</h1>
          <p className="mt-2 text-muted">This only takes a second.</p>
        </div>
      ) : (
        <>
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-bad-soft text-bad"><XCircle className="h-6 w-6" /></span>
          <h1 className="mt-6 font-display text-3xl font-semibold tracking-tight text-ink">We couldn't verify that link</h1>
          <p className="mt-2 text-muted">{errorMsg}</p>
          <Link to="/verify-pending" className="btn-primary btn-lg mt-8 w-full">Send a new link</Link>
        </>
      )}
    </AuthLayout>
  )
}

export default VerifyEmail
