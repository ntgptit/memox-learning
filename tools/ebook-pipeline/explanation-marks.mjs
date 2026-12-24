// explanation-marks.mjs — which printed texts of a chapter explain the lesson (the reader picks their language) and which are the language
// being learnt (always printed). Pure functions shared by the marking tool, the chapter verifier and the deploy preflight.

import fs from 'node:fs'
import path from 'node:path'

export const EXPLANATION_LANGUAGE = 'en'

const HANGUL = /[\uAC00-\uD7A3\u3131-\u318E]/g
const HANGUL_RUN = /[\uAC00-\uD7A3\u3131-\u318E]+/g
const LATIN = /\p{Script=Latin}/gu
const LATIN_WORD = /\p{Script=Latin}{2,}/u
const BLANK = /\{\{blank(?::[^}]*)?\}\}/g
const LEADING_NUMBER = /^\s*(\d+)\.\s+/

const plain = (text) => text.replace(BLANK, ' ').replace(/\[\[[^|\]]*\|/g, '').replace(/\*\*|__|==(?:\[?[a-z]:)?|~~|`/g, '')
const isBlank = (text) => typeof text !== 'string' || text.trim() === ''
const countOf = (text, pattern) => (text.match(pattern) ?? []).length

/** Korean words of `source` that `translation` no longer holds. */
export function lostKorean(source, translation) {
  const kept = new Set(plain(translation).match(HANGUL_RUN) ?? [])
  return [...new Set(plain(source).match(HANGUL_RUN) ?? [])].filter((word) => !kept.has(word))
}

/**
 * Splits the printed texts of a chapter. `explanation` keys can be marked as they are; `review` texts mix both languages in a way a person has to
 * read. Texts in neither list belong to the language being learnt.
 */
export function classifyPrintedTexts(schema, doc, translations, language = EXPLANATION_LANGUAGE) {
  const explanation = []
  const review = []
  const others = Object.entries(translations).filter(([code]) => code !== language)
  for (const [key, printed] of schema.extractPrintedTexts(doc)) {
    if (isBlank(printed)) {
      if (!isBlank(translations[language]?.[key])) explanation.push(key)
      continue
    }
    const text = plain(printed)
    if (!LATIN_WORD.test(text)) continue
    const translated = others.map(([, layer]) => layer?.[key]).filter((value) => !isBlank(value))
    if (translated.length > 0 && translated.every((value) => value.trim() === printed.trim())) continue
    const hangul = countOf(text, HANGUL)
    if (hangul === 0 || (translated.length > 0 && translated.every((value) => lostKorean(printed, value).length === 0))) explanation.push(key)
    else if (hangul / (hangul + countOf(text, LATIN)) < 0.5) review.push(key)
  }
  return { explanation: explanation.sort(), review: review.sort() }
}

/** The same document with its `explanation` list brought up to date; nothing else changes. Marks a person added are kept. */
export function markExplanations(schema, doc, translations, { learning = [], language = doc.explanation?.language ?? EXPLANATION_LANGUAGE } = {}) {
  const { explanation, review } = classifyPrintedTexts(schema, doc, translations, language)
  const printed = schema.extractPrintedTexts(doc)
  const marked = (doc.explanation?.keys ?? []).filter((key) => printed.has(key))
  const keys = [...new Set([...marked, ...explanation])].filter((key) => !learning.includes(key)).sort()
  const { explanation: _replaced, pages, ...head } = doc
  return {
    document: keys.length === 0 ? { ...head, pages } : { ...head, explanation: { language, keys }, pages },
    review: review.filter((key) => !keys.includes(key) && !learning.includes(key)),
  }
}

/**
 * What must hold before a chapter is published. A book with a layer in the explanation language prints its explanations in that language, so all of
 * them must be marked; a book without that layer is only checked where it marks something.
 */
export function checkExplanations(schema, doc, translations, { learning = [] } = {}) {
  const errors = []
  const coverage = {}
  const language = doc.explanation?.language ?? EXPLANATION_LANGUAGE
  if (doc.explanation === undefined && translations[language] === undefined) return { errors, coverage }

  const printed = schema.extractPrintedTexts(doc)
  const keys = doc.explanation?.keys ?? []
  const marked = new Set(keys)
  const { explanation, review } = classifyPrintedTexts(schema, doc, translations, language)
  const show = (key) => `${key} "${(printed.get(key) ?? '').replace(/\s+/g, ' ').slice(0, 60)}"`

  for (const key of explanation) if (!marked.has(key) && !learning.includes(key)) errors.push(`EXPLANATION_UNMARKED: ${show(key)}`)
  for (const key of review) if (!marked.has(key) && !learning.includes(key)) errors.push(`EXPLANATION_REVIEW: ${show(key)} mixes both languages; mark it or list it as learning text`)
  for (const key of learning) if (!printed.has(key)) errors.push(`EXPLANATION_LEARNING_KEY: ${key} is not a printed text of this chapter`)

  const usable = []
  for (const key of keys) {
    const text = printed.get(key)
    if (isBlank(text)) {
      if (!isBlank(translations[language]?.[key])) usable.push(key)
      else errors.push(`EXPLANATION_EMPTY: ${key} prints nothing and has no "${language}" text`)
      continue
    }
    if (countOf(text, HANGUL) > 0 && !LATIN_WORD.test(plain(text))) errors.push(`EXPLANATION_IS_LEARNING: ${show(key)} is only Korean`)
    else usable.push(key)
  }

  for (const [code, layer] of Object.entries(translations)) {
    const translated = usable.filter((key) => !isBlank(layer?.[key]))
    coverage[code] = { translated: code === language ? usable.length : translated.length, total: keys.length }
    for (const key of translated) {
      const source = isBlank(printed.get(key)) ? translations[language][key] ?? '' : printed.get(key)
      const lost = lostKorean(source, layer[key])
      if (lost.length > 0) errors.push(`EXPLANATION_KOREAN_LOST(${code}): ${show(key)} misses ${lost.join(', ')}`)
      if (countOf(source, BLANK) !== countOf(layer[key], BLANK)) errors.push(`EXPLANATION_BLANK_LOST(${code}): ${show(key)}`)
      if (LEADING_NUMBER.exec(source)?.[1] !== LEADING_NUMBER.exec(layer[key])?.[1]) errors.push(`EXPLANATION_NUMBER_LOST(${code}): ${show(key)}`)
    }
  }
  return { errors, coverage }
}

export const formatCoverage = (coverage) =>
  Object.entries(coverage)
    .map(([code, { translated, total }]) => `${code} ${translated}/${total}`)
    .join(', ')

/**
 * The title of the chapter in the table of contents, in every language: taken from the chapter heading (level 1) that prints the same text,
 * unless the layer already has `chapter:title`. A heading that is not an explanation (a Korean title) gives nothing: the printed title stays.
 * `untranslated` names the languages that will show the printed title.
 */
export function addChapterTitle(schema, doc, title, translations) {
  const key = schema.translationKey.chapterTitle
  const marked = new Set(doc.explanation?.keys ?? [])
  const heading = doc.pages
    .flatMap((page) => page.blocks)
    .find((block) => block.kind === 'section-heading' && block.payload.level === 1 && block.payload.title === title && marked.has(schema.translationKey.block(block.blockId)))
  const withTitle = Object.entries(translations).map(([code, layer]) => {
    const translated = layer[key] ?? (heading ? layer[schema.translationKey.block(heading.blockId)] : undefined)
    return [code, translated === undefined ? layer : { ...layer, [key]: translated }]
  })
  return { translations: Object.fromEntries(withTitle), untranslated: withTitle.filter(([, layer]) => layer[key] === undefined).map(([code]) => code) }
}

/** Translation layers and the person's decisions that lie next to a chapter file. */
export function readUnitExplanationInputs(dir, unit) {
  const read = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8').replace(/^\uFEFF/, ''))
  const translations = {}
  for (const name of fs.readdirSync(dir)) {
    const code = name.startsWith(`${unit}.`) ? /^([a-z]{2,8})\.translations\.json$/i.exec(name.slice(unit.length + 1))?.[1] : undefined
    if (code !== undefined) translations[code.toLowerCase()] = read(name)
  }
  const reviewName = `${unit}.explanation-review.json`
  const learning = fs.existsSync(path.join(dir, reviewName)) ? read(reviewName).learning : []
  if (!Array.isArray(learning)) throw new Error(`${reviewName}: "learning" must be a list of translation keys`)
  return { translations, learning }
}
