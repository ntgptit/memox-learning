import '../../../series/korean-general/styles/series.css'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { koreanGeneralSeriesKit } from '../../../series/korean-general/kit.tsx'
import { renderPronunciationRuleBox } from '../../../series/korean-general/pronunciation-rule-box.tsx'
import { BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID, koreanGeneralBook2Manifest } from './manifest.ts'

export { koreanGeneralBook2Manifest } from './manifest.ts'

export const koreanGeneralBook2Volume: EbookVolumeDefinition = {
  ...koreanGeneralBook2Manifest,
  kit: koreanGeneralSeriesKit,
  customBlockRenderers: {
    [BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID]: renderPronunciationRuleBox,
  },
}
