import { ImageOffIcon } from 'lucide-react'
import { createContext, useContext, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'

interface ExamMediaState {
  status: 'loading' | 'ready' | 'failed'
  retry?: () => void
}

const ExamMediaContext = createContext<ExamMediaState>({ status: 'ready' })

export function ExamMediaProvider({ status, retry, children }: ExamMediaState & { children: ReactNode }) {
  return <ExamMediaContext value={{ status, retry }}>{children}</ExamMediaContext>
}

export function ExamPicture({ src, alt, className, inline = false }: { src: string | undefined; alt: string; className?: string; inline?: boolean }) {
  const t = useT()
  const { status, retry } = useContext(ExamMediaContext)
  const [broken, setBroken] = useState<{ src: string; tries: number } | null>(null)
  const [tries, setTries] = useState(0)
  if (src === undefined && status === 'loading') return null
  if (src === undefined || (broken !== null && broken.src === src && broken.tries === tries)) {
    if (inline) {
      return (
        <span className="flex items-center gap-2 type-meta text-muted-foreground">
          <ImageOffIcon aria-hidden="true" className="size-4 shrink-0" />
          {t('exam.question.pictureFailed')}
        </span>
      )
    }
    return (
      <div role="status" className="flex flex-wrap items-center gap-3 self-start rounded-xl border border-dashed border-border bg-surface-tint px-4 py-3 type-body text-muted-foreground">
        <ImageOffIcon aria-hidden="true" className="size-5 shrink-0" />
        <span>{t('exam.question.pictureFailed')}</span>
        {retry === undefined ? null : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setTries((value) => value + 1)
              retry()
            }}
          >
            {t('exam.retry')}
          </Button>
        )}
      </div>
    )
  }
  return <img key={tries} src={src} alt={alt} className={className} onError={() => setBroken({ src, tries })} />
}
