import { defineStatement, type SqlValue } from '@/infrastructure/powersync/sql-statement';
import deleteAutoPlayMarksSql from './sql/delete-auto-play-marks.sql?raw';
import insertAutoPlayMarkSql from './sql/insert-auto-play-mark.sql?raw';
import selectAutoPlayMarksSql from './sql/select-auto-play-marks.sql?raw';

export const selectAutoPlayMarks = defineStatement<[SqlValue], { card_id: string }>(selectAutoPlayMarksSql);

export const insertAutoPlayMark = defineStatement<[SqlValue, SqlValue, SqlValue, SqlValue]>(insertAutoPlayMarkSql);

export const deleteAutoPlayMarks = defineStatement<[SqlValue]>(deleteAutoPlayMarksSql);
