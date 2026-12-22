export interface CoachConfig {
  /** Origins that may call the function from a browser. */
  allowedOrigins: string[]
  /** The Anthropic API key; null runs the deterministic fallback coach and leaves AI writing feedback unavailable. */
  anthropicApiKey: string | null
  /** The Claude model of the coach and the writing rubric. */
  model: string
}

export const DEFAULT_COACH_MODEL = 'claude-opus-5-5'

export class ConfigError extends Error {
  readonly problems: string[]

  constructor(problems: string[]) {
    super(`The exam coach function is not configured: ${problems.join('; ')}`)
    this.name = 'ConfigError'
    this.problems = problems
  }
}

type Env = (name: string) => string | undefined

/** Reads the settings from the environment (Edge Function secrets), reporting every problem at once. Never prints a value. */
export function readConfig(env: Env): CoachConfig {
  const origins = (env('EXAM_COACH_ALLOWED_ORIGINS') ?? env('MEDIA_ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin !== '')
  const problems: string[] = []
  if (origins.length === 0) problems.push('EXAM_COACH_ALLOWED_ORIGINS is missing')
  for (const origin of origins) if (!/^(https?|capacitor):\/\/[^/]+$/.test(origin)) problems.push('EXAM_COACH_ALLOWED_ORIGINS holds an origin that is not scheme://host')
  if (problems.length > 0) throw new ConfigError(problems)
  const key = env('ANTHROPIC_API_KEY')?.trim() ?? ''
  const model = env('EXAM_COACH_MODEL')?.trim() ?? ''
  return { allowedOrigins: origins, anthropicApiKey: key === '' ? null : key, model: model === '' ? DEFAULT_COACH_MODEL : model }
}
