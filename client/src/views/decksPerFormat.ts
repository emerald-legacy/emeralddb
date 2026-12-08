import type { Format, Statistics } from '@5rdb/api'

export interface FormatDecks {
  name: string
  decks: number
}

// Formats that don't exist (anymore) are added up as "Other", last
export function decksPerFormat(
  counts: Statistics['decks_per_format'],
  formats: readonly Format[]
): FormatDecks[] {
  const names = new Map(formats.map((format) => [format.id, format.name]))
  const known = counts.flatMap((count) => {
    const name = names.get(count.format)
    return name === undefined ? [] : [{ name, decks: count.decks }]
  })
  const other = counts
    .filter((count) => !names.has(count.format))
    .reduce((sum, count) => sum + count.decks, 0)
  return other > 0 ? [...known, { name: 'Other', decks: other }] : known
}
