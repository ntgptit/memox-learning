import { describe, expect, it } from 'vitest'

import { detectExamScript, hasRubyAnnotations, parseAnnotatedExamText, plainExamText } from './exam-script'

describe('annotated exam text', () => {
  it('keeps Korean text and its underline as the plain parser does', () => {
    expect(parseAnnotatedExamText('맞지 __않는__ 것')).toEqual([
      { text: '맞지 ', reading: null, underline: false },
      { text: '않는', reading: null, underline: true },
      { text: ' 것', reading: null, underline: false },
    ])
    expect(parseAnnotatedExamText('나 : ______')).toEqual([{ text: '나 : ______', reading: null, underline: false }])
    expect(parseAnnotatedExamText('')).toEqual([])
  })

  it('reads furigana and pinyin annotations', () => {
    expect(parseAnnotatedExamText('{漢字|かんじ}を読む')).toEqual([
      { text: '漢字', reading: 'かんじ', underline: false },
      { text: 'を読む', reading: null, underline: false },
    ])
    expect(parseAnnotatedExamText('我爱{汉字|hànzì}。')).toEqual([
      { text: '我爱', reading: null, underline: false },
      { text: '汉字', reading: 'hànzì', underline: false },
      { text: '。', reading: null, underline: false },
    ])
  })

  it('annotates inside an underline', () => {
    expect(parseAnnotatedExamText('__{先生|せんせい}に__会う')).toEqual([
      { text: '先生', reading: 'せんせい', underline: true },
      { text: 'に', reading: null, underline: true },
      { text: '会う', reading: null, underline: false },
    ])
  })

  it('keeps braces that are no annotation as text', () => {
    const literal = ['{}', '{a}', '{|b}', '{a|}', '{a|b', 'x{a\n|b}', '{a|b|c}', '{{a|b}']
    expect(literal.slice(0, 7).map((text) => parseAnnotatedExamText(text))).toEqual(literal.slice(0, 7).map((text) => [{ text, reading: null, underline: false }]))
    expect(parseAnnotatedExamText('{{a|b}')).toEqual([
      { text: '{', reading: null, underline: false },
      { text: 'a', reading: 'b', underline: false },
    ])
  })

  it('never builds markup from the text', () => {
    const runs = parseAnnotatedExamText('<img src=x onerror=alert(1)>{<b>|<i>}')
    expect(runs).toEqual([
      { text: '<img src=x onerror=alert(1)>', reading: null, underline: false },
      { text: '<b>', reading: '<i>', underline: false },
    ])
  })

  it('stays linear on hostile input', () => {
    const hostile = `${'{'.repeat(50_000)}${'a|'.repeat(50_000)}`
    const started = performance.now()
    expect(plainExamText(hostile)).toBe(hostile)
    expect(performance.now() - started).toBeLessThan(2000)
  })

  it('tells whether a text carries annotations', () => {
    expect(hasRubyAnnotations('{漢字|かんじ}')).toBe(true)
    expect(hasRubyAnnotations('{a}')).toBe(false)
    expect(hasRubyAnnotations('그냥 문장')).toBe(false)
    expect(plainExamText('{漢字|かんじ}を__読む__')).toBe('漢字を読む')
  })
})

describe('exam script detection', () => {
  it('finds the script of the text, readings included', () => {
    expect(detectExamScript('다음을 듣고 알맞은 것을 고르십시오.')).toBe('ko')
    expect(detectExamScript('次の文を読んでください。')).toBe('ja')
    expect(detectExamScript('{漢字|かんじ}')).toBe('ja')
    expect(detectExamScript('请选择正确的答案。')).toBe('zh')
    expect(detectExamScript('{汉字|hànzì}')).toBe('zh')
    expect(detectExamScript('Choose the best answer.')).toBeNull()
    expect(detectExamScript('Chọn đáp án đúng nhất.')).toBeNull()
    expect(detectExamScript('')).toBeNull()
    expect(detectExamScript('韓國語 한국어 공부')).toBe('ko')
  })
})
