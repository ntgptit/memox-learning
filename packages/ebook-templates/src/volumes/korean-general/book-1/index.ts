import { koreanGeneralSeriesCustomBlockRenderers, koreanGeneralSeriesKit } from '../../../series/korean-general/index.ts'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { koreanGeneralBook1Manifest } from './manifest.ts'

export { koreanGeneralBook1Manifest } from './manifest.ts'

export const koreanGeneralBook1Volume: EbookVolumeDefinition = {
  ...koreanGeneralBook1Manifest,
  kit: koreanGeneralSeriesKit,
  customBlockRenderers: koreanGeneralSeriesCustomBlockRenderers,
}
