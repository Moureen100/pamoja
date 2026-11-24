import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, getToken, setToken } from './lib/api.js'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!getToken())

  useEffect(() => {
    if (!getToken()) return
    api.get('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false))
  }, [])

  const finish = useCallback((d) => {
    setToken(d.token)
    setUser(d.user)
    return d.user
  }, [])

  const value = useMemo(() => ({
    user,
    setUser,
    loading,
    login: (username, password) => api.post('/auth/login', { username, password }).then(finish),
    register: (fields) => api.post('/auth/register', fields).then(finish),
    logout: () => { setToken(null); setUser(null) },
  }), [user, loading, finish])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
