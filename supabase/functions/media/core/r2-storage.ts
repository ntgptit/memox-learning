import { encodeRfc3986, presignUrl, signHeaders, type Credentials } from './sigv4.ts'
import { StorageError, type Bucket, type CopyOptions, type ListedObject, type ObjectInfo, type ObjectStorage, type PresignedRequest, type PutOptions } from './storage.ts'

export interface R2Options {
  accountId: string
  credentials: Credentials
  /** Real bucket names, by role. */
  buckets: Record<Bucket, string>
  /** https://media.example.com : the custom domain of the public bucket. */
  publicBaseUrl: string
  fetch: typeof fetch
  now: () => Date
  /** Pause between retries; a test passes a no-op. */
  sleep: (milliseconds: number) => Promise<void>
}

const SCOPE = { region: 'auto', service: 's3' } as const
const EMPTY_PAYLOAD = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
const MAX_ATTEMPTS = 3

const XML_ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" }

function decodeXml(value: string): string {
  return value.replace(/&(amp|lt|gt|quot|apos);/g, (entity) => XML_ENTITIES[entity] ?? entity)
}

function encodeKey(key: string): string {
  return key.split('/').map(encodeRfc3986).join('/')
}

function isRetryable(status: number): boolean {
  return status === 429 || status >= 500
}

/** Cloudflare R2 through its S3 API (path-style URLs, region "auto"). Idempotent calls retry on an outage; none retries a refusal. */
export class R2Storage implements ObjectStorage {
  private readonly options: R2Options
  private readonly endpoint: string

  constructor(options: R2Options) {
    this.options = options
    this.endpoint = `https://${options.accountId}.r2.cloudflarestorage.com`
  }

  private objectUrl(bucket: Bucket, key: string): string {
    return `${this.endpoint}/${this.options.buckets[bucket]}/${encodeKey(key)}`
  }

  /** One signed request, retried only when the failure is transient. */
  private async send(method: string, url: string, headers: Record<string, string> = {}): Promise<Response> {
    let lastError: unknown
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      if (attempt > 1) await this.options.sleep(200 * 2 ** (attempt - 2))
      const signed = await signHeaders({ method, url, credentials: this.options.credentials, scope: SCOPE, headers, payloadHash: EMPTY_PAYLOAD, now: this.options.now() })
      try {
        const response = await this.options.fetch(url, { method, headers: signed })
        if (!isRetryable(response.status)) return response
        lastError = new StorageError(`${method} failed with ${response.status}`, response.status, true)
      } catch (error) {
        lastError = new StorageError(`${method} could not reach R2: ${error instanceof Error ? error.message : 'network error'}`, 0, true)
      }
    }
    throw lastError
  }

  private refuse(method: string, response: Response): StorageError {
    return new StorageError(`${method} was refused with ${response.status}`, response.status, false)
  }

  async presignUpload(bucket: Bucket, key: string, contentType: string, expiresSeconds: number): Promise<PresignedRequest> {
    const now = this.options.now()
    const url = await presignUrl({ method: 'PUT', url: this.objectUrl(bucket, key), credentials: this.options.credentials, scope: SCOPE, expiresSeconds, signedHeaders: { 'content-type': contentType }, now })
    return { url, headers: { 'Content-Type': contentType }, expiresAt: new Date(now.getTime() + expiresSeconds * 1000) }
  }

  async putObject(bucket: Bucket, key: string, bytes: Uint8Array<ArrayBuffer>, contentType: string, options: PutOptions = {}): Promise<void> {
    // Every header that is stored with the object is part of the signature, so R2 refuses a request that changes one.
    const headers: Record<string, string> = { 'Content-Type': contentType }
    if (options.contentEncoding !== undefined) headers['Content-Encoding'] = options.contentEncoding
    if (options.cacheControl !== undefined) headers['Cache-Control'] = options.cacheControl
    const url = await presignUrl({ method: 'PUT', url: this.objectUrl(bucket, key), credentials: this.options.credentials, scope: SCOPE, expiresSeconds: 60, signedHeaders: headers, now: this.options.now() })
    let response: Response
    try {
      response = await this.options.fetch(url, { method: 'PUT', headers, body: bytes })
    } catch (error) {
      throw new StorageError(`PUT could not reach R2: ${error instanceof Error ? error.message : 'network error'}`, 0, true)
    }
    if (isRetryable(response.status)) throw new StorageError(`PUT failed with ${response.status}`, response.status, true)
    if (!response.ok) throw this.refuse('PUT', response)
  }

  async presignDownload(bucket: Bucket, key: string, expiresSeconds: number): Promise<PresignedRequest> {
    const now = this.options.now()
    const url = await presignUrl({ method: 'GET', url: this.objectUrl(bucket, key), credentials: this.options.credentials, scope: SCOPE, expiresSeconds, now })
    return { url, headers: {}, expiresAt: new Date(now.getTime() + expiresSeconds * 1000) }
  }

  async head(bucket: Bucket, key: string): Promise<ObjectInfo | null> {
    const response = await this.send('HEAD', this.objectUrl(bucket, key))
    if (response.status === 404) return null
    if (!response.ok) throw this.refuse('HEAD', response)
    const modified = response.headers.get('last-modified')
    return {
      size: Number(response.headers.get('content-length') ?? 0),
      contentType: response.headers.get('content-type'),
      etag: response.headers.get('etag'),
      lastModified: modified === null ? null : new Date(modified),
    }
  }

  async readRange(bucket: Bucket, key: string, start: number, end: number): Promise<Uint8Array> {
    const response = await this.send('GET', this.objectUrl(bucket, key), { Range: `bytes=${start}-${end}` })
    if (response.status === 416) return new Uint8Array(0)
    if (!response.ok) throw this.refuse('GET', response)
    return new Uint8Array(await response.arrayBuffer())
  }

  async copy(fromBucket: Bucket, fromKey: string, toBucket: Bucket, toKey: string, options: CopyOptions): Promise<void> {
    const source = `/${this.options.buckets[fromBucket]}/${encodeKey(fromKey)}`
    const response = await this.send('PUT', this.objectUrl(toBucket, toKey), {
      'x-amz-copy-source': source,
      'x-amz-metadata-directive': 'REPLACE',
      'content-type': options.contentType,
      'cache-control': options.cacheControl,
    })
    if (!response.ok) throw this.refuse('COPY', response)
    // S3 can answer 200 and still report a failure in the body.
    const body = await response.text()
    if (body.includes('<Error>')) throw new StorageError('COPY failed inside a 200 response', 500, true)
  }

  async delete(bucket: Bucket, key: string): Promise<void> {
    const response = await this.send('DELETE', this.objectUrl(bucket, key))
    if (response.status === 404 || response.ok) return
    throw this.refuse('DELETE', response)
  }

  async list(bucket: Bucket, prefix: string, limit: number): Promise<ListedObject[]> {
    const found: ListedObject[] = []
    let token: string | null = null
    while (found.length < limit) {
      const query = new URLSearchParams({ 'list-type': '2', prefix, 'max-keys': String(Math.min(1000, limit - found.length)) })
      if (token !== null) query.set('continuation-token', token)
      const response = await this.send('GET', `${this.endpoint}/${this.options.buckets[bucket]}?${query.toString()}`)
      if (!response.ok) throw this.refuse('LIST', response)
      const xml = await response.text()
      for (const match of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
        const entry = match[1] ?? ''
        const key = /<Key>([\s\S]*?)<\/Key>/.exec(entry)?.[1]
        const size = /<Size>(\d+)<\/Size>/.exec(entry)?.[1]
        const modified = /<LastModified>([\s\S]*?)<\/LastModified>/.exec(entry)?.[1]
        if (key === undefined || size === undefined || modified === undefined) continue
        found.push({ key: decodeXml(key), size: Number(size), lastModified: new Date(modified) })
      }
      const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml)
      token = /<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/.exec(xml)?.[1] ?? null
      if (!truncated || token === null) break
      token = decodeXml(token)
    }
    return found.slice(0, limit)
  }

  publicUrl(key: string): string {
    return `${this.options.publicBaseUrl.replace(/\/+$/, '')}/${encodeKey(key)}`
  }
}

