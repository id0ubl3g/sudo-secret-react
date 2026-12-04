import { useState, type ReactNode } from 'react'
import { useAuth } from '../lib/auth'
import ActivityPanel from './ActivityPanel'
import Modal from './Modal'
import UsersPanel from './UsersPanel'
import { ChartIcon, UsersIcon } from './icons'

type Section = 'users' | 'activity'

type ControlPanelProps = {
  pendingRequests: number
  onPendingChange: (count: number) => void
  onClose: () => void
}

export default function ControlPanel({ pendingRequests, onPendingChange, onClose }: ControlPanelProps) {
  const { can } = useAuth()
  const [section, setSection] = useState<Section>('users')

  const sections: { id: Section; label: string; icon: ReactNode; badge?: number; visible: boolean }[] = [
    { id: 'users', label: 'Usuários', icon: <UsersIcon size={18} />, badge: pendingRequests, visible: can('users:read') },
    { id: 'activity', label: 'Atividade', icon: <ChartIcon size={18} />, visible: can('audit:read') }
  ]

  const visible = sections.filter((item) => item.visible)
  const current = visible.some((item) => item.id === section) ? section : visible[0]?.id

  return (
    <Modal title="Painel de controle" size="xl" onClose={onClose}>
      <div className="control-panel">
        <nav className="control-nav" aria-label="Seções do painel">
          {visible.map((item) => (
            <button
              key={item.id}
              className={current === item.id ? 'control-nav-item is-active' : 'control-nav-item'}
              onClick={() => setSection(item.id)}
              aria-current={current === item.id ? 'page' : undefined}
            >
              {item.icon}
              <span className="control-nav-label">{item.label}</span>
              {item.badge ? <span className="menu-item-badge">{item.badge}</span> : null}
            </button>
          ))}
        </nav>
        <div className="control-content">
          {current === 'users' && <UsersPanel onPendingChange={onPendingChange} />}
          {current === 'activity' && <ActivityPanel />}
        </div>
      </div>
    </Modal>
  )
}
