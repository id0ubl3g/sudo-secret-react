export type EnvLine =
  | { kind: 'blank' }
  | { kind: 'comment'; value: string }
  | { kind: 'variable'; prefix: string; key: string; separator: string; value: string }
  | { kind: 'text'; value: string }

const LINE_PATTERN = /^(\s*(?:export\s+)?)([A-Za-z_][A-Za-z0-9_.-]*)(\s*=\s*)(.*)$/

export function parseEnvLines(content: string): EnvLine[] {
  const rows = content.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n')
  const lines: EnvLine[] = []
  let quote: string | null = null

  for (const row of rows) {
    if (quote) {
      lines.push({ kind: 'text', value: row })

      if (row.trimEnd().endsWith(quote)) {
        quote = null
      }

      continue
    }

    if (!row.trim()) {
      lines.push({ kind: 'blank' })
      continue
    }

    if (row.trimStart().startsWith('#')) {
      lines.push({ kind: 'comment', value: row })
      continue
    }

    const match = row.match(LINE_PATTERN)

    if (!match) {
      lines.push({ kind: 'text', value: row })
      continue
    }

    const [, prefix, key, separator, value] = match
    const opening = value.trim().charAt(0)

    if ((opening === '"' || opening === "'") && (value.trim().length === 1 || !value.trimEnd().endsWith(opening))) {
      quote = opening
    }

    lines.push({ kind: 'variable', prefix, key, separator, value })
  }

  return lines
}

export function maskedLines(variables: string[]): EnvLine[] {
  return variables.map((key) => ({ kind: 'variable', prefix: '', key, separator: '=', value: '' }))
}

export const ENV_FILE_NAME = '.env'

export function projectSlug(project: string): string {
  return project.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'projeto'
}
