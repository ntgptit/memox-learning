import '@fontsource/source-sans-3/400.css'
import '@fontsource/source-sans-3/600.css'
import '../../../series/sejong/styles/fonts.css'
import '../../../series/sejong/styles/series.css'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { sejong1Kit } from './kit/kit.tsx'
import { sejong1Manifest } from './manifest.ts'

export { sejong1Manifest } from './manifest.ts'

export const sejong1Volume: EbookVolumeDefinition = {
  ...sejong1Manifest,
  kit: sejong1Kit,
}
