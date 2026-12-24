import { buttonVariants } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'

import { AppLink } from './app-link'
import { HUB_STAGE_ACTION } from './hub-stage-variants'

export function StudyPageLink() {
  const t = useT()
  return (
    <AppLink to="/study" data-part="band/btn" data-primary-action="" className={buttonVariants({ size: 'lg', className: HUB_STAGE_ACTION })}>
      {t('common.toStudy')}
    </AppLink>
  )
}
