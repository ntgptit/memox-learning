import { useState } from 'react'

import { useResetOnOpen } from '@/shared/hooks/use-reset-on-open'
import { useT } from '@/shared/hooks/use-t'

import { ClassError, type ClassErrorKind } from '../data/class-rpc'
import { CLASS_NAME_MAX } from '../domain/class-format'

const SAVE_ERRORS: Partial<Record<ClassErrorKind, 'class.save.notAllowed' | 'class.save.archived'>> = {
  'not-allowed': 'class.save.notAllowed',
  archived: 'class.save.archived',
}

export interface UseClassNameFormInput {
  open: boolean
  initialName: string
  initialIllustrationKey: number | null
  onSubmit: (name: string, illustrationKey: number | null) => Promise<void>
}

export function useClassNameForm({ open, initialName, initialIllustrationKey, onSubmit }: UseClassNameFormInput) {
  const t = useT()
  const [name, setName] = useState(initialName)
  const [illustrationKey, setIllustrationKey] = useState(initialIllustrationKey)
  const [error, setError] = useState<string | null>(null)
  useResetOnOpen(open, () => {
    setName(initialName)
    setIllustrationKey(initialIllustrationKey)
    setError(null)
  })

  const fail = (message: string) => {
    setError(message)
    return false
  }
  const save = async () => {
    const trimmed = name.trim()
    if (trimmed === '') return fail(t('class.name.empty'))
    if (trimmed.length > CLASS_NAME_MAX) return fail(t('class.name.tooLong', { max: CLASS_NAME_MAX }))
    setError(null)
    try {
      await onSubmit(trimmed, illustrationKey)
      return true
    } catch (failure: unknown) {
      const known = failure instanceof ClassError ? SAVE_ERRORS[failure.kind] : undefined
      return fail(t(known ?? 'class.save.failed'))
    }
  }
  return { name, setName, illustrationKey, setIllustrationKey, error, save }
}
