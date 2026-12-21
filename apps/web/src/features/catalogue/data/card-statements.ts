import { defineStatement } from '@/infrastructure/powersync/sql-statement';
import deleteCardProgressSql from './sql/delete-card-progress.sql?raw';
import deleteCheckMarksOfCardSql from './sql/delete-check-marks-of-card.sql?raw';
import deleteCompletedGamesOfCardSql from './sql/delete-completed-games-of-card.sql?raw';
import deleteSidesOfCardSql from './sql/delete-sides-of-card.sql?raw';
import deleteSideGendersOfCardSql from './sql/delete-side-genders-of-card.sql?raw';
import selectSideTextsInDecksSql from './sql/select-side-texts-in-decks.sql?raw';
import selectSideSearchTextsSql from './sql/select-side-search-texts.sql?raw';
import selectSideGendersOfCardsSql from './sql/select-side-genders-of-cards.sql?raw';
import selectSidesOfCardsSql from './sql/select-sides-of-cards.sql?raw';
import selectCardRowsByIdsSql from './sql/select-card-rows-by-ids.sql?raw';
import selectCardRowSql from './sql/select-card-row.sql?raw';
import selectDeckCardRowsSql from './sql/select-deck-card-rows.sql?raw';
import selectBranchCardRowsSql from './sql/select-branch-card-rows.sql?raw';
import selectBranchCardIdsSql from './sql/select-branch-card-ids.sql?raw';
import countBranchCardsSql from './sql/count-branch-cards.sql?raw';
import selectFirstDeckCardSql from './sql/select-first-deck-card.sql?raw';
import selectCardStatesForSummariesSql from './sql/select-card-states-for-summaries.sql?raw';
import selectCardStatesOfLevelSql from './sql/select-card-states-of-level.sql?raw';
import selectCardStatesOfBranchSql from './sql/select-card-states-of-branch.sql?raw';
import selectFrontTextsOfCardsSql from './sql/select-front-texts-of-cards.sql?raw';
import selectDeckIdsWithCardsSql from './sql/select-deck-ids-with-cards.sql?raw';
import selectCardIdSql from './sql/select-card-id.sql?raw';
import insertCopiedCardProgressSql from './sql/insert-copied-card-progress.sql?raw';
import selectCardProgressSql from './sql/select-card-progress.sql?raw';
import selectCardSideGenderIdsSql from './sql/select-card-side-gender-ids.sql?raw';
import updateCardDeckSql from './sql/update-card-deck.sql?raw';
import selectCardDeckSql from './sql/select-card-deck.sql?raw';
import selectCardSideContentSql from './sql/select-card-side-content.sql?raw';
import updateCardDeckAndPartOfSpeechSql from './sql/update-card-deck-and-part-of-speech.sql?raw';
import selectCardOwnerAndDeckSql from './sql/select-card-owner-and-deck.sql?raw';
import insertNewCardProgressSql from './sql/insert-new-card-progress.sql?raw';
import selectNewCardBoxSql from './sql/select-new-card-box.sql?raw';
import selectDeckCardIdsSql from './sql/select-deck-card-ids.sql?raw';
import countDeckCardsSql from './sql/count-deck-cards.sql?raw';
import selectLanguageGenderSql from './sql/select-language-gender.sql?raw';

import deleteCardSideGenderSql from './sql/delete-card-side-gender.sql?raw';
import deleteCardSql from './sql/delete-card.sql?raw';
import insertCardSideGenderSql from './sql/insert-card-side-gender.sql?raw';
import insertCardSideSql from './sql/insert-card-side.sql?raw';
import insertCardSql from './sql/insert-card.sql?raw';
import selectCardSideGendersSql from './sql/select-card-side-genders.sql?raw';
import selectCardSidesSql from './sql/select-card-sides.sql?raw';
import selectSideTextsInLanguagePairSql from './sql/select-side-texts-in-language-pair.sql?raw';
import updateCardSideContentSql from './sql/update-card-side-content.sql?raw';

export type CardRow = Readonly<{
  id: string;
  owner_id: string;
  deck_id: string;
  part_of_speech_id: number | null;
  created_at: string;
  updated_at: string | null;
}>;

export type CardSideStoredRow = Readonly<{
  id: string;
  card_id: string;
  side: 'first' | 'second';
  text: string;
  transcription: string | null;
  example: string | null;
  note: string | null;
  created_at: string;
  updated_at: string | null;
}>;

export type CardSideGenderStoredRow = Readonly<{
  id: string;
  card_side_id: string;
  side: 'first' | 'second';
  gender_id: number;
}>;

export type CardWithSidesRow = Readonly<{
  id: string;
  owner_id: string;
  deck_id: string;
  part_of_speech_id: number | null;
  created_at: string;
  updated_at: string | null;
  first_id: string | null;
  first_text: string | null;
  first_transcription: string | null;
  first_example: string | null;
  first_note: string | null;
  first_gender_ids: string;
  second_id: string | null;
  second_text: string | null;
  second_transcription: string | null;
  second_example: string | null;
  second_note: string | null;
  second_gender_ids: string;
}>;

export type SideTextRow = Readonly<{ card_id: string; text: string }>;

export const insertCard = defineStatement(insertCardSql);

export const deleteCard = defineStatement(deleteCardSql);
export const insertCardSide = defineStatement(insertCardSideSql);
export const updateCardSideContent = defineStatement(updateCardSideContentSql);
export const insertCardSideGender = defineStatement(insertCardSideGenderSql);
export const deleteCardSideGender = defineStatement(deleteCardSideGenderSql);

export const selectCardSides = defineStatement(selectCardSidesSql);
export const selectCardSideGenders = defineStatement(selectCardSideGendersSql);

export const selectSideTextsInLanguagePair = defineStatement<
  [languageId: number, otherLanguageId: number, side: string],
  SideTextRow
>(selectSideTextsInLanguagePairSql);

export const selectLanguageGender = defineStatement(selectLanguageGenderSql);

export const countDeckCards = defineStatement(countDeckCardsSql);
export const countBranchCards = defineStatement(countBranchCardsSql);


export const selectDeckCardIds = defineStatement(selectDeckCardIdsSql);

export const selectNewCardBox = defineStatement(selectNewCardBoxSql);

export const insertNewCardProgress = defineStatement(insertNewCardProgressSql);

export const selectCardOwnerAndDeck = defineStatement(selectCardOwnerAndDeckSql);

export const updateCardDeckAndPartOfSpeech = defineStatement(updateCardDeckAndPartOfSpeechSql);

export const selectCardSideContent = defineStatement(selectCardSideContentSql);

export const selectCardDeck = defineStatement(selectCardDeckSql);

export const updateCardDeck = defineStatement(updateCardDeckSql);

export const selectCardSideGenderIds = defineStatement(selectCardSideGenderIdsSql);

export const selectCardProgress = defineStatement(selectCardProgressSql);

export const insertCopiedCardProgress = defineStatement(insertCopiedCardProgressSql);

export const selectCardId = defineStatement(selectCardIdSql);

export const selectDeckIdsWithCards = defineStatement(selectDeckIdsWithCardsSql);

export const selectCardStatesForSummaries = defineStatement(selectCardStatesForSummariesSql);

export const selectCardStatesOfLevel = defineStatement(selectCardStatesOfLevelSql);

export const selectCardStatesOfBranch = defineStatement(selectCardStatesOfBranchSql);

export const selectFrontTextsOfCards = defineStatement(selectFrontTextsOfCardsSql);

export const selectFirstDeckCard = defineStatement(selectFirstDeckCardSql);

export const selectDeckCardRows = defineStatement(selectDeckCardRowsSql);
export const selectBranchCardRows = defineStatement(selectBranchCardRowsSql);
export const selectBranchCardIds = defineStatement(selectBranchCardIdsSql);

export const selectCardRow = defineStatement(selectCardRowSql);

export const selectCardRowsByIds = defineStatement(selectCardRowsByIdsSql);

export const selectSidesOfCards = defineStatement(selectSidesOfCardsSql);

export const selectSideGendersOfCards = defineStatement(selectSideGendersOfCardsSql);

export const selectSideSearchTexts = defineStatement(selectSideSearchTextsSql);

export const selectSideTextsInDecks = defineStatement(selectSideTextsInDecksSql);

export const deleteSideGendersOfCard = defineStatement(deleteSideGendersOfCardSql);

export const deleteSidesOfCard = defineStatement(deleteSidesOfCardSql);

export const deleteCompletedGamesOfCard = defineStatement(deleteCompletedGamesOfCardSql);

export const deleteCheckMarksOfCard = defineStatement(deleteCheckMarksOfCardSql);

export const deleteCardProgress = defineStatement(deleteCardProgressSql);
