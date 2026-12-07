import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useFeedback } from '../lib/feedback'
import { ACCESS_LABELS, formatDate, formatRelative, ROLE_LABELS } from '../lib/format'
import Avatar from './Avatar'
import UserMenu from './UserMenu'
import { UsersIcon } from './icons'
import type { Access, Role, User } from '../types'

const ROLES: Role[] = ['viewer', 'editor', 'admin']
const ACCESSES: Access[] = ['all', 'credentials', 'envs']
const REFRESH_INTERVAL_MS = 30000

export default function UsersPanel({ onPendingChange }: { onPendingChange?: (count: number) => void }) {
  const { user: me, can } = useAuth()
  const { notify, confirm } = useFeedback()
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [approvalRoles, setApprovalRoles] = useState<Record<string, Role>>({})
  const [approvalAccess, setApprovalAccess] = useState<Record<string, Access>>({})

  const load = useCallback(async () => {
    try {
      const response = await api<{ data: User[] }>('/api/accounts/users')
      setUsers(response.data)
      onPendingChange?.(response.data.filter((user) => user.status === 'pending').length)
    } catch (caught) {
      notify((caught as Error).message, 'error')
    } finally {
      setLoading(false)
    }
  }, [notify, onPendingChange])

  useEffect(() => {
    load()

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        load()
      }
    }, REFRESH_INTERVAL_MS)

    return () => clearInterval(timer)
  }, [load])

  if (!me) {
    return null
  }

  const pendingUsers = users.filter((user) => user.status === 'pending')
  const members = users.filter((user) => user.status !== 'pending')
  const onlineCount = members.filter((user) => user.online).length
  const canManage = (target: User) => can('users:manage') && target.id !== me.id

  async function run(action: () => Promise<unknown>, message: string) {
    try {
      await action()
      notify(message)
      await load()
    } catch (caught) {
      notify((caught as Error).message, 'error')
    }
  }

  async function approve(target: User) {
    const role = approvalRoles[target.id] ?? 'viewer'
    const access = role === 'admin' ? 'all' : approvalAccess[target.id] ?? 'all'
    await run(
      () => api(`/api/accounts/users/${target.id}/approve`, { method: 'POST', body: JSON.stringify({ role, access }) }),
      `${target.name} aprovado como ${ROLE_LABELS[role]}${access === 'all' ? '' : ` (${ACCESS_LABELS[access].toLowerCase()})`}.`
    )
  }

  async function reject(target: User) {
    const confirmed = await confirm({
      title: 'Recusar acesso',
      message: `${target.name} não poderá entrar no Sudo Secret. A solicitação fica registrada no histórico e o acesso pode ser reativado depois.`,
      confirmLabel: 'Recusar',
      danger: true
    })

    if (confirmed) {
      await run(() => api(`/api/accounts/users/${target.id}/reject`, { method: 'POST' }), `Acesso de ${target.name} recusado.`)
    }
  }

  async function changeRole(target: User, role: Role) {
    await run(
      () => api(`/api/accounts/users/${target.id}`, { method: 'PATCH', body: JSON.stringify({ role }) }),
      `Perfil de ${target.name} atualizado. As sessões dele foram encerradas.`
    )
  }

  async function changeAccess(target: User, access: Access) {
    await run(
      () => api(`/api/accounts/users/${target.id}`, { method: 'PATCH', body: JSON.stringify({ access }) }),
      `Acesso de ${target.name} alterado para ${ACCESS_LABELS[access].toLowerCase()}. As sessões dele foram encerradas.`
    )
  }

  async function revokeSessions(target: User) {
    const confirmed = await confirm({
      title: 'Encerrar sessões',
      message: `${target.name} será desconectado de todos os dispositivos e precisará entrar novamente.`,
      confirmLabel: 'Encerrar sessões'
    })

    if (confirmed) {
      await run(() => api(`/api/accounts/users/${target.id}/sessions`, { method: 'DELETE' }), 'Sessões encerradas.')
    }
  }

  async function disable(target: User) {
    const confirmed = await confirm({
      title: 'Desativar usuário',
      message: `${target.name} perderá o acesso imediatamente e todas as sessões serão encerradas. O histórico é mantido e o usuário pode ser reativado depois.`,
      confirmLabel: 'Desativar',
      danger: true
    })

    if (confirmed) {
      await run(() => api(`/api/accounts/users/${target.id}/disable`, { method: 'POST' }), `${target.name} foi desativado.`)
    }
  }

  async function enable(target: User) {
    await run(() => api(`/api/accounts/users/${target.id}/enable`, { method: 'POST' }), `${target.name} foi reativado.`)
  }

  return (
    <section className="users-panel">
      <header className="users-panel-header">
        <h3>Usuários</h3>
        <p className="text-secondary text-sm">
          {loading ? 'Carregando…' : `${onlineCount} online · ${members.filter((user) => user.status === 'active').length} ativos de ${members.length}`}
        </p>
      </header>

      {pendingUsers.length > 0 && can('users:manage') && (
        <div className="requests">
          <div className="requests-header">
            <h2>Solicitações de acesso</h2>
            <span className="count-badge">{pendingUsers.length}</span>
          </div>
          <div className="surface requests-list">
            {pendingUsers.map((target) => (
              <div key={target.id} className="request-row">
                <div className="user-cell">
                  <Avatar name={target.name} pictureUrl={target.picture_url} size={36} />
                  <div className="user-cell-text">
                    <span className="cell-strong truncate">{target.name}</span>
                    <span className="text-secondary text-xs truncate">{target.email}</span>
                  </div>
                </div>
                <div className="request-meta">
                  <span className="text-sm">Solicitou acesso em {formatDate(target.created_at)}</span>
                  <span className="text-tertiary text-xs">
                    {target.access_attempts > 1
                      ? `Tentou entrar mais ${target.access_attempts - 1} ${target.access_attempts === 2 ? 'vez' : 'vezes'} · última ${formatRelative(target.last_login_at)}`
                      : 'Ainda não tentou entrar de novo'}
                  </span>
                </div>
                <div className="request-actions">
                  <select
                    className="select-compact"
                    value={approvalRoles[target.id] ?? 'viewer'}
                    onChange={(event) => setApprovalRoles({ ...approvalRoles, [target.id]: event.target.value as Role })}
                    aria-label={`Perfil para ${target.name}`}
                  >
                    {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                  </select>
                  <select
                    className="select-compact"
                    value={(approvalRoles[target.id] ?? 'viewer') === 'admin' ? 'all' : approvalAccess[target.id] ?? 'all'}
                    disabled={(approvalRoles[target.id] ?? 'viewer') === 'admin'}
                    onChange={(event) => setApprovalAccess({ ...approvalAccess, [target.id]: event.target.value as Access })}
                    aria-label={`Acesso para ${target.name}`}
                  >
                    {ACCESSES.map((access) => <option key={access} value={access}>{ACCESS_LABELS[access]}</option>)}
                  </select>
                  <button className="btn btn-ghost btn-sm btn-ghost-danger" onClick={() => reject(target)}>Recusar</button>
                  <button className="btn btn-primary btn-sm" onClick={() => approve(target)}>Aprovar</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="surface surface-users">
        <div className="table-scroll">
          <table className="table table-users">
            <thead>
              <tr>
                <th>Usuário</th>
                <th className="col-updated">Atividade</th>
                <th className="col-actions"><span className="sr-only">Ações</span></th>
              </tr>
            </thead>
            <tbody>
              {loading && [0, 1, 2].map((row) => (
                <tr key={row} className="skeleton-row">
                  <td colSpan={3}><span className="skeleton" /></td>
                </tr>
              ))}
              {!loading && members.map((target) => (
                <tr key={target.id} className={target.status === 'disabled' ? 'is-muted' : undefined} title={target.status === 'disabled' ? 'Usuário desativado' : undefined}>
                  <td>
                    <div className="user-cell">
                      <Avatar name={target.name} pictureUrl={target.picture_url} size={32} online={Boolean(target.online)} />
                      <div className="user-cell-text">
                        <span className="user-name-line">
                          <span className="cell-strong truncate">
                            {target.name}
                            {target.id === me.id && <span className="text-tertiary"> (você)</span>}
                          </span>
                          {target.status === 'disabled' && <span className="disabled-tag">Desativado</span>}
                          <span className={`badge badge-role-${target.role}`}>{ROLE_LABELS[target.role]}</span>
                          {target.access !== 'all' && <span className="access-tag">{ACCESS_LABELS[target.access]}</span>}
                        </span>
                        <span className="text-secondary text-xs truncate">{target.email}</span>
                      </div>
                    </div>
                  </td>
                  <td className="col-updated">
                    {target.online ? (
                      <span className="presence presence-online">Online agora</span>
                    ) : (
                      <span className="presence text-secondary" title={target.last_seen_at ? formatDate(target.last_seen_at) : undefined}>
                        {target.last_seen_at ? `Visto ${formatRelative(target.last_seen_at)}` : target.last_login_at ? `Último acesso ${formatRelative(target.last_login_at)}` : 'Nunca acessou'}
                      </span>
                    )}
                  </td>
                  <td className="col-actions">
                    <div className="row-actions">
                      {canManage(target) && (
                        <UserMenu
                          target={target}
                          onRole={(role) => changeRole(target, role)}
                          onAccess={(access) => changeAccess(target, access)}
                          onRevokeSessions={() => revokeSessions(target)}
                          onDisable={() => disable(target)}
                          onEnable={() => enable(target)}
                        />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!loading && members.length === 0 && (
          <div className="empty-state">
            <span className="empty-icon"><UsersIcon size={22} /></span>
            <strong>Nenhum usuário</strong>
          </div>
        )}
      </div>
    </section>
  )
}
