import {
  Box,
  Button,
  Checkbox,
  Chip,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material'
import type { JSX } from 'react'
import { CardFactionIcon } from '../card/CardFactionIcon'
import { clans } from '../../utils/enums'
import { activeFilterCount, DeckFilters, FormatOption, NO_FILTERS } from './deckListFilters'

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
  stacked: boolean
}): JSX.Element {
  const { filters, onFiltersChange, ownDecks } = props
  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="subtitle2" gutterBottom>
          Format
        </Typography>
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
          {props.formatOptions.map((option) => {
            const selected = filters.format === option.id
            return (
              <Chip
                key={option.id}
                label={`${option.name} (${option.count})`}
                color={selected ? 'secondary' : 'default'}
                variant={selected ? 'filled' : 'outlined'}
                aria-pressed={selected}
                onClick={() => onFiltersChange({ ...filters, format: option.id })}
              />
            )
          })}
        </Stack>
      </Box>
      <Box>
        <Typography variant="subtitle2" gutterBottom>
          Clan
        </Typography>
        <ToggleButtonGroup
          value={filters.clans}
          onChange={(_, value: string[]) => onFiltersChange({ ...filters, clans: value })}
          size="small"
          sx={{ flexWrap: 'wrap' }}
        >
          {clans.map((clan) => (
            <ToggleButton key={clan.id} value={clan.id} aria-label={clan.name} sx={{ px: 1.25 }}>
              <Tooltip title={clan.name}>
                <Box component="span" sx={{ fontSize: 22, lineHeight: 1 }}>
                  <CardFactionIcon faction={clan.id} colored />
                </Box>
              </Tooltip>
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>
      <Stack
        direction={props.stacked ? 'column' : 'row'}
        spacing={props.stacked ? 0 : 2}
        sx={{ flexWrap: 'wrap', alignItems: props.stacked ? 'stretch' : 'center' }}
      >
        {ownDecks && (
          <>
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
          </>
        )}
        <FormControl size="small" sx={{ minWidth: 160, mt: props.stacked ? 1 : 0 }}>
          <InputLabel id="deck-sort-label">Sort by</InputLabel>
          <Select
            labelId="deck-sort-label"
            label="Sort by"
            value={props.sort}
            onChange={(e) => {
              const sort = props.sortOptions.find((option) => option.id === e.target.value)
              if (sort) {
                props.onSortChange(sort.id)
              }
            }}
          >
            {props.sortOptions.map((option) => (
              <MenuItem key={option.id} value={option.id}>
                {option.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        {activeFilterCount(filters) > 0 && (
          <Button color="secondary" onClick={() => onFiltersChange(NO_FILTERS)}>
            Clear Filters
          </Button>
        )}
      </Stack>
    </Stack>
  )
}
