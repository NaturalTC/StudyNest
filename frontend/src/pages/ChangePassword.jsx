import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import { PageHeader, Alert, PasswordInput } from '../components/ui'

function ChangePassword() {
  const navigate = useNavigate()

  const [formData, setFormData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState(null)
  const [success, setSuccess] = useState(false)

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)

    if (formData.newPassword !== formData.confirmPassword) {
      setError('New passwords do not match.')
      return
    }
    if (formData.newPassword.length < 8) {
      setError('New password must be at least 8 characters.')
      return
    }
    if (formData.currentPassword === formData.newPassword) {
      setError('New password must be different from your current password.')
      return
    }

    setLoading(true)
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:8080'}/auth/update-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: formData.currentPassword,
          newPassword: formData.newPassword,
        }),
      })
      const text = await res.text()
      if (!res.ok) throw new Error(text)
      setSuccess(true)
      setTimeout(() => navigate('/study-groups'), 3000)
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AppShell>
      <PageHeader title="Change password" subtitle="You'll stay logged in on this device." />
      <div className="panel max-w-md p-6">
        {success ? (
          <Alert tone="good">Password changed. Taking you back to your groups…</Alert>
        ) : (
          <>
            <Alert className="mb-5">{error}</Alert>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="form-label" htmlFor="currentPassword">Current password</label>
                <PasswordInput id="currentPassword" name="currentPassword" required autoComplete="current-password"
                  value={formData.currentPassword} onChange={handleChange} />
              </div>
              <div>
                <label className="form-label" htmlFor="newPassword">New password</label>
                <PasswordInput id="newPassword" name="newPassword" required minLength={8} autoComplete="new-password"
                  aria-describedby="np-hint" value={formData.newPassword} onChange={handleChange} />
                <p id="np-hint" className="mt-1.5 text-2xs text-muted">At least 8 characters, different from your current one.</p>
              </div>
              <div>
                <label className="form-label" htmlFor="confirmPassword">Confirm new password</label>
                <PasswordInput id="confirmPassword" name="confirmPassword" required autoComplete="new-password"
                  value={formData.confirmPassword} onChange={handleChange} />
              </div>
              <div className="flex gap-3 pt-1">
                <Link to="/profile" className="btn-secondary flex-1">Cancel</Link>
                <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? 'Saving…' : 'Change password'}</button>
              </div>
            </form>
          </>
        )}
      </div>
    </AppShell>
  )
}

export default ChangePassword
