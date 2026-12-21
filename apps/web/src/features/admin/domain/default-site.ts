export type DefaultSite = 'ask' | 'client' | 'admin'

export const DEFAULT_SITES: readonly DefaultSite[] = ['ask', 'client', 'admin']

export const SITE_HOME = { client: '/study', admin: '/admin' } as const

interface DefaultSiteHolder {
  user_metadata?: { default_site?: unknown } | null
}

export function defaultSiteOf(user: DefaultSiteHolder | null | undefined): DefaultSite {
  const value: unknown = user?.user_metadata?.default_site
  return value === 'client' || value === 'admin' ? value : 'ask'
}
