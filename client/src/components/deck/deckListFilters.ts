import type { DecklistWithExtraInfo, UserDeck } from '@5rdb/api'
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
}

export const NO_FILTERS: DeckFilters = {
  query: '',
  format: 'all',
  clans: [],
  hideIllegal: false,
  publishedOnly: false,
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

export function matchesFilters(
  deck: UserDeck,
  filters: DeckFilters,
  options: { ignoreFormat?: boolean } = {}
): boolean {
  const latest = latestVersion(deck)
  const query = filters.query.trim().toLowerCase()
  const searched = [latest?.name, latest?.stronghold?.name, latest?.role?.name]
    .join(' ')
    .toLowerCase()
  return (
    (!query || searched.includes(query)) &&
    (options.ignoreFormat || filters.format === 'all' || latest?.format === filters.format) &&
    (filters.clans.length === 0 ||
      filters.clans.includes(latest?.primary_clan ?? '') ||
      filters.clans.includes(latest?.secondary_clan ?? '')) &&
    (!filters.hideIllegal || !isIllegal(deck)) &&
    (!filters.publishedOnly || isPublished(deck))
  )
}

export function activeFilterCount(filters: DeckFilters): number {
  return (
    (filters.query.trim() ? 1 : 0) +
    (filters.format !== 'all' ? 1 : 0) +
    filters.clans.length +
    (filters.hideIllegal ? 1 : 0) +
    (filters.publishedOnly ? 1 : 0)
  )
}

export function compareDecks(sort: DeckSort): (a: UserDeck, b: UserDeck) => number {
  const clanIds = clans.map((clan) => clan.id)
  const clanRank = (clan: string | null | undefined) => {
    const index = clanIds.indexOf(clan ?? '')
    return index === -1 ? clanIds.length : index
  }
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
