import { koreanGeneralSeriesKit } from '../../../series/korean-general/index.ts'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { koreanGeneralBook6Manifest } from './manifest.ts'

export { koreanGeneralBook6Manifest } from './manifest.ts'

export const koreanGeneralBook6Volume: EbookVolumeDefinition = {
  ...koreanGeneralBook6Manifest,
  kit: koreanGeneralSeriesKit,
}
