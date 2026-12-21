import { generateKeyPairSync } from 'node:crypto'

import { describe, expect, it, vi } from 'vitest'

import { ConfigError, readConfig } from './config.ts'
import { createFcmSender } from './fcm.ts'
import { createHandler, type PushDevice, type Senders } from './handler.ts'

const SECRET = 'webhook-secret-for-tests'
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } })
const account = { projectId: 'demo-project', clientEmail: 'sender@demo-project.iam.gserviceaccount.com', privateKey }

const env: Record<string, string> = {
  PUSH_WEBHOOK_SECRET: SECRET,
  VAPID_PUBLIC_KEY: 'public',
  VAPID_PRIVATE_KEY: 'private',
  VAPID_SUBJECT: 'mailto:ops@example.com',
  FCM_SERVICE_ACCOUNT_JSON: JSON.stringify({ project_id: account.projectId, client_email: account.clientEmail, private_key: account.privateKey }),
}

describe('readConfig', () => {
  it('reads every secret', () => {
    const config = readConfig((name) => env[name])
    expect(config.fcm?.projectId).toBe('demo-project')
    expect(config.vapid?.subject).toBe('mailto:ops@example.com')
  })

  it('reads one channel without the other', () => {
    const webOnly = readConfig((name) => (name === 'FCM_SERVICE_ACCOUNT_JSON' ? undefined : env[name]))
    expect(webOnly.fcm).toBeNull()
    expect(webOnly.vapid?.publicKey).toBe('public')
    const androidOnly = readConfig((name) => (name.startsWith('VAPID_') ? undefined : env[name]))
    expect(androidOnly.vapid).toBeNull()
    expect(androidOnly.fcm?.projectId).toBe('demo-project')
  })

  it('refuses half a Web Push setup and no channel at all', () => {
    expect(() => readConfig((name) => (name === 'VAPID_PRIVATE_KEY' ? undefined : env[name]))).toThrow(/VAPID_PRIVATE_KEY is missing/)
    expect(() => readConfig((name) => (name === 'PUSH_WEBHOOK_SECRET' ? SECRET : undefined))).toThrow(/no push channel/)
  })

  it('reports every problem at once and never the values', () => {
    const attempt = () => readConfig((name) => (name === 'VAPID_SUBJECT' ? 'ops@example.com' : undefined))
    expect(attempt).toThrow(ConfigError)
    try {
      attempt()
    } catch (error) {
      const { problems } = error as ConfigError
      expect(problems).toContain('PUSH_WEBHOOK_SECRET is missing')
      expect(problems).toContain('VAPID_PUBLIC_KEY is missing')
      expect(problems).toContain('VAPID_SUBJECT must start with mailto: or https://')
    }
  })

  it('rejects a service account key that is not the key JSON', () => {
    expect(() => readConfig((name) => (name === 'FCM_SERVICE_ACCOUNT_JSON' ? '{"a":1}' : env[name]))).toThrow(/FCM_SERVICE_ACCOUNT_JSON must be/)
  })
})

describe('createFcmSender', () => {
  const message = { title: 'MemoX', body: 'Đội hỗ trợ đã trả lời bạn', url: '/help/chat' }

  function fakeFetch(sendStatus: number, sendBody: unknown = {}) {
    return vi.fn<typeof fetch>(async (input) => {
      if (String(input).includes('oauth2.googleapis.com')) return Response.json({ access_token: 'access-1', expires_in: 3600 })
      return new Response(JSON.stringify(sendBody), { status: sendStatus })
    })
  }

  it('trades a signed JWT for an access token once and sends the fixed message', async () => {
    const doFetch = fakeFetch(200)
    const sender = createFcmSender(account, doFetch)
    expect(await sender.send('token-1', message)).toBe('sent')
    expect(await sender.send('token-2', message)).toBe('sent')

    const calls = doFetch.mock.calls
    expect(calls.filter(([url]) => String(url).includes('oauth2'))).toHaveLength(1)
    const assertion = new URLSearchParams(String(calls[0]?.[1]?.body)).get('assertion') ?? ''
    expect(assertion.split('.')).toHaveLength(3)
    const claims = JSON.parse(Buffer.from(assertion.split('.')[1] ?? '', 'base64url').toString()) as { iss: string; scope: string }
    expect(claims.iss).toBe(account.clientEmail)
    expect(claims.scope).toContain('firebase.messaging')

    const [url, init] = calls[1] ?? []
    expect(String(url)).toBe('https://fcm.googleapis.com/v1/projects/demo-project/messages:send')
    const headers = init?.headers as Record<string, string> | undefined
    expect(headers?.Authorization).toBe('Bearer access-1')
    expect(JSON.parse(String(init?.body))).toEqual({ message: { token: 'token-1', notification: { title: 'MemoX', body: message.body }, data: { url: '/help/chat' } } })
  })

  it('refreshes the access token after it expires', async () => {
    let now = 1_000_000
    const doFetch = fakeFetch(200)
    const sender = createFcmSender(account, doFetch, () => now)
    await sender.send('token-1', message)
    now += 3600 * 1000
    await sender.send('token-1', message)
    expect(doFetch.mock.calls.filter(([url]) => String(url).includes('oauth2'))).toHaveLength(2)
  })

  const fcmError = (status: string, details: unknown[]) => ({ error: { code: status === 'NOT_FOUND' ? 404 : 400, status, details } })
  const unregistered = fcmError('NOT_FOUND', [{ '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError', errorCode: 'UNREGISTERED' }])
  const badToken = fcmError('INVALID_ARGUMENT', [{ '@type': 'type.googleapis.com/google.rpc.BadRequest', fieldViolations: [{ field: 'message.token', description: 'Invalid registration token' }] }])
  const badPayload = fcmError('INVALID_ARGUMENT', [{ '@type': 'type.googleapis.com/google.rpc.BadRequest', fieldViolations: [{ field: 'message.data[0].value', description: 'Invalid value' }] }])

  it('says a token is gone on 404', async () => {
    expect(await createFcmSender(account, fakeFetch(404, unregistered)).send('token-1', message)).toBe('gone')
    expect(await createFcmSender(account, fakeFetch(404)).send('token-1', message)).toBe('gone')
  })

  it('says a token is gone on a 400 that names the token', async () => {
    expect(await createFcmSender(account, fakeFetch(400, badToken)).send('token-1', message)).toBe('gone')
    expect(await createFcmSender(account, fakeFetch(400, fcmError('INVALID_ARGUMENT', [{ errorCode: 'UNREGISTERED' }]))).send('token-1', message)).toBe('gone')
  })

  it('keeps the device on a 400 about the message, or one it cannot read', async () => {
    await expect(createFcmSender(account, fakeFetch(400, badPayload)).send('token-1', message)).rejects.toThrow('FCM send failed with 400')
    await expect(createFcmSender(account, fakeFetch(400, 'not json')).send('token-1', message)).rejects.toThrow('FCM send failed with 400')
  })

  it('throws on a failure that says nothing about the token', async () => {
    await expect(createFcmSender(account, fakeFetch(503)).send('token-1', message)).rejects.toThrow('FCM send failed with 503')
  })
})

describe('createHandler', () => {
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
  const web = { p256dh: 'p', auth: 'a' }
  const devices: PushDevice[] = [
    { id: 'd1', kind: 'android_fcm', token: 'fcm-token', keys: null },
    { id: 'd2', kind: 'web_push', token: 'https://fcm.googleapis.com/fcm/send/endpoint', keys: web },
  ]

  function setup(overrides: Partial<Senders> = {}) {
    const remove = vi.fn(async () => undefined)
    const senders: Senders = { fcm: vi.fn(async () => 'sent' as const), webPush: vi.fn(async () => 'sent' as const), ...overrides }
    const handle = createHandler({ webhookSecret: SECRET, db: { devicesOf: async () => devices, remove }, senders, logger })
    return { handle, remove, senders }
  }

  const insert = (kind: string, table = 'notifications') => ({ type: 'INSERT', table, record: { id: 'n1', recipient_id: 'u1', kind } })
  const post = (body: unknown, secret: string | null = SECRET) =>
    new Request('https://example.test/push', { method: 'POST', headers: secret === null ? {} : { Authorization: `Bearer ${secret}` }, body: JSON.stringify(body) })

  it('refuses a caller without the shared secret', async () => {
    const { handle, senders } = setup()
    expect((await handle(post(insert('support.reply'), null))).status).toBe(401)
    expect((await handle(post(insert('support.reply'), 'wrong'))).status).toBe(401)
    expect(senders.fcm).not.toHaveBeenCalled()
  })

  it('pushes a support reply to every device with only the fixed text', async () => {
    const { handle, senders } = setup()
    const response = await handle(post(insert('support.reply')))
    expect(await response.json()).toEqual({ sent: 2, removed: 0, failed: 0 })
    expect(senders.fcm).toHaveBeenCalledWith('fcm-token', { title: 'MemoX', body: 'Đội hỗ trợ đã trả lời bạn', url: '/help/chat' })
    expect(senders.webPush).toHaveBeenCalledWith({ endpoint: 'https://fcm.googleapis.com/fcm/send/endpoint', keys: web }, expect.objectContaining({ url: '/help/chat' }), { ttlSeconds: 86_400 })
  })

  it.each(['class.assignment_new', 'wallet.adjusted'])('does not push %s', async (kind) => {
    const { handle, senders } = setup()
    expect(await (await handle(post(insert(kind)))).json()).toEqual({ skipped: 'kind_not_pushed' })
    expect(senders.fcm).not.toHaveBeenCalled()
  })

  it('ignores events that are not an insert into notifications', async () => {
    const { handle, senders } = setup()
    expect(await (await handle(post(insert('support.reply', 'other_table')))).json()).toEqual({ skipped: 'not_a_notification_insert' })
    expect(await (await handle(post({ type: 'UPDATE', table: 'notifications', record: {} }))).json()).toEqual({ skipped: 'not_a_notification_insert' })
    expect(senders.fcm).not.toHaveBeenCalled()
  })

  it('forgets a device the push service says is gone and keeps going when one send fails', async () => {
    const { handle, remove } = setup({ fcm: vi.fn(async () => 'gone' as const), webPush: vi.fn(async () => { throw new Error('network') }) })
    expect(await (await handle(post(insert('support.reply')))).json()).toEqual({ sent: 0, removed: 1, failed: 1 })
    expect(remove).toHaveBeenCalledExactlyOnceWith('d1')
  })

  it('skips the devices of a channel that is not configured and keeps them', async () => {
    const { handle, remove, senders } = setup({ fcm: null })
    expect(await (await handle(post(insert('support.reply')))).json()).toEqual({ sent: 1, removed: 0, failed: 0 })
    expect(senders.webPush).toHaveBeenCalledOnce()
    expect(remove).not.toHaveBeenCalled()
    expect(logger.warn).toHaveBeenCalledWith('push.channel_not_configured', { kind: 'android_fcm' })
  })

  it('never calls a web push endpoint that is not a push service, and forgets the device', async () => {
    const hostile: PushDevice = { id: 'd9', kind: 'web_push', token: 'http://169.254.169.254/latest/meta-data/', keys: web }
    const remove = vi.fn(async () => undefined)
    const webPush = vi.fn(async () => 'sent' as const)
    const handle = createHandler({ webhookSecret: SECRET, db: { devicesOf: async () => [hostile], remove }, senders: { fcm: vi.fn(), webPush }, logger })
    expect(await (await handle(post(insert('support.reply')))).json()).toEqual({ sent: 0, removed: 1, failed: 0 })
    expect(webPush).not.toHaveBeenCalled()
    expect(remove).toHaveBeenCalledExactlyOnceWith('d9')
  })

  it('rejects a body that is not JSON', async () => {
    const { handle } = setup()
    const request = new Request('https://example.test/push', { method: 'POST', headers: { Authorization: `Bearer ${SECRET}` }, body: 'nope' })
    expect((await handle(request)).status).toBe(400)
  })
})
