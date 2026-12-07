export type Role = 'admin' | 'editor' | 'viewer'

export type Access = 'all' | 'credentials' | 'envs'

export type Organization = {
  id: string
  name: string
  slug: string
}

export type User = {
  id: string
  name: string
  email: string
  picture_url: string | null
  role: Role
  access: Access
  status: 'active' | 'pending' | 'disabled'
  google_linked: boolean
  created_at: string
  updated_at: string
  last_login_at: string | null
  access_attempts: number
  online?: boolean
  last_seen_at?: number | null
  organization: Organization
}

export type Profile = User & {
  permissions: string[]
}

export type Credential = {
  id: string
  company: string
  service: string
  email: string
  created_at: string
  updated_at: string
  created_by: string
  created_by_name: string | null
  updated_by: string | null
  updated_by_name: string | null
  secret_updated_at: string
  secret_updated_by: string
  secret_updated_by_name: string | null
}

export type CredentialInput = {
  company: string
  service: string
  email: string
  secret: string
}

export type FieldOption = {
  value: string
  count: number
}

export type CredentialOptions = {
  company: FieldOption[]
  service: FieldOption[]
}

export type ActivityEntry = {
  action: string
  changed_fields: string[]
  created_at: string
  user_name: string | null
  user_email: string | null
  previous_version_id: string | null
  previous_set_at: string | null
  previous_set_by_name: string | null
  initial_version_id: string | null
  field_changes: Record<string, { from: string | null; to: string | null }> | null
  initial_values: Record<string, string | null> | null
}

export type EnvFile = {
  id: string
  project: string
  environment: string
  variables: string[]
  created_at: string
  updated_at: string
  created_by: string
  created_by_name: string | null
  updated_by: string | null
  updated_by_name: string | null
  content_updated_at: string
  content_updated_by: string
  content_updated_by_name: string | null
}

export type EnvFileInput = {
  project: string
  environment: string
  content: string
}

export type EnvOptions = {
  project: FieldOption[]
  environment: FieldOption[]
}

export type EnvVariablesDiff = {
  added?: string[]
  removed?: string[]
  changed?: string[]
}

export type EnvActivityEntry = Omit<ActivityEntry, 'initial_values'> & {
  initial_values: Record<string, string> | null
  variables: EnvVariablesDiff | null
}

export type AuthResponse = {
  message: string
  access_token: string
  expires_in: number
  user: Profile
}

export type ActivityCounters = {
  views: number
  copies: number
  deletes: number
  changes: number
}

export type AuditSummary = {
  period: { days: number; from: string; to: string; timezone: string }
  totals: ActivityCounters & { active_users: number; accessed_credentials: number }
  by_user: (ActivityCounters & { user_id: string; name: string; email: string; picture_url: string | null; status: User['status']; credentials: number; last_at: string })[]
  by_credential: (ActivityCounters & { credential_id: string; company: string; service: string; deleted: boolean; users: number; last_at: string })[]
  by_hour: { hour: number; views: number; copies: number }[]
  by_day: (ActivityCounters & { day: string })[]
}

export type AuditEvent = {
  id: number
  action: string
  created_at: string
  ip_address: string | null
  user_agent: string | null
  user_id: string | null
  user_name: string | null
  user_email: string | null
  user_picture_url: string | null
  credential_id: string | null
  company: string | null
  service: string | null
  credential_deleted: boolean | null
  env_file_id: string | null
  project: string | null
  environment: string | null
  env_file_deleted: boolean | null
}

export type AuditPeriod = { days: number; from: string; to: string; timezone: string }

export type ControlUser = ActivityCounters & {
  user_id: string
  name: string
  email: string
  picture_url: string | null
  role: Role
  status: User['status']
  last_login_at: string | null
  logins: number
  failed_logins: number
  last_at: string | null
}

export type ControlUserDetail = {
  period: AuditPeriod
  profile: { user_id: string; name: string; email: string; picture_url: string | null; role: Role; status: User['status']; created_at: string; last_login_at: string | null }
  totals: ActivityCounters & { logins: number; failed_logins: number; credentials: number; ips: number; first_login_at: string | null; last_login_at: string | null; last_at: string | null }
  devices: { ip_address: string; user_agent: string | null; events: number; logins: number; first_at: string; last_at: string }[]
  by_hour: { hour: number; logins: number; accesses: number }[]
  credentials: { credential_id: string; company: string; service: string; deleted: boolean; views: number; copies: number; last_at: string }[]
}

export type ControlEvent = AuditEvent & {
  changed_fields: string[]
  metadata: Record<string, unknown>
  target_user_id: string | null
  target_user_name: string | null
}
