import { renderInlineEmphasis } from '../../primitives/index.ts'
import { translationKey } from '../../schema/index.ts'
import { AudioTrigger } from '../audio-trigger.tsx'
import { bilingualText, explanationAttrs, resolveTranslation, titleTranslation, translationLangOf } from '../translation-text.ts'
import type { ContentView } from './shared.tsx'

export const renderSectionHeading: ContentView<'section-heading'> = (ctx, block) => {
  const { coreKit, host, tr } = ctx
  const headingAudio = block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} /> : undefined
  const badgeParts = block.payload.badge
    ? bilingualText(host, block.payload.badge, translationKey.badge(block.blockId))
    : undefined
  const resolvedBadge = badgeParts
    ? badgeParts.source && badgeParts.translated
      ? `${badgeParts.source} · ${badgeParts.translated}`
      : (badgeParts.source ?? badgeParts.translated)
    : undefined
  const headingLangs = {
    titleLang: host.explanationLanguages?.get(translationKey.block(block.blockId)),
    badgeLang: host.explanationLanguages?.get(translationKey.badge(block.blockId)),
  }
  return block.payload.level === 1 ? (
    <coreKit.ChapterHeader
      title={block.payload.title}
      subtitle={block.payload.subtitle}
      translation={tr(translationKey.block(block.blockId), block.payload.title)}
      badge={resolvedBadge}
      {...headingLangs}
      appearance={block.appearance}
      audioCue={headingAudio}
    />
  ) : (
    <coreKit.SectionHeading
      title={block.payload.title}
      subtitle={block.payload.subtitle}
      translation={tr(translationKey.block(block.blockId), block.payload.title)}
      badge={resolvedBadge}
      {...headingLangs}
      level={block.payload.level ?? 2}
      appearance={block.appearance}
      audioCue={headingAudio}
    />
  )
}

export const renderPageNote: ContentView<'page-note'> = (ctx, block) => {
  const { coreKit, host, aside, studyGuide, tr } = ctx
  const isStudyGuideNote =
    studyGuide.hasStudyGuide &&
    block.payload.tone === 'info' &&
    (studyGuide.mode === 'after-check' || block.region === 'right-col' || aside.inAsideColumn)
  const guideVisible = !isStudyGuideNote || studyGuide.isNoteGuideVisible(block.blockId)
  const noteTitle = block.payload.title ?? tr(translationKey.block(block.blockId))
  const noteTitleLang = host.explanationLanguages?.get(translationKey.block(block.blockId))
  if (!guideVisible) {
    if (!studyGuide.isPrimaryMaskedNote(block.blockId)) {
      return null
    }
    const hint = studyGuide.hiddenHintForNote(block.blockId)
    return (
      <coreKit.NoteCallout
        tone={block.payload.tone}
        title={noteTitle}
        titleLang={noteTitleLang}
        continuation={block.payload.continuation}
        appearance={block.appearance}
        marker={block.payload.marker}
        level={block.payload.level}
      >
        {hint ? (
          <p data-study-guide-masked="true" className="eb-muted-ink text-xs leading-5">
            {hint}
          </p>
        ) : (
          <span data-study-guide-masked="true" className="sr-only" />
        )}
      </coreKit.NoteCallout>
    )
  }
  const translated = block.payload.body
    ? tr(translationKey.note(block.blockId), block.payload.body)
    : resolveTranslation(host, translationKey.note(block.blockId), undefined, { alwaysShow: true })
  return (
    <coreKit.NoteCallout
      tone={block.payload.tone}
      title={noteTitle}
      titleLang={noteTitleLang}
      titleTranslation={block.payload.tone === 'tip' ? undefined : titleTranslation(host, translationKey.block(block.blockId), block.payload.title)}
      translationLang={host.translationLang}
      body={block.payload.body}
      translation={translated}
      continuation={block.payload.continuation}
      appearance={block.appearance}
      marker={block.payload.marker}
      level={block.payload.level}
    >
      {block.payload.body ? (
        <p
          {...explanationAttrs(host, translationKey.note(block.blockId))}
          className={block.payload.body.includes('\n') ? 'max-w-prose whitespace-pre-line text-pretty' : 'max-w-prose text-pretty'}
        >
          {renderInlineEmphasis(block.payload.body)}
        </p>
      ) : null}
      {translated ? (
        <p
          lang={translationLangOf(host, translationKey.note(block.blockId))}
          className={
            block.payload.body
              ? 'mt-1 max-w-prose whitespace-pre-line text-pretty text-sm text-muted-foreground'
              : 'max-w-prose whitespace-pre-line text-pretty text-sm text-foreground'
          }
        >
          {renderInlineEmphasis(translated)}
        </p>
      ) : null}
    </coreKit.NoteCallout>
  )
}

export const renderDivider: ContentView<'divider'> = (_ctx, block) => {
  return <hr data-divider-style={block.payload.style} className="my-2 border-border" />
}
