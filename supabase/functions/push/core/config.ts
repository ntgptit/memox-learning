export interface ServiceAccount {
  projectId: string
  clientEmail: string
  privateKey: string
}

export interface VapidConfig {
  publicKey: string
  privateKey: string
  subject: string
}

/** Each channel is set up on its own; null means its devices are skipped and kept. */
export interface PushConfig {
  /** Shared secret the database webhook sends as a bearer token. */
  webhookSecret: string
  vapid: VapidConfig | null
  fcm: ServiceAccount | null
}

export class ConfigError extends Error {
  readonly problems: string[]

  constructor(problems: string[]) {
    super(`The push function is not configured: ${problems.join('; ')}`)
    this.name = 'ConfigError'
    this.problems = problems
  }
}

type Env = (name: string) => string | undefined

function parseServiceAccount(raw: string): ServiceAccount | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const { project_id: projectId, client_email: clientEmail, private_key: privateKey } = parsed
    if (typeof projectId !== 'string' || typeof clientEmail !== 'string' || typeof privateKey !== 'string') return null
    return { projectId, clientEmail, privateKey }
  } catch {
    return null
  }
}

const VAPID_NAMES = ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'] as const

/** Reads the Edge Function secrets, reporting every problem at once. Never prints a value. */
export function readConfig(env: Env): PushConfig {
  const problems: string[] = []
  const read = (name: string): string => env(name)?.trim() ?? ''
  const webhookSecret = read('PUSH_WEBHOOK_SECRET')
  if (webhookSecret === '') problems.push('PUSH_WEBHOOK_SECRET is missing')

  const [publicKey, privateKey, subject] = VAPID_NAMES.map(read) as [string, string, string]
  const vapidGiven = publicKey !== '' || privateKey !== '' || subject !== ''
  if (vapidGiven) VAPID_NAMES.forEach((name, index) => [publicKey, privateKey, subject][index] === '' && problems.push(`${name} is missing`))
  if (subject !== '' && !/^(mailto:|https:\/\/)\S+$/.test(subject)) problems.push('VAPID_SUBJECT must start with mailto: or https://')

  const rawAccount = read('FCM_SERVICE_ACCOUNT_JSON')
  const fcm = rawAccount === '' ? null : parseServiceAccount(rawAccount)
  if (rawAccount !== '' && fcm === null) problems.push('FCM_SERVICE_ACCOUNT_JSON must be the service account key JSON (project_id, client_email, private_key)')

  if (!vapidGiven && rawAccount === '') problems.push('no push channel: set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT or FCM_SERVICE_ACCOUNT_JSON')
  if (problems.length > 0) throw new ConfigError(problems)
  return { webhookSecret, vapid: vapidGiven ? { publicKey, privateKey, subject } : null, fcm }
}
