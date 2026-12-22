import { useId, useState } from 'react'
import { useIntl } from 'react-intl'

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  ConfirmDialog,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

import type { SessionCard } from '../domain/session-card'
import { languageName } from './use-language-name'

export function RecallHintDialog({ open, onClose, seconds, review }: { open: boolean; onClose: () => void; seconds: number; review: boolean }) {
  const t = useT()
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('study.recallHint.title')}</AlertDialogTitle>
          <AlertDialogDescription>{t(review ? 'study.recallHint.bodyReview' : 'study.recallHint.body', { seconds })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={onClose}>{t('study.recallHint.ok')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function FillRightDialog({ open, onAccept, onCancel }: { open: boolean; onAccept: (never: boolean) => void; onCancel: (never: boolean) => void }) {
  const t = useT()
  const id = useId()
  const [never, setNever] = useState(false)
  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('study.fillRight.title')}</AlertDialogTitle>
          <AlertDialogDescription>{t('study.fillRight.body')}</AlertDialogDescription>
        </AlertDialogHeader>
        <Field orientation="horizontal">
          <Checkbox id={id} checked={never} onCheckedChange={(checked) => setNever(checked === true)} />
          <Label htmlFor={id}>{t('study.fillRight.never')}</Label>
        </Field>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => onCancel(never)}>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction onClick={() => onAccept(never)}>{t('study.fillRight.accept')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function ForgetDialog({ open, onOpenChange, onConfirm }: { open: boolean; onOpenChange: (open: boolean) => void; onConfirm: () => void }) {
  const t = useT()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('study.forget.title')}
      description={t('study.forget.body')}
      confirmLabel={t('study.forget.ok')}
      cancelLabel={t('common.cancel')}
      onConfirm={onConfirm}
    />
  )
}

export function CardEditDialog({ card, onClose, onSave }: { card: SessionCard | null; onClose: () => void; onSave: (texts: { first: string; second: string }) => Promise<boolean> }) {
  const t = useT()
  const { locale } = useIntl()
  const firstId = useId()
  const secondId = useId()
  const [texts, setTexts] = useState({ first: card?.front.text ?? '', second: card?.back.text ?? '' })
  const [shownFor, setShownFor] = useState(card?.cardId ?? null)
  const [saving, setSaving] = useState(false)
  const [askDiscard, setAskDiscard] = useState(false)
  if ((card?.cardId ?? null) !== shownFor) {
    setShownFor(card?.cardId ?? null)
    setTexts({ first: card?.front.text ?? '', second: card?.back.text ?? '' })
  }
  if (card === null) return null
  const dirty = texts.first !== card.front.text || texts.second !== card.back.text
  const empty = texts.first.trim() === '' || texts.second.trim() === ''
  const close = () => (dirty ? setAskDiscard(true) : onClose())
  const save = () => {
    setSaving(true)
    void onSave(texts).then((saved) => {
      setSaving(false)
      if (saved) onClose()
    })
  }
  return (
    <>
      <ResponsiveOverlay open onOpenChange={(open) => !open && close()}>
        <ResponsiveOverlayContent closeLabel={t('common.close')}>
          <ResponsiveOverlayHeader>
            <ResponsiveOverlayTitle>{t('study.card.editTitle')}</ResponsiveOverlayTitle>
            <ResponsiveOverlayDescription>{t('study.card.editDescription')}</ResponsiveOverlayDescription>
          </ResponsiveOverlayHeader>
          <ResponsiveOverlayBody>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor={firstId}>{languageName(card.front.lang, locale)}</FieldLabel>
                <Input id={firstId} lang={card.front.lang} dir={card.front.dir} value={texts.first} onChange={(event) => setTexts({ ...texts, first: event.target.value })} required />
              </Field>
              <Field>
                <FieldLabel htmlFor={secondId}>{languageName(card.back.lang, locale)}</FieldLabel>
                <Input id={secondId} lang={card.back.lang} dir={card.back.dir} value={texts.second} onChange={(event) => setTexts({ ...texts, second: event.target.value })} required />
              </Field>
            </FieldGroup>
          </ResponsiveOverlayBody>
          <ResponsiveOverlayFooter>
            <ActionGroup className="sm:justify-end">
              <Button variant="outline" onClick={close}>
                {t('common.cancel')}
              </Button>
              <Button onClick={save} disabled={!dirty || empty || saving}>
                {saving ? <Spinner data-icon="inline-start" /> : null}
                {t('study.card.save')}
              </Button>
            </ActionGroup>
          </ResponsiveOverlayFooter>
        </ResponsiveOverlayContent>
      </ResponsiveOverlay>
      <ConfirmDialog
        open={askDiscard}
        onOpenChange={setAskDiscard}
        title={t('study.card.discardTitle')}
        description={t('study.card.discardBody')}
        confirmLabel={t('study.card.discard')}
        cancelLabel={t('common.cancel')}
        destructive
        onConfirm={() => {
          setAskDiscard(false)
          onClose()
        }}
      />
    </>
  )
}
