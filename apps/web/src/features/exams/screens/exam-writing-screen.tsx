import { useIntl } from 'react-intl'

import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import type { CoachLocale } from '../data/exam-coach'
import { useExamWriting } from '../hooks/use-exam-writing'
import { ExamWritingView } from '../ui/exam-writing-view'

export function ExamWritingScreen() {
  const intl = useIntl()
  const locale: CoachLocale = intl.locale.startsWith('ko') ? 'ko' : intl.locale.startsWith('en') ? 'en' : 'vi'
  const online = useOnlineStatus()
  const studio = useExamWriting(null, locale)

  return (
    <ExamWritingView
      status={studio.status}
      online={online}
      onRetry={studio.reload}
      prompts={studio.prompts}
      prompt={studio.prompt}
      onSelectPrompt={studio.selectPrompt}
      submissions={studio.submissions}
      current={studio.current}
      body={studio.body}
      onBodyChange={studio.setBody}
      sheet={studio.sheet}
      localRubric={studio.localRubric}
      editable={studio.editable}
      action={studio.action}
      failed={studio.failed}
      overBy={studio.overBy}
      aiFeedback={studio.aiFeedback}
      displayedRubric={studio.displayedRubric}
      onSaveDraft={() => void studio.saveDraft()}
      onSubmit={() => void studio.submit()}
      onRequestAiFeedback={() => void studio.requestAiFeedback()}
      onStartNew={studio.startNew}
    />
  )
}
