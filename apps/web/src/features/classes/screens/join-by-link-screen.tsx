import { useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { ClassError, getMyDisplayName, setMyDisplayName, type ClassErrorKind, type JoinedClass } from '../data/class-rpc'
import { joinClassByToken } from '../data/invite-rpc'
import { DISPLAY_NAME_MAX } from '../domain/class-format'
import { JoinByLinkView } from '../ui/join-by-link-view'

const log = createLogger('join-by-link')

const REFUSAL: Partial<Record<ClassErrorKind, 'class.link.full' | 'class.join.ownClass'>> = { full: 'class.link.full', invalid: 'class.join.ownClass' }

export interface JoinByLinkScreenProps {
  token: string
  onJoined: (joined: JoinedClass) => void
  onLater: () => void
}

export function JoinByLinkScreen({ token, onJoined, onLater }: JoinByLinkScreenProps) {
  const t = useT()
  const toast = useToast()
  const online = useOnlineStatus()
  const profile = useServerRead(getMyDisplayName, 'the display name')
  const [askName, setAskName] = useState(false)
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const savedName = profile.state.status === 'ready' && !askName ? profile.state.value : null
  const status = profile.state.status === 'error' ? (online ? 'error' : 'offline') : profile.state.status

  const join = async () => {
    const client = getSupabaseClient()
    if (client === null || pending || status !== 'ready') return
    const trimmed = name.trim()
    const needsName = savedName === null
    if (needsName && trimmed === '') return setNameError(t('class.join.nameEmpty'))
    if (needsName && trimmed.length > DISPLAY_NAME_MAX) return setNameError(t('class.join.nameTooLong', { max: DISPLAY_NAME_MAX }))
    setNameError(null)
    setFormError(null)
    setPending(true)
    try {
      if (needsName) await setMyDisplayName(client, trimmed)
      const joined = await joinClassByToken(client, token)
      toast.add({ title: t(joined.alreadyMember ? 'class.link.already' : 'class.link.joined', { name: joined.name }), type: 'success' })
      onJoined(joined)
    } catch (error: unknown) {
      const kind = error instanceof ClassError ? error.kind : 'unknown'
      if (kind === 'needs-name') setAskName(true)
      else if (kind === 'unknown') {
        log.warn('joining by link failed', error)
        setFormError(t('class.join.failed'))
      } else setFormError(t(REFUSAL[kind] ?? 'class.link.unusable'))
    } finally {
      setPending(false)
    }
  }

  return (
    <JoinByLinkView
      token={token}
      status={status}
      onRetry={profile.reload}
      savedName={savedName}
      name={name}
      onNameChange={(next) => {
        setName(next)
        setNameError(null)
      }}
      nameError={nameError}
      formError={formError}
      pending={pending}
      onJoin={() => void join()}
      onLater={onLater}
    />
  )
}
