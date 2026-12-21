import { z } from 'zod'

import { ILLUSTRATION_COUNT } from './illustration-key'

export const illustrationKeyField = z.number().int().min(1).max(ILLUSTRATION_COUNT).nullish().catch(null).transform((key) => key ?? null)
