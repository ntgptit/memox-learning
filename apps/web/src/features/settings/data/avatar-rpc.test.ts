import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

const media = vi.hoisted(() => ({ uploadMedia: vi.fn(), readMediaUrl: vi.fn() }))
vi.mock('@/features/media', () => media)

import { readMyAvatarId, removeMyAvatar, replaceMyAvatar } from './avatar-rpc'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

describe('avatar rpc', () => {
  it('reads the picture id, null when there is none', async () => {
    expect(await readMyAvatarId(clientReturning({ data: 'a1', error: null }))).toBe('a1')
    expect(await readMyAvatarId(clientReturning({ data: null, error: null }))).toBeNull()
  })

  it('uploads into the avatar space, then attaches the asset', async () => {
    media.uploadMedia.mockResolvedValue('asset-1')
    const client = clientReturning({ data: 'asset-1', error: null })
    const file = new File(['x'], 'avatar.webp', { type: 'image/webp' })
    expect(await replaceMyAvatar(client, file)).toBe('asset-1')
    expect(media.uploadMedia).toHaveBeenCalledWith(client, file, 'avatar.webp', { space: 'avatar' })
    expect(client.rpc).toHaveBeenCalledWith('fc_accounts_set_my_avatar', { p_asset: 'asset-1' })
  })

  it('does not attach when the upload failed, and reports a refused attach', async () => {
    media.uploadMedia.mockRejectedValue(new Error('upload'))
    const client = clientReturning({ data: null, error: null })
    await expect(replaceMyAvatar(client, new File(['x'], 'a.webp'))).rejects.toThrow('upload')
    expect(client.rpc).not.toHaveBeenCalled()
    media.uploadMedia.mockResolvedValue('asset-2')
    await expect(replaceMyAvatar(clientReturning({ data: null, error: new Error('42501') }), new File(['x'], 'a.webp'))).rejects.toThrow('42501')
  })

  it('removes the picture', async () => {
    const client = clientReturning({ data: null, error: null })
    await removeMyAvatar(client)
    expect(client.rpc).toHaveBeenCalledWith('fc_accounts_remove_my_avatar')
  })
})
