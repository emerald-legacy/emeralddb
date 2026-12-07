import { PublishedDecklistWithExtraInfo } from '@5rdb/api'
import {
  Box,
  Button,
  List,
  Pagination,
  Paper,
  Stack,
  Typography,
  useMediaQuery,
} from '@mui/material'
import { useState, type JSX } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { publicApi } from '../api'
import { UiStoreQueries, useUiStore } from '../providers/UiStoreProvider'
import { DeckFilterPanel } from '../components/deck/DeckFilterPanel'
import { DeckListFilters } from '../components/deck/DeckListFilters'
import { DeckRow } from '../components/deck/DeckListRow'
import {
  activeFilterCount,
  DeckFilters,
  formatOptions,
  NO_FILTERS,
} from '../components/deck/deckListFilters'
import {
  comparePublishedDecks,
  matchesPublishedFilters,
  PUBLISHED_DECK_SORTS,
  PublishedDeckSort,
} from '../components/deck/publishedDeckFilters'

const PAGE_SIZE = 50

function publishedOn(deck: PublishedDecklistWithExtraInfo): string {
  return deck.published_date
    ? new Date(deck.published_date).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : ''
}

// The searched cards are in the URL, so a card page can link to its decks
export function DecksView(): JSX.Element {
  const { formats, cards: allCards } = useUiStore()
  const [searchParams, setSearchParams] = useSearchParams()
  const cards = searchParams.get('cards') ?? ''
  const { data: decks = [], isPending } = useQuery({
    queryKey: cards
      ? [...UiStoreQueries.PUBLISHED_DECKLISTS, cards]
      : UiStoreQueries.PUBLISHED_DECKLISTS,
    queryFn: () =>
      publicApi.Decklist.findPublished(cards ? { query: { cards } } : {}).then((response) =>
        response.data()
      ),
    placeholderData: keepPreviousData,
  })
  const [otherFilters, setOtherFilters] = useState<DeckFilters>(NO_FILTERS)
  const filters = { ...otherFilters, cards: cards.split(',').filter(Boolean) }
  const [sort, setSortState] = useState<PublishedDeckSort>('published')
  const [page, setPage] = useState(1)
  const isSmOrBigger = useMediaQuery('(min-width:600px)')

  function setFilters(newFilters: DeckFilters) {
    setOtherFilters(newFilters)
    const newCards = newFilters.cards.join(',')
    if (newCards !== cards) {
      setSearchParams(newCards ? { cards: newCards } : {}, { replace: true })
    }
    setPage(1)
  }
  function setSort(newSort: PublishedDeckSort) {
    setSortState(newSort)
    setPage(1)
  }

  const withoutFormatFilter = decks.filter((deck) =>
    matchesPublishedFilters(deck, filters, { ignoreFormat: true })
  )
  const shown = withoutFormatFilter
    .filter((deck) => matchesPublishedFilters(deck, filters))
    .sort(comparePublishedDecks(sort))
  const pageCount = Math.ceil(shown.length / PAGE_SIZE)
  const onPage = shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const formatName = (id: string) => formats.find((format) => format.id === id)?.name ?? id

  return (
    <Box sx={{ pb: 4, maxWidth: 1400, mx: 'auto', px: 1 }}>
      <Stack spacing={2}>
        <Typography variant="h4">Decks</Typography>
        <DeckFilterPanel
          query={filters.query}
          onQueryChange={(query) => setFilters({ ...filters, query })}
          placeholder="Search by name, stronghold, role or creator"
          filterCount={activeFilterCount({ ...filters, query: '' })}
          filterControls={
            <DeckListFilters
              filters={filters}
              onFiltersChange={setFilters}
              formatOptions={formatOptions(
                formats,
                decks.map((deck) => deck.format),
                withoutFormatFilter.map((deck) => deck.format)
              )}
              sort={sort}
              sortOptions={PUBLISHED_DECK_SORTS}
              onSortChange={setSort}
              cards={allCards}
              stacked={!isSmOrBigger}
            />
          }
          showFilters={decks.length > 0}
          shownCount={shown.length}
        />
        <Typography color="text.secondary">
          {isPending
            ? 'Loading decks…'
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
        {onPage.length > 0 && (
          <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
            <List disablePadding>
              {onPage.map((deck) => {
                const by = [deck.username, publishedOn(deck)]
                return (
                  <DeckRow
                    key={deck.id}
                    href={`/decks/${deck.id}`}
                    name={
                      <>
                        {deck.name || 'Untitled Deck'}
                        <Typography component="span" variant="body2" color="text.secondary">
                          {' '}
                          v{deck.version_number}
                        </Typography>
                      </>
                    }
                    primaryClan={deck.primary_clan}
                    secondaryClan={deck.secondary_clan}
                    details={[formatName(deck.format), deck.stronghold?.name, deck.role?.name]
                      .filter(Boolean)
                      .join(', ')}
                    badges={
                      !isSmOrBigger && (
                        <Typography variant="body2" color="text.secondary" noWrap>
                          {by.join(', ')}
                        </Typography>
                      )
                    }
                    trailing={
                      isSmOrBigger && (
                        <Box sx={{ textAlign: 'right', minWidth: 120 }}>
                          <Typography variant="body2">{deck.username}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            {publishedOn(deck)}
                          </Typography>
                        </Box>
                      )
                    }
                    compact={!isSmOrBigger}
                  />
                )
              })}
            </List>
          </Paper>
        )}
        {pageCount > 1 && (
          <Box sx={{ display: 'flex', justifyContent: 'center' }}>
            <Pagination
              count={pageCount}
              page={page}
              onChange={(_, value) => {
                setPage(value)
                window.scrollTo(0, 0)
              }}
              color="secondary"
              siblingCount={isSmOrBigger ? 1 : 0}
            />
          </Box>
        )}
      </Stack>
    </Box>
  )
}
