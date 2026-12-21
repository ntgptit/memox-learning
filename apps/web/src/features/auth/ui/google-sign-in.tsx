import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'

export interface GoogleSignInProps {
  pending: boolean
  onStart: () => void
}

export function GoogleSignIn({ pending, onStart }: GoogleSignInProps) {
  const t = useT()
  return (
    <div data-part="authbox/authr/authf/google" className="flex flex-col gap-4.5">
      <div className="flex items-center gap-3 text-muted-foreground type-meta">
        <Separator className="flex-1" />
        <span>{t('auth.google.divider')}</span>
        <Separator className="flex-1" />
      </div>
      <Button type="button" variant="outline" size="lg" className="w-full" disabled={pending} onClick={onStart}>
        {pending ? <Spinner data-icon="inline-start" /> : <img src="/brand/google-g.svg" alt="" aria-hidden="true" data-icon="inline-start" className="size-5" />}
        {pending ? t('auth.google.redirecting') : t('auth.google.continue')}
      </Button>
    </div>
  )
}
