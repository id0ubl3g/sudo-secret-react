const dateFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function formatDate(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return '—'
  }

  const date = typeof value === 'number' ? new Date(value * 1000) : new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : dateFormatter.format(date)
}

const relativeFormatter = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })

export function formatRelative(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return 'nunca'
  }

  const date = typeof value === 'number' ? new Date(value * 1000) : new Date(value)
  const seconds = Math.round((date.getTime() - Date.now()) / 1000)
  const units: [Intl.RelativeTimeFormatUnit, number][] = [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60]]

  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) {
      return relativeFormatter.format(Math.round(seconds / size), unit)
    }
  }

  return 'agora'
}

export const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  editor: 'Editor',
  viewer: 'Leitor'
}

export const ACCESS_LABELS: Record<string, string> = {
  all: 'Credenciais e envs',
  credentials: 'Só credenciais',
  envs: 'Só envs'
}

export const ACTION_LABELS: Record<string, string> = {
  'auth.login': 'Login',
  'auth.logout': 'Logout',
  'auth.login_denied': 'Login negado',
  'auth.login_rejected': 'Token rejeitado',
  'account.google_linked': 'Conta Google vinculada',
  'account.email_changed': 'E-mail atualizado',
  'account.access_requested': 'Solicitou acesso',
  'account.access_attempt': 'Tentou entrar',
  'user.approve': 'Acesso aprovado',
  'user.reject': 'Acesso recusado',
  'user.update': 'Usuário alterado',
  'user.disable': 'Usuário desativado',
  'user.enable': 'Usuário reativado',
  'user.sessions_revoked': 'Sessões do usuário revogadas',
  'organization.bootstrap': 'Organização criada',
  'credential.create': 'Credencial criada',
  'credential.update': 'Credencial alterada',
  'credential.delete': 'Credencial excluída',
  'credential.view': 'Senha visualizada',
  'credential.copy': 'Senha copiada',
  'credential.view_previous': 'Senha anterior visualizada',
  'credential.copy_previous': 'Senha anterior copiada',
  'env.create': '.env criado',
  'env.update': '.env alterado',
  'env.delete': '.env excluído',
  'env.view': '.env visualizado',
  'env.copy': '.env copiado',
  'env.download': '.env baixado',
  'env.view_previous': 'Versão anterior do .env visualizada',
  'env.copy_previous': 'Versão anterior do .env copiada',
  'audit.export': 'Auditoria exportada'
}

export const FIELD_LABELS: Record<string, string> = {
  company: 'empresa',
  service: 'serviço',
  email: 'e-mail',
  secret: 'senha',
  deleted_at: 'exclusão',
  project: 'projeto',
  environment: 'ambiente',
  content: 'variáveis',
  role: 'perfil',
  access: 'acesso'
}

export const DENIAL_REASONS: Record<string, string> = {
  access_requested: 'acesso solicitado',
  approval_pending: 'aguardando aprovação',
  account_disabled: 'conta desativada',
  account_not_registered: 'conta não cadastrada',
  domain_not_authorized: 'domínio não autorizado',
  hosted_domain_mismatch: 'domínio do Google diferente',
  email_conflict: 'e-mail em conflito',
  email_not_verified: 'e-mail não verificado',
  organization_disabled: 'organização desativada'
}

export function describeDevice(userAgent: string | null | undefined): string {
  if (!userAgent) {
    return 'Dispositivo desconhecido'
  }

  const browser = [['Edg/', 'Edge'], ['OPR/', 'Opera'], ['Firefox/', 'Firefox'], ['Chrome/', 'Chrome'], ['Safari/', 'Safari']].find(([token]) => userAgent.includes(token))?.[1]
  const system = [['Windows', 'Windows'], ['Android', 'Android'], ['iPhone', 'iPhone'], ['iPad', 'iPad'], ['Mac OS', 'macOS'], ['Linux', 'Linux']].find(([token]) => userAgent.includes(token))?.[1]

  return [browser, system].filter(Boolean).join(' · ') || userAgent.slice(0, 40)
}
