// Edge Function "push": sends a push to the recipient's devices when a notification of a pushed kind is inserted
// (docs/product/features/notifications.md N8). Called by a Supabase database webhook on INSERT into public.notifications,
// authenticated with the shared secret PUSH_WEBHOOK_SECRET (deployed with verify_jwt off: the caller is the database, not a user).
// Android goes through FCM HTTP v1 (core/fcm.ts), browsers through Web Push with VAPID (npm:web-push). The logic is in core/.
//
// Secrets (supabase secrets set ...): PUSH_WEBHOOK_SECRET, and at least one channel: FCM_SERVICE_ACCOUNT_JSON (Android) and/or
// VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (web). A channel left unset skips its devices and keeps them.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform.
import { createClient } from '@supabase/supabase-js'
import webpush from 'web-push'

import { ConfigError, readConfig } from './core/config.ts'
import { createFcmSender } from './core/fcm.ts'
import { createHandler, type Logger, type PushDevice } from './core/handler.ts'

declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (request: Request) => Response | Promise<Response>): unknown
}

const logger: Logger = {
  info: (event, fields) => console.log(JSON.stringify({ level: 'info', event, ...fields })),
  warn: (event, fields) => console.warn(JSON.stringify({ level: 'warn', event, ...fields })),
  error: (event, fields) => console.error(JSON.stringify({ level: 'error', event, ...fields })),
}

function build(): (request: Request) => Promise<Response> {
  const config = readConfig((name) => Deno.env.get(name))
  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (url === undefined || serviceKey === undefined) throw new ConfigError(['SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing'])

  // The service-role client never leaves this function.
  const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { vapid } = config
  if (vapid !== null) webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey)
  const fcm = config.fcm === null ? null : createFcmSender(config.fcm)

  return createHandler({
    webhookSecret: config.webhookSecret,
    logger,
    db: {
      async devicesOf(userId) {
        const { data, error } = await supabase.from('push_devices').select('id, kind, token, keys').eq('user_id', userId)
        if (error !== null) throw error
        return (data ?? []) as PushDevice[]
      },
      async remove(deviceId) {
        const { error } = await supabase.from('push_devices').delete().eq('id', deviceId)
        if (error !== null) throw error
      },
    },
    senders: {
      fcm: fcm === null ? null : (token, message) => fcm.send(token, message),
      webPush:
        vapid === null
          ? null
          : async (device, message, delivery) => {
              try {
                await webpush.sendNotification(device, JSON.stringify(message), { TTL: delivery.ttlSeconds, topic: delivery.topic })
                return 'sent'
              } catch (error) {
                const status = (error as { statusCode?: number }).statusCode
                if (status === 404 || status === 410) return 'gone'
                throw error
              }
            },
    },
  })
}

let handler: ((request: Request) => Promise<Response>) | null = null

Deno.serve(async (request) => {
  try {
    handler ??= build()
  } catch (error) {
    // A missing secret is an operator problem: say which setting in the log, nothing to the caller.
    logger.error('push.not_configured', { problems: error instanceof ConfigError ? error.problems : ['unexpected startup error'] })
    return new Response(JSON.stringify({ error: 'not_configured' }), { status: 503, headers: { 'Content-Type': 'application/json' } })
  }
  return handler(request)
})
