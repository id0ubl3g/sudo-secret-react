import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, download } from '../lib/api'
import { useFeedback } from '../lib/feedback'
import { ROLE_LABELS, describeDevice, formatDate, formatRelative } from '../lib/format'
import { describeEvent, describeEventText, eventTone } from '../lib/audit'
import ActivityOverview from './ActivityOverview'
import Avatar from './Avatar'
import StackedBars, { type BarDatum, type BarSeries } from './StackedBars'
import { BrandMark, SearchIcon } from './icons'
import type { AuditPeriod, ControlEvent, ControlUser, ControlUserDetail } from '../types'

const MAX_DAYS = 180

const PRESETS = [
  { days: 1, label: 'Hoje' },
  { days: 7, label: '7 dias' },
  { days: 30, label: '30 dias' },
  { days: 180, label: '6 meses' }
]

const CATEGORIES = [
  { id: '', label: 'Tudo' },
  { id: 'login', label: 'Logins' },
  { id: 'login_failed', label: 'Falhas de login' },
  { id: 'view', label: 'Visualizações' },
  { id: 'copy', label: 'Cópias' },
  { id: 'change', label: 'Alterações' },
  { id: 'delete', label: 'Exclusões' },
  { id: 'env', label: 'Envs' },
  { id: 'admin', label: 'Administração' }
]

const LOGIN_SERIES: BarSeries[] = [{ name: 'Logins', color: 'var(--chart-view)' }]
const ACCESS_SERIES: BarSeries[] = [{ name: 'Acessos a senhas', color: 'var(--chart-view)' }]

const numberFormatter = new Intl.NumberFormat('pt-BR')
const timeFormatter = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
const dayHeadingFormatter = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const shortDateFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' })

type Period = { days: number } | { from: string; to: string }

function isoDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function shiftDays(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return isoDay(date)
}

function periodQuery(period: Period): URLSearchParams {
  return new URLSearchParams('days' in period ? { days: String(period.days) } : { from: period.from, to: period.to })
}

function formatNumber(value: number): string {
  return numberFormatter.format(value)
}

function dayHeading(key: string): string {
  if (key === isoDay(new Date())) {
    return 'Hoje'
  }

  if (key === shiftDays(-1)) {
    return 'Ontem'
  }

  const text = dayHeadingFormatter.format(new Date(`${key}T00:00:00`))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function hourData(detail: ControlUserDetail, field: 'logins' | 'accesses'): BarDatum[] {
  return detail.by_hour.map((hour) => ({
    key: String(hour.hour),
    label: `${hour.hour}h`,
    detail: `Das ${String(hour.hour).padStart(2, '0')}:00 às ${String(hour.hour).padStart(2, '0')}:59`,
    values: [hour[field]]
  }))
}

export default function ActivityPanel() {
  const { notify } = useFeedback()
  const [period, setPeriod] = useState<Period>({ days: 30 })
  const [custom, setCustom] = useState({ from: shiftDays(-29), to: shiftDays(0) })
  const [users, setUsers] = useState<ControlUser[]>([])
  const [userSearch, setUserSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const detailPane = useRef<HTMLDivElement>(null)
  const [detail, setDetail] = useState<ControlUserDetail | null>(null)
  const [category, setCategory] = useState('')
  const [events, setEvents] = useState<ControlEvent[]>([])
  const [nextBefore, setNextBefore] = useState<number | null>(null)
  const [eventsLoading, setEventsLoading] = useState(true)
  const [resolvedPeriod, setResolvedPeriod] = useState<AuditPeriod | null>(null)
  const [exporting, setExporting] = useState(false)

  const query = useMemo(() => periodQuery(period).toString(), [period])

  useEffect(() => {
    api<{ data: ControlUser[]; period: AuditPeriod }>(`/api/audit/users?${query}`)
      .then((response) => {
        setUsers(response.data)
        setResolvedPeriod(response.period)
      })
      .catch((caught) => notify((caught as Error).message, 'error'))
  }, [query, notify])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      return
    }

    let active = true

    api<{ data: ControlUserDetail }>(`/api/audit/users/${selectedId}?${query}`)
      .then((response) => active && setDetail(response.data))
      .catch((caught) => active && notify((caught as Error).message, 'error'))

    return () => {
      active = false
    }
  }, [selectedId, query, notify])

  const eventQuery = useCallback((before: number | null) => {
    const params = new URLSearchParams(query)
    params.set('scope', 'all')
    if (category) params.set('action', category)
    if (selectedId) params.set('user_id', selectedId)
    if (before) params.set('before', String(before))
    return params
  }, [query, category, selectedId])

  const loadEvents = useCallback(async (before: number | null) => {
    setEventsLoading(true)

    try {
      const response = await api<{ data: ControlEvent[]; next_before: number | null }>(`/api/audit/events?${eventQuery(before)}`)
      setEvents((current) => (before ? [...current, ...response.data] : response.data))
      setNextBefore(response.next_before)
    } catch (caught) {
      notify((caught as Error).message, 'error')
    } finally {
      setEventsLoading(false)
    }
  }, [eventQuery, notify])

  useEffect(() => {
    loadEvents(null)
  }, [loadEvents])

  const days = useMemo(() => {
    const groups: { key: string; items: ControlEvent[] }[] = []

    for (const event of events) {
      const key = isoDay(new Date(event.created_at))
      const last = groups[groups.length - 1]

      if (last?.key === key) {
        last.items.push(event)
      } else {
        groups.push({ key, items: [event] })
      }
    }

    return groups
  }, [events])

  const visibleUsers = users.filter((user) => `${user.name} ${user.email}`.toLocaleLowerCase('pt-BR').includes(userSearch.trim().toLocaleLowerCase('pt-BR')))
  const totals = users.reduce((sum, user) => ({ logins: sum.logins + user.logins, events: sum.events + user.views + user.copies + user.changes + user.deletes }), { logins: 0, events: 0 })
  const isCustom = !('days' in period)

  function selectUser(userId: string | null) {
    setSelectedId(userId)
    detailPane.current?.scrollTo({ top: 0 })
  }

  function applyCustom() {
    if (custom.from > custom.to) {
      notify('A data inicial precisa ser anterior à final.', 'error')
      return
    }

    setPeriod({ ...custom })
  }

  async function exportCsv() {
    setExporting(true)

    try {
      const params = eventQuery(null)
      params.delete('before')
      await download(`/api/audit/events/export?${params}`, 'sudo-secret-auditoria.csv')
    } catch (caught) {
      notify((caught as Error).message, 'error')
    } finally {
      setExporting(false)
    }
  }

  function onFeedScroll(element: HTMLDivElement) {
    if (nextBefore && !eventsLoading && element.scrollTop + element.clientHeight >= element.scrollHeight - 80) {
      loadEvents(nextBefore)
    }
  }

  const feed = (
    <div className="feed">
      <div className="feed-toolbar">
        <select className="select-compact" value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Tipo de evento">
          {CATEGORIES.map((item) => <option key={item.id} value={item.id}>{item.id ? item.label : 'Todos os eventos'}</option>)}
        </select>
        <button className="btn btn-ghost btn-sm" onClick={exportCsv} disabled={exporting}>{exporting ? 'Exportando…' : 'Exportar CSV'}</button>
      </div>
      <div className="feed-scroll" onScroll={(event) => onFeedScroll(event.currentTarget)}>
        {days.map((day) => (
          <div key={day.key} className="timeline-day">
            <h5 className="timeline-day-title">{dayHeading(day.key)}</h5>
            <ol className="audit-timeline">
              {day.items.map((event) => {
                const showActor = !selectedId || event.user_id !== selectedId

                return (
                  <li key={event.id} className="audit-row">
                    <span className="audit-time">{timeFormatter.format(new Date(event.created_at))}</span>
                    <span className={`audit-dot ${eventTone(event.action)}`} aria-hidden="true" />
                    <span className="audit-body">
                      <span className="audit-text" title={`${showActor ? `${event.user_name ?? 'Alguém'} ` : ''}${describeEventText(event)}`}>
                        {showActor && <strong>{event.user_name ?? 'Alguém'} </strong>}
                        {describeEvent(event)}
                      </span>
                      <span className="audit-device" title={event.user_agent ?? undefined}>
                        {describeDevice(event.user_agent)}{event.ip_address && <> · <span className="audit-ip">{event.ip_address}</span></>}
                      </span>
                    </span>
                  </li>
                )
              })}
            </ol>
          </div>
        ))}
        {!eventsLoading && events.length === 0 && <p className="text-tertiary text-sm chart-empty">Nenhum evento no período com esse filtro.</p>}
        {eventsLoading && <p className="text-tertiary text-xs chart-empty">Carregando…</p>}
      </div>
    </div>
  )

  return (
    <section className="control">
      <header className="activity-header">
        <div>
          <h3>Atividade</h3>
          <p className="text-secondary text-sm">
            {resolvedPeriod ? `${shortDateFormatter.format(new Date(`${resolvedPeriod.from}T00:00:00`))} a ${shortDateFormatter.format(new Date(`${resolvedPeriod.to}T00:00:00`))} · horário de Brasília` : 'Carregando…'}
          </p>
        </div>
        <div className="control-period">
          <div className="segmented segmented-compact segmented-5" role="radiogroup" aria-label="Período">
            {PRESETS.map((preset) => (
              <button
                key={preset.days}
                role="radio"
                aria-checked={!isCustom && 'days' in period && period.days === preset.days}
                className={!isCustom && 'days' in period && period.days === preset.days ? 'segmented-item is-active' : 'segmented-item'}
                onClick={() => setPeriod({ days: preset.days })}
              >
                {preset.label}
              </button>
            ))}
            <button role="radio" aria-checked={isCustom} className={isCustom ? 'segmented-item is-active' : 'segmented-item'} onClick={applyCustom}>Datas</button>
          </div>
          {isCustom && (
            <div className="date-range">
              <input type="date" aria-label="Data inicial" min={shiftDays(-(MAX_DAYS - 1))} max={custom.to} value={custom.from} onChange={(event) => setCustom({ ...custom, from: event.target.value })} />
              <span className="text-tertiary">até</span>
              <input type="date" aria-label="Data final" min={custom.from} max={shiftDays(0)} value={custom.to} onChange={(event) => setCustom({ ...custom, to: event.target.value })} />
              <button className="btn btn-secondary btn-sm" onClick={applyCustom}>Aplicar</button>
            </div>
          )}
        </div>
      </header>

      <div className="control-split">
        <aside className="control-users">
          <label className="search-field control-user-search">
            <SearchIcon size={16} />
            <input type="search" placeholder="Buscar usuário" value={userSearch} onChange={(event) => setUserSearch(event.target.value)} aria-label="Buscar usuário" />
          </label>
          <button className={selectedId === null ? 'control-user is-active' : 'control-user'} onClick={() => selectUser(null)}>
            <span className="control-user-all"><BrandMark size={22} /></span>
            <span className="control-user-text">
              <span className="cell-strong">Todos os usuários</span>
              <span className="text-tertiary text-xs">{formatNumber(totals.logins)} logins · {formatNumber(totals.events)} ações</span>
            </span>
          </button>
          {visibleUsers.map((user) => (
            <button key={user.user_id} className={selectedId === user.user_id ? 'control-user is-active' : 'control-user'} onClick={() => selectUser(user.user_id)}>
              <Avatar name={user.name} pictureUrl={user.picture_url} size={32} />
              <span className="control-user-text">
                <span className="control-user-name">
                  <span className="cell-strong truncate">{user.name}</span>
                  {user.status !== 'active' && <span className="disabled-tag">{user.status === 'pending' ? 'Pendente' : 'Desativado'}</span>}
                </span>
                <span className="text-tertiary text-xs truncate">
                  {formatNumber(user.logins)} logins · {formatNumber(user.views + user.copies)} acessos
                  {user.failed_logins > 0 && <span className="control-user-warning"> · {formatNumber(user.failed_logins)} falhas</span>}
                </span>
                <span className="text-tertiary text-xs truncate">{user.last_at ? `Última ação ${formatRelative(user.last_at)}` : 'Sem atividade no período'}</span>
              </span>
            </button>
          ))}
        </aside>

        <div className="control-detail" ref={detailPane}>
          {selectedId === null ? (
            <ActivityOverview query={query} onOpenUser={selectUser} feed={feed} />
          ) : (
            detail && detail.profile.user_id === selectedId
              ? <UserDetail detail={detail} feed={feed} />
              : <p className="text-tertiary text-sm chart-empty">Carregando…</p>
          )}
        </div>
      </div>
    </section>
  )
}

function UserDetail({ detail, feed }: { detail: ControlUserDetail; feed: ReactNode }) {
  const { profile, totals } = detail
  const loginHours = useMemo(() => hourData(detail, 'logins'), [detail])
  const accessHours = useMemo(() => hourData(detail, 'accesses'), [detail])

  return (
    <div className="activity-overview">
      <section className="control-profile">
        <Avatar name={profile.name} pictureUrl={profile.picture_url} size={48} />
        <div className="control-profile-text">
          <span className="control-user-name">
            <strong className="control-profile-name">{profile.name}</strong>
            <span className={`badge badge-role-${profile.role}`}>{ROLE_LABELS[profile.role]}</span>
            {profile.status !== 'active' && <span className="disabled-tag">{profile.status === 'pending' ? 'Pendente' : 'Desativado'}</span>}
          </span>
          <span className="text-secondary text-sm">{profile.email}</span>
          <span className="text-tertiary text-xs">
            Conta criada em {formatDate(profile.created_at)} · último login {profile.last_login_at ? `${formatDate(profile.last_login_at)} (${formatRelative(profile.last_login_at)})` : 'nunca'}
          </span>
        </div>
      </section>

      <div className="stat-grid">
        <Stat label="Logins" value={totals.logins} hint={totals.first_login_at ? `1º no período: ${formatDate(totals.first_login_at)}` : undefined} />
        <Stat label="Falhas de login" value={totals.failed_logins} warn={totals.failed_logins > 0} />
        <Stat label="Visualizações" value={totals.views} hint={`${formatNumber(totals.credentials)} credenciais`} />
        <Stat label="Cópias" value={totals.copies} />
        <Stat label="Alterações" value={totals.changes} />
        <Stat label="Exclusões" value={totals.deletes} warn={totals.deletes > 0} />
      </div>

      <div className="activity-row">
        <section className="chart-card activity-recent">
          <header className="chart-card-header"><h4>Linha do tempo</h4></header>
          {feed}
        </section>

        <div className="activity-column">
          <section className="chart-card">
            <header className="chart-card-header"><h4>Horário dos logins</h4></header>
            <StackedBars data={loginHours} series={LOGIN_SERIES} maxLabels={6} ariaLabel="Logins por hora do dia" />
          </section>
          <section className="chart-card">
            <header className="chart-card-header"><h4>Horário dos acessos a senhas</h4></header>
            <StackedBars data={accessHours} series={ACCESS_SERIES} maxLabels={6} ariaLabel="Visualizações e cópias por hora do dia" />
          </section>
        </div>

        <div className="activity-column">
          <section className="chart-card">
            <header className="chart-card-header">
              <h4>Dispositivos e IPs</h4>
              <span className="text-tertiary text-xs">{formatNumber(totals.ips)} {totals.ips === 1 ? 'IP de login' : 'IPs de login'}</span>
            </header>
            {detail.devices.length === 0 && <p className="text-tertiary text-sm">Nenhum registro no período.</p>}
            <ul className="device-list">
              {detail.devices.map((device) => (
                <li key={`${device.ip_address}-${device.user_agent}`} title={device.user_agent ?? undefined}>
                  <span className="device-text">
                    <span className="cell-strong truncate">{describeDevice(device.user_agent)}</span>
                    <span className="audit-ip">{device.ip_address}</span>
                  </span>
                  <span className="device-meta">
                    <span className="text-sm">{formatNumber(device.logins)} logins</span>
                    <span className="text-tertiary text-xs">{formatRelative(device.last_at)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section className="chart-card">
            <header className="chart-card-header"><h4>Senhas que acessou</h4></header>
            {detail.credentials.length === 0 && <p className="text-tertiary text-sm">Nenhuma senha acessada no período.</p>}
            <ul className="device-list">
              {detail.credentials.map((credential) => (
                <li key={credential.credential_id}>
                  <span className="device-text">
                    <span className="cell-strong truncate">{credential.company} · {credential.service}</span>
                    <span className="text-tertiary text-xs">último {formatRelative(credential.last_at)}</span>
                  </span>
                  <span className="device-meta">
                    <span className="text-sm">{formatNumber(credential.views)} vis.</span>
                    <span className="text-tertiary text-xs">{formatNumber(credential.copies)} cóp.</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value, hint, warn }: { label: string; value: number; hint?: string; warn?: boolean }) {
  return (
    <div className={warn ? 'stat-tile is-warning' : 'stat-tile'}>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{formatNumber(value)}</strong>
      {hint && <span className="text-tertiary text-xs">{hint}</span>}
    </div>
  )
}
