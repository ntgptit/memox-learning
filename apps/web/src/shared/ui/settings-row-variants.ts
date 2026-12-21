import { cn } from '@/shared/lib/utils'

export const SETTINGS_ROW = 'flex min-h-16 w-full items-center gap-3 px-4 py-3.5 text-left md:gap-3.5 md:px-5'

export function settingsRowLinkClassName(className?: string): string {
  return cn(SETTINGS_ROW, 'hover:bg-accent/60 focus-visible:bg-accent/60', className)
}
