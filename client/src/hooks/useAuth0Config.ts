import { useQuery } from '@tanstack/react-query'
import { publicApi } from '../api'
import { ResourceQueries } from './resourceQueries'

/** The Auth0 settings of this deploy; they don't change while the app runs */
export function useAuth0Config() {
  return useQuery({
    queryKey: ResourceQueries.auth0Config,
    queryFn: () => publicApi.Auth0.get().then((response) => response.data()),
    staleTime: Infinity,
  })
}
