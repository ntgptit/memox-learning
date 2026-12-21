export type FormMode = 'practice' | 'mock'

export const MODE_DEFAULTS: Record<FormMode, { maxAttempts: number | null; gradingPolicy: 'highest' | 'first' }> = {
  practice: { maxAttempts: null, gradingPolicy: 'highest' },
  mock: { maxAttempts: 1, gradingPolicy: 'first' },
}

export const MAX_ATTEMPTS_LIMIT = 10

export const DUE_TIMES = ['12:00', '21:00', '23:59'] as const

export interface AssignForm {
  mode: FormMode
  opensAt: string | null
  dueDay: string | null
  dueTime: string
  maxAttempts: number | null
}

export function initialForm(mode: FormMode): AssignForm {
  return { mode, opensAt: null, dueDay: null, dueTime: '21:00', maxAttempts: MODE_DEFAULTS[mode].maxAttempts }
}

export function withMode(form: AssignForm, mode: FormMode): AssignForm {
  return { ...form, mode, maxAttempts: MODE_DEFAULTS[mode].maxAttempts }
}

const pad = (value: number) => String(value).padStart(2, '0')

export function localDay(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function upcomingDays(today: Date, count = 7): string[] {
  return Array.from({ length: count }, (_, index) => localDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() + index)))
}

export function localInstant(day: string, time: string): Date {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  return new Date(year, month - 1, date, hours, minutes)
}

export type AssignFormError = 'due-past' | 'due-before-open'

export function formError(form: AssignForm, now: Date): AssignFormError | null {
  if (form.dueDay === null) return null
  const due = localInstant(form.dueDay, form.dueTime)
  if (due.getTime() <= now.getTime()) return 'due-past'
  if (form.opensAt !== null && new Date(form.opensAt).getTime() >= due.getTime()) return 'due-before-open'
  return null
}

export function settingsOf(form: AssignForm): { opensAt: string | null; dueAt: string | null; maxAttempts: number | null; gradingPolicy: 'highest' | 'first' } {
  return {
    opensAt: form.opensAt === null ? null : new Date(form.opensAt).toISOString(),
    dueAt: form.dueDay === null ? null : localInstant(form.dueDay, form.dueTime).toISOString(),
    maxAttempts: form.maxAttempts,
    gradingPolicy: MODE_DEFAULTS[form.mode].gradingPolicy,
  }
}
