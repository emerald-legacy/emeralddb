import type { CardWithVersions } from '@5rdb/api'
import {
  Autocomplete,
  Button,
  Checkbox,
  createFilterOptions,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
} from '@mui/material'
import type { JSX } from 'react'
import { ClanToggleButtons } from '../ClanToggleButtons'
import { activeFilterCount, DeckFilters, FormatOption, NO_FILTERS } from './deckListFilters'

// GET /decklists answers 400 above this
const MAX_SEARCHED_CARDS = 10

const cardFilterOptions = createFilterOptions<CardWithVersions>({ limit: 50 })

function cardLabel(card: CardWithVersions): string {
  return card.name_extra ? `${card.name} ${card.name_extra}` : card.name
}

export function DeckListFilters<Sort extends string>(props: {
  filters: DeckFilters
  onFiltersChange: (filters: DeckFilters) => void
  formatOptions: FormatOption[]
  sort: Sort
  sortOptions: { id: Sort; label: string }[]
  onSortChange: (sort: Sort) => void
  // Only for your own decks: "Hide illegal decks", "Only published decks", "Group by format"
  ownDecks?: {
    grouped: boolean
    onGroupedChange: (grouped: boolean) => void
  }
  // Only for published decks: the cards to search for
  cards?: CardWithVersions[]
  stacked: boolean
}): JSX.Element {
  const { filters, onFiltersChange, ownDecks } = props
  const fieldWidth = props.stacked ? undefined : 200
  const clearButton = activeFilterCount(filters) > 0 && (
    <Button color="secondary" onClick={() => onFiltersChange(NO_FILTERS)} sx={{ flex: 'none' }}>
      Clear Filters
    </Button>
  )
  return (
    <Stack spacing={1}>
      <Stack
        direction={props.stacked ? 'column' : 'row'}
        spacing={1}
        sx={{ alignItems: props.stacked ? 'stretch' : 'center', flexWrap: 'wrap', rowGap: 1 }}
      >
        <ClanToggleButtons
          selected={filters.clans}
          onChange={(clans) => onFiltersChange({ ...filters, clans })}
        />
        <TextField
          select
          size="small"
          label="Format"
          value={filters.format}
          onChange={(e) => onFiltersChange({ ...filters, format: e.target.value })}
          sx={{ width: fieldWidth }}
        >
          {props.formatOptions.map((option) => (
            <MenuItem key={option.id} value={option.id}>
              {option.id === 'all' ? 'All formats' : option.name} ({option.count})
            </MenuItem>
          ))}
        </TextField>
        {props.cards && (
          <Autocomplete
            multiple
            size="small"
            options={props.cards}
            filterOptions={cardFilterOptions}
            getOptionLabel={cardLabel}
            getOptionDisabled={() => filters.cards.length >= MAX_SEARCHED_CARDS}
            value={props.cards.filter((card) => filters.cards.includes(card.id))}
            onChange={(_, cards) =>
              onFiltersChange({ ...filters, cards: cards.map((card) => card.id) })
            }
            renderInput={(params) => <TextField {...params} label="Contains cards" />}
            sx={{ minWidth: props.stacked ? undefined : 280, flex: props.stacked ? undefined : 1 }}
          />
        )}
        <TextField
          select
          size="small"
          label="Sort by"
          value={props.sort}
          onChange={(e) => {
            const sort = props.sortOptions.find((option) => option.id === e.target.value)
            if (sort) {
              props.onSortChange(sort.id)
            }
          }}
          sx={{ width: fieldWidth }}
        >
          {props.sortOptions.map((option) => (
            <MenuItem key={option.id} value={option.id}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
        {!ownDecks && clearButton}
      </Stack>
      {ownDecks && (
        <Stack
          direction={props.stacked ? 'column' : 'row'}
          spacing={props.stacked ? 0 : 2}
          sx={{ flexWrap: 'wrap', alignItems: props.stacked ? 'stretch' : 'center' }}
        >
          <FormControlLabel
            control={
              <Checkbox
                color="secondary"
                checked={filters.hideIllegal}
                onChange={(e) => onFiltersChange({ ...filters, hideIllegal: e.target.checked })}
              />
            }
            label="Hide illegal decks"
          />
          <FormControlLabel
            control={
              <Checkbox
                color="secondary"
                checked={filters.publishedOnly}
                onChange={(e) => onFiltersChange({ ...filters, publishedOnly: e.target.checked })}
              />
            }
            label="Only published decks"
          />
          <FormControlLabel
            control={
              <Switch
                color="secondary"
                checked={ownDecks.grouped}
                onChange={(e) => ownDecks.onGroupedChange(e.target.checked)}
              />
            }
            label="Group by format"
          />
          {clearButton}
        </Stack>
      )}
    </Stack>
  )
}
