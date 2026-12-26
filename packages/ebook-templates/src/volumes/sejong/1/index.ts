import { sejongSeriesKit } from '../../../series/sejong/index.ts'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { sejong1Manifest } from './manifest.ts'

export { sejong1Manifest } from './manifest.ts'

export const sejong1Volume: EbookVolumeDefinition = {
  ...sejong1Manifest,
  kit: sejongSeriesKit,
}
