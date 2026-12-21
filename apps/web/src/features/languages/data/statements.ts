import { defineStatement } from '@/infrastructure/powersync/sql-statement';

import selectLanguageGendersSql from './sql/select-language-genders.sql?raw';
import selectLanguagesSql from './sql/select-languages.sql?raw';
import selectPartsOfSpeechSql from './sql/select-parts-of-speech.sql?raw';
import selectRootDeckPairsSql from './sql/select-root-deck-language-pairs.sql?raw';

export type LanguageRow = Readonly<{
  id: number;
  code: string;
  iso639_3: string | null;
  iso639_1: string | null;
  name: string;
  native_name: string;
  locale: string | null;
  sort_group: number;
  importance: number;
  text_direction: string;
  kind: string;
  is_active: number | null;
}>;

export type CatalogueNamedRow = Readonly<{
  id: number;
  code: string;
  abbreviation: string;
  label_vi: string | null;
  label_en: string | null;
  is_active: number | null;
}>;

export const selectLanguages = defineStatement<[], LanguageRow>(selectLanguagesSql);

export const selectLanguageGenders = defineStatement<[number, string], CatalogueNamedRow>(
  selectLanguageGendersSql,
);
export const selectPartsOfSpeech = defineStatement<[], CatalogueNamedRow>(selectPartsOfSpeechSql);

export const selectRootDeckLanguagePairs = defineStatement<
  [],
  Readonly<{ first_language_id: number; second_language_id: number }>
>(selectRootDeckPairsSql);

