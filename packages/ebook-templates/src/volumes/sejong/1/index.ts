import '../../../series/sejong/fonts.ts'
import '../../../series/sejong/styles/series.css'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { sejongSeriesKit } from '../../../series/sejong/kit.tsx'
import { sejong1Manifest } from './manifest.ts'

export { sejong1Manifest } from './manifest.ts'

export const sejong1Volume: EbookVolumeDefinition = {
  ...sejong1Manifest,
  kit: sejongSeriesKit,
}
