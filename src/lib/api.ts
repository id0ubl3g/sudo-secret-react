import type { AuthResponse } from '../types'

export class ApiError extends Error {
  status: number
  code: string | null

  constructor(message: string, status: number, code: string | null = null) {
    super(message)
    this.status = status
    this.code = code
  }
}

type SessionListener = (session: AuthResponse | null) => void

let accessToken: string | null = null
let refreshPromise: Promise<AuthResponse | null> | null = null
const listeners = new Set<SessionListener>()

export function onSessionChange(listener: SessionListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function publish(session: AuthResponse | null): void {
  accessToken = session?.access_token ?? null
  listeners.forEach((listener) => listener(session))
}

function readCookie(name: string): string | null {
  const match = document.cookie.split('; ').find((entry) => entry.startsWith(`${name}=`))
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null
}

async function parse<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new ApiError(body.error ?? 'Erro inesperado', response.status, body.code ?? null)
  }

  return body as T
}

export async function loginWithGoogle(credential: string): Promise<AuthResponse> {
  const response = await fetch('/api/auth/google', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential })
  })

  const session = await parse<AuthResponse>(response)
  publish(session)
  return session
}

export function refreshSession(): Promise<AuthResponse | null> {
  if (refreshPromise) {
    return refreshPromise
  }

  const csrf = readCookie('csrf_refresh_token')

  if (!csrf) {
    publish(null)
    return Promise.resolve(null)
  }

  refreshPromise = fetch('/api/auth/refresh', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'X-CSRF-TOKEN': csrf }
  })
    .then((response) => parse<AuthResponse>(response))
    .then((session) => {
      publish(session)
      return session
    })
    .catch(() => {
      publish(null)
      return null
    })
    .finally(() => {
      refreshPromise = null
    })

  return refreshPromise
}

async function authorizedFetch(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  if (!accessToken && retry) {
    await refreshSession()
  }

  const headers = new Headers(init.headers)

  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }

  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(path, { ...init, headers, credentials: 'same-origin' })

  if (response.status === 401 && retry && await refreshSession()) {
    return authorizedFetch(path, init, false)
  }

  return response
}

export async function api<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  return parse<T>(await authorizedFetch(path, init, retry))
}

export async function download(path: string, fallbackName: string): Promise<void> {
  const response = await authorizedFetch(path)

  if (!response.ok) {
    await parse(response)
  }

  const disposition = response.headers.get('Content-Disposition') ?? ''
  const filename = disposition.match(/filename="([^"]+)"/)?.[1] ?? fallbackName
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function logout(): Promise<void> {
  try {
    await api('/api/auth/logout', { method: 'POST' }, false)
  } finally {
    publish(null)
  }
}

export function clearSession(): void {
  publish(null)
}
