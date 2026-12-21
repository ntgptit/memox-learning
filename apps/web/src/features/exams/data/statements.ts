import { defineStatement } from '@/infrastructure/powersync/sql-statement'

import deleteExamAttemptSql from './sql/delete-exam-attempt.sql?raw'
import deleteExamAttemptAnswersSql from './sql/delete-exam-attempt-answers.sql?raw'
import deleteExamMarkSql from './sql/delete-exam-mark.sql?raw'
import insertExamAttemptSql from './sql/insert-exam-attempt.sql?raw'
import insertExamAttemptAnswerSql from './sql/insert-exam-attempt-answer.sql?raw'
import selectRunningExamAttemptSql from './sql/select-running-exam-attempt.sql?raw'
import insertExamMarkSql from './sql/insert-exam-mark.sql?raw'
import insertExamResultSql from './sql/insert-exam-result.sql?raw'
import selectDownloadedExamVersionsSql from './sql/select-downloaded-exam-versions.sql?raw'
import selectExamAttemptAnswersSql from './sql/select-exam-attempt-answers.sql?raw'
import selectExamAttemptsSql from './sql/select-exam-attempts.sql?raw'
import selectExamContentSql from './sql/select-exam-content.sql?raw'
import selectExamDownloadSizeSql from './sql/select-exam-download-size.sql?raw'
import selectExamFormatsSql from './sql/select-exam-formats.sql?raw'
import selectExamMarksSql from './sql/select-exam-marks.sql?raw'
import selectExamScoringBandsSql from './sql/select-exam-scoring-bands.sql?raw'
import selectExamScoringScalesSql from './sql/select-exam-scoring-scales.sql?raw'
import selectExamVersionIndexSql from './sql/select-exam-version-index.sql?raw'
import selectExamVersionsSql from './sql/select-exam-versions.sql?raw'
import selectExamVocabularyDecksSql from './sql/select-exam-vocabulary-decks.sql?raw'
import updateExamAttemptActivitySql from './sql/update-exam-attempt-activity.sql?raw'
import updateExamAttemptAnswerSql from './sql/update-exam-attempt-answer.sql?raw'
import updateExamAttemptCloseSql from './sql/update-exam-attempt-close.sql?raw'
import updateExamAttemptDeadlineSql from './sql/update-exam-attempt-deadline.sql?raw'
import updateExamAttemptActiveTimeSql from './sql/update-exam-attempt-active-time.sql?raw'
import updateExamAttemptResumeSql from './sql/update-exam-attempt-resume.sql?raw'
import updateExamMarkSql from './sql/update-exam-mark.sql?raw'
import selectExamMistakeVaultSql from './sql/select-exam-mistake-vault.sql?raw'
import insertExamMistakeVaultSql from './sql/insert-exam-mistake-vault.sql?raw'
import updateExamMistakeReviewSql from './sql/update-exam-mistake-review.sql?raw'
import deleteExamMistakeVaultSql from './sql/delete-exam-mistake-vault.sql?raw'
import selectExamTargetsSql from './sql/select-exam-targets.sql?raw'
import insertExamTargetSql from './sql/insert-exam-target.sql?raw'
import updateExamTargetSql from './sql/update-exam-target.sql?raw'
import deleteExamTargetSql from './sql/delete-exam-target.sql?raw'
import selectExamVocabularyWordsSql from './sql/select-exam-vocabulary-words.sql?raw'

export const deleteExamAttempt = defineStatement(deleteExamAttemptSql)
export const deleteExamAttemptAnswers = defineStatement(deleteExamAttemptAnswersSql)
export const deleteExamMark = defineStatement(deleteExamMarkSql)
export const insertExamAttempt = defineStatement(insertExamAttemptSql)
export const insertExamAttemptAnswer = defineStatement(insertExamAttemptAnswerSql)
export const selectRunningExamAttempt = defineStatement(selectRunningExamAttemptSql)
export const insertExamMark = defineStatement(insertExamMarkSql)
export const insertExamResult = defineStatement(insertExamResultSql)
export const selectDownloadedExamVersions = defineStatement(selectDownloadedExamVersionsSql)
export const selectExamAttemptAnswers = defineStatement(selectExamAttemptAnswersSql)
export const selectExamAttempts = defineStatement(selectExamAttemptsSql)
export const selectExamContent = defineStatement(selectExamContentSql)
export const selectExamDownloadSize = defineStatement(selectExamDownloadSizeSql)
export const selectExamFormats = defineStatement(selectExamFormatsSql)
export const selectExamMarks = defineStatement(selectExamMarksSql)
export const selectExamScoringBands = defineStatement(selectExamScoringBandsSql)
export const selectExamScoringScales = defineStatement(selectExamScoringScalesSql)
export const selectExamVersionIndex = defineStatement(selectExamVersionIndexSql)
export const selectExamVersions = defineStatement(selectExamVersionsSql)
export const selectExamVocabularyDecks = defineStatement(selectExamVocabularyDecksSql)
export const updateExamAttemptActivity = defineStatement(updateExamAttemptActivitySql)
export const updateExamAttemptAnswer = defineStatement(updateExamAttemptAnswerSql)
export const updateExamAttemptClose = defineStatement(updateExamAttemptCloseSql)
export const updateExamAttemptDeadline = defineStatement(updateExamAttemptDeadlineSql)
export const updateExamAttemptActiveTime = defineStatement(updateExamAttemptActiveTimeSql)
export const updateExamAttemptResume = defineStatement(updateExamAttemptResumeSql)
export const updateExamMark = defineStatement(updateExamMarkSql)
export const selectExamMistakeVault = defineStatement(selectExamMistakeVaultSql)
export const insertExamMistakeVault = defineStatement(insertExamMistakeVaultSql)
export const updateExamMistakeReview = defineStatement(updateExamMistakeReviewSql)
export const deleteExamMistakeVault = defineStatement(deleteExamMistakeVaultSql)
export const selectExamTargets = defineStatement(selectExamTargetsSql)
export const insertExamTarget = defineStatement(insertExamTargetSql)
export const updateExamTarget = defineStatement(updateExamTargetSql)
export const deleteExamTarget = defineStatement(deleteExamTargetSql)
export const selectExamVocabularyWords = defineStatement(selectExamVocabularyWordsSql)
