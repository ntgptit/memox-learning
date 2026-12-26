import '../../../series/korean-general/styles/series.css'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { koreanGeneralSeriesKit } from '../../../series/korean-general/kit.tsx'
import {
  KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID,
  renderPronunciationRuleBox,
} from '../../../series/korean-general/pronunciation-rule-box.tsx'
import { koreanGeneralBook1Manifest } from './manifest.ts'

export { koreanGeneralBook1Manifest } from './manifest.ts'

export const koreanGeneralBook1Volume: EbookVolumeDefinition = {
  ...koreanGeneralBook1Manifest,
  kit: koreanGeneralSeriesKit,
  customBlockRenderers: {
    [KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID]: renderPronunciationRuleBox,
  },
}
