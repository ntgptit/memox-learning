import { useEffect, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useResetOnOpen } from '@/shared/hooks/use-reset-on-open'
import { useT } from '@/shared/hooks/use-t'
import { createLogger } from '@/shared/logging/logger'

import { ClassError, getMyDisplayName, joinClassByCode, setMyDisplayName, type JoinedClass } from '../data/class-rpc'
import { DISPLAY_NAME_MAX, JOIN_CODE_LENGTH, normalizeJoinCode } from '../domain/class-format'

const log = createLogger('join-class')

type SavedName = { status: 'loading' } | { status: 'ready'; name: string | null }

export interface UseJoinClassFormInput {
  open: boolean
  onJoined: (joined: JoinedClass) => void
}

export function useJoinClassForm({ open, onJoined }: UseJoinClassFormInput) {
  const t = useT()
  const [code, setCodeText] = useState('')
  const [name, setName] = useState('')
  const [saved, setSaved] = useState<SavedName>({ status: 'loading' })
  const [codeError, setCodeError] = useState<string | null>(null)
  const [nameError, setNameError] = useState<string | undefined>()
  const [formError, setFormError] = useState<string | null>(null)

  useResetOnOpen(open, () => {
    setCodeText('')
    setName('')
    setSaved({ status: 'loading' })
    setCodeError(null)
    setNameError(undefined)
    setFormError(null)
  })

  useEffect(() => {
    const client = getSupabaseClient()
    if (!open || client === null) return
    const request = new AbortController()
    getMyDisplayName(client).then(
      (current) => !request.signal.aborted && setSaved({ status: 'ready', name: current }),
      (error: unknown) => {
        log.warn('reading the display name failed', error)
        if (!request.signal.aborted) setSaved({ status: 'ready', name: null })
      },
    )
    return () => request.abort()
  }, [open])

  const needsName = saved.status === 'ready' && saved.name === null
  const missing = JOIN_CODE_LENGTH - code.length
  const fail = (apply: () => void) => {
    apply()
    return false
  }

  const setCode = (text: string) => {
    setCodeText(normalizeJoinCode(text))
    setCodeError(null)
  }

  const join = async () => {
    const client = getSupabaseClient()
    if (client === null || missing > 0 || saved.status === 'loading') return false
    const trimmed = name.trim()
    if (needsName && trimmed === '') return fail(() => setNameError(t('class.join.nameEmpty')))
    if (needsName && trimmed.length > DISPLAY_NAME_MAX) return fail(() => setNameError(t('class.join.nameTooLong', { max: DISPLAY_NAME_MAX })))
    setNameError(undefined)
    setCodeError(null)
    setFormError(null)
    try {
      if (needsName) setSaved({ status: 'ready', name: await setMyDisplayName(client, trimmed) })
      const joined = await joinClassByCode(client, code)
      onJoined(joined)
      return true
    } catch (error: unknown) {
      const kind = error instanceof ClassError ? error.kind : 'unknown'
      if (kind === 'no-class') return fail(() => setCodeError(t('class.join.wrongCode')))
      if (kind === 'needs-name') return fail(() => setSaved({ status: 'ready', name: null }))
      if (kind === 'invalid') return fail(() => setFormError(t('class.join.ownClass')))
      log.warn('joining the class failed', error)
      return fail(() => setFormError(t('class.join.failed')))
    }
  }

  return { code, setCode, name, setName, codeError, nameError, formError, needsName, missing, loadingName: saved.status === 'loading', join }
}
