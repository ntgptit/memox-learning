import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { parseAppConfig, type AppConfig } from '@/infrastructure/env'

import { watchForStaleBuild } from './stale-build'

function mediaProxyTarget(input: RequestInfo | URL, supabaseUrl: string): RequestInfo | URL {
  if (!import.meta.env.DEV || import.meta.env.MODE === 'test') return input
  const prefix = `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/media`
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
  if (!raw.startsWith(prefix)) return input
  const proxied = `/__supabase/functions/v1/media${raw.slice(prefix.length)}`
  return input instanceof Request ? new Request(proxied, input) : proxied
}

export function createSupabaseClient(config: AppConfig): SupabaseClient {
  return createClient(config.supabaseUrl, config.supabasePublishableKey, {
    global: { fetch: watchForStaleBuild((input, init) => fetch(mediaProxyTarget(input, config.supabaseUrl), init)) },
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      flowType: 'pkce',
      detectSessionInUrl: false,
    },
  })
}

let shared: SupabaseClient | null | undefined

export function getSupabaseClient(env: Record<string, unknown> = import.meta.env): SupabaseClient | null {
  if (shared !== undefined) return shared
  try {
    shared = createSupabaseClient(parseAppConfig(env))
  } catch {
    shared = null
  }
  return shared
}
