import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../tests/render'

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import type { LocalNotificationsApi } from '@/infrastructure/capacitor/local-notifications'

import type { NativePushApi } from '@/infrastructure/capacitor/push-notifications'

import { backAction, closeTopOverlay, followNotificationTaps, followPushTaps, hasOpenOverlay } from './native-navigation'

describe('backAction', () => {
  it('closes an open overlay before anything else', () => {
    expect(backAction({ overlayOpen: true, canGoBack: true })).toBe('close-overlay')
    expect(backAction({ overlayOpen: true, canGoBack: false })).toBe('close-overlay')
  })

  it('goes back in the app, and leaves it from the first screen', () => {
    expect(backAction({ overlayOpen: false, canGoBack: true })).toBe('back')
    expect(backAction({ overlayOpen: false, canGoBack: false })).toBe('exit')
  })
})

describe('closing the top overlay', () => {
  it('sees an open dialog and closes it as Escape would', async () => {
    expect(hasOpenOverlay(document)).toBe(false)
    function Harness() {
      const [open, setOpen] = useState(true)
      useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
          if (event.key === 'Escape') setOpen(false)
        }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
      }, [])
      return open ? <dialog open aria-label="Xoá bộ thẻ?" /> : null
    }
    renderWithIntl(<Harness />)
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(hasOpenOverlay(document)).toBe(true)

    closeTopOverlay(document)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(hasOpenOverlay(document)).toBe(false)
  })
})

describe('notification taps', () => {
  function tapSource() {
    let listener: ((extra: Readonly<Record<string, string>>) => void) | null = null
    const notifications = { onTap: (next: typeof listener) => ((listener = next), () => (listener = null)) } as unknown as LocalNotificationsApi
    return { notifications, tap: (extra: Record<string, string>) => listener?.(extra) }
  }

  it('queues an intent to open Trang chủ for a review reminder, from a cold start or the background alike', () => {
    const intents = { push: vi.fn(() => true) }
    const source = tapSource()
    followNotificationTaps(intents, source.notifications)
    source.tap({ kind: 'srs-reminder' })
    expect(intents.push).toHaveBeenCalledExactlyOnceWith({ kind: 'reminder', destination: '/study' })
  })

  it('carries the owner, slot and trigger of the reminder the device scheduled', () => {
    const intents = { push: vi.fn(() => true) }
    const source = tapSource()
    followNotificationTaps(intents, source.notifications)
    source.tap({ kind: 'srs-reminder', ownerId: 'u1', slotAt: '2000', triggerDueAt: '1000' })
    source.tap({ kind: 'srs-reminder', ownerId: '', slotAt: 'soon', triggerDueAt: '-' })
    expect(intents.push).toHaveBeenNthCalledWith(1, { kind: 'reminder', destination: '/study', ownerId: 'u1', slotAt: 2000, triggerDueAt: 1000 })
    expect(intents.push).toHaveBeenNthCalledWith(2, { kind: 'reminder', destination: '/study' })
  })

  it('ignores an unknown payload, and stops when unsubscribed', () => {
    const intents = { push: vi.fn(() => true) }
    const source = tapSource()
    const stop = followNotificationTaps(intents, source.notifications)
    source.tap({ kind: 'player' })
    source.tap({})
    stop()
    source.tap({ kind: 'srs-reminder' })
    expect(intents.push).not.toHaveBeenCalled()
  })
})

describe('native push taps', () => {
  it('queues an intent only for an allowed path', () => {
    const listeners: ((url: string) => void)[] = []
    const push = { onTap: (next: (url: string) => void) => (listeners.push(next), () => undefined) } as unknown as NativePushApi
    const intents = { push: vi.fn(() => true) }
    followPushTaps(intents, push)
    for (const listener of listeners) {
      listener('/help/chat')
      listener('/admin')
      listener('/admin/support')
    }
    expect(intents.push.mock.calls).toEqual([[{ kind: 'push', destination: '/help/chat' }], [{ kind: 'push', destination: '/admin/support' }]])
  })
})

describe('Base UI overlays (shadcn components/ui)', () => {
  it('sees an open alert dialog by its data-open popup, and Escape closes it', async () => {
    const user = userEvent.setup()
    renderWithIntl(
      <AlertDialog>
        <AlertDialogTrigger render={<Button />}>Xoá</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xoá bộ thẻ?</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Huỷ</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>,
    )
    expect(hasOpenOverlay(document)).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Xoá' }))
    const popup = await screen.findByRole('alertdialog')
    expect(popup).toHaveAttribute('data-open')
    expect(hasOpenOverlay(document)).toBe(true)

    closeTopOverlay(document)
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(hasOpenOverlay(document)).toBe(false)
  })

  it('sees an open menu', async () => {
    const user = userEvent.setup()
    renderWithIntl(
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button />}>Tài khoản</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuGroup>
            <DropdownMenuItem>Cài đặt</DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    )
    await user.click(screen.getByRole('button', { name: 'Tài khoản' }))
    expect(await screen.findByRole('menu')).toHaveAttribute('data-open')
    expect(hasOpenOverlay(document)).toBe(true)
  })

  it('sees an open sheet', () => {
    renderWithIntl(
      <Sheet open>
        <SheetContent>
          <SheetTitle>Menu quản trị</SheetTitle>
        </SheetContent>
      </Sheet>,
    )
    expect(screen.getByRole('dialog')).toHaveAttribute('data-open')
    expect(hasOpenOverlay(document)).toBe(true)
  })
})
