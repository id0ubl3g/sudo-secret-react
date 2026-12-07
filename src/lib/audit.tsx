import { isValidElement, type ReactNode } from 'react'
import { ACCESS_LABELS, DENIAL_REASONS, FIELD_LABELS, ROLE_LABELS } from './format'
import type { ControlEvent } from '../types'

const numberFormatter = new Intl.NumberFormat('pt-BR')

function credentialName(event: ControlEvent): ReactNode {
  if (!event.company) {
    return 'uma credencial'
  }

  return (
    <>
      <strong>{event.company} · {event.service}</strong>
      {event.credential_deleted && <span className="disabled-tag">Excluída</span>}
    </>
  )
}

function envName(event: ControlEvent): ReactNode {
  if (!event.project) {
    return 'um .env'
  }

  return (
    <>
      <strong>.env de {event.project} · {event.environment}</strong>
      {event.env_file_deleted && <span className="disabled-tag">Excluído</span>}
    </>
  )
}

export function eventTone(action: string): string {
  if (action.startsWith('credential.view') || action.startsWith('env.view')) return 'is-view'
  if (action.startsWith('credential.copy') || action.startsWith('env.copy') || action === 'env.download') return 'is-copy'
  if (action === 'credential.delete' || action === 'env.delete' || action === 'user.disable' || action === 'user.reject') return 'is-delete'
  if (action === 'auth.login' || action === 'auth.logout') return 'is-login'
  if (action === 'auth.login_denied' || action === 'account.access_attempt') return 'is-failed'
  if (action.startsWith('credential.') || action.startsWith('env.')) return 'is-change'
  return 'is-admin'
}

export function describeEvent(event: ControlEvent): ReactNode {
  const target = <strong>{event.target_user_name ?? 'um usuário'}</strong>
  const metadata = event.metadata ?? {}
  const fields = event.changed_fields.filter((field) => field !== 'deleted_at').map((field) => FIELD_LABELS[field] ?? field).join(', ')

  switch (event.action) {
    case 'credential.view': return <>visualizou a senha de {credentialName(event)}</>
    case 'credential.copy': return <>copiou a senha de {credentialName(event)}</>
    case 'credential.view_previous': return <>visualizou uma senha anterior de {credentialName(event)}</>
    case 'credential.copy_previous': return <>copiou uma senha anterior de {credentialName(event)}</>
    case 'credential.create': return <>criou {credentialName(event)}</>
    case 'credential.update': return <>alterou {credentialName(event)}{fields && <span className="text-secondary"> ({fields})</span>}</>
    case 'credential.delete': return <>excluiu {credentialName(event)}</>
    case 'env.view': return <>visualizou {envName(event)}</>
    case 'env.copy': return <>copiou {envName(event)}</>
    case 'env.download': return <>baixou {envName(event)}</>
    case 'env.view_previous': return <>visualizou uma versão anterior de {envName(event)}</>
    case 'env.copy_previous': return <>copiou uma versão anterior de {envName(event)}</>
    case 'env.create': return <>criou {envName(event)}</>
    case 'env.update': return <>alterou {envName(event)}{fields && <span className="text-secondary"> ({fields})</span>}</>
    case 'env.delete': return <>excluiu {envName(event)}</>
    case 'auth.login': return <>entrou no sistema</>
    case 'auth.logout': return <>saiu do sistema</>
    case 'auth.login_denied': return <>teve o login negado<span className="text-secondary"> ({DENIAL_REASONS[String(metadata.reason)] ?? String(metadata.reason ?? 'sem motivo')})</span></>
    case 'account.access_attempt': return <>tentou entrar enquanto aguardava aprovação</>
    case 'account.access_requested': return <>solicitou acesso</>
    case 'account.google_linked': return <>vinculou a conta Google</>
    case 'account.email_changed': return <>teve o e-mail atualizado pelo Google</>
    case 'user.approve': return <>aprovou {target} como {ROLE_LABELS[String(metadata.role)] ?? String(metadata.role ?? '')}{metadata.access && metadata.access !== 'all' && <span className="text-secondary"> ({ACCESS_LABELS[String(metadata.access)]?.toLowerCase()})</span>}</>
    case 'user.reject': return <>recusou o acesso de {target}</>
    case 'user.update': return <>alterou {target}{fields && <span className="text-secondary"> ({fields})</span>}</>
    case 'user.disable': return <>desativou {target}</>
    case 'user.enable': return <>reativou {target}</>
    case 'user.sessions_revoked': return <>encerrou as sessões de {target}</>
    case 'organization.bootstrap': return <>configurou a organização</>
    case 'audit.export': return <>exportou a auditoria<span className="text-secondary"> ({numberFormatter.format(Number(metadata.rows ?? 0))} eventos)</span></>
    default: return event.action
  }
}

function plainText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return ''
  }

  if (typeof node === 'string' || typeof node === 'number') {
    return String(node)
  }

  if (Array.isArray(node)) {
    return node.map(plainText).join('')
  }

  if (isValidElement<{ children?: ReactNode }>(node)) {
    return plainText(node.props.children)
  }

  return ''
}

export function describeEventText(event: ControlEvent): string {
  return plainText(describeEvent(event)).replace(/\s+/g, ' ').trim()
}
