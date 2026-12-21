import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxStatus } from '@/components/ui/combobox'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'

import type { AdminUserRow } from '../data/user-admin'

export type UserPickerStatus = 'idle' | 'searching' | 'ready' | 'error'

export interface UserPickerProps {
  id: string
  users: readonly AdminUserRow[]
  status: UserPickerStatus
  value: AdminUserRow | null
  onValueChange: (user: AdminUserRow | null) => void
  onQueryChange: (query: string) => void
  isTaken: (user: AdminUserRow) => boolean
  invalid: boolean
  disabled: boolean
  describedBy?: string
}

const labelOf = (user: AdminUserRow) => user.displayName ?? user.email

function withPicked(users: readonly AdminUserRow[], picked: AdminUserRow | null): AdminUserRow[] {
  if (picked === null || users.some((user) => user.id === picked.id)) return [...users]
  return [...users, picked]
}

function SearchStatus({ status, found }: { status: UserPickerStatus; found: boolean }) {
  const t = useT()
  if (status === 'searching' && !found)
    return (
      <>
        <Spinner aria-hidden="true" />
        {t('admin.roles.userSearching')}
      </>
    )
  if (status === 'error') return t('admin.roles.userSearchFailed')
  return null
}

export function UserPicker({ id, users, status, value, onValueChange, onQueryChange, isTaken, invalid, disabled, describedBy }: UserPickerProps) {
  const t = useT()
  const items = withPicked(users, value)
  return (
    <Combobox
      items={items}
      value={value}
      onValueChange={(next: AdminUserRow | null) => onValueChange(next)}
      onInputValueChange={(text: string, details: { reason: string }) => details.reason !== 'item-press' && onQueryChange(text)}
      itemToStringLabel={labelOf}
      isItemEqualToValue={(item: AdminUserRow, picked: AdminUserRow) => item.id === picked.id}
      filter={null}
      disabled={disabled}
    >
      <ComboboxInput
        id={id}
        size="compact"
        className="w-full"
        placeholder={t('admin.roles.userPlaceholder')}
        autoComplete="off"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        disabled={disabled}
      />
      <ComboboxContent aria-busy={status === 'searching' || undefined}>
        <ComboboxStatus>
          <SearchStatus status={status} found={users.length > 0} />
        </ComboboxStatus>
        {status === 'ready' ? <ComboboxEmpty>{t('admin.roles.noUserMatch')}</ComboboxEmpty> : null}
        <ComboboxList>
          {(user: AdminUserRow) => {
            const taken = isTaken(user)
            return (
              <ComboboxItem key={user.id} value={user} disabled={taken}>
                <span className="flex min-w-0 flex-col">
                  <span data-free-name="" className="break-words">
                    {labelOf(user)}
                  </span>
                  {user.displayName === null ? null : (
                    <span data-free-name="" className="break-words type-meta text-muted-foreground">
                      {user.email}
                    </span>
                  )}
                  {taken ? <span className="type-meta text-muted-foreground">{t('admin.roles.alreadyHolds')}</span> : null}
                </span>
              </ComboboxItem>
            )
          }}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
