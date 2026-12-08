import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import type { Format } from '@5rdb/api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSnackbar } from 'notistack'
import { useState, type JSX } from 'react'
import DeleteIcon from '@mui/icons-material/Delete'
import { errorMessage, privateApi, publicApi } from '../api'
import { Loading } from '../components/Loading'
import { FormatDialog, newFormat } from '../components/format/FormatDialog'
import { refreshCards, ResourceQueries } from '../hooks/resourceQueries'
import { useUiStore } from '../providers/UiStoreProvider'

function decks(count: number): string {
  return count === 1 ? '1 deck' : `${count.toLocaleString()} decks`
}

function FormatRow(props: {
  format: Format
  deckCount: number | undefined
  onEdit: () => void
  onDelete: () => void
}): JSX.Element {
  const { format } = props
  const details = [
    format.id,
    props.deckCount !== undefined && decks(props.deckCount),
    `${format.deck_minimum}–${format.deck_maximum} cards`,
    `${format.legal_packs?.length ?? 0} packs`,
  ].filter(Boolean)
  return (
    <ListItem
      disablePadding
      divider
      secondaryAction={
        <Tooltip title={`Delete ${format.name}`}>
          <IconButton edge="end" onClick={props.onDelete} aria-label={`Delete ${format.name}`}>
            <DeleteIcon />
          </IconButton>
        </Tooltip>
      }
    >
      <ListItemButton onClick={props.onEdit} sx={{ gap: 2, py: 1, pr: 8 }}>
        <Typography
          color="text.secondary"
          sx={{ width: 32, flex: 'none', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
          aria-label={`Position ${format.position}`}
        >
          {format.position}
        </Typography>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', columnGap: 1 }}>
            <Typography sx={{ fontWeight: 500 }}>{format.name}</Typography>
            {!format.supported && (
              <Chip size="small" variant="outlined" label="Not in the deck builder" />
            )}
          </Stack>
          <Typography variant="body2" color="text.secondary" noWrap>
            {details.join(', ')}
          </Typography>
          {format.description && (
            <Typography variant="body2" color="text.secondary" noWrap>
              {format.description}
            </Typography>
          )}
        </Box>
      </ListItemButton>
    </ListItem>
  )
}

export function EditFormatsView(): JSX.Element {
  const { cards, formats, invalidateData, isLoading } = useUiStore()
  const queryClient = useQueryClient()
  const { enqueueSnackbar } = useSnackbar()
  const { data: statistics } = useQuery({
    queryKey: ResourceQueries.statistics,
    queryFn: () => publicApi.Statistics.find().then((response) => response.data()),
  })
  const [editing, setEditing] = useState<{ format: Format; isNew: boolean } | null>(null)
  const [saving, setSaving] = useState(false)
  const [formatToDelete, setFormatToDelete] = useState<Format | null>(null)

  if (isLoading) {
    return <Loading />
  }

  const sortedFormats = [...formats].sort(
    (a, b) => a.position - b.position || a.id.localeCompare(b.id)
  )
  const deckCount = (formatId: string) =>
    statistics &&
    (statistics.decks_per_format.find((count) => count.format === formatId)?.decks ?? 0)

  function openNew() {
    const lastPosition = Math.max(0, ...formats.map((format) => format.position))
    setEditing({ format: newFormat(lastPosition + 1), isNew: true })
  }

  async function saveFormat(format: Format) {
    const { id, ...body } = format
    setSaving(true)
    try {
      await privateApi.Format.update({ id, body })
      await invalidateData()
      enqueueSnackbar(`Saved ${format.name}.`, { variant: 'success' })
      setEditing(null)
    } catch (error) {
      enqueueSnackbar(`The format couldn't be saved: ${errorMessage(error)}`, {
        variant: 'error',
      })
    } finally {
      setSaving(false)
    }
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
      enqueueSnackbar(`Deleted ${formatToDelete.name}.`, { variant: 'success' })
      setFormatToDelete(null)
    } catch (error) {
      enqueueSnackbar(`The format couldn't be deleted: ${errorMessage(error)}`, {
        variant: 'error',
      })
    }
  }

  const decksOfDeleted = formatToDelete ? deckCount(formatToDelete.id) : undefined

  return (
    <Stack sx={{ maxWidth: 1000, mx: 'auto', mt: 2, px: 1, pb: 4, gap: 3 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ gap: 2, justifyContent: 'space-between', alignItems: { sm: 'flex-end' } }}
      >
        <Stack sx={{ gap: 1 }}>
          <Typography variant="h5" component="h1">
            Formats
          </Typography>
          <Typography color="text.secondary" sx={{ maxWidth: '70ch' }}>
            The formats players can build decks in, in the order every list on the site shows them.
            Select a format to change it.
          </Typography>
        </Stack>
        <Button
          variant="contained"
          color="secondary"
          onClick={openNew}
          sx={{ flex: 'none', alignSelf: { xs: 'flex-start', sm: 'auto' } }}
        >
          New format
        </Button>
      </Stack>
      <Paper variant="outlined">
        <List disablePadding aria-label="Formats">
          {sortedFormats.map((format) => (
            <FormatRow
              key={format.id}
              format={format}
              deckCount={deckCount(format.id)}
              onEdit={() => setEditing({ format, isNew: false })}
              onDelete={() => setFormatToDelete(format)}
            />
          ))}
        </List>
      </Paper>
      {editing && (
        <FormatDialog
          format={editing.format}
          isNew={editing.isNew}
          existingIds={formats.map((format) => format.id)}
          saving={saving}
          onSave={(format) => void saveFormat(format)}
          onClose={() => setEditing(null)}
        />
      )}
      <Dialog open={formatToDelete !== null} onClose={() => setFormatToDelete(null)}>
        <DialogTitle>Delete {formatToDelete?.name}?</DialogTitle>
        <DialogContent>
          <Stack spacing={1}>
            <Typography>
              The format "{formatToDelete?.name}" ({formatToDelete?.id}) is deleted, and cards are
              no longer banned or restricted in it.
            </Typography>
            <Typography>
              {decksOfDeleted
                ? `${decks(decksOfDeleted)} of this format keep it: `
                : 'Decks of this format keep it: '}
              the deck builder shows them with an illegal format, and the front page counts them as
              "Other". To hide a format from the deck builder but keep its decks legal, untick
              "Players can build decks in it" instead.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setFormatToDelete(null)} variant="outlined" autoFocus>
            Cancel
          </Button>
          <Button onClick={() => void confirmDeleteFormat()} variant="contained" color="error">
            Delete format
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}
