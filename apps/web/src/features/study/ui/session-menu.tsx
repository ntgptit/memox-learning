import { MinusIcon, MoreHorizontalIcon, PlusIcon } from 'lucide-react'
import { useState, type ReactElement } from 'react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Label } from '@/components/ui/label'
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetList, SheetTitle, SheetTrigger, sheetRowClassName } from '@/components/ui/sheet'
import type { MessageId } from '@/l10n/messages'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'

import type { NewLearningStep } from '../domain/new-learning-flow'
import type { StudyGameSettings } from './study-game-settings-dialog'

export type SessionGameName = NewLearningStep

const HELP: Readonly<Record<SessionGameName, MessageId>> = {
  review: 'study.help.review',
  match: 'study.help.match',
  guess: 'study.help.guess',
  recall: 'study.help.recall',
  fill: 'study.help.fill',
}
const SEPARATOR_LABEL: Readonly<Record<string, MessageId>> = { ',': 'settings.games.separator.comma', ';': 'settings.games.separator.semicolon' }
const SEPARATORS = [',', ';'] as const

function SettingsDialog({ open, onOpenChange, settings, onSave }: { open: boolean; onOpenChange: (open: boolean) => void; settings: StudyGameSettings; onSave: (settings: StudyGameSettings) => Promise<void> }) {
  const t = useT()
  const [draft, setDraft] = useState(settings)
  const [saving, setSaving] = useState(false)
  const save = () => {
    setSaving(true)
    void onSave(draft).finally(() => {
      setSaving(false)
      onOpenChange(false)
    })
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(settings)
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('study.settings.title')}</DialogTitle>
          <DialogDescription className="sr-only">{t('study.settings.title')}</DialogDescription>
        </DialogHeader>
        {draft.game === 'recall' ? (
          <div className="flex items-center justify-between gap-4">
            <span className="type-item">{t('study.settings.recallTimer')}</span>
            <div className="flex items-center gap-3">
              <Button variant="outline" size="icon" aria-label={t('study.settings.decrease')} disabled={draft.timerSeconds <= 1} onClick={() => setDraft({ ...draft, timerSeconds: Math.max(1, draft.timerSeconds - 1) })}>
                <MinusIcon aria-hidden="true" />
              </Button>
              <span aria-live="polite" className="min-w-16 text-center type-item">
                {t('study.settings.recallTimerValue', { seconds: draft.timerSeconds })}
              </span>
              <Button variant="outline" size="icon" aria-label={t('study.settings.increase')} onClick={() => setDraft({ ...draft, timerSeconds: draft.timerSeconds + 1 })}>
                <PlusIcon aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : (
          <FieldGroup>
            <Field orientation="horizontal">
              <Checkbox id="fill-case" checked={draft.caseSensitive} onCheckedChange={(checked) => setDraft({ ...draft, caseSensitive: checked === true })} />
              <FieldLabel htmlFor="fill-case">{t('study.settings.fillCase', { language: draft.language })}</FieldLabel>
            </Field>
            {SEPARATORS.map((separator) => (
              <Field key={separator} orientation="horizontal">
                <Checkbox
                  id={`fill-separator-${separator === ',' ? 'comma' : 'semicolon'}`}
                  checked={draft.separators.includes(separator)}
                  onCheckedChange={(checked) =>
                    setDraft({ ...draft, separators: checked === true ? [...new Set([...draft.separators, separator])] : draft.separators.filter((item) => item !== separator) })
                  }
                />
                <Label htmlFor={`fill-separator-${separator === ',' ? 'comma' : 'semicolon'}`}>{t(SEPARATOR_LABEL[separator]!)}</Label>
              </Field>
            ))}
          </FieldGroup>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('study.settings.cancel')}
          </Button>
          <Button onClick={save} disabled={saving}>
            {t('study.card.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export interface SessionMenuProps {
  game: SessionGameName
  hidden: boolean | null
  onOpen: () => void
  onToggleHidden: () => void
  autoRead: boolean | null
  onToggleAutoRead: () => void
  onCopy?: (() => void) | undefined
  settings: StudyGameSettings | null
  onSaveSettings: (settings: StudyGameSettings) => Promise<void>
  onDialogOpenChange?: (open: boolean) => void
}

type MenuDialog = 'settings' | 'help'

function MenuDropdown({ props, trigger, onDialog }: { props: SessionMenuProps; trigger: ReactElement; onDialog: (dialog: MenuDialog) => void }) {
  const t = useT()
  const { hidden, onOpen, onToggleHidden, autoRead, onToggleAutoRead, onCopy, settings } = props
  return (
    <DropdownMenu onOpenChange={(open) => open && onOpen()}>
      <DropdownMenuTrigger render={trigger}>
        <MoreHorizontalIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          {hidden === null ? null : <DropdownMenuItem onClick={onToggleHidden}>{t(hidden ? 'study.menu.unhide' : 'study.menu.hide')}</DropdownMenuItem>}
          {autoRead === null ? null : (
            <DropdownMenuCheckboxItem checked={autoRead} onCheckedChange={onToggleAutoRead}>
              {t('study.menu.autoRead')}
            </DropdownMenuCheckboxItem>
          )}
          {onCopy === undefined ? null : <DropdownMenuItem onClick={onCopy}>{t('study.menu.copy')}</DropdownMenuItem>}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {settings === null ? null : <DropdownMenuItem onClick={() => onDialog('settings')}>{t('study.menu.settings')}</DropdownMenuItem>}
          <DropdownMenuItem onClick={() => onDialog('help')}>{t('study.menu.help')}</DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SheetRow({ label, onSelect, onDone }: { label: string; onSelect: () => void; onDone: () => void }) {
  return (
    <Button
      variant="quiet"
      className={sheetRowClassName}
      onClick={() => {
        onDone()
        onSelect()
      }}
    >
      {label}
    </Button>
  )
}

function MenuSheet({ props, trigger, onDialog }: { props: SessionMenuProps; trigger: ReactElement; onDialog: (dialog: MenuDialog) => void }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const { hidden, onOpen, onToggleHidden, autoRead, onToggleAutoRead, onCopy, settings } = props
  const done = () => setOpen(false)
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (next) onOpen()
        setOpen(next)
      }}
    >
      <SheetTrigger render={trigger}>
        <MoreHorizontalIcon aria-hidden="true" />
      </SheetTrigger>
      <SheetContent side="bottom" closeLabel={t('common.close')}>
        <SheetHeader>
          <SheetTitle>{t('study.menu.title')}</SheetTitle>
        </SheetHeader>
        <SheetBody className="gap-2">
          <SheetList>
            {hidden === null ? null : <SheetRow label={t(hidden ? 'study.menu.unhide' : 'study.menu.hide')} onSelect={onToggleHidden} onDone={done} />}
            {autoRead === null ? null : (
              <Field orientation="horizontal" className="min-h-11 px-3">
                <Checkbox id="session-auto-read" checked={autoRead} onCheckedChange={onToggleAutoRead} />
                <FieldLabel htmlFor="session-auto-read">{t('study.menu.autoRead')}</FieldLabel>
              </Field>
            )}
            {onCopy === undefined ? null : <SheetRow label={t('study.menu.copy')} onSelect={onCopy} onDone={done} />}
          </SheetList>
          <SheetList separated>
            {settings === null ? null : <SheetRow label={t('study.menu.settings')} onSelect={() => onDialog('settings')} onDone={done} />}
            <SheetRow label={t('study.menu.help')} onSelect={() => onDialog('help')} onDone={done} />
          </SheetList>
        </SheetBody>
      </SheetContent>
    </Sheet>
  )
}

export function SessionMenu(props: SessionMenuProps) {
  const t = useT()
  const desktop = useFormFactor() === 'desktop'
  const [dialog, setDialog] = useState<MenuDialog | null>(null)
  const changeDialog = (next: MenuDialog | null) => { setDialog(next); props.onDialogOpenChange?.(next !== null) }
  const { game, settings, onSaveSettings } = props
  const trigger = <Button variant="quiet" size="icon" aria-label={t('study.menu.title')} />
  return (
    <>
      {desktop ? <MenuDropdown props={props} trigger={trigger} onDialog={changeDialog} /> : <MenuSheet props={props} trigger={trigger} onDialog={changeDialog} />}
      {settings === null ? null : <SettingsDialog open={dialog === 'settings'} onOpenChange={(open) => changeDialog(open ? 'settings' : null)} settings={settings} onSave={onSaveSettings} />}
      <Dialog open={dialog === 'help'} onOpenChange={(open) => changeDialog(open ? 'help' : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('study.help.title', { game: t(`study.step.${game}`) })}</DialogTitle>
            <DialogDescription>{t(HELP[game])}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => changeDialog(null)}>{t('study.help.ok')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
