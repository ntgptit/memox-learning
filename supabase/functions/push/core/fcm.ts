import type { ServiceAccount } from './config.ts'
import type { PushMessage } from './messages.ts'

export type SendOutcome = 'sent' | 'gone'

const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging'
const TOKEN_REFRESH_MARGIN_SECONDS = 60
const JWT_LIFETIME_SECONDS = 3600

type Fetch = typeof fetch

function base64Url(bytes: ArrayBuffer | string): string {
  const raw = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : new Uint8Array(bytes)
  return btoa(String.fromCharCode(...raw)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function signJwt(account: ServiceAccount, nowSeconds: number): Promise<string> {
  const der = Uint8Array.from(atob(account.privateKey.replace(/-----[A-Z ]+-----/g, '').replace(/\s+/g, '')), (char) => char.charCodeAt(0))
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  const claims = { iss: account.clientEmail, scope: SCOPE, aud: TOKEN_URL, iat: nowSeconds, exp: nowSeconds + JWT_LIFETIME_SECONDS }
  const unsigned = `${base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${base64Url(JSON.stringify(claims))}`
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned))
  return `${unsigned}.${base64Url(signature)}`
}

export interface FcmSender {
  send(token: string, message: PushMessage): Promise<SendOutcome>
}

interface FcmErrorDetail {
  errorCode?: unknown
  fieldViolations?: { field?: unknown }[]
}

/**
 * A 400 means the token is unusable only when FCM says so: UNREGISTERED, or INVALID_ARGUMENT on message.token.
 * Any other 400 is about the message, and the device must stay.
 */
function namesTheToken(bodyText: string): boolean {
  let details: FcmErrorDetail[]
  try {
    const body = JSON.parse(bodyText) as { error?: { details?: FcmErrorDetail[] } }
    details = Array.isArray(body.error?.details) ? body.error.details : []
  } catch {
    return false
  }
  return details.some(
    (detail) => detail.errorCode === 'UNREGISTERED' || (Array.isArray(detail.fieldViolations) && detail.fieldViolations.some((violation) => violation.field === 'message.token')),
  )
}

/** Sends through FCM HTTP v1 with a service account: a signed JWT is traded for an access token, kept until shortly before it expires. */
export function createFcmSender(account: ServiceAccount, doFetch: Fetch = fetch, now: () => number = () => Date.now()): FcmSender {
  let cached: { token: string; expiresAt: number } | null = null

  async function accessToken(): Promise<string> {
    const seconds = Math.floor(now() / 1000)
    if (cached !== null && cached.expiresAt - TOKEN_REFRESH_MARGIN_SECONDS > seconds) return cached.token
    const assertion = await signJwt(account, seconds)
    const response = await doFetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    })
    if (!response.ok) throw new Error(`FCM token exchange failed with ${response.status}`)
    const body = (await response.json()) as { access_token?: string; expires_in?: number }
    if (typeof body.access_token !== 'string') throw new Error('FCM token exchange returned no access token')
    cached = { token: body.access_token, expiresAt: seconds + (body.expires_in ?? JWT_LIFETIME_SECONDS) }
    return cached.token
  }

  return {
    async send(token, message) {
      const response = await doFetch(`https://fcm.googleapis.com/v1/projects/${account.projectId}/messages:send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: { token, notification: { title: message.title, body: message.body }, data: { url: message.url } } }),
      })
      if (response.ok) return 'sent'
      if (response.status === 404) return 'gone'
      if (response.status === 400 && namesTheToken(await response.text())) return 'gone'
      throw new Error(`FCM send failed with ${response.status}`)
    },
  }
}
