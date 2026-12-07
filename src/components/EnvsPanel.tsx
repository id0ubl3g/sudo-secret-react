import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useFeedback } from '../lib/feedback'
import { ACTION_LABELS, FIELD_LABELS, formatDate } from '../lib/format'
import { ENV_FILE_NAME, parseEnvLines, projectSlug } from '../lib/env'
import Footer from './Footer'
import Combobox from './Combobox'
import Modal from './Modal'
import EnvTerminal from './EnvTerminal'
import { CopyIcon, DownloadIcon, EditIcon, HistoryIcon, PlusIcon, SearchIcon, TerminalIcon, TrashIcon, UploadIcon } from './icons'
import type { EnvActivityEntry, EnvFile, EnvFileInput, EnvOptions } from '../types'

const EMPTY_OPTIONS: EnvOptions = { project: [], environment: [] }
const EMPTY_FORM: EnvFileInput = { project: '', environment: '', content: '' }
const CLIPBOARD_CLEAR_MS = 30000
const MAX_CONTENT_LENGTH = 32 * 1024
const SELECTED_STORAGE_KEY = 'sudo-secret:selected-env'
const CONTENT_PLACEHOLDER = '# banco de dados\nDATABASE_URL=postgres://usuario:senha@host:5432/banco\n\n# integrações\nAPI_KEY=...'

type ProjectGroup = { project: string; items: EnvFile[] }

function groupByProject(envFiles: EnvFile[]): ProjectGroup[] {
  const groups = new Map<string, ProjectGroup>()

  for (const envFile of envFiles) {
    const key = envFile.project.toLocaleLowerCase('pt-BR')
    const group = groups.get(key) ?? { project: envFile.project, items: [] }
    group.items.push(envFile)
    groups.set(key, group)
  }

  return [...groups.values()]
}

function label(envFile: EnvFile): string {
  return `${envFile.project} · ${envFile.environment}`
}

function variableCount(count: number): string {
  return `${count} ${count === 1 ? 'variável' : 'variáveis'}`
}

function countVariables(content: string): number {
  return parseEnvLines(content).filter((line) => line.kind === 'variable').length
}

export default function EnvsPanel() {
  const { user, can } = useAuth()
  const { notify, confirm } = useFeedback()
  const [envFiles, setEnvFiles] = useState<EnvFile[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(() => localStorage.getItem(SELECTED_STORAGE_KEY))
  const [editing, setEditing] = useState<EnvFile | 'new' | null>(null)
  const [form, setForm] = useState<EnvFileInput>(EMPTY_FORM)
  const [formLoading, setFormLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [options, setOptions] = useState<EnvOptions>(EMPTY_OPTIONS)
  const [activity, setActivity] = useState<{ envFile: EnvFile; entries: EnvActivityEntry[] } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const groups = useMemo(() => groupByProject(envFiles), [envFiles])
  const selected = envFiles.find((envFile) => envFile.id === selectedId) ?? envFiles[0] ?? null
  const prompt = `${user?.email.split('@')[0] ?? 'user'}@${user?.organization.slug ?? 'sudo'}`

  const load = useCallback(async () => {
    try {
      const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''
      const response = await api<{ data: EnvFile[] }>(`/api/envs${query}`)
      setEnvFiles(response.data)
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

  useEffect(() => {
    if (selected) {
      localStorage.setItem(SELECTED_STORAGE_KEY, selected.id)
    }
  }, [selected])

  async function readContent(envFile: EnvFile, operation: 'reveal' | 'copy' | 'download'): Promise<string> {
    const response = await api<{ data: { content: string } }>(`/api/envs/${envFile.id}/${operation}`, { method: 'POST' })
    return response.data.content
  }

  async function copy(envFile: EnvFile) {
    try {
      await navigator.clipboard.writeText(await readContent(envFile, 'copy'))
      notify(`.env de ${label(envFile)} copiado. A área de transferência será limpa em 30s.`)
      setTimeout(() => navigator.clipboard.writeText('').catch(() => undefined), CLIPBOARD_CLEAR_MS)
    } catch (caught) {
      notify((caught as Error).message, 'error')
    }
  }

  async function downloadFile(envFile: EnvFile) {
    try {
      const content = await readContent(envFile, 'download')
      const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `${projectSlug(envFile.project)}-${envFile.environment}.env`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      notify('Download iniciado.')
    } catch (caught) {
      notify((caught as Error).message, 'error')
    }
  }

  async function openForm(envFile: EnvFile | 'new') {
    setFormError(null)
    setEditing(envFile)
    api<{ data: EnvOptions }>('/api/envs/options').then((response) => setOptions(response.data)).catch(() => undefined)

    if (envFile === 'new') {
      setForm({ ...EMPTY_FORM, project: selected?.project ?? '' })
      return
    }

    setForm({ project: envFile.project, environment: envFile.environment, content: '' })
    setFormLoading(true)

    try {
      const content = await readContent(envFile, 'reveal')
      setForm((current) => ({ ...current, content }))
    } catch (caught) {
      setFormError((caught as Error).message)
    } finally {
      setFormLoading(false)
    }
  }

  function closeForm() {
    setEditing(null)
    setForm(EMPTY_FORM)
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault()

    if (saving || formLoading) {
      return
    }

    setSaving(true)
    setFormError(null)

    try {
      if (editing === 'new') {
        const response = await api<{ data: EnvFile }>('/api/envs', { method: 'POST', body: JSON.stringify(form) })
        setSelectedId(response.data.id)
        notify(`.env de ${label(response.data)} criado e criptografado.`)
      } else if (editing) {
        await api(`/api/envs/${editing.id}`, { method: 'PATCH', body: JSON.stringify(form) })
        notify('.env atualizado.')
      }

      closeForm()
      await load()
    } catch (caught) {
      setFormError((caught as Error).message)
    } finally {
      setSaving(false)
    }
  }

  function onEditorKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    const key = event.key.toLowerCase()

    if ((event.ctrlKey || event.metaKey) && (key === 's' || key === 'o')) {
      event.preventDefault()
      submit()
    } else if (event.ctrlKey && key === 'x') {
      event.preventDefault()
      closeForm()
    } else if (event.key === 'Tab' && !event.shiftKey) {
      event.preventDefault()
      const target = event.currentTarget
      const { selectionStart, selectionEnd, value } = target
      setForm((current) => ({ ...current, content: `${value.slice(0, selectionStart)}  ${value.slice(selectionEnd)}` }))
      requestAnimationFrame(() => target.setSelectionRange(selectionStart + 2, selectionStart + 2))
    }
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) {
      return
    }

    if (file.size > MAX_CONTENT_LENGTH) {
      setFormError('O arquivo passa de 32 KB.')
      return
    }

    const content = await file.text()
    const suffix = file.name.match(/\.env\.([a-z0-9._-]+)$/i)?.[1]
    setForm((current) => ({ ...current, content, environment: current.environment || (suffix ?? '').toLowerCase() }))
  }

  async function remove(envFile: EnvFile) {
    const confirmed = await confirm({
      title: 'Excluir .env',
      message: `"${label(envFile)}" será removido para todos da organização. O histórico de auditoria é mantido.`,
      confirmLabel: 'Excluir',
      danger: true
    })

    if (!confirmed) {
      return
    }

    try {
      await api(`/api/envs/${envFile.id}`, { method: 'DELETE' })
      notify('.env excluído.')
      setSelectedId(null)
      await load()
    } catch (caught) {
      notify((caught as Error).message, 'error')
    }
  }

  async function showActivity(envFile: EnvFile) {
    try {
      const response = await api<{ data: EnvActivityEntry[] }>(`/api/envs/${envFile.id}/activity`)
      setActivity({ envFile, entries: response.data })
    } catch (caught) {
      notify((caught as Error).message, 'error')
    }
  }

  const formVariables = useMemo(() => countVariables(form.content), [form.content])
  const formLines = form.content ? form.content.replace(/\n$/, '').split('\n').length : 0

  return (
    <section className="page page-envs">
      <header className="page-header">
        <div>
          <h1>Envs</h1>
          <p className="text-secondary text-sm">
            {loading ? 'Carregando…' : `${envFiles.length} ${envFiles.length === 1 ? 'arquivo' : 'arquivos'} · ${groups.length} ${groups.length === 1 ? 'projeto' : 'projetos'}`}
          </p>
        </div>
        <div className="page-actions">
          <label className="search-field">
            <SearchIcon size={16} />
            <input type="search" placeholder="Buscar projeto, ambiente ou variável" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Buscar envs" />
          </label>
          {can('envs:write') && (
            <button className="btn btn-primary" onClick={() => openForm('new')}>
              <PlusIcon size={16} />
              <span className="btn-label">Novo .env</span>
            </button>
          )}
        </div>
      </header>

      {!loading && envFiles.length === 0 ? (
        <div className="surface">
          <div className="empty-state">
            <span className="empty-icon"><TerminalIcon size={22} /></span>
            <strong>{search.trim() ? 'Nenhum .env encontrado' : 'Nenhum .env cadastrado'}</strong>
            <p className="text-secondary text-sm">{search.trim() ? 'Tente outro termo de busca.' : 'Guarde aqui os .env dos projetos, criptografados como as senhas.'}</p>
            {!search.trim() && can('envs:write') && (
              <button className="btn btn-secondary" onClick={() => openForm('new')}><PlusIcon size={16} />Novo .env</button>
            )}
          </div>
        </div>
      ) : (
        <div className="envs-layout">
          <nav className="surface envs-list" aria-label="Arquivos .env">
            {loading && [0, 1, 2].map((row) => <span key={row} className="skeleton envs-skeleton" />)}
            {!loading && groups.map((group) => (
              <div key={group.project} className="envs-group">
                <span className="envs-project truncate" title={group.project}>~/{projectSlug(group.project)}</span>
                {group.items.map((envFile) => (
                  <button
                    key={envFile.id}
                    className={selected?.id === envFile.id ? 'envs-item is-active' : 'envs-item'}
                    onClick={() => setSelectedId(envFile.id)}
                    aria-current={selected?.id === envFile.id ? 'true' : undefined}
                  >
                    <span className="envs-item-name" title={envFile.environment}><code>{ENV_FILE_NAME}</code><span className="truncate">{envFile.environment}</span></span>
                    <span className="count-badge" title={variableCount(envFile.variables.length)}>{envFile.variables.length}</span>
                  </button>
                ))}
              </div>
            ))}
          </nav>

          {selected && (
            <div className="envs-detail">
              <header className="envs-detail-header">
                <div className="envs-detail-title">
                  <h2 className="truncate">{selected.project}</h2>
                  <span className="text-secondary text-sm">
                    <span className="env-badge truncate" title={selected.environment}>{selected.environment}</span> {variableCount(selected.variables.length)} · alterado por {selected.content_updated_by_name ?? '—'} em {formatDate(selected.content_updated_at)}
                  </span>
                </div>
                <div className="row-actions">
                  {can('envs:reveal') && (
                    <>
                      <button className="icon-btn" onClick={() => copy(selected)} title="Copiar .env" aria-label="Copiar .env"><CopyIcon size={16} /></button>
                      <button className="icon-btn" onClick={() => downloadFile(selected)} title="Baixar .env" aria-label="Baixar .env"><DownloadIcon size={16} /></button>
                    </>
                  )}
                  {can('envs:write') && can('envs:reveal') && (
                    <button className="icon-btn" onClick={() => openForm(selected)} title="Editar" aria-label="Editar"><EditIcon size={16} /></button>
                  )}
                  {can('envs:history') && (
                    <button className="icon-btn" onClick={() => showActivity(selected)} title="Atividade" aria-label="Atividade"><HistoryIcon size={16} /></button>
                  )}
                  {can('envs:delete') && (
                    <button className="icon-btn icon-btn-danger" onClick={() => remove(selected)} title="Excluir" aria-label="Excluir"><TrashIcon size={16} /></button>
                  )}
                </div>
              </header>
              <EnvTerminal
                title={`~/${projectSlug(selected.project)}/${selected.environment}`}
                prompt={prompt}
                fileName={ENV_FILE_NAME}
                variables={selected.variables}
                resetKey={`${selected.id}:${selected.content_updated_at}`}
                canReveal={can('envs:reveal')}
                load={() => readContent(selected, 'reveal')}
                onError={(error) => notify(error.message, 'error')}
              />
            </div>
          )}
        </div>
      )}

      <div className="page-footer"><Footer /></div>

      {editing && (
        <Modal
          title={editing === 'new' ? 'Novo .env' : `Editar ${label(editing)}`}
          size="lg"
          onClose={closeForm}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={closeForm}>Cancelar</button>
              <button type="submit" form="env-form" className="btn btn-primary" disabled={saving || formLoading}>Salvar</button>
            </>
          }
        >
          <form id="env-form" className="form" onSubmit={submit}>
            <div className="form-grid">
              <label className="field">
                <span>Projeto</span>
                <Combobox required maxLength={120} placeholder="Ex.: Misa API" options={options.project} value={form.project} onChange={(project) => setForm((current) => ({ ...current, project }))} autoFocus={editing === 'new'} />
              </label>
              <label className="field">
                <span>Ambiente</span>
                <Combobox required maxLength={100} placeholder="Ex.: production" options={options.environment} value={form.environment} onChange={(environment) => setForm((current) => ({ ...current, environment }))} />
              </label>
            </div>
            <div className="field">
              <span className="field-row">
                <span>Conteúdo</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileInput.current?.click()}><UploadIcon size={14} />Carregar arquivo</button>
                <input ref={fileInput} type="file" hidden onChange={importFile} />
              </span>
              <div className="nano">
                <div className="nano-bar">
                  <span>GNU nano</span>
                  <span className="truncate">{ENV_FILE_NAME}{form.environment.trim() && ` · ${form.environment.trim().toLowerCase()}`}</span>
                  <span>{formVariables} var · {formLines} ln</span>
                </div>
                <textarea
                  className="nano-editor"
                  required
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="off"
                  wrap="off"
                  maxLength={MAX_CONTENT_LENGTH}
                  placeholder={formLoading ? 'Descriptografando…' : CONTENT_PLACEHOLDER}
                  disabled={formLoading}
                  value={form.content}
                  onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))}
                  onKeyDown={onEditorKey}
                  aria-label="Conteúdo do .env"
                />
                <div className="nano-keys" aria-hidden="true">
                  <span><kbd>^S</kbd> Salvar</span>
                  <span><kbd>^X</kbd> Cancelar</span>
                </div>
              </div>
              <p className={formError ? 'form-status is-error' : 'form-status'} role={formError ? 'alert' : undefined} title={formError ?? undefined}>
                {formError ?? 'Criptografado antes de ir para o banco. Só os nomes das variáveis ficam visíveis.'}
              </p>
            </div>
          </form>
        </Modal>
      )}

      {activity && (
        <Modal title={`Atividade · ${label(activity.envFile)}`} size="md" onClose={() => setActivity(null)}>
          <p className="text-secondary text-sm activity-summary">
            Versão atual salva por <strong>{activity.envFile.content_updated_by_name ?? '—'}</strong> em {formatDate(activity.envFile.content_updated_at)}
          </p>
          <EnvTimeline envFile={activity.envFile} prompt={prompt} entries={activity.entries} />
        </Modal>
      )}
    </section>
  )
}

function EnvTimeline({ envFile, prompt, entries }: { envFile: EnvFile; prompt: string; entries: EnvActivityEntry[] }) {
  if (entries.length === 0) {
    return <p className="text-tertiary text-sm">Nenhuma alteração registrada.</p>
  }

  return (
    <ol className="timeline">
      {entries.map((entry, index) => {
        const fields = entry.changed_fields.filter((field) => field !== 'content' || entry.action !== 'env.create')

        return (
          <li key={`${entry.created_at}-${index}`} className="timeline-item">
            <span className={entry.changed_fields.includes('content') ? 'timeline-dot is-secret' : 'timeline-dot'} />
            <div className="timeline-content">
              <div className="timeline-title">
                <span className="activity-user">{entry.user_name ?? '—'}</span>
                <span className="text-tertiary text-xs">{formatDate(entry.created_at)}</span>
              </div>
              <span className="text-secondary text-sm">
                {ACTION_LABELS[entry.action] ?? entry.action}
                {entry.action === 'env.update' && fields.length > 0 && `: ${fields.map((field) => FIELD_LABELS[field] ?? field).join(', ')}`}
              </span>
              {entry.field_changes && (
                <ul className="field-changes">
                  {Object.entries(entry.field_changes).map(([field, change]) => (
                    <li key={field}>
                      <span className="field-name">{(FIELD_LABELS[field] ?? field).replace(/^./, (first) => first.toUpperCase())}</span>
                      <span className="field-old">{change.from ?? '—'}</span>
                      <span className="field-arrow" aria-label="alterado para">→</span>
                      <span className="field-new">{change.to ?? '—'}</span>
                    </li>
                  ))}
                </ul>
              )}
              {entry.variables && <VariablesDiff diff={entry.variables} />}
              {entry.previous_version_id && (
                <VersionSnapshot
                  envFile={envFile}
                  prompt={prompt}
                  path={`/api/envs/${envFile.id}/versions/${entry.previous_version_id}`}
                  title={`Versão anterior${entry.previous_set_by_name ? `, salva por ${entry.previous_set_by_name}` : ''}${entry.previous_set_at ? ` em ${formatDate(entry.previous_set_at)}` : ''}`}
                />
              )}
              {entry.action === 'env.create' && (
                <VersionSnapshot
                  envFile={envFile}
                  prompt={prompt}
                  path={entry.initial_version_id ? `/api/envs/${envFile.id}/versions/${entry.initial_version_id}` : `/api/envs/${envFile.id}`}
                  title={entry.initial_version_id ? 'Versão inicial' : 'Versão inicial (ainda é a versão atual)'}
                />
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function VariablesDiff({ diff }: { diff: EnvActivityEntry['variables'] }) {
  const items = [
    ...(diff?.added ?? []).map((key) => ({ key, kind: 'added', sign: '+' })),
    ...(diff?.changed ?? []).map((key) => ({ key, kind: 'changed', sign: '~' })),
    ...(diff?.removed ?? []).map((key) => ({ key, kind: 'removed', sign: '−' }))
  ]

  if (items.length === 0) {
    return null
  }

  return (
    <ul className="env-diff" aria-label="Variáveis alteradas">
      {items.map((item) => (
        <li key={`${item.kind}-${item.key}`} className={`env-diff-item is-${item.kind}`} title={item.kind === 'added' ? 'Adicionada' : item.kind === 'changed' ? 'Valor alterado' : 'Removida'}>
          <span aria-hidden="true">{item.sign}</span>{item.key}
        </li>
      ))}
    </ul>
  )
}

function VersionSnapshot({ envFile, prompt, path, title }: { envFile: EnvFile; prompt: string; path: string; title: string }) {
  const { notify } = useFeedback()
  const [open, setOpen] = useState(false)

  async function fetchContent(operation: 'reveal' | 'copy'): Promise<string> {
    const response = await api<{ data: { content: string } }>(`${path}/${operation}`, { method: 'POST' })
    return response.data.content
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(await fetchContent('copy'))
      notify('Versão copiada. A área de transferência será limpa em 30s.')
      setTimeout(() => navigator.clipboard.writeText('').catch(() => undefined), CLIPBOARD_CLEAR_MS)
    } catch (caught) {
      notify((caught as Error).message, 'error')
    }
  }

  return (
    <div className="previous-secret">
      <span className="text-tertiary text-xs">{title}</span>
      <div className="previous-secret-row">
        <button className="secret is-inline" onClick={() => setOpen(true)} title="Mostrar por 20 segundos" aria-label="Mostrar versão">
          <code>sudo cat {ENV_FILE_NAME}</code>
          <TerminalIcon size={16} />
        </button>
        <button className="icon-btn" onClick={copy} title="Copiar" aria-label="Copiar versão"><CopyIcon size={16} /></button>
      </div>
      {open && (
        <div className="spotlight-backdrop env-spotlight" onMouseDown={(event) => event.stopPropagation()}>
          <div className="env-spotlight-window" role="dialog" aria-modal="true" aria-label={title}>
            <span className="text-secondary text-sm env-spotlight-caption">{title}</span>
            <EnvTerminal
              title={`~/${projectSlug(envFile.project)}/${envFile.environment}`}
              prompt={prompt}
              fileName={ENV_FILE_NAME}
              variables={[]}
              resetKey={path}
              canReveal
              autoReveal
              load={() => fetchContent('reveal')}
              onError={(error) => {
                notify(error.message, 'error')
                setOpen(false)
              }}
              onSealed={() => setOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  )
}
