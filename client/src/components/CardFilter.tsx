import { useEffect, useReducer, useRef, useState, type JSX, type ReactNode } from 'react'
import { CardLegalityReason, CardWithVersions, Cycle, FormatLegality, Pack, Trait } from '@5rdb/api'
import {
  Autocomplete,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  InputAdornment,
  MenuItem,
  Paper,
  Popover,
  Slider,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import TuneIcon from '@mui/icons-material/Tune'
import FilterListIcon from '@mui/icons-material/FilterList'
import { ClanToggleButtons } from './ClanToggleButtons'
import { factions, cardTypes, sides, elements, roleRestrictions } from '../utils/enums'
import { CardTypeIcon } from './card/CardTypeIcon'
import { useUiStore } from '../providers/UiStoreProvider'
import { CycleList } from './CycleList'
import useDebounce from '../hooks/useDebounce'
import { deepEqual } from '../utils/deepEqual'
import { ElementSymbol } from './card/ElementSymbol'
import {
  isFullRange,
  matchesStatRanges,
  parseStatQuery,
  Stat,
  StatRange,
  StatRanges,
  statRangeText,
  stats,
} from './cardStats'

export interface FilterState {
  text: string
  factions: string[]
  cardTypes: string[]
  sides: string[]
  traits: string[]
  actions: string[]
  keywords: string[]
  elements: string[]
  roleRestrictions: string[]
  packs: string[]
  cycles: string[]
  isUnique: string
  stats: StatRanges
  format: string
  restricted: 'true' | 'false' | 'only'
  banned: 'true' | 'false' | 'only'
  illegal: 'true' | 'false'
}

type FilterAction =
  { type: 'replace'; filter: FilterState } | { type: 'change'; changes: Partial<FilterState> }

const triggeredAbilities: { name: string; searchText: string; icon?: string }[] = [
  { name: 'Action', searchText: '<b>Action:</b>' },
  { name: 'Conflict Action', searchText: '<b>Conflict Action:</b>' },
  {
    name: 'Conflict Action',
    searchText: '<b>[conflict-military] Conflict Action:</b>',
    icon: 'conflict-military',
  },
  {
    name: 'Conflict Action',
    searchText: '<b>[conflict-political] Conflict Action:</b>',
    icon: 'conflict-political',
  },
  { name: 'Reaction', searchText: '<b>Reaction:</b>' },
  { name: 'Forced Reaction', searchText: '<b>Forced Reaction:</b>' },
  { name: 'Interrupt', searchText: '<b>Interrupt:</b>' },
  { name: 'Forced Interrupt', searchText: '<b>Forced Interrupt:</b>' },
  { name: 'Duel Challenge', searchText: '<b>Duel Challenge:</b>' },
  { name: 'Duel Focus', searchText: '<b>Duel Focus:</b>' },
  { name: 'Duel Strike', searchText: '<b>Duel Strike:</b>' },
]

const keywords = [
  'Ancestral',
  'Composure',
  'Courtesy',
  'Covert',
  'Disguised',
  'Eminent',
  'Legendary',
  'Limited',
  'No attachments',
  'No duels',
  'Pride',
  'Rally',
  'Restricted',
  'Sincerity',
  'Support',
  'Thriving',
]

function replaceSpecialCharacters(text: string): string {
  return text
    .toLocaleLowerCase()
    .trim()
    .replaceAll('ā', 'a')
    .replaceAll('ō', 'o')
    .replaceAll('ū', 'u')
    .replaceAll('é', 'e')
    .replaceAll('è', 'e')
    .replaceAll('ê', 'e')
    .replaceAll('ë', 'e')
    .replaceAll('á', 'a')
    .replaceAll('à', 'a')
    .replaceAll('â', 'a')
    .replaceAll('ä', 'a')
    .replaceAll('í', 'i')
    .replaceAll('ì', 'i')
    .replaceAll('î', 'i')
    .replaceAll('ï', 'i')
    .replaceAll('ó', 'o')
    .replaceAll('ò', 'o')
    .replaceAll('ô', 'o')
    .replaceAll('ö', 'o')
    .replaceAll('ú', 'u')
    .replaceAll('ù', 'u')
    .replaceAll('û', 'u')
    .replaceAll('ü', 'u')
    .replaceAll('ñ', 'n')
    .replaceAll('ç', 'c')
}

function buildTriggeredAbilityVariants(selectedAbility: string): string[] {
  const abilityType = selectedAbility
    .replace(/<b>(?:Forced |Conflict |\[conflict-(?:military|political)\] Conflict )?/, '')
    .replace('</b>', '')
  const variants = [selectedAbility]

  if (selectedAbility === `<b>${abilityType}</b>`) {
    variants.push(
      `<b>Conflict ${abilityType}</b>`,
      `<b>[conflict-military] Conflict ${abilityType}</b>`,
      `<b>[conflict-political] Conflict ${abilityType}</b>`
    )
    if (abilityType === 'Reaction:' || abilityType === 'Interrupt:') {
      variants.push(`<b>Forced ${abilityType}</b>`)
    }
  } else if (selectedAbility === `<b>Conflict ${abilityType}</b>`) {
    variants.push(
      `<b>[conflict-military] Conflict ${abilityType}</b>`,
      `<b>[conflict-political] Conflict ${abilityType}</b>`
    )
  }

  return variants
}

// Not 'banned': banned cards have their own filter
const OUT_OF_FORMAT: (CardLegalityReason | undefined)[] = [
  'not_allowed_in_format',
  'rotated',
  'not_in_card_pool',
]

export function applyFilters(
  cards: CardWithVersions[],
  legality: FormatLegality['cards'] | undefined,
  filter: FilterState
): CardWithVersions[] {
  let filteredCards = cards
  if (filter.format && legality) {
    if (filter.banned === 'only' || filter.restricted === 'only') {
      if (filter.banned === 'only') {
        filteredCards = filteredCards.filter((c) => legality[c.id]?.reason === 'banned')
      } else {
        filteredCards = filteredCards.filter((c) => legality[c.id]?.restricted)
      }
    } else {
      if (filter.illegal === 'false') {
        filteredCards = filteredCards.filter((c) => !OUT_OF_FORMAT.includes(legality[c.id]?.reason))
      }
      if (filter.restricted === 'false') {
        filteredCards = filteredCards.filter((c) => !legality[c.id]?.restricted)
      }
      if (filter.banned === 'false') {
        filteredCards = filteredCards.filter((c) => legality[c.id]?.reason !== 'banned')
      }
    }
  }
  if (filter.factions.length > 0) {
    filteredCards = filteredCards.filter((c) => filter.factions.includes(c.faction))
  }
  if (filter.cardTypes.length > 0) {
    filteredCards = filteredCards.filter((c) => filter.cardTypes.includes(c.type))
  }
  if (filter.sides.length > 0) {
    filteredCards = filteredCards.filter((c) => filter.sides.includes(c.side))
  }
  if (filter.traits.length > 0) {
    filteredCards = filteredCards.filter((c) =>
      filter.traits.every((trait) => c.traits?.includes(trait))
    )
  }
  for (const action of filter.actions) {
    const variants = buildTriggeredAbilityVariants(action)
    filteredCards = filteredCards.filter((c) =>
      variants.some((variant) => c.text?.includes(variant))
    )
  }
  for (const keyword of filter.keywords) {
    const keywordRegex = new RegExp(`\\b${keyword}\\b`)
    filteredCards = filteredCards.filter((c) => c.text && keywordRegex.test(c.text))
  }
  if (filter.elements.length > 0) {
    filteredCards = filteredCards.filter((c) =>
      filter.elements.some((element) => c.elements?.includes(element))
    )
  }
  if (filter.roleRestrictions.length > 0) {
    filteredCards = filteredCards.filter((c) =>
      filter.roleRestrictions.some((restriction) => c.role_restrictions.includes(restriction))
    )
  }
  if (filter.packs.length > 0) {
    filteredCards = filteredCards.filter((c) =>
      c.versions?.some((version) => filter.packs.includes(version.pack_id))
    )
  }
  if (filter.isUnique) {
    filteredCards = filteredCards.filter((c) => c.is_unique === (filter.isUnique === 'true'))
  }
  filteredCards = filteredCards.filter((c) => matchesStatRanges(c, filter.stats))
  if (filter.text) {
    const query = replaceSpecialCharacters(filter.text)
    filteredCards = filteredCards.filter(
      (c) =>
        replaceSpecialCharacters(c.name).includes(query) ||
        c.id.toLocaleLowerCase().includes(query) ||
        replaceSpecialCharacters(c.text || '').includes(query) ||
        c.traits?.some((trait) => trait.toLowerCase().includes(query)) ||
        c.versions?.some((version) =>
          replaceSpecialCharacters(version.illustrator || '').includes(query)
        )
    )
  }
  return filteredCards
}

export const initialState: FilterState = {
  cardTypes: [],
  factions: [],
  packs: [],
  sides: [],
  text: '',
  traits: [],
  actions: [],
  keywords: [],
  elements: [],
  roleRestrictions: [],
  cycles: [],
  stats: {},
  format: '',
  restricted: 'true',
  banned: 'false',
  illegal: 'false',
  isUnique: '',
}

const moreFiltersReset: Partial<FilterState> = {
  isUnique: '',
  roleRestrictions: [],
  elements: [],
  packs: [],
  cycles: [],
  illegal: 'false',
  restricted: 'true',
  banned: 'false',
}

function filterReducer(state: FilterState, action: FilterAction): FilterState {
  return action.type === 'replace' ? action.filter : { ...state, ...action.changes }
}

function without(items: string[], item: string): string[] {
  return items.filter((candidate) => candidate !== item)
}

function toggled(items: string[], item: string): string[] {
  return items.includes(item) ? without(items, item) : [...items, item]
}

function withRange(ranges: StatRanges, stat: Stat, range: StatRange): StatRanges {
  const next = { ...ranges }
  if (isFullRange(stat, range)) {
    delete next[stat.id]
  } else {
    next[stat.id] = range
  }
  return next
}

interface QueryItem {
  key: string
  group: string
  kind?: string
  label: string
  icon?: string
  change: (state: FilterState) => Partial<FilterState>
}

function filterChips(
  state: FilterState,
  traits: Trait[],
  packs: Pack[],
  cycles: Cycle[]
): QueryItem[] {
  const chips: QueryItem[] = []
  state.traits.forEach((id) =>
    chips.push({
      key: `trait-${id}`,
      group: '',
      kind: 'Trait',
      label: traits.find((trait) => trait.id === id)?.name ?? id,
      change: (s) => ({ traits: without(s.traits, id) }),
    })
  )
  state.keywords.forEach((keyword) =>
    chips.push({
      key: `keyword-${keyword}`,
      group: '',
      kind: 'Keyword',
      label: keyword,
      change: (s) => ({ keywords: without(s.keywords, keyword) }),
    })
  )
  state.actions.forEach((searchText) => {
    const ability = triggeredAbilities.find((candidate) => candidate.searchText === searchText)
    chips.push({
      key: `action-${searchText}`,
      group: '',
      kind: 'Ability',
      label: ability?.name ?? searchText,
      icon: ability?.icon,
      change: (s) => ({ actions: without(s.actions, searchText) }),
    })
  })
  stats.forEach((stat) => {
    const range = state.stats[stat.id]
    if (range) {
      chips.push({
        key: `stat-${stat.id}`,
        group: '',
        label: `${stat.name} ${statRangeText(stat, range)}`,
        change: (s) => ({ stats: withRange(s.stats, stat, [stat.min, stat.max]) }),
      })
    }
  })
  if (state.isUnique) {
    chips.push({
      key: 'unique',
      group: '',
      label: state.isUnique === 'true' ? 'Unique' : 'Not unique',
      change: () => ({ isUnique: '' }),
    })
  }
  state.roleRestrictions.forEach((id) =>
    chips.push({
      key: `role-${id}`,
      group: '',
      kind: 'Role',
      label: roleRestrictions.find((role) => role.id === id)?.name ?? id,
      change: (s) => ({ roleRestrictions: without(s.roleRestrictions, id) }),
    })
  )
  state.elements.forEach((id) =>
    chips.push({
      key: `element-${id}`,
      group: '',
      kind: 'Element',
      label: elements.find((element) => element.id === id)?.name ?? id,
      icon: `element-${id}`,
      change: (s) => ({ elements: without(s.elements, id) }),
    })
  )
  state.cycles.forEach((id) => {
    const cyclePacks = packs.filter((pack) => pack.cycle_id === id).map((pack) => pack.id)
    chips.push({
      key: `cycle-${id}`,
      group: '',
      kind: 'Cycle',
      label: cycles.find((cycle) => cycle.id === id)?.name ?? id,
      change: (s) => ({
        cycles: without(s.cycles, id),
        packs: s.packs.filter((pack) => !cyclePacks.includes(pack)),
      }),
    })
  })
  state.packs.forEach((id) => {
    const pack = packs.find((candidate) => candidate.id === id)
    if (pack && state.cycles.includes(pack.cycle_id)) {
      return
    }
    chips.push({
      key: `pack-${id}`,
      group: '',
      kind: 'Pack',
      label: pack?.name ?? id,
      change: (s) => ({ packs: without(s.packs, id) }),
    })
  })
  return chips
}

function querySuggestions(
  text: string,
  state: FilterState,
  traits: Trait[],
  packs: Pack[]
): QueryItem[] {
  const query = replaceSpecialCharacters(text)
  if (!query) {
    return []
  }
  const matching = <Item,>(items: Item[], name: (item: Item) => string, limit = 5): Item[] =>
    items
      .filter((item) => replaceSpecialCharacters(name(item)).includes(query))
      .sort(
        (a, b) =>
          Number(!replaceSpecialCharacters(name(a)).startsWith(query)) -
          Number(!replaceSpecialCharacters(name(b)).startsWith(query))
      )
      .slice(0, limit)

  const suggestions: QueryItem[] = []
  const parsed = parseStatQuery(text)
  if (parsed && !isFullRange(parsed.stat, parsed.range)) {
    suggestions.push({
      key: `stat-${parsed.stat.id}`,
      group: 'Stat',
      label: `${parsed.stat.name} ${statRangeText(parsed.stat, parsed.range)}`,
      change: (s) => ({ stats: withRange(s.stats, parsed.stat, parsed.range) }),
    })
  }
  matching(
    traits.filter((trait) => !state.traits.includes(trait.id)),
    (trait) => trait.name
  ).forEach((trait) =>
    suggestions.push({
      key: `trait-${trait.id}`,
      group: 'Traits',
      label: trait.name,
      change: (s) => ({ traits: [...s.traits, trait.id] }),
    })
  )
  matching(
    keywords.filter((keyword) => !state.keywords.includes(keyword)),
    (keyword) => keyword
  ).forEach((keyword) =>
    suggestions.push({
      key: `keyword-${keyword}`,
      group: 'Keywords',
      label: keyword,
      change: (s) => ({ keywords: [...s.keywords, keyword] }),
    })
  )
  matching(
    triggeredAbilities.filter((ability) => !state.actions.includes(ability.searchText)),
    (ability) => ability.name
  ).forEach((ability) =>
    suggestions.push({
      key: `action-${ability.searchText}`,
      group: 'Triggered abilities',
      label: ability.name,
      icon: ability.icon,
      change: (s) => ({ actions: [...s.actions, ability.searchText] }),
    })
  )
  matching(
    roleRestrictions.filter((role) => !state.roleRestrictions.includes(role.id)),
    (role) => role.name
  ).forEach((role) =>
    suggestions.push({
      key: `role-${role.id}`,
      group: 'Role restrictions',
      label: role.name,
      change: (s) => ({ roleRestrictions: [...s.roleRestrictions, role.id] }),
    })
  )
  matching(
    packs.filter((pack) => !state.packs.includes(pack.id)),
    (pack) => pack.name
  ).forEach((pack) =>
    suggestions.push({
      key: `pack-${pack.id}`,
      group: 'Packs',
      label: pack.name,
      change: (s) => ({ packs: [...s.packs, pack.id] }),
    })
  )
  return suggestions
}

const pressedSx = {
  '&.Mui-selected, &.Mui-selected:hover': {
    bgcolor: 'grey.700',
    color: 'common.white',
  },
}

function ItemIcon(props: { icon?: string }): JSX.Element | null {
  return props.icon ? (
    <span className={`icon icon-${props.icon}`} style={{ marginRight: 4 }} />
  ) : null
}

// Several can be pressed; onToggle gets the one that changed
function ToggleRow<Item extends { id: string; name: string }>(props: {
  items: Item[]
  selected: string[]
  onToggle: (id: string) => void
  render: (item: Item, selected: boolean) => ReactNode
  disabled?: boolean
}): JSX.Element {
  return (
    <ToggleButtonGroup
      size="small"
      value={props.selected}
      disabled={props.disabled}
      onChange={(_, next: string[]) => {
        const changed =
          next.find((id) => !props.selected.includes(id)) ??
          props.selected.find((id) => !next.includes(id))
        if (changed) {
          props.onToggle(changed)
        }
      }}
      fullWidth
    >
      {props.items.map((item) => (
        <ToggleButton
          key={item.id}
          value={item.id}
          aria-label={item.name}
          sx={{ px: 0.75, ...pressedSx }}
        >
          <Tooltip title={item.name}>
            <Box component="span" sx={{ display: 'flex', alignItems: 'center', minHeight: 22 }}>
              {props.render(item, props.selected.includes(item.id))}
            </Box>
          </Tooltip>
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}

function ChoiceRow<Id extends string>(props: {
  options: { id: Id; name: string }[]
  value: Id
  onChange: (id: Id) => void
  disabled?: boolean
  label: string
}): JSX.Element {
  return (
    <ToggleButtonGroup
      size="small"
      exclusive
      fullWidth
      disabled={props.disabled}
      aria-label={props.label}
      value={props.value}
      onChange={(_, next: Id | null) => {
        if (next !== null) {
          props.onChange(next)
        }
      }}
    >
      {props.options.map((option) => (
        <ToggleButton key={option.id} value={option.id} sx={pressedSx}>
          {option.name}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}

function PanelGroup(props: { label: string; children: ReactNode }): JSX.Element {
  return (
    <Stack spacing={0.5}>
      <Typography variant="body2" color="text.secondary">
        {props.label}
      </Typography>
      {props.children}
    </Stack>
  )
}

function FilterPanel(props: {
  title: string
  open: boolean
  anchor: HTMLElement | null
  asSheet: boolean
  resultCount?: number
  onClose: () => void
  onReset: () => void
  children: ReactNode
}): JSX.Element {
  const content = (
    <Stack spacing={2} sx={{ p: 2, width: props.asSheet ? undefined : 420 }}>
      <Typography variant="h6">{props.title}</Typography>
      {props.children}
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
        <Button color="secondary" onClick={props.onReset} sx={{ flex: 'none' }}>
          Reset
        </Button>
        {props.asSheet ? (
          <Button variant="contained" color="secondary" fullWidth onClick={props.onClose}>
            {props.resultCount === undefined
              ? 'Done'
              : `Show ${props.resultCount} ${props.resultCount === 1 ? 'Card' : 'Cards'}`}
          </Button>
        ) : (
          <Button color="secondary" onClick={props.onClose}>
            Done
          </Button>
        )}
      </Stack>
    </Stack>
  )
  return props.asSheet ? (
    <Drawer anchor="bottom" open={props.open} onClose={props.onClose}>
      <Box sx={{ maxHeight: '85vh', overflowY: 'auto' }}>{content}</Box>
    </Drawer>
  ) : (
    <Popover
      open={props.open}
      anchorEl={props.anchor}
      onClose={props.onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{ paper: { sx: { mt: 1 } } }}
    >
      {content}
    </Popover>
  )
}

export function CardFilter(props: {
  filterState: FilterState | undefined
  onFilterChanged: (filter: FilterState) => void
  deckbuilder?: boolean
  resultCount?: number
}): JSX.Element {
  const { traits, relevantFormats, packs, cycles } = useUiStore()
  const [initialFilterState, setInitialFilterState] = useState<FilterState>(
    props.filterState || initialState
  )
  const [filterState, dispatchFilter] = useReducer(filterReducer, initialFilterState)
  // The builder's starting filters depend on the deck, so Clear Filters goes back to them
  const [startingState] = useState(initialFilterState)
  const [searchTerm, setSearchTerm] = useState(props.filterState?.text || '')
  const [openPanel, setOpenPanel] = useState<'stats' | 'more'>()
  const [packModalOpen, setPackModalOpen] = useState(false)
  const statsButton = useRef<HTMLButtonElement>(null)
  const moreButton = useRef<HTMLButtonElement>(null)
  const isSmOrBigger = useMediaQuery('(min-width:600px)')

  const debouncedSearchTerm = useDebounce(searchTerm, 500)
  useEffect(() => {
    dispatchFilter({ type: 'change', changes: { text: debouncedSearchTerm } })
  }, [debouncedSearchTerm])

  if (props.filterState && !deepEqual(initialFilterState, props.filterState)) {
    if (props.filterState.text) {
      setSearchTerm(props.filterState.text)
    }
    dispatchFilter({ type: 'replace', filter: props.filterState })
    setInitialFilterState(props.filterState)
  }

  useEffect(() => props.onFilterChanged(filterState), [filterState])

  function change(changes: Partial<FilterState>) {
    dispatchFilter({ type: 'change', changes })
  }

  const visibleFactions = props.deckbuilder
    ? factions.filter((faction) => faction.id !== 'shadowlands')
    : factions
  const visibleCardtypes = props.deckbuilder
    ? cardTypes.filter((cardType) => cardType.id !== 'treaty' && cardType.id !== 'warlord')
    : cardTypes
  const visibleSides = props.deckbuilder
    ? sides.filter((side) => side.id !== 'treaty')
    : sides.filter((side) => side.id !== 'treaty' && side.id !== 'role')

  const resetState = props.deckbuilder ? { ...startingState, text: '' } : initialState
  const canClear = searchTerm !== '' || !deepEqual({ ...filterState, text: '' }, resetState)
  function clearFilters() {
    setSearchTerm('')
    dispatchFilter({ type: 'replace', filter: resetState })
  }

  const provincesExcluded =
    filterState.cardTypes.length > 0 && !filterState.cardTypes.includes('province')
  function changeCardTypes(id: string) {
    const next = toggled(filterState.cardTypes, id)
    const keepElements = next.length === 0 || next.includes('province')
    change({ cardTypes: next, elements: keepElements ? filterState.elements : [] })
  }

  const formatName = relevantFormats.find((format) => format.id === filterState.format)?.name
  const statCount = Object.keys(filterState.stats).length
  const moreCount =
    (filterState.isUnique ? 1 : 0) +
    filterState.roleRestrictions.length +
    filterState.elements.length +
    (filterState.packs.length > 0 ? 1 : 0) +
    (filterState.format
      ? Number(filterState.illegal !== 'false') +
        Number(filterState.restricted !== 'true') +
        Number(filterState.banned !== 'false')
      : 0)

  const chips = filterChips(filterState, traits, packs, cycles)
  const suggestions = querySuggestions(searchTerm, filterState, traits, packs)
  const placeholder =
    props.deckbuilder || !isSmOrBigger
      ? 'Search, or try cost<3'
      : 'Search names, text, traits and artists, or try cost<3'

  const queryBar = (
    <Autocomplete<QueryItem, true, true, true>
      multiple
      freeSolo
      disableClearable
      autoHighlight
      options={suggestions}
      filterOptions={(items) => items}
      groupBy={(item) => item.group}
      getOptionLabel={(item) => (typeof item === 'string' ? item : item.label)}
      getOptionKey={(item) => (typeof item === 'string' ? item : item.key)}
      isOptionEqualToValue={(option, value) =>
        typeof value !== 'string' && option.key === value.key
      }
      value={chips}
      inputValue={searchTerm}
      onInputChange={(_, value, reason) => {
        if (reason === 'input') {
          setSearchTerm(value)
        }
      }}
      onChange={(_, __, reason, details) => {
        const option = details?.option
        if (reason === 'removeOption' && typeof option === 'object') {
          change(option.change(filterState))
          return
        }
        // MUI commits the typed text on Enter in freeSolo, so Enter takes the first suggestion here
        const item =
          reason === 'createOption'
            ? suggestions[0]
            : reason === 'selectOption' && typeof option === 'object'
              ? option
              : undefined
        if (item) {
          setSearchTerm('')
          change({ ...item.change(filterState), text: '' })
        }
      }}
      renderValue={(items, getItemProps) =>
        items.map((item, index) => {
          const { key, ...itemProps } = getItemProps({ index })
          return typeof item === 'string' ? null : (
            <Chip
              key={key}
              size="small"
              label={
                <>
                  {item.kind && (
                    <Box component="span" sx={{ color: 'text.secondary' }}>
                      {item.kind}:{' '}
                    </Box>
                  )}
                  <ItemIcon icon={item.icon} />
                  {item.label}
                </>
              }
              {...itemProps}
            />
          )
        })
      }
      renderOption={(optionProps, item) => {
        const { key, ...otherProps } = optionProps
        return (
          <li key={key} {...otherProps}>
            <ItemIcon icon={item.icon} />
            {item.label}
          </li>
        )
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          size="small"
          placeholder={chips.length > 0 ? undefined : placeholder}
          slotProps={{
            ...params.slotProps,
            htmlInput: { ...params.slotProps.htmlInput, 'aria-label': 'Search cards' },
            input: {
              ...params.slotProps.input,
              startAdornment: (
                <>
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                  {params.slotProps.input.startAdornment}
                </>
              ),
            },
          }}
        />
      )}
      sx={{ flex: '1 1 320px' }}
    />
  )

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'flex-start' }}>
          {queryBar}
          {!props.deckbuilder && (
            <TextField
              select
              size="small"
              label="Format"
              value={filterState.format}
              onChange={(e) => change({ format: e.target.value })}
              sx={{ flex: { xs: '1 1 160px', sm: '0 0 220px' } }}
              slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
            >
              <MenuItem value="">All formats</MenuItem>
              {[...relevantFormats]
                .sort((a, b) => a.position - b.position)
                .map((format) => (
                  <MenuItem key={format.id} value={format.id}>
                    {format.name}
                  </MenuItem>
                ))}
            </TextField>
          )}
          {canClear && (
            <Button color="secondary" onClick={clearFilters} sx={{ flex: 'none', height: 40 }}>
              Clear Filters
            </Button>
          )}
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <Box sx={{ flex: `1 1 ${visibleFactions.length * 40}px` }}>
            <ClanToggleButtons
              fullWidth
              options={visibleFactions}
              selected={filterState.factions}
              onChange={(selected) => change({ factions: selected })}
            />
          </Box>
          <Box sx={{ flex: `1 1 ${visibleCardtypes.length * 38}px` }}>
            <ToggleRow
              items={visibleCardtypes}
              selected={filterState.cardTypes}
              onToggle={changeCardTypes}
              render={(type, selected) => (
                <CardTypeIcon type={type.id} defaultColor={selected ? 'white' : 'black'} />
              )}
            />
          </Box>
          <Box sx={{ flex: `1 1 ${visibleSides.length * 80}px` }}>
            <ToggleRow
              items={visibleSides}
              selected={filterState.sides}
              onToggle={(id) => change({ sides: toggled(filterState.sides, id) })}
              render={(side) => side.name}
            />
          </Box>
          <Stack direction="row" spacing={1} sx={{ flex: '1 1 240px' }}>
            <Button
              ref={statsButton}
              fullWidth
              variant="outlined"
              color="secondary"
              startIcon={<TuneIcon />}
              aria-expanded={openPanel === 'stats'}
              onClick={() => setOpenPanel('stats')}
            >
              Stats{statCount > 0 && ` (${statCount})`}
            </Button>
            <Button
              ref={moreButton}
              fullWidth
              variant="outlined"
              color="secondary"
              startIcon={<FilterListIcon />}
              aria-expanded={openPanel === 'more'}
              onClick={() => setOpenPanel('more')}
            >
              More{moreCount > 0 && ` (${moreCount})`}
            </Button>
          </Stack>
        </Box>
      </Stack>
      <FilterPanel
        title="Stats"
        open={openPanel === 'stats'}
        anchor={statsButton.current}
        asSheet={!isSmOrBigger}
        resultCount={props.resultCount}
        onClose={() => setOpenPanel(undefined)}
        onReset={() => change({ stats: {} })}
      >
        {stats.map((stat) => {
          const range = filterState.stats[stat.id]
          return (
            <Stack key={stat.id} direction="row" spacing={2} sx={{ alignItems: 'center' }}>
              <Typography sx={{ width: 96, flex: 'none' }}>
                <ItemIcon icon={stat.icon} />
                {stat.name}
              </Typography>
              <Slider
                size="small"
                color="secondary"
                min={stat.min}
                max={stat.max}
                step={1}
                marks
                disableSwap
                value={range ?? [stat.min, stat.max]}
                getAriaLabel={(index) => `${stat.name} ${index === 0 ? 'from' : 'to'}`}
                onChange={(_, next) => {
                  if (Array.isArray(next)) {
                    change({ stats: withRange(filterState.stats, stat, [next[0], next[1]]) })
                  }
                }}
                sx={range ? undefined : { color: 'grey.500' }}
              />
              <Typography
                sx={{ width: 80, flex: 'none', textAlign: 'right' }}
                color={range ? 'text.primary' : 'text.secondary'}
              >
                {range ? statRangeText(stat, range) : 'Any'}
              </Typography>
            </Stack>
          )
        })}
      </FilterPanel>
      <FilterPanel
        title="More filters"
        open={openPanel === 'more'}
        anchor={moreButton.current}
        asSheet={!isSmOrBigger}
        resultCount={props.resultCount}
        onClose={() => setOpenPanel(undefined)}
        onReset={() => change(moreFiltersReset)}
      >
        <PanelGroup label="Unique">
          <ChoiceRow
            label="Unique"
            options={[
              { id: '', name: 'Any' },
              { id: 'true', name: 'Unique' },
              { id: 'false', name: 'Not unique' },
            ]}
            value={filterState.isUnique}
            onChange={(isUnique) => change({ isUnique })}
          />
        </PanelGroup>
        <PanelGroup label="Role restriction">
          <ToggleRow
            items={roleRestrictions}
            selected={filterState.roleRestrictions}
            onToggle={(id) =>
              change({ roleRestrictions: toggled(filterState.roleRestrictions, id) })
            }
            render={(role) =>
              elements.some((element) => element.id === role.id) ? (
                <Box component="span" sx={{ fontSize: 18 }}>
                  <ElementSymbol element={role.id} withoutName />
                </Box>
              ) : (
                role.name
              )
            }
          />
        </PanelGroup>
        <PanelGroup label="Province element">
          <ToggleRow
            items={elements}
            selected={filterState.elements}
            disabled={provincesExcluded}
            onToggle={(id) => change({ elements: toggled(filterState.elements, id) })}
            render={(element) => (
              <Box component="span" sx={{ fontSize: 18 }}>
                <ElementSymbol element={element.id} withoutName />
              </Box>
            )}
          />
        </PanelGroup>
        <PanelGroup label={formatName ? `In ${formatName}` : 'In a format (choose one first)'}>
          <Stack spacing={1}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Typography variant="body2" sx={{ width: 80, flex: 'none' }}>
                Packs
              </Typography>
              <ChoiceRow
                label="Packs"
                disabled={!filterState.format}
                options={[
                  { id: 'false', name: 'Legal' },
                  { id: 'true', name: 'All' },
                ]}
                value={filterState.illegal}
                onChange={(illegal) => change({ illegal })}
              />
            </Stack>
            {(['restricted', 'banned'] as const).map((field) => (
              <Stack key={field} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography variant="body2" sx={{ width: 80, flex: 'none' }}>
                  {field === 'restricted' ? 'Restricted' : 'Banned'}
                </Typography>
                <ChoiceRow
                  label={field === 'restricted' ? 'Restricted cards' : 'Banned cards'}
                  disabled={!filterState.format}
                  options={[
                    { id: 'true', name: 'Show' },
                    { id: 'false', name: 'Hide' },
                    { id: 'only', name: 'Only' },
                  ]}
                  value={filterState[field]}
                  onChange={(value) =>
                    change(field === 'restricted' ? { restricted: value } : { banned: value })
                  }
                />
              </Stack>
            ))}
          </Stack>
        </PanelGroup>
        <Button
          fullWidth
          variant="outlined"
          color="secondary"
          onClick={() => setPackModalOpen(true)}
        >
          Choose Packs{filterState.packs.length > 0 && ` (${filterState.packs.length})`}
        </Button>
      </FilterPanel>
      <Dialog open={packModalOpen} onClose={() => setPackModalOpen(false)} disableScrollLock>
        <DialogTitle id="form-dialog-title">Choose Packs</DialogTitle>
        <DialogContent>
          <div>
            <CycleList
              withCheckbox
              rootLabel="All Packs"
              onSelection={(packIds, cycleIds) => change({ packs: packIds, cycles: cycleIds })}
              selectedPacks={filterState.packs}
              selectedCycles={filterState.cycles}
            />
          </div>
        </DialogContent>
        <DialogActions>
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
    </Paper>
  )
}
