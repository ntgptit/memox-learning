import { describe, expect, it, vi } from 'vitest'

import { R2Storage } from './r2-storage.ts'
import { StorageError } from './storage.ts'

const SECRET = 'super-secret-key-value'
const NOW = new Date('2026-11-11T00:00:00Z')

function setup(responder: (url: string, init: RequestInit) => Response | Promise<Response> = () => new Response(null, { status: 200 })) {
  const calls: { url: string; init: RequestInit }[] = []
  const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const recorded = { url: String(url), init: init ?? {} }
    calls.push(recorded)
    return responder(recorded.url, recorded.init)
  })
  const sleep = vi.fn(async () => undefined)
  const storage = new R2Storage({
    accountId: 'acct',
    credentials: { accessKeyId: 'AKID', secretAccessKey: SECRET },
    buckets: { draft: 'sb-draft', public: 'sb-public', editions: 'sb-editions' },
    publicBaseUrl: 'https://media.example.com/',
    fetch: fetchMock as unknown as typeof fetch,
    now: () => NOW,
    sleep,
  })
  return { storage, calls, sleep, fetchMock }
}

const authorization = (init: RequestInit) => (init.headers as Record<string, string>).Authorization ?? ''

describe('R2Storage presigned URLs', () => {
  it('signs an upload to the draft bucket with the content type and a short expiry, and never contains the secret', async () => {
    const { storage, calls } = setup()
    const upload = await storage.presignUpload('draft', 'uploads/abc', 'audio/mpeg', 300)
    const url = new URL(upload.url)
    expect(url.origin).toBe('https://acct.r2.cloudflarestorage.com')
    expect(url.pathname).toBe('/sb-draft/uploads/abc')
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300')
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toBe('content-type;host')
    expect(upload.headers).toEqual({ 'Content-Type': 'audio/mpeg' })
    expect(upload.expiresAt.toISOString()).toBe('2026-11-11T00:05:00.000Z')
    expect(upload.url).not.toContain(SECRET)
    expect(calls).toHaveLength(0) // nothing is sent to R2 to presign
  })

  it('signs a download', async () => {
    const { storage } = setup()
    const download = await storage.presignDownload('draft', 'a.mp3', 120)
    expect(new URL(download.url).searchParams.get('X-Amz-Expires')).toBe('120')
    expect(download.headers).toEqual({})
  })

  it('names the public URL on the custom domain without a double slash', () => {
    expect(setup().storage.publicUrl('abc.mp3')).toBe('https://media.example.com/abc.mp3')
  })
})

describe('R2Storage putObject', () => {
  const bytes = new Uint8Array([1, 2, 3])

  it('writes to the editions bucket with the encoding and cache headers signed and sent', async () => {
    const { storage, calls } = setup()
    await storage.putObject('editions', 'v1/abc.json', bytes, 'application/json; charset=utf-8', { contentEncoding: 'gzip', cacheControl: 'private, max-age=31536000, immutable' })
    expect(calls).toHaveLength(1)
    const url = new URL(calls[0]!.url)
    expect(calls[0]!.init.method).toBe('PUT')
    expect(url.pathname).toBe('/sb-editions/v1/abc.json')
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toBe('cache-control;content-encoding;content-type;host')
    expect(calls[0]!.init.headers).toEqual({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Encoding': 'gzip', 'Cache-Control': 'private, max-age=31536000, immutable' })
    expect(calls[0]!.init.body).toBe(bytes)
  })

  it('signs and sends only the content type when no option is given', async () => {
    const { storage, calls } = setup()
    await storage.putObject('draft', 'a.png', bytes, 'image/png')
    expect(new URL(calls[0]!.url).searchParams.get('X-Amz-SignedHeaders')).toBe('content-type;host')
    expect(calls[0]!.init.headers).toEqual({ 'Content-Type': 'image/png' })
  })

  it('reports a refusal (a bucket that does not exist) as a storage error that is not retried', async () => {
    const { storage, calls } = setup(() => new Response('<Error><Code>NoSuchBucket</Code></Error>', { status: 404 }))
    await expect(storage.putObject('editions', 'v1/abc.json', bytes, 'application/json')).rejects.toMatchObject({ name: 'StorageError', status: 404, retryable: false })
    expect(calls).toHaveLength(1)
  })
})

describe('R2Storage requests', () => {
  it('reads an object head, and says null for a missing object', async () => {
    const found = setup(() => new Response(null, { status: 200, headers: { 'content-length': '1234', 'content-type': 'audio/mpeg', etag: '"abc"', 'last-modified': 'Wed, 11 Nov 2026 00:00:00 GMT' } }))
    await expect(found.storage.head('draft', 'a.mp3')).resolves.toEqual({ size: 1234, contentType: 'audio/mpeg', etag: '"abc"', lastModified: new Date('2026-11-11T00:00:00Z') })
    expect(found.calls[0]?.init.method).toBe('HEAD')
    expect(authorization(found.calls[0]!.init)).toContain('Credential=AKID/20261111/auto/s3/aws4_request')
    expect(JSON.stringify(found.calls[0])).not.toContain(SECRET)
    const missing = setup(() => new Response(null, { status: 404 }))
    await expect(missing.storage.head('draft', 'nope')).resolves.toBeNull()
  })

  it('reads a byte range', async () => {
    const { storage, calls } = setup(() => new Response(new Uint8Array([1, 2, 3]), { status: 206 }))
    await expect(storage.readRange('draft', 'a.mp3', 0, 4095)).resolves.toEqual(new Uint8Array([1, 2, 3]))
    expect((calls[0]!.init.headers as Record<string, string>).Range).toBe('bytes=0-4095')
    expect(authorization(calls[0]!.init)).toContain('SignedHeaders=host;range;')
    const empty = setup(() => new Response(null, { status: 416 }))
    await expect(empty.storage.readRange('draft', 'a', 0, 9)).resolves.toEqual(new Uint8Array(0))
  })

  it('copies between buckets with the server-chosen type and cache policy, replacing the metadata', async () => {
    const { storage, calls } = setup(() => new Response('<CopyObjectResult/>', { status: 200 }))
    await storage.copy('draft', 'a b.mp3', 'public', 'a b.mp3', { contentType: 'audio/mpeg', cacheControl: 'public, max-age=3600' })
    const headers = calls[0]!.init.headers as Record<string, string>
    expect(calls[0]!.url).toBe('https://acct.r2.cloudflarestorage.com/sb-public/a%20b.mp3')
    expect(headers['x-amz-copy-source']).toBe('/sb-draft/a%20b.mp3')
    expect(headers['x-amz-metadata-directive']).toBe('REPLACE')
    expect(headers['content-type']).toBe('audio/mpeg')
    expect(headers['cache-control']).toBe('public, max-age=3600')
    expect(authorization(calls[0]!.init)).toContain('x-amz-copy-source')
  })

  it('treats an error inside a 200 copy response as a failure', async () => {
    const { storage } = setup(() => new Response('<Error><Code>InternalError</Code></Error>', { status: 200 }))
    await expect(storage.copy('draft', 'a', 'public', 'a', { contentType: 'x/y', cacheControl: 'no-store' })).rejects.toMatchObject({ retryable: true })
  })

  it('puts bytes with a presigned PUT and the content type, and refuses a failed answer', async () => {
    const { storage, calls } = setup()
    const bytes = new Uint8Array([1, 2, 3])
    await storage.putObject('draft', 'uploads/abc', bytes, 'image/png')
    expect(calls).toHaveLength(1)
    const url = new URL(calls[0]?.url ?? '')
    expect(url.pathname).toBe('/sb-draft/uploads/abc')
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toBe('content-type;host')
    expect(calls[0]?.init.method).toBe('PUT')
    expect(calls[0]?.init.headers).toEqual({ 'Content-Type': 'image/png' })
    expect(calls[0]?.init.body).toBe(bytes)
    await expect(setup(() => new Response(null, { status: 403 })).storage.putObject('draft', 'k', bytes, 'image/png')).rejects.toMatchObject({ status: 403, retryable: false })
    await expect(setup(() => new Response(null, { status: 503 })).storage.putObject('draft', 'k', bytes, 'image/png')).rejects.toMatchObject({ status: 503, retryable: true })
  })

  it('deletes, and a missing object is fine', async () => {
    await expect(setup(() => new Response(null, { status: 204 })).storage.delete('public', 'a')).resolves.toBeUndefined()
    await expect(setup(() => new Response(null, { status: 404 })).storage.delete('public', 'a')).resolves.toBeUndefined()
    await expect(setup(() => new Response(null, { status: 403 })).storage.delete('public', 'a')).rejects.toMatchObject({ status: 403, retryable: false })
  })

  it('lists with a prefix across pages, decoding the keys', async () => {
    const page = (keys: string[], next: string | null) =>
      `<ListBucketResult>${keys.map((key) => `<Contents><Key>${key}</Key><LastModified>2026-11-10T00:00:00.000Z</LastModified><Size>5</Size></Contents>`).join('')}<IsTruncated>${next === null ? 'false' : 'true'}</IsTruncated>${next === null ? '' : `<NextContinuationToken>${next}</NextContinuationToken>`}</ListBucketResult>`
    const pages = [page(['uploads/a', 'uploads/b&amp;c'], 'tok&amp;1'), page(['uploads/d'], null)]
    const { storage, calls } = setup(() => new Response(pages.shift() ?? '', { status: 200 }))
    const listed = await storage.list('draft', 'uploads/', 10)
    expect(listed.map((item) => item.key)).toEqual(['uploads/a', 'uploads/b&c', 'uploads/d'])
    expect(listed[0]).toMatchObject({ size: 5, lastModified: new Date('2026-11-10T00:00:00Z') })
    expect(calls[0]!.url).toContain('prefix=uploads%2F')
    expect(calls[1]!.url).toContain('continuation-token=tok%261')
  })

  it('stops listing at the limit', async () => {
    const xml = '<ListBucketResult><Contents><Key>a</Key><LastModified>2026-11-10T00:00:00.000Z</LastModified><Size>1</Size></Contents><Contents><Key>b</Key><LastModified>2026-11-10T00:00:00.000Z</LastModified><Size>1</Size></Contents><IsTruncated>false</IsTruncated></ListBucketResult>'
    const { storage } = setup(() => new Response(xml, { status: 200 }))
    expect(await storage.list('draft', '', 1)).toHaveLength(1)
  })
})

describe('R2Storage failures', () => {
  it('retries an outage and succeeds when R2 recovers', async () => {
    let count = 0
    const { storage, sleep, calls } = setup(() => (++count < 3 ? new Response(null, { status: 503 }) : new Response(null, { status: 204 })))
    await storage.delete('draft', 'a')
    expect(calls).toHaveLength(3)
    expect(sleep).toHaveBeenCalledTimes(2)
  })

  it('gives up after three attempts with a retryable error, signing each attempt afresh', async () => {
    const { storage, calls } = setup(() => new Response(null, { status: 500 }))
    const failure = await storage.delete('draft', 'a').catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(StorageError)
    expect(failure).toMatchObject({ status: 500, retryable: true })
    expect(calls).toHaveLength(3)
  })

  it('retries a network error but never a refusal', async () => {
    let count = 0
    const flaky = setup(() => {
      if (++count === 1) throw new Error('connection reset')
      return new Response(null, { status: 204 })
    })
    await flaky.storage.delete('draft', 'a')
    expect(flaky.calls).toHaveLength(2)
    const refused = setup(() => new Response(null, { status: 403 }))
    await expect(refused.storage.head('draft', 'a')).rejects.toMatchObject({ status: 403, retryable: false })
    expect(refused.calls).toHaveLength(1)
  })
})
