import { useUiStore } from '../providers/UiStoreProvider'
import { useState, type JSX } from 'react'
import { Box, Chip, Grid, List, ListItem, Paper, Stack, Typography } from '@mui/material'
import { Loading } from '../components/Loading'
import { ClanToggleButtons } from '../components/ClanToggleButtons'
import { OrganizedPlayList } from '../components/OrganizedPlayList'
import { useNavigate, useParams } from 'react-router'
import { CardLink } from '../components/card/CardLink'
import { useFormatLegality } from '../hooks/useFormatLegality'

const emeraldEdict = {
  name: 'Emerald Legacy - Emerald Edict',
  link: 'https://emerald-legacy.github.io/rules-documents/Emerald%20Edict.html',
}

const imperialLaw = {
  name: 'Fantasy Flight Games - Imperial Law',
  link: 'https://images-cdn.fantasyflightgames.com/filer_public/61/f1/61f18d82-b566-47a7-bc65-3fe068e3194b/l5c01-online_imperiallaw_final.pdf',
}

// Documents that publish the banned and restricted lists of a format
const ruleDocuments: Record<string, { name: string; link: string }> = {
  emerald: emeraldEdict,
  standard: imperialLaw,
  skirmish: imperialLaw,
  enlightenment: imperialLaw,
}

export function OpLists(): JSX.Element {
  const params = useParams<{ format: string }>()
  const { cards, cycles, packs, relevantFormats } = useUiStore()
  const [format, setFormat] = useState(params.format || 'emerald')
  const [filterClan, setFilterClan] = useState('')
  const navigate = useNavigate()
  const legality = useFormatLegality(params.format || format)

  if (!cards) {
    return <Loading />
  }
  if (params.format! && params.format! !== format) {
    setFormat(params.format!)
  }
  const sortedFormats = [...relevantFormats].sort((a, b) => a.position - b.position)
  const chosenFormat = sortedFormats.find((f) => f.id === format)
  const ruleDocument = ruleDocuments[format]

  const allCards = !filterClan ? cards : cards.filter((c) => c.allowed_clans?.includes(filterClan))

  // Cards that are rotated out of or not part of the card pool are left out of the lists
  const cardLegalities = chosenFormat ? legality.data?.cards : undefined
  const restrictedCards = allCards.filter((c) => cardLegalities?.[c.id]?.restricted)
  const bannedCards = allCards.filter((c) => cardLegalities?.[c.id]?.reason === 'banned')
  const rotatedCards =
    format === 'emerald'
      ? allCards
          .filter((c) => c.versions.length > 0)
          .filter((c) => !c.versions.find((v) => !v.rotated))
      : []

  const rotatedCardsByPack = (packId: string) => {
    return rotatedCards.filter((c) => c.versions.some((v) => v.pack_id === packId))
  }

  const rotatedCardsByCycle = (cycleId: string) => {
    const packsOfCycle = packs.filter((p) => p.cycle_id === cycleId)
    return packsOfCycle.flatMap((p) => rotatedCardsByPack(p.id))
  }

  const sortedCycles = cycles.sort((a, b) => a.position - b.position)

  return (
    <>
      <Grid container spacing={4}>
        <Grid size={12}>
          <Typography variant="h4">Organized Play: Restricted and Banned Lists</Typography>
          <Typography>
            Below you can find the current Restricted and Banned Lists for the Legend of the Five
            Rings LCG.
          </Typography>
        </Grid>
        <Grid size={12}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Stack spacing={2}>
              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  Format
                </Typography>
                <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
                  {sortedFormats.map((f) => {
                    const selected = f.id === format
                    return (
                      <Chip
                        key={f.id}
                        label={f.name}
                        color={selected ? 'secondary' : 'default'}
                        variant={selected ? 'filled' : 'outlined'}
                        aria-pressed={selected}
                        onClick={() => {
                          setFormat(f.id)
                          navigate(`/rules/organized-play/${f.id}`)
                        }}
                      />
                    )
                  })}
                </Stack>
              </Box>
              {chosenFormat && (
                <Box>
                  <Typography variant="subtitle2" gutterBottom>
                    Playable by clan
                  </Typography>
                  <ClanToggleButtons
                    selected={filterClan ? [filterClan] : []}
                    onChange={(selected) => setFilterClan(selected[0] ?? '')}
                    exclusive
                  />
                </Box>
              )}
            </Stack>
          </Paper>
        </Grid>
        <Grid hidden={!chosenFormat} size={12}>
          <Grid container spacing={2}>
            <Grid size={12}>
              <Typography variant={'h5'}>{chosenFormat?.name}</Typography>
              {ruleDocument ? (
                <Typography component={'a'} href={ruleDocument.link} target={'_blank'}>
                  {ruleDocument.name}
                </Typography>
              ) : (
                chosenFormat?.info_link && (
                  <Typography component={'a'} href={chosenFormat.info_link} target={'_blank'}>
                    More information about this format
                  </Typography>
                )
              )}
            </Grid>
            {bannedCards.length > 0 && (
              <Grid
                size={{ xs: 12, md: bannedCards.length > 0 && restrictedCards.length > 0 ? 6 : 12 }}
              >
                <OrganizedPlayList
                  cards={bannedCards}
                  format={format}
                  title="Banned List"
                  description="You may not include any banned cards in your deck."
                />
              </Grid>
            )}
            {restrictedCards.length > 0 && (
              <Grid
                size={{ xs: 12, md: bannedCards.length > 0 && restrictedCards.length > 0 ? 6 : 12 }}
              >
                <OrganizedPlayList
                  cards={restrictedCards}
                  format={format}
                  title="Restricted List"
                  description="You may only include one restricted card in your deck."
                />
              </Grid>
            )}
            {bannedCards.length === 0 && restrictedCards.length === 0 && (
              <Grid size={12}>
                <Typography>This format has no banned or restricted cards.</Typography>
              </Grid>
            )}
          </Grid>
        </Grid>
        {format === 'emerald' && (
          <Grid container spacing={2} size={12}>
            <Grid size={12}>
              <Typography variant="h5">Rotated Cards</Typography>
              <Typography>
                These cards have been rotated out of the Emerald Legacy card pool and cannot be
                included in your deck.
              </Typography>
            </Grid>
            {sortedCycles.map((cycle) => {
              const rotatedCardsOfCycle = rotatedCardsByCycle(cycle.id).sort((a, b) =>
                a.name.localeCompare(b.name)
              )
              return (
                <Grid
                  key={cycle.id}
                  hidden={rotatedCardsOfCycle.length === 0}
                  size={{ xs: 12, sm: 6, md: 4, lg: 3 }}
                >
                  <Paper variant="outlined" sx={{ p: 2, height: '100%', boxSizing: 'border-box' }}>
                    <Typography>
                      <b>Cycle: {cycle.name}</b> ({rotatedCardsOfCycle.length})
                    </Typography>
                    <List dense>
                      {rotatedCardsOfCycle.map((card) => (
                        <ListItem key={card.id}>
                          <CardLink cardId={card.id} />
                        </ListItem>
                      ))}
                    </List>
                  </Paper>
                </Grid>
              )
            })}
          </Grid>
        )}
      </Grid>
    </>
  )
}
