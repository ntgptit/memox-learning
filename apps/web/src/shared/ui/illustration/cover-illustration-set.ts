import type { ComponentType } from 'react'

import type { MessageId } from '@/l10n/messages'

import { SpotApple, SpotBread, SpotCoffee, SpotRiceBall, SpotTeapot } from './cover-art-food'
import { SpotBook, SpotClock, SpotHouse, SpotKey, SpotLamp, SpotNotebook, SpotPencil } from './cover-art-desk'
import { SpotBus, SpotCactus, SpotLeaf, SpotMountain, SpotRain, SpotUmbrella } from './cover-art-outdoor'
import { SpotBicycle, SpotLaptop, SpotNoodles, SpotPlane, SpotSuitcase, SpotTree } from './cover-art-spot'
import { SpotBackpack, SpotCamera, SpotCompass, SpotGlobe, SpotMap, SpotTicket } from './cover-art-travel'

export interface CoverIllustrationEntry {
  Art: ComponentType
  name: MessageId
}

export const COVER_ILLUSTRATIONS: Readonly<Record<number, CoverIllustrationEntry>> = {
  1: { Art: SpotNoodles, name: 'common.illustration.1' },
  2: { Art: SpotCoffee, name: 'common.illustration.2' },
  3: { Art: SpotApple, name: 'common.illustration.3' },
  4: { Art: SpotRiceBall, name: 'common.illustration.4' },
  5: { Art: SpotTeapot, name: 'common.illustration.5' },
  6: { Art: SpotBread, name: 'common.illustration.6' },
  7: { Art: SpotSuitcase, name: 'common.illustration.7' },
  8: { Art: SpotPlane, name: 'common.illustration.8' },
  9: { Art: SpotTicket, name: 'common.illustration.9' },
  10: { Art: SpotMap, name: 'common.illustration.10' },
  11: { Art: SpotCamera, name: 'common.illustration.11' },
  12: { Art: SpotCompass, name: 'common.illustration.12' },
  13: { Art: SpotBook, name: 'common.illustration.13' },
  14: { Art: SpotPencil, name: 'common.illustration.14' },
  15: { Art: SpotBackpack, name: 'common.illustration.15' },
  16: { Art: SpotNotebook, name: 'common.illustration.16' },
  17: { Art: SpotGlobe, name: 'common.illustration.17' },
  18: { Art: SpotLaptop, name: 'common.illustration.18' },
  19: { Art: SpotHouse, name: 'common.illustration.19' },
  20: { Art: SpotLamp, name: 'common.illustration.20' },
  21: { Art: SpotKey, name: 'common.illustration.21' },
  22: { Art: SpotClock, name: 'common.illustration.22' },
  23: { Art: SpotCactus, name: 'common.illustration.23' },
  24: { Art: SpotMountain, name: 'common.illustration.24' },
  25: { Art: SpotTree, name: 'common.illustration.25' },
  26: { Art: SpotLeaf, name: 'common.illustration.26' },
  27: { Art: SpotRain, name: 'common.illustration.27' },
  28: { Art: SpotUmbrella, name: 'common.illustration.28' },
  29: { Art: SpotBicycle, name: 'common.illustration.29' },
  30: { Art: SpotBus, name: 'common.illustration.30' },
}
