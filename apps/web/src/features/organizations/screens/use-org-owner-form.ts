import { useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import { createOrganization, transferOrgOwner } from '../data/org-admin'
import { useOwnerRefusal } from '../hooks/use-owner-refusal'
import type { OrgOwnerDialogProps } from '../ui/org-owner-dialog'

const ORG_NAME_MAX = 120
const EMAIL_SHAPE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/

export function useOrgOwnerForm(mode: 'create' | 'transfer', orgId: string | null, onDone: (orgId: string) => void) {
  const t = useT()
  const toast = useToast()
  const refusal = useOwnerRefusal()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const openWith = (next: boolean) => {
    setOpen(next)
    if (!next) return
    setName('')
    setEmail('')
    setNameError(null)
    setEmailError(null)
    setFormError(null)
  }

  const submit = () => {
    const trimmedName = name.trim()
    const address = email.trim()
    const nameProblem = mode === 'transfer' ? null : trimmedName === '' ? t('admin.orgs.nameEmpty') : trimmedName.length > ORG_NAME_MAX ? t('admin.orgs.nameTooLong', { max: ORG_NAME_MAX }) : null
    const emailProblem = EMAIL_SHAPE.test(address) ? null : t('admin.orgs.emailInvalid')
    setNameError(nameProblem)
    setEmailError(emailProblem)
    setFormError(null)
    const client = getSupabaseClient()
    if (nameProblem !== null || emailProblem !== null || client === null) return
    setPending(true)
    const action = mode === 'create' ? createOrganization(client, trimmedName, address) : transferOrgOwner(client, orgId ?? '', address).then(() => orgId ?? '')
    action
      .then((id) => {
        if (mode === 'transfer') toast.add({ title: t('admin.orgs.transferred'), type: 'success' })
        setOpen(false)
        onDone(id)
      })
      .catch((error: unknown) => {
        const said = refusal(error)
        if ('field' in said) setEmailError(said.message)
        else setFormError(said.message)
      })
      .finally(() => setPending(false))
  }

  const dialog: OrgOwnerDialogProps = {
    open,
    onOpenChange: openWith,
    mode,
    name,
    onNameChange: (text) => (setName(text), setNameError(null)),
    nameError,
    email,
    onEmailChange: (text) => (setEmail(text), setEmailError(null)),
    emailError,
    formError,
    pending,
    onSubmit: submit,
  }
  return { open: () => openWith(true), dialog }
}
