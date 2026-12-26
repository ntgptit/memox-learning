import { z } from 'zod'

import { registerCustomBlockValidator } from '../../../core/schema/index.ts'

export const KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID = 'korean-general/book-1:pronunciation-rule-box'
export const BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID = 'korean-general/book-2:pronunciation-rule-box'

export const pronunciationRuleBoxDataSchema = z.object({
  tabLabel: z.string().trim().min(1).optional(),
  ruleText: z.string().trim().min(1).optional(),
  examples: z
    .array(
      z.object({
        written: z.string().trim().min(1),
        spoken: z.string().trim().min(1),
      }),
    )
    .min(1),
})

registerCustomBlockValidator({
  customTypeId: KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID,
  payloadVersion: 1,
  schema: pronunciationRuleBoxDataSchema,
})
