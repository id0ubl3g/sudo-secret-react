import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ACCESS_LABELS, ROLE_LABELS } from '../lib/format'
import { CheckIcon, MoreIcon } from './icons'
import type { Access, Role, User } from '../types'

const ROLES: Role[] = ['viewer', 'editor', 'admin']
const ACCESSES: Access[] = ['all', 'credentials', 'envs']
const MENU_WIDTH = 248
const GAP = 6

type UserMenuProps = {
  target: User
  onRole: (role: Role) => void
  onAccess: (access: Access) => void
  onRevokeSessions: () => void
  onDisable: () => void
  onEnable: () => void
}

export default function UserMenu({ target, onRole, onAccess, onRevokeSessions, onDisable, onEnable }: UserMenuProps) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<{ left: number; top?: number; bottom?: number } | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!open || !trigger.current) {
      return
    }

    const rect = trigger.current.getBoundingClientRect()
    const left = Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8))
    const height = menu.current?.offsetHeight ?? 0
    const below = window.innerHeight - rect.bottom - GAP

    setPosition(height && below < height && rect.top > below ? { left, bottom: window.innerHeight - rect.top + GAP } : { left, top: rect.bottom + GAP })
  }, [open])

  useEffect(() => {
    if (!open) {
      return
    }

    function close(event: Event) {
      if (event instanceof KeyboardEvent) {
        if (event.key === 'Escape') {
          event.stopImmediatePropagation()
          setOpen(false)
          trigger.current?.focus()
        }

        return
      }

      if (event.type === 'scroll' || (!menu.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node))) {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close, true)
    window.addEventListener('resize', close)
    document.addEventListener('scroll', close, true)

    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close, true)
      window.removeEventListener('resize', close)
      document.removeEventListener('scroll', close, true)
    }
  }, [open])

  function choose(action: () => void) {
    setOpen(false)
    action()
  }

  const isAdmin = target.role === 'admin'

  return (
    <>
      <button
        ref={trigger}
        className={open ? 'icon-btn user-menu-trigger is-open' : 'icon-btn user-menu-trigger'}
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Opções de ${target.name}`}
        title="Opções"
      >
        <MoreIcon size={18} />
      </button>
      {open && (
        <div
          ref={menu}
          className="user-menu"
          role="menu"
          aria-label={`Opções de ${target.name}`}
          style={{ width: MENU_WIDTH, left: position?.left ?? -9999, top: position?.top, bottom: position?.bottom, visibility: position ? 'visible' : 'hidden' }}
        >
          <span className="user-menu-label">Perfil</span>
          {ROLES.map((role) => (
            <button key={role} role="menuitemradio" aria-checked={target.role === role} className="user-menu-item" onClick={() => choose(() => target.role !== role && onRole(role))}>
              <span className="user-menu-check">{target.role === role && <CheckIcon size={14} />}</span>
              {ROLE_LABELS[role]}
            </button>
          ))}

          <span className="user-menu-label">Acesso</span>
          {isAdmin ? (
            <span className="user-menu-note">Admins acessam credenciais e envs</span>
          ) : (
            ACCESSES.map((access) => (
              <button key={access} role="menuitemradio" aria-checked={target.access === access} className="user-menu-item" onClick={() => choose(() => target.access !== access && onAccess(access))}>
                <span className="user-menu-check">{target.access === access && <CheckIcon size={14} />}</span>
                {ACCESS_LABELS[access]}
              </button>
            ))
          )}

          <span className="user-menu-divider" />
          {target.status === 'active' ? (
            <>
              <button role="menuitem" className="user-menu-item" onClick={() => choose(onRevokeSessions)}>
                <span className="user-menu-check" />
                Encerrar sessões
              </button>
              <button role="menuitem" className="user-menu-item is-danger" onClick={() => choose(onDisable)}>
                <span className="user-menu-check" />
                Desativar
              </button>
            </>
          ) : (
            <button role="menuitem" className="user-menu-item is-primary" onClick={() => choose(onEnable)}>
              <span className="user-menu-check" />
              Reativar
            </button>
          )}
        </div>
      )}
    </>
  )
}
