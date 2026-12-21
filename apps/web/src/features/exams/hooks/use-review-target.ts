import { useLocation, useNavigate } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'

import type { ExamEditor } from '@/features/exam-authoring'

export function useReviewTarget(editor: ExamEditor) {
  const hash = useLocation({ select: (location) => location.hash })
  const navigate = useNavigate()
  const [target] = useState(() => {
    const match = /^edit-(question|group)-(\d+)$/.exec(hash)
    if (!match) return null
    const number = Number(match[2])
    const group = editor.groups.find((item) => match[1] === 'group' ? item.position === number : item.questions.some((question) => question.number === number))
    if (!group) return null
    return { group, question: match[1] === 'question' ? group.questions.find((question) => question.number === number) : undefined }
  })
  const opened = useRef(false)
  useEffect(() => {
    if (!target || opened.current) return
    opened.current = true
    void navigate({ hash: '', replace: true, resetScroll: false })
    if (!editor.draft) return
    if (target.question) editor.onEditQuestion(target.group, target.question)
    else if (!editor.ownSpace && editor.hasMediaToMatch && editor.frame.skill === 'listening' && (editor.exam.audioMode === 'single' || editor.exam.audioMode === 'per_question')) editor.openMatching()
    else editor.onEditGroup(target.group)
  }, [target, editor, navigate])
  return target?.group.id
}
