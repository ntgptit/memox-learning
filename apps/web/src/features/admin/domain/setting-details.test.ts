import { describe, expect, it } from 'vitest'

import { checkSettingDetails, settingDetailsDraftOf } from './setting-details'

describe('checkSettingDetails', () => {
  it('trims the description and parses the default in the type of the setting', () => {
    expect(checkSettingDetails('number', { description: '  Số ngày.  ', defaultDraft: '30' })).toEqual({ ok: true, input: { description: 'Số ngày.', defaultValue: 30 } })
    expect(checkSettingDetails('string', { description: '', defaultDraft: 'MemoX' })).toEqual({ ok: true, input: { description: '', defaultValue: 'MemoX' } })
    expect(checkSettingDetails('boolean', { description: 'Bật chat', defaultDraft: 'true' })).toEqual({ ok: true, input: { description: 'Bật chat', defaultValue: true } })
  })

  it('reports a description over 300 characters and a default of the wrong type', () => {
    expect(checkSettingDetails('number', { description: 'x'.repeat(301), defaultDraft: 'ba mươi' })).toEqual({ ok: false, problems: ['description', 'defaultValue'] })
  })

  it('starts from the stored description and default', () => {
    expect(settingDetailsDraftOf({ description: 'Mô tả', defaultValue: 20 })).toEqual({ description: 'Mô tả', defaultDraft: '20' })
    expect(settingDetailsDraftOf({ description: 'Bật', defaultValue: false })).toEqual({ description: 'Bật', defaultDraft: 'false' })
  })
})
