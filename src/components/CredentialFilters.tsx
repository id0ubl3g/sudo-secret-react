import { useEffect, useMemo, useRef, useState } from 'react'
import { CheckIcon, FilterIcon } from './icons'
import type { Credential } from '../types'

export type GroupBy = 'none' | 'service' | 'company'

export type FilterState = {
  groupBy: GroupBy
  services: string[]
  companies: string[]
}

export type FilterField = 'service' | 'company'

export const EMPTY_FILTERS: FilterState = { groupBy: 'none', services: [], companies: [] }

export type FilterOption = {
  key: string
  label: string
  count: number
}

const GROUP_OPTIONS: { id: GroupBy; label: string }[] = [
  { id: 'none', label: 'Nenhum' },
  { id: 'service', label: 'Serviço' },
  { id: 'company', label: 'Empresa' }
]

export function filterKey(value: string): string {
  return value.toLocaleLowerCase('pt-BR')
}

export function collectOptions(credentials: Credential[], field: FilterField): FilterOption[] {
  const options = new Map<string, FilterOption>()

  for (const credential of credentials) {
    const key = filterKey(credential[field])
    const option = options.get(key) ?? { key, label: credential[field], count: 0 }
    option.count += 1
    options.set(key, option)
  }

  return [...options.values()].sort((first, second) => first.label.localeCompare(second.label, 'pt-BR', { sensitivity: 'base' }))
}

type CredentialFiltersProps = {
  credentials: Credential[]
  value: FilterState
  onChange: (value: FilterState) => void
}

export default function CredentialFilters({ credentials, value, onChange }: CredentialFiltersProps) {
  const [open, setOpen] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const services = useMemo(() => collectOptions(credentials, 'service'), [credentials])
  const companies = useMemo(() => collectOptions(credentials, 'company'), [credentials])
  const activeCount = value.services.length + value.companies.length
  const isActive = activeCount > 0 || value.groupBy !== 'none'

  useEffect(() => {
    if (!open) {
      return
    }

    function close(event: MouseEvent | KeyboardEvent) {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !container.current?.contains(event.target as Node)) {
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

  function toggle(field: 'services' | 'companies', key: string) {
    const current = value[field]
    onChange({ ...value, [field]: current.includes(key) ? current.filter((item) => item !== key) : [...current, key] })
  }

  return (
    <div className="filters" ref={container}>
      <button
        className={isActive ? 'filters-trigger is-active' : 'filters-trigger'}
        onClick={() => setOpen(!open)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={activeCount > 0 ? `Filtros (${activeCount} ativos)` : 'Filtros'}
        title="Filtros"
      >
        <FilterIcon size={18} />
        {activeCount > 0 && <span className="filters-badge">{activeCount}</span>}
      </button>

      {open && (
        <div className="filters-popover" role="dialog" aria-label="Filtros">
          <section className="filters-section">
            <h3>Agrupar por</h3>
            <div className="segmented" role="radiogroup" aria-label="Agrupar por">
              {GROUP_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  role="radio"
                  aria-checked={value.groupBy === option.id}
                  className={value.groupBy === option.id ? 'segmented-item is-active' : 'segmented-item'}
                  onClick={() => onChange({ ...value, groupBy: option.id })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </section>

          <div className="filters-columns">
            <FilterList title="Serviço" options={services} selected={value.services} onToggle={(key) => toggle('services', key)} />
            <FilterList title="Empresa" options={companies} selected={value.companies} onToggle={(key) => toggle('companies', key)} />
          </div>

          <footer className="filters-footer">
            <button className="btn btn-ghost btn-sm" disabled={!isActive} onClick={() => onChange(EMPTY_FILTERS)}>Limpar tudo</button>
            <button className="btn btn-primary btn-sm" onClick={() => setOpen(false)}>Pronto</button>
          </footer>
        </div>
      )}
    </div>
  )
}

function FilterList({ title, options, selected, onToggle }: { title: string; options: FilterOption[]; selected: string[]; onToggle: (key: string) => void }) {
  if (options.length === 0) {
    return null
  }

  return (
    <section className="filters-section">
      <h3>{title}{selected.length > 0 && <span className="text-tertiary"> · {selected.length}</span>}</h3>
      <ul className="filters-list">
        {options.map((option) => {
          const checked = selected.includes(option.key)

          return (
            <li key={option.key}>
              <button className={checked ? 'filters-option is-checked' : 'filters-option'} role="checkbox" aria-checked={checked} onClick={() => onToggle(option.key)}>
                <span className="filters-check">{checked && <CheckIcon size={12} />}</span>
                <span className="truncate">{option.label}</span>
                <span className="count-badge">{option.count}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
