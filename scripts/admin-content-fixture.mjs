// Fake answers of the server RPCs behind the library and story pages of the admin site (M24 24.2n: tags, sources, curated decks, media, stories,
// comment moderation), merged into the admin fixture (`verify:screen --rpc admin`). Data only, in the shape the app's readers parse
// (features/content/data, features/media/data, features/stories/data). Names long and short, one archived or unpublished of each. No number is a rule.

const page = (rows, body) => rows.slice(body.p_offset ?? 0, (body.p_offset ?? 0) + (body.p_limit ?? 20)).map((row) => ({ ...row, total: rows.length }))

// The tags of SCR-A-CONTENT-TAGS: every kind, one very long name, one archived.
const TAGS = [
  ['exam', 'topik-1', 'TOPIK I'],
  ['exam', 'topik-2', 'TOPIK II'],
  ['level', 'so-cap', 'Sơ cấp'],
  ['level', 'trung-cap', 'Trung cấp'],
  ['topic', 'du-lich', 'Du lịch'],
  ['topic', 'giao-tiep-noi-cong-so-va-hop-hanh', 'Giao tiếp nơi công sở và họp hành với đối tác nước ngoài'],
  ['topic', 'am-thuc', 'Ẩm thực', true],
  ['skill', 'nghe', 'Nghe'],
  ['skill', 'doc', 'Đọc'],
].map(([kind, slug, name, archived = false], index) => ({ id: `00000000-0000-4000-8000-0000000d${String(index + 1).padStart(4, '0')}`, kind, slug, name, sort_order: index, archived }))

// The sources of SCR-A-CONTENT-SOURCES: self-authored, licensed with its proof, unknown, one archived, one without author or link.
const SOURCES = [
  { name: 'MemoX biên soạn', author: 'Nhóm nội dung MemoX', url: null, license: 'self_authored', license_note: null },
  { name: 'Từ điển cơ bản tiếng Hàn của Viện Quốc ngữ Quốc gia', author: 'National Institute of Korean Language', url: 'https://krdict.korean.go.kr', license: 'licensed', license_note: 'CC BY-SA 2.0 KR' },
  { name: 'Đề thi TOPIK công khai', author: 'NIIED', url: 'https://www.topik.go.kr', license: 'licensed', license_note: 'Đề đã công bố, dùng cho luyện tập' },
  { name: 'Sưu tầm', author: null, url: null, license: 'unknown', license_note: null },
  { name: 'Giáo trình cũ 2019', author: 'Cô Lan', url: null, license: 'self_authored', license_note: null, archived: true },
].map((row, index) => ({ id: `00000000-0000-4000-8000-0000000e${String(index + 1).padStart(4, '0')}`, archived: false, ...row }))

// The library files of SCR-A-CONTENT-MEDIA: every kind, drafts and published ones, modules/entities, usage counts, a long file name; the type rules of the upload form.
const MEDIA = [
  ['audio', 'audio/mpeg', 'topik-2-nghe-cau-01.mp3', 1_480_000, 'published', 'exams', 'exam', '00000000-0000-4000-8000-0000000e0101', 'TOPIK II · Đề mẫu 01', 2, 2],
  ['image', 'image/png', 'san-bay-quay-thu-tuc.png', 640_000, 'published', 'stories', 'story', '00000000-0000-4000-8000-0000000b0101', 'Buổi sáng ở Seoul', 1, 1],
  ['document', 'application/pdf', 'de-luyen-tap-05-phan-doc-va-loi-giai-chi-tiet-cua-giao-vien.pdf', 3_200_000, 'draft', 'exams', 'exam', '00000000-0000-4000-8000-0000000e0101', 'TOPIK II · Đề mẫu 01', 1, 0],
  ['video', 'video/mp4', 'hoi-thoai-quan-ca-phe.mp4', 18_400_000, 'draft', 'shared', null, null, null, 0, 0],
  ['image', 'image/webp', 'benh-vien.webp', 120_000, 'draft', null, null, null, null, 0, 0],
].map(([kind, mime, name, size, status, module, context_entity_type, context_entity_id, context_entity_label, usage_count, published_usage_count], index) => ({
  id: `00000000-0000-4000-8000-0000000f${String(index + 1).padStart(4, '0')}`,
  object_path: `system/${name}`,
  kind,
  mime_type: mime,
  size_bytes: size,
  original_name: name,
  status,
  created_at: `2026-12-0${8 - index}T03:00:00Z`,
  module,
  context_entity_type,
  context_entity_id,
  context_entity_label,
  usage_count,
  published_usage_count,
}))
const MEDIA_CONTEXT_ENTITIES = [
  { module: 'exams', entity_type: 'exam', entity_id: '00000000-0000-4000-8000-0000000e0101', label: 'TOPIK II · Đề mẫu 01', sublabel: 'topik-2-01', media_count: 2 },
  { module: 'stories', entity_type: 'story', entity_id: '00000000-0000-4000-8000-0000000b0101', label: 'Buổi sáng ở Seoul', sublabel: 'published', media_count: 1 },
]
const MEDIA_USAGES = [
  { module: 'exams', entity_type: 'exam', entity_id: '00000000-0000-4000-8000-0000000e0101', entity_label: 'TOPIK II · Đề mẫu 01', role: 'exam_audio', usage_state: 'published' },
]
const MEDIA_RULES = [
  ['audio/mpeg', 'audio', 'mp3', 10], ['audio/mp4', 'audio', 'm4a', 10], ['image/png', 'image', 'png', 5], ['image/jpeg', 'image', 'jpg', 5], ['image/webp', 'image', 'webp', 5],
  ['application/pdf', 'document', 'pdf', 20], ['video/mp4', 'video', 'mp4', 100], ['video/webm', 'video', 'webm', 100],
].map(([mime, kind, extension, mb]) => ({ mime_type: mime, kind, extension, max_bytes: mb * 1024 * 1024 }))

// The curated decks of SCR-A-CONTENT-DECKS and SCR-A-CURATED-DECK: every status, a long name, a top deck holding two sub-decks (one of them the
// deck the page opens), the languages of the forms (the catalogue table, read with client.from('languages')).
export const CURATED_ROOT_ID = '00000000-0000-4000-8000-0000000a1000'
export const CURATED_DECK_ID = '00000000-0000-4000-8000-0000000a1001'
const LANGUAGES = [{ id: 1, code: 'en', name: 'English' }, { id: 3, code: 'ko', name: 'Korean' }, { id: 2, code: 'vi', name: 'Vietnamese' }]
const ROOTS = [
  [CURATED_ROOT_ID, 'TOPIK I: 800 từ thường gặp', 'draft', 3, 2, 186],
  ['00000000-0000-4000-8000-0000000a2000', 'Giao tiếp ở sân bay', 'published', 2, 0, 40],
  ['00000000-0000-4000-8000-0000000a3000', 'Ở bệnh viện', 'review', 1, 0, 32],
  ['00000000-0000-4000-8000-0000000a4000', 'Từ vựng chủ đề công sở, họp hành và trao đổi với đối tác nước ngoài', 'draft', 1, 0, 0],
  ['00000000-0000-4000-8000-0000000a5000', 'Mua sắm', 'archived', 4, 0, 28],
].map(([id, name, status, version, subs, cards], index) => ({
  id, first_language_id: 3, second_language_id: 2, first_name: name, second_name: '', status, version, source_id: SOURCES[0].id, card_total: cards, sub_deck_total: subs, updated_at: `2026-12-0${9 - index}T03:00:00Z`,
}))
const TREE = [
  { id: CURATED_ROOT_ID, parent_id: null, first_name: ROOTS[0].first_name, second_name: '', card_count: 0 },
  { id: CURATED_DECK_ID, parent_id: CURATED_ROOT_ID, first_name: 'Bài 1: Chào hỏi', second_name: '', card_count: 6 },
  { id: '00000000-0000-4000-8000-0000000a1002', parent_id: CURATED_ROOT_ID, first_name: 'Bài 2: Gia đình', second_name: '', card_count: 180 },
]
const CARDS = [['안녕하세요', 'an-nyeong-ha-se-yo', 'Xin chào'], ['감사합니다', 'gam-sa-ham-ni-da', 'Cảm ơn'], ['죄송합니다', null, 'Xin lỗi'], ['네', null, 'Vâng, dạ'], ['아니요', null, 'Không'], ['처음 뵙겠습니다', 'cheo-eum boep-get-seum-ni-da', 'Rất vui được gặp lần đầu (câu chào trang trọng khi mới quen)']]
  .map(([first, transcription, second], index) => ({ id: `card-${index + 1}`, position: index + 1, first_text: first, first_transcription: transcription, first_example: null, first_note: null, second_text: second, second_transcription: null, second_example: null, second_note: null }))
const deckOf = (id, cards) => {
  const node = TREE.find((row) => row.id === id) ?? TREE[1]
  return {
    deck: { id: node.id, first_language_id: 3, second_language_id: 2, first_name: node.first_name, second_name: '', description: node.parent_id === null ? 'Từ vựng TOPIK I theo bài, mỗi bài một bộ con.' : '', source_id: SOURCES[0].id, status: 'draft', version: 3, updated_at: '2026-12-09T03:00:00Z', parent_id: node.parent_id },
    cards: node.parent_id === null ? [] : cards,
    tag_ids: [TAGS[0].id, TAGS[2].id],
    root_id: CURATED_ROOT_ID,
    tree: TREE,
  }
}
const EDITOR_DECKS = TREE.map((node) => ({ id: node.id, first_language_id: 3, second_language_id: 2, first_name: node.first_name, second_name: '', status: 'draft', version: 3, source_id: SOURCES[0].id, card_count: node.card_count, tag_ids: [], updated_at: '2026-12-09T03:00:00Z', parent_id: node.parent_id }))

const ANSWERS = {
  fc_content_list_curated_decks_page: (body) => page(ROOTS, body),
  fc_content_get_curated_deck: (body) => deckOf(body.p_id, CARDS),
  fc_content_list_curated_decks_editor: () => EDITOR_DECKS,
  fc_content_list_content_tags: () => TAGS.map(({ archived, ...row }) => ({ ...row, archived_at: archived ? '2026-11-01T00:00:00Z' : null })),
  fc_content_list_content_sources: () => SOURCES.map(({ archived, ...row }) => ({ ...row, archived_at: archived ? '2026-11-01T00:00:00Z' : null })),
  'table:languages': () => LANGUAGES,
  fc_media_list_media_page: (body) => page(MEDIA, body),
  fc_media_get_media_rules: () => MEDIA_RULES,
  fc_media_list_context_entities: () => MEDIA_CONTEXT_ENTITIES,
  fc_media_get_asset_usages: () => MEDIA_USAGES,
  fc_content_list_content_tags_page: (body) => page(TAGS, body),
  fc_content_list_content_sources_page: (body) => page(SOURCES, body),
}

/** The reads that are lists: the empty state answers them with no rows. */
export const CONTENT_LISTS = ['fc_content_list_content_tags_page', 'fc_content_list_content_sources_page', 'fc_media_list_media_page', 'fc_content_list_curated_decks_page']

/** The empty state of a page of one record: the deck page shows a deck without cards. */
export const CONTENT_EMPTY = {
  fc_content_get_curated_deck: (body) => deckOf(body.p_id, []),
}

export const CONTENT_ANSWERS = ANSWERS
