import { defineStatement, type SqlValue } from '@/infrastructure/powersync/sql-statement';
import selectCardProgressForAnswerSql from './sql/select-card-progress-for-answer.sql?raw';
import selectQueueProgressOfDecksSql from './sql/select-queue-progress-of-decks.sql?raw';
import deleteCheckMarksOfDeckCardsSql from './sql/delete-check-marks-of-deck-cards.sql?raw';
import selectStartedCardIdsOfDecksSql from './sql/select-started-card-ids-of-decks.sql?raw';
import countStartedCardsOfDecksSql from './sql/count-started-cards-of-decks.sql?raw';
import deleteCheckMarksOfCardsSql from './sql/delete-check-marks-of-cards.sql?raw';
import deleteCompletedGamesOfCardsSql from './sql/delete-completed-games-of-cards.sql?raw';
import selectExcludedCardIdsSql from './sql/select-excluded-card-ids.sql?raw';
import updateProgressExcludedSql from './sql/update-progress-excluded.sql?raw';
import updateProgressRelearnSql from './sql/update-progress-relearn.sql?raw';
import updateProgressStatisticsResetSql from './sql/update-progress-statistics-reset.sql?raw';
import selectCardIdsOfDecksSql from './sql/select-card-ids-of-decks.sql?raw';
import selectBoxSettingsSql from './sql/select-box-settings.sql?raw';
import selectCardCheckMarkBySourceSql from './sql/select-card-check-mark-by-source.sql?raw';
import deleteCardCheckMarksBySourceSql from './sql/delete-card-check-marks-by-source.sql?raw';
import updateCardProgressAnswerSql from './sql/update-card-progress-answer.sql?raw';
import selectBoxAtPositionSql from './sql/select-box-at-position.sql?raw';
import selectNewCardBoxSql from './sql/select-new-card-box.sql?raw';
import selectHasCompletedSessionSql from './sql/select-has-completed-session.sql?raw';
import selectReminderDueCardsSql from './sql/select-reminder-due-cards.sql?raw';
import selectSmallestLearningIntervalSql from './sql/select-smallest-learning-interval.sql?raw';
import insertReminderReceiptSql from './sql/insert-reminder-receipt.sql?raw';
import selectLatestReminderSlotSql from './sql/select-latest-reminder-slot.sql?raw';

import deleteCardCompletedGamesSql from './sql/delete-card-completed-games.sql?raw';
import insertCardCheckMarkSql from './sql/insert-card-check-mark.sql?raw';
import insertCardProgressForgottenSql from './sql/insert-card-progress-forgotten.sql?raw';
import selectCardOwnerSql from './sql/select-card-owner.sql?raw';
import insertCardCompletedGameSql from './sql/insert-card-completed-game.sql?raw';
import updateSrsBoxIntervalSql from './sql/update-srs-box-interval.sql?raw';
import updateSrsBoxesWrongAnswerActionSql from './sql/update-srs-boxes-wrong-answer-action.sql?raw';

export const insertCardCompletedGame = defineStatement<[string, string, string, number, string]>(
  insertCardCompletedGameSql,
);

export const deleteCardCompletedGames = defineStatement(deleteCardCompletedGamesSql);

export const insertCardCheckMark = defineStatement(insertCardCheckMarkSql);

export type SrsBoxRow = Readonly<{
  id: string;
  position: number;
  review_interval_ms: number;
  progress_percent: number;
  wrong_answer_action: string | null;
}>;

export const updateSrsBoxInterval = defineStatement(updateSrsBoxIntervalSql);
export const updateSrsBoxesWrongAnswerAction = defineStatement(updateSrsBoxesWrongAnswerActionSql);

export const selectCardOwner = defineStatement(selectCardOwnerSql);
export const insertCardProgressForgotten = defineStatement(insertCardProgressForgottenSql);
export const selectNewCardBox = defineStatement(selectNewCardBoxSql);

export const selectBoxAtPosition = defineStatement(selectBoxAtPositionSql);

export const updateCardProgressAnswer = defineStatement(updateCardProgressAnswerSql);

export const deleteCardCheckMarksBySource = defineStatement(deleteCardCheckMarksBySourceSql);

export const selectCardCheckMarkBySource = defineStatement(selectCardCheckMarkBySourceSql);

export const selectBoxSettings = defineStatement(selectBoxSettingsSql);

export const selectCardIdsOfDecks = defineStatement(selectCardIdsOfDecksSql);

export const updateProgressStatisticsReset = defineStatement(updateProgressStatisticsResetSql);

export const updateProgressRelearn = defineStatement(updateProgressRelearnSql);

export const updateProgressExcluded = defineStatement(updateProgressExcludedSql);

export const deleteCompletedGamesOfCards = defineStatement(deleteCompletedGamesOfCardsSql);

export const deleteCheckMarksOfCards = defineStatement(deleteCheckMarksOfCardsSql);

export const countStartedCardsOfDecks = defineStatement(countStartedCardsOfDecksSql);

export const selectStartedCardIdsOfDecks = defineStatement(selectStartedCardIdsOfDecksSql);

export const deleteCheckMarksOfDeckCards = defineStatement(deleteCheckMarksOfDeckCardsSql);

export const selectQueueProgressOfDecks = defineStatement(selectQueueProgressOfDecksSql);

export const selectCardProgressForAnswer = defineStatement(selectCardProgressForAnswerSql);

export interface ReminderDueCardRow {
  root_id: string;
  first_name: string | null;
  second_name: string | null;
  position: number;
  review_interval_ms: number;
  is_excluded: number | null;
  last_answered_at: string;
}

export const selectReminderDueCards = defineStatement<[], ReminderDueCardRow>(selectReminderDueCardsSql);

export const selectSmallestLearningInterval = defineStatement<[], { smallest_ms: number | null }>(selectSmallestLearningIntervalSql);


export const selectHasCompletedSession = defineStatement<[], { has_completed: number }>(selectHasCompletedSessionSql);

export const selectExcludedCardIds = defineStatement<[SqlValue], { id: string }>(selectExcludedCardIdsSql);

export const insertReminderReceipt = defineStatement<[string, string | null, string, string, number | null, number | null, string | null, number | null, string | null], never>(insertReminderReceiptSql);

export const selectLatestReminderSlot = defineStatement<[string, number], { slot_at: number | null }>(selectLatestReminderSlotSql);
