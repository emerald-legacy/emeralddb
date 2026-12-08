import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { Loading } from '../components/Loading'
import { useUiStore } from '../providers/UiStoreProvider'
import { useState, type JSX } from 'react'
import { Format } from '@5rdb/api'
import { privateApi } from '../api'
import { useSnackbar } from 'notistack'
import { useQueryClient } from '@tanstack/react-query'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import { refreshCards } from '../hooks/resourceQueries'
import { CycleList } from '../components/CycleList'
import {
  DeckRules,
  deckRulesOf,
  DeckRulesFields,
  STANDARD_DECK_RULES,
} from '../components/format/DeckRulesFields'

export function EditFormatsView(): JSX.Element {
  const { cards, formats, invalidateData } = useUiStore()
  const queryClient = useQueryClient()
  const [formatId, setFormatId] = useState('')
  const [formatName, setFormatName] = useState('')
  const [legalPacks, setLegalPacks] = useState<string[]>([])
  const [isSupported, setIsSupported] = useState(false)
  const [position, setPosition] = useState(0)
  const [maintainer, setMaintainer] = useState('')
  const [description, setDescription] = useState('')
  const [infoLink, setInfoLink] = useState('')
  const [deckRules, setDeckRules] = useState<DeckRules>(STANDARD_DECK_RULES)
  const [modalOpen, setModalOpen] = useState(false)
  const [packModalOpen, setPackModalOpen] = useState(false)
  const [formatToDelete, setFormatToDelete] = useState<Format | null>(null)
  const { enqueueSnackbar } = useSnackbar()

  if (!formats) {
    return <Loading />
  }

  function openEditModal(format: Format) {
    setFormatId(format.id)
    setFormatName(format.name)
    setLegalPacks(format.legal_packs || [])
    setIsSupported(format.supported)
    setPosition(format.position)
    setMaintainer(format.maintainer || '')
    setDescription(format.description || '')
    setInfoLink(format.info_link || '')
    setDeckRules(deckRulesOf(format))
    setModalOpen(true)
  }

  function openCreateModal() {
    setFormatId('')
    setFormatName('')
    setLegalPacks([])
    setIsSupported(false)
    setPosition(0)
    setMaintainer('')
    setDescription('')
    setInfoLink('')
    setDeckRules(STANDARD_DECK_RULES)
    setModalOpen(true)
  }

  function saveFormat() {
    privateApi.Format.update({
      id: formatId,
      body: {
        name: formatName,
        legal_packs: legalPacks,
        supported: isSupported,
        position: position,
        maintainer: maintainer || null,
        description: description || null,
        info_link: infoLink || null,
        ...deckRules,
      },
    })
      .then(() => invalidateData())
      .then(() => {
        setFormatId('')
        setFormatName('')
        setLegalPacks([])
        setIsSupported(false)
        setPosition(0)
        setMaintainer('')
        setDescription('')
        setInfoLink('')
        setDeckRules(STANDARD_DECK_RULES)
        setModalOpen(false)
        enqueueSnackbar('Successfully posted format!', { variant: 'success' })
      })
      .catch((error) => {
        console.log(error)
        enqueueSnackbar("The format couldn't be posted!", { variant: 'error' })
      })
  }

  async function confirmDeleteFormat() {
    if (!formatToDelete) {
      return
    }
    const formatId = formatToDelete.id
    const changedCardIds = cards
      .filter(
        (card) => card.banned_in?.includes(formatId) || card.restricted_in?.includes(formatId)
      )
      .map((card) => card.id)
    try {
      await privateApi.Format.delete({ id: formatId })
      await Promise.all([invalidateData(), refreshCards(queryClient, changedCardIds)])
      enqueueSnackbar(`Deleted the format ${formatToDelete.name}.`, { variant: 'success' })
      setFormatToDelete(null)
    } catch (error) {
      console.log(error)
      enqueueSnackbar("The format couldn't be deleted!", { variant: 'error' })
    }
  }

  function compareFormats(a: Format, b: Format): number {
    return a.position - b.position || a.id.localeCompare(b.id)
  }

  const sortedFormats = formats.sort(compareFormats)

  return (
    <Box sx={{ maxWidth: 1400, mx: 'auto', mt: 2, px: 1, pb: 4 }}>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          mb: 2,
        }}
      >
        <Typography variant="h4">Formats</Typography>
        <Button variant="contained" color="secondary" onClick={() => openCreateModal()}>
          Add New Format
        </Button>
      </Box>
      <Card>
        <CardContent>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableCell>Position</TableCell>
                <TableCell>Format ID</TableCell>
                <TableCell>Format Display Name</TableCell>
                <TableCell>Supported in Deckbuilding</TableCell>
                <TableCell>Maintainer</TableCell>
                <TableCell>Description</TableCell>
                <TableCell>Info Link</TableCell>
                <TableCell>Number of Legal Packs</TableCell>
                <TableCell>Cards per Deck</TableCell>
                <TableCell>Actions</TableCell>
              </TableHead>
              <TableBody>
                {sortedFormats.map((format) => (
                  <TableRow key={format.id}>
                    <TableCell>{format.position}</TableCell>
                    <TableCell>{format.id}</TableCell>
                    <TableCell>{format.name}</TableCell>
                    <TableCell>{format.supported ? 'Yes' : 'No'}</TableCell>
                    <TableCell>{format.maintainer || 'N/A'}</TableCell>
                    <TableCell>{format.description || 'N/A'}</TableCell>
                    <TableCell>
                      {format.info_link ? <a href={format.info_link}>{format.info_link}</a> : 'N/A'}
                    </TableCell>
                    <TableCell>{format.legal_packs?.length || 0}</TableCell>
                    <TableCell>
                      {format.deck_minimum}–{format.deck_maximum}
                    </TableCell>
                    <TableCell>
                      <IconButton
                        color="secondary"
                        onClick={() => openEditModal(format)}
                        size="large"
                      >
                        <EditIcon />
                      </IconButton>
                      <IconButton
                        color="error"
                        onClick={() => setFormatToDelete(format)}
                        size="large"
                        aria-label={`Delete ${format.name}`}
                      >
                        <DeleteIcon />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </CardContent>
      </Card>
      <Dialog open={modalOpen} onClose={() => setModalOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>{formatId === '' ? 'Create New Format' : 'Edit Format'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              value={position}
              variant="outlined"
              fullWidth
              onChange={(e) => setPosition(Number.parseInt(e.target.value))}
              label="Position"
              type="number"
              size="small"
            />
            <TextField
              value={formatId}
              variant="outlined"
              fullWidth
              onChange={(e) => setFormatId(e.target.value)}
              label="Format ID"
              size="small"
            />
            <TextField
              value={formatName}
              variant="outlined"
              fullWidth
              onChange={(e) => setFormatName(e.target.value)}
              label="Format Display Name"
              size="small"
            />
            <TextField
              value={maintainer}
              multiline
              rows={2}
              variant="outlined"
              fullWidth
              onChange={(e) => setMaintainer(e.target.value)}
              label="Maintainer"
              size="small"
            />
            <TextField
              value={description}
              multiline
              rows={3}
              variant="outlined"
              fullWidth
              onChange={(e) => setDescription(e.target.value)}
              label="Description"
              size="small"
            />
            <TextField
              value={infoLink}
              variant="outlined"
              fullWidth
              onChange={(e) => setInfoLink(e.target.value)}
              label="Link for further information"
              size="small"
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={isSupported}
                  onChange={(value) => setIsSupported(value.target.checked)}
                />
              }
              label="Supported in Deckbuilding"
              labelPlacement="start"
            />
            <Button
              fullWidth
              variant="contained"
              color="secondary"
              onClick={() => setPackModalOpen(true)}
            >
              Legal Packs
              {legalPacks.length > 0 && ` (Selected: ${legalPacks.length})`}
            </Button>
            <DeckRulesFields rules={deckRules} onChange={setDeckRules} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" color="secondary" onClick={() => setModalOpen(false)}>
            Close
          </Button>
          <Button variant="contained" color="secondary" onClick={() => saveFormat()}>
            Save Format
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={formatToDelete !== null} onClose={() => setFormatToDelete(null)}>
        <DialogTitle>Delete {formatToDelete?.name}?</DialogTitle>
        <DialogContent>
          <Stack spacing={1}>
            <Typography>
              The format "{formatToDelete?.name}" ({formatToDelete?.id}) is deleted, and cards are
              no longer banned or restricted in it.
            </Typography>
            <Typography>
              Decks of this format keep it: the deck builder shows them with an illegal format, and
              the front page counts them as "Other". To hide a format from the deck builder but keep
              its decks legal, untick "Supported in Deckbuilding" instead.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setFormatToDelete(null)} variant="outlined" autoFocus>
            Cancel
          </Button>
          <Button onClick={confirmDeleteFormat} variant="contained" color="error">
            Delete Format
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={packModalOpen} onClose={() => setPackModalOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Select Legal Packs</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 1 }}>
            <CycleList
              withCheckbox
              rootLabel="All Packs"
              onSelection={(selectedPacks, _) => {
                setLegalPacks(selectedPacks)
              }}
              selectedPacks={legalPacks}
              selectedCycles={[]}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            variant="outlined"
            color="secondary"
            onClick={() => setPackModalOpen(false)}
            fullWidth
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
