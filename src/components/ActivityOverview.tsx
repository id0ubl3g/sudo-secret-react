import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../lib/api'
import { useFeedback } from '../lib/feedback'
import { formatRelative } from '../lib/format'
import Avatar from './Avatar'
import StackedBars, { Legend, type BarDatum, type BarSeries } from './StackedBars'
import type { AuditSummary } from '../types'

const ACCESS_SERIES: BarSeries[] = [
  { name: 'Visualizações', color: 'var(--chart-view)' },
  { name: 'Cópias', color: 'var(--chart-copy)' }
]

const TOP_LIMIT = 5
const WEEKLY_AFTER_DAYS = 60
const numberFormatter = new Intl.NumberFormat('pt-BR')
const dayFormatter = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' })
const longDayFormatter = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })

function parseDay(value: string): Date {
  return new Date(`${value}T00:00:00`)
}

function timelineData(summary: AuditSummary): BarDatum[] {
  const days = summary.by_day

  if (summary.period.days <= WEEKLY_AFTER_DAYS) {
    return days.map((day) => ({
      key: day.day,
      label: dayFormatter.format(parseDay(day.day)),
      detail: longDayFormatter.format(parseDay(day.day)),
      values: [day.views, day.copies]
    }))
  }

  const weeks: BarDatum[] = []

  for (let index = 0; index < days.length; index += 7) {
    const chunk = days.slice(index, index + 7)
    const first = parseDay(chunk[0].day)
    const last = parseDay(chunk[chunk.length - 1].day)

    weeks.push({
      key: chunk[0].day,
      label: dayFormatter.format(first),
      detail: `Semana de ${dayFormatter.format(first)} a ${dayFormatter.format(last)}`,
      values: [chunk.reduce((sum, day) => sum + day.views, 0), chunk.reduce((sum, day) => sum + day.copies, 0)]
    })
  }

  return weeks
}

function hourData(summary: AuditSummary): BarDatum[] {
  return summary.by_hour.map((hour) => ({
    key: String(hour.hour),
    label: `${hour.hour}h`,
    detail: `Das ${String(hour.hour).padStart(2, '0')}:00 às ${String(hour.hour).padStart(2, '0')}:59`,
    values: [hour.views, hour.copies]
  }))
}

type ActivityOverviewProps = {
  query: string
  onOpenUser: (userId: string) => void
  feed: ReactNode
}

export default function ActivityOverview({ query, onOpenUser, feed }: ActivityOverviewProps) {
  const { notify } = useFeedback()
  const [summary, setSummary] = useState<AuditSummary | null>(null)

  useEffect(() => {
    let active = true

    api<{ data: AuditSummary }>(`/api/audit/summary?${query}`)
      .then((response) => active && setSummary(response.data))
      .catch((caught) => active && notify((caught as Error).message, 'error'))

    return () => {
      active = false
    }
  }, [query, notify])


  const timeline = useMemo(() => (summary ? timelineData(summary) : []), [summary])
  const hours = useMemo(() => (summary ? hourData(summary) : []), [summary])
  const topUsers = summary?.by_user.slice(0, TOP_LIMIT) ?? []
  const topCredentials = summary?.by_credential.slice(0, TOP_LIMIT) ?? []
  const totals = summary?.totals

  return (
    <section className="activity-overview">
      <div className="summary-strip">
        <SummaryItem label="Visualizações" value={totals?.views} swatch={ACCESS_SERIES[0].color} />
        <SummaryItem label="Cópias" value={totals?.copies} swatch={ACCESS_SERIES[1].color} />
        <SummaryItem label="Alterações" value={totals?.changes} />
        <SummaryItem label="Exclusões" value={totals?.deletes} warn={Boolean(totals?.deletes)} />
        <SummaryItem label="Usuários ativos" value={totals?.active_users} />
      </div>

      <div className="activity-row">
        <section className="chart-card activity-recent">
          <header className="chart-card-header"><h4>Últimos registros</h4></header>
          {feed}
        </section>

        <div className="activity-column">
          <section className="chart-card">
            <header className="chart-card-header">
              <h4>Acessos {summary && summary.period.days > WEEKLY_AFTER_DAYS ? 'por semana' : 'por dia'}</h4>
              <Legend series={ACCESS_SERIES} />
            </header>
            <StackedBars data={timeline} series={ACCESS_SERIES} maxLabels={5} ariaLabel="Visualizações e cópias de senhas ao longo do período" />
          </section>
          <section className="chart-card">
            <header className="chart-card-header"><h4>Horário</h4></header>
            <StackedBars data={hours} series={ACCESS_SERIES} maxLabels={6} ariaLabel="Visualizações e cópias de senhas por hora do dia" />
          </section>
        </div>

        <div className="activity-column">
          <section className="chart-card">
            <header className="chart-card-header"><h4>Quem mais acessa</h4></header>
            <RankList
              empty="Nenhum acesso no período."
              items={topUsers.map((user) => ({
                key: user.user_id,
                leading: <Avatar name={user.name} pictureUrl={user.picture_url} size={24} />,
                title: user.name,
                subtitle: `${numberFormatter.format(user.views)} vis. · ${numberFormatter.format(user.copies)} cóp.`,
                value: user.views + user.copies,
                onClick: () => onOpenUser(user.user_id)
              }))}
            />
          </section>
          <section className="chart-card">
            <header className="chart-card-header"><h4>Senhas mais acessadas</h4></header>
            <RankList
              empty="Nenhum acesso no período."
              items={topCredentials.map((credential) => ({
                key: credential.credential_id,
                title: `${credential.company} · ${credential.service}`,
                subtitle: `${numberFormatter.format(credential.users)} ${credential.users === 1 ? 'pessoa' : 'pessoas'} · ${formatRelative(credential.last_at)}`,
                value: credential.views + credential.copies
              }))}
            />
          </section>
        </div>
      </div>
    </section>
  )
}

function SummaryItem({ label, value, swatch, warn }: { label: string; value: number | undefined; swatch?: string; warn?: boolean }) {
  return (
    <div className={warn ? 'summary-item is-warning' : 'summary-item'}>
      <strong>{value === undefined ? '—' : numberFormatter.format(value)}</strong>
      <span>
        {swatch && <span className="legend-swatch" style={{ background: swatch }} />}
        {label}
      </span>
    </div>
  )
}

type RankItem = {
  key: string
  leading?: React.ReactNode
  title: string
  subtitle: string
  value: number
  onClick?: () => void
}

function RankList({ items, empty }: { items: RankItem[]; empty: string }) {
  if (items.length === 0) {
    return <p className="text-tertiary text-sm">{empty}</p>
  }

  const max = Math.max(1, ...items.map((item) => item.value))

  return (
    <ol className="rank-list">
      {items.map((item) => {
        const content = (
          <>
            {item.leading}
            <span className="rank-text">
              <span className="truncate text-sm">{item.title}</span>
              <span className="rank-bar"><span style={{ width: `${(item.value / max) * 100}%` }} /></span>
              <span className="text-tertiary text-xs truncate">{item.subtitle}</span>
            </span>
            <span className="rank-value">{numberFormatter.format(item.value)}</span>
          </>
        )

        return (
          <li key={item.key}>
            {item.onClick ? <button className="rank-item is-clickable" onClick={item.onClick} title="Ver atividade desta pessoa">{content}</button> : <div className="rank-item">{content}</div>}
          </li>
        )
      })}
    </ol>
  )
}
