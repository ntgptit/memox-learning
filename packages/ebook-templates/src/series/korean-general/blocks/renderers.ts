import type { EbookCustomBlockRenderer } from '../../../core/kit/contract.ts'
import { KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID } from './pronunciation-rule-box.schema.ts'
import { renderPronunciationRuleBox } from './pronunciation-rule-box.tsx'

export const koreanGeneralSeriesCustomBlockRenderers: Readonly<Record<string, EbookCustomBlockRenderer>> = {
  [KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID]: renderPronunciationRuleBox,
}
