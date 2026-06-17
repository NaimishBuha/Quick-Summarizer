import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import api from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('qs_token')
    if (!token) { setLoading(false); return }
    try {
      const { data } = await api.get('/auth/me')
      setUser(data)
    } catch {
      localStorage.removeItem('qs_token')
      localStorage.removeItem('qs_user')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadUser() }, [loadUser])

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    localStorage.setItem('qs_token', data.token)
    localStorage.setItem('qs_user', JSON.stringify({ username: data.username, email: data.email }))
    setUser(data)
    return data
  }

  const register = async (email, username, password) => {
    const { data } = await api.post('/auth/register', { email, username, password })
    localStorage.setItem('qs_token', data.token)
    setUser(data)
    return data
  }

  const logout = () => {
    localStorage.removeItem('qs_token')
    localStorage.removeItem('qs_user')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
