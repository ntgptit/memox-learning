import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

const tab = 'relative flex h-full items-center justify-center rounded-full px-4 type-label text-muted-foreground motion-safe:transition-colors motion-safe:duration-150 before:absolute before:-inset-y-1 before:inset-x-0 hover:text-foreground'
const activeTab = 'bg-segment-on text-foreground shadow-segment-on'

export function TeachAreaTabs({ current }: { current: 'classes' | 'exams' }) {
  const t = useT()
  return (
    <nav data-part="tabs" aria-label={t('class.exams.areaTabs')} className="inline-grid h-11 shrink-0 grid-cols-2 items-stretch rounded-full bg-chip p-1 inset-shadow-groove">
      <AppLink to="/teach/classes" aria-current={current === 'classes' ? 'page' : undefined} className={cn(tab, current === 'classes' && activeTab)}>
        {t('class.exams.tabClasses')}
      </AppLink>
      <AppLink to="/teach/exams" aria-current={current === 'exams' ? 'page' : undefined} className={cn(tab, current === 'exams' && activeTab)}>
        {t('class.exams.tabExams')}
      </AppLink>
    </nav>
  )
}
