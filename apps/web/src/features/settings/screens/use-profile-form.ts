import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { draftFromProfile, isValidDisplayName, type ProfileDraft } from '@/shared/lib/learning-goal'

import type { MyProfile } from '../data/profile-rpc'

const profileSchema = z.object({
  displayName: z.string().refine(isValidDisplayName, { message: 'name' }),
  nativeLanguageId: z.string(),
  learningGoal: z.string(),
})

export function useProfileForm(profile: MyProfile, onSave: (draft: ProfileDraft) => Promise<boolean>, onSaved: () => void) {
  const form = useForm<ProfileDraft>({ resolver: zodResolver(profileSchema), defaultValues: draftFromProfile(profile) })
  const submit = form.handleSubmit(async (draft) => {
    if (await onSave(draft)) onSaved()
  })
  return { control: form.control, submit, pending: form.formState.isSubmitting, nameInvalid: form.formState.errors.displayName !== undefined }
}
