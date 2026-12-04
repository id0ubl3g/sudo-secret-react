import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../lib/auth'
import { ROLE_LABELS } from '../lib/format'
import { useTheme, type ThemePreference } from '../lib/theme'
import Avatar from './Avatar'
import { LogOutIcon, MonitorIcon, MoonIcon, ShieldIcon, SunIcon } from './icons'

const THEME_OPTIONS: { id: ThemePreference; label: string; Icon: typeof SunIcon }[] = [
  { id: 'system', label: 'Sistema', Icon: MonitorIcon },
  { id: 'light', label: 'Claro', Icon: SunIcon },
  { id: 'dark', label: 'Escuro', Icon: MoonIcon }
]

type ProfileMenuProps = {
  compact?: boolean
  pendingRequests?: number
  onOpenControlPanel?: () => void
}

export default function ProfileMenu({ compact = false, pendingRequests = 0, onOpenControlPanel }: ProfileMenuProps) {
  const { user, signOut } = useAuth()
  const { preference, setPreference } = useTheme()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) {
      return
    }

    function close(event: MouseEvent | KeyboardEvent) {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)

    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (!user) {
    return null
  }

  return (
    <div className="profile" ref={containerRef}>
      <button
        className="profile-trigger"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={compact ? user.name : undefined}
      >
        <span className="profile-avatar">
          <Avatar name={user.name} pictureUrl={user.picture_url} size={28} />
          {pendingRequests > 0 && <span className="profile-alert" aria-label={`${pendingRequests} solicitações de acesso pendentes`} />}
        </span>
        <span className="profile-name">{user.name}</span>
      </button>
      {open && (
        <div className="profile-menu" role="menu">
          <div className="profile-card">
            <Avatar name={user.name} pictureUrl={user.picture_url} size={40} />
            <div className="profile-details">
              <div className="profile-title">
                <strong>{user.name}</strong>
                <span className={`badge badge-role-${user.role}`}>{ROLE_LABELS[user.role]}</span>
              </div>
              <span className="text-secondary text-sm truncate">{user.email}</span>
            </div>
          </div>
          <div className="menu-divider" />
          <div className="theme-picker">
            <span className="theme-picker-label" id="theme-picker-label">Tema</span>
            <div className="segmented" role="radiogroup" aria-labelledby="theme-picker-label">
              {THEME_OPTIONS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={preference === id}
                  className={preference === id ? 'segmented-item is-active' : 'segmented-item'}
                  onClick={() => setPreference(id)}
                >
                  <Icon size={14} />
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="menu-divider" />
          {onOpenControlPanel && (
            <button className="menu-item" role="menuitem" onClick={() => { setOpen(false); onOpenControlPanel() }}>
              <ShieldIcon size={16} />
              <span className="menu-item-label">Painel de controle</span>
              {pendingRequests > 0 && <span className="menu-item-badge" title="Solicitações de acesso pendentes">{pendingRequests}</span>}
            </button>
          )}
          <button className="menu-item" role="menuitem" onClick={() => signOut()}>
            <LogOutIcon size={16} />
            Sair da conta
          </button>
        </div>
      )}
    </div>
  )
}
