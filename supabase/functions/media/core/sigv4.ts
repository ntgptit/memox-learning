// AWS Signature Version 4 for R2's S3 API, on Web Crypto only (it runs in Deno and Node).
// Two forms: presigned URLs (the browser uploads or reads without any credential) and signed headers (the function's own calls).

export interface Credentials {
  accessKeyId: string
  secretAccessKey: string
}

export interface SigningScope {
  region: string
  service: string
}

const encoder = new TextEncoder()

/** RFC 3986 percent-encoding, as SigV4 requires (encodeURIComponent leaves !'()* alone). */
export function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
}

function toHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function sha256Hex(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === 'string' ? encoder.encode(data) : data
  return toHex(await crypto.subtle.digest('SHA-256', bytes as BufferSource))
}

async function hmac(key: ArrayBuffer | Uint8Array, data: string): Promise<ArrayBuffer> {
  const imported = await crypto.subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return crypto.subtle.sign('HMAC', imported, encoder.encode(data))
}

async function signingKey(secretAccessKey: string, date: string, scope: SigningScope): Promise<ArrayBuffer> {
  const dateKey = await hmac(encoder.encode(`AWS4${secretAccessKey}`), date)
  const regionKey = await hmac(dateKey, scope.region)
  const serviceKey = await hmac(regionKey, scope.service)
  return hmac(serviceKey, 'aws4_request')
}

/** "20130524T000000Z" */
function amzDate(now: Date): string {
  return now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function canonicalPath(url: URL): string {
  // S3 does not double-encode: each segment of the path is encoded once.
  return url.pathname
    .split('/')
    .map((segment) => encodeRfc3986(decodeURIComponent(segment)))
    .join('/')
}

function canonicalQuery(params: Iterable<[string, string]>): string {
  const pairs = [...params].map(([name, value]): [string, string] => [encodeRfc3986(name), encodeRfc3986(value)])
  pairs.sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0) : a[0] < b[0] ? -1 : 1))
  return pairs.map(([name, value]) => `${name}=${value}`).join('&')
}

function canonicalHeaders(headers: Record<string, string>): { block: string; names: string } {
  const entries = Object.entries(headers)
    .map(([name, value]): [string, string] => [name.toLowerCase(), value.trim().replace(/\s+/g, ' ')])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
  return { block: entries.map(([name, value]) => `${name}:${value}\n`).join(''), names: entries.map(([name]) => name).join(';') }
}

export interface PresignOptions {
  method: string
  url: string
  credentials: Credentials
  scope: SigningScope
  expiresSeconds: number
  /** Headers the client must send exactly as given (for example Content-Type); they are part of the signature. */
  signedHeaders?: Record<string, string>
  now: Date
}

/** A URL that grants one method on one object until it expires, for a holder with no credential. */
export async function presignUrl(options: PresignOptions): Promise<string> {
  const url = new URL(options.url)
  if (!Number.isInteger(options.expiresSeconds) || options.expiresSeconds < 1 || options.expiresSeconds > 604800) {
    throw new RangeError('expiresSeconds must be 1 to 604800')
  }
  const stamp = amzDate(options.now)
  const date = stamp.slice(0, 8)
  const credentialScope = `${date}/${options.scope.region}/${options.scope.service}/aws4_request`
  const headers = { host: url.host, ...(options.signedHeaders ?? {}) }
  const signed = canonicalHeaders(headers)

  const query: [string, string][] = [...url.searchParams.entries()]
  query.push(
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${options.credentials.accessKeyId}/${credentialScope}`],
    ['X-Amz-Date', stamp],
    ['X-Amz-Expires', String(options.expiresSeconds)],
    ['X-Amz-SignedHeaders', signed.names],
  )
  const queryString = canonicalQuery(query)
  const canonicalRequest = [options.method.toUpperCase(), canonicalPath(url), queryString, signed.block, signed.names, 'UNSIGNED-PAYLOAD'].join('\n')
  const stringToSign = ['AWS4-HMAC-SHA256', stamp, credentialScope, await sha256Hex(canonicalRequest)].join('\n')
  const key = await signingKey(options.credentials.secretAccessKey, date, options.scope)
  const signature = toHex(await hmac(key, stringToSign))
  return `${url.origin}${url.pathname}?${queryString}&X-Amz-Signature=${signature}`
}

export interface SignHeadersOptions {
  method: string
  url: string
  credentials: Credentials
  scope: SigningScope
  /** Headers that will be sent and must be covered by the signature (besides host and the x-amz ones added here). */
  headers?: Record<string, string>
  /** Lowercase hex SHA-256 of the body, or "UNSIGNED-PAYLOAD". */
  payloadHash: string
  now: Date
}

/** The headers to send with a request the function makes itself (HEAD, GET, DELETE, copy). */
export async function signHeaders(options: SignHeadersOptions): Promise<Record<string, string>> {
  const url = new URL(options.url)
  const stamp = amzDate(options.now)
  const date = stamp.slice(0, 8)
  const credentialScope = `${date}/${options.scope.region}/${options.scope.service}/aws4_request`
  const toSign: Record<string, string> = {
    ...(options.headers ?? {}),
    host: url.host,
    'x-amz-content-sha256': options.payloadHash,
    'x-amz-date': stamp,
  }
  const signed = canonicalHeaders(toSign)
  const canonicalRequest = [options.method.toUpperCase(), canonicalPath(url), canonicalQuery(url.searchParams.entries()), signed.block, signed.names, options.payloadHash].join('\n')
  const stringToSign = ['AWS4-HMAC-SHA256', stamp, credentialScope, await sha256Hex(canonicalRequest)].join('\n')
  const key = await signingKey(options.credentials.secretAccessKey, date, options.scope)
  const signature = toHex(await hmac(key, stringToSign))
  return {
    ...(options.headers ?? {}),
    'x-amz-content-sha256': options.payloadHash,
    'x-amz-date': stamp,
    Authorization: `AWS4-HMAC-SHA256 Credential=${options.credentials.accessKeyId}/${credentialScope}, SignedHeaders=${signed.names}, Signature=${signature}`,
  }
}
