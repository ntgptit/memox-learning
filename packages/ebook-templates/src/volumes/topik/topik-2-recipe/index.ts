import '@fontsource/noto-serif-kr/400.css'
import '@fontsource/noto-serif-kr/700.css'
import './kit/recipe.css'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { topikRecipeKit } from './kit/kit.tsx'
import { renderLevelOpener } from '../../../series/topik/level-opener.tsx'
import { renderListeningTranscript } from '../../../series/topik/listening-transcript.tsx'
import { renderQ53Infographic } from '../../../series/topik/q53-infographic.tsx'
import { renderRecipePattern } from '../../../series/topik/recipe-pattern.tsx'
import { topikRecipeManifest } from './manifest.ts'
import {
  TOPIK_LEVEL_OPENER_TYPE_ID,
  TOPIK_LISTENING_TRANSCRIPT_TYPE_ID,
  TOPIK_Q53_INFOGRAPHIC_TYPE_ID,
  TOPIK_RECIPE_PATTERN_TYPE_ID,
} from '../../../series/topik/custom-blocks.schema.ts'

export { topikRecipeManifest } from './manifest.ts'

export const topikRecipeVolume: EbookVolumeDefinition = {
  ...topikRecipeManifest,
  kit: topikRecipeKit,
  customBlockRenderers: {
    [TOPIK_Q53_INFOGRAPHIC_TYPE_ID]: renderQ53Infographic,
    [TOPIK_LEVEL_OPENER_TYPE_ID]: renderLevelOpener,
    [TOPIK_RECIPE_PATTERN_TYPE_ID]: renderRecipePattern,
    [TOPIK_LISTENING_TRANSCRIPT_TYPE_ID]: renderListeningTranscript,
  },
}
