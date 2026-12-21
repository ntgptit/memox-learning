import { defineStatement } from '@/infrastructure/powersync/sql-statement';
import selectSpeechLanguagesSql from './sql/select-speech-languages.sql?raw';
import updatePreferenceValueSql from './sql/update-preference-value.sql?raw';
import insertPreferenceSql from './sql/insert-preference.sql?raw';
import selectPreferenceValueSql from './sql/select-preference-value.sql?raw';
import selectPreferencesSql from './sql/select-preferences.sql?raw';

export const selectPreferences = defineStatement(selectPreferencesSql);

export const selectPreferenceValue = defineStatement(selectPreferenceValueSql);

export const insertPreference = defineStatement(insertPreferenceSql);

export const updatePreferenceValue = defineStatement(updatePreferenceValueSql);

export const selectSpeechLanguages = defineStatement(selectSpeechLanguagesSql);
