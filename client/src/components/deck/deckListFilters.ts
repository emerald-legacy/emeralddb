import type { DecklistWithExtraInfo, Format, UserDeck } from '@5rdb/api'
import { clans } from '../../utils/enums'

export type DeckSort = 'edited' | 'name' | 'clan'

export const DECK_SORTS: { id: DeckSort; label: string }[] = [
  { id: 'edited', label: 'Last edited' },
  { id: 'name', label: 'Name' },
  { id: 'clan', label: 'Clan' },
]

export interface DeckFilters {
  query: string
  // 'all' or a format id
  format: string
  clans: string[]
  hideIllegal: boolean
  publishedOnly: boolean
  // Published decks only, searched by the server
  cards: string[]
}

export const NO_FILTERS: DeckFilters = {
  query: '',
  format: 'all',
  clans: [],
  hideIllegal: false,
  publishedOnly: false,
  cards: [],
}

export function latestVersion(deck: UserDeck): DecklistWithExtraInfo | undefined {
  return deck.versions.reduce<DecklistWithExtraInfo | undefined>(
    (newest, version) =>
      !newest || new Date(version.created_at) > new Date(newest.created_at) ? version : newest,
    undefined
  )
}

export function isIllegal(deck: UserDeck): boolean {
  return deck.latest_validation?.valid === false
}

export function isPublished(deck: UserDeck): boolean {
  return deck.versions.some((version) => version.published_date)
}

// What the search, format and clan filters look at, in both deck lists
export interface DeckSummary {
  searchable: (string | null | undefined)[]
  format: string | undefined
  primaryClan: string | null | undefined
  secondaryClan: string | null | undefined
}

export function matchesSummary(
  summary: DeckSummary,
  filters: DeckFilters,
  options: { ignoreFormat?: boolean } = {}
): boolean {
  const query = filters.query.trim().toLowerCase()
  const searched = summary.searchable.join(' ').toLowerCase()
  return (
    (!query || searched.includes(query)) &&
    (options.ignoreFormat || filters.format === 'all' || summary.format === filters.format) &&
    (filters.clans.length === 0 ||
      filters.clans.includes(summary.primaryClan ?? '') ||
      filters.clans.includes(summary.secondaryClan ?? ''))
  )
}

export function matchesFilters(
  deck: UserDeck,
  filters: DeckFilters,
  options: { ignoreFormat?: boolean } = {}
): boolean {
  const latest = latestVersion(deck)
  const summary = {
    searchable: [latest?.name, latest?.stronghold?.name, latest?.role?.name],
    format: latest?.format,
    primaryClan: latest?.primary_clan,
    secondaryClan: latest?.secondary_clan,
  }
  return (
    matchesSummary(summary, filters, options) &&
    (!filters.hideIllegal || !isIllegal(deck)) &&
    (!filters.publishedOnly || isPublished(deck))
  )
}

export interface FormatOption {
  id: string
  name: string
  count: number
}

// "All" and the formats that occur, in the formats' order; the counts are of the decks that
// the other filters leave
export function formatOptions(
  formats: Format[],
  occurring: (string | undefined)[],
  counted: (string | undefined)[]
): FormatOption[] {
  const shown = formats
    .filter((format) => occurring.includes(format.id))
    .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))
  return [{ id: 'all', name: 'All', count: counted.length }].concat(
    shown.map((format) => ({
      id: format.id,
      name: format.name,
      count: counted.filter((id) => id === format.id).length,
    }))
  )
}

export function clanRank(clan: string | null | undefined): number {
  const index = clans.findIndex((c) => c.id === clan)
  return index === -1 ? clans.length : index
}

export function activeFilterCount(filters: DeckFilters): number {
  return (
    (filters.query.trim() ? 1 : 0) +
    (filters.format !== 'all' ? 1 : 0) +
    filters.clans.length +
    (filters.hideIllegal ? 1 : 0) +
    (filters.publishedOnly ? 1 : 0) +
    filters.cards.length
  )
}

export function compareDecks(sort: DeckSort): (a: UserDeck, b: UserDeck) => number {
  return (a, b) => {
    const latestA = latestVersion(a)
    const latestB = latestVersion(b)
    const byName = (latestA?.name ?? '').localeCompare(latestB?.name ?? '')
    if (sort === 'name') {
      return byName
    }
    if (sort === 'clan') {
      return clanRank(latestA?.primary_clan) - clanRank(latestB?.primary_clan) || byName
    }
    // Decks without a version count as new, as they were just created
    const time = (latest: DecklistWithExtraInfo | undefined) =>
      latest ? new Date(latest.created_at).getTime() : Infinity
    return time(latestB) - time(latestA) || byName
  }
}
