import { describe, expect, it } from 'vitest'

import { encodeRfc3986, presignUrl, sha256Hex, signHeaders } from './sigv4.ts'

// The worked examples of the AWS documentation (Signature Version 4 for Amazon S3), with its published example credentials.
const credentials = { accessKeyId: 'AKIAIOSFODNN7EXAMPLE', secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY' }
const scope = { region: 'us-east-1', service: 's3' }
const now = new Date('2013-05-24T00:00:00Z')
const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'

describe('sigv4', () => {
  it('reproduces the AWS presigned GET example signature', async () => {
    const url = await presignUrl({ method: 'GET', url: 'https://examplebucket.s3.amazonaws.com/test.txt', credentials, scope, expiresSeconds: 86400, now })
    expect(url).toBe(
      'https://examplebucket.s3.amazonaws.com/test.txt?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20130524T000000Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404',
    )
  })

  it('reproduces the AWS signed-header GET (Range) example signature', async () => {
    const headers = await signHeaders({ method: 'GET', url: 'https://examplebucket.s3.amazonaws.com/test.txt', credentials, scope, headers: { Range: 'bytes=0-9' }, payloadHash: EMPTY_SHA256, now })
    expect(headers.Authorization).toBe(
      'AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41',
    )
  })

  it('reproduces the AWS PUT object example signature (a signed content hash and a custom header)', async () => {
    const body = 'Welcome to Amazon S3.'
    const headers = await signHeaders({
      method: 'PUT',
      url: 'https://examplebucket.s3.amazonaws.com/test$file.text',
      credentials,
      scope,
      headers: { Date: 'Fri, 24 May 2013 00:00:00 GMT', 'x-amz-storage-class': 'REDUCED_REDUNDANCY' },
      payloadHash: await sha256Hex(body),
      now,
    })
    expect(headers.Authorization).toContain('SignedHeaders=date;host;x-amz-content-sha256;x-amz-date;x-amz-storage-class')
    expect(headers.Authorization).toContain('Signature=98ad721746da40c64f1a55b78f14c238d841ea1380cd77a1b5971af0ece108bd')
  })

  it('signs headers that the client must send, so another content type does not verify', async () => {
    const base = { method: 'PUT', url: 'https://acct.r2.cloudflarestorage.com/bucket/uploads/abc', credentials, scope: { region: 'auto', service: 's3' }, expiresSeconds: 300, now }
    const mp3 = await presignUrl({ ...base, signedHeaders: { 'content-type': 'audio/mpeg' } })
    const html = await presignUrl({ ...base, signedHeaders: { 'content-type': 'text/html' } })
    expect(mp3).toContain('X-Amz-SignedHeaders=content-type%3Bhost')
    expect(new URL(mp3).searchParams.get('X-Amz-Signature')).not.toBe(new URL(html).searchParams.get('X-Amz-Signature'))
  })

  it('refuses an expiry outside what S3 allows', async () => {
    const base = { method: 'GET', url: 'https://h/b/k', credentials, scope, now }
    await expect(presignUrl({ ...base, expiresSeconds: 0 })).rejects.toThrow(RangeError)
    await expect(presignUrl({ ...base, expiresSeconds: 604801 })).rejects.toThrow(RangeError)
  })

  it('encodes the characters encodeURIComponent leaves alone', () => {
    expect(encodeRfc3986("a b!'()*/é")).toBe('a%20b%21%27%28%29%2A%2F%C3%A9')
  })
})
