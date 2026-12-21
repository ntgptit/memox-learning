// Edge Function "srs-reminders": server side of the hybrid review reminders (M41, docs/plans/2026-12-18-srs-reminder-hybrid-design.md
// section 3.3). Called at most once a minute by public.fc_srs_dispatch_reminders (pg_cron + pg_net) when a schedule has work,
// authenticated with the shared secret SRS_REMINDERS_WEBHOOK_SECRET (deployed with verify_jwt off: the caller is the database).
// The engine is a byte copy of packages/srs-reminder (core/engine, scripts/sync-srs-reminder-engine.mjs); the logic is in core/.
//
// Secrets (supabase secrets set ...): SRS_REMINDERS_WEBHOOK_SECRET, and for Web Push the VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
// VAPID_SUBJECT of the push function (without them reminders are still written to the inbox, no push is sent).
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform. Runbook: docs/runbooks/push-notifications.md.
import { createClient } from '@supabase/supabase-js'
import webpush from 'web-push'

import { createSrsRemindersHandler, type Logger } from './core/handler.ts'
import type { ClaimedSchedule } from './core/plan.ts'

declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (request: Request) => Response | Promise<Response>): unknown
}

const logger: Logger = {
  info: (event, fields) => console.log(JSON.stringify({ level: 'info', event, ...fields })),
  warn: (event, fields) => console.warn(JSON.stringify({ level: 'warn', event, ...fields })),
  error: (event, fields) => console.error(JSON.stringify({ level: 'error', event, ...fields })),
}

class NotConfiguredError extends Error {}

function build(): (request: Request) => Promise<Response> {
  const secret = Deno.env.get('SRS_REMINDERS_WEBHOOK_SECRET')?.trim() ?? ''
  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (secret === '' || url === undefined || serviceKey === undefined) throw new NotConfiguredError('SRS_REMINDERS_WEBHOOK_SECRET, SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing')

  const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const [publicKey, privateKey, subject] = ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'].map((name) => Deno.env.get(name)?.trim() ?? '')
  const webPushReady = publicKey !== '' && privateKey !== '' && subject !== ''
  if (webPushReady) webpush.setVapidDetails(subject, publicKey, privateKey)
  else logger.warn('srs_reminders.web_push_not_configured')

  return createSrsRemindersHandler({
    webhookSecret: secret,
    logger,
    now: () => new Date(),
    elapsedMs: (() => {
      const started = performance.now()
      return () => performance.now() - started
    })(),
    computeClock: () => performance.now(),
    db: {
      async claim(limit) {
        const { data, error } = await supabase.rpc('fc_srs_claim_reminder_batch', { p_limit: limit })
        if (error !== null) throw error
        return (data ?? []) as ClaimedSchedule[]
      },
      async apply(input) {
        const { data, error } = await supabase.rpc('fc_srs_apply_reminder_result', {
          p_user_id: input.userId,
          p_lease_id: input.leaseId,
          p_claimed_version: input.claimedVersion,
          p_next_reminder_at: input.nextReminderAt?.toISOString() ?? null,
          p_reminder: input.reminder,
        })
        if (error !== null) throw error
        const row = (data as { status: 'applied' | 'stale_input' | 'stale_lease'; notification_id: string | null }[] | null)?.[0]
        return { status: row?.status ?? 'stale_lease', notificationId: row?.notification_id ?? null }
      },
      async removeDevice(deviceId) {
        const { error } = await supabase.from('push_devices').delete().eq('id', deviceId)
        if (error !== null) throw error
      },
      async releaseLease(userId, leaseId) {
        const { error } = await supabase.rpc('fc_srs_release_reminder_lease', { p_user_id: userId, p_lease_id: leaseId })
        if (error !== null) throw error
      },
    },
    sendWebPush: webPushReady
      ? async (device, message, delivery, timeoutMs) => {
          try {
            await webpush.sendNotification(device, JSON.stringify(message), { TTL: delivery.ttlSeconds, topic: delivery.topic, timeout: timeoutMs })
            return 'sent'
          } catch (error) {
            const status = (error as { statusCode?: number }).statusCode
            if (status === 404 || status === 410) return 'gone'
            throw error
          }
        }
      : null,
  })
}

Deno.serve(async (request) => {
  let handler: (request: Request) => Promise<Response>
  try {
    handler = build()
  } catch (error) {
    logger.error('srs_reminders.not_configured', { problem: error instanceof NotConfiguredError ? error.message : 'unexpected startup error' })
    return new Response(JSON.stringify({ error: 'not_configured' }), { status: 503, headers: { 'Content-Type': 'application/json' } })
  }
  return handler(request)
})
