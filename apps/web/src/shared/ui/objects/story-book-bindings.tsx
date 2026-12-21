import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

import type { StoryBookBinding, StoryBookSize } from './story-book'

const TITLE: Readonly<Record<StoryBookSize, string>> = { m: 'type-object-title', l: 'type-object-word', s: '' }

function TomeLandscape() {
  return (
    <svg data-slot="story-book-landscape" aria-hidden="true" viewBox="0 0 96 48" fill="none" className="h-full w-full">
      <circle cx="72" cy="14" r="5.5" fill="currentColor" fillOpacity="0.82" />
      <path d="M4 40C24 27 48 26 92 40" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.72" />
      <path d="M12 45C36 33 62 34 88 45" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.45" />
    </svg>
  )
}

function PaperbackScene() {
  return (
    <svg data-slot="story-book-scene" aria-hidden="true" viewBox="0 0 130 82" preserveAspectRatio="none" className="book-bind-paperback-scene block size-full">
      <circle cx="98" cy="20" r="9" fill="var(--scene-sun)" />
      <path d="M0 54L36 36L74 48L110 30L130 40V82H0Z" fill="var(--scene-hill)" fillOpacity="0.86" />
      <path d="M0 64C38 56 82 60 130 74V82H0Z" fill="var(--scene-sea)" />
      <path d="M0 70C42 66 85 72 130 82H0Z" fill="var(--scene-shore)" />
    </svg>
  )
}

export function StoryBindingFace({
  title,
  titleLang,
  level,
  hideLevelChip,
  binding,
  size,
  customArt,
}: {
  title: string
  titleLang: string
  level: string
  hideLevelChip: boolean
  binding: StoryBookBinding
  size: StoryBookSize
  customArt: ReactNode | null
}) {
  const small = size === 's'
  const showChip = !small && !hideLevelChip && level.trim() !== ''
  const lang = titleLang === '' ? undefined : titleLang

  if (binding === 'tome') {
    return (
      <>
        <div className="relative size-full overflow-hidden rounded-inherit">
          <div className={cn('relative flex size-full flex-col', small ? 'p-1.5 pl-2.5' : 'book-bind-tome-pad')}>
            {!small ? (
              <span aria-hidden="true" className="book-bind-tome-rib-rail absolute top-5 bottom-5 left-0 flex flex-col justify-between">
                {[0, 1, 2].map((index) => (
                  <i key={index} className="book-bind-tome-rib block h-1 rounded-r-xs" />
                ))}
              </span>
            ) : null}
            <div className={cn('book-bind-tome-frame flex min-h-0 flex-1 flex-col items-center text-center', small ? 'rounded-xs p-1' : 'rounded-r-lg rounded-l-xs p-2 md:p-3')}>
              {showChip ? (
                <span data-chip="" className="book-bind-tome-pill inline-flex min-h-5 max-w-full shrink-0 items-center truncate rounded-full px-1.5 py-0.5 type-book-meta md:min-h-6 md:px-2">
                  {level}
                </span>
              ) : null}
              {!small ? (
                <p lang={lang} className={cn('mt-2 min-w-0 w-full max-w-full break-words break-keep', showChip ? 'line-clamp-2 md:line-clamp-3' : 'line-clamp-3', TITLE[size])}>
                  {title}
                </p>
              ) : null}
              <div className={cn('mt-auto flex w-full shrink-0 items-center justify-center overflow-hidden border-t border-current/30 pt-1', small ? 'h-full border-t-0 pt-0' : 'h-1/3')}>
                {customArt ?? (small ? <span aria-hidden="true" className="block h-1 w-4 rounded-full bg-current/45" /> : <TomeLandscape />)}
              </div>
            </div>
          </div>
        </div>
        {!small ? <span aria-hidden="true" className="book-bind-tome-tail pointer-events-none absolute right-3.5 -bottom-1.75 h-3 w-2.5" /> : null}
      </>
    )
  }

  if (binding === 'journal') {
    return (
      <>
        {!small ? (
          <span aria-hidden="true" className="pointer-events-none absolute top-7 -right-1.5 flex flex-col gap-1.5">
            <i className="book-bind-journal-tab-1 block h-5 w-1.5 rounded-r-sm" />
            <i className="book-bind-journal-tab-2 block h-5 w-1.5 rounded-r-sm" />
            <i className="book-bind-journal-tab-3 block h-5 w-1.5 rounded-r-sm" />
          </span>
        ) : null}
        <div className="relative size-full overflow-hidden rounded-inherit">
          <div className={cn('relative flex size-full flex-col', small ? 'p-1.5 pr-3' : 'book-bind-journal-pad')}>
            {!small ? <span aria-hidden="true" className="book-bind-journal-stitch pointer-events-none absolute inset-1.5 rounded-r-xl rounded-l-sm" /> : null}
            <span aria-hidden="true" className={cn('book-bind-journal-strap pointer-events-none absolute inset-y-0 z-10', small && 'right-1.5 w-1')} />
            {small ? (
              <div className="book-bind-journal-patch mt-auto mb-auto flex h-8 w-full items-center justify-center overflow-hidden rounded-xs p-0.5">
                {customArt ?? <span aria-hidden="true" className="block h-0.75 w-4 rounded-full bg-current/55" />}
              </div>
            ) : (
              <>
                {showChip ? (
                  <span data-chip="" className="book-bind-journal-pill relative inline-flex min-h-5 w-fit max-w-full shrink-0 items-center truncate rounded-full px-1.5 py-0.5 type-book-meta md:min-h-6 md:px-2">
                    {level}
                  </span>
                ) : null}
                <div className="book-bind-journal-patch relative mt-2 min-w-0 rounded-md p-2 md:p-3">
                  <p lang={lang} className={cn('min-w-0 break-words break-keep', showChip ? 'line-clamp-2 md:line-clamp-3' : 'line-clamp-3', TITLE[size])}>
                    {title}
                  </p>
                </div>
                <div className="book-bind-journal-stamp relative mt-auto h-1/4 w-3/4 shrink-0 overflow-hidden rounded-xs p-1">
                  {customArt ?? <div data-slot="story-book-photo" aria-hidden="true" className="book-bind-journal-photo size-full rounded-xs" />}
                </div>
              </>
            )}
          </div>
        </div>
      </>
    )
  }

  if (binding === 'stab') {
    return (
      <div className="relative size-full overflow-hidden rounded-inherit">
        <div className={cn('relative flex size-full flex-col', small ? 'p-1.5 pl-3' : 'book-bind-stab-pad')}>
          <span aria-hidden="true" className={cn('book-bind-stab-rail absolute left-0 flex flex-col justify-between', small ? 'top-2 bottom-2 w-2.25' : 'top-5 bottom-5')}>
            {[0, 1, 2, 3].map((index) => (
              <i key={index} className={cn('book-bind-stab-cord block rounded-r-xs', small ? 'h-0.5' : 'h-0.75')} />
            ))}
          </span>
          {small ? (
            <div className="book-bind-stab-slip mt-auto mb-auto flex h-8 w-full items-center justify-center overflow-hidden rounded-xs p-0.5">
              {customArt ?? <span aria-hidden="true" className="block h-0.75 w-4 rounded-full bg-current/55" />}
            </div>
          ) : (
            <>
              {showChip ? (
                <span data-chip="" className="book-bind-stab-pill relative inline-flex min-h-5 w-fit max-w-full shrink-0 items-center truncate rounded-full px-1.5 py-0.5 type-book-meta md:min-h-6 md:px-2">
                  {level}
                </span>
              ) : null}
              <div className="book-bind-stab-slip relative mt-2 min-w-0 rounded-sm p-2 md:p-3">
                <p lang={lang} className={cn('min-w-0 break-words break-keep', showChip ? 'line-clamp-2 md:line-clamp-3' : 'line-clamp-3', TITLE[size])}>
                  {title}
                </p>
              </div>
              <div className="mt-auto flex h-1/4 w-full shrink-0 items-center justify-center overflow-hidden rounded-sm">
                {customArt ?? <div aria-hidden="true" className="book-bind-stab-waves size-full opacity-35" />}
              </div>
            </>
          )}
        </div>
      </div>
    )
  }

  if (binding === 'obi') {
    return (
      <>
        <div className="relative size-full overflow-hidden rounded-inherit">
          <div className="relative flex size-full flex-col">
            {!small ? (
              <div className="relative flex shrink-0 items-center pt-3 pr-6 pb-2 pl-3 md:pt-3 md:pr-8 md:pl-5">
                {showChip ? (
                  <span data-chip="" className="book-bind-obi-pill inline-flex min-h-5 max-w-full items-center truncate rounded-full px-1.5 py-0.5 type-book-meta md:min-h-6 md:px-2">
                    {level}
                  </span>
                ) : (
                  <i aria-hidden="true" className="block h-6" />
                )}
                <i aria-hidden="true" className="book-bind-obi-moon pointer-events-none absolute top-2 right-2 block size-3.5 rounded-full md:top-3 md:right-3" />
              </div>
            ) : null}
            <div className={cn('book-bind-obi-band relative min-w-0 shrink-0', small ? 'my-auto flex h-6 w-full items-center justify-center px-1' : 'mt-1 px-3 py-2 pl-4 md:px-4 md:py-3 md:pl-5')}>
              {small ? (
                customArt ?? <span aria-hidden="true" className="block h-0.75 w-5 rounded-full bg-current/60" />
              ) : (
                <p lang={lang} className={cn('min-w-0 break-words break-keep', showChip ? 'line-clamp-2 md:line-clamp-3' : 'line-clamp-3', TITLE[size])}>
                  {title}
                </p>
              )}
            </div>
            {!small && customArt !== null ? (
              <div className="mt-auto flex min-h-0 flex-1 items-center justify-center p-2 pl-4 md:p-3 md:pl-5">{customArt}</div>
            ) : null}
          </div>
        </div>
        {!small ? <span aria-hidden="true" className="book-bind-obi-tail pointer-events-none absolute -bottom-1.75 left-4.5 h-3 w-2.5" /> : null}
      </>
    )
  }

  if (binding === 'slipcase') {
    return (
      <div className="book-bind-slipcase-wrap relative flex size-full">
        <div aria-hidden="true" className="book-bind-slipcase-inner absolute inset-y-1 right-0 rounded-r-xl" />
        <div className={cn('book-bind-slipcase-box relative flex h-full flex-col rounded-l-sm rounded-r-md', small ? 'p-1.5 pr-2' : 'p-2 pr-4 md:p-3 md:pr-5')}>
          {showChip ? (
            <span data-chip="" className="book-bind-slipcase-pill inline-flex min-h-5 w-fit max-w-full shrink-0 items-center truncate rounded-full px-1.5 py-0.5 type-book-meta md:min-h-6 md:px-2">
              {level}
            </span>
          ) : null}
          {!small ? (
            <p lang={lang} className={cn('mt-2 min-w-0 break-words break-keep', showChip ? 'line-clamp-2 md:line-clamp-3' : 'line-clamp-3', TITLE[size])}>
              {title}
            </p>
          ) : null}
          <div className={cn('mt-auto flex w-full shrink-0 flex-col justify-end gap-1', small ? 'h-full items-center justify-center' : 'h-1/4 border-t border-current/25 pt-2')}>
            {customArt ?? (
              small ? (
                <span aria-hidden="true" className="book-bind-slipcase-rule block h-0.75 w-4 rounded-full" />
              ) : (
                <>
                  <i className="book-bind-slipcase-rule block h-0.75 w-3/4 rounded-full" />
                  <i className="book-bind-slipcase-rule block h-0.75 w-1/2 rounded-full" />
                </>
              )
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="relative size-full overflow-hidden rounded-inherit">
      <div className={cn('relative flex size-full flex-col', small ? 'pl-2' : 'book-bind-paperback-pad')}>
        {!small ? <span aria-hidden="true" className="book-bind-paperback-ribbon pointer-events-none absolute top-0 right-2.5" /> : null}
        {small ? (
          <div className="flex size-full flex-col justify-between p-1.5">
            <span aria-hidden="true" className="block h-0.75 w-5 rounded-full bg-current/70" />
            <div className="h-6 w-full overflow-hidden rounded-xs">{customArt ?? <PaperbackScene />}</div>
          </div>
        ) : (
          <>
            <div className="flex min-w-0 shrink-0 flex-col px-2 pt-3 pr-5 pb-2 md:px-3 md:pt-3 md:pr-8">
              {showChip ? (
                <span data-chip="" className="book-bind-paperback-pill relative inline-flex min-h-5 w-fit max-w-full shrink-0 items-center truncate rounded-full px-1.5 py-0.5 type-book-meta md:min-h-6 md:px-2">
                  {level}
                </span>
              ) : null}
              <p lang={lang} className={cn('relative mt-2 min-w-0 break-words break-keep', showChip ? 'line-clamp-2 md:line-clamp-3' : 'line-clamp-3', TITLE[size])}>
                {title}
              </p>
            </div>
            <div className="mt-auto h-2/5 w-full shrink-0 overflow-hidden">
              {customArt !== null ? <div className="flex size-full items-center justify-center p-2">{customArt}</div> : <PaperbackScene />}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
