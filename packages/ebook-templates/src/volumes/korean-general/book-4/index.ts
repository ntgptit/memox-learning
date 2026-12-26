import { koreanGeneralSeriesKit } from '../../../series/korean-general/index.ts'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { koreanGeneralBook4Manifest } from './manifest.ts'

export { koreanGeneralBook4Manifest } from './manifest.ts'

export const koreanGeneralBook4Volume: EbookVolumeDefinition = {
  ...koreanGeneralBook4Manifest,
  kit: koreanGeneralSeriesKit,
}
