// Chụp hàng loạt file HTML theo danh sách việc (dùng cho trang duyệt của 24.N1).
// node shoot_jobs.mjs jobs.json   jobs.json: [{file, out, w, h?, dsf, mobile?, full?, transparent?, rects?: [selector]}]
// Điện thoại (mobile) chụp với isMobile, hasTouch như shoot.mjs. `rects`: ghi khung của phần tử đầu tiên khớp mỗi bộ chọn (px CSS) vào <out>.json.
import fs from 'fs'
import path from 'path'
import {createRequire} from 'module'
import {fileURLToPath} from 'url'
const TOOLS = path.dirname(fileURLToPath(import.meta.url))
const NM = process.env.SB_NODE_MODULES || path.join(TOOLS, 'node_modules')
const {chromium} = createRequire(path.join(NM, 'noop.js'))('playwright-core')
const jobs = JSON.parse(fs.readFileSync(process.argv[2]))
const b = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--allow-file-access-from-files']})
for (const j of jobs) {
  const ctx = await b.newContext({viewport: {width: j.w, height: j.h || (j.mobile ? 800 : 900)}, deviceScaleFactor: j.dsf || 1, isMobile: !!j.mobile, hasTouch: !!j.mobile})
  const p = await ctx.newPage()
  await p.goto('file://' + path.resolve(j.file))
  await p.evaluate(() => document.fonts.ready)
  await p.addStyleTag({content: '.mtabs,.actbar,.xbar{position:relative !important}'})
  await p.waitForTimeout(120)
  fs.mkdirSync(path.dirname(j.out), {recursive: true})
  if (j.rects) {
    const rects = await p.evaluate((sels) => Object.fromEntries(sels.map((s) => {
      const el = document.querySelector(s)
      if (!el) return [s, null]
      const r = el.getBoundingClientRect()
      return [s, {x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height}]
    })), j.rects)
    fs.writeFileSync(j.out.replace(/\.png$/, '.json'), JSON.stringify(rects))
  }
  await p.screenshot({path: j.out, fullPage: j.full !== false, omitBackground: !!j.transparent})
  await ctx.close()
}
await b.close()
console.log(jobs.length, 'shots')
