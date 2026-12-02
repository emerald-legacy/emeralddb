import { useQuery } from '@tanstack/react-query'
import { privateApi } from '../api'
import { ResourceQueries } from './resourceQueries'

/** The URL of the beta instance to import packs from; it doesn't change while the app runs */
export function useBetaEnvironment() {
  return useQuery({
    queryKey: ResourceQueries.betaUrl,
    queryFn: () => privateApi.Beta.url().then((response) => response.data()),
    staleTime: Infinity,
  })
}
