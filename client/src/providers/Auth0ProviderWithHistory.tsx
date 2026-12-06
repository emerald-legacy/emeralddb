import { ReactNode, type JSX } from 'react'
import { useNavigate } from 'react-router'
import { Auth0Provider } from '@auth0/auth0-react'
import { useAuth0Config } from '../hooks/useAuth0Config'
import { Button, Paper, Typography } from '@mui/material'
import { RequestError } from '../components/RequestError'
import { errorMessage } from '../api'

const SCOPE = 'read:current_user'

export function Auth0ProviderWithHistory(props: { children: ReactNode }): JSX.Element {
  const navigate = useNavigate()
  const auth0Config = useAuth0Config()
  if (auth0Config.isPending) {
    return <Typography>Loading ...</Typography>
  }
  if (auth0Config.isError) {
    return (
      <Paper>
        <RequestError
          requestError={`The login settings couldn't be loaded: ${errorMessage(auth0Config.error)}`}
        />
        <Button variant="contained" color="secondary" onClick={() => void auth0Config.refetch()}>
          Retry
        </Button>
      </Paper>
    )
  }
  const { domain, clientId, audience } = auth0Config.data

  // Auth0 returns to the start page; replace drops it and its ?code= from the history
  const onRedirectCallback = (appState?: { returnTo?: string }) => {
    navigate(appState?.returnTo || '/cards', { replace: true })
  }

  return (
    <Paper>
      <Auth0Provider
        domain={domain}
        clientId={clientId}
        authorizationParams={{
          redirect_uri: window.location.origin,
          audience,
          scope: SCOPE,
        }}
        cacheLocation="localstorage"
        useRefreshTokens
        onRedirectCallback={onRedirectCallback}
      >
        {props.children}
      </Auth0Provider>
    </Paper>
  )
}
