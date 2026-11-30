import { useQuery } from '@tanstack/react-query'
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
  })
}
