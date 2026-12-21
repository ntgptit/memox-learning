import { useState } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'

import { AuthoringActions, AuthoringBody, AuthoringDialog } from './authoring-dialog'

export interface VocabularyDeck {
  id: string
  name: string
  cardCount: number
}

export interface VocabularyDialogProps {
  open: boolean
  decks: { status: 'loading' | 'error' } | { status: 'ready'; value: readonly VocabularyDeck[] }
  current: string | null
  busy: boolean
  onClose: () => void
  onSave: (deckId: string | null) => void
}

const NONE = 'none'

function VocabularyForm({ decks, current, busy, onClose, onSave }: Omit<VocabularyDialogProps, 'open'>) {
  const t = useT()
  const [chosen, setChosen] = useState(current ?? NONE)
  const list = decks.status === 'ready' ? decks.value : []
  const items = [{ value: NONE, label: t('admin.exams.vocabulary.none') }, ...list.map((deck) => ({ value: deck.id, label: t('admin.exams.vocabulary.deck', { name: deck.name, count: deck.cardCount }) }))]
  return (
    <>
      <AuthoringBody>
        {decks.status === 'loading' ? (
          <div role="status" aria-label={t('common.loading')}>
            <Skeleton className="h-11" />
          </div>
        ) : decks.status === 'error' ? (
          <Alert variant="destructive">
            <AlertDescription>{t('admin.content.loadFailed')}</AlertDescription>
          </Alert>
        ) : (
          <Field>
            <FieldLabel htmlFor="exam-vocabulary">{t('admin.exams.vocabulary.label')}</FieldLabel>
            <Select items={items} value={chosen} onValueChange={(value: string | null) => value !== null && setChosen(value)} disabled={busy}>
              <SelectTrigger id="exam-vocabulary" size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {items.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            {list.length === 0 ? <p className="type-meta text-muted-foreground">{t('admin.exams.vocabulary.noDecks')}</p> : null}
          </Field>
        )}
      </AuthoringBody>
      <AuthoringActions>
        <Button variant="outline" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
        <Button onClick={() => onSave(chosen === NONE ? null : chosen)} disabled={busy || decks.status !== 'ready'}>
          {busy ? <Spinner data-icon="inline-start" /> : null}
          {t('admin.exams.exam.save')}
        </Button>
      </AuthoringActions>
    </>
  )
}

export function VocabularyDialog({ open, ...props }: VocabularyDialogProps) {
  const t = useT()
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !props.busy && props.onClose()}>
      <AuthoringDialog title={t('admin.exams.vocabulary.title')} description={t('admin.exams.vocabulary.body')} size="compact">{open ? <VocabularyForm key={`${props.current}-${props.decks.status}`} {...props} /> : null}</AuthoringDialog>
    </Dialog>
  )
}
