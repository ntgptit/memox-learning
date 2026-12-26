import type { CSSProperties } from 'react'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../primitives/index.ts'
import { translationKey } from '../../schema/index.ts'
import { AudioTrigger } from '../audio-trigger.tsx'
import { bilingualText, explanationAttrs } from '../translation-text.ts'
import { type ContentView, groupLinesByScene } from './shared.tsx'

/** A picture at least five thirds as tall as it is wide, such as one standing person. */
function mediaShape(meta: { width?: number; height?: number } | undefined): 'tall' | undefined {
  return meta?.width && meta.height && meta.width / meta.height <= 0.6 ? 'tall' : undefined
}

export const renderExampleBox: ContentView<'example-box'> = (ctx, block) => {
  const { coreKit, capabilities, host, tr } = ctx
  const variant = block.payload.variant ?? 'default'
  const renderLine = (
    line: (typeof block.payload.lines)[number],
    prefixIndentByLineId?: ReadonlyMap<string, string>,
  ) => {
    const translated = tr(translationKey.line(line.lineId), line.text)
    const callout = line.role === 'callout'
    const caption = line.role === 'caption'
    const wfIndent = prefixIndentByLineId?.get(line.lineId)
    if (variant === 'ordering' && !callout && !caption) {
      return (
        <div key={line.lineId} className="eb-example-line flex flex-col gap-0.5">
          <div className="eb-example-line-source flex items-start gap-2 text-base text-foreground">
            {line.speaker ? <span className="shrink-0 font-medium">{renderInlineEmphasis(line.speaker)}</span> : null}
            <p {...explanationAttrs(host, translationKey.line(line.lineId))} data-slot="source-text" className="min-w-0 flex-1 whitespace-pre-line text-pretty">{renderInlineEmphasis(line.text)}</p>
            {line.audioCue ? <AudioTrigger cue={line.audioCue} /> : null}
          </div>
          {translated ? (
            <span lang={host.translationLang} className="eb-example-line-translation pl-7 text-pretty text-sm text-muted-foreground">
              {renderInlineEmphasis(translated)}
            </span>
          ) : null}
        </div>
      )
    }
    if (variant === 'spiral-outline' && !callout && !caption) {
      return (
        <div key={line.lineId} className="eb-example-line flex flex-col gap-0.5">
          {line.speaker ? <p className="font-semibold text-foreground">{renderInlineEmphasis(line.speaker)}</p> : null}
          <div className="eb-example-line-source flex flex-wrap items-start justify-between gap-2 pl-3 text-sm text-foreground sm:pl-4">
            <p {...explanationAttrs(host, translationKey.line(line.lineId))} data-slot="source-text" className="whitespace-pre-line text-pretty">{renderInlineEmphasis(line.text)}</p>
            {line.audioCue ? <AudioTrigger cue={line.audioCue} /> : null}
          </div>
          {translated ? (
            <span lang={host.translationLang} className="eb-example-line-translation pl-3 text-pretty text-sm text-muted-foreground sm:pl-4">
              {renderInlineEmphasis(translated)}
            </span>
          ) : null}
        </div>
      )
    }
    return (
      <div
        key={line.lineId}
        data-line-role={line.role}
        data-line-speaker={line.speaker ? 'true' : undefined}
        data-line-prefix={/^\s*[→=]/.test(line.text) ? 'arrow' : undefined}
        data-line-bullet={line.bullet === false ? 'none' : undefined}
        className={callout || caption ? 'eb-example-line flex flex-col items-center gap-0.5 text-center' : 'eb-example-line flex flex-col gap-0.5'}
      >
        <div
          className={
            callout
              ? 'eb-example-line-source eb-callout-ink flex flex-wrap items-center justify-center gap-2 text-xl font-bold'
              : caption
                ? 'eb-example-line-source flex flex-wrap items-center justify-center gap-2 text-base text-foreground'
                : 'eb-example-line-source flex flex-wrap items-center justify-between gap-2 text-sm text-foreground'
          }
        >
          <p {...explanationAttrs(host, translationKey.line(line.lineId))} data-slot="source-text" className="whitespace-pre-line text-pretty">
            {wfIndent ? (
              <span aria-hidden="true" data-wf-indent="" className="invisible select-none">
                {renderInlineEmphasis(wfIndent)}
              </span>
            ) : null}
            {line.speaker ? (
              <strong data-example-speaker="" className="mr-2 font-semibold">
                {renderInlineEmphasis(line.speaker)}
                <span data-speaker-colon="">:</span>
              </strong>
            ) : null}
            {line.speaker ? <span data-line-text="">{renderInlineEmphasis(line.text)}</span> : renderInlineEmphasis(line.text)}
          </p>
          {line.audioCue ? <AudioTrigger cue={line.audioCue} /> : null}
        </div>
        {translated ? (
          <span lang={host.translationLang} className="eb-example-line-translation text-pretty text-sm text-muted-foreground">
            {renderInlineEmphasis(translated)}
          </span>
        ) : null}
      </div>
    )
  }
  const framed = block.payload.lines.filter((line) => line.role !== 'caption')
  const captions = block.payload.lines.filter((line) => line.role === 'caption')
  const labelParts = block.payload.label
    ? bilingualText(host, block.payload.label, translationKey.label(block.blockId))
    : undefined
  const explicitLabel =
    labelParts !== undefined
      ? labelParts.source && labelParts.translated
        ? `${labelParts.source} · ${labelParts.translated}`
        : (labelParts.source ?? labelParts.translated)
      : undefined
  const defaultLabel = variant === 'ordering' ? undefined : host.t('ebook.example.defaultLabel')
  const hasFramedScenes = framed.some((line) => line.assetId !== undefined)
  const renderFramedBody = (opts?: {
    readonly prefixIndentByLineId?: ReadonlyMap<string, string>
    readonly splitClusters?: boolean
  }) => {
    if (hasFramedScenes) {
      return (
        <div className="flex flex-col gap-3">
          {groupLinesByScene(framed).map((scene, sceneIdx) => {
            const imgSrc = scene.assetId ? host.resolveMediaUrl(scene.assetId) : null
            const meta = scene.assetId ? host.resolveMediaMeta?.(scene.assetId) : undefined
            const useMetaAlt = host.showTranslation && Boolean(meta?.alt)
            const rawAlt = useMetaAlt ? meta!.alt! : (scene.alt ?? meta?.alt ?? '')
            const alt = stripInlineEmphasis(rawAlt)
            const aspectStyle =
              meta?.width && meta?.height
                ? { aspectRatio: `${String(meta.width)} / ${String(meta.height)}` }
                : undefined
            return (
              <div key={scene.key} data-line-scene={scene.assetId ? '' : undefined} data-group-start={scene.groupStart ? 'true' : undefined} className={`eb-line-scene flex flex-col gap-2.5 sm:flex-row sm:items-start sm:gap-4 ${scene.groupStart && sceneIdx > 0 ? 'border-t border-[var(--eb-paper-edge)]/60 pt-3' : ''}`}>
                {scene.assetId ? (
                  imgSrc ? (
                    <img src={imgSrc} alt={alt} data-media-slot={scene.assetId} data-media-shape={mediaShape(meta)} className="max-h-48 w-auto shrink-0 rounded-xl object-contain sm:w-44" />
                  ) : (
                    <div role="img" aria-label={alt} lang={useMetaAlt ? host.translationLang : undefined} data-media-slot={scene.assetId} data-media-shape={mediaShape(meta)} style={aspectStyle} className="eb-image-placeholder flex min-h-24 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-border p-3 text-center text-xs sm:w-44">
                      <span data-slot="placeholder-label" className="line-clamp-4">{renderInlineEmphasis(rawAlt)}</span>
                    </div>
                  )
                ) : null}
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  {scene.lines.map((line) => renderLine(line, opts?.prefixIndentByLineId))}
                </div>
              </div>
            )
          })}
        </div>
      )
    }
    const lineColumns = [...new Set(framed.flatMap((line) => line.column ?? []))].sort((a, b) => a - b)
    if (lineColumns.length > 0) {
      const perColumn = lineColumns.map((column) => framed.filter((line) => line.column === column))
      const gridVars = { '--eb-example-cols': block.payload.columns, '--eb-example-rows': Math.max(...perColumn.map((lines) => lines.length)) } as CSSProperties
      return (
        <div data-example-columns="" style={gridVars}>
          {perColumn.map((lines, idx) => (
            <div key={lines[0]!.lineId} data-example-column={lineColumns[idx]}>
              {lines.map((line) => renderLine(line, opts?.prefixIndentByLineId))}
            </div>
          ))}
        </div>
      )
    }
    if (opts?.splitClusters === true) {
      const clusters: (typeof framed)[] = []
      for (const line of framed) {
        if (clusters.length === 0 || line.groupStart) clusters.push([line])
        else clusters[clusters.length - 1]!.push(line)
      }
      const groupDialogueUnits = (lines: typeof framed): Array<typeof framed> | null => {
        if (!lines.some((l) => l.speaker !== undefined)) return null
        const firstSpeaker = lines[0]?.speaker?.trim()
        if (firstSpeaker !== '가') return null
        // Detect row-major interleaved [가1, 가2, ..., 나1, 나2, ...] and de-interleave into [[가1, 나1], [가2, 나2]]
        let leadingGa = 0
        while (leadingGa < lines.length && lines[leadingGa]!.speaker?.trim() === '가') leadingGa += 1
        if (leadingGa >= 2 && lines.length === leadingGa * 2 && lines.slice(leadingGa).every((l) => l.speaker?.trim() !== '가')) {
          return Array.from({ length: leadingGa }, (_, i) => [lines[i]!, lines[leadingGa + i]!])
        }
        const units: Array<typeof framed> = []
        for (const line of lines) {
          if (units.length === 0 || line.speaker?.trim() === '가') units.push([line])
          else units[units.length - 1]!.push(line)
        }
        return units.length >= 2 ? units : null
      }
      return clusters.map((cluster, clusterIdx) => {
        const dialogueUnits = groupDialogueUnits(cluster)
        return (
          <div
            key={cluster[0]!.lineId}
            data-example-cluster="true"
            className={clusterIdx > 0 ? 'mt-2 border-t border-[var(--eb-paper-edge)]/60 pt-3' : undefined}
          >
            {dialogueUnits
              ? dialogueUnits.map((unit) => (
                  <div key={unit[0]!.lineId} data-example-dialogue="true" className="flex min-w-0 flex-col gap-1">
                    {unit.map((line) => renderLine(line, opts.prefixIndentByLineId))}
                  </div>
                ))
              : cluster.map((line) => renderLine(line, opts.prefixIndentByLineId))}
          </div>
        )
      })
    }
    return framed.map((line, idx) =>
      line.groupStart ? (
        <div
          key={line.lineId}
          data-group-start="true"
          className={idx > 0 ? 'mt-2 border-t border-[var(--eb-paper-edge)]/60 pt-3' : undefined}
        >
          {renderLine(line, opts?.prefixIndentByLineId)}
        </div>
      ) : (
        renderLine(line, opts?.prefixIndentByLineId)
      ),
    )
  }
  if (capabilities.ExampleBox !== undefined) {
    return (
      <capabilities.ExampleBox
        appearance={block.appearance}
        variant={variant}
        columns={block.payload.columns}
        frameStyle={block.payload.frameStyle}
        mediaWidthPercent={block.payload.mediaWidthPercent}
        explicitLabel={explicitLabel}
        defaultLabel={defaultLabel}
        framedLines={framed.map((line) => ({
          lineId: line.lineId,
          text: line.text,
          speaker: line.speaker,
          role: line.role,
        }))}
        hasCaptions={captions.length > 0}
        renderFramedBody={renderFramedBody}
        renderCaptions={() => captions.map((line) => renderLine(line))}
      />
    )
  }
  const fallbackFrameLabel = explicitLabel ?? (block.appearance !== undefined ? undefined : defaultLabel)
  const frame = (
    <coreKit.ExampleFrame label={fallbackFrameLabel} variant={variant} appearance={block.appearance}>
      {renderFramedBody()}
    </coreKit.ExampleFrame>
  )
  if (captions.length === 0) return frame
  return (
    <div data-example-captioned="" className="flex flex-col gap-3">
      {frame}
      {captions.map((line) => renderLine(line))}
    </div>
  )
}
