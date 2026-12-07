import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { maskedLines, parseEnvLines, type EnvLine } from '../lib/env'
import { FRAME_MS, MASK, REVEAL_TIMEOUT_MS, RevealTimer, SCRAMBLE_MS, randomGlyph } from './SecretSpotlight'
import { KeyIcon } from './icons'

const TYPE_MS = 70
const DECRYPT_MS = 1100
const SUDO = 'sudo '
const MASK_TEXT = MASK.repeat(10)

type Phase = 'masked' | 'typing' | 'decrypting' | 'visible' | 'encrypting'

type EnvTerminalProps = {
  title: string
  prompt: string
  fileName: string
  variables: string[]
  resetKey: string
  canReveal: boolean
  load: () => Promise<string>
  autoReveal?: boolean
  onError?: (error: Error) => void
  onSealed?: () => void
}

function secretText(line: EnvLine): string {
  return line.kind === 'blank' ? '' : line.value
}

function isSpace(character: string): boolean {
  return character === ' ' || character === '\t'
}

function scramble(lines: EnvLine[], direction: 'decrypt' | 'encrypt', duration: number, onFrame: (values: string[]) => void, onDone: () => void): () => void {
  const texts = lines.map((line) => Array.from(secretText(line)))
  const total = Math.max(1, texts.reduce((sum, characters) => sum + characters.length, 0))
  let offset = 0
  const locks = texts.map((characters) => {
    const line = characters.map((_, index) => 0.25 + ((offset + index) / total) * 0.55 + Math.random() * 0.2)
    offset += characters.length
    return line
  })
  const sealed = texts.map((characters) => characters.map((character) => (isSpace(character) ? character : MASK)).join(''))
  let startedAt = 0
  let lastFrame = 0
  let frame = 0

  function step(time: number) {
    if (!startedAt) {
      startedAt = time
    }

    const progress = (time - startedAt) / duration

    if (progress >= 1) {
      onFrame(direction === 'decrypt' ? texts.map((characters) => characters.join('')) : sealed)
      onDone()
      return
    }

    if (time - lastFrame >= FRAME_MS) {
      lastFrame = time
      onFrame(texts.map((characters, lineIndex) => characters.map((character, index) => {
        if (isSpace(character)) {
          return character
        }

        const lock = locks[lineIndex][index]

        if (direction === 'decrypt') {
          return progress >= lock ? character : progress >= lock - 0.45 ? randomGlyph() : MASK
        }

        return progress >= lock ? MASK : progress >= lock - 0.6 ? randomGlyph() : character
      }).join('')))
    }

    frame = requestAnimationFrame(step)
  }

  frame = requestAnimationFrame(step)
  return () => cancelAnimationFrame(frame)
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export default function EnvTerminal({ title, prompt, fileName, variables, resetKey, canReveal, load, autoReveal, onError, onSealed }: EnvTerminalProps) {
  const [phase, setPhase] = useState<Phase>('masked')
  const [lines, setLinesState] = useState<EnvLine[]>([])
  const linesRef = useRef<EnvLine[]>([])
  const [values, setValues] = useState<string[]>([])
  const [typed, setTyped] = useState(0)
  const [expiresAt, setExpiresAt] = useState(0)
  const cancels = useRef<(() => void)[]>([])
  const body = useRef<HTMLDivElement>(null)
  const phaseRef = useRef<Phase>('masked')
  const callbacks = useRef({ load, onError, onSealed })
  callbacks.current = { load, onError, onSealed }

  const setLines = useCallback((next: EnvLine[]) => {
    linesRef.current = next
    setLinesState(next)
  }, [])

  const changePhase = useCallback((next: Phase) => {
    phaseRef.current = next
    setPhase(next)
  }, [])

  const stopAll = useCallback(() => {
    cancels.current.forEach((cancel) => cancel())
    cancels.current = []
  }, [])

  const later = useCallback((callback: () => void, delay: number) => {
    const timer = setTimeout(callback, delay)
    cancels.current.push(() => clearTimeout(timer))
  }, [])

  const finishSeal = useCallback(() => {
    stopAll()
    setLines([])
    setValues([])
    setTyped(0)
    changePhase('masked')
    callbacks.current.onSealed?.()
  }, [stopAll, changePhase, setLines])

  const seal = useCallback(() => {
    if (phaseRef.current !== 'visible') {
      return
    }

    stopAll()
    changePhase('encrypting')

    if (prefersReducedMotion()) {
      finishSeal()
      return
    }

    cancels.current.push(scramble(linesRef.current, 'encrypt', SCRAMBLE_MS, setValues, () => later(finishSeal, 250)))
  }, [stopAll, changePhase, finishSeal, later])

  const reveal = useCallback(() => {
    if (phaseRef.current !== 'masked' || !canReveal) {
      return
    }

    stopAll()
    changePhase('typing')
    setTyped(0)

    const reduced = prefersReducedMotion()
    let active = true
    cancels.current.push(() => {
      active = false
    })

    const typing = new Promise<void>((resolve) => {
      if (reduced) {
        setTyped(SUDO.length)
        resolve()
        return
      }

      Array.from(SUDO).forEach((_, index) => later(() => {
        setTyped(index + 1)

        if (index === SUDO.length - 1) {
          later(resolve, 160)
        }
      }, TYPE_MS * (index + 1)))
    })

    Promise.all([callbacks.current.load(), typing])
      .then(([content]) => {
        if (!active) {
          return
        }

        const parsed = parseEnvLines(content)
        setLines(parsed)
        body.current?.scrollTo({ top: 0 })

        function show() {
          changePhase('visible')
          const until = Date.now() + REVEAL_TIMEOUT_MS
          setExpiresAt(until)
          later(seal, REVEAL_TIMEOUT_MS)
        }

        if (reduced) {
          setValues(parsed.map(secretText))
          show()
          return
        }

        changePhase('decrypting')
        cancels.current.push(scramble(parsed, 'decrypt', DECRYPT_MS, setValues, show))
      })
      .catch((caught) => {
        if (!active) {
          return
        }

        stopAll()
        setTyped(0)
        changePhase('masked')
        callbacks.current.onError?.(caught as Error)
      })
  }, [canReveal, stopAll, changePhase, later, seal, setLines])

  useEffect(() => {
    stopAll()
    setLines([])
    setValues([])
    setTyped(0)
    changePhase('masked')
  }, [resetKey, stopAll, changePhase, setLines])

  useEffect(() => stopAll, [stopAll])

  useEffect(() => {
    if (autoReveal) {
      reveal()
    }
  }, [autoReveal, reveal])

  useEffect(() => {
    if (phase !== 'visible') {
      return
    }

    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopImmediatePropagation()
        seal()
      }
    }

    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [phase, seal])

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' && phase === 'masked') {
      event.preventDefault()
      reveal()
    }
  }

  const unlocked = phase === 'decrypting' || phase === 'visible' || phase === 'encrypting'
  const output = unlocked ? lines : maskedLines(variables)
  const command = `${SUDO.slice(0, typed)}cat ${fileName}`

  return (
    <div className={`terminal is-${phase}`}>
      <header className="terminal-bar">
        <span className="terminal-status">
          {phase === 'visible' && (
            <>
              <RevealTimer expiresAt={expiresAt} size={22} stroke={2} />
              <button className="terminal-chip" onClick={seal}>Ocultar</button>
            </>
          )}
          {phase === 'encrypting' && <span className="terminal-lock"><KeyIcon size={14} />Criptografando…</span>}
          {phase === 'decrypting' && <span className="terminal-lock"><KeyIcon size={14} />Descriptografando…</span>}
          {(phase === 'masked' || phase === 'typing') && <span className="terminal-lock is-idle"><KeyIcon size={14} />Criptografado</span>}
        </span>
        <span className="terminal-title truncate">{prompt}: {title}</span>
        <span className="terminal-controls" aria-hidden="true">
          <i className="is-minimize" />
          <i className="is-maximize" />
          <i className="is-close" />
        </span>
      </header>
      <div ref={body} className="terminal-body" tabIndex={0} onKeyDown={onKeyDown} aria-label={`Conteúdo de ${fileName}`}>
        <div className="terminal-line">
          <span className="terminal-prompt">{prompt}</span>
          <span className="terminal-path">:{title}$</span>
          <span className="terminal-command">{typed > 0 && <span className="terminal-sudo">{SUDO.slice(0, typed)}</span>}{command.slice(typed)}</span>
          {phase === 'typing' && <span className="terminal-cursor" aria-hidden="true" />}
        </div>
        <div className="terminal-output" aria-live="off">
          {output.map((line, index) => (
            <TerminalRow key={index} line={line} value={unlocked ? values[index] ?? MASK_TEXT : MASK_TEXT} />
          ))}
          {!unlocked && variables.length === 0 && <div className="terminal-row terminal-comment"># (vazio)</div>}
        </div>
        <div className="terminal-line is-sticky">
          <span className="terminal-prompt">{prompt}</span>
          <span className="terminal-path">:{title}$</span>
          {phase === 'masked' && canReveal ? (
            <button className="terminal-suggestion" onClick={reveal} title="Descriptografar por 20 segundos">
              <span>sudo cat {fileName}</span>
              <kbd>Enter ↵</kbd>
            </button>
          ) : (
            phase !== 'typing' && <span className="terminal-cursor" aria-hidden="true" />
          )}
          {phase === 'masked' && !canReveal && <span className="terminal-denied">sem permissão para descriptografar</span>}
        </div>
      </div>
    </div>
  )
}

function TerminalRow({ line, value }: { line: EnvLine; value: string }) {
  if (line.kind === 'blank') {
    return <div className="terminal-row">&nbsp;</div>
  }

  if (line.kind === 'comment') {
    return <div className="terminal-row terminal-comment">{value}</div>
  }

  if (line.kind === 'text') {
    return <div className="terminal-row terminal-value">{value}</div>
  }

  return (
    <div className="terminal-row">
      {line.prefix && <span className="terminal-export">{line.prefix}</span>}
      <span className="terminal-key">{line.key}</span>
      <span className="terminal-equals">{line.separator}</span>
      <span className="terminal-value">{value}</span>
    </div>
  )
}
