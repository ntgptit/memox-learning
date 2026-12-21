import { defineStatement } from '@/infrastructure/powersync/sql-statement';
import updatePairStatRepeatingMsSql from './sql/update-pair-stat-repeating-ms.sql?raw';
import updatePairStatLearningMsSql from './sql/update-pair-stat-learning-ms.sql?raw';
import updatePairStatWrongRepeatCountSql from './sql/update-pair-stat-wrong-repeat-count.sql?raw';
import updatePairStatRightRepeatCountSql from './sql/update-pair-stat-right-repeat-count.sql?raw';
import updatePairStatWrongCountSql from './sql/update-pair-stat-wrong-count.sql?raw';
import updatePairStatRightCountSql from './sql/update-pair-stat-right-count.sql?raw';
import selectDayCardStatusesInRangeSql from './sql/select-day-card-statuses-in-range.sql?raw';
import selectDayCountersInRangeSql from './sql/select-day-counters-in-range.sql?raw';
import selectStudyDayCardIdSql from './sql/select-study-day-card-id.sql?raw';
import selectStudyDayPairStatIdSql from './sql/select-study-day-pair-stat-id.sql?raw';
import selectStudyDayIdSql from './sql/select-study-day-id.sql?raw';
import selectDayTotalsSql from './sql/select-day-totals.sql?raw';
import selectCardCountsByProgressSql from './sql/select-card-counts-by-progress.sql?raw';
import selectExamScoreHistorySql from './sql/select-exam-score-history.sql?raw';

import insertStudyDayCardSql from './sql/insert-study-day-card.sql?raw';
import insertStudyDayPairStatSql from './sql/insert-study-day-pair-stat.sql?raw';
import insertStudyDaySql from './sql/insert-study-day.sql?raw';
import selectAnsweredDaysSql from './sql/select-answered-days.sql?raw';
import selectDayActivitySql from './sql/select-day-activity.sql?raw';
import selectDistinctCardsOfDaySql from './sql/select-distinct-cards-of-day.sql?raw';
import selectExamAttemptTimesSql from './sql/select-exam-attempt-times.sql?raw';
import selectLatestDaySummarySql from './sql/select-latest-day-summary.sql?raw';
import selectStatisticsLanguagePairsSql from './sql/select-statistics-language-pairs.sql?raw';
import updateStudyDayTotalMsSql from './sql/update-study-day-total-ms.sql?raw';

export const insertStudyDay = defineStatement(insertStudyDaySql);

export const updateStudyDayTotalMs = defineStatement(updateStudyDayTotalMsSql);

export const insertStudyDayPairStat = defineStatement(insertStudyDayPairStatSql);

export const insertStudyDayCard = defineStatement(insertStudyDayCardSql);

export type DayCountsRow = Readonly<{
  day: string;
  right_count: number;
  wrong_count: number;
  right_repeat_count: number;
  wrong_repeat_count: number;
  learning_ms: number;
  repeating_ms: number;
}>;

export type DayCardCountRow = Readonly<{ day: string; status: string; card_count: number }>;

export const selectLatestDaySummary = defineStatement<
  [],
  Readonly<{ day: string; total_ms: number; touched_card_count: number }>
>(selectLatestDaySummarySql);

export const selectAnsweredDays = defineStatement<[], Readonly<{ day: string }>>(selectAnsweredDaysSql);

export const selectDayActivity = defineStatement<[], Readonly<{ day: string; answers: number | null; study_ms: number | null }>>(selectDayActivitySql);

export const selectExamAttemptTimes = defineStatement<
  [],
  Readonly<{ started_at: string | null; last_activity_at: string | null; submitted_at: string | null }>
>(selectExamAttemptTimesSql);

export const selectStatisticsLanguagePairs = defineStatement(selectStatisticsLanguagePairsSql);

export type VocabularyTotalsRow = Readonly<{
  learned_card_count: number;
  learning_card_count: number;
  card_count: number;
  root_deck_count: number;
}>;

export const selectDayTotals = defineStatement(selectDayTotalsSql);

export const selectStudyDayId = defineStatement(selectStudyDayIdSql);

export const selectStudyDayPairStatId = defineStatement(selectStudyDayPairStatIdSql);

export const selectStudyDayCardId = defineStatement(selectStudyDayCardIdSql);

export const selectDayCountersInRange = defineStatement(selectDayCountersInRangeSql);

export const selectDayCardStatusesInRange = defineStatement(selectDayCardStatusesInRangeSql);

export const updatePairStatRightCount = defineStatement(updatePairStatRightCountSql);

export const updatePairStatWrongCount = defineStatement(updatePairStatWrongCountSql);

export const updatePairStatRightRepeatCount = defineStatement(updatePairStatRightRepeatCountSql);

export const updatePairStatWrongRepeatCount = defineStatement(updatePairStatWrongRepeatCountSql);

export const updatePairStatLearningMs = defineStatement(updatePairStatLearningMsSql);

export const updatePairStatRepeatingMs = defineStatement(updatePairStatRepeatingMsSql);

export const selectDistinctCardsOfDay = defineStatement<[string], Readonly<{ card_count: number }>>(selectDistinctCardsOfDaySql);

export const selectCardCountsByProgress = defineStatement<[], Readonly<{ percent: number; cards: number }>>(selectCardCountsByProgressSql);

export const selectExamScoreHistory = defineStatement<[number], Readonly<{ graded_at: string; total_score: number; max_score: number }>>(selectExamScoreHistorySql);
