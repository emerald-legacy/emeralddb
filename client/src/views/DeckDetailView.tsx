import { Box, Card, CardContent, Grid, Stack, Tab, Tabs, Typography } from '@mui/material'
import { useParams } from 'react-router'
import { Loading } from '../components/Loading'
import { RequestError } from '../components/RequestError'
import { errorMessage } from '../api'
import { useDecklist } from '../hooks/useDecklist'
import { Decklist } from '../components/deck/Decklist'
import { getColorForFactionId } from '../utils/factionUtils'
import { DecklistComments } from '../components/deck/DecklistComments'
import { DeckStatisticsDisplay } from '../components/deck/DeckStatisticsDisplay'
import { useUiStore } from '../providers/UiStoreProvider'

import { useState, type JSX } from 'react'

export function DeckDetailView(): JSX.Element {
  const params = useParams<{ id: string }>()
  const query = useDecklist(params.id!)
  const { cards, packs } = useUiStore()
  const [tab, setTab] = useState<'comments' | 'statistics'>('comments')

  if (query.isPending) {
    return <Loading />
  }
  if (query.isError) {
    return <RequestError requestError={errorMessage(query.error)} />
  }

  const decklist = query.data
  document.title = `${decklist.name} (v${decklist.version_number})`
  const shownTab = decklist.published_date ? tab : 'statistics'
  return (
    <Box sx={{ pb: 4, maxWidth: 1400, mx: 'auto', px: 1 }}>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Card>
            <CardContent>
              <Decklist decklist={decklist} />
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <Stack spacing={2}>
            <Card>
              <CardContent>
                <Typography component="h6" align="right">
                  Created by: <b>{decklist.username}</b>
                </Typography>
                <Typography>
                  <b>Description:</b>
                </Typography>
                {decklist.description ? (
                  <Box
                    sx={{
                      border: '1px solid',
                      borderRadius: '4px',
                      p: 2,
                      borderColor: getColorForFactionId(decklist.primary_clan || ''),
                    }}
                  >
                    <Typography>
                      {decklist.description.split('\n').map((line, key) => (
                        <span key={key}>
                          {line}
                          <br />
                        </span>
                      ))}
                    </Typography>
                  </Box>
                ) : (
                  <Typography color="text.secondary">No description.</Typography>
                )}
              </CardContent>
            </Card>
            <Card>
              {decklist.published_date && (
                <Tabs
                  value={shownTab}
                  onChange={(_, value: 'comments' | 'statistics') => setTab(value)}
                  variant="fullWidth"
                  sx={{
                    borderBottom: 1,
                    borderColor: 'divider',
                    '& .MuiTab-root.Mui-selected': {
                      bgcolor: 'secondary.light',
                      color: 'secondary.contrastText',
                    },
                  }}
                >
                  <Tab label="Comments" value="comments" />
                  <Tab label="Statistics" value="statistics" />
                </Tabs>
              )}
              <CardContent>
                {shownTab === 'comments' ? (
                  <DecklistComments decklistId={decklist.id} />
                ) : (
                  <DeckStatisticsDisplay
                    cards={decklist.cards}
                    allCards={cards}
                    allPacks={packs}
                    format={decklist.format}
                    cardPackIds={decklist.card_pack_ids}
                  />
                )}
              </CardContent>
            </Card>
          </Stack>
        </Grid>
      </Grid>
    </Box>
  )
}
