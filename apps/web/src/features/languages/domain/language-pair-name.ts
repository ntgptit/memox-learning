export function languagePairName(catalogue: readonly { id: number; name: string }[], firstLanguageId: number, secondLanguageId: number): string {
  return [firstLanguageId, secondLanguageId]
    .map((id) => catalogue.find((language) => language.id === id)?.name ?? '')
    .filter((name) => name !== '')
    .join(' → ')
}
