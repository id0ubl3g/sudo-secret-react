import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { api } from '../lib/api'
import CredentialsPanel from '../components/CredentialsPanel'
import EnvsPanel from '../components/EnvsPanel'
import ProfileMenu from '../components/ProfileMenu'
import ControlPanel from '../components/ControlPanel'
import { BrandMark, KeyIcon, MenuIcon, SidebarIcon, TerminalIcon } from '../components/icons'
import type { User } from '../types'

const PENDING_INTERVAL_MS = 60000
const COLLAPSED_STORAGE_KEY = 'sudo-secret:sidebar-collapsed'
const HEARTBEAT_INTERVAL_MS = 60000
const SECTION_STORAGE_KEY = 'sudo-secret:section'

type Section = 'credentials' | 'envs'

const SECTION_LABELS: Record<Section, string> = {
  credentials: 'Credenciais',
  envs: 'Envs'
}

export default function DashboardPage() {
  const { user, can } = useAuth()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_STORAGE_KEY) === '1')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [controlPanelOpen, setControlPanelOpen] = useState(false)
  const [pendingRequests, setPendingRequests] = useState(0)
  const [storedSection, setStoredSection] = useState<Section>(() => (localStorage.getItem(SECTION_STORAGE_KEY) === 'envs' ? 'envs' : 'credentials'))
  const isAdmin = can('users:read')
  const closeControlPanel = useCallback(() => setControlPanelOpen(false), [])

  useEffect(() => {
    if (!isAdmin) {
      return
    }

    function refresh() {
      if (document.visibilityState === 'visible') {
        api<{ data: User[] }>('/api/accounts/users')
          .then((response) => setPendingRequests(response.data.filter((user) => user.status === 'pending').length))
          .catch(() => undefined)
      }
    }

    refresh()
    const timer = setInterval(refresh, PENDING_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [isAdmin])

  useEffect(() => {
    localStorage.setItem(SECTION_STORAGE_KEY, storedSection)
  }, [storedSection])

  useEffect(() => {
    localStorage.setItem(COLLAPSED_STORAGE_KEY, collapsed ? '1' : '0')
  }, [collapsed])

  useEffect(() => {
    function heartbeat() {
      if (document.visibilityState === 'visible') {
        api('/api/auth/me').catch(() => undefined)
      }
    }

    const timer = setInterval(heartbeat, HEARTBEAT_INTERVAL_MS)
    document.addEventListener('visibilitychange', heartbeat)

    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', heartbeat)
    }
  }, [])

  useEffect(() => {
    if (!drawerOpen) {
      return
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setDrawerOpen(false)
      }
    }

    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawerOpen])

  if (!user) {
    return null
  }

  const canReadCredentials = can('credentials:read')
  const canReadEnvs = can('envs:read')
  const section: Section = storedSection === 'envs' ? (canReadEnvs ? 'envs' : 'credentials') : (canReadCredentials ? 'credentials' : 'envs')

  function openSection(next: Section) {
    setDrawerOpen(false)

    if (next === section) {
      goHome()
      return
    }

    setStoredSection(next)
  }

  function goHome() {
    setDrawerOpen(false)
    document.querySelector('.page')?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className={['app', collapsed ? 'is-collapsed' : '', drawerOpen ? 'drawer-open' : ''].join(' ')}>
      <header className="mobile-bar">
        <button className="icon-btn" onClick={() => setDrawerOpen(true)} aria-label="Abrir menu"><MenuIcon /></button>
        <button className="brand-home" onClick={goHome} aria-label="Ir para o início" title="Início"><BrandMark size={24} /></button>
        <span className="mobile-title">{SECTION_LABELS[section]}</span>
      </header>

      <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)} />

      <aside className="sidebar" aria-label="Navegação principal">
        <div className="sidebar-header">
          <button className="sidebar-brand brand-home" onClick={goHome} aria-label="Ir para o início" title="Início">
            <BrandMark />
            <span className="sidebar-brand-text">
              <strong>Sudo Secret</strong>
              <span>{user.organization.name}</span>
            </span>
          </button>
          <button
            className="icon-btn sidebar-toggle"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
            title={collapsed ? 'Expandir menu' : 'Recolher menu'}
          >
            <SidebarIcon />
          </button>
        </div>

        <nav className="sidebar-nav">
          {canReadCredentials && (
            <button className={section === 'credentials' ? 'nav-item is-active' : 'nav-item'} onClick={() => openSection('credentials')} aria-current={section === 'credentials' ? 'page' : undefined} title={collapsed ? SECTION_LABELS.credentials : undefined}>
              <KeyIcon />
              <span className="nav-label">{SECTION_LABELS.credentials}</span>
            </button>
          )}
          {canReadEnvs && (
            <button className={section === 'envs' ? 'nav-item is-active' : 'nav-item'} onClick={() => openSection('envs')} aria-current={section === 'envs' ? 'page' : undefined} title={collapsed ? SECTION_LABELS.envs : undefined}>
              <TerminalIcon />
              <span className="nav-label">{SECTION_LABELS.envs}</span>
            </button>
          )}
        </nav>

        <div className="sidebar-footer">
          <ProfileMenu
            compact={collapsed}
            pendingRequests={pendingRequests}
            onOpenControlPanel={isAdmin ? () => { setDrawerOpen(false); setControlPanelOpen(true) } : undefined}
          />
        </div>
      </aside>

      <main className="main">
        {section === 'credentials' && canReadCredentials && <CredentialsPanel />}
        {section === 'envs' && canReadEnvs && <EnvsPanel />}
      </main>

      {controlPanelOpen && isAdmin && (
        <ControlPanel pendingRequests={pendingRequests} onPendingChange={setPendingRequests} onClose={closeControlPanel} />
      )}
    </div>
  )
}
