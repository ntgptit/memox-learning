// Fake answers of the server RPCs behind the curated decks (S20 Bộ thẻ mẫu, S21 the preview; and the Bộ thẻ mẫu block of the Học page), for
// `verify:screen --rpc curated`: the backend is cut there and the library is server data only. Data only, in the shape of
// apps/web/src/features/curated/data/curated-library.ts; the sample is the concept's (docs/process/ui-exemplars/client S20, S21). The languages are
// the library seed's (1 en, 2 vi). No number here is a rule of the app.

export const CURATED_DECK_ID = '00000000-0000-4000-8000-0000000cd000'

const DECKS = [
  ['Airport', 'Ở sân bay', 40, [{ kind: 'topic', name: 'Du lịch' }]],
  ['Hospital', 'Ở bệnh viện', 32, [{ kind: 'topic', name: 'Giao tiếp' }]],
  ['Coffee shop', 'Gọi đồ ở quán cà phê', 28, [{ kind: 'topic', name: 'Giao tiếp' }]],
  ['Market', 'Đi chợ', 30, [{ kind: 'topic', name: 'Du lịch' }]],
].map(([first, second, count, tags], index) => ({
  id: `00000000-0000-4000-8000-0000000cd00${index}`, first_language_id: 1, second_language_id: 2, first_name: first, second_name: second, description: '',
  version: 1, card_count: count, source_name: 'MemoX', tags, my_copies: index === 1 ? 1 : 0, my_latest_version: index === 1 ? 1 : null,
}))

const PREVIEW = {
  ...DECKS[0],
  cards: [['passport', 'hộ chiếu'], ['boarding pass', 'thẻ lên máy bay'], ['departure', 'xuất cảnh'], ['checked baggage', 'hành lý ký gửi'], ['exchange', 'đổi tiền'], ['duty free', 'cửa hàng miễn thuế']]
    .map(([first, second]) => ({ first_text: first, first_transcription: null, first_example: null, second_text: second, second_transcription: null, second_example: null })),
}

/** The answer of one RPC, or undefined for one this fixture does not serve. The empty state (verify-screen's empty run) has nothing published. */
export function curatedAnswer(name, body = {}, state = '') {
  if (name === 'fc_content_list_curated_decks') return state === 'empty' ? [] : DECKS
  if (name === 'fc_content_get_curated_deck_preview') return state !== 'empty' && body.p_id === CURATED_DECK_ID ? PREVIEW : null
  return undefined
}
