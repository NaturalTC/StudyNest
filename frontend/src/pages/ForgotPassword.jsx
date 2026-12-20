import { useState } from 'react'
import AuthLayout from '../components/AuthLayout'
import { Alert } from '../components/ui'
import { Link } from 'react-router-dom'
import api from '../api/axios'

function ForgotPassword() {
  const [email, setEmail]     = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState(null)
  const [sent, setSent]       = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      await api.post('/auth/forgot-password', { email })
      setSent(true)
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't reach the server. Check your connection and try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title={sent ? 'Check your inbox' : 'Reset your password'}
      subtitle={sent ? `If ${email} has an account, a reset link is on its way.` : "Enter your WSU email and we'll send a link to set a new password."}
      footer={<Link to="/login" className="font-semibold text-action hover:underline">Back to log in</Link>}
    >
      {!sent && (
        <>
          <Alert className="mb-6">{error}</Alert>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="form-label" htmlFor="email">WSU email</label>
              <input id="email" type="email" required autoComplete="email" placeholder="you@westfield.ma.edu"
                className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">{loading ? 'Sending…' : 'Send reset link'}</button>
          </form>
        </>
      )}
    </AuthLayout>
  )
}

export default ForgotPassword
