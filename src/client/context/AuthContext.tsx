import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { api } from '../lib/api'

export type UserRole = 'admin' | 'client'

export interface User {
  id: string
  email: string
  name: string
  role: UserRole
}

interface AuthContextType {
  user: User | null
  isLoading: boolean
  login: (email: string, password: string, isAdmin?: boolean) => Promise<void>
  logout: () => void
  setAuthData: (token: string, user: User) => void
  isAuthenticated: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    checkAuth()
  }, [])

  async function checkAuth() {
    try {
      const token = localStorage.getItem('auth_token')
      if (!token) {
        setIsLoading(false)
        return
      }

      const response = await api.get('/api/auth/me')
      if (response.ok) {
        const data = await response.json() as { user: User }
        setUser(data.user)
      } else {
        localStorage.removeItem('auth_token')
      }
    } catch {
      localStorage.removeItem('auth_token')
    } finally {
      setIsLoading(false)
    }
  }

  async function login(email: string, password: string, isAdmin = false) {
    const endpoint = isAdmin ? '/api/auth/admin/login' : '/api/auth/login'
    const response = await api.post(endpoint, { email, password })

    if (!response.ok) {
      const errorData = await response.json() as { message?: string }
      throw new Error(errorData.message || 'Login failed')
    }

    const data = await response.json() as { token: string; user: User }
    localStorage.setItem('auth_token', data.token)
    setUser(data.user)
  }

  function logout() {
    localStorage.removeItem('auth_token')
    setUser(null)
  }

  function setAuthData(token: string, userData: User) {
    localStorage.setItem('auth_token', token)
    setUser(userData)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        logout,
        setAuthData,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
