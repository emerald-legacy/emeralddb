import { Pack } from '@5rdb/api'
import { styled } from '@mui/material/styles'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { useConfirm } from 'material-ui-confirm'
import { useSnackbar } from 'notistack'
import React, { useState, type JSX } from 'react'
import { useNavigate } from 'react-router'
import { privateApi } from '../api'
import { refreshCards } from '../hooks/resourceQueries'
import { useQueryClient } from '@tanstack/react-query'
import { Loading } from '../components/Loading'
import { useUiStore } from '../providers/UiStoreProvider'
import { toSlugId } from '../utils/slugIdUtils'
import CachedIcon from '@mui/icons-material/Cached'
import { EmeraldDBLink } from '../components/EmeraldDBLink'
import DownloadIcon from '@mui/icons-material/Download'

const PREFIX = 'ManageCyclesView'

const classes = {
  editButton: `${PREFIX}-editButton`,
  createButton: `${PREFIX}-createButton`,
  deleteButton: `${PREFIX}-deleteButton`,
  input: `${PREFIX}-input`,
}

// TODO jss-to-styled codemod: The Fragment root was replaced by div. Change the tag if needed.
const Root = styled('div')(({ theme }) => ({
  [`& .${classes.editButton}`]: {
    backgroundColor: theme.palette.warning.light,
    marginRight: theme.spacing(1),
    marginLeft: 'auto',
  },

  [`& .${classes.createButton}`]: {
    marginRight: theme.spacing(1),
    marginLeft: 'auto',
    marginTop: theme.spacing(2),
  },

  [`& .${classes.deleteButton}`]: {
    backgroundColor: theme.palette.error.light,
  },

  [`& .${classes.input}`]: {
    marginBottom: theme.spacing(1),
  },
}))

export function ManageCyclesView(): JSX.Element {
  const navigate = useNavigate()
  const { packs, cycles, cards, invalidateData } = useUiStore()
  const queryClient = useQueryClient()
  const [packModalOpen, setPackModalOpen] = useState(false)
  const [cycleModalOpen, setCycleModalOpen] = useState(false)

  const [packId, setPackId] = useState('')
  const [packName, setPackName] = useState('')
  const [packPosition, setPackPosition] = useState(0)
  const [editedCycleId, setEditedCycleId] = useState('')

  const [newCycleId, setNewCycleId] = useState('')
  const [cycleName, setCycleName] = useState('')
  const [cycleSize, setCycleSize] = useState(0)
  const [cyclePosition, setCyclePosition] = useState(0)

  const { enqueueSnackbar } = useSnackbar()
  const confirm = useConfirm()

  if (!packs || !cycles) {
    return <Loading />
  }

  const setPackIdAndName = (name: string) => {
    setPackId(toSlugId(name))
    setPackName(name)
  }

  const setCycleIdAndName = (name: string) => {
    setNewCycleId(toSlugId(name))
    setCycleName(name)
  }

  function packsForCycle(cycleId: string): Pack[] {
    return packs.filter((p) => p.cycle_id === cycleId)
  }

  // Rotating changes the printings' `rotated` flag, so these cards' cached details are outdated.
  function cardIdsForPacks(packIds: string[]): string[] {
    const ids = new Set(packIds)
    return cards
      .filter((card) => card.versions.some((version) => ids.has(version.pack_id)))
      .map((card) => card.id)
  }

  function openPackModal(cycleId: string) {
    setPackId('')
    setPackName('')
    setPackPosition(0)
    setEditedCycleId(cycleId)
    setPackModalOpen(true)
  }

  function openCycleModal() {
    setNewCycleId('')
    setCycleName('')
    setCycleSize(0)
    setCyclePosition(0)
    setCycleModalOpen(true)
  }

  async function createPack() {
    const { confirmed } = await confirm({
      title: 'Create Pack',
      description: 'Do you really want to create this pack?',
      confirmationText: 'Create',
    })
    if (!confirmed) {
      return
    }
    privateApi.Pack.save({
      id: packId,
      body: {
        cycle_id: editedCycleId,
        name: packName,
        position: packPosition,
      },
    })
      .then(() => invalidateData())
      .then(() => setPackModalOpen(false))
      .catch((error) => {
        console.log(error)
        enqueueSnackbar("The pack couldn't be created!", { variant: 'error' })
      })
  }

  async function createCycle() {
    const { confirmed } = await confirm({
      title: 'Create Cycle',
      description: 'Do you really want to create this cycle?',
      confirmationText: 'Create',
    })
    if (!confirmed) {
      return
    }
    privateApi.Cycle.save({
      id: newCycleId,
      body: {
        name: cycleName,
        size: cycleSize,
        position: cyclePosition,
        publisher: 'emerald-legacy',
      },
    })
      .then(() => invalidateData())
      .then(() => setCycleModalOpen(false))
      .catch((error) => {
        console.log(error)
        enqueueSnackbar("The cycle couldn't be created!", { variant: 'error' })
      })
  }

  async function confirmRotateCycle(cycleId: string) {
    const { confirmed } = await confirm({
      title: 'Confirm Rotation',
      description: 'Do you really want to rotate out this cycle?',
      confirmationText: 'Rotate Cycle',
    })
    if (!confirmed) {
      return
    }
    const cardIds = cardIdsForPacks(packsForCycle(cycleId).map((pack) => pack.id))
    try {
      await privateApi.Cycle.rotate({ id: cycleId })
      await Promise.all([invalidateData(), refreshCards(queryClient, cardIds)])
    } catch (error) {
      console.log(error)
      enqueueSnackbar("The cycle couldn't be rotated!", { variant: 'error' })
    }
  }

  async function confirmRotatePack(packId: string) {
    const { confirmed } = await confirm({
      title: 'Confirm Rotation',
      description: 'Do you really want to rotate out this pack?',
      confirmationText: 'Rotate Pack',
    })
    if (!confirmed) {
      return
    }
    const cardIds = cardIdsForPacks([packId])
    try {
      await privateApi.Pack.rotate({ id: packId })
      await Promise.all([invalidateData(), refreshCards(queryClient, cardIds)])
    } catch (error) {
      console.log(error)
      enqueueSnackbar("The pack couldn't be rotated!", { variant: 'error' })
    }
  }

  return (
    <Root>
      <Box sx={{ pb: 4 }}>
        <Grid container spacing={3}>
          <Grid size={12}>
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                mb: 2,
              }}
            >
              <Typography variant="h4">Cycles</Typography>
              <Button
                variant="contained"
                color="secondary"
                size="medium"
                onClick={() => openCycleModal()}
              >
                Add Cycle
              </Button>
            </Box>
          </Grid>
          {cycles.map((cycle) => (
            <Grid size={{ xs: 12, md: 6 }} key={cycle.id}>
              <Box
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1,
                  p: 1,
                  mb: 1,
                }}
              >
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    mb: 2,
                  }}
                >
                  <Typography
                    variant="subtitle1"
                    sx={{
                      fontWeight: 'bold',
                    }}
                  >
                    {cycle.rotated && (
                      <CachedIcon style={{ color: 'red', fontSize: 16, marginRight: 8 }} />
                    )}
                    {cycle.name}
                  </Typography>
                  <Tooltip title={cycle.rotated ? 'Rotated' : 'Rotate Cycle'}>
                    <span>
                      <IconButton
                        color="error"
                        onClick={() => confirmRotateCycle(cycle.id)}
                        disabled={cycle.rotated}
                        aria-label={`Rotate ${cycle.name}`}
                      >
                        <CachedIcon fontSize="large" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </Box>
                {packsForCycle(cycle.id).map((pack) => (
                  <Box
                    key={pack.id}
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 1,
                      ml: 4,
                      mb: 1,
                      p: 1,
                      bgcolor: 'action.hover',
                      borderRadius: 1,
                    }}
                  >
                    <Typography variant="body2">
                      {pack.rotated && (
                        <CachedIcon style={{ color: 'red', fontSize: 14, marginRight: 8 }} />
                      )}
                      <EmeraldDBLink href={`/admin/pack/${pack.id}/cards`}>
                        {pack.name}
                      </EmeraldDBLink>
                    </Typography>
                    <Box
                      sx={{
                        display: 'flex',
                        gap: 1,
                        alignItems: 'center',
                        ml: 'auto',
                        '& .MuiButton-root': { whiteSpace: 'nowrap' },
                      }}
                    >
                      <Button
                        variant="outlined"
                        color="secondary"
                        size="small"
                        onClick={() => navigate(`/admin/pack/${pack.id}/edit`)}
                      >
                        Edit Pack
                      </Button>
                      <Button
                        variant="outlined"
                        color="secondary"
                        size="small"
                        onClick={() => navigate(`/admin/pack/${pack.id}/cards`)}
                      >
                        Edit Pack Cards
                      </Button>
                      <Tooltip title="Download JSON">
                        <IconButton
                          color="secondary"
                          size="small"
                          href={`/api/packs/export/${pack.id}`}
                          download={`${pack.id}.json`}
                          aria-label={`Download JSON of ${pack.name}`}
                        >
                          <DownloadIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={pack.rotated ? 'Rotated' : 'Rotate Pack'}>
                        {/* A disabled button fires no events, so the tooltip needs the span */}
                        <span>
                          <IconButton
                            color="error"
                            onClick={() => confirmRotatePack(pack.id)}
                            disabled={pack.rotated}
                            aria-label={`Rotate ${pack.name}`}
                          >
                            <CachedIcon />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Box>
                  </Box>
                ))}
                <Box sx={{ ml: 4, mt: 2 }}>
                  <Button
                    variant="contained"
                    color="secondary"
                    size="small"
                    onClick={() => openPackModal(cycle.id)}
                  >
                    Add Pack
                  </Button>
                </Box>
              </Box>
            </Grid>
          ))}
        </Grid>
      </Box>
      <Dialog open={packModalOpen} onClose={() => setPackModalOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create New Pack</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              value={packName}
              variant="outlined"
              onChange={(e) => setPackIdAndName(e.target.value)}
              label="Pack Name"
              size="small"
            />
            <Box
              sx={{
                padding: 1.5,
                border: '1px solid lightgray',
                borderRadius: 1,
              }}
            >
              <Typography variant="body2">ID: {packId}</Typography>
            </Box>
            <TextField
              value={packPosition}
              variant="outlined"
              onChange={(e) => setPackPosition(Number.parseInt(e.target.value) || 0)}
              type="number"
              label="Pack Position"
              size="small"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" color="secondary" onClick={() => setPackModalOpen(false)}>
            Close
          </Button>
          <Button variant="contained" color="secondary" onClick={() => createPack()}>
            Create Pack
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={cycleModalOpen}
        onClose={() => setCycleModalOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Create New Cycle</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              value={cycleName}
              variant="outlined"
              onChange={(e) => setCycleIdAndName(e.target.value)}
              label="Cycle Name"
              size="small"
            />
            <Box
              sx={{
                padding: 1.5,
                border: '1px solid lightgray',
                borderRadius: 1,
              }}
            >
              <Typography variant="body2">ID: {newCycleId}</Typography>
            </Box>
            <TextField
              value={cycleSize}
              variant="outlined"
              onChange={(e) => setCycleSize(Number.parseInt(e.target.value) || 0)}
              type="number"
              label="Cycle Size"
              size="small"
            />
            <TextField
              value={cyclePosition}
              variant="outlined"
              onChange={(e) => setCyclePosition(Number.parseInt(e.target.value) || 0)}
              type="number"
              label="Cycle Position"
              size="small"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" color="secondary" onClick={() => setCycleModalOpen(false)}>
            Close
          </Button>
          <Button variant="contained" color="secondary" onClick={() => createCycle()}>
            Create Cycle
          </Button>
        </DialogActions>
      </Dialog>
    </Root>
  )
}
