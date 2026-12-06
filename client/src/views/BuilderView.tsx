import { Box, Stack, Typography } from '@mui/material'
import { useQueryClient } from '@tanstack/react-query'
import type { JSX } from 'react'
import { DeckTabs } from '../components/deck/DeckTabs'
import { ResourceQueries } from '../hooks/resourceQueries'
import { useUserDecks } from '../hooks/useUserDecks'
import { useCurrentUser } from '../providers/UserProvider'

export function BuilderView(): JSX.Element {
  const { currentUser } = useCurrentUser()
  const queryClient = useQueryClient()
  const { data: decks = [] } = useUserDecks(currentUser?.public_id)

  function updateDecks() {
    void queryClient.invalidateQueries({ queryKey: ResourceQueries.allUserDecks })
  }

  return (
    <Box sx={{ pb: 4 }}>
      <Stack>
        <Box>
          <Typography variant="h4">Decks</Typography>
          <br />
        </Box>
        <DeckTabs decks={decks} onDeckUpdated={updateDecks} />
      </Stack>
    </Box>
  )
}
