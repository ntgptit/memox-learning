import { defineStatement } from '@/infrastructure/powersync/sql-statement';
import selectDeckCardTextsSql from './sql/select-deck-card-texts.sql?raw';
import selectDecksForHierarchySql from './sql/select-decks-for-hierarchy.sql?raw';

export const selectDecksForHierarchy = defineStatement(selectDecksForHierarchySql);

export const selectDeckCardTexts = defineStatement(selectDeckCardTextsSql);
