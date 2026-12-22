import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

const tab = 'flex h-11 items-center justify-center rounded-full px-4 type-label text-muted-foreground motion-safe:transition-colors motion-safe:duration-150 hover:text-foreground'
const activeTab = 'bg-segment-on text-foreground shadow-segment-on'

export function TeachAreaTabs({ current }: { current: 'classes' | 'exams' }) {
  const t = useT()
  return (
    <nav data-part="tabs" aria-label={t('class.exams.areaTabs')} className="inline-grid shrink-0 grid-cols-2 rounded-full border border-border bg-card p-1">
      <AppLink to="/teach/classes" aria-current={current === 'classes' ? 'page' : undefined} className={cn(tab, current === 'classes' && activeTab)}>
        {t('class.exams.tabClasses')}
      </AppLink>
      <AppLink to="/teach/exams" aria-current={current === 'exams' ? 'page' : undefined} className={cn(tab, current === 'exams' && activeTab)}>
        {t('class.exams.tabExams')}
      </AppLink>
    </nav>
  )
}
