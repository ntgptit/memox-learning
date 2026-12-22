import type { ReactNode } from 'react'

import {
  BookChoiceButton,
  BookGradeBadge,
  BookItemHint,
  renderInlineEmphasis,
  splitOptionBadge,
  stripInlineEmphasis,
} from '../primitives/index.ts'
import { exerciseBlockGroups, exerciseBlockItems, translationKey, type EbookExerciseBlock } from '../schema/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { ChartBlockView } from './chart-block.tsx'
import { computeItemLabels, computeItemNumbers, ExerciseItemGroups } from './exercise-groups.tsx'
import { BilingualPrompt, classifyExamStem, NumberedRow, renderItemMedia, type ExerciseSession } from './exercise-session.tsx'
import { EbookFlagSvg } from './flags.tsx'
import { ItemMaterials, sourceItemNumber, useImplicitExerciseMaterials } from './page-materials.tsx'
import { resolveTranslation } from './translation-text.ts'

type ChoiceBlock = Extract<EbookExerciseBlock, { kind: 'exercise-choice' }>

function ImagePlaceholder(): ReactNode {
  return (
    <div className="eb-image-placeholder flex size-full items-center justify-center rounded-lg">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-8 opacity-60" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="8.5" cy="9.5" r="1.5" />
        <path d="m21 15-4.5-4.5a2 2 0 0 0-2.8 0L7 17" />
      </svg>
    </div>
  )
}

export function ExerciseChoiceView({ block, session }: { block: ChoiceBlock; session: ExerciseSession }): ReactNode {
  const {
    host,
    coreKit,
    strategies,
    answersByItem,
    statusOf,
    lockedOf,
    isRevealed,
    isAnswerRevealed,
    refOf,
    hintIdOf,
    itemPromptPartsOf,
    changeAnswer,
  } = session
  const items = exerciseBlockItems(block.payload)
  const groups = exerciseBlockGroups(block.payload)
  const choiceItemNumbers = computeItemNumbers(items, groups)
  const choiceItemLabels = computeItemLabels(items, groups)
  const { question } = strategies
  const implicitMaterialIds = useImplicitExerciseMaterials(block.blockId)

  const rows = items.map((item, idx) => {
    const itemMaterialIds =
      item.materialBlockIds !== undefined && item.materialBlockIds.length > 0
        ? item.materialBlockIds
        : items.length === 1
          ? implicitMaterialIds
          : undefined
    const isGiven = item.given === true
    const rawNumber = choiceItemNumbers[idx]
    const itemNumber = rawNumber !== null && rawNumber !== undefined ? sourceItemNumber(item, rawNumber) : item.sourceLabel
    const itemLabel = item.sourceLabel ?? choiceItemLabels[idx] ?? String(itemNumber ?? idx + 1)
    const numberNode =
      item.continuedFrom !== undefined || itemNumber === undefined ? null : (
        <coreKit.ItemNumber value={itemNumber} sourceLabel={item.sourceLabel} />
      )
    const answer = answersByItem[item.itemId]
    const picked = new Set(answer?.kind === 'choice' ? answer.optionIds : [])
    const givenCorrectSet = isGiven ? new Set(item.correctOptionIds) : null
    const st = isGiven ? undefined : statusOf(item.itemId)
    const isLocked = isGiven || lockedOf(item.itemId)
    const givenBadge = isGiven ? (
      <span data-given-badge="" className="eb-given-badge inline-flex items-center rounded px-1.5 py-0.5 text-xs font-semibold">
        {host.t('ebook.exercise.givenLabel')}
      </span>
    ) : null
    const promptParts = itemPromptPartsOf(item.itemId, item.prompt)
    const promptText = promptParts.source ?? promptParts.translated
    const itemMedia = renderItemMedia(host, item, promptText ?? `#${itemLabel}`, block.payload.mediaSize)
    const linesNode =
      item.lines && item.lines.length > 0 ? (
        <div data-choice-lines={item.itemId} data-choice-dialogue-stem="" className="flex min-w-0 flex-col gap-1 text-base leading-relaxed">
          {item.lines.map((line) => {
            const tr = resolveTranslation(host, translationKey.line(line.lineId), line.text)
            return (
              <div key={line.lineId} className="flex flex-col gap-0.5">
                <p className="text-pretty">
                  {line.speaker ? (
                    <strong className="eb-accent-ink mr-2 font-bold">
                      {renderInlineEmphasis(line.speaker)}
                      <span data-speaker-colon="">:</span>
                    </strong>
                  ) : null}
                  {renderInlineEmphasis(line.text)}
                </p>
                {tr ? (
                  <p lang={host.translationLang} className="eb-muted-ink text-pretty text-sm">
                    {renderInlineEmphasis(tr)}
                  </p>
                ) : null}
              </div>
            )
          })}
        </div>
      ) : null
    const correctionNode =
      item.correction !== undefined && isRevealed(item.itemId) ? (
        <p data-choice-correction={item.itemId} className="eb-muted-ink whitespace-pre-line text-pretty text-sm font-medium">
          {renderInlineEmphasis(item.correction)}
        </p>
      ) : null
    const hasVisualOptions = item.options.some((opt) => Boolean(opt.assetId || opt.assetIds || opt.flagCode || opt.chart))
    const hintId = hintIdOf(item)
    const optionGroup: Record<string, unknown> =
      hintId === undefined && item.continuedFrom === undefined
        ? {}
        : {
            role: 'group',
            'aria-label': stripInlineEmphasis(promptText ?? `#${itemLabel}`),
            'aria-describedby': hintId,
          }
    const isBinaryCompact =
      !hasVisualOptions && item.options.length === 2 && item.options.every((opt) => opt.label.trim().length <= 3)

    const toggle = (optionId: string) => {
      if (isLocked) return
      const next = item.multiple ? new Set(picked) : new Set<string>()
      if (picked.has(optionId) && item.multiple) next.delete(optionId)
      else next.add(optionId)
      changeAnswer(refOf(item.itemId), { kind: 'choice', optionIds: [...next] })
    }

    if (isGiven) {
      return (
        <div
          key={item.itemId}
          data-given="true"
          className="flex flex-col gap-2 rounded-lg border border-[var(--eb-paper-edge)]/80 bg-[var(--eb-surface-soft)]/50 p-3"
        >
          {itemMaterialIds !== undefined && itemMaterialIds.length > 0 ? <ItemMaterials ids={itemMaterialIds} /> : null}
          <div className="flex flex-wrap items-center gap-2">
            {numberNode}
            {givenBadge}
            {itemMedia}
            {promptText !== undefined ? <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" /> : null}
            {item.audioCue ? <AudioTrigger cue={item.audioCue} ownerBlockId={block.blockId} /> : null}
          </div>
          {linesNode}
          <div className="flex flex-wrap items-center gap-2">
            {item.options.map((opt) => {
              const isSelected = givenCorrectSet?.has(opt.optionId) ?? false
              return (
                <span
                  key={opt.optionId}
                  data-given-option={opt.optionId}
                  data-given-selected={isSelected ? 'true' : undefined}
                  className={
                    isSelected
                      ? 'eb-given-choice-selected inline-flex items-center rounded-md border px-2.5 py-1 text-sm font-semibold'
                      : 'inline-flex items-center rounded-md border border-[var(--eb-paper-edge)] px-2.5 py-1 text-sm opacity-75'
                  }
                >
                  {renderInlineEmphasis(opt.label)}
                </span>
              )
            })}
          </div>
          {item.correction !== undefined ? (
            <p data-choice-correction={item.itemId} className="eb-muted-ink text-pretty text-sm font-medium">
              {renderInlineEmphasis(item.correction)}
            </p>
          ) : null}
        </div>
      )
    }

    if (isBinaryCompact) {
      return (
        <div
          key={item.itemId}
          data-choice-layout="binary-compact"
          className="flex flex-col gap-2 border-b border-[var(--eb-paper-edge)]/60 pb-3 last:border-b-0"
        >
          {itemMaterialIds !== undefined && itemMaterialIds.length > 0 ? <ItemMaterials ids={itemMaterialIds} /> : null}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-col gap-1">
              <NumberedRow number={numberNode} className="min-w-0">
                {itemMedia}
                <BilingualPrompt {...promptParts} className="text-pretty text-sm font-medium" />
                {item.audioCue ? <AudioTrigger cue={item.audioCue} ownerBlockId={block.blockId} /> : null}
                <BookGradeBadge status={st} label={st ? host.t(`ebook.grade.${st}`) : undefined} />
              </NumberedRow>
              {linesNode}
              <BookItemHint id={hintId} text={item.hint} />
              {correctionNode}
            </div>
            <div {...optionGroup} className="flex shrink-0 items-center gap-2">
              {item.options.map((opt) => (
                <BookChoiceButton key={opt.optionId} compact disabled={isLocked} selected={picked.has(opt.optionId)} onClick={() => toggle(opt.optionId)}>
                  {renderInlineEmphasis(opt.label)}
                </BookChoiceButton>
              ))}
            </div>
          </div>
        </div>
      )
    }

    const answerRevealed = isAnswerRevealed(item.itemId)
    const correctSet = new Set(item.correctOptionIds)
    const answerArea = hasVisualOptions ? (
      <question.VisualOptionGrid groupProps={optionGroup} optionCount={item.options.length}>
        {item.options.map((opt, optIdx) => {
          const { badge, caption } = splitOptionBadge(opt.label, optIdx)
          const isCorrectRevealed = answerRevealed && correctSet.has(opt.optionId)
          const isWrongSelected = st === 'incorrect' && picked.has(opt.optionId) && !correctSet.has(opt.optionId)
          if (opt.chart !== undefined) {
            const chartBlockId = `${block.blockId}-${item.itemId}-${opt.optionId}`
            return (
              <question.VisualOptionCard
                key={opt.optionId}
                itemId={item.itemId}
                optionId={opt.optionId}
                badge={badge}
                caption={caption}
                kind="chart"
                chartId={`${chartBlockId}-option`}
                media={<ChartBlockView compact block={{ blockId: chartBlockId, kind: 'chart', fallbackText: opt.chart.title ?? opt.label, payload: opt.chart }} />}
                selected={picked.has(opt.optionId)}
                disabled={isLocked}
                isCorrectRevealed={isCorrectRevealed}
                isWrongSelected={isWrongSelected}
                ariaLabel={caption ? `${badge} ${caption}` : badge}
                onSelect={() => toggle(opt.optionId)}
              />
            )
          }
          const src = opt.assetId ? host.resolveMediaUrl(opt.assetId) : null
          const srcs = opt.assetIds?.map((id) => host.resolveMediaUrl(id))
          const alt = stripInlineEmphasis(caption ?? opt.label) ?? ''
          const bundle = srcs !== undefined && srcs.length > 1 ? srcs : null
          const mediaNode = bundle ? (
            <div data-option-bundle={bundle.length} className={`grid size-full gap-1 p-1 ${bundle.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {bundle.map((bundleSrc, bundleIdx) =>
                bundleSrc ? (
                  <img key={bundleIdx} src={bundleSrc} alt={`${alt} ${String(bundleIdx + 1)}`} className="size-full object-contain" />
                ) : (
                  <ImagePlaceholder key={bundleIdx} />
                ),
              )}
            </div>
          ) : opt.flagCode ? (
            <EbookFlagSvg code={opt.flagCode} className="h-auto w-2/3 max-w-28 rounded border border-border/60 shadow-2xs" />
          ) : src ? (
            <img src={src} alt={alt} className="size-full object-contain" />
          ) : (
            <ImagePlaceholder />
          )
          return (
            <question.VisualOptionCard
              key={opt.optionId}
              itemId={item.itemId}
              optionId={opt.optionId}
              badge={badge}
              caption={caption}
              kind="image"
              media={mediaNode}
              selected={picked.has(opt.optionId)}
              disabled={isLocked}
              isCorrectRevealed={isCorrectRevealed}
              isWrongSelected={isWrongSelected}
              ariaLabel={caption ? `${badge} ${caption}` : `${badge} ${alt}`.trim()}
              onSelect={() => toggle(opt.optionId)}
            />
          )
        })}
      </question.VisualOptionGrid>
    ) : (
      <question.ChoiceList
        groupProps={optionGroup}
        choiceLayout={item.choiceLayout}
        optionCount={item.options.length}
        allShort={item.options.every((opt) => stripInlineEmphasis(opt.label).trim().length <= 18)}
      >
        {item.options.map((opt, optIdx) => (
          <question.ChoiceOption
            key={opt.optionId}
            itemId={item.itemId}
            optionId={opt.optionId}
            optionIndex={optIdx}
            rawLabel={opt.label}
            choiceLayout={item.choiceLayout}
            label={renderInlineEmphasis(opt.label)}
            selected={picked.has(opt.optionId)}
            disabled={isLocked}
            isCorrectRevealed={answerRevealed && correctSet.has(opt.optionId)}
            isWrongSelected={st === 'incorrect' && picked.has(opt.optionId) && !correctSet.has(opt.optionId)}
            onSelect={() => toggle(opt.optionId)}
          />
        ))}
      </question.ChoiceList>
    )

    return (
      <question.ItemFrame
        key={item.itemId}
        itemId={item.itemId}
        sourceLabel={item.sourceLabel}
        continuedFrom={item.continuedFrom}
        number={numberNode}
        prompt={
          promptText !== undefined ? (
            <BilingualPrompt
              {...promptParts}
              stemKind={classifyExamStem(promptParts.source)}
              className="text-pretty text-base font-semibold leading-snug"
            />
          ) : undefined
        }
        media={itemMedia}
        audioCue={item.audioCue ? <AudioTrigger cue={item.audioCue} ownerBlockId={block.blockId} /> : undefined}
        gradeBadge={st !== undefined ? <BookGradeBadge status={st} label={host.t(`ebook.grade.${st}`)} /> : undefined}
        hint={hintId !== undefined ? <BookItemHint id={hintId} text={item.hint} /> : undefined}
        materials={itemMaterialIds !== undefined && itemMaterialIds.length > 0 ? <ItemMaterials ids={itemMaterialIds} /> : undefined}
        sourceCitation={item.sourceCitation}
      >
        {linesNode}
        {answerArea}
        {correctionNode}
      </question.ItemFrame>
    )
  })

  return (
    <div data-media-size={block.payload.mediaSize} className="flex flex-col gap-5">
      {groups === undefined ? rows : <ExerciseItemGroups blockId={block.blockId} groups={groups} itemIds={items.map((item) => item.itemId)} rows={rows} />}
    </div>
  )
}
