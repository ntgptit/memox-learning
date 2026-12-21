import { useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useIntl } from 'react-intl'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useT } from '@/shared/hooks/use-t'
import { onSpeechProblem, type SpeechProblem } from '@/shared/lib/speech'

function languageName(tag: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: 'language' }).of(tag) ?? tag
  } catch {
    return tag
  }
}

export function SpeechProblemDialog() {
  const t = useT()
  const { locale } = useIntl()
  const navigate = useNavigate()
  const [problem, setProblem] = useState<SpeechProblem | null>(null)

  useEffect(
    () =>
      onSpeechProblem((next) => {
        if (document.visibilityState === 'hidden') return
        setProblem((current) => current ?? next)
      }),
    [],
  )

  const language = problem === null ? '' : languageName(problem.lang, locale)
  return (
    <AlertDialog open={problem !== null} onOpenChange={(open) => (open ? undefined : setProblem(null))}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('speech.problem.title', { language })}</AlertDialogTitle>
          <AlertDialogDescription>{t('speech.problem.error', { language })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('speech.problem.close')}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              setProblem(null)
              void navigate({ to: '/settings/$group', params: { group: 'audio' } })
            }}
          >
            {t('speech.problem.settings')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
