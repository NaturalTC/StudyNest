import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api/axios'
import AuthLayout from './AuthLayout'
import { Alert, PasswordInput } from './ui'

function RegisterForm() {
  const navigate = useNavigate()

  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState(null)

  const [formData, setFormData] = useState({
    name:            '',
    email:           '',
    password:        '',
    confirmPassword: '',
  })

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value })
  }

  const handleRegister = async (e) => {
    e.preventDefault()
    setError(null)

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setLoading(true)
    try {
      await api.post('/auth/register', {
        name:     formData.name,
        email:    formData.email,
        password: formData.password,
      })
      navigate('/verify-pending', { state: { email: formData.email } })
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data || err.message
      setError(typeof msg === 'string' ? msg : 'Registration failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="You'll need your @westfield.ma.edu email. We'll send a link to confirm it."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-action hover:underline">Log in</Link></>}
    >
      <Alert className="mb-6">{error}</Alert>
      <form onSubmit={handleRegister} className="space-y-5">
        <div>
          <label className="form-label" htmlFor="name">Full name</label>
          <input id="name" name="name" type="text" required autoComplete="name" className="form-input"
            value={formData.name} onChange={handleChange} />
        </div>
        <div>
          <label className="form-label" htmlFor="email">WSU email</label>
          <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@westfield.ma.edu"
            className="form-input" value={formData.email} onChange={handleChange} />
        </div>
        <div>
          <label className="form-label" htmlFor="password">Password</label>
          <PasswordInput id="password" name="password" required minLength={8} autoComplete="new-password"
            aria-describedby="password-hint" value={formData.password} onChange={handleChange} />
          <p id="password-hint" className="mt-1.5 text-2xs text-muted">At least 8 characters.</p>
        </div>
        <div>
          <label className="form-label" htmlFor="confirmPassword">Confirm password</label>
          <PasswordInput id="confirmPassword" name="confirmPassword" required autoComplete="new-password"
            value={formData.confirmPassword} onChange={handleChange} />
        </div>
        <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
          {loading ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  )
}

export default RegisterForm
