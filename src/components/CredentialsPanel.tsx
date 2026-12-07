import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useFeedback } from '../lib/feedback'
import { ACTION_LABELS, FIELD_LABELS, formatDate } from '../lib/format'
import Footer from './Footer'
import Combobox from './Combobox'
import CredentialFilters, { EMPTY_FILTERS, filterKey, type FilterState, type GroupBy } from './CredentialFilters'
import Modal from './Modal'
import SecretSpotlight, { REVEAL_TIMEOUT_MS, SPOTLIGHT_LIFETIME_MS } from './SecretSpotlight'
import { ChevronIcon, CopyIcon, EditIcon, EyeOffIcon, HistoryIcon, KeyIcon, PlusIcon, SearchIcon, TrashIcon } from './icons'
import type { ActivityEntry, Credential, CredentialInput, CredentialOptions } from '../types'

const EMPTY_OPTIONS: CredentialOptions = { company: [], service: [] }
const EMPTY_FORM: CredentialInput = { company: '', service: '', email: '', secret: '' }
const CLIPBOARD_CLEAR_MS = 30000
type CredentialGroup = {
  key: string
  label: string
  items: Credential[]
}

function groupCredentials(credentials: Credential[], groupBy: GroupBy): CredentialGroup[] {
  if (groupBy === 'none') {
    return [{ key: 'all', label: '', items: credentials }]
  }

  const groups = new Map<string, CredentialGroup>()

  for (const credential of credentials) {
    const key = filterKey(credential[groupBy])
    const group = groups.get(key) ?? { key, label: credential[groupBy], items: [] }
    group.items.push(credential)
    groups.set(key, group)
  }

  return [...groups.values()].sort((first, second) => first.label.localeCompare(second.label, 'pt-BR', { sensitivity: 'base' }))
}

function singleSelection(credentials: Credential[], field: 'service' | 'company', keys: string[]): string {
  return keys.length === 1 ? credentials.find((credential) => filterKey(credential[field]) === keys[0])?.[field] ?? '' : ''
}

function label(credential: Credential): string {
  return `${credential.company} · ${credential.service}`
}

export default function CredentialsPanel() {
  const { can } = useAuth()
  const { notify, confirm } = useFeedback()
  const [credentials, setCredentials] = useState<Credential[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Credential | 'new' | null>(null)
  const [form, setForm] = useState<CredentialInput>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [spotlight, setSpotlight] = useState<{ credential: Credential; secret: string; expiresAt: number } | null>(null)
  const spotlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [activity, setActivity] = useState<{ credential: Credential; entries: ActivityEntry[] } | null>(null)
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS)
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const [options, setOptions] = useState<CredentialOptions>(EMPTY_OPTIONS)

  const filtered = useMemo(() => credentials.filter((credential) =>
    (filters.services.length === 0 || filters.services.includes(filterKey(credential.service))) &&
    (filters.companies.length === 0 || filters.companies.includes(filterKey(credential.company)))
  ), [credentials, filters.services, filters.companies])
  const groups = useMemo(() => groupCredentials(filtered, filters.groupBy), [filtered, filters.groupBy])
  const isGrouped = filters.groupBy !== 'none'
  const isFiltered = filters.services.length > 0 || filters.companies.length > 0
  const showCompany = filters.groupBy !== 'company'
  const showService = filters.groupBy !== 'service'

  const load = useCallback(async () => {
    try {
      const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''
      const response = await api<{ data: Credential[] }>(`/api/credentials${query}`)
      setCredentials(response.data)
    } catch (caught) {
      notify((caught as Error).message, 'error')
    } finally {
      setLoading(false)
    }
  }, [search, notify])

  useEffect(() => {
    const timer = setTimeout(load, 250)
    return () => clearTimeout(timer)
  }, [load])

  useEffect(() => () => {
    if (spotlightTimer.current) {
      clearTimeout(spotlightTimer.current)
    }
  }, [])

  function openForm(credential: Credential | 'new') {
    setFormError(null)
    setEditing(credential)
    setForm(credential === 'new' ? { ...EMPTY_FORM, company: singleSelection(credentials, 'company', filters.companies), service: singleSelection(credentials, 'service', filters.services) } : {
      company: credential.company,
      service: credential.service,
      email: credential.email,
      secret: ''
    })
    api<{ data: CredentialOptions }>('/api/credentials/options').then((response) => setOptions(response.data)).catch(() => undefined)
  }

  function toggleGroup(key: string) {
    setCollapsed((current) => {
      const next = new Set(current)

      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }

      return next
    })
  }

  function closeForm() {
    setEditing(null)
    setForm(EMPTY_FORM)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError(null)

    try {
      if (editing === 'new') {
        await api('/api/credentials', { method: 'POST', body: JSON.stringify(form) })
        notify('Credencial criada.')
      } else if (editing) {
        const { secret, ...rest } = form
        const payload = secret ? { ...rest, secret } : rest
        await api(`/api/credentials/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
        notify('Credencial atualizada.')
      }

      closeForm()
      await load()
    } catch (caught) {
      setFormError((caught as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const closeSpotlight = useCallback(() => {
    if (spotlightTimer.current) {
      clearTimeout(spotlightTimer.current)
      spotlightTimer.current = null
    }

    setSpotlight(null)
  }, [])

  async function reveal(credential: Credential) {
    try {
      const response = await api<{ data: { secret: string } }>(`/api/credentials/${credential.id}/reveal`, { method: 'POST' })
      closeSpotlight()
      setSpotlight({ credential, secret: response.data.secret, expiresAt: Date.now() + REVEAL_TIMEOUT_MS })
      spotlightTimer.current = setTimeout(closeSpotlight, SPOTLIGHT_LIFETIME_MS)
    } catch (caught) {
      notify((caught as Error).message, 'error')
    }
  }

  async function copy(credential: Credential) {
    try {
      const response = await api<{ data: { secret: string } }>(`/api/credentials/${credential.id}/copy`, { method: 'POST' })
      await navigator.clipboard.writeText(response.data.secret)
      notify('Senha copiada. A área de transferência será limpa em 30s.')
      setTimeout(() => navigator.clipboard.writeText('').catch(() => undefined), CLIPBOARD_CLEAR_MS)
    } catch (caught) {
      notify((caught as Error).message, 'error')
    }
  }

  async function remove(credential: Credential) {
    const confirmed = await confirm({
      title: 'Excluir credencial',
      message: `A credencial "${label(credential)}" será removida para todos da organização. O histórico de auditoria é mantido.`,
      confirmLabel: 'Excluir',
      danger: true
    })

    if (!confirmed) {
      return
    }

    try {
      await api(`/api/credentials/${credential.id}`, { method: 'DELETE' })
      notify('Credencial excluída.')
      await load()
    } catch (caught) {
      notify((caught as Error).message, 'error')
    }
  }

  async function showActivity(credential: Credential) {
    try {
      const response = await api<{ data: ActivityEntry[] }>(`/api/credentials/${credential.id}/activity`)
      setActivity({ credential, entries: response.data })
    } catch (caught) {
      notify((caught as Error).message, 'error')
    }
  }

  const hasActions = can('credentials:reveal') || can('credentials:write') || can('credentials:history') || can('credentials:delete')
  const columnCount = (showCompany ? 1 : 0) + (showService ? 1 : 0) + 3 + (hasActions ? 1 : 0)

  return (
    <section className="page page-credentials">
      <header className="page-header">
        <div>
          <h1>Credenciais</h1>
          <p className="text-secondary text-sm">
            {loading ? 'Carregando…' : isFiltered ? `${filtered.length} de ${credentials.length} credenciais` : `${credentials.length} ${credentials.length === 1 ? 'credencial' : 'credenciais'}`}
          </p>
        </div>
        <div className="page-actions">
          <CredentialFilters credentials={credentials} value={filters} onChange={setFilters} />
          <label className="search-field">
            <SearchIcon size={16} />
            <input type="search" placeholder="Buscar empresa, serviço ou e-mail" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Buscar credenciais" />
          </label>
          {can('credentials:write') && (
            <button className="btn btn-primary" onClick={() => openForm('new')}>
              <PlusIcon size={16} />
              <span className="btn-label">Nova credencial</span>
            </button>
          )}
        </div>
      </header>

      <div className="surface surface-credentials">
        <div className="table-scroll">
          <table className="table table-fixed table-credentials">
            <thead>
              <tr>
                {showCompany && <th className="col-company">Empresa</th>}
                {showService && <th className="col-service">Serviço</th>}
                <th className="col-email">E-mail</th>
                <th className="col-secret">Senha</th>
                <th className="col-updated">Senha alterada</th>
                {hasActions && <th className="col-actions col-actions-credentials"><span className="sr-only">Ações</span></th>}
              </tr>
            </thead>
            <tbody>
              {loading && [0, 1, 2].map((row) => (
                <tr key={row} className="skeleton-row">
                  <td colSpan={columnCount}><span className="skeleton" /></td>
                </tr>
              ))}
              {!loading && groups.map((group) => {
                const isCollapsed = isGrouped && collapsed.has(`${filters.groupBy}:${group.key}`)

                return (
                  <Fragment key={group.key}>
                    {isGrouped && (
                      <tr className="group-row">
                        <th colSpan={columnCount} scope="colgroup">
                          <button className={isCollapsed ? 'group-toggle is-collapsed' : 'group-toggle'} onClick={() => toggleGroup(`${filters.groupBy}:${group.key}`)} aria-expanded={!isCollapsed}>
                            <ChevronIcon size={16} />
                            <span className="group-label">{group.label}</span>
                            <span className="count-badge">{group.items.length}</span>
                          </button>
                        </th>
                      </tr>
                    )}
                    {!isCollapsed && group.items.map((credential) => (
                      <tr key={credential.id}>
                        {showCompany && <td className="cell-company cell-strong truncate" title={credential.company}>{credential.company}</td>}
                        {showService && <td className={showCompany ? 'cell-service truncate' : 'cell-service cell-strong truncate'} title={credential.service}>{credential.service}</td>}
                        <td className="col-email text-secondary truncate" title={credential.email}>{credential.email}</td>
                        <td className="cell-secret">
                          {can('credentials:reveal') ? (
                            <button className="secret" onClick={() => reveal(credential)} title="Mostrar senha por 20 segundos" aria-label="Mostrar senha">
                              <code>••••••••••</code>
                              <EyeOffIcon size={16} />
                            </button>
                          ) : (
                            <code className="text-tertiary">••••••••••</code>
                          )}
                        </td>
                        <td className="col-updated">
                          <span className="text-sm block truncate">{formatDate(credential.secret_updated_at)}</span>
                          <span className="text-tertiary text-xs block truncate">{credential.secret_updated_by_name ?? '—'}</span>
                        </td>
                        {hasActions && (
                          <td className="col-actions">
                            <div className="row-actions">
                              {can('credentials:reveal') && (
                                <button className="icon-btn" onClick={() => copy(credential)} title="Copiar senha" aria-label="Copiar senha"><CopyIcon size={16} /></button>
                              )}
                              {can('credentials:write') && (
                                <button className="icon-btn" onClick={() => openForm(credential)} title="Editar" aria-label="Editar"><EditIcon size={16} /></button>
                              )}
                              {can('credentials:history') && (
                                <button className="icon-btn" onClick={() => showActivity(credential)} title="Atividade" aria-label="Atividade"><HistoryIcon size={16} /></button>
                              )}
                              {can('credentials:delete') && (
                                <button className="icon-btn icon-btn-danger" onClick={() => remove(credential)} title="Excluir" aria-label="Excluir"><TrashIcon size={16} /></button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>

        {!loading && credentials.length > 0 && filtered.length === 0 && (
          <div className="empty-state">
            <span className="empty-icon"><KeyIcon size={22} /></span>
            <strong>Nenhuma credencial com esses filtros</strong>
            <button className="btn btn-secondary" onClick={() => setFilters(EMPTY_FILTERS)}>Limpar filtros</button>
          </div>
        )}

        {!loading && credentials.length === 0 && (
          <div className="empty-state">
            <span className="empty-icon"><KeyIcon size={22} /></span>
            <strong>{search.trim() ? 'Nenhuma credencial encontrada' : 'Nenhuma credencial cadastrada'}</strong>
            <p className="text-secondary text-sm">{search.trim() ? 'Tente outro termo de busca.' : 'As credenciais da organização aparecerão aqui.'}</p>
            {!search.trim() && can('credentials:write') && (
              <button className="btn btn-secondary" onClick={() => openForm('new')}><PlusIcon size={16} />Nova credencial</button>
            )}
          </div>
        )}
      </div>

      <div className="page-footer"><Footer /></div>

      {editing && (
        <Modal
          title={editing === 'new' ? 'Nova credencial' : 'Editar credencial'}
          onClose={closeForm}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={closeForm}>Cancelar</button>
              <button type="submit" form="credential-form" className="btn btn-primary" disabled={saving}>
                {saving && <span className="spinner spinner-sm spinner-inverse" />}
                {saving ? 'Salvando…' : 'Salvar'}
              </button>
            </>
          }
        >
          <form id="credential-form" className="form" onSubmit={submit}>
            <div className="form-grid">
              <label className="field">
                <span>Empresa</span>
                <Combobox required maxLength={120} options={options.company} value={form.company} onChange={(company) => setForm((current) => ({ ...current, company }))} autoFocus />
              </label>
              <label className="field">
                <span>Serviço</span>
                <Combobox required maxLength={120} placeholder="Ex.: Google, Microsoft, Atera" options={options.service} value={form.service} onChange={(service) => setForm((current) => ({ ...current, service }))} />
              </label>
            </div>
            <label className="field">
              <span>E-mail</span>
              <input required type="email" maxLength={254} autoComplete="off" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
            </label>
            <label className="field">
              <span>{editing === 'new' ? 'Senha' : 'Nova senha'}</span>
              <input type="password" autoComplete="new-password" required={editing === 'new'} maxLength={4096} value={form.secret} onChange={(event) => setForm({ ...form, secret: event.target.value })} />
              {editing !== 'new' && <small className="text-tertiary">Deixe em branco para manter a senha atual.</small>}
            </label>
            {formError && <p className="inline-alert" role="alert">{formError}</p>}
          </form>
        </Modal>
      )}

      {spotlight && (
        <SecretSpotlight
          title={label(spotlight.credential)}
          subtitle={spotlight.credential.email}
          secret={spotlight.secret}
          expiresAt={spotlight.expiresAt}
          onCopy={() => copy(spotlight.credential)}
          onClose={closeSpotlight}
        />
      )}

      {activity && (
        <Modal title={`Atividade · ${label(activity.credential)}`} size="md" onClose={() => setActivity(null)}>
          <p className="text-secondary text-sm activity-summary">
            Senha atual definida por <strong>{activity.credential.secret_updated_by_name ?? '—'}</strong> em {formatDate(activity.credential.secret_updated_at)}
          </p>
          <ChangeTimeline credentialId={activity.credential.id} credentialLabel={label(activity.credential)} entries={activity.entries} />
        </Modal>
      )}
    </section>
  )
}

function fieldTitle(field: string): string {
  const label = FIELD_LABELS[field] ?? field
  return label.charAt(0).toUpperCase() + label.slice(1)
}

function ChangeTimeline({ credentialId, credentialLabel, entries }: { credentialId: string; credentialLabel: string; entries: ActivityEntry[] }) {
  if (entries.length === 0) {
    return <p className="text-tertiary text-sm">Nenhuma alteração registrada.</p>
  }

  return (
    <ol className="timeline">
      {entries.map((entry, index) => (
        <li key={`${entry.created_at}-${index}`} className="timeline-item">
          <span className={entry.changed_fields.includes('secret') ? 'timeline-dot is-secret' : 'timeline-dot'} />
          <div className="timeline-content">
            <div className="timeline-title">
              <span className="activity-user">{entry.user_name ?? '—'}</span>
              <span className="text-tertiary text-xs">{formatDate(entry.created_at)}</span>
            </div>
            <span className="text-secondary text-sm">
              {ACTION_LABELS[entry.action] ?? entry.action}
              {entry.changed_fields.length > 0 && ': '}
              {entry.changed_fields.map((field, fieldIndex) => {
                const change = entry.field_changes?.[field]
                const value = entry.initial_values?.[field] ?? (change ? `${change.from ?? '—'} → ${change.to ?? '—'}` : null)
                const label = FIELD_LABELS[field] ?? field

                return (
                  <span key={field}>
                    {fieldIndex > 0 && ', '}
                    {value ? <span className="field-hint" tabIndex={0} data-tooltip={value}>{label}</span> : label}
                  </span>
                )
              })}
            </span>
            {entry.field_changes && (
              <ul className="field-changes">
                {Object.entries(entry.field_changes).map(([field, change]) => (
                  <li key={field}>
                    <span className="field-name">{fieldTitle(field)}</span>
                    <span className="field-old">{change.from ?? '—'}</span>
                    <span className="field-arrow" aria-label="alterado para">→</span>
                    <span className="field-new">{change.to ?? '—'}</span>
                  </li>
                ))}
              </ul>
            )}
            {entry.previous_version_id && (
              <SecretSnapshot
                spotlightTitle={credentialLabel}
                path={`/api/credentials/${credentialId}/versions/${entry.previous_version_id}`}
                title={`Senha anterior${entry.previous_set_by_name ? `, definida por ${entry.previous_set_by_name}` : ''}${entry.previous_set_at ? ` em ${formatDate(entry.previous_set_at)}` : ''}`}
                copiedMessage="Senha anterior copiada. A área de transferência será limpa em 30s."
              />
            )}
            {entry.action === 'credential.create' && (
              <SecretSnapshot
                spotlightTitle={credentialLabel}
                path={entry.initial_version_id ? `/api/credentials/${credentialId}/versions/${entry.initial_version_id}` : `/api/credentials/${credentialId}`}
                title={entry.initial_version_id ? 'Senha inicial' : 'Senha inicial (ainda é a senha atual)'}
                copiedMessage="Senha inicial copiada. A área de transferência será limpa em 30s."
              />
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}

function SecretSnapshot({ path, title, spotlightTitle, copiedMessage }: { path: string; title: string; spotlightTitle: string; copiedMessage: string }) {
  const { notify } = useFeedback()
  const [revealed, setRevealed] = useState<{ secret: string; expiresAt: number } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timer.current) {
      clearTimeout(timer.current)
    }
  }, [])

  async function fetchSecret(operation: 'reveal' | 'copy'): Promise<string> {
    const response = await api<{ data: { secret: string } }>(`${path}/${operation}`, { method: 'POST' })
    return response.data.secret
  }

  const close = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = null
    }

    setRevealed(null)
  }, [])

  async function reveal() {
    try {
      const secret = await fetchSecret('reveal')
      close()
      setRevealed({ secret, expiresAt: Date.now() + REVEAL_TIMEOUT_MS })
      timer.current = setTimeout(close, SPOTLIGHT_LIFETIME_MS)
    } catch (caught) {
      notify((caught as Error).message, 'error')
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(await fetchSecret('copy'))
      notify(copiedMessage)
      setTimeout(() => navigator.clipboard.writeText('').catch(() => undefined), CLIPBOARD_CLEAR_MS)
    } catch (caught) {
      notify((caught as Error).message, 'error')
    }
  }

  return (
    <div className="previous-secret">
      <span className="text-tertiary text-xs">{title}</span>
      <div className="previous-secret-row">
        <button className="secret is-inline" onClick={reveal} title="Mostrar por 20 segundos" aria-label="Mostrar senha">
          <code>••••••••••</code>
          <EyeOffIcon size={16} />
        </button>
        <button className="icon-btn" onClick={copy} title="Copiar" aria-label="Copiar senha"><CopyIcon size={16} /></button>
      </div>
      {revealed && (
        <SecretSpotlight title={spotlightTitle} subtitle={title} secret={revealed.secret} expiresAt={revealed.expiresAt} onCopy={copy} onClose={close} />
      )}
    </div>
  )
}
