import { useCallback, useEffect, useRef, useState } from 'react'
import { CloseIcon, CopyIcon, KeyIcon } from './icons'

export const REVEAL_TIMEOUT_MS = 20000
export const SCRAMBLE_MS = 1300
const SETTLE_MS = 450
export const FRAME_MS = 45
export const SPOTLIGHT_LIFETIME_MS = REVEAL_TIMEOUT_MS + SCRAMBLE_MS + SETTLE_MS + 250
export const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*+=?<>/\\{}[]~^'
export const MASK = '•'

type Phase = 'visible' | 'encrypting' | 'sealed'

type SecretSpotlightProps = {
  title: string
  subtitle?: string
  secret: string
  expiresAt: number
  onCopy: () => void
  onClose: () => void
}

export function randomGlyph(): string {
  return GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
}

function useEncryption(secret: string, expiresAt: number, onDone: () => void) {
  const [phase, setPhase] = useState<Phase>('visible')
  const [display, setDisplay] = useState(secret)
  const done = useRef(onDone)
  const started = useRef(false)
  const frame = useRef(0)
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  done.current = onDone

  const seal = useCallback(() => {
    if (started.current) {
      return
    }

    started.current = true

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      done.current()
      return
    }

    const characters = Array.from(secret)
    const locks = characters.map((_, index) => 0.35 + (index / Math.max(1, characters.length)) * 0.5 + Math.random() * 0.15)
    let startedAt = 0
    let lastFrame = 0

    function step(time: number) {
      if (!startedAt) {
        startedAt = time
      }

      const progress = (time - startedAt) / SCRAMBLE_MS

      if (progress >= 1) {
        setDisplay(MASK.repeat(characters.length))
        setPhase('sealed')
        settle.current = setTimeout(() => done.current(), SETTLE_MS)
        return
      }

      if (time - lastFrame >= FRAME_MS) {
        lastFrame = time
        setDisplay(characters.map((character, index) => {
          if (progress >= locks[index]) {
            return MASK
          }

          return progress >= locks[index] - 0.7 || character === ' ' ? randomGlyph() : character
        }).join(''))
      }

      frame.current = requestAnimationFrame(step)
    }

    setDisplay(secret)
    setPhase('encrypting')
    frame.current = requestAnimationFrame(step)
  }, [secret])

  useEffect(() => {
    started.current = false
    setPhase('visible')
    setDisplay(secret)

    const expiry = setTimeout(seal, Math.max(0, expiresAt - Date.now()))

    return () => {
      clearTimeout(expiry)
      clearTimeout(settle.current)
      cancelAnimationFrame(frame.current)
    }
  }, [secret, expiresAt, seal])

  return { phase, display, seal }
}

export default function SecretSpotlight({ title, subtitle, secret, expiresAt, onCopy, onClose }: SecretSpotlightProps) {
  const closeButton = useRef<HTMLButtonElement>(null)
  const { phase, display, seal } = useEncryption(secret, expiresAt, onClose)
  const locked = phase !== 'visible'

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    closeButton.current?.focus()

    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopImmediatePropagation()
        seal()
      }
    }

    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      previous?.focus()
    }
  }, [seal])

  return (
    <div className={`spotlight-backdrop is-${phase}`} onMouseDown={seal}>
      <div className="spotlight" role="dialog" aria-modal="true" aria-label={`Senha de ${title}`} onMouseDown={(event) => event.stopPropagation()}>
        <header className="spotlight-header">
          <div className="spotlight-heading">
            <h2>{title}</h2>
            {subtitle && <span className="text-secondary text-sm">{subtitle}</span>}
          </div>
          <button className="icon-btn" onClick={seal} aria-label="Fechar" disabled={locked}><CloseIcon /></button>
        </header>
        <code className="spotlight-secret">{locked ? display : secret}</code>
        <footer className="spotlight-footer">
          <span className="spotlight-countdown">
            {locked ? (
              <span className="spotlight-lock"><KeyIcon size={18} /></span>
            ) : (
              <RevealTimer expiresAt={expiresAt} size={36} stroke={3} />
            )}
            <span className="text-secondary text-sm">{phase === 'visible' ? 'Oculta automaticamente' : phase === 'encrypting' ? 'Criptografando…' : 'Senha protegida'}</span>
          </span>
          <div className="spotlight-actions">
            <button className="btn btn-secondary" onClick={onCopy} disabled={locked}><CopyIcon size={16} />Copiar</button>
            <button ref={closeButton} className="btn btn-primary" onClick={seal} disabled={locked}>Fechar</button>
          </div>
        </footer>
      </div>
    </div>
  )
}

export function RevealTimer({ expiresAt, size, stroke }: { expiresAt: number; size: number; stroke: number }) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let frame = 0

    function tick() {
      setNow(Date.now())
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  const radius = size / 2 - stroke
  const circumference = 2 * Math.PI * radius
  const remaining = Math.max(0, expiresAt - now)
  const fraction = remaining / REVEAL_TIMEOUT_MS
  const seconds = Math.ceil(remaining / 1000)
  const center = size / 2

  return (
    <span className={seconds <= 5 ? 'reveal-timer is-ending' : 'reveal-timer'} style={{ width: size, height: size }} role="timer" aria-label={`Visível por mais ${seconds} segundos`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="reveal-track" cx={center} cy={center} r={radius} strokeWidth={stroke} />
        <circle
          className="reveal-progress"
          cx={center}
          cy={center}
          r={radius}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          transform={`rotate(-90 ${center} ${center})`}
        />
      </svg>
      <span className="reveal-seconds">{seconds}</span>
    </span>
  )
}
