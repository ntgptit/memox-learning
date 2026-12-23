import { describe, expect, it } from 'vitest'

import { printChartStrategy } from '../src/core/strategies/chart-print.tsx'
import { screenChartStrategy } from '../src/core/strategies/chart-screen.tsx'
import { defaultStrategies, readingStrategies, textbookStrategies } from '../src/core/strategies/defaults.tsx'
import { lockOnCheckBehavior, retryThenRevealBehavior } from '../src/core/strategies/exercise-behavior.ts'

describe('Standalone ESM import of core/strategies (no circular TDZ with core/kit)', () => {
  it('imports defaults.tsx, chart-screen.tsx, chart-print.tsx, and exercise-behavior.ts cleanly without ReferenceError', () => {
    expect(screenChartStrategy.id).toBe('screen')
    expect(printChartStrategy.id).toBe('print')
    expect(lockOnCheckBehavior.id).toBe('lock-on-check')
    expect(retryThenRevealBehavior.id).toBe('retry-then-reveal')
    expect(defaultStrategies.chart).toBe(screenChartStrategy)
    expect(defaultStrategies.exerciseBehavior).toBe(lockOnCheckBehavior)
    expect(readingStrategies.pageLayout.id).toBe('stacked')
    expect(textbookStrategies.writeSurface.id).toBe('notebook')
  })
})
