import { describe, expect, it } from 'vitest'

import { printChartStrategy } from '../src/core/strategies/chart-print.tsx'
import { screenChartStrategy } from '../src/core/strategies/chart-screen.tsx'
import { defaultStrategies, readingStrategies, textbookStrategies } from '../src/core/strategies/defaults.tsx'

describe('Standalone ESM import of core/strategies (no circular TDZ with core/kit)', () => {
  it('imports defaults.tsx, chart-screen.tsx, and chart-print.tsx cleanly without ReferenceError', () => {
    expect(screenChartStrategy.id).toBe('screen')
    expect(printChartStrategy.id).toBe('print')
    expect(defaultStrategies.chart).toBe(screenChartStrategy)
    expect(readingStrategies.pageLayout.id).toBe('stacked')
    expect(textbookStrategies.writeSurface.id).toBe('notebook')
  })
})
