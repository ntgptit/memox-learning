import { buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { useT } from '@/shared/hooks/use-t'
import { AppLink, CoverIllustration, SectionSurface } from '@/shared/ui'

const NOT_FOUND_ILLUSTRATION = 10

export function NotFoundView() {
  const t = useT()
  return (
    <main id="main-content" data-state="not-found" className="flex min-h-dvh items-center justify-center bg-background px-4 py-12 md:px-6">
      <SectionSurface surface="outlined" density="flush" className="w-full max-w-135">
        <Empty>
          <EmptyHeader>
            <EmptyMedia className="p-4">
              <span className="grid place-items-center rounded-full bg-spotlight p-6">
                <CoverIllustration illustrationKey={NOT_FOUND_ILLUSTRATION} seed="not-found" className="w-40 md:w-48" />
              </span>
            </EmptyMedia>
            <EmptyTitle role="heading" aria-level={1}>{t('app.notFound.title')}</EmptyTitle>
            <EmptyDescription>{t('app.notFound.body')}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <AppLink to="/" className={buttonVariants({ size: 'lg' })}>
              {t('app.notFound.home')}
            </AppLink>
          </EmptyContent>
        </Empty>
      </SectionSurface>
    </main>
  )
}
