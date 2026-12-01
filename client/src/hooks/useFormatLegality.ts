import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Card } from '@5rdb/api'
import { publicApi } from '../api'
import { ResourceQueries } from './resourceQueries'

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
    placeholderData: keepPreviousData,
  })
}

export function useCopyLimits(formatId: string | undefined): (card: Card) => number {
  const { data } = useFormatLegality(formatId)
  // Until the legality has loaded; 3 is the server's limit for cards without one
  return (card) => data?.cards[card.id]?.copies ?? card.deck_limit ?? 3
}
