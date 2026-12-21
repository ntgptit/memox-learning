export interface ClassInviteConfig {
  /** Origins that may call the function from a browser. */
  allowedOrigins: string[]
  /** Where the invitation e-mail sends the person (the app's auth callback), https. */
  inviteRedirectUrl: string
}

export class ConfigError extends Error {
  readonly problems: string[]

  constructor(problems: string[]) {
    super(`The class-invite function is not configured: ${problems.join('; ')}`)
    this.name = 'ConfigError'
    this.problems = problems
  }
}

type Env = (name: string) => string | undefined

/** Reads the settings from the environment (Edge Function secrets), reporting every problem at once. Never prints a value. */
export function readConfig(env: Env): ClassInviteConfig {
  const problems: string[] = []
  const allowedOrigins = (env('CLASS_INVITE_ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin !== '')
  if (allowedOrigins.length === 0) problems.push('CLASS_INVITE_ALLOWED_ORIGINS is missing')
  if (allowedOrigins.includes('*')) problems.push('CLASS_INVITE_ALLOWED_ORIGINS must list origins, not *')
  const inviteRedirectUrl = env('INVITE_REDIRECT_URL')?.trim() ?? ''
  if (inviteRedirectUrl === '') problems.push('INVITE_REDIRECT_URL is missing')
  else if (!/^https:\/\/[^/\s]+(\/[^\s]*)?$/.test(inviteRedirectUrl)) problems.push('INVITE_REDIRECT_URL must be an https URL')
  if (problems.length > 0) throw new ConfigError(problems)
  return { allowedOrigins, inviteRedirectUrl }
}
