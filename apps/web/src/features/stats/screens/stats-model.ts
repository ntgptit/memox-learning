import type { StatsData } from '../data/stats-reader'
import type { ExamSummary } from '../domain/exam-summary'
import type { MasteryCounts } from '../domain/mastery-counts'
import { axisMax, bucketUnit, periodBuckets, periodChange, reviewAnswerCount, reviewQuality, studyMinutes, studyMs, sumTotals, type BucketUnit, type StatsPeriod } from '../domain/stats-period'

export interface StatsChartColumn {
  start: string
  end: string
  minutes: number
  last: boolean
}

export interface StatsModel {
  figures: {
    studyMs: number
    change: number | null
    reviews: number
    learned: number
    recall: number | null
  }
  chart: { unit: BucketUnit; from: string; columns: StatsChartColumn[]; top: number; empty: boolean }
  mastery: MasteryCounts | null
  streak: StatsData['streak']
  exams: ExamSummary | null
  pairs: { value: string; label: string }[]
}

const PAIR_VALUE = /^(\d+)-(\d+)$/

const valueOf = (pair: { lower: number; higher: number }) => `${pair.lower}-${pair.higher}`

export function pairValue(value: string): { lower: number; higher: number } | null {
  const match = PAIR_VALUE.exec(value)
  return match === null ? null : { lower: Number(match[1]), higher: Number(match[2]) }
}

export function statsModel(data: StatsData, period: StatsPeriod): StatsModel {
  const totals = sumTotals(data.series)
  const time = studyMs(totals)
  const buckets = periodBuckets(period, data.series)
  const columns = buckets.map((bucket, index) => ({ start: bucket.start, end: bucket.end, minutes: studyMinutes(bucket.totals), last: index === buckets.length - 1 }))
  const most = Math.max(0, ...columns.map((column) => column.minutes))
  return {
    figures: {
      studyMs: time,
      change: periodChange(time, studyMs(sumTotals(data.previous))),
      reviews: reviewAnswerCount(totals),
      learned: totals.learnedCards,
      recall: reviewQuality(totals),
    },
    chart: { unit: bucketUnit(period), from: data.series[0]?.day ?? '', columns, top: axisMax(most), empty: most === 0 },
    mastery: data.mastery.total === 0 ? null : data.mastery,
    streak: data.streak,
    exams: data.exams.count === 0 ? null : data.exams,
    pairs: data.pairs.length < 2 ? [] : data.pairs.map((pair) => ({ value: valueOf(pair), label: pair.label })),
  }
}
