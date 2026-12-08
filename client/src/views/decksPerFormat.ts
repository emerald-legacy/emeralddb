import type { Format, Statistics } from '@5rdb/api'

export interface FormatDecks {
  name: string
  decks: number
  colour: string
}

// Checked for colour-blind separation; the key names every colour
const FORMAT_COLOURS: Record<string, string> = {
  emerald: '#1e6b35',
  standard: '#b83a5a',
  enlightenment: '#7a5bc7',
  sanctuary: '#c69612',
  skirmish: '#48a1db',
}
export const OTHER_COLOUR = '#7d8f82'

// The formats with the most decks, then "Other" for the rest and for formats that don't exist
// (anymore). A format without a colour of its own gets one the shown formats don't use.
export function decksPerFormat(
  counts: Statistics['decks_per_format'],
  formats: readonly Format[],
  limit: number
): FormatDecks[] {
  const names = new Map(formats.map((format) => [format.id, format.name]))
  const shown = counts.filter((count) => names.has(count.format)).slice(0, limit)
  const freeColours = Object.entries(FORMAT_COLOURS)
    .filter(([id]) => !shown.some((count) => count.format === id))
    .map(([, colour]) => colour)
  const other = counts
    .filter((count) => !shown.includes(count))
    .reduce((sum, count) => sum + count.decks, 0)
  return [
    ...shown.map((count) => ({
      name: names.get(count.format) ?? count.format,
      decks: count.decks,
      colour: FORMAT_COLOURS[count.format] ?? freeColours.shift() ?? OTHER_COLOUR,
    })),
    ...(other > 0 ? [{ name: 'Other', decks: other, colour: OTHER_COLOUR }] : []),
  ]
}
