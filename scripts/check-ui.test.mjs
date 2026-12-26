import assert from 'node:assert/strict'
import { test } from 'node:test'

import { brokenRefs, checkImports, checkTsx, classStrings, compareCounts, docLimitViolations, flowerWords, inCodeScope, inFlowerScope, QUANTITY_GUARD, quantityFindings, RULES, skillDirViolations, strayCss } from './check-ui.mjs'

const VIEW = 'features/decks/ui/deck-row.tsx'
const tsx = (source, path = VIEW) => checkTsx(source, path)
const UI_IMPORT = "import { Button } from '@/components/ui/button'\nimport { Input } from '@/components/ui/input'\nimport { Card } from '@/components/ui/card'\n"

test('every code rule of shadcn-rules section 9 that check-ui owns has a line', () => {
  assert.deepEqual(Object.keys(RULES), ['SC1', 'SC10', 'SC16', 'SC17', 'SC19', 'SC20', 'SC21', 'SC22', 'SC23', 'SC24', 'SC25', 'SC26', 'SC27', 'SC28', 'SC29', 'SC31', 'SC35', 'SC45', 'SC46', 'SC47', 'SC48', 'SC49', 'SC50'])
})

test('classStrings reads className literals, templates and the literals of cn(), cva() and …Variants()', () => {
  const code = [
    '<div className="flex gap-2" />',
    "<p className={'type-meta'} />",
    '<i className={`a ${b}`} />',
    "const x = cn('bg-primary', active && 'text-link', { 'p-2': on })",
    "const v = cva('rounded-full', { variants: { size: { sm: 'h-9' } } })",
    "buttonVariants({ variant: 'quiet', className: 'relative' })",
  ].join('\n')
  assert.deepEqual(classStrings(code), ['flex gap-2', 'type-meta', 'a ${b}', 'bg-primary', 'text-link', 'p-2', 'rounded-full', 'h-9', 'quiet', 'relative'])
})

test('the code scope is the TSX of features/*/ui, shared/ui and app, without tests', () => {
  assert.equal(inCodeScope('apps/web/src/features/decks/ui/deck-row.tsx'), true)
  assert.equal(inCodeScope('apps/web/src/shared/ui/study-card.tsx'), true)
  assert.equal(inCodeScope('apps/web/src/app/shell/learner-frame.tsx'), true)
  assert.equal(inCodeScope('apps/web/src/components/ui/button.tsx'), false)
  assert.equal(inCodeScope('apps/web/src/features/decks/screens/deck-screen.tsx'), false)
  assert.equal(inCodeScope('apps/web/src/shared/ui/study-card.test.tsx'), false)
})

test('SC1: components/ui imports no business code, messages, router, Supabase or PowerSync', () => {
  assert.equal(checkImports("import { useT } from '@/shared/hooks/use-t'\nimport { x } from '@/features/decks'", 'components/ui/button.tsx').SC1, 1)
  assert.equal(checkImports("import { Link } from '@tanstack/react-router'\nimport { MESSAGES } from '@/l10n/messages'", 'components/ui/sidebar.tsx').SC1, 2)
  assert.equal(checkImports("import { cn } from 'cn'\nimport { Button as B } from '@base-ui/react/button'", 'components/ui/button.tsx').SC1, undefined)
  assert.equal(checkImports("import { x } from '@/features/decks'", 'app/shell/frame.tsx').SC1, undefined)
})

test('SC10: no CSS file but index.css and shared/styles/behaviour.css', () => {
  assert.deepEqual(strayCss(['apps/web/src/index.css', 'apps/web/src/shared/styles/behaviour.css', 'apps/web/src/features/decks/ui/deck.css', 'apps/web/src/app/theme.css']), ['apps/web/src/features/decks/ui/deck.css', 'apps/web/src/app/theme.css'])
})

test('SC16: no dark: on a colour class; dark: on layout is fine', () => {
  assert.equal(tsx('<div className="bg-card dark:bg-muted dark:text-foreground" />').SC16, 2)
  assert.equal(tsx('<div className="dark:hidden md:dark:block" />').SC16, undefined)
})

test('SC17: no hand-made control tags', () => {
  assert.equal(tsx('<button onClick={go}>x</button><input /><select /><textarea /><dialog open /><table /><tr /><th /><td /><hr />').SC17, 10)
  assert.equal(tsx('<Button>x</Button><Input /><TableRow /><section /><header />').SC17, undefined)
})

test('SC17: a file picker is FileField, the native file input only inside it', () => {
  assert.equal(checkTsx('<Input type="file" accept="audio/*" />', 'features/media/ui/media-dialogs.tsx').SC17, 1)
  assert.equal(checkTsx("<Input type={'file'} />", 'features/media/ui/media-dialogs.tsx').SC17, 1)
  assert.equal(checkTsx('<Input type="file" className="peer sr-only" />', 'shared/ui/file-field.tsx').SC17, undefined)
  assert.equal(checkTsx('<FileField accept="audio/*" onFiles={pick} />', 'features/media/ui/media-dialogs.tsx').SC17, undefined)
})

test('SC17: data-hangul-keyboard (keys held to 24 px) only on the app\'s Hangul keyboard', () => {
  assert.equal(checkTsx('<div data-hangul-keyboard="">x</div>', 'features/study/ui/fill-game.tsx').SC17, 1)
  assert.equal(checkTsx('<div data-hangul-keyboard>x</div>', 'shared/ui/settings-list.tsx').SC17, 1)
  assert.equal(checkTsx('<div data-hangul-keyboard="" role="group">x</div>', 'shared/ui/hangul-keyboard.tsx').SC17, undefined)
  assert.equal(checkTsx('<Button data-key="key">x</Button>', 'features/study/ui/fill-game.tsx').SC17, 1)
  assert.equal(checkTsx('<Button data-key={variant} data-glyph={key}>x</Button>', 'shared/ui/hangul-keyboard.tsx').SC17, undefined)
  assert.equal(checkTsx('<Button data-key-row="">x</Button>', 'shared/ui/settings-list.tsx').SC17, undefined)
  assert.equal(checkTsx('<svg data-key={key} viewBox="0 0 1 1" />', 'shared/ui/illustration/cover-illustration.tsx').SC17, undefined)
})

test('SC17: data-hit="inline" (no touch layer) only on the reader\'s glossary words', () => {
  assert.equal(checkTsx('<Button data-hit="inline">x</Button>', 'features/decks/ui/deck-list-view.tsx').SC17, 1)
  assert.equal(checkTsx("<PopoverTrigger data-hit={'inline'}>x</PopoverTrigger>", 'shared/ui/settings-list.tsx').SC17, 1)
  assert.equal(checkTsx('<PopoverTrigger data-hit="inline" className="inline">x</PopoverTrigger>', 'features/stories/ui/reader-blocks.tsx').SC17, undefined)
  assert.equal(checkTsx('<Button data-hit="none">x</Button>', 'features/decks/ui/deck-list-view.tsx').SC17, undefined)
})

test('SC19: Radix API on Base UI', () => {
  assert.equal(tsx('<Trigger asChild><Button /></Trigger><div className="data-[state=open]:bg-accent" /><ToggleGroup type="single" />').SC19, 3)
  assert.equal(tsx('<Trigger render={<Button />} /><div className="data-open:bg-accent" /><ToggleGroup multiple />').SC19, undefined)
})

test('SC20: an in-app path is a router Link, not <a href="/…"> or nativeButton={false}', () => {
  assert.equal(tsx('<a href="/decks">x</a><Button nativeButton={false} render={<a href="/x" />} />').SC20, 3)
  assert.equal(tsx('<a href="https://example.com">x</a><Link to="/decks" className={buttonVariants()}>x</Link>').SC20, undefined)
})

test('SC21: no isLoading or isPending on Button', () => {
  assert.equal(tsx('<Button isLoading>x</Button><Button variant="outline" isPending={saving}>y</Button>').SC21, 2)
  assert.equal(tsx('<Button disabled><Spinner data-icon="inline-start" />x</Button>').SC21, undefined)
})

test('SC22: className on a component of components/ui is layout only; no height on a control', () => {
  const source = `${UI_IMPORT}<Button className="mt-4 bg-primary text-sm rounded-xl shadow-lg h-12" /><Input className="w-full min-h-13" /><Card className="max-w-md border-border" />`
  assert.equal(tsx(source).SC22, 7)
  assert.equal(tsx(`${UI_IMPORT}<Button className="-ml-3 self-end" /><Input className="w-full" /><Card className="max-w-md md:col-span-2 h-40" />`).SC22, undefined)
  // The same classes on a plain element or a block of shared/ui are not this rule.
  assert.equal(tsx('<div className="bg-primary rounded-xl h-12" /><StudyCard className="h-40" />').SC22, undefined)
})

test('SC23: no hex, rgb(), oklch(), Tailwind palette colour, white or black, in code (not comments)', () => {
  const source = ["// #ff0000 and bg-red-500 in a comment do not count", "const a = { color: '#0B4F57' }", "const b = 'rgba(0,0,0,.2)'", "const c = 'oklch(0.5 0 0)'", '<div className="bg-teal-700 hover:text-white" />', '<a href="https://example.com/#top" />'].join('\n')
  assert.equal(tsx(source).SC23, 5)
  assert.equal(tsx('<div className="bg-primary text-primary-foreground bg-pillar-exam" />').SC23, undefined)
})

test('SC23 has no exception for an illustration path: every hex counts (the clay SVGs come back with their tokens at 24.N1, ADR 0007)', () => {
  const svg = '<rect fill="#FFFFFF" opacity="0.3" /><rect fill="#0B4F57" />'
  assert.equal(tsx(svg, 'shared/ui/illustration/spots.tsx').SC23, 2)
  assert.equal(tsx(svg).SC23, 2)
})

test('SC24: text through type-*; no bare size, weight, tracking, leading; type-logo only in the logo', () => {
  assert.equal(tsx('<p className="text-sm font-bold tracking-tight leading-6 md:text-lg" />').SC24, 5)
  assert.equal(tsx('<p className="type-body text-muted-foreground text-center" />').SC24, undefined)
  assert.equal(tsx('<p className="text-scaled-lg leading-tight" />').SC24, undefined)
  assert.equal(tsx('<span className="type-logo" />', 'shared/ui/page-title.tsx').SC24, 1)
  assert.equal(tsx('<span className="type-logo" />', 'shared/ui/brand/wordmark.tsx').SC24, undefined)
})

test('SC25: no arbitrary value, no important class, no style with a colour or a length', () => {
  assert.equal(tsx('<div className="p-[13px] text-[15px] bg-[#fff] [&_svg]:size-4 mt-2!" />').SC25, 5)
  assert.equal(tsx("<div style={{ color: 'red' }} /><div style={{ marginTop: 8 }} /><div style={{ width: '12px' }} />").SC25, 3)
  assert.equal(tsx("<div style={{ '--deck-tone': tone }} /><div style={toneStyle} className=\"p-4 w-3/4\" />").SC25, undefined)
})

test('SC26: no template literal with ${} in className', () => {
  assert.equal(tsx('<div className={`bg-pillar-${tone}`} />').SC26, 1)
  assert.equal(tsx("<div className={cn('p-2', on && 'bg-accent')} /><div className={`p-2`} />").SC26, undefined)
})

test('SC27: gap instead of space-x/space-y; no z- in features/*/ui', () => {
  assert.equal(tsx('<div className="space-y-4 md:space-x-2 z-10" />').SC27, 3)
  assert.equal(tsx('<div className="z-30" />', 'app/shell/top-bar.tsx').SC27, undefined)
  assert.equal(tsx('<div className="flex flex-col gap-4" />').SC27, undefined)
})

test('SC28: overlay content has its title; an avatar image has its fallback', () => {
  assert.equal(tsx('<DialogContent>x</DialogContent><SheetContent>y</SheetContent><AvatarImage src={a} />').SC28, 3)
  assert.equal(tsx('<AlertDialogContent><AlertDialogTitle>x</AlertDialogTitle></AlertDialogContent><Avatar><AvatarImage /><AvatarFallback>M</AvatarFallback></Avatar>').SC28, undefined)
  // AlertDialogContent with its title is not a DialogContent without one.
  assert.equal(tsx('<AlertDialogContent><AlertDialogTitle>x</AlertDialogTitle></AlertDialogContent>').SC28, undefined)
})

test('SC29: icons from lucide-react only, anywhere in src', () => {
  assert.equal(checkImports("import { PlusIcon } from '@heroicons/react/24/outline'\nimport { X } from '@hugeicons/react'\nimport { FaX } from 'react-icons/fa'", 'features/decks/hooks/use-x.ts').SC29, 3)
  assert.equal(checkImports("import { PlusIcon } from 'lucide-react'", 'features/decks/ui/x.tsx').SC29, undefined)
})

test('SC31: no sonner', () => {
  assert.equal(checkImports("import { toast } from 'sonner'", 'app/shell/x.tsx').SC31, 1)
  assert.equal(checkImports("import { toast } from '@/components/ui/toast'", 'app/shell/x.tsx').SC31, undefined)
})

test('SC35: components/ui takes its names from the app, never a fixed English one', () => {
  const source = '<button aria-label="Toggle Sidebar" title="Close"><span className="sr-only">Close</span></button>'
  assert.equal(checkImports(source, 'components/ui/sidebar.tsx').SC35, 3)
  assert.equal(checkImports('<button aria-label={label} title={label}><span className="sr-only">{closeLabel}</span></button>', 'components/ui/sheet.tsx').SC35, undefined)
  assert.equal(checkImports(source, 'app/dev/showcase-frame.tsx').SC35, undefined)
})

test('SC45: no bloom, blossom or petal in display strings or code (ADR 0007), the old app name included', () => {
  assert.equal(flowerWords("const label = t('stats.bloom.title')\nexport function cardBloomPercent() {}"), 2)
  assert.equal(flowerWords("'stats.title': 'Memory blossoms, each pink petal'\n<span data-bloom-row />"), 3)
  assert.equal(flowerWords("'app.name': 'StudyBloom'\n.bloom-card { color: red }"), 2)
})

test('SC45 keeps the identifiers of ADR 0007 item 9 and skips comments', () => {
  const kept = [
    "import x from '@memox/web'",
    "localStorage.getItem('studybloom.learn.lock'); window.__studybloomE2E = hook",
    "appId: 'com.studybloom', DB: 'studybloom.sqlite', key: 'studybloom:draft'",
    "'settings.appearance.appTheme.studybloom-bloom': 'Tím (Mặc định)'",
    "export const STUDYBLOOM_ID_NAMESPACE = 'x'",
    "font-family: 'StudyBloom Keys', var(--font-sans);",
    '// studybloom: cn from @/shared/lib/utils (SC4)',
    '/* the old memory bloom, renamed */ const level = 1',
    '// StudyBloom marks the wrong tail',
  ].join('\n')
  assert.equal(flowerWords(kept), 0)
})

test('SC45 reads the web source with tests, e2e, the app shell files and the edge functions', () => {
  assert.equal(inFlowerScope('apps/web/src/features/stats/domain/box-counts.ts'), true)
  assert.equal(inFlowerScope('apps/web/src/features/stats/domain/box-counts.test.ts'), true)
  assert.equal(inFlowerScope('apps/web/src/shared/styles/behaviour.css'), true)
  assert.equal(inFlowerScope('apps/web/e2e/pwa.spec.ts'), true)
  assert.equal(inFlowerScope('apps/web/index.html'), true)
  assert.equal(inFlowerScope('apps/web/android/app/src/main/res/values/strings.xml'), true)
  assert.equal(inFlowerScope('supabase/functions/push/core/messages.ts'), true)
  assert.equal(inFlowerScope('apps/web/src/routeTree.gen.ts'), false)
  assert.equal(inFlowerScope('scripts/check-ui.test.mjs'), false)
  assert.equal(inFlowerScope('docs/archive/old.md'), false)
})

test('compareCounts: a count above the baseline is fresh, below it is a stale baseline entry, new files start at 0', () => {
  const baseline = { SC23: { 'a.tsx': 2, 'b.tsx': 3 } }
  const current = { SC23: { 'a.tsx': 3, 'b.tsx': 1, 'c.tsx': 1 }, SC17: { 'd.tsx': 1 } }
  const { fresh, fixed } = compareCounts(current, baseline)
  assert.deepEqual(fresh.map(({ rule, path, count, allowed }) => [rule, path, count, allowed]), [['SC23', 'a.tsx', 3, 2], ['SC23', 'c.tsx', 1, 0], ['SC17', 'd.tsx', 1, 0]])
  assert.deepEqual(fixed.map(({ rule, path, count, allowed }) => [rule, path, count, allowed]), [['SC23', 'b.tsx', 1, 3]])
})

test('V4: DESIGN.md at most 120 lines, the ui skill one file of at most 90 lines', () => {
  assert.deepEqual(docLimitViolations({ designLines: 120, uiSkillFiles: [{ path: 'SKILL.md', lines: 90 }] }), [])
  assert.equal(docLimitViolations({ designLines: 121, uiSkillFiles: [{ path: 'SKILL.md', lines: 10 }] }).length, 1)
  assert.equal(docLimitViolations({ designLines: 50, uiSkillFiles: [{ path: 'SKILL.md', lines: 91 }] }).length, 1)
  assert.equal(docLimitViolations({ designLines: 50, uiSkillFiles: [{ path: 'SKILL.md', lines: 40 }, { path: 'extra.md', lines: 5 }] }).length, 1)
})

test('V5: a skill folder outside the allow list fails; the official shadcn skill is allowed (SC8)', () => {
  const found = { '.claude/skills': ['ui', 'defect-log', 'shadcn', 'ui-visual-audit'], '.agents/skills': ['ui', 'impeccable'] }
  const allowed = { '.claude/skills': ['ui', 'defect-log', 'shadcn'], '.agents/skills': ['ui'] }
  assert.deepEqual(skillDirViolations(found, allowed).map(({ path }) => path), ['.claude/skills/ui-visual-audit', '.agents/skills/impeccable'])
})

test('V6: links, root-relative paths in code spans and named skills must exist', () => {
  const exists = (path) => ['DESIGN.md', 'docs/runbooks/verify-screen.md', '.claude/skills/ui', 'apps/web/src/app'].includes(path)
  const text = [
    'Luật: [`DESIGN.md`](DESIGN.md), [runbook](docs/runbooks/verify-screen.md#cach-dung), [web](https://example.com).',
    'Cũ: [`ui-development.md`](docs/process/ui-development.md), `docs/process/art-direction.md`, `apps/web/src/app/`.',
    'Mẫu: `docs/process/ui-exemplars/<loại>/`, `features/<x>/ui`.',
    'Dùng skill `ui`, skill `old-ui-development`.',
  ].join('\n')
  assert.deepEqual(brokenRefs('AGENTS.md', text, exists).map(({ ref }) => ref), ['docs/process/ui-development.md', 'docs/process/art-direction.md', 'old-ui-development'])
})

test('V6 resolves a link from the folder of the file that holds it', () => {
  const exists = (path) => path === 'DESIGN.md'
  assert.deepEqual(brokenRefs('.claude/agents/ui-developer.md', 'See [design](../../DESIGN.md) and [gone](../../NOPE.md).', exists).map(({ ref }) => ref), ['../../NOPE.md'])
})

test('SC46: data-free-name only on one data expression, never on literal text or t() (Reviewer 24.2l)', () => {
  const ok = [
    '<h1 data-free-name="" className="type-title">{org.name}</h1>',
    '<span data-free-name="">\n  {row.displayName ?? row.email}\n</span>',
    '<dd data-free-name={item.freeName ? \'\' : undefined} className="type-item">{item.value}</dd>',
    '<h2 data-free-name="">{name({ id })}</h2>',
  ]
  for (const source of ok) assert.equal(tsx(source).SC46, undefined, source)
  const bad = [
    '<h1 data-free-name="">Lịch sử thao tác</h1>',
    "<h1 data-free-name=\"\">{t('admin.audit.title')}</h1>",
    '<h1 data-free-name="">{\'Sao Mai\'}</h1>',
    '<h1 data-free-name="">{first} {last}</h1>',
    '<h1 data-free-name="">Thầy {name}</h1>',
  ]
  for (const source of bad) assert.equal(tsx(source).SC46, 1, source)
})

const quantityReport = (over = {}) => ({ unknown: [], stale: [], vars: [], labels: [], drift: [], ...over })
const driftOf = (pending) => ({
  group: 'exam-attempt · progress',
  ids: ['home.next.exam.bar', 'home.exam.running'],
  problems: [{ kind: 'measure', detail: { 'answered-questions': ['home.next.exam.bar'], 'current-question': ['home.exam.running'] } }],
  ...(pending === undefined ? {} : { pending }),
})

test('Q1: a new quantity key outside the catalogue and a drift group are reported; they fail only in block mode', () => {
  const report = quantityReport({ unknown: ['home.new.ratio'], drift: [driftOf()] })
  const warn = quantityFindings(report, 'warn')
  assert.deepEqual(warn.lines, [
    'home.new.ratio: shows a quantity but is not in scripts/quantity-catalogue.mjs',
    'exam-attempt · progress: one idea shown by answered-questions and current-question (home.next.exam.bar, home.exam.running)',
  ])
  assert.equal(warn.fail, false)
  assert.equal(quantityFindings(report, 'block').fail, true)
})

test('Q1: one label on two formulas is reported', () => {
  const found = quantityFindings(quantityReport({ labels: [{ id: 'home.studying.learned', message: 'says "Đã thuộc", the label of deck · learned-share, but measures deck · progress' }] }), 'block')
  assert.deepEqual(found.lines, ['home.studying.learned: says "Đã thuộc", the label of deck · learned-share, but measures deck · progress'])
  assert.equal(found.fail, true)
})

// M24 review R2 (Reviewer 2026-12-11): a primary or percent-format problem failed lint while check-ui printed no line and "0 quantity problem(s)".
test('Q1: a hand-written percent and a wrong main number print their key and reason, and the count says so', () => {
  const report = quantityReport({
    format: [{ id: 'home.new.percent', message: 'vi writes the percent sign by hand ("{percent} %"); use {name, number, ::percent scale/0.01}' }],
    primary: [{ id: 'deck.tile.progress', message: 'draws the main number of deck but measures deck-progress (base x); PRIMARY says deck-learned-percent (every screen shows one number per object)' }],
  })
  const found = quantityFindings(report)
  assert.deepEqual(found.lines, [
    'deck.tile.progress: draws the main number of deck but measures deck-progress (base x); PRIMARY says deck-learned-percent (every screen shows one number per object)',
    'home.new.percent: vi writes the percent sign by hand ("{percent} %"); use {name, number, ::percent scale/0.01}',
  ])
  assert.equal(found.fail, true)
})

test('Q1: a drift group waiting for the owner (PENDING) is neither printed nor failing', () => {
  const found = quantityFindings(quantityReport({ drift: [driftOf('owner decides')] }), 'block')
  assert.deepEqual(found, { lines: [], fail: false })
})

// M24 guards block (Lead 2026-12-11): the Lead set the thresholds from the spread (the owner let the Lead settle them, 2026-12-11), and the guard
// blocks once the count is 0. A quantity key out of line now fails lint (exit 1), not only a printed warning.
test('Q1 blocks: a quantity key out of line fails the check in the default mode (M24, guards block)', () => {
  assert.equal(QUANTITY_GUARD, 'block')
  const found = quantityFindings(quantityReport({ unknown: ['home.new.percent'] }))
  assert.deepEqual(found.lines, ['home.new.percent: shows a quantity but is not in scripts/quantity-catalogue.mjs'])
  assert.equal(found.fail, true)
  assert.deepEqual(quantityFindings(quantityReport()), { lines: [], fail: false })
})

// P4 (owner 2026-12-11, DESIGN.md "Màu nhận ra trụ cột"): a pillar colour names its pillar, so a deck cover is always the vocab paper. The home page
// turned the covers through the exam, story, class and award papers (COVER_TONES), and every deck screen picked one from the deck id (deckCoverTone).
test('SC47: an object paints only its pillar, and no screen hands a deck cover another tone', async () => {
  const { objectPillarViolations, OBJECT_PILLARS } = await import('./check-ui.mjs')
  assert.equal(OBJECT_PILLARS['apps/web/src/shared/ui/objects/deck-cover.tsx'], 'vocab')
  const cover = 'apps/web/src/shared/ui/objects/deck-cover.tsx'
  const files = [
    { path: cover, text: "const STACK = { vocab: 'deck-stack-vocab', exam: 'deck-stack-exam' }\nconst INK = 'text-pillar-vocab-foreground'" },
    { path: 'apps/web/src/features/home/ui/home-learning-blocks.tsx', text: '<DeckCover pair="EN → VI" tone={COVER_TONES[i]} word="x" />\n<DeckCoverThumb\n  tone="exam" />' },
    { path: 'apps/web/src/features/decks/ui/deck-tile.tsx', text: '<DeckCover pair="EN → VI" word="x" />\n<DeckCoverCaption tone="exam" />' },
    // A `>` inside an expression does not end the tag (deck-tile.tsx: more={more.length > 0 ? … : undefined} before tone=).
    { path: 'apps/web/src/features/decks/ui/deck-detail-view.tsx', text: '<DeckCover\n  more={more.length > 0 ? more : undefined}\n  tone={deckCoverTone(deck.id)}\n/>' },
  ]
  assert.deepEqual(objectPillarViolations(files).map(({ path, message }) => `${path}: ${message.split(':')[0]}`), [
    `${cover}: paints deck-stack-exam`,
    'apps/web/src/features/home/ui/home-learning-blocks.tsx: hands <DeckCover> a tone',
    'apps/web/src/features/home/ui/home-learning-blocks.tsx: hands <DeckCoverThumb> a tone',
    'apps/web/src/features/decks/ui/deck-detail-view.tsx: hands <DeckCover> a tone',
  ])
  assert.deepEqual(objectPillarViolations([{ path: cover, text: "const STACK = 'deck-stack-vocab'\nconst INK = 'text-pillar-vocab-foreground'" }]), [])
})

test('SC47: a story cover is the story paper, and no screen hands <StoryBook> a tone (M24 P4 part 5)', async () => {
  const { objectPillarViolations, OBJECT_PILLARS } = await import('./check-ui.mjs')
  const book = 'apps/web/src/shared/ui/objects/story-book.tsx'
  assert.equal(OBJECT_PILLARS[book], 'story')
  const files = [
    { path: book, text: "const TONE = { story: 'bg-pillar-story', exam: 'bg-pillar-exam' }" },
    { path: 'apps/web/src/features/stories/ui/story-shelf.tsx', text: '<StoryBook\n  title={story.title}\n  tone={story.tone}\n/>\n<StoryBookCaption title="t" />' },
  ]
  assert.deepEqual(objectPillarViolations(files).map(({ path, message }) => `${path}: ${message.split(':')[0]}`), [
    `${book}: paints pillar-exam`,
    'apps/web/src/features/stories/ui/story-shelf.tsx: hands <StoryBook> a tone',
  ])
  assert.match(objectPillarViolations(files)[1].message, /fixed \(story,/)
  // The reading bar under a cover is the story pillar too: allowed.
  assert.deepEqual(objectPillarViolations([{ path: book, text: "'bg-pillar-story'\n<Progress tone=\"story\" />" }]), [])
})

test('SC47: a class object is mint and an exam sheet is sky, whatever screen holds it (M24 P4 part 5, README:58)', async () => {
  const { objectPillarViolations, OBJECT_PILLARS } = await import('./check-ui.mjs')
  assert.equal(OBJECT_PILLARS['apps/web/src/shared/ui/objects/class-ticket.tsx'], 'class')
  assert.equal(OBJECT_PILLARS['apps/web/src/features/classes/ui/class-mark-tile.tsx'], 'class')
  assert.equal(OBJECT_PILLARS['apps/web/src/features/classes/ui/assignment-due.tsx'], 'class')
  assert.equal(OBJECT_PILLARS['apps/web/src/shared/ui/objects/exam-paper.tsx'], 'exam')
  assert.equal(OBJECT_PILLARS['apps/web/src/features/exams/ui/exam-format-sheets.tsx'], 'exam')
  const files = [
    { path: 'apps/web/src/features/classes/ui/my-classes-view.tsx', text: '<AssignmentDateTile at={row.tileAt} tone={row.tone} />\n<ClassTicket code="2A"\n  tone={ticket.tone} />' },
    { path: 'apps/web/src/features/classes/ui/teaching-classes-view.tsx', text: '<ClassMarkTile size="sm" mark={row.mark} tone={row.tone} />' },
    { path: 'apps/web/src/features/exams/ui/exam-hub-view.tsx', text: "<ExamListRow item={item} tone={kind === 'test' ? 'exam' : 'class'} />\n<MiniSheet tone=\"class\" />\n<ExamRowContent tone=\"award\" title=\"t\" />" },
    { path: 'apps/web/src/shared/ui/objects/exam-paper.tsx', text: "const TILE = { exam: 'bg-pillar-exam', class: 'bg-pillar-class' }" },
  ]
  assert.deepEqual(objectPillarViolations(files).map(({ path, message }) => `${path.split('/').pop()}: ${message.split(':')[0]}`), [
    'my-classes-view.tsx: hands <ClassTicket> a tone',
    'my-classes-view.tsx: hands <AssignmentDateTile> a tone',
    'teaching-classes-view.tsx: hands <ClassMarkTile> a tone',
    'exam-hub-view.tsx: hands <MiniSheet> a tone',
    'exam-hub-view.tsx: hands <ExamRowContent> a tone',
    'exam-hub-view.tsx: hands <ExamListRow> a tone',
    'exam-paper.tsx: paints pillar-class',
  ])
})

// M24 review R1 (Reviewer 2026-12-11): the Today page's deck rows (S06) still turned their first-letter tile through six pillars by index; the P4
// scan missed it because the rule read only the object files. A constant array of two or more pillars picked by `% NAME.length` is now red anywhere.
test('SC47: an array of pillars picked in turn by index is red in any file, and the Today deck row is vocab', async () => {
  const { objectPillarViolations, OBJECT_PILLARS } = await import('./check-ui.mjs')
  assert.equal(OBJECT_PILLARS['apps/web/src/features/study/ui/today-deck-row.tsx'], 'vocab')
  assert.equal(OBJECT_PILLARS['apps/web/src/features/study/ui/session-complete.tsx'], 'vocab')
  assert.equal(OBJECT_PILLARS['apps/web/src/features/review/ui/review-game-picker.tsx'], 'vocab')
  const rotating = [
    { path: 'apps/web/src/features/study/ui/today-deck-row.tsx', text: "const TILE_TONES = [\n  'bg-pillar-exam text-pillar-exam-foreground',\n  'bg-pillar-vocab text-pillar-vocab-foreground',\n] as const\n<span className={TILE_TONES[index % TILE_TONES.length]} />" },
    { path: 'apps/web/src/features/classes/screens/my-classes-model.ts', text: "const CLASS_TONES: readonly PillarTone[] = ['class', 'exam', 'story']\nreturn CLASS_TONES[i % CLASS_TONES.length]" },
  ]
  assert.deepEqual(objectPillarViolations(rotating).map(({ path, message }) => `${path.split('/').pop()}: ${message.split(':')[0]}`), [
    'today-deck-row.tsx: paints pillar-exam',
    'today-deck-row.tsx: paints pillar-exam',
    'today-deck-row.tsx: turns TILE_TONES (exam, vocab) by index',
    'my-classes-model.ts: turns CLASS_TONES (class, exam, story) by index',
  ])
  // One pillar, or a lookup table read by name (not by index), is not a rotation.
  const fine = [
    { path: 'apps/web/src/features/x/ui/a.tsx', text: "const TONES = ['bg-pillar-vocab']\nTONES[i % TONES.length]" },
    { path: 'apps/web/src/components/ui/progress.tsx', text: "const TONE = { vocab: 'bg-pillar-vocab', story: 'bg-pillar-story' }\nTONE[tone]" },
    { path: 'apps/web/src/features/x/ui/b.tsx', text: "const KINDS = ['exam', 'story']\nKINDS.map((kind) => kind)" },
  ]
  assert.deepEqual(objectPillarViolations(fine), [])
})

// M24 badge pillar (Lead 2026-12-11): the deck chip on the study card was <Badge variant="exam">, a pillar colour through a variant that SC47 did not
// read; and the rotation rule read only `% NAME.length`, not `% 6` or `.at(i % n)` (Reviewer 2026-12-11).
test('SC47: a variant or tone of another pillar in an object file is red, and every way of taking pillars in turn by index is red', async () => {
  const { objectPillarViolations, pillarRotations, OBJECT_PILLARS } = await import('./check-ui.mjs')
  const card = 'apps/web/src/shared/ui/objects/study-card.tsx'
  assert.equal(OBJECT_PILLARS[card], 'vocab')
  const files = [{ path: card, text: '<Badge variant="exam" title={children}>\n<Badge variant=\'vocab\'>\n<Progress tone="story" />\n<Badge variant="secondary">' }]
  assert.deepEqual(objectPillarViolations(files).map(({ message }) => message.split(':')[0]), ['paints variant exam', 'paints tone story'])
  assert.deepEqual(objectPillarViolations([{ path: card, text: '<Badge variant="vocab">' }]), [])
  const array = "const TONES = ['bg-pillar-exam', 'bg-pillar-story']\n"
  assert.deepEqual(pillarRotations(`${array}TONES[index % 2]`).map(({ name }) => name), ['TONES'])
  assert.deepEqual(pillarRotations(`${array}TONES.at(index % n)`).map(({ name }) => name), ['TONES'])
  assert.deepEqual(pillarRotations(`${array}TONES[(i + 1) % TONES.length]`).map(({ name }) => name), ['TONES'])
  assert.deepEqual(pillarRotations(`${array}TONES[0]\nconst w = width % 2`), [])
})

test('SC47 on the repo: no object paints another pillar, no screen hands a deck cover a tone', async () => {
  const { repoObjectPillarViolations } = await import('./check-ui.mjs')
  assert.deepEqual(repoObjectPillarViolations(), [])
})

test('SC48: flex-wrap on a group of two action buttons or more is a ragged row on a phone; ActionGroup lays them out (M24 P8)', () => {
  const bad = [
    // The Học page's tools: three outline links in a wrapping row (2 + 1 on a 360 px phone).
    `const tool = buttonVariants({ variant: 'outline' })
     <div data-part="cl" className="flex flex-wrap gap-3">
       <AppLink to="/search" className={tool}>Tìm</AppLink>
       <AppLink to="/decks/import" className={tool}>Nhập</AppLink>
       <AppLink to="/decks/new" className={buttonVariants({ variant: 'outline' })}>Tạo</AppLink>
     </div>`,
    // Buttons under a condition and a custom action component still count.
    `<div className="flex flex-wrap items-center justify-center gap-3">
       <ActionButton action={primary} primary />
       {secondary === undefined ? null : <ActionButton action={secondary} primary={false} />}
     </div>`,
    `<div className={cn('flex flex-wrap gap-3', className)}><Button>A</Button><Button variant="outline">B</Button></div>`,
    // Buttons made by .map() are a group of actions too (M24 R2: the chapter editor's five "add a block" buttons broke 2 + 2 + 1).
    `<div className="flex flex-wrap gap-2">{BLOCK_KINDS.map((kind) => <Button key={kind} variant="outline" size="sm" onClick={() => onAdd(kind)}>{kind}</Button>)}</div>`,
    `<div role="group" className="flex flex-wrap gap-2">{QUICK.map((more) => <Button key={more} variant="outline" size="sm">{more}</Button>)}{debit ? <Button variant="outline" size="sm">Tất cả</Button> : null}</div>`,
    // A screen's own button links (Hôm nay: "Ôn tất cả", "Học thẻ mới").
    `<div className="flex flex-wrap items-center gap-3 max-md:*:grow">{review === null ? null : <AllLink action={review} primary />}{learn === null ? null : <AllLink action={learn} />}</div>`,
  ]
  for (const source of bad) assert.equal(tsx(source).SC48, 1, source)
  const ok = [
    // Chips and filters wrap freely.
    `<div className="flex flex-wrap gap-2">{tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}<Badge>x</Badge><Badge>y</Badge></div>`,
    `<div className="flex flex-wrap gap-2"><ToggleGroupItem value="a">A</ToggleGroupItem><ToggleGroupItem value="b">B</ToggleGroupItem></div>`,
    // One button in a wrapping row with text, a heading row with a menu button.
    `<div className="flex flex-wrap items-center gap-3"><h1>Tên</h1><p>bộ</p><Button size="icon">⋯</Button></div>`,
    // Plain text links in a wrapping row are not buttons.
    `<div className="flex flex-wrap gap-4"><AppLink to="/help">Trợ giúp</AppLink><Link to="/terms">Điều khoản</Link></div>`,
    // Buttons nested deeper are not children of the wrapping element.
    `<div className="flex flex-wrap gap-3"><div><Button>A</Button><Button>B</Button></div><p>x</p></div>`,
    // Chips made by .map() wrap freely; an icon button is a tool of a bar.
    `<div className="flex flex-wrap gap-2">{tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}</div>`,
    `<div className="flex flex-wrap items-center gap-2"><Button variant="quiet" size="icon" aria-label="Đóng"><X /></Button><p>3 đã chọn</p><Button variant="ghost">Chọn hết</Button></div>`,
    // The group itself.
    `<ActionGroup><Button>A</Button><Button>B</Button></ActionGroup>`,
    `<div className="flex gap-3"><Button>A</Button><Button>B</Button></div>`,
  ]
  for (const source of ok) assert.equal(tsx(source).SC48, undefined, source)
})

// No comments in apps/web/src (owner 2026-12-11, ADR 0010): check-ui runs the check of scripts/strip-comments.mjs, so `pnpm lint` fails on one.
test('SC49: a comment in apps/web/src is red, a comment that does something is not, and the repo has none', async () => {
  const { commentProblems } = await import('./check-ui.mjs')
  const files = [
    { path: 'apps/web/src/features/x/ui/a.tsx', text: '// why\nexport const A = () => <b>{/* note */}</b>\n' },
    { path: 'apps/web/src/features/x/ui/a.test.ts', text: '// @vitest-environment jsdom\n// eslint-disable-next-line no-console\nconsole.log(1)\n' },
    { path: 'apps/web/src/index.css', text: '.a { color: red; } /* why */\n' },
  ]
  assert.deepEqual(commentProblems(files).map(({ rule, path, message }) => `${rule} ${path.split('/').pop()} ${message.split(':')[0]}`), [
    'SC49 a.tsx line 1',
    'SC49 a.tsx line 2',
    'SC49 index.css line 1',
  ])
  assert.deepEqual(commentProblems(), [])
})

test('SC50: no raised SectionSurface inside another raised SectionSurface, unless isolated by data-preview-frame', () => {
  const bad = [
    '<SectionSurface><SectionSurface>inner</SectionSurface></SectionSurface>',
    '<SectionSurface surface="raised"><div className="flex flex-col gap-3"><SectionSurface density="compact">inner</SectionSurface></div></SectionSurface>',
    "<SectionSurface id={row.id} surface={'raised'}><SectionSurface surface={`raised`}>inner</SectionSurface></SectionSurface>",
  ]
  for (const source of bad) assert.equal(tsx(source).SC50, 1, source)
  assert.equal(tsx('<SectionSurface><SectionSurface><SectionSurface>deep</SectionSurface></SectionSurface></SectionSurface>').SC50, 2)

  const ok = [
    '<div className="grid gap-4"><SectionSurface>a</SectionSurface><SectionSurface surface="raised">b</SectionSurface></div>',
    '<SectionSurface><SectionSurface id={a === 1 ? "x" : "y"} surface="outlined">sub</SectionSurface><SectionSurface surface="plain">text</SectionSurface></SectionSurface>',
    '<SectionSurface surface="tray"><SectionSurface>card</SectionSurface></SectionSurface>',
    '<SectionSurface><div data-preview-frame=""><SectionSurface>preview</SectionSurface></div></SectionSurface>',
  ]
  for (const source of ok) assert.equal(tsx(source).SC50, undefined, source)
})
