import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { FieldOption } from '../types'

type ComboboxProps = {
  value: string
  onChange: (value: string) => void
  options: FieldOption[]
  placeholder?: string
  maxLength?: number
  required?: boolean
  autoFocus?: boolean
}

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR').trim()
}

export default function Combobox({ value, onChange, options, placeholder, maxLength, required, autoFocus }: ComboboxProps) {
  const listId = useId()
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [filtering, setFiltering] = useState(false)
  const [highlight, setHighlight] = useState(-1)
  const [position, setPosition] = useState<{ left: number; top: number; width: number } | null>(null)

  const matches = useMemo(() => {
    const query = normalize(value)

    if (!filtering || !query) {
      return options
    }

    return options.filter((option) => normalize(option.value).includes(query))
  }, [options, value, filtering])

  const visible = open && matches.length > 0

  useLayoutEffect(() => {
    if (!visible) {
      return
    }

    function place() {
      const rect = input.current?.getBoundingClientRect()

      if (rect) {
        setPosition({ left: rect.left, top: rect.bottom + 4, width: rect.width })
      }
    }

    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)

    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [visible])

  useEffect(() => {
    if (!visible || highlight < 0) {
      return
    }

    document.getElementById(`${listId}-${highlight}`)?.scrollIntoView({ block: 'nearest' })
  }, [visible, highlight, listId])

  function show() {
    setFiltering(false)
    setHighlight(-1)
    setOpen(true)
  }

  function select(option: FieldOption) {
    onChange(option.value)
    setOpen(false)
    setFiltering(false)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()

      if (!open) {
        show()
        return
      }

      const step = event.key === 'ArrowDown' ? 1 : -1
      setHighlight((current) => (current + step + matches.length) % matches.length)
    } else if (event.key === 'Enter' && visible && highlight >= 0) {
      event.preventDefault()
      select(matches[highlight])
    } else if (event.key === 'Escape' && visible) {
      event.preventDefault()
      event.nativeEvent.stopImmediatePropagation()
      setOpen(false)
    } else if (event.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <div className="combobox">
      <input
        ref={input}
        role="combobox"
        aria-expanded={visible}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={visible && highlight >= 0 ? `${listId}-${highlight}` : undefined}
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        required={required}
        autoFocus={autoFocus}
        onFocus={show}
        onClick={() => !open && show()}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        onChange={(event) => {
          onChange(event.target.value)
          setFiltering(true)
          setHighlight(-1)
          setOpen(true)
        }}
      />
      {visible && position && (
        <ul id={listId} className="combobox-list" role="listbox" style={{ left: position.left, top: position.top, width: position.width }}>
          {matches.map((option, index) => (
            <li
              key={option.value}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === highlight}
              className={[index === highlight ? 'is-highlighted' : '', normalize(option.value) === normalize(value) ? 'is-current' : ''].join(' ')}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setHighlight(index)}
              onClick={() => select(option)}
            >
              <span className="truncate">{option.value}</span>
              <span className="count-badge">{option.count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
