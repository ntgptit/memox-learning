import { isNativeApp } from './platform'

export const APP_LINK_SCHEME = 'com.memox.learning'
export const APP_LINK_ORIGIN = `${APP_LINK_SCHEME}://app`

export function authRedirectOrigin(webOrigin: string, native: boolean = isNativeApp): string {
  return native ? APP_LINK_ORIGIN : webOrigin
}

export function deepLinkPath(url: string, allowedPaths: readonly string[]): string {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return '/'
  }
  if (parsed.protocol !== `${APP_LINK_SCHEME}:` || parsed.host !== 'app') return '/'
  const path = parsed.pathname.replace(/\/+$/, '') || '/'
  if (!allowedPaths.includes(path)) return '/'
  return `${path}${parsed.search}`
}
