import { useId, useState, type ReactNode, type Ref } from 'react'

import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'

export type FileFieldProps = {
  id?: string
  accept?: string
  multiple?: boolean
  disabled?: boolean
  required?: boolean
  invalid?: boolean
  busy?: boolean
  label?: string
  icon?: ReactNode
  size?: 'default' | 'sm' | 'lg'
  name?: 'shown' | 'hidden'
  'aria-label'?: string
  'aria-describedby'?: string
  inputRef?: Ref<HTMLInputElement>
  onFiles: (files: File[]) => void
}

export function FileField({ id, accept, multiple = false, disabled = false, required, invalid = false, busy = false, label, icon, size = 'default', name = 'shown', inputRef, onFiles, ...aria }: FileFieldProps) {
  const t = useT()
  const ownId = useId()
  const nameId = useId()
  const inputId = id ?? ownId
  const [picked, setPicked] = useState<readonly string[]>([])
  const shownName = picked.length === 0 ? t('common.file.none') : picked.length === 1 ? picked[0] : t('common.file.count', { count: picked.length })
  const describedBy = [aria['aria-describedby'], name === 'shown' ? nameId : undefined].filter(Boolean).join(' ') || undefined
  return (
    <div data-slot="file-field" className="relative flex min-w-0 items-center gap-3">
      <Input
        ref={inputRef}
        id={inputId}
        type="file"
        className="peer sr-only"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        required={required}
        aria-invalid={invalid || undefined}
        aria-label={aria['aria-label']}
        aria-describedby={describedBy}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])]
          event.target.value = ''
          if (files.length === 0) return
          setPicked(files.map((file) => file.name))
          onFiles(files)
        }}
      />
      <label
        htmlFor={inputId}
        data-slot="button"
        data-size={size}
        className={cn(
          buttonVariants({ variant: 'outline', size }),
          'cursor-pointer peer-disabled:pointer-events-none peer-disabled:opacity-50 peer-aria-invalid:border-destructive',
        )}
      >
        {busy ? <Spinner data-icon="inline-start" /> : icon}
        {label ?? t('common.file.choose')}
      </label>
      {name === 'shown' ? (
        <span id={nameId} className="min-w-0 truncate type-meta text-muted-foreground">
          {shownName}
        </span>
      ) : null}
    </div>
  )
}
