import { koreanGeneralSeriesCustomBlockRenderers, koreanGeneralSeriesKit } from '../../../series/korean-general/index.ts'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { koreanGeneralBook2Manifest } from './manifest.ts'

export { koreanGeneralBook2Manifest } from './manifest.ts'

export const koreanGeneralBook2Volume: EbookVolumeDefinition = {
  ...koreanGeneralBook2Manifest,
  kit: koreanGeneralSeriesKit,
  customBlockRenderers: koreanGeneralSeriesCustomBlockRenderers,
}
