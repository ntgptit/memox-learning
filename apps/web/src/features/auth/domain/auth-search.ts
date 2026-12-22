export interface NextSearch {
  next?: string
}

export interface SignInSearch extends NextSearch {
  error?: 'callback'
}

export interface CallbackSearch extends NextSearch {
  code?: string
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined
}

export function parseNextSearch(search: Record<string, unknown>): NextSearch {
  const next = text(search.next)
  return next === undefined ? {} : { next }
}

export function parseSignInSearch(search: Record<string, unknown>): SignInSearch {
  return { ...parseNextSearch(search), ...(search.error === 'callback' ? { error: 'callback' as const } : {}) }
}

export function parseCallbackSearch(search: Record<string, unknown>): CallbackSearch {
  const code = text(search.code)
  return { ...parseNextSearch(search), ...(code === undefined ? {} : { code }) }
}

export interface InviteTokens {
  accessToken: string
  refreshToken: string
}

export function parseInviteTokens(hash: string): InviteTokens | undefined {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  if (params.get('type') !== 'invite') return undefined
  const accessToken = text(params.get('access_token'))
  const refreshToken = text(params.get('refresh_token'))
  return accessToken === undefined || refreshToken === undefined ? undefined : { accessToken, refreshToken }
}
