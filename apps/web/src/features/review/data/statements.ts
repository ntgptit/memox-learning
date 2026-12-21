import { defineStatement, type SqlValue } from '@/infrastructure/powersync/sql-statement';
import selectBoxProgressPercentsSql from './sql/select-box-progress-percents.sql?raw';
import selectLearnedBoxWrongActionSql from './sql/select-learned-box-wrong-action.sql?raw';
import selectCardBoxPositionsSql from './sql/select-card-box-positions.sql?raw';
import selectCardBoxAndLanguagesSql from './sql/select-card-box-and-languages.sql?raw';

export const selectCardBoxAndLanguages = defineStatement(selectCardBoxAndLanguagesSql);

export const selectCardBoxPositions = defineStatement<[SqlValue], { card_id: string; position: number | null }>(selectCardBoxPositionsSql);

export const selectBoxProgressPercents = defineStatement<[], { position: number; progress_percent: number | null }>(selectBoxProgressPercentsSql);

export const selectLearnedBoxWrongAction = defineStatement<[], { wrong_answer_action: string }>(selectLearnedBoxWrongActionSql);
