import type { EbookCustomBlockRenderer } from '../../core/kit/contract.ts'
import {
  TOPIK_LEVEL_OPENER_TYPE_ID,
  TOPIK_LISTENING_TRANSCRIPT_TYPE_ID,
  TOPIK_Q53_INFOGRAPHIC_TYPE_ID,
  TOPIK_RECIPE_PATTERN_TYPE_ID,
} from './custom-blocks.schema.ts'
import { renderLevelOpener } from './level-opener.tsx'
import { renderListeningTranscript } from './listening-transcript.tsx'
import { renderQ53Infographic } from './q53-infographic.tsx'
import { renderRecipePattern } from './recipe-pattern.tsx'

export const topikSeriesCustomBlockRenderers: Readonly<Record<string, EbookCustomBlockRenderer>> = {
  [TOPIK_Q53_INFOGRAPHIC_TYPE_ID]: renderQ53Infographic,
  [TOPIK_LEVEL_OPENER_TYPE_ID]: renderLevelOpener,
  [TOPIK_RECIPE_PATTERN_TYPE_ID]: renderRecipePattern,
  [TOPIK_LISTENING_TRANSCRIPT_TYPE_ID]: renderListeningTranscript,
}
