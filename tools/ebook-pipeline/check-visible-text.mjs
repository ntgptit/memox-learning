// check-visible-text.mjs — Automated guard verifying every printed string in document.json (and printed EN layer)
// renders visibly on the built app (excluding .sr-only, display:none, visibility:hidden, opacity:0, font-size:0, 0px rects).
// Usage:
//   EBOOK_WORKSPACE=<dir> node tools/ebook-pipeline/check-visible-text.mjs
//     --targets 1:unit-02,1:unit-05,1:unit-21,1:unit-26,2:unit-10,2:unit-11,3:unit-02,3:unit-15
//     --base-url http://127.0.0.1:4186
//     [--art-root <dir-outside-repo>]
//     [--widths 1440,360] [--langs en,vi] [--mode reading]
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { localizeExplanation } from '../../packages/ebook-templates/src/core/explanation/localize-explanation.ts'
import { WORKSPACE, bookFromArgs, parseArgs, runMain } from './books.mjs'
import { readUnitExplanationInputs } from './explanation-marks.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '..', '..')
const ART_EXT_RE = /\.(?:webp|png|jpe?g|avif)$/i

// Short, documented allowlist of fields intentionally NOT visible by default:
// 1. fallbackText: non-rendered machine fallback string for unsupported renderers.
// 2. audioCue.transcriptFallback: audio fallback transcript (not printed on page).
// 3. acceptedAnswers (when given !== true), sampleAnswer, sampleLines: answer keys hidden until Check/Reveal.
// 4. headers / headerCells when headerHidden === true: continued table header intentionally suppressed (columnGroups still checked).
// 5. example-box.label when labelHidden === true: example label intentionally suppressed.
// 6. exercise prompt when continuedPrompt === true: repeated cross-page prompt intentionally sr-only (K41 / UO2-1).
// 7. alt on images/options/cells when image asset is present (or non-caption accessibility text).
// 8. labeled-diagram hotspots[].label when appearance === 'numbers': only marker/number is printed on the figure (C14).
// 9. exercise/lead block translations: hidden behind per-exercise translation toggle by default (US-16 / N-4).
// 10. K1 self-translations (translation text identical to Korean source text) & non-empty-source contents/contents-2 EN keys.
// 11. exercise-match leftItems[].label & rightOptions[].label when labelHidden === true: picture-only match node label is sr-only (SC 254).
// 12. speaker of a line with `bubble` (fill / choice items, dialogue): the picture shows who talks, the name is sr-only (K58).
// 13. the printed wording of a text listed in `explanation.keys` when another language is picked: that language is shown in its place.
export const INTENTIONALLY_HIDDEN_REASONS = Object.freeze([
  'fallbackText',
  'audioCue.transcriptFallback',
  'non-given acceptedAnswers / sampleAnswer / sampleLines',
  'headers & headerCells when headerHidden=true',
  'example-box.label when labelHidden=true',
  'exercise prompt when continuedPrompt=true',
  'image alt attribute',
  'labeled-diagram hotspots[].label when appearance=numbers',
  'exercise & exercise-lead translations behind toggle',
  'K1 self-translations & non-empty-source contents EN layer',
  'exercise-match label when labelHidden=true',
  'speaker of a picture bubble line',
  'printed wording of an explanation in another language',
])

export function stripInlineMarkup(raw) {
  if (typeof raw !== 'string') return ''
  return raw
    .replace(/\u2060/g, '')
    .replace(/\*\*([\s\S]*?)\*\*/g, '$1')
    .replace(/__([\s\S]*?)__/g, '$1')
    .replace(/==(\[?)(?:[a-z]:)?([\s\S]*?)==/g, '$1$2')
    .replace(/\[[a-z]:([\s\S]*?)\]/g, '[$1]')
    .replace(/~~([\s\S]*?)~~/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\(\s*\{\{blank(?::[^}]*)?\}\}\s*\)/g, '()')
    .replace(/\{\{blank(?::([^}]*))?\}\}/g, (_, label) => (label ? label : ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

export function normalizeForVisibleMatch(raw) {
  return stripInlineMarkup(raw)
    .replace(/[\u200B-\u200D\uFEFF\u2060]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function splitPromptPrefix(raw) {
  const clean = normalizeForVisibleMatch(raw)
  const m = /^(\d{1,2})\.\s+(.+)$/.exec(clean)
  if (!m) return [clean]
  return [m[1], m[2]]
}

function splitLinesForCheck(raw) {
  if (typeof raw !== 'string') return []
  return raw
    .split(/\r?\n/)
    .map((part) => normalizeForVisibleMatch(part))
    .filter((part) => part.length > 0)
}

function isKoreanEmpty(raw) {
  return normalizeForVisibleMatch(raw).length === 0
}

function pushExpected(list, pageId, blockId, fieldPath, rawText, opts = {}) {
  if (typeof rawText !== 'string') return
  const blankSplitRe = /\{\{blank(?::[^}]*)?\}\}/g
  if (blankSplitRe.test(rawText)) {
    for (const chunk of rawText.split(/\{\{blank(?::[^}]*)?\}\}/g)) {
      const trimmed = chunk.replace(/^[\s()]+|[\s()]+$/g, '')
      if (!trimmed) continue
      pushExpected(list, pageId, blockId, fieldPath, trimmed, opts)
    }
    return
  }
  const clean = normalizeForVisibleMatch(rawText)
  if (!clean) return
  if (opts.splitLines && String(rawText).includes('\n')) {
    for (const part of splitLinesForCheck(rawText)) {
      list.push({ pageId, blockId, fieldPath, text: part, langScope: opts.langScope ?? 'all' })
    }
    return
  }
  list.push({ pageId, blockId, fieldPath, text: clean, langScope: opts.langScope ?? 'all' })
}

// K56: the kit prints a target label right before the last underlined span of the sentence it follows.
function withTargetLabel(text, next) {
  if (typeof text !== 'string' || next?.labelPlacement !== 'target' || !next.label) return text
  const at = [...text.matchAll(/__[\s\S]*?__/g)].at(-1)?.index
  return at === undefined ? text : `${text.slice(0, at)}${next.label}${text.slice(at)}`
}

function collectFillSegments(list, pageId, blockId, prefix, segments) {
  if (!Array.isArray(segments)) return
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]
    if (!seg || typeof seg !== 'object') continue
    if (seg.kind === 'text') {
      pushExpected(list, pageId, blockId, `${prefix}.segments[${i}].text`, withTargetLabel(seg.text, segments[i + 1]), { splitLines: true })
    } else if (seg.kind === 'blank') {
      if (seg.label) pushExpected(list, pageId, blockId, `${prefix}.segments[${i}].label`, seg.label)
      if (seg.given === true) {
        const firstAns = Array.isArray(seg.acceptedAnswers) ? seg.acceptedAnswers[0] : undefined
        if (firstAns) pushExpected(list, pageId, blockId, `${prefix}.segments[${i}].givenAnswer`, firstAns)
        if (seg.hint) pushExpected(list, pageId, blockId, `${prefix}.segments[${i}].hint`, seg.hint)
      }
    } else if (seg.kind === 'choice') {
      if (seg.label) pushExpected(list, pageId, blockId, `${prefix}.segments[${i}].label`, seg.label)
      if (seg.given === true) {
        const firstOpt = Array.isArray(seg.options) ? seg.options[0] : undefined
        if (firstOpt) pushExpected(list, pageId, blockId, `${prefix}.segments[${i}].givenOption`, firstOpt)
      } else if (Array.isArray(seg.options)) {
        seg.options.forEach((opt, oi) => pushExpected(list, pageId, blockId, `${prefix}.segments[${i}].options[${oi}]`, opt))
      }
    }
  }
}

function collectFillItems(list, pageId, blockId, prefix, items) {
  if (!Array.isArray(items)) return
  items.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return
    const p = `${prefix}[${idx}]`
    if (item.prompt) pushExpected(list, pageId, blockId, `${p}.prompt`, item.prompt, { splitLines: true })
    if (item.sourceLabel) pushExpected(list, pageId, blockId, `${p}.sourceLabel`, item.sourceLabel)
    if (Array.isArray(item.pictureNames)) item.pictureNames.forEach((name, i) => pushExpected(list, pageId, blockId, `${p}.pictureNames[${i}]`, name))
    collectFillSegments(list, pageId, blockId, p, item.segments)
    if (Array.isArray(item.lines)) {
      item.lines.forEach((line, li) => {
        if (line?.speaker && !line.bubble) pushExpected(list, pageId, blockId, `${p}.lines[${li}].speaker`, line.speaker)
        collectFillSegments(list, pageId, blockId, `${p}.lines[${li}]`, line?.segments)
      })
    }
  })
}

function collectBlockStrings(list, pageId, block, enTranslations, isInExerciseFrame, explained) {
  const { blockId, kind, appearance, payload } = block
  if (!payload || typeof payload !== 'object') return

  const checkExercisePrompt = (rawPrompt) => {
    if (!rawPrompt || payload.continuedPrompt === true) return
    for (const part of splitPromptPrefix(rawPrompt)) {
      pushExpected(list, pageId, blockId, 'payload.prompt', part)
    }
  }

  switch (kind) {
    case 'section-heading':
      pushExpected(list, pageId, blockId, 'payload.title', payload.title, { splitLines: true })
      pushExpected(list, pageId, blockId, 'payload.subtitle', payload.subtitle, { splitLines: true })
      pushExpected(list, pageId, blockId, 'payload.badge', payload.badge)
      break

    case 'page-note':
      pushExpected(list, pageId, blockId, 'payload.title', payload.title)
      pushExpected(list, pageId, blockId, 'payload.body', payload.body, { splitLines: true })
      if (!isInExerciseFrame && enTranslations[`note:${blockId}`]) {
        const enNote = enTranslations[`note:${blockId}`]
        if (normalizeForVisibleMatch(enNote) !== normalizeForVisibleMatch(payload.body)) {
          pushExpected(list, pageId, blockId, 'en.note', enNote, { splitLines: true, langScope: explained.has(`note:${blockId}`) ? 'all' : 'en' })
        }
      }
      break

    case 'example-box':
      if (payload.label && payload.labelHidden !== true) {
        pushExpected(list, pageId, blockId, 'payload.label', payload.label)
      }
      for (const [li, line] of (payload.lines ?? []).entries()) {
        pushExpected(list, pageId, blockId, `payload.lines[${li}].speaker`, line.speaker)
        pushExpected(list, pageId, blockId, `payload.lines[${li}].text`, line.text, { splitLines: true })
      }
      break

    case 'dialogue': {
      pushExpected(list, pageId, blockId, 'payload.title', payload.title)
      const speakerById = new Map((payload.speakers ?? []).map((s) => [s.speakerId, s.name]))
      for (const [li, line] of (payload.lines ?? []).entries()) {
        const spName = line.bubble ? undefined : (line.speaker ?? speakerById.get(line.speakerId))
        pushExpected(list, pageId, blockId, `payload.lines[${li}].speaker`, spName)
        pushExpected(list, pageId, blockId, `payload.lines[${li}].text`, line.text, { splitLines: true })
      }
      break
    }

    case 'reading-passage':
      pushExpected(list, pageId, blockId, 'payload.title', payload.title)
      for (const [pi, para] of (payload.paragraphs ?? []).entries()) {
        pushExpected(list, pageId, blockId, `payload.paragraphs[${pi}].speaker`, para.speaker)
        pushExpected(list, pageId, blockId, `payload.paragraphs[${pi}].text`, para.text, { splitLines: true })
      }
      break

    case 'grammar-box':
      pushExpected(list, pageId, blockId, 'payload.title', payload.title)
      pushExpected(list, pageId, blockId, 'payload.pattern', payload.pattern)
      pushExpected(list, pageId, blockId, 'payload.explanation', payload.explanation, { splitLines: true })
      for (const [ei, ex] of (payload.examples ?? []).entries()) {
        pushExpected(list, pageId, blockId, `payload.examples[${ei}].speaker`, ex.speaker)
        pushExpected(list, pageId, blockId, `payload.examples[${ei}].text`, ex.text, { splitLines: true })
      }
      break

    case 'cue-table':
      pushExpected(list, pageId, blockId, 'payload.caption', payload.caption, { splitLines: true })
      pushExpected(list, pageId, blockId, 'payload.badge', payload.badge)
      pushExpected(list, pageId, blockId, 'payload.footnote', payload.footnote, { splitLines: true })
      for (const [gi, grp] of (payload.columnGroups ?? []).entries()) {
        pushExpected(list, pageId, blockId, `payload.columnGroups[${gi}].label`, grp.label)
      }
      if (payload.headerHidden !== true) {
        if (Array.isArray(payload.headerCells)) {
          payload.headerCells.forEach((hc, hi) => {
            if (typeof hc === 'string') pushExpected(list, pageId, blockId, `payload.headerCells[${hi}]`, hc, { splitLines: true })
            else if (hc?.text) pushExpected(list, pageId, blockId, `payload.headerCells[${hi}].text`, hc.text, { splitLines: true })
          })
        } else if (Array.isArray(payload.headers)) {
          payload.headers.forEach((h, hi) => pushExpected(list, pageId, blockId, `payload.headers[${hi}]`, h, { splitLines: true }))
        }
      }
      for (const [ri, row] of (payload.rows ?? []).entries()) {
        for (const [ci, cell] of (row.cells ?? []).entries()) {
          if (typeof cell === 'string') {
            pushExpected(list, pageId, blockId, `payload.rows[${ri}].cells[${ci}]`, cell, { splitLines: true })
            continue
          }
          if (!cell || typeof cell !== 'object') continue
          const hasText = !isKoreanEmpty(cell.text)
          if (hasText) {
            pushExpected(list, pageId, blockId, `payload.rows[${ri}].cells[${ci}].text`, cell.text, { splitLines: true })
          } else if (cell.cellId) {
            const enCell = enTranslations[`cell:${blockId}:${cell.cellId}`]
            if (enCell) {
              // An empty cell shows the picked language only (ADR 0013, which replaces UO2-3).
              pushExpected(list, pageId, blockId, `payload.rows[${ri}].cells[${ci}].emptySourceEn`, enCell, {
                splitLines: true,
                langScope: explained.has(`cell:${blockId}:${cell.cellId}`) ? 'all' : 'en',
              })
            }
          }
          for (const [li, line] of (cell.lines ?? []).entries()) {
            pushExpected(list, pageId, blockId, `payload.rows[${ri}].cells[${ci}].lines[${li}].speaker`, line?.speaker)
            if (line?.text) {
              const strippedLead = String(line.text).replace(/^\s*(?:•|\(\d+\))\s+/, '')
              pushExpected(list, pageId, blockId, `payload.rows[${ri}].cells[${ci}].lines[${li}].text`, strippedLead, {
                splitLines: true,
              })
            }
          }
        }
      }
      break

    case 'vocab-grid':
    case 'vocab-strip':
    case 'glossary-box':
      pushExpected(list, pageId, blockId, 'payload.title', payload.title)
      for (const [ei, entry] of (payload.entries ?? []).entries()) {
        pushExpected(list, pageId, blockId, `payload.entries[${ei}].term`, entry.term)
        pushExpected(list, pageId, blockId, `payload.entries[${ei}].pronunciation`, entry.pronunciation)
      }
      break

    case 'speaking-drill':
      checkExercisePrompt(payload.prompt)
      pushExpected(list, pageId, blockId, 'payload.modelLabel', payload.modelLabel)
      for (const [li, line] of (payload.modelLines ?? []).entries()) {
        pushExpected(list, pageId, blockId, `payload.modelLines[${li}].speaker`, line.speaker)
        pushExpected(list, pageId, blockId, `payload.modelLines[${li}].text`, line.text, { splitLines: true })
      }
      for (const [pi, pair] of (payload.cuePairs ?? []).entries()) {
        pushExpected(list, pageId, blockId, `payload.cuePairs[${pi}].cue`, pair.cue, { splitLines: true })
        for (const [ci, chip] of (pair.cueChips ?? []).entries()) {
          pushExpected(list, pageId, blockId, `payload.cuePairs[${pi}].cueChips[${ci}]`, chip)
        }
      }
      break

    case 'exercise-fill':
      checkExercisePrompt(payload.prompt)
      for (const [wi, word] of (payload.wordBank ?? []).entries()) {
        pushExpected(list, pageId, blockId, `payload.wordBank[${wi}]`, word)
      }
      if (Array.isArray(payload.groups)) {
        payload.groups.forEach((grp, gi) => {
          pushExpected(list, pageId, blockId, `payload.groups[${gi}].prompt`, grp.prompt, { splitLines: true })
          for (const [wi, word] of (grp.wordBank ?? []).entries()) {
            pushExpected(list, pageId, blockId, `payload.groups[${gi}].wordBank[${wi}]`, word)
          }
          collectFillItems(list, pageId, blockId, `payload.groups[${gi}].items`, grp.items)
        })
      } else {
        collectFillItems(list, pageId, blockId, 'payload.items', payload.items)
      }
      break

    case 'exercise-choice': {
      checkExercisePrompt(payload.prompt)
      const visitChoiceItems = (prefix, items) => {
        for (const [ii, item] of (items ?? []).entries()) {
          pushExpected(list, pageId, blockId, `${prefix}[${ii}].prompt`, item.prompt, { splitLines: true })
          for (const [oi, opt] of (item.options ?? []).entries()) {
            pushExpected(list, pageId, blockId, `${prefix}[${ii}].options[${oi}].label`, opt.label, { splitLines: true })
          }
          for (const [li, line] of (item.lines ?? []).entries()) {
            if (!line?.bubble) pushExpected(list, pageId, blockId, `${prefix}[${ii}].lines[${li}].speaker`, line?.speaker)
            pushExpected(list, pageId, blockId, `${prefix}[${ii}].lines[${li}].text`, line?.text, { splitLines: true })
          }
        }
      }
      if (Array.isArray(payload.groups)) {
        payload.groups.forEach((grp, gi) => {
          pushExpected(list, pageId, blockId, `payload.groups[${gi}].prompt`, grp.prompt, { splitLines: true })
          visitChoiceItems(`payload.groups[${gi}].items`, grp.items)
        })
      } else {
        visitChoiceItems('payload.items', payload.items)
      }
      break
    }

    case 'exercise-match':
      checkExercisePrompt(payload.prompt)
      for (const [wi, word] of (payload.wordBank ?? []).entries()) {
        pushExpected(list, pageId, blockId, `payload.wordBank[${wi}]`, word)
      }
      pushExpected(list, pageId, blockId, 'payload.columnHeads[0]', payload.columnHeads?.[0])
      pushExpected(list, pageId, blockId, 'payload.columnHeads[1]', payload.columnHeads?.[1])
      for (const [li, item] of (payload.leftItems ?? []).entries()) {
        if (item.labelHidden === true) continue
        pushExpected(list, pageId, blockId, `payload.leftItems[${li}].label`, item.label, { splitLines: true })
      }
      for (const [ri, opt] of (payload.rightOptions ?? []).entries()) {
        if (opt.labelHidden === true) continue
        pushExpected(list, pageId, blockId, `payload.rightOptions[${ri}].label`, opt.label, { splitLines: true })
      }
      break

    case 'exercise-order':
      checkExercisePrompt(payload.prompt)
      for (const [ii, item] of (payload.items ?? []).entries()) {
        pushExpected(list, pageId, blockId, `payload.items[${ii}].prompt`, item.prompt, { splitLines: true })
        pushExpected(list, pageId, blockId, `payload.items[${ii}].promptBefore`, item.promptBefore)
        pushExpected(list, pageId, blockId, `payload.items[${ii}].promptAfter`, item.promptAfter)
        for (const [ti, tok] of (item.tokens ?? []).entries()) {
          pushExpected(list, pageId, blockId, `payload.items[${ii}].tokens[${ti}].text`, tok.text)
        }
      }
      break

    case 'exercise-write':
      checkExercisePrompt(payload.prompt)
      for (const [ii, item] of (payload.items ?? []).entries()) {
        pushExpected(list, pageId, blockId, `payload.items[${ii}].prompt`, item.prompt, { splitLines: true })
      }
      break

    case 'exercise-table':
      checkExercisePrompt(payload.prompt)
      if (payload.headerHidden !== true) {
        for (const [hi, h] of (payload.headers ?? []).entries()) {
          pushExpected(list, pageId, blockId, `payload.headers[${hi}]`, h)
        }
      }
      for (const [ri, row] of (payload.rows ?? []).entries()) {
        for (const [ci, cell] of (row.cells ?? []).entries()) {
          if (cell?.kind === 'fixed' && cell.text) {
            pushExpected(list, pageId, blockId, `payload.rows[${ri}].cells[${ci}].text`, cell.text, { splitLines: true })
          }
        }
      }
      break

    case 'exercise-set':
      checkExercisePrompt(payload.prompt)
      for (const part of payload.parts ?? []) {
        collectBlockStrings(
          list,
          pageId,
          { blockId: part.partId ?? blockId, kind: part.kind, appearance: part.appearance, payload: part.payload },
          enTranslations,
          true,
        )
      }
      break

    case 'illustration':
      pushExpected(list, pageId, blockId, 'payload.caption', payload.caption, { splitLines: true })
      break

    case 'illustration-gallery':
      pushExpected(list, pageId, blockId, 'payload.caption', payload.caption, { splitLines: true })
      for (const [ii, item] of (payload.items ?? []).entries()) {
        pushExpected(list, pageId, blockId, `payload.items[${ii}].caption`, item.caption, { splitLines: true })
      }
      break

    case 'labeled-diagram':
      pushExpected(list, pageId, blockId, 'payload.caption', payload.caption, { splitLines: true })
      for (const [hi, hs] of (payload.hotspots ?? []).entries()) {
        if (appearance === 'numbers') {
          pushExpected(list, pageId, blockId, `payload.hotspots[${hi}].marker`, hs.marker ?? String(hi + 1))
        } else {
          pushExpected(list, pageId, blockId, `payload.hotspots[${hi}].label`, hs.label)
        }
      }
      break

    case 'artifact-card':
      pushExpected(list, pageId, blockId, 'payload.title', payload.title)
      pushExpected(list, pageId, blockId, 'payload.subtitle', payload.subtitle)
      for (const [li, line] of (payload.lines ?? []).entries()) {
        pushExpected(list, pageId, blockId, `payload.lines[${li}].speaker`, line.speaker)
        pushExpected(list, pageId, blockId, `payload.lines[${li}].text`, line.text, { splitLines: true })
      }
      break

    default:
      break
  }
}

export function collectExpectedPrintedStrings(doc, enTranslations = {}, explained = new Set()) {
  const list = []
  for (const page of doc.pages ?? []) {
    for (const block of page.blocks ?? []) {
      const inExFrame =
        block.frame !== undefined
          ? block.frame.kind === 'exercise'
          : page.pageKind === 'chapter-test' || page.pageKind === 'exercise'
      collectBlockStrings(list, page.pageId, block, enTranslations, inExFrame, explained)
    }
  }
  return list
}

/** What the page must show in one language: the explanations a chapter marks are in that language, everything else is as printed. */
export function collectExpectedStringsForLanguage(doc, translationsByCode, lang) {
  const shown = localizeExplanation(doc, { translations: translationsByCode[lang] ?? {}, sourceTranslations: translationsByCode, language: lang })
  const explained = new Set(doc.explanation?.keys ?? [])
  const explainedEmpty = Object.fromEntries(Object.entries(shown.translations).filter(([key]) => explained.has(key)))
  return collectExpectedPrintedStrings(shown.document, { ...shown.sourceTranslations?.en, ...explainedEmpty }, explained)
}

const WORD_OR_CIRCLED = /[\p{L}\p{Nd}]+|[\u2460-\u2473]/gu

/** `anyOrder`: reading mode sets the marks and circled numbers around a blank apart, so there only every word has to be on the page. */
export function findMissingVisibleStrings(expectedList, visibleTextByPageId, lang, { anyOrder = false } = {}) {
  const missing = []
  for (const item of expectedList) {
    if (item.langScope === 'en' && lang !== 'en') continue
    const pageText = normalizeForVisibleMatch(visibleTextByPageId[item.pageId] ?? '')
    const compactPage = pageText.replace(/\s+/g, '')
    const needle = item.text
    const compactNeedle = needle.replace(/\s+/g, '')
    const wordsShown = anyOrder && (needle.match(WORD_OR_CIRCLED) ?? []).every((word) => compactPage.includes(word))
    if (!pageText.includes(needle) && !compactPage.includes(compactNeedle) && !wordsShown) {
      missing.push(item)
    }
  }
  return missing
}

function resolveTargets(args) {
  if (args.targets) {
    return String(args.targets)
      .split(',')
      .map((item) => {
        const [bookNum, unit] = item.trim().split(':')
        if (!bookNum || !unit) throw new Error(`Invalid target "${item}" (expected book:unit-NN)`)
        return { book: bookFromArgs({ book: bookNum }), unit }
      })
  }
  if (args.book && args.unit) {
    return [{ book: bookFromArgs(args), unit: String(args.unit) }]
  }
  throw new Error('Pass --targets 1:unit-21,2:unit-10,3:unit-02 or --book N --unit unit-NN')
}

function collectArtFiles(artRoot, workDir, unit) {
  if (!artRoot) return []
  const finalDir = path.join(artRoot, workDir, unit, 'final')
  if (!fs.existsSync(finalDir)) return []
  return fs
    .readdirSync(finalDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && ART_EXT_RE.test(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((entry) => path.join(finalDir, entry.name))
}

async function checkTarget(browser, { book, unit, baseUrl, widths, langs, artRoot, reading }) {
  const unitDir = path.join(WORKSPACE, book.workDir, unit)
  const docPath = path.join(unitDir, `${unit}.document.json`)
  const enPath = path.join(unitDir, `${unit}.en.translations.json`)
  const viPath = path.join(unitDir, `${unit}.vi.translations.json`)
  const manifestPath = path.join(WORKSPACE, book.workDir, 'art', `${unit}-manifest.yaml`)
  const artFiles = collectArtFiles(artRoot, book.workDir, unit)
  const files = [...[docPath, enPath, viPath, manifestPath].filter((f) => fs.existsSync(f)), ...artFiles]
  if (!fs.existsSync(docPath)) throw new Error(`Missing document JSON: ${docPath}`)

  const doc = JSON.parse(fs.readFileSync(docPath, 'utf8').replace(/^\uFEFF/, ''))
  const { translations } = readUnitExplanationInputs(unitDir, unit)
  const expectedByLang = Object.fromEntries(langs.map((lang) => [lang, collectExpectedStringsForLanguage(doc, translations, lang)]))
  const pageIds = doc.pages.map((p) => p.pageId)
  const targetFindings = []
  const log = []

  for (const width of widths) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      colorScheme: 'light',
      hasTouch: width < 640,
    })
    await page.goto(`${baseUrl}/dev/ebook-lab`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => !document.getElementById('launch'), null, { timeout: 30000 })
    await page.setInputFiles('#ebook-lab-file-input', files)
    if (reading) await page.getByRole('button', { name: /Chế độ đọc/ }).click()
    await page.waitForFunction(
      (ids) =>
        ids.every((id) => document.querySelector(`[data-page-id="${id}"]`)) &&
        document.querySelectorAll('[data-page-pending]').length === 0,
      pageIds,
      { timeout: 60000 },
    )
    await page.evaluate(async () => {
      await document.fonts.ready
      for (const pg of document.querySelectorAll('[data-page-id]')) {
        pg.style.contentVisibility = 'visible'
        pg.scrollIntoView({ behavior: 'instant', block: 'start' })
      }
      scrollTo(0, 0)
    })
    await page.waitForTimeout(200)

    for (const lang of langs) {
      const langBtn = page.locator('button', { hasText: new RegExp(`^${lang}$`, 'i') })
      if ((await langBtn.count()) > 0) {
        await langBtn.first().click()
        await page.waitForTimeout(150)
      }

      const visibleByPage = await page.evaluate(() => {
        const isElementHidden = (el, stopAt) => {
          for (let cur = el; cur && cur !== stopAt; cur = cur.parentElement) {
            if (cur.classList.contains('sr-only')) return true
            const cs = getComputedStyle(cur)
            if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return true
            if (parseFloat(cs.opacity) === 0 || parseFloat(cs.fontSize) === 0) return true
            if (cs.clip === 'rect(0px, 0px, 0px, 0px)' || cs.clipPath === 'inset(50%)') return true
            const r = cur.getBoundingClientRect()
            if (r.width === 0 && r.height === 0 && cs.overflow === 'hidden') return true
          }
          return false
        }
        const out = {}
        for (const pg of document.querySelectorAll('[data-page-id]')) {
          const chunks = []
          const walker = document.createTreeWalker(pg, NodeFilter.SHOW_TEXT)
          const range = document.createRange()
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const txt = node.textContent
            if (!txt || !txt.trim()) continue
            const parent = node.parentElement
            if (!parent || isElementHidden(parent, pg)) continue
            range.selectNodeContents(node)
            const rect = range.getBoundingClientRect()
            if (rect.width <= 0 || rect.height <= 0) continue
            chunks.push(txt)
          }
          out[pg.dataset.pageId] = chunks.join(' ')
        }
        return out
      })

      const expected = expectedByLang[lang]
      const missing = findMissingVisibleStrings(expected, visibleByPage, lang, { anyOrder: reading })
      log.push(
        `[visible-text] ${book.workDir}/${unit} ${width}px ${lang}: checked=${expected.length} missing=${missing.length}`,
      )
      for (const m of missing.slice(0, 15)) {
        log.push(`  MISSING ${m.pageId}/${m.blockId} (${m.fieldPath}): "${m.text}"`)
      }
      if (missing.length > 0) {
        targetFindings.push({ width, lang, missing })
      }
    }
    await page.close()
  }
  console.log(log.join('\n'))
  return { workDir: book.workDir, unit, checked: Math.max(...langs.map((lang) => expectedByLang[lang].length)), findings: targetFindings }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const targets = resolveTargets(args)
  const baseUrl = String(args['base-url'] ?? `http://127.0.0.1:${args.port ?? '4186'}`).replace(/\/$/, '')
  const widths = String(args.widths ?? '1440,360')
    .split(',')
    .map((w) => Number(w.trim()))
  const langs = String(args.langs ?? 'en,vi')
    .split(',')
    .map((l) => l.trim().toLowerCase())
  const artRoot = args['art-root'] ? path.resolve(String(args['art-root'])) : null

  const require = createRequire(path.join(REPO, 'apps', 'web', 'package.json'))
  const { chromium } = require('@playwright/test')
  const browser = await chromium.launch()
  let totalMissing = 0
  try {
    const queue = [...targets]
    const worker = async () => {
      for (let target = queue.shift(); target; target = queue.shift()) {
        const res = await checkTarget(browser, { ...target, baseUrl, widths, langs, artRoot, reading: args.mode === 'reading' })
        for (const f of res.findings) totalMissing += f.missing.length
      }
    }
    await Promise.all(Array.from({ length: 3 }, worker))
  } finally {
    await browser.close()
  }
  console.log(`\nVisible-text audit total missing: ${totalMissing}`)
  if (totalMissing > 0) process.exit(1)
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  runMain(main)
}
