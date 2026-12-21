import type { ReactNode } from 'react'

import { GRADIENTS } from './clay-colours'
import { ClayIdContext } from './use-clay-fill'

export function ClayDefs({ id, children }: { id: string; children: ReactNode }) {
  return (
    <ClayIdContext value={id}>
      <defs>
        {GRADIENTS.map((gradient) => (
          <linearGradient key={gradient.tone} id={`${id}${gradient.tone}`} x1="0" y1="0" x2={gradient.x2} y2="1">
            <stop offset="0%" style={{ stopColor: `var(${gradient.from})` }} />
            <stop offset="100%" style={{ stopColor: `var(${gradient.to})` }} />
          </linearGradient>
        ))}
      </defs>
      {children}
    </ClayIdContext>
  )
}
