import { bearerMatches } from './bearer.ts'
import { isPushServiceEndpoint } from './endpoint.ts'
import type { SendOutcome } from './fcm.ts'
import { PUSH_MESSAGES, webPushDelivery, type PushMessage, type WebPushDelivery } from './messages.ts'

export interface PushDevice {
  id: string
  kind: 'android_fcm' | 'web_push'
  token: string
  keys: { p256dh: string; auth: string } | null
}

export interface WebPushTarget {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

export interface PushDatabase {
  devicesOf(userId: string): Promise<PushDevice[]>
  remove(deviceId: string): Promise<void>
}

/** A channel that is not configured has no sender: its devices are skipped and kept. */
export interface Senders {
  fcm: ((token: string, message: PushMessage) => Promise<SendOutcome>) | null
  webPush: ((device: WebPushTarget, message: PushMessage, delivery: WebPushDelivery) => Promise<SendOutcome>) | null
}

export interface Logger {
  info(event: string, fields?: Record<string, unknown>): void
  warn(event: string, fields?: Record<string, unknown>): void
  error(event: string, fields?: Record<string, unknown>): void
}

export interface HandlerDeps {
  webhookSecret: string
  db: PushDatabase
  senders: Senders
  logger: Logger
}

const MAX_BODY_BYTES = 16 * 1024

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}

/** The row a Supabase database webhook sends for an INSERT into notifications; anything else is ignored. */
function readRecord(raw: unknown): { recipientId: string; kind: string } | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { type, table, record } = raw as { type?: unknown; table?: unknown; record?: unknown }
  if (type !== 'INSERT' || table !== 'notifications' || typeof record !== 'object' || record === null) return null
  const { recipient_id: recipientId, kind } = record as { recipient_id?: unknown; kind?: unknown }
  return typeof recipientId === 'string' && typeof kind === 'string' ? { recipientId, kind } : null
}

/**
 * The database webhook on notifications: for a pushed kind, sends the fixed message to every device of the recipient and forgets the
 * devices the push services say are gone. The caller is the database, authenticated by a shared secret; a failure for one device
 * never stops the others, and the webhook always gets an answer it need not retry.
 */
export function createHandler(deps: HandlerDeps): (request: Request) => Promise<Response> {
  const { db, senders, logger } = deps

  return async (request) => {
    if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' })
    if (!bearerMatches(request, deps.webhookSecret)) return json(401, { error: 'unauthenticated' })

    const text = await request.text()
    if (text.length > MAX_BODY_BYTES) return json(413, { error: 'payload_too_large' })
    let payload: unknown
    try {
      payload = JSON.parse(text)
    } catch {
      return json(400, { error: 'invalid_request' })
    }
    const record = readRecord(payload)
    if (record === null) return json(200, { skipped: 'not_a_notification_insert' })
    const message = PUSH_MESSAGES[record.kind]
    if (message === undefined) return json(200, { skipped: 'kind_not_pushed' })

    const sendTo = async (device: PushDevice, text: PushMessage): Promise<SendOutcome | 'unconfigured'> => {
      if (device.kind === 'android_fcm') return senders.fcm === null ? 'unconfigured' : senders.fcm(device.token, text)
      if (device.keys === null || !isPushServiceEndpoint(device.token)) return 'gone'
      return senders.webPush === null ? 'unconfigured' : senders.webPush({ endpoint: device.token, keys: device.keys }, text, webPushDelivery(record.kind))
    }

    let sent = 0
    let removed = 0
    let failed = 0
    for (const device of await db.devicesOf(record.recipientId)) {
      try {
        const outcome = await sendTo(device, message)
        if (outcome === 'sent') sent += 1
        else if (outcome === 'unconfigured') logger.warn('push.channel_not_configured', { kind: device.kind })
        else {
          await db.remove(device.id)
          removed += 1
        }
      } catch (error) {
        failed += 1
        logger.warn('push.send_failed', { kind: device.kind, reason: error instanceof Error ? error.message : 'unknown' })
      }
    }
    logger.info('push.done', { kind: record.kind, sent, removed, failed })
    return json(200, { sent, removed, failed })
  }
}
