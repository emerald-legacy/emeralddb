import { Format, UserDeck } from '@5rdb/api'
import {
  Box,
  Button,
  Chip,
  Collapse,
  Drawer,
  Grid,
  InputAdornment,
  List,
  ListItemButton,
  Paper,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material'
import { useConfirm } from 'material-ui-confirm'
import { useSnackbar } from 'notistack'
import { useState, type JSX } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { refreshDecks } from '../../hooks/resourceQueries'
import { privateApi, refreshCache } from '../../api'
import { UiStoreQueries, useUiStore } from '../../providers/UiStoreProvider'
import { DecklistTabs } from './DecklistTabs'
import { DeckListFilters } from './DeckListFilters'
import { DeckListRow } from './DeckListRow'
import {
  activeFilterCount,
  compareDecks,
  DeckFilters,
  DeckSort,
  latestVersion,
  matchesFilters,
  NO_FILTERS,
} from './deckListFilters'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import LinkIcon from '@mui/icons-material/Link'
import SearchIcon from '@mui/icons-material/Search'
import FilterListIcon from '@mui/icons-material/FilterList'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import { EmeraldDBLink } from '../EmeraldDBLink'

function sortFormats(a: Format, b: Format): number {
  return a.position - b.position || a.name.localeCompare(b.name)
}

export function DeckTabs(props: { decks: UserDeck[]; onDeckUpdated: () => void }): JSX.Element {
  const { decks } = props
  const { formats } = useUiStore()
  const confirm = useConfirm()
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()
  const [currentDeckId, setCurrentDeckId] = useState<string | undefined>()
  const [filters, setFilters] = useState<DeckFilters>(NO_FILTERS)
  const [sort, setSort] = useState<DeckSort>('edited')
  const [grouped, setGrouped] = useState(true)
  const [collapsed, setCollapsed] = useState<string[]>([])
  const [filtersOpen, setFiltersOpen] = useState(false)
  const isLgOrBigger = useMediaQuery('(min-width:1200px)')
  const isSmOrBigger = useMediaQuery('(min-width:600px)')

  function chooseDeck(deckId: string) {
    setCurrentDeckId(deckId === currentDeckId ? undefined : deckId)
  }

  async function confirmDeletion(deckId: string) {
    const { confirmed } = await confirm({
      title: 'Delete Deck',
      description: 'Do you really want to delete this deck and all of its decklists?',
      confirmationText: 'Delete',
    })
    if (!confirmed) {
      return
    }
    const versionIds = (decks.find((deck) => deck.id === deckId)?.versions ?? []).map(
      (version) => version.id
    )
    privateApi.Deck.delete({ deckId: deckId })
      .then(() =>
        Promise.all([refreshCache('/decklists'), refreshDecks(queryClient, [deckId], versionIds)])
      )
      .then(() => {
        props.onDeckUpdated()
        setCurrentDeckId(undefined)
        enqueueSnackbar('The deck was deleted successfully!', { variant: 'success' })
        void queryClient.invalidateQueries({ queryKey: UiStoreQueries.PUBLISHED_DECKLISTS })
      })
      .catch((error) => {
        console.log(error)
        enqueueSnackbar("The deck couldn't be deleted!", { variant: 'error' })
      })
  }

  const formatOf = (deck: UserDeck) => latestVersion(deck)?.format
  const formatName = (id: string | undefined) => formats.find((f) => f.id === id)?.name ?? id
  // The format buttons count the decks that the other filters leave
  const withoutFormatFilter = decks.filter((deck) =>
    matchesFilters(deck, filters, { ignoreFormat: true })
  )
  const shown = withoutFormatFilter
    .filter((deck) => matchesFilters(deck, filters))
    .sort(compareDecks(sort))
  const deckFormats = formats.filter((f) => decks.some((deck) => formatOf(deck) === f.id))
  deckFormats.sort(sortFormats)
  const formatOptions = [{ id: 'all', name: 'All', count: withoutFormatFilter.length }].concat(
    deckFormats.map((f) => ({
      id: f.id,
      name: f.name,
      count: withoutFormatFilter.filter((deck) => formatOf(deck) === f.id).length,
    }))
  )
  // Decks with a format that's gone, or without a version, get a group of their own
  const otherDecks = shown.filter((deck) => !deckFormats.some((f) => f.id === formatOf(deck)))
  const groups = grouped
    ? deckFormats
        .map((f) => ({
          id: f.id,
          name: f.name,
          decks: shown.filter((deck) => formatOf(deck) === f.id),
        }))
        .concat([{ id: 'other', name: 'Other', decks: otherDecks }])
        .filter((group) => group.decks.length > 0)
    : [{ id: 'all', name: '', decks: shown }]

  // A deck that the filters hide is no longer shown as selected
  const currentDeck = shown.find((d) => d.id === currentDeckId)
  const latestDecklistId = currentDeck && latestVersion(currentDeck)?.id
  const showList = isLgOrBigger || !currentDeck
  // The search stays outside the filter panel on phones
  const panelFilterCount = activeFilterCount({ ...filters, query: '' })
  const filterControls = (
    <DeckListFilters
      filters={filters}
      onFiltersChange={setFilters}
      formatOptions={formatOptions}
      sort={sort}
      onSortChange={setSort}
      grouped={grouped}
      onGroupedChange={setGrouped}
      stacked={!isSmOrBigger}
    />
  )

  return (
    <Stack spacing={2}>
      {showList && (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Stack spacing={2}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <TextField
                size="small"
                fullWidth
                placeholder={isSmOrBigger ? 'Search by name, stronghold or role' : 'Search'}
                value={filters.query}
                onChange={(e) => setFilters({ ...filters, query: e.target.value })}
                slotProps={{
                  htmlInput: { 'aria-label': 'Search decks' },
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon />
                      </InputAdornment>
                    ),
                  },
                }}
              />
              {!isSmOrBigger && decks.length > 0 && (
                <Button
                  variant="outlined"
                  color="secondary"
                  startIcon={<FilterListIcon />}
                  onClick={() => setFiltersOpen(true)}
                  sx={{ flex: 'none' }}
                >
                  Filters{panelFilterCount > 0 ? ` (${panelFilterCount})` : ''}
                </Button>
              )}
              <Box sx={{ flex: 'none' }}>
                <EmeraldDBLink href={`/builder/create/new`}>
                  <Button variant="contained" color="secondary">
                    {isSmOrBigger ? 'Create New Deck' : 'New'}
                  </Button>
                </EmeraldDBLink>
              </Box>
            </Stack>
            {isSmOrBigger && decks.length > 0 && filterControls}
          </Stack>
        </Paper>
      )}
      <Drawer
        anchor="bottom"
        open={filtersOpen && !isSmOrBigger}
        onClose={() => setFiltersOpen(false)}
      >
        <Stack spacing={2} sx={{ p: 2 }}>
          <Typography variant="h6">Filters</Typography>
          {filterControls}
          <Button variant="contained" color="secondary" onClick={() => setFiltersOpen(false)}>
            Show {shown.length} {shown.length === 1 ? 'Deck' : 'Decks'}
          </Button>
        </Stack>
      </Drawer>
      <Grid container spacing={2}>
        {showList && (
          <Grid size={{ xs: 12, lg: 5, xl: 4 }}>
            <Stack spacing={2}>
              <Typography color="text.secondary">
                {decks.length === 0
                  ? 'You have no decks yet. Create New Deck starts your first one.'
                  : shown.length === decks.length
                    ? `${decks.length} ${decks.length === 1 ? 'deck' : 'decks'}`
                    : `${shown.length} of ${decks.length} decks`}
              </Typography>
              {decks.length > 0 && shown.length === 0 && (
                <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
                  <Typography gutterBottom>No decks match these filters.</Typography>
                  <Button color="secondary" onClick={() => setFilters(NO_FILTERS)}>
                    Clear Filters
                  </Button>
                </Paper>
              )}
              {groups.map((group) => {
                const open = !collapsed.includes(group.id)
                return (
                  <Paper key={group.id} variant="outlined" sx={{ overflow: 'hidden' }}>
                    {grouped && (
                      <ListItemButton
                        onClick={() =>
                          setCollapsed(
                            open
                              ? [...collapsed, group.id]
                              : collapsed.filter((c) => c !== group.id)
                          )
                        }
                        sx={{ bgcolor: 'action.hover', gap: 1 }}
                        aria-expanded={open}
                      >
                        <ExpandMoreIcon
                          sx={{
                            transform: open ? 'none' : 'rotate(-90deg)',
                            transition: 'transform 150ms',
                          }}
                        />
                        <Typography variant="subtitle1" sx={{ fontWeight: 500, flex: 1 }}>
                          {group.name}
                        </Typography>
                        <Chip size="small" label={group.decks.length} />
                      </ListItemButton>
                    )}
                    <Collapse in={open}>
                      <List disablePadding>
                        {group.decks.map((deck) => (
                          <DeckListRow
                            key={deck.id}
                            deck={deck}
                            selected={deck.id === currentDeckId}
                            formatName={grouped ? undefined : formatName(formatOf(deck))}
                            compact={!isSmOrBigger}
                            onSelect={() => chooseDeck(deck.id)}
                          />
                        ))}
                      </List>
                    </Collapse>
                  </Paper>
                )
              })}
            </Stack>
          </Grid>
        )}
        <Grid size={{ xs: 12, lg: 7, xl: 8 }}>
          {/* Below the fixed header, so a deck from far down the list shows where it was picked */}
          <Box
            sx={{
              position: { lg: 'sticky' },
              top: { lg: 64 },
              maxHeight: { lg: 'calc(100vh - 80px)' },
              overflowY: { lg: 'auto' },
            }}
          >
            {currentDeck && (
              <Stack spacing={1}>
                {!isLgOrBigger && (
                  <Box>
                    <Button
                      color="secondary"
                      startIcon={<ArrowBackIcon />}
                      onClick={() => setCurrentDeckId(undefined)}
                    >
                      All Decks
                    </Button>
                  </Box>
                )}
                <Grid container spacing={1}>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <EmeraldDBLink href={`/builder/${currentDeck.id}/edit`}>
                      <Button
                        variant="contained"
                        color="secondary"
                        fullWidth
                        startIcon={<EditIcon />}
                      >
                        Edit Deck
                      </Button>
                    </EmeraldDBLink>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    {/* No link without a version: a disabled button lets clicks through to it */}
                    {latestDecklistId ? (
                      <EmeraldDBLink href={`/decks/${latestDecklistId}`}>
                        <Button
                          variant="contained"
                          color="secondary"
                          fullWidth
                          startIcon={<LinkIcon />}
                        >
                          Link (Latest Version)
                        </Button>
                      </EmeraldDBLink>
                    ) : (
                      <Button
                        variant="contained"
                        color="secondary"
                        fullWidth
                        startIcon={<LinkIcon />}
                        disabled
                      >
                        Link (Latest Version)
                      </Button>
                    )}
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <Button
                      variant="contained"
                      color="error"
                      fullWidth
                      onClick={() => confirmDeletion(currentDeck.id)}
                      startIcon={<DeleteIcon />}
                    >
                      Delete This Deck
                    </Button>
                  </Grid>
                </Grid>
                <DecklistTabs
                  deck={currentDeck}
                  currentDeckId={currentDeck.id}
                  onDecklistUpdated={props.onDeckUpdated}
                />
              </Stack>
            )}
            {!currentDeck && isLgOrBigger && decks.length > 0 && (
              <Paper
                variant="outlined"
                sx={{ p: 4, textAlign: 'center', color: 'text.secondary', borderStyle: 'dashed' }}
              >
                <Typography>Select a deck to see its versions and cards.</Typography>
              </Paper>
            )}
          </Box>
        </Grid>
      </Grid>
    </Stack>
  )
}
