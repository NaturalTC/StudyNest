import { useState } from 'react'
import AuthLayout from '../components/AuthLayout'
import { Alert, PasswordInput } from '../components/ui'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'

function ResetPassword() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token')

  const [formData, setFormData] = useState({ newPassword: '', confirmPassword: '' })
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState(null)
  const [success, setSuccess]   = useState(false)

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)

    if (formData.newPassword !== formData.confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    if (formData.newPassword.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (!token) {
      setError('Invalid reset link. Please request a new one.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:8080'}/auth/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword: formData.newPassword }),
      })
      const text = await res.text()
      if (!res.ok) throw new Error(text)
      setSuccess(true)
      setTimeout(() => navigate('/login'), 3000)
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title={success ? 'Password updated' : 'Choose a new password'}
      subtitle={success ? 'Taking you to log in…' : 'Use at least 8 characters.'}
      footer={<Link to="/login" className="font-semibold text-action hover:underline">Back to log in</Link>}
    >
      {success ? (
        <Alert tone="good">Your password was changed. Log in with the new one.</Alert>
      ) : (
        <>
          <Alert className="mb-6">{error}</Alert>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="form-label" htmlFor="newPassword">New password</label>
              <PasswordInput id="newPassword" name="newPassword" required minLength={8} autoComplete="new-password"
                value={formData.newPassword} onChange={handleChange} />
            </div>
            <div>
              <label className="form-label" htmlFor="confirmPassword">Confirm new password</label>
              <PasswordInput id="confirmPassword" name="confirmPassword" required autoComplete="new-password"
                value={formData.confirmPassword} onChange={handleChange} />
            </div>
            <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">{loading ? 'Saving…' : 'Save new password'}</button>
          </form>
        </>
      )}
    </AuthLayout>
  )
}

export default ResetPassword
