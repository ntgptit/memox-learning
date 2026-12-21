export type ArenaStatus = 'scheduled' | 'live' | 'closed'

export type PercentileBand = 'top1' | 'top10' | 'top25' | 'top50' | 'rest'

export interface ArenaWindow {
  startsAt: string
  endsAt: string
}

export interface ArenaPhase {
  status: ArenaStatus
  msUntilStart: number
  msUntilEnd: number
}

export interface PercentileSummary {
  percentile: number
  topPercent: number
  band: PercentileBand
}

export interface ArenaCertificateInput {
  eventTitle: string
  examTitle: string
  displayName: string | null
  totalScore: number | null
  maxScore: number | null
  rank: number | null
  participantCount: number
  percentile: number | null
  submittedAt: string | null
}

export interface ArenaCertificateData {
  eventTitle: string
  examTitle: string
  holderName: string | null
  totalScore: number
  maxScore: number
  scorePercent: number
  rank: number
  participantCount: number
  percentile: PercentileSummary
  issuedOn: string
}

const BANDS: ReadonlyArray<readonly [number, PercentileBand]> = [
  [1, 'top1'],
  [10, 'top10'],
  [25, 'top25'],
  [50, 'top50'],
]

function timeOf(value: string): number {
  const time = Date.parse(value)
  if (Number.isNaN(time)) throw new RangeError(`not a time: ${value}`)
  return time
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10
}

export function arenaPhase(window: ArenaWindow, now: Date): ArenaPhase {
  const at = now.getTime()
  const start = timeOf(window.startsAt)
  const end = timeOf(window.endsAt)
  const status: ArenaStatus = at < start ? 'scheduled' : at < end ? 'live' : 'closed'
  return { status, msUntilStart: Math.max(0, start - at), msUntilEnd: Math.max(0, end - at) }
}

export function arenaPercentile(scores: readonly number[], score: number): number | null {
  if (scores.length === 0) return null
  const atMost = scores.filter((other) => other <= score).length
  return roundOne((100 * atMost) / scores.length)
}

export function arenaRank(scores: readonly number[], score: number): number {
  return 1 + scores.filter((other) => other > score).length
}

export function formatPercentileSummary(percentile: number | null): PercentileSummary | null {
  if (percentile === null || !Number.isFinite(percentile)) return null
  const clamped = Math.min(100, Math.max(0, percentile))
  const topPercent = Math.min(100, Math.max(1, Math.ceil(roundOne(100 - clamped))))
  const band = BANDS.find(([limit]) => topPercent <= limit)?.[1] ?? 'rest'
  return { percentile: roundOne(clamped), topPercent, band }
}

export function buildArenaCertificateData(input: ArenaCertificateInput): ArenaCertificateData | null {
  const { totalScore, maxScore, rank, submittedAt } = input
  if (totalScore === null || maxScore === null || rank === null || submittedAt === null || maxScore <= 0) return null
  const percentile = formatPercentileSummary(input.percentile)
  if (percentile === null) return null
  const name = input.displayName?.trim() ?? ''
  return {
    eventTitle: input.eventTitle,
    examTitle: input.examTitle,
    holderName: name === '' ? null : name,
    totalScore,
    maxScore,
    scorePercent: roundOne((100 * totalScore) / maxScore),
    rank,
    participantCount: Math.max(input.participantCount, rank),
    percentile,
    issuedOn: new Date(timeOf(submittedAt)).toISOString().slice(0, 10),
  }
}

export interface ArenaCandidateAttempt {
  attemptId: string
  examId: string
  versionId: string
  mode: 'practice' | 'mock'
  skill: string | null
  status: 'in_progress' | 'submitted' | 'expired'
  startedAt: string
  submittedAt: string | null
  receivedAt?: string | null
}

export interface ArenaEventTarget extends ArenaWindow {
  examId: string
  versionId: string
}

const ARENA_SUBMIT_GRACE_MS = 60_000
const ARENA_RECEIPT_GRACE_MS = 300_000

function subMillisecondOf(iso: string): number {
  const match = /\.(\d+)/.exec(iso)
  if (match === null) return 0
  return Number((match[1] ?? '').padEnd(6, '0').slice(3, 6))
}

function compareIsoTimestamp(a: string, b: string): number {
  return Date.parse(a) - Date.parse(b) || subMillisecondOf(a) - subMillisecondOf(b)
}

export function arenaAdmissibleAttempts<T extends ArenaCandidateAttempt>(attempts: readonly T[], event: ArenaEventTarget): T[] {
  const starts = Date.parse(event.startsAt)
  const ends = Date.parse(event.endsAt)
  const sittings = attempts
    .filter((attempt) => attempt.examId === event.examId && attempt.versionId === event.versionId && attempt.mode === 'mock' && attempt.skill === null)
    .filter((attempt) => {
      if (attempt.receivedAt === null || attempt.receivedAt === undefined) return false
      const received = Date.parse(attempt.receivedAt)
      return received >= starts && received <= ends + ARENA_RECEIPT_GRACE_MS
    })
    .toSorted((a, b) => compareIsoTimestamp(a.receivedAt!, b.receivedAt!) || a.attemptId.localeCompare(b.attemptId))
  const first = sittings[0]
  if (first === undefined || first.status === 'in_progress' || first.submittedAt === null) return []
  const started = Date.parse(first.startedAt)
  if (started < starts || started >= ends) return []
  return Date.parse(first.submittedAt) <= ends + ARENA_SUBMIT_GRACE_MS ? [first] : []
}

const CERT_EVENT_TITLE_MAX = 48
const CERT_HOLDER_NAME_MAX = 30

const CERT_PAPER = {
  bg: '#ffffff',
  tint: '#f8fafc',
  ink: '#0f172a',
  muted: '#475569',
  accent: '#2563eb',
  border: '#cbd5e1',
} as const

function escapeSvgXml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;')
}

function truncateSvgText(value: string, maxLength: number): string {
  const chars = [...value]
  if (chars.length <= maxLength) return value
  return `${chars.slice(0, maxLength - 1).join('')}…`
}

export interface ArenaCertificateSvgLabels {
  holder: string
  rankLabel: string
  scoreLabel: string
  topBand: string
  issued: string
  brand: string
}

export function buildArenaCertificateSvg(certificate: ArenaCertificateData, labels: ArenaCertificateSvgLabels): string {
  const { bg, tint, ink, muted, accent, border } = CERT_PAPER
  const safeEvent = truncateSvgText(certificate.eventTitle, CERT_EVENT_TITLE_MAX)
  const safeExam = truncateSvgText(certificate.examTitle, CERT_EVENT_TITLE_MAX)
  const safeHolder = truncateSvgText(labels.holder, CERT_HOLDER_NAME_MAX)
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 480" width="800" height="480" role="img">',
    `<rect width="800" height="480" rx="28" fill="${bg}" stroke="${border}" stroke-width="2"/>`,
    `<rect x="28" y="28" width="744" height="424" rx="20" fill="${tint}" stroke="${border}" stroke-width="1"/>`,
    `<rect x="56" y="56" width="688" height="8" rx="4" fill="${accent}"/>`,
    `<text x="56" y="106" font-family="system-ui, sans-serif" font-size="16" font-weight="600" fill="${accent}">${escapeSvgXml(labels.brand)}</text>`,
    `<text x="56" y="154" font-family="system-ui, sans-serif" font-size="30" font-weight="700" fill="${ink}">${escapeSvgXml(safeEvent)}</text>`,
    `<text x="56" y="188" font-family="system-ui, sans-serif" font-size="18" fill="${muted}">${escapeSvgXml(safeExam)}</text>`,
    `<text x="56" y="252" font-family="system-ui, sans-serif" font-size="28" font-weight="600" fill="${ink}">${escapeSvgXml(safeHolder)}</text>`,
    `<rect x="56" y="286" width="212" height="92" rx="16" fill="${bg}" stroke="${border}"/>`,
    `<text x="76" y="324" font-family="system-ui, sans-serif" font-size="14" fill="${muted}">${escapeSvgXml(labels.scoreLabel)}</text>`,
    `<text x="76" y="358" font-family="system-ui, sans-serif" font-size="22" font-weight="700" fill="${ink}">${escapeSvgXml(`${certificate.totalScore}/${certificate.maxScore}`)}</text>`,
    `<rect x="292" y="286" width="212" height="92" rx="16" fill="${bg}" stroke="${border}"/>`,
    `<text x="312" y="324" font-family="system-ui, sans-serif" font-size="14" fill="${muted}">${escapeSvgXml(labels.rankLabel)}</text>`,
    `<text x="312" y="358" font-family="system-ui, sans-serif" font-size="22" font-weight="700" fill="${ink}">${escapeSvgXml(`#${certificate.rank}/${certificate.participantCount}`)}</text>`,
    `<rect x="528" y="286" width="216" height="92" rx="16" fill="${accent}"/>`,
    `<text x="548" y="340" font-family="system-ui, sans-serif" font-size="24" font-weight="700" fill="${bg}">${escapeSvgXml(labels.topBand)}</text>`,
    `<text x="56" y="420" font-family="system-ui, sans-serif" font-size="14" fill="${muted}">${escapeSvgXml(labels.issued)}</text>`,
    '</svg>',
  ].join('')
}
