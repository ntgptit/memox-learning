import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { readSheet } from 'read-excel-file/universal'
import { chooseDeckListAction, openSignedIn, seedCatalogue, localRows, chooseDeckRowMenuItem } from './support.js'

const fixture = fileURLToPath(new URL('../tests/fixtures/korean-vocabulary.xlsx',import.meta.url))
const buffer = (b:Buffer) => b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer

test('original exported workbook imports its tree and exports every original cell',async ({page})=>{
  test.setTimeout(90000)
  await openSignedIn(page,'/decks')
  await seedCatalogue(page)
  await chooseDeckListAction(page,'Nhập thẻ')
  await page.getByLabel('Tệp CSV').setInputFiles(fixture)
  await expect(page.getByRole('switch',{name:/Excel có phân cấp/})).toBeChecked()
  // One step at a time (Q2): the languages and the tree are the next step, the import the last.
  await page.getByRole('button',{name:'Tiếp',exact:true}).click()
  await page.getByRole('combobox',{name:/Ngôn ngữ từ vựng/}).click()
  await page.getByRole('option',{name:'English',exact:true}).click()
  await page.getByRole('combobox',{name:/Ngôn ngữ nghĩa/}).click()
  await page.getByRole('option',{name:'Vietnamese',exact:true}).click()
  await expect(page.getByText(/1 bộ gốc · 105 bộ con · 3289 thẻ/)).toBeVisible()
  await page.getByText('Xem cây bộ thẻ',{exact:true}).click()
  await expect(page.getByText(/Lexis_Korea \/ Lexis_Korean/)).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.getByRole('button',{name:'Tiếp',exact:true}).click()
  await page.getByRole('button',{name:'Nhập',exact:true}).click()
  await expect(page.getByRole('heading',{level:1,name:'한국어 어휘'})).toBeVisible({timeout:60000})
  expect(await localRows(page,'SELECT id FROM decks')).toHaveLength(106)
  expect(await localRows(page,'SELECT id FROM cards')).toHaveLength(3289)
  // The import's success toast sits at the top right, over the phone's compact manage button: dismiss it first.
  const closeToast = page.getByRole('button',{name:'Đóng'})
  if (await closeToast.isVisible()) await closeToast.click()
  // A deck of sub-decks is managed from its card's menu one level up: the root list.
  await page.getByRole('button',{name:'Quay lại'}).click()
  await expect(page.getByRole('heading',{level:1,name:'Bộ thẻ'})).toBeVisible()
  const waiting = page.waitForEvent('download')
  await chooseDeckRowMenuItem(page,'한국어 어휘','Xuất Excel có phân cấp')
  const download = await waiting
  expect(download.suggestedFilename()).toBe('한국어-어휘.xlsx')
  const stream = await download.createReadStream(); const chunks:Buffer[]=[]
  for await (const chunk of stream) chunks.push(chunk as Buffer)
  expect(await readSheet(buffer(Buffer.concat(chunks)))).toEqual(await readSheet(buffer(readFileSync(fixture))))
})
