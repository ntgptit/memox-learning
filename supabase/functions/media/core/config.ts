export interface MediaConfig {
  accountId: string
  accessKeyId: string
  secretAccessKey: string
  draftBucket: string
  publicBucket: string
  /** Private bucket of the stories' reading documents (stories-editions.md ED16). */
  editionsBucket: string
  /** The custom domain of the public bucket, https, no trailing slash. */
  publicBaseUrl: string
  /** Origins that may call the function from a browser. */
  allowedOrigins: string[]
  /** How long an upload URL works. */
  uploadTtlSeconds: number
  /** How long a download URL works. */
  readTtlSeconds: number
  /** Lets a scheduler call "cleanup" without a user. Null disables that path. */
  cleanupSecret: string | null
  /** Needed to purge the CDN when a public file is unpublished; without it the CDN's cache lifetime is the delay. */
  cdnPurge: { zoneId: string; apiToken: string } | null
}

export class ConfigError extends Error {
  readonly problems: string[]

  constructor(problems: string[]) {
    super(`The media function is not configured: ${problems.join('; ')}`)
    this.name = 'ConfigError'
    this.problems = problems
  }
}

type Env = (name: string) => string | undefined

/** Reads the settings from the environment (Edge Function secrets), reporting every problem at once. Never prints a value. */
export function readConfig(env: Env): MediaConfig {
  const problems: string[] = []
  const required = (name: string): string => {
    const value = env(name)?.trim() ?? ''
    if (value === '') problems.push(`${name} is missing`)
    return value
  }

  const accountId = required('R2_ACCOUNT_ID')
  const accessKeyId = required('R2_ACCESS_KEY_ID')
  const secretAccessKey = required('R2_SECRET_ACCESS_KEY')
  const publicBaseUrl = required('MEDIA_PUBLIC_BASE_URL').replace(/\/+$/, '')
  if (publicBaseUrl !== '' && !/^https:\/\/[^/\s]+(\/[^\s]*)?$/.test(publicBaseUrl)) problems.push('MEDIA_PUBLIC_BASE_URL must be an https URL')

  const allowedOrigins = (env('MEDIA_ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin !== '')
  if (allowedOrigins.length === 0) problems.push('MEDIA_ALLOWED_ORIGINS is missing')
  if (allowedOrigins.includes('*')) problems.push('MEDIA_ALLOWED_ORIGINS must list origins, not *')

  const cleanupSecret = env('MEDIA_CLEANUP_SECRET')?.trim() || null
  if (cleanupSecret !== null && cleanupSecret.length < 32) problems.push('MEDIA_CLEANUP_SECRET must be at least 32 characters')

  const zoneId = env('CF_ZONE_ID')?.trim() || null
  const apiToken = env('CF_API_TOKEN')?.trim() || null
  if ((zoneId === null) !== (apiToken === null)) problems.push('CF_ZONE_ID and CF_API_TOKEN go together')

  if (problems.length > 0) throw new ConfigError(problems)
  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    draftBucket: env('R2_BUCKET_DRAFT')?.trim() || 'studybloom-media-draft',
    publicBucket: env('R2_BUCKET_PUBLIC')?.trim() || 'studybloom-media-public',
    editionsBucket: env('R2_BUCKET_STORY_EDITIONS')?.trim() || 'memox-story-editions',
    publicBaseUrl,
    allowedOrigins,
    uploadTtlSeconds: 300,
    readTtlSeconds: 300,
    cleanupSecret,
    cdnPurge: zoneId !== null && apiToken !== null ? { zoneId, apiToken } : null,
  }
}
