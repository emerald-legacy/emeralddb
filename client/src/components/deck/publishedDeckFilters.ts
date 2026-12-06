import type { PublishedDecklistWithExtraInfo } from '@5rdb/api'
import { clanRank, DeckFilters, matchesSummary } from './deckListFilters'

export type PublishedDeckSort = 'published' | 'name' | 'clan'

export const PUBLISHED_DECK_SORTS: { id: PublishedDeckSort; label: string }[] = [
  { id: 'published', label: 'Newest' },
  { id: 'name', label: 'Name' },
  { id: 'clan', label: 'Clan' },
]

export function matchesPublishedFilters(
  deck: PublishedDecklistWithExtraInfo,
  filters: DeckFilters,
  options: { ignoreFormat?: boolean } = {}
): boolean {
  return matchesSummary(
    {
      searchable: [deck.name, deck.stronghold?.name, deck.role?.name, deck.username],
      format: deck.format,
      primaryClan: deck.primary_clan,
      secondaryClan: deck.secondary_clan,
    },
    filters,
    options
  )
}

export function comparePublishedDecks(
  sort: PublishedDeckSort
): (a: PublishedDecklistWithExtraInfo, b: PublishedDecklistWithExtraInfo) => number {
  return (a, b) => {
    const byName = a.name.localeCompare(b.name)
    if (sort === 'name') {
      return byName
    }
    if (sort === 'clan') {
      return clanRank(a.primary_clan) - clanRank(b.primary_clan) || byName
    }
    const time = (deck: PublishedDecklistWithExtraInfo) =>
      deck.published_date ? new Date(deck.published_date).getTime() : 0
    return time(b) - time(a) || byName
  }
}
