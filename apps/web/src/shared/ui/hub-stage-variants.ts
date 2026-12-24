export const HUB_STAGE_LIFT = 'min-w-0 rounded-4xl shadow-paper-lift'
export const HUB_STAGE_BLOCK = 'dark scheme-stage relative grid grid-cols-fill-content overflow-hidden rounded-4xl bg-stage text-foreground md:grid-rows-fill-content'
export const HUB_STAGE_WORDS = 'relative flex min-w-0 flex-col items-start pt-5 pl-5 large-type:pr-5 md:pt-8 md:pl-10 md:large-type:pr-10'
export const HUB_STAGE_FOOT = 'relative col-span-2 row-start-2 flex min-w-0 flex-col px-5 pt-4 pb-5 md:col-span-1 md:pr-0 md:pb-8 md:pl-10 md:large-type:pr-10'
export const HUB_STAGE_FIGURE = 'relative col-start-2 row-start-1 self-center py-5 pr-5 pl-3 md:row-span-2 md:py-8 md:pr-10 md:pl-6 large-type:hidden'
export const HUB_STAGE_ACTION = 'w-full md:w-auto md:self-start'

export type StagePageTone = 'default' | 'exam' | 'story' | 'class'

export const STAGE_TONE: Readonly<Record<StagePageTone, string | undefined>> = {
  default: undefined,
  exam: 'bg-stage-exam',
  story: 'bg-stage-story',
  class: 'bg-stage-class',
}
