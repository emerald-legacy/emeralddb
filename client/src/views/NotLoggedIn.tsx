import { Stack, Typography } from '@mui/material'
import { LoginButton } from '../components/usermenu/LoginButton'

import type { JSX } from 'react'

// Only the deck builder's pages need a login
export function NotLoggedIn(): JSX.Element {
  return (
    <Stack spacing={2} sx={{ alignItems: 'center', textAlign: 'center', mt: 4, px: 2, pb: 4 }}>
      <Typography variant="h4">Log in to use the deck builder</Typography>
      <Typography color="text.secondary">
        Build decks, keep every version, and publish the ones you want to share.
      </Typography>
      <LoginButton />
    </Stack>
  )
}
