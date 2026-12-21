// Chụp một file HTML bất kỳ: node shot1.mjs <file.html tuyệt đối> <out.png> <rộng> <dsf>
import path from 'path'
import {createRequire} from 'module'
import {fileURLToPath} from 'url'
const TOOLS = path.dirname(fileURLToPath(import.meta.url))
const NM = process.env.SB_NODE_MODULES || path.join(TOOLS, 'node_modules')
const {chromium} = createRequire(path.join(NM, 'noop.js'))('playwright-core')
const [file, out, w, dsf] = process.argv.slice(2)
const b = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox','--allow-file-access-from-files']})
const ctx = await b.newContext({viewport:{width:+w, height:900}, deviceScaleFactor:+dsf}); const p = await ctx.newPage()
await p.goto('file://' + file); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300)
await p.screenshot({path: out, fullPage: true}); await b.close()
