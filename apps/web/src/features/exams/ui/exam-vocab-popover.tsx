import { BookmarkPlusIcon, CheckCircle2Icon, Volume2Icon } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useId, useState, type ReactElement } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'

import type { ExamTermLookup, ExamVocabDeck, SaveExamTermResult } from '../data/exam-vocab-bridge'
import type { SaveToSrsInput } from '../hooks/use-vocab-bridge'

const DEFAULT_DECK = '__default__'

export interface ExamVocabPopoverProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  initialTerm?: string
  contextSentence?: string | null
  decks: readonly ExamVocabDeck[]
  saving: boolean
  lookup: (word: string) => ExamTermLookup
  onSave: (input: SaveToSrsInput) => Promise<SaveExamTermResult | null>
  trigger?: ReactElement
}

function speakKorean(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || text.trim() === '') return
  const utterance = new SpeechSynthesisUtterance(text.trim())
  utterance.lang = 'ko-KR'
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
}

export function ExamVocabPopover(props: ExamVocabPopoverProps) {
  const t = useT()
  const reduced = useReducedMotion()
  const termId = useId()
  const meaningId = useId()
  const deckIdField = useId()
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
  const isOpen = props.open ?? uncontrolledOpen
  const setOpen = (next: boolean) => {
    setUncontrolledOpen(next)
    props.onOpenChange?.(next)
  }

  const seed = props.initialTerm ?? ''
  const [lastSeed, setLastSeed] = useState(seed)
  const initialLookup = seed === '' ? null : props.lookup(seed)
  const [term, setTerm] = useState(initialLookup?.term ?? seed)
  const [meaning, setMeaning] = useState(initialLookup?.meaning ?? '')
  const [manualMeaning, setManualMeaning] = useState(false)
  const [autoFilled, setAutoFilled] = useState(initialLookup?.found === true)
  const [deckId, setDeckId] = useState<string>(DEFAULT_DECK)
  const [outcome, setOutcome] = useState<'idle' | 'created' | 'already_exists' | 'failed'>('idle')

  if (seed !== lastSeed) {
    setLastSeed(seed)
    const found = seed === '' ? null : props.lookup(seed)
    setTerm(found?.term ?? seed)
    setMeaning(found?.meaning ?? '')
    setManualMeaning(false)
    setAutoFilled(found?.found === true)
    setOutcome('idle')
  }

  const handleTermChange = (next: string) => {
    setTerm(next)
    setOutcome('idle')
    if (next.trim() === '') {
      if (!manualMeaning) setMeaning('')
      setAutoFilled(false)
      return
    }
    const found = props.lookup(next)
    if (!manualMeaning) {
      setMeaning(found.found ? found.meaning : '')
      setAutoFilled(found.found)
    } else if (!found.found) {
      setAutoFilled(false)
    }
  }

  const handleSave = async () => {
    if (term.trim() === '' || props.saving) return
    setOutcome('idle')
    try {
      const result = await props.onSave({
        term: term.trim(),
        meaning: meaning.trim(),
        contextSentence: props.contextSentence ?? null,
        deckId: deckId === DEFAULT_DECK ? null : deckId,
      })
      if (result === null) {
        setOutcome('failed')
        return
      }
      setOutcome(result.status)
    } catch {
      setOutcome('failed')
    }
  }

  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window
  const deckName =
    deckId === DEFAULT_DECK ? t('exam.vocab.defaultDeck') : (props.decks.find((item) => item.id === deckId)?.name ?? t('exam.vocab.defaultDeck'))

  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          props.trigger ?? (
            <Button variant="outline" size="sm">
              <BookmarkPlusIcon data-icon="inline-start" aria-hidden="true" />
              {t('exam.vocab.action')}
            </Button>
          )
        }
      />
      <PopoverContent align="end" className="w-80 md:w-96">
        <PopoverHeader>
          <div className="flex items-center justify-between gap-2">
            <PopoverTitle>{t('exam.vocab.title')}</PopoverTitle>
            {canSpeak && term.trim() !== '' ? (
              <Button variant="ghost" size="icon-sm" aria-label={t('exam.vocab.listen')} onClick={() => speakKorean(term)}>
                <Volume2Icon aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        </PopoverHeader>

        <div className="flex flex-col gap-3">
          <Field>
            <FieldLabel htmlFor={termId}>{t('exam.vocab.termLabel')}</FieldLabel>
            <Input
              id={termId}
              lang="ko"
              value={term}
              onChange={(event) => handleTermChange(event.target.value)}
              placeholder={t('exam.vocab.termPlaceholder')}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor={meaningId}>{t('exam.vocab.meaningLabel')}</FieldLabel>
            <Input
              id={meaningId}
              value={meaning}
              onChange={(event) => {
                setMeaning(event.target.value)
                setManualMeaning(event.target.value.trim() !== '')
                setAutoFilled(false)
                setOutcome('idle')
              }}
              placeholder={t('exam.vocab.meaningPlaceholder')}
            />
            {autoFilled ? <p className="type-meta text-link">{t('exam.vocab.autoFilled')}</p> : null}
          </Field>

          <Field>
            <FieldLabel htmlFor={deckIdField}>{t('exam.vocab.deckLabel')}</FieldLabel>
            <Select value={deckId} onValueChange={(value) => setDeckId(value ?? DEFAULT_DECK)}>
              <SelectTrigger id={deckIdField} size="sm" className="w-full">
                <SelectValue>{deckName}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={DEFAULT_DECK}>{t('exam.vocab.defaultDeck')}</SelectItem>
                {props.decks.map((deck) => (
                  <SelectItem key={deck.id} value={deck.id}>
                    {deck.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          {props.contextSentence !== null && props.contextSentence !== undefined && props.contextSentence.trim() !== '' ? (
            <div className="flex flex-col gap-1 rounded-2xl border border-border bg-surface-tint px-3 py-2">
              <span className="type-meta text-muted-foreground">{t('exam.vocab.contextLabel')}</span>
              <p lang="ko" className="line-clamp-2 type-meta text-foreground">
                {props.contextSentence.trim()}
              </p>
            </div>
          ) : null}

          {outcome === 'created' || outcome === 'already_exists' ? (
            <motion.div
              role="status"
              initial={reduced ? false : { opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: reduced ? 0 : 0.2, ease: 'easeOut' }}
              className="flex items-center gap-2"
            >
              <Badge variant={outcome === 'created' ? 'success' : 'accent'}>
                <CheckCircle2Icon aria-hidden="true" />
                {t(outcome === 'created' ? 'exam.vocab.saved' : 'exam.vocab.exists')}
              </Badge>
            </motion.div>
          ) : outcome === 'failed' ? (
            <Alert variant="destructive">
              <AlertDescription>{t('exam.vocab.failed')}</AlertDescription>
            </Alert>
          ) : null}

          <Button onClick={() => void handleSave()} disabled={props.saving || term.trim() === ''}>
            {props.saving ? <Spinner data-icon="inline-start" /> : null}
            {props.saving ? t('exam.vocab.saving') : t('exam.vocab.save')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
