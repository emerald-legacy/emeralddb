import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Card } from '@5rdb/api'
import { publicApi } from '../api'
import { ResourceQueries } from './resourceQueries'

/**
 * Whether each card may be in a deck of the format, from the server, which holds the rules.
 * With a deck's clan and role, also for that deck. Nothing is loaded without a format.
 */
export function useFormatLegality(
  formatId: string | undefined,
  deck?: { clan: string; role: string }
) {
  return useQuery({
    queryKey: ResourceQueries.formatLegality(formatId ?? '', deck),
    queryFn: () =>
      publicApi.Format.legality({ formatId: formatId ?? '', query: deck }).then((response) =>
        response.data()
      ),
    enabled: !!formatId,
    // While the deck's clan or role changes, the previous result stays
    placeholderData: keepPreviousData,
  })
}

/**
 * How many copies of a card a deck of the format may contain. Until the server has answered,
 * the card's own limit.
 */
export function useCopyLimits(formatId: string | undefined): (card: Card) => number {
  const { data } = useFormatLegality(formatId)
  return (card) => data?.cards[card.id]?.copies ?? card.deck_limit
}
