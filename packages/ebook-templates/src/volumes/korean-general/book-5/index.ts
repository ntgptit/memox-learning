import { koreanGeneralSeriesKit } from '../../../series/korean-general/index.ts'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { koreanGeneralBook5Manifest } from './manifest.ts'

export { koreanGeneralBook5Manifest } from './manifest.ts'

export const koreanGeneralBook5Volume: EbookVolumeDefinition = {
  ...koreanGeneralBook5Manifest,
  kit: koreanGeneralSeriesKit,
}
