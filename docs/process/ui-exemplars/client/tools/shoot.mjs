// Chụp mọi màn ở 1440×900 và 360×800 (DSF 2, cảm ứng), đo tràn ngang, chữ < 14 px trên điện thoại, chữ bị cắt.
// node shoot.mjs [S05 S16 ...] [--dark]   (CHROME=đường dẫn trình duyệt, SB_NODE_MODULES=node_modules có playwright-core)
// node shoot.mjs [S05 ...] --xl   chỉ đo ở 360 với cỡ chữ Rất lớn mô phỏng (mọi cỡ chữ × 1,4286 như cỡ 142,86 % của app): tràn ngang, nhãn tab xuống dòng; ghi out/report-xl.json, không chụp
import fs from 'fs'
import path from 'path'
import {createRequire} from 'module'
import {fileURLToPath} from 'url'
const TOOLS = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(TOOLS, 'out')
const NM = process.env.SB_NODE_MODULES || path.join(TOOLS, 'node_modules')
const {chromium} = createRequire(path.join(NM, 'noop.js'))('playwright-core')
const man = JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.json')))
const args = process.argv.slice(2)
const dark = args.includes('--dark'); const xl = args.includes('--xl'); const ids = args.filter(a => !a.startsWith('--'))
const list = man.filter(s => ids.length ? ids.includes(s.id) : true)
const b = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox','--allow-file-access-from-files']})
const report = {}
const measure = (W) => {
  const out = {overflow: document.documentElement.scrollWidth - W, small: [], clipped: []}
  const skip = el => el.closest('.av,.cv,.tk-l,.mtabs,.ep,.xart,.xls,.msh,.bk,.fc,.glass,.kbd,.cal span,.chartx,.qgrid')
  for (const el of document.querySelectorAll('body *')) {
    if (!el.childNodes.length) continue
    const hasText = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
    if (!hasText) continue
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue
    const fs = parseFloat(getComputedStyle(el).fontSize)
    if (fs < 14 && innerWidth < 500 && !skip(el)) out.small.push(`${el.className || el.tagName}:${fs}:${el.textContent.trim().slice(0, 24)}`)
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible' && getComputedStyle(el).textOverflow !== 'ellipsis' && !el.closest('.hs,.g5,.utabs'))
      out.clipped.push(`${el.className}:${el.textContent.trim().slice(0, 24)}`)
  }
  out.small = [...new Set(out.small)].slice(0, 8); out.clipped = [...new Set(out.clipped)].slice(0, 6)
  return out
}
if (xl) {
  const rep = {}
  for (const s of list) {
    const ctx = await b.newContext({viewport: {width: 360, height: 800}, deviceScaleFactor: 1, isMobile: true, hasTouch: true}); const p = await ctx.newPage()
    await p.goto('file://' + path.join(OUT, 'screens', `${s.id}.html`)); await p.evaluate(() => document.fonts.ready)
    // Chỉ phóng cỡ chữ (app đổi cỡ gốc rem; khung và vật thể đo bằng px ở concept nên giữ nguyên): mọi phần tử nhận cỡ chữ đã tính × 1,4286.
    await p.evaluate(() => { const els = [...document.querySelectorAll('body *')]; const fs = els.map(el => parseFloat(getComputedStyle(el).fontSize)); els.forEach((el, i) => { const max = parseFloat(getComputedStyle(el).getPropertyValue('--fs-max')) || Infinity; el.style.fontSize = `${Math.min(fs[i] * 1.4286, Math.max(max, fs[i]))}px` }) })
    await p.waitForTimeout(100)
    const m = await p.evaluate(() => {
      const over = document.documentElement.scrollWidth - document.documentElement.clientWidth
      const wide = [...document.querySelectorAll('body *')].filter(el => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1 && !el.closest('.hs,.g5,.utabs,.scrollx') && getComputedStyle(el).position !== 'fixed')
        .map(el => `${el.className || el.tagName}`).slice(0, 5)
      const tabs = [...document.querySelectorAll('.mtabs a')].filter(a => { const r = document.createRange(); r.selectNodeContents(a.lastChild); return r.getClientRects().length > 1 }).map(a => a.textContent.trim())
      return {over, wide, tabs}
    })
    if (m.over > 0 || m.tabs.length) rep[s.id] = m
    await ctx.close()
  }
  await b.close()
  fs.writeFileSync(path.join(OUT, 'report-xl.json'), JSON.stringify(rep, null, 1))
  console.log(list.length, 'screens xl', Object.keys(rep).length ? JSON.stringify(rep, null, 1) : 'clean')
  process.exit(0)
}
for (const s of list) {
  for (const v of dark ? ['', '-dark'] : ['']) {
    for (const [k, vp] of [['d', {viewport:{width:1440,height:900}, deviceScaleFactor:1}], ['m', {viewport:{width:360,height:800}, deviceScaleFactor:2, isMobile:true, hasTouch:true}]]) {
      const ctx = await b.newContext(vp); const p = await ctx.newPage()
      await p.goto('file://' + path.join(OUT, 'screens', `${s.id}${v}.html`)); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150)
      const m = await p.evaluate(measure, k === 'd' ? 1440 : 360)
      await p.addStyleTag({content: '.mtabs,.actbar,.xbar{position:relative !important}'})
      if (m.overflow > 0 || m.small.length || m.clipped.length) report[`${s.id}${v}-${k}`] = m
      fs.mkdirSync(path.join(OUT, 'shots'), {recursive: true})
      await p.screenshot({path: path.join(OUT, 'shots', `${s.id}${v}-${k}.png`), fullPage:true}); await ctx.close()
    }
  }
}
await b.close()
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1))
console.log(list.length, 'screens', Object.keys(report).length ? JSON.stringify(report, null, 1) : 'clean')
