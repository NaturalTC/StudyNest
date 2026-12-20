import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api/axios'
import { resendVerification } from '../api/auth'
import { useAuth } from '../context/AuthContext'
import AuthLayout from './AuthLayout'
import { Alert, PasswordInput } from './ui'

function LoginForm() {
  const navigate = useNavigate()
  const { login } = useAuth()

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [resendLoading, setResendLoading] = useState(false)
  const [resendStatus, setResendStatus] = useState(null)

  // Handle input changes
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value })
  }

  // ─────────────────────────────────────────────────────────────────
  // handleLogin — Backend Integration Point
  //
  // ENDPOINT:  POST /api/auth/login
  //
  // REQUEST PAYLOAD:
  //   {
  //     email:    string  (e.g. "student@westfield.ma.edu"),
  //     password: string
  //   }
  //
  // EXPECTED RESPONSE (success):
  //   {
  //     token:   string   (JWT token),
  //     user: {
  //       id:        number,
  //       firstName: string,
  //       lastName:  string,
  //       email:     string,
  //       role:      string  (e.g. "STUDENT")
  //     }
  //   }
  //
  // EXPECTED RESPONSE (error):
  //   { message: "Invalid email or password" }
  //
  // TODO:
  //   1. Store JWT token in localStorage or httpOnly cookie
  //   2. Store user info in global auth context / Redux store
  //   3. Redirect to /dashboard after successful login
  // ─────────────────────────────────────────────────────────────────
  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const res = await api.post('/auth/login', {
        email: formData.email,
        password: formData.password,
      })
      const profile = await login(res.data.token)
      navigate(profile ? '/profile' : '/setup-profile')
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Something went wrong. Please try again.'
      setError(msg)
      setResendStatus(null)
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    setResendLoading(true)
    setResendStatus(null)
    try {
      await resendVerification(formData.email)
      setResendStatus('success')
    } catch {
      setResendStatus('error')
    } finally {
      setResendLoading(false)
    }
  }

  const needsVerify = error?.toLowerCase().includes('verify')

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in with your Westfield State email."
      footer={<>New to StudyNest? <Link to="/register" className="font-semibold text-action hover:underline">Create an account</Link></>}
    >
      {error && (
        <Alert className="mb-6">
          <p>{error}</p>
          {needsVerify && (
            resendStatus === 'success' ? (
              <p className="mt-1.5 font-semibold text-good">Sent. Check your inbox for the new link.</p>
            ) : (
              <button type="button" onClick={handleResend} disabled={resendLoading} className="mt-1.5 font-semibold underline disabled:opacity-50">
                {resendLoading ? 'Sending…' : 'Send a new verification email'}
              </button>
            )
          )}
          {needsVerify && resendStatus === 'error' && <p className="mt-1 text-xs">That didn't go through. Try again in a minute.</p>}
        </Alert>
      )}

      <form onSubmit={handleLogin} className="space-y-5">
        <div>
          <label className="form-label" htmlFor="email">WSU email</label>
          <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@westfield.ma.edu"
            className="form-input" value={formData.email} onChange={handleChange} />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="form-label mb-0" htmlFor="password">Password</label>
            <Link to="/forgot-password" className="text-xs font-semibold text-action hover:underline">Forgot password?</Link>
          </div>
          <PasswordInput id="password" name="password" required autoComplete="current-password"
            value={formData.password} onChange={handleChange} />
        </div>
        <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
          {loading ? 'Logging in…' : 'Log in'}
        </button>
      </form>
    </AuthLayout>
  )
}

export default LoginForm
