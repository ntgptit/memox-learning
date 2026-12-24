import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AlertDialog, AlertDialogContent, AlertDialogTitle } from './alert-dialog'
import { Dialog, DialogContent, DialogTitle } from './dialog'
import { Sheet, SheetContent, SheetTitle } from './sheet'
import { createToastManager, Toaster } from './toast'

afterEach(cleanup)

const layerOf = (element: Element) => Number(/(?:^|\s)z-(\d+)(?:\s|$)/.exec(element.className)?.[1])

const MODALS = [
  ['AlertDialog', (onOpenChange: () => void) => <AlertDialog open onOpenChange={onOpenChange}><AlertDialogContent><AlertDialogTitle>Modal</AlertDialogTitle></AlertDialogContent></AlertDialog>],
  ['Dialog', (onOpenChange: () => void) => <Dialog open onOpenChange={onOpenChange}><DialogContent><DialogTitle>Modal</DialogTitle></DialogContent></Dialog>],
  ['Sheet', (onOpenChange: () => void) => <Sheet open onOpenChange={onOpenChange}><SheetContent><SheetTitle>Modal</SheetTitle></SheetContent></Sheet>],
] as const

describe('a toast shown while a modal is open', () => {
  it.each(MODALS)('sits above the %s and its scrim', async (_name, modal) => {
    const manager = createToastManager()
    render(<Toaster toastManager={manager}>{modal(vi.fn())}</Toaster>)
    act(() => { manager.add({ title: 'Failed' }) })
    await screen.findByText('Failed')
    const layers = [...document.querySelectorAll('[data-slot$="-overlay"], [data-slot$="dialog-content"], [data-slot="sheet-content"]')].map(layerOf)
    expect(layers.length).toBeGreaterThanOrEqual(2)
    expect(layerOf(document.querySelector('[data-slot="toast-viewport"]')!)).toBeGreaterThan(Math.max(...layers))
  })

  it.each(MODALS)('closes without closing the %s', async (_name, modal) => {
    const manager = createToastManager()
    const onOpenChange = vi.fn()
    render(<Toaster toastManager={manager} closeLabel="Close toast">{modal(onOpenChange)}</Toaster>)
    act(() => { manager.add({ title: 'Failed' }) })
    await screen.findByText('Failed')
    await userEvent.click(document.querySelector('[data-slot="toast-close"]')!)
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})
