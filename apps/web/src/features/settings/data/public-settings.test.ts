import { describe, expect, it, vi } from 'vitest'

import { FLAGS_OFF, flagsFrom, readPublicFlags } from './public-settings'

describe('public flags', () => {
  it('is on only for a JSON true of a known switch', () => {
    expect(flagsFrom({ 'feature.private_exam_publish': true, 'support.contact_email': 'x' })).toEqual({ 'feature.private_exam_publish': true })
    expect(flagsFrom({ 'feature.private_exam_publish': 'true' })).toEqual(FLAGS_OFF)
    expect(flagsFrom({})).toEqual(FLAGS_OFF)
    expect(flagsFrom(null)).toEqual(FLAGS_OFF)
    expect(flagsFrom([true])).toEqual(FLAGS_OFF)
  })

  it('reads fc_admin_get_public_settings and passes a refusal on', async () => {
    const ok = { rpc: vi.fn().mockResolvedValue({ data: { 'feature.private_exam_publish': true }, error: null }) }
    expect(await readPublicFlags(ok as never)).toEqual({ 'feature.private_exam_publish': true })
    expect(ok.rpc).toHaveBeenCalledWith('fc_admin_get_public_settings')
    const refused = { rpc: vi.fn().mockResolvedValue({ data: null, error: new Error('denied') }) }
    await expect(readPublicFlags(refused as never)).rejects.toThrow('denied')
  })
})
