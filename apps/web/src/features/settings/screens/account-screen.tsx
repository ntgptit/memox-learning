import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { useAuth } from '@/features/auth'
import { activeChoices, languageOptions, selectLanguages, type LanguageRow } from '@/features/languages'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { initialLetter } from '@/shared/lib/initial-letter'
import { localizeLanguageOptions } from '@/shared/lib/language-name'
import { LEARNING_GOALS, type ProfileDraft } from '@/shared/lib/learning-goal'

import type { MyProfile } from '../data/profile-rpc'
import { useMyAvatar } from '../hooks/use-my-avatar'
import { useMyProfile } from '../hooks/use-my-profile'
import { AccountView, type DefaultSiteChoice } from '../ui/account-view'
import { ChangePasswordDialog } from '../ui/change-password-dialog'
import { ProfileDialog } from '../ui/profile-dialog'

import { useChangePasswordForm } from './use-change-password-form'
import { useProfileForm } from './use-profile-form'
import type { SettingsData } from './use-settings-data'

function useLanguageChoices(database: SettingsData['database'], keptId: number | null) {
  const { locale } = useIntl()
  const [catalogue, setCatalogue] = useState<readonly { id: number; name: string; code: string; is_active: number | null }[]>([])
  useEffect(() => {
    if (database === null) return
    let cancelled = false
    database.getAll<LanguageRow>(selectLanguages.sql).then(
      (rows) => !cancelled && setCatalogue(rows.filter((row) => row.kind === 'language')),
      () => undefined,
    )
    return () => {
      cancelled = true
    }
  }, [database])
  return useMemo(() => {
    const codes = new Map(catalogue.map((language) => [String(language.id), language.code]))
    const kept = new Set(keptId === null ? [] : [String(keptId)])
    const choices = languageOptions(activeChoices(catalogue, kept), locale).map((option) => ({ ...option, code: codes.get(option.id) }))
    return localizeLanguageOptions(choices, locale).map((option) => ({ value: option.id, label: option.label }))
  }, [catalogue, locale, keptId])
}

function EditProfile(props: { profile: MyProfile; open: boolean; onOpenChange: (open: boolean) => void; onSave: (draft: ProfileDraft) => Promise<boolean>; languages: readonly { value: string; label: string }[]; picture: Parameters<typeof ProfileDialog>[0]['picture'] }) {
  const t = useT()
  const form = useProfileForm(props.profile, props.onSave, () => props.onOpenChange(false))
  return (
    <ProfileDialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      control={form.control}
      submit={() => void form.submit()}
      pending={form.pending}
      nameInvalid={form.nameInvalid}
      languages={props.languages}
      goals={LEARNING_GOALS.map((goal) => ({ value: goal, label: t(`profile.goal.${goal}`) }))}
      picture={props.picture}
    />
  )
}

function ChangePassword({ service, email, onOpenChange }: { service: ReturnType<typeof useAuth>['service']; email: string; onOpenChange: (open: boolean) => void }) {
  const t = useT()
  const toast = useToast()
  const form = useChangePasswordForm({
    service,
    email,
    onSaved: () => {
      toast.add({ title: t('account.password.success'), type: 'success' })
      onOpenChange(false)
    },
  })
  return <ChangePasswordDialog open onOpenChange={onOpenChange} control={form.control} submit={() => void form.submit()} pending={form.pending} errorText={form.errorText} fieldError={form.fieldError} />
}

export function AccountScreen({ data, signOut, defaultSite = null }: { data: SettingsData; signOut: ReactNode; defaultSite?: DefaultSiteChoice | null }) {
  const t = useT()
  const toast = useToast()
  const signedIn = data.email !== null
  const { profile, save } = useMyProfile(signedIn)
  const avatar = useMyAvatar(signedIn)
  const languages = useLanguageChoices(data.database, profile !== null && profile !== 'unavailable' ? profile.nativeLanguageId : null)
  const [editing, setEditing] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const { service } = useAuth()
  const ready = profile !== null && profile !== 'unavailable'
  const displayName = ready && profile.displayName !== null && profile.displayName.trim() !== '' ? profile.displayName : null
  const name = displayName ?? data.email?.split('@')[0] ?? ''
  const initial = initialLetter(name)
  const language = ready && profile.nativeLanguageId !== null ? (languages.find((item) => item.value === String(profile.nativeLanguageId))?.label ?? null) : null
  const goal = ready && profile.learningGoal !== null ? t(`profile.goal.${profile.learningGoal}` as MessageId) : null
  const profileLine = !ready ? t('account.profile.offline') : [displayName ?? t('account.profile.empty'), language, goal].filter((part) => part !== null).join(' · ')

  const saveProfile = async (draft: ProfileDraft) => {
    const saved = await save(draft)
    toast.add({ title: t(saved ? 'admin.users.profile.saved' : 'account.profile.failed'), type: saved ? 'success' : 'error' })
    return saved
  }

  return (
    <>
      <AccountView name={name} email={data.email} initial={initial} pictureUrl={avatar.url} profileLine={profileLine} canEditProfile={ready} onEditProfile={() => setEditing(true)} canChangePassword={service !== null && data.email !== null} onChangePassword={() => setChangingPassword(true)} signOut={signOut} defaultSite={defaultSite} />
      {changingPassword && data.email !== null ? <ChangePassword service={service} email={data.email} onOpenChange={setChangingPassword} /> : null}
      {ready && editing ? (
        <EditProfile
          profile={profile}
          open
          onOpenChange={setEditing}
          onSave={saveProfile}
          languages={languages}
          picture={{
            url: avatar.url,
            initial,
            name,
            busy: avatar.busy,
            problem: avatar.problem === null ? null : t(`account.avatar.problem.${avatar.problem}`),
            onChoose: (file) => void avatar.choose(file),
            onRemove: () => void avatar.remove(),
          }}
        />
      ) : null}
    </>
  )
}
