import { defineStatement, type SqlValue } from '@/infrastructure/powersync/sql-statement';
import selectCoverTermsSql from './sql/select-cover-terms.sql?raw';
import deleteProgressOfDecksSql from './sql/delete-progress-of-decks.sql?raw';
import deleteCheckMarksOfDecksSql from './sql/delete-check-marks-of-decks.sql?raw';
import deleteCompletedGamesOfDecksSql from './sql/delete-completed-games-of-decks.sql?raw';
import countCardsOfDecksSql from './sql/count-cards-of-decks.sql?raw';
import updateDecksHiddenSql from './sql/update-decks-hidden.sql?raw';
import selectDecksByNameSql from './sql/select-decks-by-name.sql?raw';
import selectDecksOfLevelSql from './sql/select-decks-of-level.sql?raw';
import selectDecksOfBranchSql from './sql/select-decks-of-branch.sql?raw';
import selectLanguageIdSql from './sql/select-language-id.sql?raw';
import selectDeckIdSql from './sql/select-deck-id.sql?raw';
import updateDeckSql from './sql/update-deck.sql?raw';
import selectDeckIfParentDiffersSql from './sql/select-deck-if-parent-differs.sql?raw';
import selectFirstChildDeckSql from './sql/select-first-child-deck.sql?raw';
import selectDeckLanguagesSql from './sql/select-deck-languages.sql?raw';
import selectDeckParentsSql from './sql/select-deck-parents.sql?raw';

import deleteCardSideGendersOfDecksSql from './sql/delete-card-side-genders-of-decks.sql?raw';
import deleteCardSidesOfDecksSql from './sql/delete-card-sides-of-decks.sql?raw';
import deleteCardsOfDecksSql from './sql/delete-cards-of-decks.sql?raw';
import deleteDecksSql from './sql/delete-decks.sql?raw';
import insertDeckSql from './sql/insert-deck.sql?raw';
import selectDeckAncestorsSql from './sql/select-deck-ancestors.sql?raw';
import selectDeckSql from './sql/select-deck.sql?raw';
import selectSubtreeCardIdsSql from './sql/select-subtree-card-ids.sql?raw';
import updateDeckHiddenSql from './sql/update-deck-hidden.sql?raw';

export type DeckRow = Readonly<{
  id: string;
  parent_id: string | null;
  first_language_id: number;
  second_language_id: number;
  first_name: string | null;
  second_name: string | null;
  author: string | null;
  place: string | null;
  note: string | null;
  link: string | null;
  is_hidden: number | null;
  created_at: string;
  updated_at: string;
}>;

type IdRow = Readonly<{ id: string }>;

export const insertDeck = defineStatement(insertDeckSql);

export const updateDeckHidden = defineStatement(updateDeckHiddenSql);
export const selectDeck = defineStatement<[id: string], DeckRow>(selectDeckSql);

export const selectSubtreeCardIds = defineStatement<[deckIds: string], IdRow>(
  selectSubtreeCardIdsSql,
);
export const selectDeckAncestors = defineStatement<[id: string], DeckRow>(selectDeckAncestorsSql);
export const deleteCardSideGendersOfDecks = defineStatement<[deckIds: string]>(
  deleteCardSideGendersOfDecksSql,
);
export const deleteCardSidesOfDecks = defineStatement<[deckIds: string]>(deleteCardSidesOfDecksSql);
export const deleteCardsOfDecks = defineStatement<[deckIds: string]>(deleteCardsOfDecksSql);
export const deleteDecks = defineStatement<[deckIds: string]>(deleteDecksSql);

export const selectDeckParents = defineStatement(selectDeckParentsSql);

export const selectDeckLanguages = defineStatement(selectDeckLanguagesSql);

export const selectFirstChildDeck = defineStatement(selectFirstChildDeckSql);

export const selectDeckIfParentDiffers = defineStatement(selectDeckIfParentDiffersSql);

export const updateDeck = defineStatement(updateDeckSql);

export const selectDeckId = defineStatement(selectDeckIdSql);

export const selectLanguageId = defineStatement(selectLanguageIdSql);

export const selectDecksByName = defineStatement(selectDecksByNameSql);

export const selectDecksOfLevel = defineStatement(selectDecksOfLevelSql);

export const selectDecksOfBranch = defineStatement(selectDecksOfBranchSql);

export const selectCoverTerms = defineStatement<[SqlValue], { root_id: string; text: string }>(selectCoverTermsSql);

export const updateDecksHidden = defineStatement(updateDecksHiddenSql);

export const countCardsOfDecks = defineStatement(countCardsOfDecksSql);

export const deleteCompletedGamesOfDecks = defineStatement(deleteCompletedGamesOfDecksSql);

export const deleteCheckMarksOfDecks = defineStatement(deleteCheckMarksOfDecksSql);

export const deleteProgressOfDecks = defineStatement(deleteProgressOfDecksSql);
