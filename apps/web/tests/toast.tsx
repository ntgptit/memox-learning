import { useEffect, type ReactNode } from 'react'

import { resetToasts, useToast, useToasts } from '@/shared/hooks/use-toast'

/**
 * A bare stand-in for the app's toast viewport (M24 step 1 draws the real one): each queued toast as a row with its title, its line, its action (which
 * closes the toast after it runs, as the app's does) and a "Dismiss notification" button. Unmounting it (Testing Library's cleanup) empties the queue, so
 * a toast never leaks into the next test.
 */
export function TestToasts({ children }: { children?: ReactNode }) {
  const toasts = useToasts()
  const { close } = useToast()
  useEffect(() => () => resetToasts(), [])
  return (
    <>
      {children}
      <ul>
        {toasts.map((toast) => (
          <li key={toast.id} data-toast-id={toast.id}>
            <p>{toast.title}</p>
            {toast.description === undefined ? null : <p>{toast.description}</p>}
            {toast.actionProps === undefined ? null : (
              <button
                type="button"
                onClick={() => {
                  toast.actionProps?.onClick()
                  close(toast.id)
                }}
              >
                {toast.actionProps.children}
              </button>
            )}
            <button type="button" aria-label="Dismiss notification" onClick={() => close(toast.id)} />
          </li>
        ))}
      </ul>
    </>
  )
}
