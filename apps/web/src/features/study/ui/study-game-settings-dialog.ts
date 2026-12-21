export type StudyGameSettings =
  | { game: 'recall'; timerSeconds: number }
  | { game: 'fill'; caseSensitive: boolean; language: string; separators: readonly string[] }
