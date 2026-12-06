import React, { useState, type JSX } from 'react'
import { styled } from '@mui/material/styles'
import {
  Button,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Tab,
  Tabs,
  TextField,
  Typography,
  Card,
  CardContent,
  Box,
} from '@mui/material'
import { Link as RouterLink, useNavigate, useParams } from 'react-router'
import { Loading } from '../components/Loading'
import { RequestError } from '../components/RequestError'
import { useCard } from '../hooks/useCard'
import { ResourceQueries } from '../hooks/resourceQueries'
import { useQueryClient } from '@tanstack/react-query'
import { CardInformation } from '../components/card/CardInformation'
import { CardLegality } from '../components/card/CardLegality'
import { useCurrentUser } from '../providers/UserProvider'
import { RulingList } from '../components/RulingList'
import Autocomplete from '@mui/material/Autocomplete'
import { UiStoreQueries, useUiStore } from '../providers/UiStoreProvider'
import { errorMessage, privateApi, refreshCache } from '../api'
import { useConfirm } from 'material-ui-confirm'
import { useSnackbar } from 'notistack'
import { toSlugId } from '../utils/slugIdUtils'
import { cardCorners, getImageUrl } from '../utils/imageUrl'

const PREFIX = 'CardDetailView'

const classes = {
  unselected: `${PREFIX}-unselected`,
  selected: `${PREFIX}-selected`,
}

const StyledContainer = styled(Container)(({ theme }) => ({
  [`& .${classes.unselected}`]: {
    borderColor: 'lightgrey',
  },

  [`& .${classes.selected}`]: {
    borderColor: theme.palette.primary.main,
    backgroundColor: theme.palette.secondary.light,
    color: theme.palette.secondary.contrastText,
  },
}))

export function CardDetailView(): JSX.Element {
  const params = useParams<{ id: string }>()
  const { cards, packs, invalidateData } = useUiStore()
  const query = useCard(params.id!)
  const queryClient = useQueryClient()
  // With the card id: the route keeps this component for another card, which starts with
  // its first printing
  const [pickedVersion, setPickedVersion] = useState<{ cardId: string; index: number }>()
  const [deletionModalOpen, setDeletionModalOpen] = useState(false)
  const [renameModalOpen, setRenameModalOpen] = useState(false)
  const [deletionReplacementCardId, setDeletionReplacementCardId] = useState('')
  const [newCardId, setNewCardId] = useState('')
  const [newName, setNewName] = useState('')
  const [newNameExtra, setNewNameExtra] = useState('')
  const { isDataAdmin } = useCurrentUser()
  const confirm = useConfirm()
  const { enqueueSnackbar } = useSnackbar()

  const navigate = useNavigate()

  if (query.isPending) {
    return <Loading />
  }
  if (query.isError) {
    return <RequestError requestError={errorMessage(query.error)} />
  }

  const card = query.data
  const chosenVersionIndex =
    pickedVersion?.cardId === card.id && pickedVersion.index < card.versions.length
      ? pickedVersion.index
      : 0
  const chosenVersion = card.versions[chosenVersionIndex]

  const imageWidth = card.type === 'treaty' ? 450 : 300

  const setIdFromNameAndExtra = (name: string | undefined, name_extra: string | undefined) => {
    const baseName = name || ''
    const extra = name_extra || ''
    const newId = baseName + (extra.length > 0 ? ' ' + extra : '')
    setNewCardId(toSlugId(newId))
  }

  const setNameAndGenerateId = (name: string) => {
    setNewName(name)
    setIdFromNameAndExtra(name, newNameExtra)
  }

  const setNameExtraAndGenerateId = (nameExtra: string) => {
    setNewNameExtra(nameExtra)
    setIdFromNameAndExtra(newName, nameExtra)
  }

  // The server replaces the card in every decklist that contains it
  function invalidateDecks() {
    void queryClient.invalidateQueries({ queryKey: UiStoreQueries.PUBLISHED_DECKLISTS })
    void queryClient.invalidateQueries({ queryKey: ResourceQueries.allUserDecks })
    void queryClient.invalidateQueries({ queryKey: ResourceQueries.allDecks })
    void queryClient.invalidateQueries({ queryKey: ResourceQueries.allDecklists })
  }

  async function confirmDeletion() {
    const { confirmed } = await confirm({
      title: 'Delete Card',
      description: 'Do you really want to delete this card?',
      confirmationText: 'Delete',
    })
    if (!confirmed) {
      return
    }
    privateApi.Card.delete({
      cardId: card.id,
      query: { replacement: deletionReplacementCardId || undefined },
    })
      .then(() => Promise.all([invalidateData(), refreshCache(`/cards/${card.id}`, '/decklists')]))
      .then(() => {
        // Only marked: loading the card again here would show its 404 before navigating away
        void queryClient.invalidateQueries({
          queryKey: ResourceQueries.card(card.id),
          refetchType: 'none',
        })
        invalidateDecks()
        if (deletionReplacementCardId) {
          navigate(`/card/${deletionReplacementCardId}`)
        } else {
          navigate('/cards')
        }
        setDeletionModalOpen(false)
      })
      .catch((error) => {
        console.log(error)
        enqueueSnackbar("The card couldn't be deleted!", { variant: 'error' })
      })
  }

  async function confirmRename() {
    const { confirmed } = await confirm({
      title: 'Rename Card',
      description: 'Do you really want to rename this card?',
      confirmationText: 'Rename',
    })
    if (!confirmed) {
      return
    }
    privateApi.Card.rename({
      cardId: card.id,
      body: {
        existingCardId: card.id,
        newCardId: newCardId,
        name: newName,
        nameExtra: newNameExtra,
      },
    })
      .then(() =>
        Promise.all([
          invalidateData(),
          refreshCache(`/cards/${card.id}`, `/cards/${newCardId}`, '/decklists'),
        ])
      )
      .then(() => {
        // Only marked: loading the old card here would show its 404 before navigating away
        void queryClient.invalidateQueries({
          queryKey: ResourceQueries.card(card.id),
          refetchType: 'none',
        })
        invalidateDecks()
        navigate(`/card/${newCardId}`)
        setRenameModalOpen(false)
      })
      .catch((error) => {
        console.log(error)
        enqueueSnackbar(`The card couldn't be renamed: ${errorMessage(error)}`, {
          variant: 'error',
        })
      })
  }

  return (
    <StyledContainer style={{ paddingTop: '5px', paddingBottom: '20px' }}>
      <Card sx={{ marginX: 1 }}>
        <CardContent>
          <Box
            sx={{
              display: 'grid',
              columnGap: 5,
              rowGap: { xs: 5, md: 0 },
              gridTemplateColumns: { xs: '1fr', md: '7fr 5fr' },
              gridTemplateRows: { md: 'auto 1fr' },
              gridTemplateAreas: {
                xs: '"info" "image" "rulings"',
                md: '"info image" "rulings image"',
              },
            }}
          >
            <Box sx={{ gridArea: 'info', minWidth: 0 }}>
              <CardInformation cardWithVersions={card} currentVersion={chosenVersion} />
              {card.versions.length > 1 && (
                <Box>
                  <Tabs
                    value={chosenVersionIndex}
                    onChange={(_, newValue: number) =>
                      setPickedVersion({ cardId: card.id, index: newValue })
                    }
                    variant="scrollable"
                    scrollButtons="auto"
                    slotProps={{
                      indicator: {
                        style: {
                          top: 0,
                        },
                      },
                    }}
                  >
                    {card.versions.map((v, index) => (
                      <Tab
                        key={v.pack_id}
                        value={index}
                        label={
                          <Typography variant="caption">
                            {packs.find((p) => p.id === v.pack_id)?.name || 'Unknown Pack'}
                          </Typography>
                        }
                        className={
                          chosenVersionIndex === index ? classes.selected : classes.unselected
                        }
                      />
                    ))}
                  </Tabs>
                </Box>
              )}
            </Box>
            <Box
              sx={{
                gridArea: 'image',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              {chosenVersion && (
                <Box sx={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
                  <img
                    src={getImageUrl(chosenVersion.image_url)}
                    style={{
                      maxWidth: imageWidth,
                      width: '100%',
                      height: 'auto',
                      borderRadius: cardCorners,
                    }}
                  />
                </Box>
              )}
              <Box sx={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
                <CardLegality card={card} maxWidth={imageWidth} />
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
                <Button
                  component={RouterLink}
                  to={`/decks?cards=${encodeURIComponent(card.id)}`}
                  variant="outlined"
                  color="secondary"
                  fullWidth
                  style={{ marginTop: 10, maxWidth: imageWidth }}
                >
                  Decks With This Card
                </Button>
              </Box>
              {isDataAdmin() && (
                <Box sx={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
                  <Button
                    variant="contained"
                    color="secondary"
                    fullWidth
                    onClick={() => navigate(`/card/${card.id}/edit`)}
                    style={{ marginTop: 10, maxWidth: imageWidth }}
                  >
                    Edit this Card
                  </Button>
                </Box>
              )}
              {isDataAdmin() && (
                <Box sx={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
                  <Button
                    variant="outlined"
                    color="secondary"
                    fullWidth
                    onClick={() => setRenameModalOpen(true)}
                    style={{ marginTop: 10, maxWidth: imageWidth }}
                  >
                    Rename this Card
                  </Button>
                </Box>
              )}
              {isDataAdmin() && (
                <Box sx={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
                  <Button
                    variant="outlined"
                    color="error"
                    fullWidth
                    onClick={() => setDeletionModalOpen(true)}
                    style={{ marginTop: 10, maxWidth: imageWidth }}
                  >
                    Delete this Card
                  </Button>
                </Box>
              )}
            </Box>
            <Box sx={{ gridArea: 'rulings', minWidth: 0 }}>
              <RulingList cardId={card.id} rulings={card.rulings} />
            </Box>
          </Box>
        </CardContent>
      </Card>
      <Dialog
        open={deletionModalOpen}
        onClose={() => setDeletionModalOpen(false)}
        disableScrollLock
      >
        <DialogTitle>Delete Card {card.name}</DialogTitle>
        <DialogContent>
          <Grid container spacing={1}>
            <Grid size={12}>
              <Autocomplete
                id="combo-box-cardId"
                autoHighlight
                options={[...cards].sort((a, b) => a.id.localeCompare(b.id))}
                getOptionLabel={(option) => `${option.id}`}
                value={cards.find((item) => item.id === deletionReplacementCardId) || null}
                renderInput={(params) => (
                  <TextField {...params} fullWidth label="Replacement Card" variant="outlined" />
                )}
                onChange={(e, value) => {
                  setDeletionReplacementCardId(value?.id || '')
                }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" color="secondary" onClick={() => setDeletionModalOpen(false)}>
            Cancel
          </Button>
          <Button variant="contained" color="error" onClick={() => confirmDeletion()}>
            Delete Card
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={renameModalOpen} onClose={() => setRenameModalOpen(false)} disableScrollLock>
        <DialogTitle>Rename Card {card.name}</DialogTitle>
        <DialogContent>
          <Grid container spacing={1}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                required
                id="name"
                label="Name"
                value={newName}
                onChange={(e) => setNameAndGenerateId(e.target.value)}
                variant="outlined"
                size="small"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                id="name_extra"
                label="Name Extra"
                value={newNameExtra}
                onChange={(e) => setNameExtraAndGenerateId(e.target.value)}
                variant="outlined"
                size="small"
              />
            </Grid>
            <Grid size={12}>
              <TextField
                disabled
                required
                id="id"
                label="Card ID (generated from Name + Name Extra)"
                value={newCardId}
                fullWidth
                variant="outlined"
                size="small"
                slotProps={{
                  inputLabel: { shrink: true },
                }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" color="secondary" onClick={() => setRenameModalOpen(false)}>
            Cancel
          </Button>
          <Button variant="contained" color="secondary" onClick={() => confirmRename()}>
            Rename Card
          </Button>
        </DialogActions>
      </Dialog>
    </StyledContainer>
  )
}
