import { z } from 'zod'

const envSchema = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  VITE_POWERSYNC_URL: z.union([z.url(), z.literal('')]).optional(),
})

export interface AppConfig {
  supabaseUrl: string
  supabasePublishableKey: string
  powerSyncUrl: string | undefined
}

export function parseAppConfig(env: Record<string, unknown>): AppConfig {
  const parsed = envSchema.safeParse(env)
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ')
    throw new Error(`Invalid app configuration (${fields}). Copy .env.example to .env.local and fill it in.`)
  }
  return {
    supabaseUrl: parsed.data.VITE_SUPABASE_URL,
    supabasePublishableKey: parsed.data.VITE_SUPABASE_PUBLISHABLE_KEY,
    powerSyncUrl: parsed.data.VITE_POWERSYNC_URL || undefined,
  }
}
