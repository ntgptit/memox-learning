import { useId, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { useT } from '@/shared/hooks/use-t'

export type ChosenSite = 'client' | 'admin'

export function SiteChoiceDialog({ onChoose }: { onChoose: (site: ChosenSite, remember: boolean) => void }) {
  const t = useT()
  const rememberId = useId()
  const [remember, setRemember] = useState(false)
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onChoose('client', false))}>
      <DialogContent closeLabel={t('common.close')}>
        <DialogHeader>
          <DialogTitle>{t('admin.site.title')}</DialogTitle>
          <DialogDescription>{t('admin.site.description')}</DialogDescription>
        </DialogHeader>
        <Field orientation="horizontal">
          <Checkbox id={rememberId} checked={remember} onCheckedChange={(checked) => setRemember(checked === true)} />
          <FieldLabel htmlFor={rememberId}>
            {t('admin.site.remember')}
          </FieldLabel>
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onChoose('admin', remember)}>
            {t('admin.site.admin')}
          </Button>
          <Button autoFocus onClick={() => onChoose('client', remember)}>
            {t('admin.site.client')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
