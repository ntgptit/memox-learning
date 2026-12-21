import { describe, expect, it } from 'vitest'

import { parseAppConfig } from './env'

describe('parseAppConfig', () => {
  it('reads Supabase settings and treats an empty PowerSync URL as not configured', () => {
    expect(
      parseAppConfig({
        VITE_SUPABASE_URL: 'https://zrzibcjffwozemjlmdcp.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x',
        VITE_POWERSYNC_URL: '',
      }),
    ).toEqual({
      supabaseUrl: 'https://zrzibcjffwozemjlmdcp.supabase.co',
      supabasePublishableKey: 'sb_publishable_x',
      powerSyncUrl: undefined,
    })
  })

  it('names the missing fields without echoing values', () => {
    expect(() => parseAppConfig({ VITE_SUPABASE_URL: 'not a url' })).toThrow(
      'Invalid app configuration (VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY)',
    )
  })
})
