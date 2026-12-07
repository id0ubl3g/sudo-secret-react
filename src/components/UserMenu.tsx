import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ACCESS_LABELS, ROLE_LABELS } from '../lib/format'
import { CloseIcon, MoreIcon } from './icons'
import type { Access, Role, User } from '../types'

const ROLES: Role[] = ['viewer', 'editor', 'admin']
const ACCESSES: Access[] = ['all', 'credentials', 'envs']
const MENU_WIDTH = 264
const ACCESS_SHORT_LABELS: Record<Access, string> = { all: 'Ambos', credentials: 'Credenciais', envs: 'Envs' }
const GAP = 6

let closeActiveMenu: (() => void) | null = null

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

    const closeThis = () => setOpen(false)

    if (closeActiveMenu && closeActiveMenu !== closeThis) {
      closeActiveMenu()
    }

    closeActiveMenu = closeThis

    function close(event: Event) {
      if (event instanceof KeyboardEvent) {
        if (event.key === 'Escape') {
          event.stopImmediatePropagation()
          setOpen(false)
          trigger.current?.focus()
        }

        return
      }

      if (menu.current?.contains(event.target as Node) || trigger.current?.contains(event.target as Node)) {
        return
      }

      setOpen(false)
    }

    document.addEventListener('mousedown', close, true)
    document.addEventListener('keydown', close, true)
    window.addEventListener('resize', close)
    document.addEventListener('scroll', close, true)

    return () => {
      document.removeEventListener('mousedown', close, true)
      document.removeEventListener('keydown', close, true)
      window.removeEventListener('resize', close)
      document.removeEventListener('scroll', close, true)

      if (closeActiveMenu === closeThis) {
        closeActiveMenu = null
      }
    }
  }, [open])

  function choose(action: () => void) {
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
          <div className="user-menu-header">
            <span className="truncate">{target.name}</span>
            <button className="icon-btn icon-btn-sm" onClick={() => setOpen(false)} aria-label="Fechar" title="Fechar"><CloseIcon size={16} /></button>
          </div>
          <span className="user-menu-label">Perfil</span>
          <div className="segmented user-menu-segmented" role="radiogroup" aria-label="Perfil">
            {ROLES.map((role) => (
              <button key={role} role="radio" aria-checked={target.role === role} className={target.role === role ? 'segmented-item is-active' : 'segmented-item'} onClick={() => choose(() => target.role !== role && onRole(role))}>
                {ROLE_LABELS[role]}
              </button>
            ))}
          </div>

          <span className="user-menu-label">Acesso</span>
          {isAdmin ? (
            <span className="user-menu-note">Admins acessam credenciais e envs</span>
          ) : (
            <div className="segmented user-menu-segmented" role="radiogroup" aria-label="Acesso">
              {ACCESSES.map((access) => (
                <button key={access} role="radio" aria-checked={target.access === access} className={target.access === access ? 'segmented-item is-active' : 'segmented-item'} onClick={() => choose(() => target.access !== access && onAccess(access))} title={ACCESS_LABELS[access]}>
                  {ACCESS_SHORT_LABELS[access]}
                </button>
              ))}
            </div>
          )}

          <span className="user-menu-divider" />
          {target.status === 'active' ? (
            <>
              <button role="menuitem" className="user-menu-item" onClick={() => choose(onRevokeSessions)}>
                Encerrar sessões
              </button>
              <button role="menuitem" className="user-menu-item is-danger" onClick={() => choose(onDisable)}>
                Desativar
              </button>
            </>
          ) : (
            <button role="menuitem" className="user-menu-item is-primary" onClick={() => choose(onEnable)}>
              Reativar
            </button>
          )}
        </div>
      )}
    </>
  )
}
