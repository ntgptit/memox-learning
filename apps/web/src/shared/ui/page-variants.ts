import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/shared/lib/utils'

const adminPage = cva('mx-auto flex w-full min-w-0 flex-col px-4 pb-12 md:px-6 md:pb-16', {
  variants: {
    measure: {
      full: 'max-w-312',
      standard: 'max-w-312',
      wide: 'max-w-360',
      form: 'max-w-312 *:max-w-180',
      workbench: 'max-w-none flex-1 min-h-0 px-0 pb-0 md:px-0 md:pb-0',
    },
    kind: {
      index: 'pt-5 md:pt-9',
      detail: 'pt-4 md:pt-7',
      workbench: 'pt-0 md:pt-0',
    },
    spacing: {
      standard: 'gap-6',
      relaxed: 'gap-8',
      spacious: 'gap-10',
    },
    density: {
      standard: '',
      compact: 'gap-4 pt-3 pb-8 md:pt-5 md:pb-10',
    },
  },
  compoundVariants: [
    {
      measure: 'workbench',
      density: 'compact',
      className: 'gap-0 pt-0 pb-0 md:pt-0 md:pb-0',
    },
    {
      measure: 'workbench',
      kind: 'index',
      className: 'pt-0 md:pt-0',
    },
  ],
  defaultVariants: { measure: 'standard', kind: 'index', spacing: 'standard', density: 'standard' },
})

export type AdminPageVariantProps = VariantProps<typeof adminPage>

export function adminPageVariants(props?: AdminPageVariantProps): string {
  return cn(adminPage(props))
}
