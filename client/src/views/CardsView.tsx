import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  Divider,
  FormControlLabel,
  Grid,
  MenuItem,
  Select,
  Stack,
  Typography,
  useMediaQuery,
} from '@mui/material'
import { DataGrid, GridColDef, GridRowParams, MuiEvent } from '@mui/x-data-grid'
import { useNavigate, useLocation } from 'react-router'
import { useUiStore } from '../providers/UiStoreProvider'
import { convertTraitList } from '../utils/cardTextUtils'
import { capitalize } from '../utils/stringUtils'
import { compareBinderOrder } from '../utils/binderOrder'
import { useState, useEffect, useMemo, useCallback, type JSX } from 'react'
import { applyFilters, CardFilter, FilterState, initialState } from '../components/CardFilter'
import { useFormatLegality } from '../hooks/useFormatLegality'
import { useCollection } from '../hooks/useCollection'
import { CardWithVersions } from '@5rdb/api'
import { createFilterFromUrlSearchParams } from './cardsUrlFilter'
import { CardInformation } from '../components/card/CardInformation'
import { Loading } from '../components/Loading'
import { CardLink } from '../components/card/CardLink'
import { CardImageOrText } from '../components/card/CardImageOrText'
import { Pagination } from '@mui/material'

interface NameProps {
  id: string
  name: string
}

interface TableCard {
  id: string
  name: NameProps
  faction: string
  type: string
  traits: string
  deck: string
  cost: string
  military: string
  political: string
  glory: string
  strength: string
}

enum DisplayMode {
  LIST = 'list',
  IMAGES = 'images',
  FULL = 'full',
}

enum SortMode {
  NAME = 'name',
  PACK_POSITION = 'pack_position',
  BINDER = 'binder',
}

export function CardsView(): JSX.Element {
  const PAGE_SIZE = 60

  const { cards, packs, cycles, traits, validCardVersionForFormat } = useUiStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [filter, setFilter] = useState<FilterState | undefined>(undefined)
  const formatLegality = useFormatLegality(filter?.format || undefined)
  const collection = useCollection().data
  const [modalCard, setModalCard] = useState<CardWithVersions | undefined>(undefined)
  const [urlParams, setUrlParams] = useState<string>('')
  const [cardModalOpen, setCardModalOpen] = useState(false)
  const [displayMode, setDisplayMode] = useState<DisplayMode>(DisplayMode.LIST)
  const [sortMode, setSortMode] = useState<SortMode>(SortMode.NAME)
  const [page, setPage] = useState(0)
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null)
  const isMdOrBigger = useMediaQuery('(min-width:600px)')

  // Handle URL parameter changes in useEffect to prevent render-phase setState
  useEffect(() => {
    // Needs the packs (for a cycle) and the cards (one match opens it); runs again once loaded
    if (cards.length === 0 || packs.length === 0) {
      return
    }
    if (location.search !== urlParams) {
      const urlSearchParams = new URLSearchParams(location.search)
      const previousSearchParams = new URLSearchParams(urlParams)

      // Update filter if pack/cycle/query changed
      if (
        urlSearchParams.get('pack') != previousSearchParams.get('pack') ||
        urlSearchParams.get('cycle') != previousSearchParams.get('cycle') ||
        urlSearchParams.get('query') != previousSearchParams.get('query')
      ) {
        const urlParamFilter = createFilterFromUrlSearchParams(
          urlSearchParams,
          packs,
          filter || initialState
        )
        setFilter(urlParamFilter)

        const urlFilteredCards = applyFilters(cards, formatLegality.data?.cards, urlParamFilter)
        if (urlFilteredCards.length === 1) {
          // Replaces the search in the history: Back would land on it and jump here again
          navigate(`/card/${urlFilteredCards[0].id}`, { replace: true })
        }
      }

      // Update display and sort mode from URL
      const displayParam = urlSearchParams.get('display')
      const sortParam = urlSearchParams.get('sort')

      if (displayParam) {
        setDisplayMode(displayParam as DisplayMode)
      }
      if (sortParam) {
        setSortMode(sortParam as SortMode)
      }

      setUrlParams(location.search)
    }
  }, [location.search, urlParams, packs, cards, formatLegality.data, navigate])

  // Create urlSearchParams for use in render
  const urlSearchParams = new URLSearchParams(location.search)
  const hasCollection = collection?.updated_at != null
  const onlyOwned = hasCollection && urlSearchParams.get('owned') === '1'

  // ALL HOOKS MUST BE CALLED BEFORE ANY CONDITIONAL RETURNS
  const filteredCards = useMemo(() => {
    const shown = filter ? applyFilters(cards, formatLegality.data?.cards, filter) : cards
    return onlyOwned ? shown.filter((card) => (collection?.card_copies[card.id] ?? 0) > 0) : shown
  }, [cards, formatLegality.data, filter, onlyOwned, collection])

  const findCardVersion = useCallback(
    (card: CardWithVersions) => {
      const versionsWithFilteredPacks = filter?.packs
        ? card.versions.filter((v) => filter.packs.includes(v.pack_id))
        : card.versions

      const validFormatVersion = filter?.format && validCardVersionForFormat(card.id, filter.format)

      const candidateVersions = validFormatVersion
        ? [validFormatVersion]
        : versionsWithFilteredPacks.length > 0
          ? versionsWithFilteredPacks
          : card.versions

      if (filter?.text) {
        const query = filter.text.toLocaleLowerCase().trim()
        const artistMatch = candidateVersions.find((v) =>
          v.illustrator?.toLocaleLowerCase().includes(query)
        )
        if (artistMatch) {
          return artistMatch
        }
      }

      return candidateVersions[0]
    },
    [filter, validCardVersionForFormat]
  )

  const calculatePackIndex = useCallback(
    (card: CardWithVersions): { packIndex: string; cardIndex: string } => {
      const dummy = {
        packIndex: '9999',
        cardIndex: '999',
      }
      const cardVersion = findCardVersion(card)
      if (!cardVersion) {
        return dummy
      }
      const pack = packs.filter((pack) => pack.id === cardVersion.pack_id)[0]
      if (!pack) {
        return dummy
      }
      const cycle = cycles.filter((cycle) => cycle.id === pack.cycle_id)[0]
      const cyclePosition = (cycle?.position || 99) * 100
      const packPosition = pack.position
      let cardPosition = cardVersion.position || '999'
      while (cardPosition.length < 3) {
        cardPosition = '0' + cardPosition
      }
      return {
        packIndex: (cyclePosition + packPosition).toString(),
        cardIndex: cardPosition,
      }
    },
    [packs, cycles, findCardVersion]
  )

  const sortCardsByPackIndex = useCallback(
    (cardA: CardWithVersions, cardB: CardWithVersions) => {
      const aIndex = calculatePackIndex(cardA)
      const bIndex = calculatePackIndex(cardB)

      const indexCompare = aIndex.packIndex.localeCompare(bIndex.packIndex)
      return indexCompare === 0 ? aIndex.cardIndex.localeCompare(bIndex.cardIndex) : indexCompare
    },
    [calculatePackIndex]
  )

  const sortedCards = useMemo(() => {
    const sorted = [...filteredCards]
    if (sortMode === SortMode.NAME) {
      return sorted.sort((a, b) => a.id.localeCompare(b.id))
    } else if (sortMode === SortMode.BINDER) {
      return sorted.sort(compareBinderOrder)
    } else {
      return sorted.sort(sortCardsByPackIndex)
    }
  }, [filteredCards, sortMode, sortCardsByPackIndex])

  const startIndexInclusive = page * PAGE_SIZE
  const endIndexExclusive = startIndexInclusive + PAGE_SIZE

  const currentCards = useMemo(
    () => sortedCards.slice(startIndexInclusive, endIndexExclusive),
    [sortedCards, startIndexInclusive, endIndexExclusive]
  )

  const handleCardClick = useCallback(
    (params: GridRowParams<TableCard>, event: MuiEvent<React.MouseEvent<HTMLElement>>) => {
      const target = event.target as HTMLElement
      if (target.tagName === 'A' || target.closest('a')) {
        event.stopPropagation()
        return
      }
      setModalCard(cards.find((card) => card.id === params.row.id))
      setCardModalOpen(true)
    },
    [cards]
  )

  const handleImageClick = useCallback(
    (cardId: string) => {
      setModalCard(cards.find((card) => card.id === cardId))
      setCardModalOpen(true)
    },
    [cards]
  )

  // NOW we can do conditional returns after all hooks are called
  if (cards.length === 0) {
    return <Loading />
  }

  const goToCardPage = (id: string) => {
    navigate(`/card/${id}`)
  }

  function CardModal(): JSX.Element {
    if (!modalCard) {
      return <div />
    }
    return (
      <Dialog open={cardModalOpen} onClose={() => setCardModalOpen(false)} disableScrollLock>
        <DialogContent>
          <CardInformation
            cardWithVersions={modalCard}
            clickable
            currentVersion={findCardVersion(modalCard)}
          />
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" color="secondary" onClick={() => setCardModalOpen(false)}>
            Close
          </Button>
          <Button onClick={() => goToCardPage(modalCard.id)} color="secondary" variant="contained">
            Go To Card Page
          </Button>
        </DialogActions>
      </Dialog>
    )
  }

  function Selectors(): JSX.Element {
    const sortOptions = [
      {
        option: SortMode.NAME,
        label: 'Sort by Name',
      },
      {
        option: SortMode.PACK_POSITION,
        label: 'Sort by Pack Position',
      },
      {
        option: SortMode.BINDER,
        label: 'Sort in Binder Order',
      },
    ]

    const displayOptions = [
      {
        option: DisplayMode.LIST,
        label: 'Table View',
      },
      {
        option: DisplayMode.IMAGES,
        label: 'Image View',
      },
      {
        option: DisplayMode.FULL,
        label: 'Text + Image View',
      },
    ]

    const pageCount = Math.ceil(filteredCards.length / PAGE_SIZE)

    return (
      <Box
        sx={{
          paddingBottom: 2,
        }}
      >
        <Grid container spacing={1}>
          <Grid size={{ xs: 6, sm: 3 }}>
            <Select
              value={displayMode}
              label="Display Mode"
              onChange={(event) => {
                const newMode = (event.target.value as DisplayMode) || DisplayMode.LIST
                setDisplayMode(newMode)
                urlSearchParams.set('display', newMode)
                navigate({
                  pathname: '/cards',
                  search: urlSearchParams.toString(),
                })
              }}
              variant={'outlined'}
              size="small"
              fullWidth
            >
              {displayOptions.map((option) => (
                <MenuItem key={option.option} value={option.option}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </Grid>
          <Grid hidden={displayMode === DisplayMode.LIST} size={{ xs: 6, sm: 3 }}>
            <Select
              value={sortMode}
              label="Sort Mode"
              onChange={(event) => {
                const newMode = (event.target.value as SortMode) || SortMode.NAME
                setSortMode(newMode)
                urlSearchParams.set('sort', newMode)
                navigate({
                  pathname: '/cards',
                  search: urlSearchParams.toString(),
                })
              }}
              variant={'outlined'}
              size="small"
              fullWidth
            >
              {sortOptions.map((option) => (
                <MenuItem key={option.option} value={option.option}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </Grid>
          <Grid hidden={displayMode === DisplayMode.LIST} size={{ xs: 12, sm: 6 }}>
            <Box style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              <Pagination
                count={pageCount}
                page={page + 1}
                onChange={(e, value) => setPage(value - 1)}
                color={'secondary'}
                shape={'rounded'}
                size={isMdOrBigger ? 'large' : 'medium'}
                siblingCount={isMdOrBigger ? 1 : 0}
                style={{ padding: '7px 0' }}
              />
            </Box>
          </Grid>
        </Grid>
      </Box>
    )
  }

  const cardCount = `${filteredCards.length.toLocaleString()} ${filteredCards.length === 1 ? 'card' : 'cards'}`

  const onFilterChanged = (newFilter: FilterState) => {
    setFilter(newFilter)
    setPage(0)
  }

  const setOnlyOwned = (owned: boolean) => {
    if (owned) {
      urlSearchParams.set('owned', '1')
    } else {
      urlSearchParams.delete('owned')
    }
    navigate({ pathname: '/cards', search: urlSearchParams.toString() })
    setPage(0)
  }

  const countRow = (
    <Stack direction="row" sx={{ alignItems: 'center', columnGap: 3, flexWrap: 'wrap' }}>
      <Typography color="text.secondary">{cardCount}</Typography>
      {hasCollection && (
        <FormControlLabel
          control={
            <Checkbox
              checked={onlyOwned}
              onChange={(event) => setOnlyOwned(event.target.checked)}
            />
          }
          label="Only My Collection"
        />
      )}
    </Stack>
  )

  if (displayMode === DisplayMode.LIST) {
    const tableCards: TableCard[] = filteredCards.map((card) => {
      const mil =
        card.military !== null && card.military !== undefined
          ? card.military
          : card.military_bonus !== null && card.military_bonus !== undefined
            ? card.military_bonus
            : card.type === 'character' || card.type === 'attachment'
              ? '-'
              : ''
      const pol =
        card.political !== null && card.political !== undefined
          ? card.political
          : card.political_bonus !== null && card.political_bonus !== undefined
            ? card.political_bonus
            : card.type === 'character' || card.type === 'attachment'
              ? '-'
              : ''

      return {
        id: card.id,
        name: { id: card.id, name: card.name },
        faction: capitalize(card.faction),
        type: capitalize(card.type),
        traits: convertTraitList(card.traits || [], traits),
        deck: capitalize(card.side),
        cost: card.cost || '',
        military: mil,
        political: pol,
        glory: card.glory !== null ? '' + card.glory : '',
        strength: card.strength || card.strength_bonus || '',
      }
    })

    const columns: GridColDef[] = [
      {
        field: 'name',
        headerName: 'Name',
        flex: 5,
        disableColumnMenu: true,
        renderCell: (params) => {
          const nameProps = params.value as NameProps
          return (
            <div>
              <CardLink
                cardId={nameProps.id}
                sameTab
                format={filter?.format}
                hoveredCardId={hoveredCardId}
                onHover={setHoveredCardId}
              />
            </div>
          )
        },
        sortComparator: (v1, v2) => (v1 as NameProps).name.localeCompare((v2 as NameProps).name),
      },
      {
        field: 'traits',
        headerName: 'Traits',
        disableColumnMenu: true,
        flex: isMdOrBigger ? 3 : 5,
        renderCell: (params) => (
          <em>
            <b>{params.value}</b>
          </em>
        ),
      },
      { field: 'type', headerName: 'Type', disableColumnMenu: true, flex: 2, minWidth: 90 },
      {
        field: 'faction',
        headerName: 'Faction',
        disableColumnMenu: true,
        flex: 2,
      },
      { field: 'deck', headerName: 'Deck', disableColumnMenu: true, flex: 1 },
      { field: 'cost', headerName: 'Cost', disableColumnMenu: true, flex: 1, minWidth: 64 },
      {
        field: 'military',
        headerName: 'Mil',
        disableColumnMenu: true,
        flex: 1,
      },
      {
        field: 'political',
        headerName: 'Pol',
        disableColumnMenu: true,
        flex: 1,
      },
      {
        field: 'glory',
        headerName: 'Glory',
        disableColumnMenu: true,
        flex: 1,
      },
      {
        field: 'strength',
        headerName: 'Str',
        disableColumnMenu: true,
        flex: 1,
      },
    ]

    return (
      <Box sx={{ pb: 4, maxWidth: 1400, mx: 'auto', px: 1 }}>
        <Stack spacing={2}>
          <Typography variant="h4">Cards</Typography>
          <CardFilter
            onFilterChanged={onFilterChanged}
            resultCount={filteredCards.length}
            filterState={filter || initialState}
          />
          {countRow}
          <Card>
            <CardContent>
              <Selectors />
              <div onMouseLeave={() => setHoveredCardId(null)}>
                <DataGrid
                  disableRowSelectionOnClick
                  columns={columns}
                  rows={tableCards}
                  pageSizeOptions={[50]}
                  initialState={{
                    pagination: { paginationModel: { pageSize: 50 } },
                  }}
                  autoHeight
                  density="compact"
                  columnVisibilityModel={{
                    traits: isMdOrBigger,
                    faction: isMdOrBigger,
                    deck: isMdOrBigger,
                    military: isMdOrBigger,
                    political: isMdOrBigger,
                    glory: isMdOrBigger,
                    strength: isMdOrBigger,
                  }}
                  onRowClick={handleCardClick}
                  sx={{
                    '& .MuiTablePagination-displayedRows': {
                      margin: 0,
                      display: 'flex',
                      alignItems: 'center',
                    },
                    '& .MuiTablePagination-toolbar': {
                      alignItems: 'center',
                    },
                    '& .MuiTablePagination-spacer': {
                      flex: '1 1 100%',
                    },
                    '& .MuiDataGrid-footerContainer': {
                      justifyContent: 'flex-end',
                    },
                  }}
                />
              </div>
            </CardContent>
          </Card>
        </Stack>
        <CardModal />
      </Box>
    )
  }

  if (displayMode === DisplayMode.IMAGES) {
    return (
      <Box sx={{ pb: 4, maxWidth: 1400, mx: 'auto', px: 1 }}>
        <Stack spacing={2}>
          <Typography variant="h4">Cards</Typography>
          <CardFilter
            onFilterChanged={onFilterChanged}
            resultCount={filteredCards.length}
            filterState={filter || initialState}
          />
          {countRow}
          <Card>
            <CardContent>
              <Selectors />
              <Box>
                <Grid container spacing={1}>
                  {currentCards.map((card) => (
                    <Grid key={card.id} size={{ xs: 6, sm: 4, md: 3, lg: 2 }}>
                      <Box
                        sx={{
                          margin: '0 auto',
                        }}
                      >
                        <CardImageOrText
                          cardId={card.id}
                          onClick={handleImageClick}
                          cardVersion={findCardVersion(card)}
                        />
                      </Box>
                    </Grid>
                  ))}
                </Grid>
              </Box>
              <Box sx={{ pt: 2 }}>
                <Selectors />
              </Box>
            </CardContent>
          </Card>
        </Stack>
        <CardModal />
      </Box>
    )
  }
  return (
    <Box sx={{ pb: 4, maxWidth: 1400, mx: 'auto', px: 1 }}>
      <Stack spacing={2}>
        <Typography variant="h4">Cards</Typography>
        <CardFilter
          onFilterChanged={onFilterChanged}
          resultCount={filteredCards.length}
          filterState={filter || initialState}
        />
        {countRow}
        <Card>
          <CardContent>
            <Selectors />
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            {currentCards.map((card, index) => (
              <Box key={card.id}>
                {index > 0 && <Divider sx={{ my: 3 }} />}
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <CardInformation
                      cardWithVersions={card}
                      clickable
                      currentVersion={findCardVersion(card)}
                    />
                    <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
                      <Button
                        onClick={() => goToCardPage(card.id)}
                        color="secondary"
                        variant="contained"
                      >
                        Go To Card Page
                      </Button>
                    </Box>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Box
                      sx={{
                        maxWidth: '300px',
                        margin: '0 auto',
                      }}
                    >
                      <CardImageOrText
                        cardId={card.id}
                        onClick={handleImageClick}
                        cardVersion={findCardVersion(card)}
                        showFab={false}
                      />
                    </Box>
                  </Grid>
                </Grid>
              </Box>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <Selectors />
          </CardContent>
        </Card>
      </Stack>
      <CardModal />
    </Box>
  )
}
