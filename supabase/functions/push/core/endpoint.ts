const EXACT_HOSTS: readonly string[] = ['fcm.googleapis.com', 'updates.push.services.mozilla.com']
const HOST_SUFFIXES: readonly string[] = ['.push.apple.com', '.notify.windows.com']

/**
 * Whether a Web Push endpoint belongs to a real push service (Chrome and Edge via FCM, Firefox, Safari, Windows). The endpoint is a
 * URL the learner's device chose and the function calls it, so anything else (another host, an IP, a port, userinfo, http) is refused
 * and never contacted (SSRF). supabase/migrations/20261126010000_create_push_devices.sql applies the same list when it is stored.
 */
export function isPushServiceEndpoint(endpoint: string): boolean {
  let url: URL
  try {
    url = new URL(endpoint)
  } catch {
    return false
  }
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '' || url.port !== '') return false
  const host = url.hostname
  return EXACT_HOSTS.includes(host) || HOST_SUFFIXES.some((suffix) => host.endsWith(suffix) && host.length > suffix.length)
}
