// Edge Function "media": the only place that holds Cloudflare R2 credentials and the Supabase service-role key.
// The admin screen calls it (POST, JSON, {action: ...}), and so do readers of stories for the signed URLs of their chapters and the
// scheduler that publishes those chapters (core/story-editions.ts); it verifies the caller's JWT with the auth server, lets the database
// decide what the caller may do (supabase/migrations/20261111000000_media_r2.sql) and talks to R2. The logic is in core/ (plain
// TypeScript, tested with Node); this file only wires it to Deno, supabase-js and fetch.
//
// Secrets (supabase secrets set ...): R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, MEDIA_PUBLIC_BASE_URL,
// MEDIA_ALLOWED_ORIGINS, and optionally R2_BUCKET_DRAFT, R2_BUCKET_PUBLIC, R2_BUCKET_STORY_EDITIONS, MEDIA_CLEANUP_SECRET, CF_ZONE_ID, CF_API_TOKEN.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform. See docs/runbooks/media-r2.md.
import { createClient } from '@supabase/supabase-js'

import { createCloudflarePurger, noCdnPurger } from './core/cdn.ts'
import { ConfigError, readConfig } from './core/config.ts'
import { createRpcDatabase, type RpcClient } from './core/database.ts'
import { createHandler, type UserVerifier } from './core/handler.ts'
import { R2Storage } from './core/r2-storage.ts'
import { createMediaService, type Logger } from './core/service.ts'
import { createStoryEditionDatabase } from './core/story-edition-database.ts'
import { createStoryEditionService } from './core/story-editions.ts'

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

  // The service-role client never leaves this function; it runs the service_* RPCs and checks tokens with the auth server.
  const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const verifier: UserVerifier = {
    async verify(token) {
      const { data, error } = await supabase.auth.getUser(token)
      if (error !== null || data.user === null) return null
      return { id: data.user.id }
    },
  }
  const storage = new R2Storage({
    accountId: config.accountId,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    buckets: { draft: config.draftBucket, public: config.publicBucket, editions: config.editionsBucket },
    publicBaseUrl: config.publicBaseUrl,
    fetch: (input, init) => fetch(input, init),
    now: () => new Date(),
    sleep: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
  })
  const cdn = config.cdnPurge === null ? noCdnPurger : createCloudflarePurger({ ...config.cdnPurge, fetch: (input, init) => fetch(input, init) })
  const db = createRpcDatabase(supabase as unknown as RpcClient)
  // A client that carries the caller's own token, so PostgreSQL sees that person (auth.uid()) and not the service role. It is
  // made per request and holds the publishable key when the platform provides one: a reader's call needs no service key.
  const userKey = Deno.env.get('SUPABASE_ANON_KEY') ?? serviceKey
  const asUser = (token: string): RpcClient =>
    createClient(url, userKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } }) as unknown as RpcClient
  const editions = createStoryEditionService({
    db: createStoryEditionDatabase(supabase as unknown as RpcClient, asUser),
    storage,
    isEditor: (actor) => db.isEditor(actor),
    config,
    logger,
    now: () => new Date(),
  })
  const service = createMediaService({
    db,
    storage,
    cdn,
    config,
    logger,
    now: () => new Date(),
    fetch: (input, init) => fetch(input, init),
    newId: () => crypto.randomUUID(),
  })
  return createHandler({ config, verifier, service, editions, logger })
}

let handler: ((request: Request) => Promise<Response>) | null = null

Deno.serve(async (request) => {
  try {
    handler ??= build()
  } catch (error) {
    // A missing secret is an operator problem: say which setting in the log, nothing to the caller.
    logger.error('media.not_configured', { problems: error instanceof ConfigError ? error.problems : ['unexpected startup error'] })
    return new Response(JSON.stringify({ error: { code: 'internal', message: 'The media service is not configured.' } }), { status: 503, headers: { 'Content-Type': 'application/json' } })
  }
  return handler(request)
})
