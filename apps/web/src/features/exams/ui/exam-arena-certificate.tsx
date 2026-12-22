import { AwardIcon, CheckIcon, CopyIcon, DownloadIcon } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { ActionGroup, SectionSurface } from '@/shared/ui'

import { buildArenaCertificateSvg, type ArenaCertificateData } from '../domain/exam-arena'

export interface ExamArenaCertificateProps {
  certificate: ArenaCertificateData
}

const REVOKE_DELAY_MS = 1000

export function ExamArenaCertificate({ certificate }: ExamArenaCertificateProps) {
  const t = useT()
  const [copied, setCopied] = useState(false)

  const holder = certificate.holderName ?? t('exam.arena.anonymousName')
  const rankLine = t('exam.arena.certRank', { rank: certificate.rank, total: certificate.participantCount })
  const scoreLine = t('exam.arena.certScore', { score: certificate.totalScore, max: certificate.maxScore, percent: certificate.scorePercent })
  const topBand =
    certificate.participantCount <= 1
      ? `#${certificate.rank}/${certificate.participantCount}`
      : certificate.percentile.percentile >= 100
        ? t('exam.arena.leaderLabel')
        : t('exam.arena.topBand', { percent: certificate.percentile.topPercent })
  const standingSubline =
    certificate.participantCount <= 1 || certificate.percentile.percentile >= 100
      ? t('exam.arena.leaderLabel')
      : t('exam.arena.higherThan', { percent: certificate.percentile.percentile })
  const issuedLine = t('exam.arena.certIssued', { date: certificate.issuedOn })
  const brand = t('exam.arena.certBrand')
  const eventTitle = certificate.eventTitle.replace(/ · /g, '\u00a0· ')
  const scoreLabel = t('exam.arena.certScoreLabel')
  const rankLabel = t('exam.arena.certRankLabel')

  const handleDownload = () => {
    const svg = buildArenaCertificateSvg(certificate, {
      holder,
      rankLabel,
      scoreLabel,
      topBand,
      issued: issuedLine,
      brand,
    })
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `memox-arena-${certificate.issuedOn}.svg`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS)
  }

  const handleCopy = async () => {
    const summaryText = `${certificate.eventTitle} (${certificate.examTitle}) — ${holder} · ${scoreLine} · ${rankLine} · ${topBand}`
    if (typeof navigator !== 'undefined' && navigator.clipboard !== undefined) {
      try {
        await navigator.clipboard.writeText(summaryText)
      } catch {
        return
      }
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <SectionSurface as="section" aria-labelledby="arena-certificate-heading" className="flex min-w-0 flex-col gap-5 p-4 sm:p-5 md:p-6">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-pillar-award text-pillar-award-foreground">
          <AwardIcon className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id="arena-certificate-heading" className="type-item text-foreground md:type-heading">
            {t('exam.arena.certTitle')}
          </h2>
          <p className="type-meta text-muted-foreground">{issuedLine}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-border bg-surface-tint p-5 md:p-6">
        <div className="h-2 w-full rounded-full bg-primary" aria-hidden="true" />
        <div className="mt-5 flex min-w-0 flex-col gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="type-label text-link">{glueLastWord(brand)}</span>
            <p data-free-name="" className="min-w-0 break-keep text-balance type-title text-foreground">{eventTitle}</p>
            <p data-free-name="" className="min-w-0 break-keep type-meta text-muted-foreground">{certificate.examTitle}</p>
          </div>
          {certificate.holderName === null ? (
            <p className="type-heading text-foreground">{holder}</p>
          ) : (
            <p data-free-name="" className="min-w-0 break-keep type-heading text-foreground">{certificate.holderName}</p>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-4">
              <span className="block type-meta text-muted-foreground">{scoreLabel}</span>
              <span className="mt-1 block type-heading text-foreground tabular-nums">
                {certificate.totalScore}/{certificate.maxScore}
              </span>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <span className="block type-meta text-muted-foreground">{rankLabel}</span>
              <span className="mt-1 block type-heading text-foreground tabular-nums">
                #{certificate.rank}/{certificate.participantCount}
              </span>
            </div>
            <div className="rounded-2xl bg-pillar-award p-4 text-pillar-award-foreground">
              <span className="block type-meta text-pillar-award-foreground">{standingSubline}</span>
              <span className="mt-1 block type-heading tabular-nums">{topBand}</span>
            </div>
          </div>
        </div>
      </div>

      <ActionGroup>
        <Button variant="outline" onClick={handleDownload}>
          <DownloadIcon data-icon="inline-start" aria-hidden="true" />
          {t('exam.arena.certDownload')}
        </Button>
        <Button variant="secondary" onClick={() => void handleCopy()}>
          {copied ? <CheckIcon data-icon="inline-start" aria-hidden="true" /> : <CopyIcon data-icon="inline-start" aria-hidden="true" />}
          {copied ? t('exam.arena.certCopied') : t('exam.arena.certCopy')}
        </Button>
      </ActionGroup>
    </SectionSurface>
  )
}
