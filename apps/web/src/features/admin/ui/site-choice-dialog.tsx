import { useId, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

export type ChosenSite = 'client' | 'admin'

export function SiteChoiceDialog({ onChoose }: { onChoose: (site: ChosenSite, remember: boolean) => void }) {
  const t = useT()
  const rememberId = useId()
  const [remember, setRemember] = useState(false)
  return (
    <ResponsiveOverlay open onOpenChange={(open) => (open ? undefined : onChoose('client', false))}>
      <ResponsiveOverlayContent closeLabel={t('common.close')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t('admin.site.title')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t('admin.site.description')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <Field orientation="horizontal">
            <Checkbox id={rememberId} checked={remember} onCheckedChange={(checked) => setRemember(checked === true)} />
            <FieldLabel htmlFor={rememberId}>
              {t('admin.site.remember')}
            </FieldLabel>
          </Field>
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="sm:justify-end">
            <Button variant="outline" onClick={() => onChoose('admin', remember)}>
              {t('admin.site.admin')}
            </Button>
            <Button autoFocus onClick={() => onChoose('client', remember)}>
              {t('admin.site.client')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
