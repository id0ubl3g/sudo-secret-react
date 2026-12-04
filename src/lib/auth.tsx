import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { clearSession, loginWithGoogle, logout as apiLogout, onSessionChange, refreshSession } from './api'
import { disableGoogleAutoSelect } from './google'
import type { Profile } from '../types'

type AuthState = {
  user: Profile | null
  loading: boolean
  signIn: (credential: string) => Promise<void>
  signOut: () => Promise<void>
  can: (permission: string) => boolean
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = onSessionChange((session) => setUser(session?.user ?? null))
    refreshSession().finally(() => setLoading(false))
    return () => {
      unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (credential: string) => {
    await loginWithGoogle(credential)
  }, [])

  const signOut = useCallback(async () => {
    disableGoogleAutoSelect()

    try {
      await apiLogout()
    } catch {
      clearSession()
    }
  }, [])

  const can = useCallback((permission: string) => Boolean(user?.permissions.includes(permission)), [user])

  const value = useMemo(() => ({ user, loading, signIn, signOut, can }), [user, loading, signIn, signOut, can])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }

  return context
}
