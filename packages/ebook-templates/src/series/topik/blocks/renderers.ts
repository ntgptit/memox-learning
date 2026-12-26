import type { EbookCustomBlockRenderer } from '../../../core/kit/contract.ts'
import { TOPIK_LEVEL_OPENER_TYPE_ID } from './level-opener.schema.ts'
import { renderLevelOpener } from './level-opener.tsx'
import { TOPIK_LISTENING_TRANSCRIPT_TYPE_ID } from './listening-transcript.schema.ts'
import { renderListeningTranscript } from './listening-transcript.tsx'
import { TOPIK_Q53_INFOGRAPHIC_TYPE_ID } from './q53-infographic.schema.ts'
import { renderQ53Infographic } from './q53-infographic.tsx'
import { TOPIK_RECIPE_PATTERN_TYPE_ID } from './recipe-pattern.schema.ts'
import { renderRecipePattern } from './recipe-pattern.tsx'

export const topikSeriesCustomBlockRenderers: Readonly<Record<string, EbookCustomBlockRenderer>> = {
  [TOPIK_Q53_INFOGRAPHIC_TYPE_ID]: renderQ53Infographic,
  [TOPIK_LEVEL_OPENER_TYPE_ID]: renderLevelOpener,
  [TOPIK_RECIPE_PATTERN_TYPE_ID]: renderRecipePattern,
  [TOPIK_LISTENING_TRANSCRIPT_TYPE_ID]: renderListeningTranscript,
}
