import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { FullPageSpinner } from './ui'

export default function ProtectedRoute({ children }) {
  const { profile, loading } = useAuth()
  const token = localStorage.getItem('token')

  if (loading) {
    return <FullPageSpinner />
  }

  if (!token) return <Navigate to="/login" replace />
  if (!profile) return <Navigate to="/setup-profile" replace />
  return children
}
