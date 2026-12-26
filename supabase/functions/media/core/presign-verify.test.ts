import { describe, expect, it } from 'vitest'

import { R2Storage } from './r2-storage.ts'
import { presignUrl, sha256Hex } from './sigv4.ts'

// A stand-in for what R2 does with a presigned URL: re-sign it from the credential R2 holds, compare, and check the expiry.
// It exercises our signing and our expiry choices against the S3 rules; R2's own enforcement is covered by the BLOCKED e2e checklist.

const credentials = { accessKeyId: 'AKID', secretAccessKey: 'secret-held-by-r2' }
const scope = { region: 'auto', service: 's3' }
const T0 = new Date('2026-11-11T00:00:00Z')

type Verdict = 'ok' | 'expired' | 'signature_mismatch' | 'not_yet_valid'

async function verify(request: { method: string; url: string; headers?: Record<string, string> }, now: Date): Promise<Verdict> {
  const url = new URL(request.url)
  const stamp = url.searchParams.get('X-Amz-Date') ?? ''
  const issued = new Date(`${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}T${stamp.slice(9, 11)}:${stamp.slice(11, 13)}:${stamp.slice(13, 15)}Z`)
  const expires = Number(url.searchParams.get('X-Amz-Expires'))
  if (now.getTime() > issued.getTime() + expires * 1000) return 'expired'
  if (now.getTime() < issued.getTime()) return 'not_yet_valid'
  // The headers the signature covers must be the ones the client sent.
  const signedNames = (url.searchParams.get('X-Amz-SignedHeaders') ?? '').split(';').filter((name) => name !== 'host')
  const sent = Object.fromEntries(Object.entries(request.headers ?? {}).map(([name, value]) => [name.toLowerCase(), value]))
  const signedHeaders = Object.fromEntries(signedNames.map((name) => [name, sent[name] ?? '']))
  const base = new URL(request.url)
  for (const name of [...base.searchParams.keys()]) if (name.startsWith('X-Amz-')) base.searchParams.delete(name)
  const expected = await presignUrl({ method: request.method, url: base.toString(), credentials, scope, expiresSeconds: expires, signedHeaders, now: issued })
  return new URL(expected).searchParams.get('X-Amz-Signature') === url.searchParams.get('X-Amz-Signature') ? 'ok' : 'signature_mismatch'
}

function storage(now: Date) {
  return new R2Storage({
    accountId: 'acct',
    credentials,
    buckets: { draft: 'sb-draft', public: 'sb-public', editions: 'sb-editions' },
    publicBaseUrl: 'https://media.example.com',
    fetch: (() => Promise.reject(new Error('not used'))) as unknown as typeof fetch,
    now: () => now,
    sleep: () => Promise.resolve(),
  })
}

describe('presigned upload URLs', () => {
  it('work for the exact upload they were made for', async () => {
    const upload = await storage(T0).presignUpload('draft', 'uploads/abc', 'audio/mpeg', 300)
    expect(await verify({ method: 'PUT', url: upload.url, headers: upload.headers }, new Date(T0.getTime() + 1000))).toBe('ok')
  })

  it('stop working when they expire, to the second', async () => {
    const upload = await storage(T0).presignUpload('draft', 'uploads/abc', 'audio/mpeg', 300)
    expect(await verify({ method: 'PUT', url: upload.url, headers: upload.headers }, new Date(T0.getTime() + 300_000))).toBe('ok')
    expect(await verify({ method: 'PUT', url: upload.url, headers: upload.headers }, new Date(T0.getTime() + 301_000))).toBe('expired')
  })

  it('do not work for another content type, another object, another method or another bucket', async () => {
    const upload = await storage(T0).presignUpload('draft', 'uploads/abc', 'audio/mpeg', 300)
    const now = new Date(T0.getTime() + 1000)
    expect(await verify({ method: 'PUT', url: upload.url, headers: { 'Content-Type': 'text/html' } }, now)).toBe('signature_mismatch')
    expect(await verify({ method: 'PUT', url: upload.url.replace('uploads/abc', 'uploads/other'), headers: upload.headers }, now)).toBe('signature_mismatch')
    expect(await verify({ method: 'PUT', url: upload.url.replace('/sb-draft/', '/sb-public/'), headers: upload.headers }, now)).toBe('signature_mismatch')
    expect(await verify({ method: 'GET', url: upload.url, headers: upload.headers }, now)).toBe('signature_mismatch')
    expect(await verify({ method: 'PUT', url: upload.url.replace(/X-Amz-Signature=[0-9a-f]+/, 'X-Amz-Signature=' + '0'.repeat(64)), headers: upload.headers }, now)).toBe('signature_mismatch')
  })

  it('cannot be lengthened by the browser: changing the expiry breaks the signature', async () => {
    const upload = await storage(T0).presignUpload('draft', 'uploads/abc', 'audio/mpeg', 300)
    const stretched = upload.url.replace('X-Amz-Expires=300', 'X-Amz-Expires=86400')
    expect(await verify({ method: 'PUT', url: stretched, headers: upload.headers }, new Date(T0.getTime() + 3_600_000))).toBe('signature_mismatch')
  })

  it('are not valid before they were issued', async () => {
    const upload = await storage(T0).presignUpload('draft', 'uploads/abc', 'audio/mpeg', 300)
    expect(await verify({ method: 'PUT', url: upload.url, headers: upload.headers }, new Date(T0.getTime() - 1000))).toBe('not_yet_valid')
  })
})

describe('presigned download URLs', () => {
  it('expire like uploads and cover only their own object', async () => {
    const download = await storage(T0).presignDownload('draft', 'a.mp3', 300)
    expect(await verify({ method: 'GET', url: download.url }, new Date(T0.getTime() + 299_000))).toBe('ok')
    expect(await verify({ method: 'GET', url: download.url }, new Date(T0.getTime() + 301_000))).toBe('expired')
    expect(await verify({ method: 'GET', url: download.url.replace('a.mp3', 'b.mp3') }, new Date(T0.getTime() + 1000))).toBe('signature_mismatch')
  })
})

describe('digest helper', () => {
  it('hashes the empty payload as S3 expects', async () => {
    expect(await sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
  })
})
