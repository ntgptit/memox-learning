import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { deleteMediaRule, loadCatalogue, saveEntry, saveLanguage, saveMediaRule, setLanguageGenders } from './catalogue-admin'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

describe('loadCatalogue', () => {
  it('maps the three catalogues to camelCase, numbers as numbers', async () => {
    const client = clientReturning({
      data: {
        languages: [{ id: 4, code: 'ar', name: 'Arabic', native_name: 'العربية', iso639_1: 'ar', iso639_3: 'ara', locale: 'ar', text_direction: 'rtl', kind: 'language', sort_group: 1, importance: 80, is_active: true, gender_ids: [1, 2], gender_usage: { '2': 3 }, usage: 5 }],
        parts_of_speech: [{ id: 2, code: 'noun', abbreviation: 'n.', label_vi: 'Danh từ', label_en: 'Noun', is_active: false, usage: 9 }],
        genders: [],
        study_games: [{ id: 1, code: 'review', sort_order: 1, usage: '40' }],
        media_rules: [{ mime_type: 'audio/mpeg', kind: 'audio', extension: 'mp3', max_bytes: '104857600', sniff_format: 'mp3', usage: 2 }],
      },
      error: null,
    })
    await expect(loadCatalogue(client)).resolves.toEqual({
      languages: [{ id: 4, code: 'ar', name: 'Arabic', nativeName: 'العربية', iso6391: 'ar', iso6393: 'ara', locale: 'ar', textDirection: 'rtl', kind: 'language', sortGroup: 1, importance: 80, isActive: true, genderIds: [1, 2], genderUsage: { 2: 3 }, usage: 5 }],
      partsOfSpeech: [{ id: 2, code: 'noun', abbreviation: 'n.', labelVi: 'Danh từ', labelEn: 'Noun', isActive: false, usage: 9 }],
      genders: [],
      studyGames: [{ id: 1, code: 'review', sortOrder: 1, usage: 40 }],
      mediaRules: [{ mimeType: 'audio/mpeg', kind: 'audio', extension: 'mp3', maxBytes: 104857600, sniffFormat: 'mp3', usage: 2 }],
    })
    expect(client.rpc).toHaveBeenCalledWith('fc_reference_list_catalogue')
  })

  it('throws what the server refused with', async () => {
    const refusal = { code: '42501', message: 'admin or editor role required' }
    await expect(loadCatalogue(clientReturning({ data: null, error: refusal }))).rejects.toBe(refusal)
  })
})

describe('saving', () => {
  it('sends a language with the RPC argument names and resolves to its id', async () => {
    const client = clientReturning({ data: 1000, error: null })
    const input = { id: null, code: 'de', name: 'German', nativeName: 'Deutsch', iso6391: 'de', iso6393: 'deu', locale: 'de-DE', textDirection: 'ltr' as const, kind: 'language' as const, sortGroup: 1, importance: 50, isActive: true }
    await expect(saveLanguage(client, input)).resolves.toBe(1000)
    expect(client.rpc).toHaveBeenCalledWith('fc_reference_save_language', {
      p_id: null, p_code: 'de', p_name: 'German', p_native_name: 'Deutsch', p_iso639_1: 'de', p_iso639_3: 'deu', p_locale: 'de-DE', p_text_direction: 'ltr', p_kind: 'language', p_sort_group: 1, p_importance: 50, p_is_active: true,
    })
  })

  it('sends a part of speech or a gender to its own RPC', async () => {
    const input = { id: 2, code: 'noun', abbreviation: 'n.', labelVi: 'Danh từ', labelEn: 'Noun', isActive: false }
    const parts = clientReturning({ data: 2, error: null })
    await saveEntry(parts, 'partOfSpeech', input)
    expect(parts.rpc).toHaveBeenCalledWith('fc_reference_save_part_of_speech', { p_id: 2, p_code: 'noun', p_abbreviation: 'n.', p_label_vi: 'Danh từ', p_label_en: 'Noun', p_is_active: false })
    const genders = clientReturning({ data: 2, error: null })
    await saveEntry(genders, 'gender', input)
    expect(genders.rpc).toHaveBeenCalledWith('fc_reference_save_gender', expect.objectContaining({ p_id: 2 }))
  })

  it('sets the genders of a language and throws a refusal', async () => {
    const client = clientReturning({ data: null, error: null })
    await setLanguageGenders(client, 4, [2, 3])
    expect(client.rpc).toHaveBeenCalledWith('fc_reference_set_language_genders', { p_language: 4, p_genders: [2, 3] })
    const refusal = { code: '23503', message: 'in use' }
    await expect(setLanguageGenders(clientReturning({ data: null, error: refusal }), 4, [])).rejects.toBe(refusal)
  })
})

describe('media rules', () => {
  it('saves a rule with the RPC argument names', async () => {
    const client = clientReturning({ data: null, error: null })
    await saveMediaRule(client, { mimeType: 'audio/x-m4a', kind: 'audio', extension: 'm4a', maxBytes: 20971520, sniffFormat: 'mp4' })
    expect(client.rpc).toHaveBeenCalledWith('fc_media_save_media_rule', { p_mime: 'audio/x-m4a', p_kind: 'audio', p_extension: 'm4a', p_max_bytes: 20971520, p_sniff_format: 'mp4' })
  })

  it('deletes a rule and throws a refusal', async () => {
    const client = clientReturning({ data: null, error: null })
    await deleteMediaRule(client, 'audio/x-m4a')
    expect(client.rpc).toHaveBeenCalledWith('fc_media_delete_media_rule', { p_mime: 'audio/x-m4a' })
    const refusal = { code: '23503', message: 'in use' }
    await expect(deleteMediaRule(clientReturning({ data: null, error: refusal }), 'image/webp')).rejects.toBe(refusal)
  })
})
