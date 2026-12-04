import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../lib/auth'
import { ROLE_LABELS } from '../lib/format'
import Avatar from './Avatar'
import { LogOutIcon, ShieldIcon } from './icons'

type ProfileMenuProps = {
  compact?: boolean
  pendingRequests?: number
  onOpenControlPanel?: () => void
}

export default function ProfileMenu({ compact = false, pendingRequests = 0, onOpenControlPanel }: ProfileMenuProps) {
  const { user, signOut } = useAuth()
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
