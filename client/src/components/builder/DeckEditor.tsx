import {
  CardLegality,
  CardLegalityReason,
  CardWithVersions,
  DecklistViewModel,
  Decklist as DecklistType,
  FormatLegality,
} from '@5rdb/api'
import { styled } from '@mui/material/styles'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Paper,
  Tab,
  Tabs,
  TextField,
  useMediaQuery,
} from '@mui/material'
import { useRef, useState, type JSX } from 'react'
import { useUiStore } from '../../providers/UiStoreProvider'
import { BuilderCardList } from './BuilderCardList'
import { useCardPool } from '../../hooks/useCardPool'
import { Decklist } from '../deck/Decklist'
import { errorMessage, privateApi } from '../../api'
import { refreshDecks } from '../../hooks/resourceQueries'
import { useQueryClient } from '@tanstack/react-query'
import { DeckBuilderWizard } from './DeckBuilderWizard'
import Autocomplete from '@mui/material/Autocomplete'
import { useSnackbar } from 'notistack'
import { useNavigate } from 'react-router'
import { createDeckStatistics } from '../deck/deckStatistics'
import { Loading } from '../Loading'
import { VersionPicker } from './VersionPicker'
import { EmeraldDBLink } from '../EmeraldDBLink'
import { DeckStatistics } from './DeckStatistics'
import { attemptFor, DeckApi, DecklistToSave, SaveAttempt, saveDecklist } from './saveDecklist'
import { withCardQuantity } from './cardQuantities'
import { useDeckValidation } from '../../hooks/useDeckValidation'
import { useFormatLegality } from '../../hooks/useFormatLegality'
import LinkIcon from '@mui/icons-material/Link'

const deckApi: DeckApi = {
  createDeck: (deckId) =>
    privateApi.Deck.create({ deckId, body: {} }).then((response) => response.data()),
  deleteDeck: (deckId) => privateApi.Deck.delete({ deckId }),
  createDecklist: (decklistId, body) => privateApi.Decklist.create({ decklistId, body }),
}

const PREFIX = 'DeckEditor'

const classes = {
  unselectedList: `${PREFIX}-unselectedList`,
  selectedList: `${PREFIX}-selectedList`,
}

const StyledGrid = styled(Grid)(({ theme }) => ({
  [`& .${classes.unselectedList}`]: {
    borderColor: 'lightgrey',
  },

  [`& .${classes.selectedList}`]: {
    borderColor: theme.palette.primary.main,
    backgroundColor: theme.palette.secondary.light,
    color: theme.palette.secondary.contrastText,
  },
}))

function getEmptyDeckList(): DecklistViewModel {
  return {
    id: '',
    format: '',
    name: 'New Deck',
    primary_clan: null,
    secondary_clan: null,
    description: '',
    version_number: '0.1',
    cards: {},
    card_pack_ids: null,
  }
}

function getNextVersionNumber(versionNumber: string): string {
  const versionParts = versionNumber.split('.')
  if (versionParts.length < 2) {
    throw Error('Invalid Version number')
  }
  const minorVersion = Number.parseInt(versionParts[1])
  const nextMinorVersion = isNaN(minorVersion) ? 1 : minorVersion + 1
  versionParts[1] = nextMinorVersion.toString()
  return versionParts.join('.')
}

// The picker still offers these; the deck's validation reports them
const PICKABLE_ANYWAY: (CardLegalityReason | undefined)[] = ['rotated', 'not_in_card_pool']

function prefilterCards(
  cards: CardWithVersions[],
  legality: FormatLegality['cards'] | undefined
): CardWithVersions[] {
  if (!legality) {
    return []
  }
  return cards.filter((card) => {
    const ofCard = legality[card.id] as CardLegality | undefined
    return ofCard && (ofCard.legal || PICKABLE_ANYWAY.includes(ofCard.reason))
  })
}

enum ViewTypes {
  // Phones only: the deck has a tab of its own there
  DECK,
  EDITOR,
  DESCRIPTION,
  STATISTICS,
}

export function DeckEditor(props: { existingDecklist?: DecklistType | undefined }): JSX.Element {
  const { cards, relevantFormats, validCardVersionForFormat } = useUiStore()

  const [decklist, setDecklist] = useState(props.existingDecklist || getEmptyDeckList())
  const { enqueueSnackbar } = useSnackbar()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [versionModalOpen, setVersionModalOpen] = useState(false)
  const [description, setDescription] = useState(props.existingDecklist?.description || '')
  const [newVersion, setNewVersion] = useState(decklist.version_number || '0.1')
  const [currentView, setCurrentView] = useState(ViewTypes.DECK)
  const isMdOrBigger = useMediaQuery('(min-width:900px)')
  const view = isMdOrBigger && currentView === ViewTypes.DECK ? ViewTypes.EDITOR : currentView
  const [showAllCards, setShowAllCards] = useState(false)
  const pool = useCardPool()
  const [isSaving, setIsSaving] = useState(false)
  // Reused for unchanged content, so a second click or a retry doesn't save a second version
  const lastSaveAttempt = useRef<SaveAttempt | undefined>(undefined)
  // The server derives the clans; until it answers, the saved or chosen one
  const { validation } = useDeckValidation(decklist.cards, decklist.format)
  const primaryClan = validation?.primary_clan || decklist.primary_clan || ''
  const role = createDeckStatistics(decklist.cards, decklist.format, cards ?? []).role
  const deckLegality = useFormatLegality(decklist.format || undefined, {
    clan: primaryClan,
    role: role?.id ?? '',
  })

  if (props.existingDecklist && decklist.version_number === props.existingDecklist.version_number) {
    const nextVersionNumber = getNextVersionNumber(props.existingDecklist.version_number)
    setDecklist({
      ...decklist,
      version_number: nextVersionNumber,
    })
    setNewVersion(nextVersionNumber)
  }
  if (!cards) {
    return <Loading />
  }

  const setWizardResult = (
    format: string,
    chosenClan: string,
    strongholdAndRole: Record<string, number>
  ) => {
    setDecklist({
      ...decklist,
      format: format,
      primary_clan: chosenClan,
      cards: strongholdAndRole,
    })
  }

  function setDeckListFromNewCards(newCards: Record<string, number>) {
    setDecklist({ ...decklist, cards: newCards })
  }

  if (!props.existingDecklist && decklist.format === '') {
    return (
      <DeckBuilderWizard
        pool={pool}
        onComplete={setWizardResult}
        onImport={(decklist: DecklistViewModel) => {
          setDecklist(decklist)
          setDescription(decklist.description || '')
        }}
      />
    )
  }

  const filteredCards = (
    showAllCards ? cards : prefilterCards(cards, deckLegality.data?.cards)
  ).filter((card) => pool.inPool(card.id))

  async function saveDeck(decklist: DecklistViewModel) {
    setIsSaving(true)
    const cardPackIds: Record<string, string> = {}
    for (const cardId of Object.keys(decklist.cards)) {
      const version = validCardVersionForFormat(cardId, decklist.format)
      if (version) {
        cardPackIds[cardId] = version.pack_id
      }
    }
    // Only the contract's fields: the server rejects the extra ones of a loaded decklist
    const decklistToSave: DecklistToSave = {
      format: decklist.format,
      name: decklist.name,
      description: decklist.description,
      version_number: decklist.version_number,
      cards: decklist.cards,
      card_pack_ids: cardPackIds,
    }
    const existingDeckId = props.existingDecklist?.deck_id
    const attempt = attemptFor(
      lastSaveAttempt.current,
      JSON.stringify({ existingDeckId, decklistToSave })
    )
    lastSaveAttempt.current = attempt
    try {
      const deckId = await saveDecklist(deckApi, decklistToSave, attempt, existingDeckId)
      await refreshDecks(queryClient, [deckId], [])
      const nextVersion = getNextVersionNumber(decklist.version_number)
      setDecklist({ ...decklist, version_number: nextVersion })
      setNewVersion(nextVersion)
      navigate(`/builder/${deckId}/edit`)
      enqueueSnackbar('Successfully saved deck', { variant: 'success' })
      setVersionModalOpen(false)
    } catch (error) {
      enqueueSnackbar('Error while saving deck: ' + errorMessage(error), { variant: 'error' })
    } finally {
      setIsSaving(false)
    }
  }

  function changeCardQuantity(cardId: string, quantity: number) {
    setDeckListFromNewCards(withCardQuantity(decklist.cards, cardId, quantity))
  }

  return (
    <Box sx={{ pb: 4 }}>
      <StyledGrid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }} hidden={!isMdOrBigger && view !== ViewTypes.DECK}>
          <Grid container spacing={1}>
            <Grid size={12}>
              <TextField
                value={decklist.name}
                fullWidth
                label="Deck Name"
                size="small"
                variant="outlined"
                onChange={(e) => setDecklist({ ...decklist, name: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 6, lg: 5 }}>
              <Autocomplete
                id="combo-box-format"
                autoHighlight
                options={[...relevantFormats].sort((a, b) => a.name.localeCompare(b.name))}
                getOptionLabel={(option) => option.name}
                value={relevantFormats.find((item) => item.id === decklist.format) || null}
                renderInput={(params) => (
                  <TextField {...params} label="Format" variant="outlined" size="small" />
                )}
                onChange={(e, value) => {
                  setDecklist({ ...decklist, format: value?.id || '' })
                }}
              />
            </Grid>
            <Grid size={{ xs: 3, lg: 3 }}>
              <TextField
                value={decklist.version_number}
                fullWidth
                disabled
                size="small"
                label="Version"
                variant="outlined"
                onChange={(e) => setDecklist({ ...decklist, version_number: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 3, lg: 4 }}>
              <Button
                variant="contained"
                color="secondary"
                onClick={() => setVersionModalOpen(true)}
                fullWidth
              >
                Custom Version
              </Button>
            </Grid>
            <Grid size={12}>
              <Box
                sx={{
                  border: '1px solid',
                  padding: 3,
                }}
              >
                <Decklist decklist={decklist} withoutHeader onQuantityChange={changeCardQuantity} />
              </Box>
            </Grid>
            <Grid size={{ xs: 12, md: 8 }}></Grid>
          </Grid>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }} sx={{ order: { xs: -1, md: 0 } }}>
          <Paper>
            <Grid container spacing={1}>
              <Grid size={6}>
                {props.existingDecklist && (
                  <EmeraldDBLink href={`/decks/${props.existingDecklist.id}`}>
                    <Button variant="outlined" color="secondary" fullWidth startIcon={<LinkIcon />}>
                      {isMdOrBigger ? 'Link (Latest Version)' : 'Link'}
                    </Button>
                  </EmeraldDBLink>
                )}
              </Grid>
              <Grid size={6}>
                <Button
                  variant="contained"
                  color="secondary"
                  onClick={() => void saveDeck(decklist)}
                  disabled={isSaving}
                  fullWidth
                >
                  {isSaving ? 'Saving…' : 'Save Deck'}
                </Button>
              </Grid>
              <Grid size={12}>
                <Tabs
                  value={view}
                  onChange={(_, newValue: ViewTypes) => setCurrentView(newValue)}
                  variant={isMdOrBigger ? 'fullWidth' : 'scrollable'}
                >
                  {!isMdOrBigger && (
                    <Tab
                      label="Deck"
                      value={ViewTypes.DECK}
                      className={
                        view === ViewTypes.DECK ? classes.selectedList : classes.unselectedList
                      }
                    />
                  )}
                  <Tab
                    label="Cards"
                    value={ViewTypes.EDITOR}
                    className={
                      view === ViewTypes.EDITOR ? classes.selectedList : classes.unselectedList
                    }
                  />
                  <Tab
                    label="Description"
                    value={ViewTypes.DESCRIPTION}
                    className={
                      view === ViewTypes.DESCRIPTION ? classes.selectedList : classes.unselectedList
                    }
                  />
                  <Tab
                    label="Statistics"
                    value={ViewTypes.STATISTICS}
                    className={
                      view === ViewTypes.STATISTICS ? classes.selectedList : classes.unselectedList
                    }
                  />
                </Tabs>
                <Box hidden={view !== ViewTypes.EDITOR}>
                  {cards.length > 0 && (
                    <BuilderCardList
                      prefilteredCards={filteredCards}
                      selectedCards={decklist.cards}
                      onCardChange={(newCards: Record<string, number>) =>
                        setDeckListFromNewCards(newCards)
                      }
                      showAllCards={showAllCards}
                      setShowAllCards={setShowAllCards}
                      pool={pool}
                      format={decklist.format}
                      primaryClan={primaryClan}
                    />
                  )}
                </Box>
                <Box
                  hidden={view !== ViewTypes.DESCRIPTION}
                  sx={{
                    p: 1,
                  }}
                >
                  <TextField
                    value={description}
                    multiline
                    variant="outlined"
                    fullWidth
                    onChange={(e) => setDescription(e.target.value)}
                    onBlur={() => setDecklist({ ...decklist, description: description })}
                    label="Deck Description"
                  />
                </Box>
                <Box hidden={view !== ViewTypes.STATISTICS}>
                  <DeckStatistics
                    cards={decklist.cards}
                    allCards={cards}
                    format={decklist.format}
                  />
                </Box>
              </Grid>
            </Grid>
          </Paper>
        </Grid>
        <Dialog
          open={versionModalOpen}
          onClose={() => setVersionModalOpen(false)}
          disableScrollLock
        >
          <DialogTitle>Specify Version</DialogTitle>
          <DialogContent>
            <VersionPicker
              version={newVersion}
              onVersionChange={(version) => setNewVersion(version)}
            />
          </DialogContent>
          <DialogActions sx={{ justifyContent: 'flex-end', pb: 3, pr: 3 }}>
            <Button variant="outlined" color="secondary" onClick={() => setVersionModalOpen(false)}>
              Close
            </Button>
            <Button
              variant="contained"
              color="secondary"
              onClick={() => {
                setDecklist({ ...decklist, version_number: newVersion })
                setVersionModalOpen(false)
              }}
            >
              Confirm
            </Button>
          </DialogActions>
        </Dialog>
      </StyledGrid>
    </Box>
  )
}
