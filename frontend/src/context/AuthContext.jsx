import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import api from '../api/axios'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  // True when the profile couldn't be loaded for a reason other than "doesn't exist"
  // (server down or restarting, network drop). Routes show a retry screen instead of
  // sending the user to profile setup, which would try to create a duplicate profile.
  const [loadError, setLoadError] = useState(false)

  const restore = useCallback(() => {
    const token = localStorage.getItem('token')
    if (!token) { setLoading(false); return }
    setLoading(true)
    setLoadError(false)
    api.get('/profiles')
      .then(res => setProfile(res.data))
      .catch(err => {
        const status = err.response?.status
        // 404 = logged in but no profile yet: leave profile null
        // 401 = bad token: the axios interceptor already removed it
        if (status !== 404 && status !== 401) setLoadError(true)
      })
      .finally(() => setLoading(false))
  }, [])

  // On mount, restore session from token
  useEffect(() => {
    const id = setTimeout(restore, 0)
    return () => clearTimeout(id)
  }, [restore])

  // Returns the profile on success, null if no profile exists yet (404)
  const login = async (token) => {
    localStorage.setItem('token', token)
    try {
      const res = await api.get('/profiles')
      setProfile(res.data)
      setLoadError(false)
      return res.data
    } catch (err) {
      if (err.response?.status === 404) {
        return null // valid token, but profile not set up yet
      }
      throw err
    }
  }

  const refreshProfile = () => {
    const token = localStorage.getItem('token')
    if (!token) return
    api.get('/profiles').then(res => setProfile(res.data)).catch(() => {})
  }

  const logout = () => {
    localStorage.removeItem('token')
    setProfile(null)
    window.location.href = '/login'
  }

  return (
    <AuthContext.Provider value={{ profile, setProfile, refreshProfile, login, logout, loading, loadError, retry: restore }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)
