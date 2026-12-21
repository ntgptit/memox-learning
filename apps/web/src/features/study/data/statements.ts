import insertCardProgressLearnedSql from './sql/insert-card-progress-learned.sql?raw';
import selectLearningCardSql from './sql/select-learning-card.sql?raw';
import type { StudySessionStatus } from '../domain/session-revision';
import { defineStatement, type SqlValue } from '@/infrastructure/powersync/sql-statement';
import updateStudySettingsWindowSizeSql from './sql/update-study-settings-window-size.sql?raw';
import updateStudySettingsShuffleSql from './sql/update-study-settings-shuffle.sql?raw';
import selectOpenNewLearningSessionIdsSql from './sql/select-open-new-learning-session-ids.sql?raw';
import selectSessionSidesOfCardsSql from './sql/select-session-sides-of-cards.sql?raw';
import selectDecksOfCardsSql from './sql/select-decks-of-cards.sql?raw';
import selectGuessExtrasOfDecksSql from './sql/select-guess-extras-of-decks.sql?raw';
import updateStudyGameEnabledSql from './sql/update-study-game-enabled.sql?raw';
import countOtherEnabledGamesSql from './sql/count-other-enabled-games.sql?raw';
import selectStudyGameSettingByCodeSql from './sql/select-study-game-setting-by-code.sql?raw';
import countStudyGameSettingsSql from './sql/count-study-game-settings.sql?raw';
import selectStudySettingsIdSql from './sql/select-study-settings-id.sql?raw';
import selectStudySessionVersionSql from './sql/select-study-session-version.sql?raw';
import deleteStudySessionSql from './sql/delete-study-session.sql?raw';
import updateStudySessionCompletedSql from './sql/update-study-session-completed.sql?raw';
import updateStudySessionStateSql from './sql/update-study-session-state.sql?raw';
import insertStudySessionSql from './sql/insert-study-session.sql?raw';
import selectOpenStudySessionSql from './sql/select-open-study-session.sql?raw';
import selectOpenStudySessionsSql from './sql/select-open-study-sessions.sql?raw';
import updateCardProgressLearnedSql from './sql/update-card-progress-learned.sql?raw';
import selectFirstLearningBoxSql from './sql/select-first-learning-box.sql?raw';
import selectCardCompletedGameCodesSql from './sql/select-card-completed-game-codes.sql?raw';
import selectCardBoxPositionSql from './sql/select-card-box-position.sql?raw';
import insertCardCompletedGameSql from './sql/insert-card-completed-game.sql?raw';
import selectCardCompletedGameSql from './sql/select-card-completed-game.sql?raw';
import selectStudyGameIdSql from './sql/select-study-game-id.sql?raw';
import selectStudyGamesSql from './sql/select-study-games.sql?raw';
import selectStudySessionStampSql from './sql/select-study-session-stamp.sql?raw';
import selectCardWasTouchedTodaySql from './sql/select-card-was-touched-today.sql?raw';

import selectDeckTreeIdsSql from './sql/select-deck-tree-ids.sql?raw';
import selectDeckTreeStudyCardsSql from './sql/select-deck-tree-study-cards.sql?raw';
import selectStudyGameSettingsSql from './sql/select-study-game-settings.sql?raw';
import selectStudySettingsSql from './sql/select-study-settings.sql?raw';

export const selectStudySettings = defineStatement(selectStudySettingsSql);

export const selectStudyGameSettings = defineStatement(selectStudyGameSettingsSql);

export type DeckTreeStudyCardRow = Readonly<{
  card_id: string;
  deck_id: string;
  created_at: string;
  in_hidden_sub_deck: number;
  has_progress: number;
  box_position: number | null;
  attempt_count: number | null;
  is_excluded: number | null;
  last_answered_at: unknown;
  completed_game_ids: string;
  check_mark_sources: string;
}>;

export const selectDeckTreeStudyCards = defineStatement<[SqlValue], DeckTreeStudyCardRow>(
  selectDeckTreeStudyCardsSql,
);

export const selectDeckTreeIds = defineStatement<
  [SqlValue],
  { id: string; in_hidden_sub_deck: number }
>(selectDeckTreeIdsSql);

export const selectCardWasTouchedToday = defineStatement(selectCardWasTouchedTodaySql);

export const selectStudyGames = defineStatement(selectStudyGamesSql);

export const selectStudyGameId = defineStatement(selectStudyGameIdSql);

export const selectCardCompletedGame = defineStatement(selectCardCompletedGameSql);

export const insertCardCompletedGame = defineStatement(insertCardCompletedGameSql);

export const selectCardBoxPosition = defineStatement(selectCardBoxPositionSql);

export const selectCardCompletedGameCodes = defineStatement(selectCardCompletedGameCodesSql);

export const selectFirstLearningBox = defineStatement(selectFirstLearningBoxSql);

export const updateCardProgressLearned = defineStatement(updateCardProgressLearnedSql);

export const selectOpenStudySessions = defineStatement(selectOpenStudySessionsSql);

export const selectOpenStudySession = defineStatement(selectOpenStudySessionSql);

export const insertStudySession = defineStatement(insertStudySessionSql);

export const updateStudySessionState = defineStatement(updateStudySessionStateSql);

export const updateStudySessionCompleted = defineStatement(updateStudySessionCompletedSql);

export const deleteStudySession = defineStatement(deleteStudySessionSql);

export const selectStudySessionVersion = defineStatement(selectStudySessionVersionSql);

export const selectStudySettingsId = defineStatement(selectStudySettingsIdSql);

export const countStudyGameSettings = defineStatement(countStudyGameSettingsSql);

export const selectStudyGameSettingByCode = defineStatement(selectStudyGameSettingByCodeSql);

export const countOtherEnabledGames = defineStatement(countOtherEnabledGamesSql);

export const updateStudyGameEnabled = defineStatement(updateStudyGameEnabledSql);

export const selectGuessExtrasOfDecks = defineStatement(selectGuessExtrasOfDecksSql);

export const selectDecksOfCards = defineStatement(selectDecksOfCardsSql);

export const selectSessionSidesOfCards = defineStatement(selectSessionSidesOfCardsSql);

export const selectOpenNewLearningSessionIds = defineStatement(selectOpenNewLearningSessionIdsSql);

export const updateStudySettingsShuffle = defineStatement(updateStudySettingsShuffleSql);

export const updateStudySettingsWindowSize = defineStatement(updateStudySettingsWindowSizeSql);

export const selectStudySessionStamp = defineStatement<
  [SqlValue],
  { study_mode: string; state_schema_version: number; status: StudySessionStatus; revision: number; state: string }
>(selectStudySessionStampSql);

export const insertCardProgressLearned = defineStatement(insertCardProgressLearnedSql);
export const selectLearningCard = defineStatement(selectLearningCardSql);
