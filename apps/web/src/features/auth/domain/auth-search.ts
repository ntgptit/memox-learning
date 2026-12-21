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
