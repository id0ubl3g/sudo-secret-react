import { useState } from 'react'

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')
}

const FALLBACK_COLORS = ['blue', 'red', 'yellow', 'green']

function colorFor(name: string): string {
  let hash = 0

  for (const char of name) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  }

  return FALLBACK_COLORS[hash % FALLBACK_COLORS.length]
}

type AvatarProps = { name: string; pictureUrl?: string | null; size?: number; online?: boolean }

export default function Avatar({ name, pictureUrl, size = 32, online }: AvatarProps) {
  const [failed, setFailed] = useState(false)

  const image = !pictureUrl || failed
    ? <span className={`avatar avatar-fallback avatar-${colorFor(name)}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}>{initials(name)}</span>
    : <img className="avatar" src={pictureUrl} alt="" width={size} height={size} referrerPolicy="no-referrer" onError={() => setFailed(true)} />

  if (online === undefined) {
    return image
  }

  return (
    <span className="avatar-wrap">
      {image}
      {online && <span className="presence-dot" aria-label="Online" />}
    </span>
  )
}
