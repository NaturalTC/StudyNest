import { useState } from 'react'
import AuthLayout from '../components/AuthLayout'
import { Alert } from '../components/ui'
import { Link } from 'react-router-dom'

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
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:8080'}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const text = await res.text()
      if (!res.ok) throw new Error(text)
      setSent(true)
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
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
