import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../api/axios'
import AuthLayout from '../components/AuthLayout'
import { Alert } from '../components/ui'

const YEAR_OPTIONS = ['Freshman', 'Sophomore', 'Junior', 'Senior']

export default function SetupProfile() {
  const navigate = useNavigate()
  const { setProfile, refreshProfile } = useAuth()

  const [form, setForm] = useState({ name: '', major: '', year: '', bio: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await api.post('/profiles', form)
      setProfile(res.data)
      navigate('/profile')
    } catch (err) {
      if (err.response?.status === 409) {
        // already set up (e.g. this page was reached during a connection hiccup)
        refreshProfile()
        navigate('/profile')
        return
      }
      setError(err.response?.data?.message || "Couldn't save your profile. Check your connection and try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Set up your profile" subtitle="This is what classmates see in your groups. You can change it later.">
      <Alert className="mb-6">{error}</Alert>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="form-label" htmlFor="name">Full name</label>
          <input id="name" name="name" type="text" required autoComplete="name" className="form-input" value={form.name} onChange={handleChange} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="form-label" htmlFor="major">Major</label>
            <input id="major" name="major" type="text" required placeholder="Biology" className="form-input" value={form.major} onChange={handleChange} />
          </div>
          <div>
            <label className="form-label" htmlFor="year">Year</label>
            <select id="year" name="year" required className="form-input" value={form.year} onChange={handleChange}>
              <option value="">Choose</option>
              {YEAR_OPTIONS.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="form-label" htmlFor="bio">Bio (optional)</label>
          <textarea id="bio" name="bio" rows={3} className="form-input resize-none"
            placeholder="What you're studying, when you like to meet" value={form.bio} onChange={handleChange} />
        </div>
        <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">{loading ? 'Saving…' : 'Save and continue'}</button>
      </form>
    </AuthLayout>
  )
}
