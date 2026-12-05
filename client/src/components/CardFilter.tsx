import { useEffect, useReducer, useState, type JSX, type ReactNode } from 'react'
import {
  CardLegalityReason,
  CardWithVersions,
  FormatLegality,
  Trait,
  RoleRestriction,
} from '@5rdb/api'
import {
  Box,
  Button,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  Grid,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import FilterListIcon from '@mui/icons-material/FilterList'
import { ClanToggleButtons } from './ClanToggleButtons'
import { factions, cardTypes, sides, elements, roleRestrictions } from '../utils/enums'
import { CardTypeIcon } from './card/CardTypeIcon'
import Autocomplete, { AutocompleteRenderInputParams } from '@mui/material/Autocomplete'
import { useUiStore } from '../providers/UiStoreProvider'
import { CycleList } from './CycleList'
import useDebounce from '../hooks/useDebounce'
import { deepEqual } from '../utils/deepEqual'
import { CardValueFilter, ValueFilterType } from './CardValueFilter'
import { ElementSymbol } from './card/ElementSymbol'

enum NumericCardValue {
  COST,
  MILITARY,
  POLITICAL,
  STRENGTH,
  GLORY,
  INFLUENCE,
}

interface NumericFilterTypeAndValue {
  type: ValueFilterType
  value: string
}

interface NumericValueFilter {
  name: NumericCardValue
  typeAndValue: NumericFilterTypeAndValue
}

export interface FilterState {
  text: string
  factions: string[]
  cardTypes: string[]
  sides: string[]
  traits: string[]
  action: string
  keyword: string
  elements: string[]
  roleRestrictions: string[]
  packs: string[]
  cycles: string[]
  isUnique: string
  numericValues: NumericValueFilter[]
  format: string
  restricted: 'true' | 'false' | 'only'
  banned: 'true' | 'false' | 'only'
  illegal: 'true' | 'false'
}

enum FilterType {
  FILTER_ALL,
  FILTER_TEXT,
  FILTER_FACTIONS,
  FILTER_CARD_TYPES,
  FILTER_SIDES,
  FILTER_TRAITS,
  FILTER_ACTION,
  FILTER_KEYWORD,
  FILTER_ELEMENTS,
  FILTER_ROLE_RESTRICTIONS,
  FILTER_PACKS,
  FILTER_CYCLES,
  FILTER_PACKS_AND_CYCLES,
  FILTER_IS_UNIQUE,
  FILTER_FORMAT,
  FILTER_RESTRICTED,
  FILTER_BANNED,
  FILTER_NUMERIC_VALUES,
  FILTER_ILLEGAL,
  FILTER_RESET,
}

type FilterAction =
  | { type: FilterType.FILTER_ALL; filter: FilterState }
  | { type: FilterType.FILTER_TEXT; text: string }
  | { type: FilterType.FILTER_FACTIONS; factions: string[] }
  | { type: FilterType.FILTER_CARD_TYPES; cardTypes: string[] }
  | { type: FilterType.FILTER_SIDES; sides: string[] }
  | { type: FilterType.FILTER_TRAITS; traits: string[] }
  | { type: FilterType.FILTER_ACTION; action: string }
  | { type: FilterType.FILTER_KEYWORD; keyword: string }
  | { type: FilterType.FILTER_ELEMENTS; elements: string[] }
  | { type: FilterType.FILTER_ROLE_RESTRICTIONS; restrictions: string[] }
  | { type: FilterType.FILTER_PACKS; packs: string[] }
  | { type: FilterType.FILTER_CYCLES; cycles: string[] }
  | { type: FilterType.FILTER_PACKS_AND_CYCLES; packs: string[]; cycles: string[] }
  | { type: FilterType.FILTER_IS_UNIQUE; isUnique: string }
  | { type: FilterType.FILTER_FORMAT; format: string }
  | { type: FilterType.FILTER_RESTRICTED; showRestricted: 'true' | 'false' | 'only' }
  | { type: FilterType.FILTER_BANNED; showBanned: 'true' | 'false' | 'only' }
  | { type: FilterType.FILTER_ILLEGAL; showIllegal: 'true' | 'false' }
  | { type: FilterType.FILTER_NUMERIC_VALUES; numericValues: NumericValueFilter[] }
  | { type: FilterType.FILTER_RESET }

function checkSingleValue(
  cardValue: string | number | null,
  filter: NumericFilterTypeAndValue
): boolean {
  if (cardValue === null || cardValue === '') {
    return false
  }
  const value = String(cardValue)
  switch (filter.type) {
    case ValueFilterType.EQUAL: {
      return value === filter.value
    }
    case ValueFilterType.GREATER: {
      const inputNumber = Number.parseInt(value)
      const filterNumber = Number.parseInt(filter.value)
      if (isNaN(inputNumber) || isNaN(filterNumber)) {
        return false
      }
      return inputNumber > filterNumber
    }
    case ValueFilterType.LOWER: {
      const inputNumber = Number.parseInt(value)
      const filterNumber = Number.parseInt(filter.value)
      if (isNaN(inputNumber) || isNaN(filterNumber)) {
        return false
      }
      return inputNumber < filterNumber
    }
  }
}

function checkMultipleValues(
  values: (string | null)[],
  filter: NumericFilterTypeAndValue
): boolean {
  return values?.some((value) => checkSingleValue(value, filter))
}

function filterNumericCardValues(card: CardWithVersions, filters: NumericValueFilter[]): boolean {
  return filters.every((filter) => {
    if (filter.typeAndValue === undefined) {
      return true
    } else {
      switch (filter.name) {
        case NumericCardValue.COST:
          return checkSingleValue(card.cost, filter.typeAndValue)
        case NumericCardValue.INFLUENCE:
          return checkSingleValue(card.influence_cost, filter.typeAndValue)
        case NumericCardValue.MILITARY: {
          let military = card.military
          if (card.type === 'character' && !military) {
            military = '-'
          }
          return checkMultipleValues([military, card.military_bonus], filter.typeAndValue)
        }
        case NumericCardValue.POLITICAL: {
          let political = card.political
          if (card.type === 'character' && !political) {
            political = '-'
          }
          return checkMultipleValues([political, card.political_bonus], filter.typeAndValue)
        }
        case NumericCardValue.GLORY:
          return checkSingleValue(card.glory, filter.typeAndValue)
        case NumericCardValue.STRENGTH:
          return checkMultipleValues([card.strength, card.strength_bonus], filter.typeAndValue)
      }
    }
    // Needed for eslint /shrug
    return true
  })
}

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
  if (filter.factions && filter.factions.length > 0) {
    filteredCards = filteredCards.filter((c) => filter.factions?.includes(c.faction))
  }
  if (filter.cardTypes && filter.cardTypes.length > 0) {
    filteredCards = filteredCards.filter((c) => filter.cardTypes?.includes(c.type))
  }
  if (filter.sides && filter.sides.length > 0) {
    filteredCards = filteredCards.filter((c) => filter.sides?.includes(c.side))
  }
  if (filter.traits && filter.traits.length > 0) {
    filteredCards = filteredCards.filter((c) =>
      filter.traits?.every((trait) => c.traits?.includes(trait))
    )
  }
  if (filter.action) {
    const variants = buildTriggeredAbilityVariants(filter.action)
    filteredCards = filteredCards.filter((c) =>
      variants.some((variant) => c.text?.includes(variant))
    )
  }
  if (filter.keyword) {
    const keywordRegex = new RegExp(`\\b${filter.keyword}\\b`)
    filteredCards = filteredCards.filter((c) => c.text && keywordRegex.test(c.text))
  }
  if (filter.elements && filter.elements.length > 0) {
    filteredCards = filteredCards.filter((c) =>
      filter.elements?.find((element) => c.elements?.includes(element))
    )
  }
  if (filter.roleRestrictions && filter.roleRestrictions.length > 0) {
    filteredCards = filteredCards.filter((c) =>
      filter.roleRestrictions?.find((restriction) => c.role_restrictions.includes(restriction))
    )
  }
  if (filter.packs && filter.packs.length > 0) {
    filteredCards = filteredCards.filter((c) =>
      c.versions?.some((version) => filter.packs?.includes(version.pack_id))
    )
  }
  if (filter.isUnique) {
    filteredCards = filteredCards.filter((c) => c.is_unique === (filter.isUnique === 'true'))
  }
  if (filter.numericValues) {
    filteredCards = filteredCards.filter((c) => filterNumericCardValues(c, filter.numericValues))
  }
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
  action: '',
  keyword: '',
  elements: [],
  roleRestrictions: [],
  cycles: [],
  numericValues: [],
  format: '',
  restricted: 'true',
  banned: 'false',
  illegal: 'false',
  isUnique: '',
}

function filterReducer(state: FilterState, action: FilterAction): FilterState {
  switch (action.type) {
    case FilterType.FILTER_ALL:
      return { ...action.filter }
    case FilterType.FILTER_TEXT:
      return { ...state, text: action.text }
    case FilterType.FILTER_FACTIONS:
      return { ...state, factions: action.factions }
    case FilterType.FILTER_CARD_TYPES: {
      const elements = action.cardTypes.includes('province') ? state.elements : []
      return { ...state, cardTypes: action.cardTypes, elements: elements }
    }
    case FilterType.FILTER_SIDES:
      return { ...state, sides: action.sides }
    case FilterType.FILTER_TRAITS:
      return { ...state, traits: action.traits }
    case FilterType.FILTER_ACTION:
      return { ...state, action: action.action }
    case FilterType.FILTER_KEYWORD:
      return { ...state, keyword: action.keyword }
    case FilterType.FILTER_ELEMENTS:
      return { ...state, elements: action.elements }
    case FilterType.FILTER_ROLE_RESTRICTIONS:
      return { ...state, roleRestrictions: action.restrictions }
    case FilterType.FILTER_PACKS:
      return { ...state, packs: action.packs }
    case FilterType.FILTER_CYCLES:
      return { ...state, cycles: action.cycles }
    case FilterType.FILTER_PACKS_AND_CYCLES:
      return { ...state, packs: action.packs, cycles: action.cycles }
    case FilterType.FILTER_IS_UNIQUE:
      return { ...state, isUnique: action.isUnique }
    case FilterType.FILTER_FORMAT:
      return { ...state, format: action.format }
    case FilterType.FILTER_RESTRICTED:
      return { ...state, restricted: action.showRestricted }
    case FilterType.FILTER_BANNED:
      return { ...state, banned: action.showBanned }
    case FilterType.FILTER_ILLEGAL:
      return { ...state, illegal: action.showIllegal }
    case FilterType.FILTER_NUMERIC_VALUES:
      return { ...state, numericValues: [...action.numericValues] }
    case FilterType.FILTER_RESET:
      return initialState
  }
}

function renderTriggeredAbilityInputWithIcon(
  params: AutocompleteRenderInputParams,
  selectedOption: { icon?: string } | undefined
): JSX.Element {
  return (
    <TextField
      {...params}
      size="small"
      label="Triggered Ability"
      variant="outlined"
      slotProps={{
        ...params.slotProps,
        input: {
          ...params.slotProps.input,
          startAdornment: selectedOption?.icon ? (
            <>
              <span className={`icon icon-${selectedOption.icon}`} style={{ marginRight: 2 }} />
              {params.slotProps.input.startAdornment}
            </>
          ) : (
            params.slotProps.input.startAdornment
          ),
        },
      }}
    />
  )
}

// Several can be pressed; onToggle gets the one that changed
function ToggleRow<Item extends { id: string; name: string }>(props: {
  items: Item[]
  selected: string[]
  onToggle: (id: string) => void
  render: (item: Item, selected: boolean) => ReactNode
}): JSX.Element {
  return (
    <ToggleButtonGroup
      size="small"
      value={props.selected}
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
          sx={{
            px: 1.25,
            '&.Mui-selected, &.Mui-selected:hover': {
              bgcolor: 'grey.700',
              color: 'common.white',
            },
          }}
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

function sameItems(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((item) => b.includes(item))
}

export function CardFilter(props: {
  filterState: FilterState | undefined
  onFilterChanged: (filter: FilterState) => void
  fullWidth?: boolean
  deckbuilder?: boolean
  // For the phone drawer's button
  resultCount?: number
}): JSX.Element {
  const { traits, relevantFormats } = useUiStore()
  const [initialFilterState, setInitialFilterState] = useState<FilterState>(
    props.filterState || initialState
  )
  const [filterState, dispatchFilter] = useReducer(filterReducer, initialFilterState)
  const [searchTerm, setSearchTerm] = useState(props.filterState?.text || '')
  const [showFilters, setShowFilters] = useState(false)
  const isSmOrBigger = useMediaQuery('(min-width:600px)')
  // The builder's starting types depend on the format, so changes count against them
  const [startingCardTypes] = useState(initialFilterState.cardTypes)

  const yesNoOptions: { id: 'true' | 'false'; name: string }[] = [
    { id: 'true', name: 'Yes' },
    { id: 'false', name: 'No' },
  ]

  const illegalOptions: { id: 'true' | 'false'; name: string }[] = [
    { id: 'true', name: 'All Packs' },
    { id: 'false', name: 'Only Legal Packs' },
  ]

  const restrictedBannedOptions: { id: 'true' | 'false' | 'only'; name: string }[] = [
    { id: 'true', name: 'Yes' },
    { id: 'false', name: 'No' },
    { id: 'only', name: 'Only' },
  ]

  const triggeredAbilityOptions: { id: string; name: string; searchText: string; icon?: string }[] =
    [
      { id: 'action:', name: 'Action', searchText: '<b>Action:</b>' },
      { id: 'conflict-action:', name: 'Conflict Action', searchText: '<b>Conflict Action:</b>' },
      {
        id: 'conflict-military-action:',
        name: 'Conflict Action',
        searchText: '<b>[conflict-military] Conflict Action:</b>',
        icon: 'conflict-military',
      },
      {
        id: 'conflict-political-action:',
        name: 'Conflict Action',
        searchText: '<b>[conflict-political] Conflict Action:</b>',
        icon: 'conflict-political',
      },
      { id: 'reaction:', name: 'Reaction', searchText: '<b>Reaction:</b>' },
      { id: 'forced-reaction:', name: 'Forced Reaction', searchText: '<b>Forced Reaction:</b>' },
      { id: 'interrupt:', name: 'Interrupt', searchText: '<b>Interrupt:</b>' },
      { id: 'forced-interrupt:', name: 'Forced Interrupt', searchText: '<b>Forced Interrupt:</b>' },
      { id: 'duel-challenge:', name: 'Duel Challenge', searchText: '<b>Duel Challenge:</b>' },
      { id: 'duel-focus:', name: 'Duel Focus', searchText: '<b>Duel Focus:</b>' },
      { id: 'duel-strike:', name: 'Duel Strike', searchText: '<b>Duel Strike:</b>' },
    ]

  const keywordOptions: { id: string; name: string; searchText: string }[] = [
    { id: 'ancestral', name: 'Ancestral', searchText: 'Ancestral' },
    { id: 'composure', name: 'Composure', searchText: 'Composure' },
    { id: 'courtesy', name: 'Courtesy', searchText: 'Courtesy' },
    { id: 'covert', name: 'Covert', searchText: 'Covert' },
    { id: 'disguised', name: 'Disguised', searchText: 'Disguised' },
    { id: 'eminent', name: 'Eminent', searchText: 'Eminent' },
    { id: 'legendary', name: 'Legendary', searchText: 'Legendary' },
    { id: 'limited', name: 'Limited', searchText: 'Limited' },
    { id: 'no-attachments', name: 'No attachments', searchText: 'No attachments' },
    { id: 'no-duels', name: 'No duels', searchText: 'No duels' },
    { id: 'pride', name: 'Pride', searchText: 'Pride' },
    { id: 'rally', name: 'Rally', searchText: 'Rally' },
    { id: 'restricted', name: 'Restricted', searchText: 'Restricted' },
    { id: 'sincerity', name: 'Sincerity', searchText: 'Sincerity' },
    { id: 'support', name: 'Support', searchText: 'Support' },
    { id: 'thriving', name: 'Thriving', searchText: 'Thriving' },
  ]

  const debouncedSearchTerm = useDebounce(searchTerm, 500)
  useEffect(() => {
    dispatchFilter({ type: FilterType.FILTER_TEXT, text: debouncedSearchTerm })
  }, [debouncedSearchTerm])

  const [packModalOpen, setPackModalOpen] = useState(false)

  if (props.filterState && !deepEqual(initialFilterState, props.filterState)) {
    if (props.filterState.text) {
      setSearchTerm(props.filterState.text)
    }
    dispatchFilter({ type: FilterType.FILTER_ALL, filter: props.filterState })
    setInitialFilterState(props.filterState)
  }

  useEffect(() => props.onFilterChanged(filterState), [filterState])

  const builderFilterCount =
    (sameItems(filterState.cardTypes, startingCardTypes) ? 0 : 1) +
    filterState.elements.length +
    filterState.numericValues.length +
    filterState.traits.length +
    filterState.roleRestrictions.length +
    filterState.packs.length +
    filterState.cycles.length +
    (filterState.action ? 1 : 0) +
    (filterState.keyword ? 1 : 0) +
    (filterState.isUnique ? 1 : 0)

  const cardListFilterCount =
    filterState.factions.length +
    filterState.cardTypes.length +
    filterState.sides.length +
    filterState.elements.length +
    filterState.numericValues.length +
    filterState.traits.length +
    filterState.roleRestrictions.length +
    filterState.packs.length +
    filterState.cycles.length +
    (filterState.action ? 1 : 0) +
    (filterState.keyword ? 1 : 0) +
    (filterState.isUnique ? 1 : 0) +
    (filterState.format ? 1 : 0)

  const visibleFactions = props.deckbuilder
    ? factions.filter((faction) => faction.id !== 'shadowlands')
    : factions
  const visibleCardtypes = props.deckbuilder
    ? cardTypes.filter((cardType) => cardType.id !== 'treaty' && cardType.id !== 'warlord')
    : cardTypes
  const visibleSides = props.deckbuilder
    ? sides.filter((side) => side.id !== 'treaty')
    : sides.filter((side) => side.id !== 'treaty' && side.id !== 'role')

  function updateFilteredPacksAndCycles(newPackIds: string[], newCycleIds: string[]) {
    dispatchFilter({
      type: FilterType.FILTER_PACKS_AND_CYCLES,
      packs: newPackIds,
      cycles: newCycleIds,
    })
  }

  function toggleItemInArray(items: string[], id: string): string[] {
    const newItems = [...items]
    if (newItems.includes(id)) {
      const index = newItems.indexOf(id)
      newItems.splice(index, 1)
    } else {
      newItems.push(id)
    }
    return newItems
  }

  function toggleCardTypeFilter(id: string) {
    const newCardTypes = toggleItemInArray(filterState.cardTypes, id)
    dispatchFilter({ type: FilterType.FILTER_CARD_TYPES, cardTypes: newCardTypes })
  }

  function toggleElementFilter(id: string) {
    const newElements = toggleItemInArray(filterState.elements, id)
    dispatchFilter({ type: FilterType.FILTER_ELEMENTS, elements: newElements })
  }

  function toggleSideFilter(id: string) {
    const newSides = toggleItemInArray(filterState.sides, id)
    dispatchFilter({ type: FilterType.FILTER_SIDES, sides: newSides })
  }

  function updateNumericFilter(
    valueType: NumericCardValue,
    filterType: ValueFilterType,
    value: string
  ) {
    const newFilters = [...filterState.numericValues]
    const index = newFilters.findIndex((filter) => filter.name === valueType)
    if (index >= 0) {
      newFilters.splice(index, 1)
    }
    if (value) {
      newFilters.push({ name: valueType, typeAndValue: { type: filterType, value: value } })
    }
    dispatchFilter({ type: FilterType.FILTER_NUMERIC_VALUES, numericValues: newFilters })
  }

  const findTraits = (stringTraits?: string[]) => {
    const result: Trait[] = []
    if (stringTraits) {
      stringTraits.forEach((stringTrait) => {
        const traitItem = traits.find((item) => item.id === stringTrait)
        if (traitItem) {
          result.push(traitItem)
        }
      })
    }
    return result
  }

  const findRoleRestrictions = (stringRestrictions?: string[]) => {
    const result: RoleRestriction[] = []
    if (stringRestrictions) {
      stringRestrictions.forEach((stringRestriction) => {
        const restrictionItem = roleRestrictions.find((item) => item.id === stringRestriction)
        if (restrictionItem) {
          result.push(restrictionItem)
        }
      })
    }
    return result
  }

  const clanRow = (
    <ClanToggleButtons
      fullWidth
      options={visibleFactions}
      selected={filterState.factions}
      onChange={(selected) =>
        dispatchFilter({ type: FilterType.FILTER_FACTIONS, factions: selected })
      }
    />
  )
  const deckRow = (
    <ToggleRow
      items={visibleSides}
      selected={filterState.sides}
      onToggle={toggleSideFilter}
      render={(side) => side.name}
    />
  )
  const panel = (
    <Grid container spacing={1}>
      <Grid size={{ xs: 12, md: props.fullWidth ? 6 : 12 }}>
        <Stack spacing={1}>
          {!props.deckbuilder && clanRow}
          <ToggleRow
            items={visibleCardtypes}
            selected={filterState.cardTypes}
            onToggle={toggleCardTypeFilter}
            render={(type, selected) => (
              <CardTypeIcon type={type.id} defaultColor={selected ? 'white' : 'black'} />
            )}
          />
          {!props.deckbuilder && deckRow}
          {filterState.cardTypes.includes('province') && (
            <ToggleRow
              items={elements}
              selected={filterState.elements}
              onToggle={toggleElementFilter}
              render={(element) => (
                <ElementSymbol element={element.id} withoutName={props.deckbuilder || false} />
              )}
            />
          )}
          <Grid container spacing={1}>
            <Grid size={{ xs: 6, sm: 4 }}>
              <CardValueFilter
                valueLabel={<span className={`icon icon-conflict-military`} />}
                onFilterChange={(type, value) =>
                  updateNumericFilter(NumericCardValue.MILITARY, type, value)
                }
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <CardValueFilter
                valueLabel={<span className={`icon icon-conflict-political`} />}
                onFilterChange={(type, value) =>
                  updateNumericFilter(NumericCardValue.POLITICAL, type, value)
                }
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <CardValueFilter
                valueLabel={<span>Cost:</span>}
                onFilterChange={(type, value) =>
                  updateNumericFilter(NumericCardValue.COST, type, value)
                }
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <CardValueFilter
                valueLabel={<span>Inf:</span>}
                onFilterChange={(type, value) =>
                  updateNumericFilter(NumericCardValue.INFLUENCE, type, value)
                }
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <CardValueFilter
                valueLabel={<span>Glory:</span>}
                onFilterChange={(type, value) =>
                  updateNumericFilter(NumericCardValue.GLORY, type, value)
                }
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <CardValueFilter
                valueLabel={<span>Str:</span>}
                onFilterChange={(type, value) =>
                  updateNumericFilter(NumericCardValue.STRENGTH, type, value)
                }
              />
            </Grid>
          </Grid>
        </Stack>
      </Grid>
      <Grid size={{ xs: 12, md: props.fullWidth ? 6 : 12 }}>
        <Stack spacing={1}>
          <Grid container spacing={1}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Autocomplete
                id="combo-box-traits"
                autoHighlight
                multiple
                options={[...traits].sort((a, b) => a.name.localeCompare(b.name))}
                getOptionLabel={(option) => option.name}
                value={findTraits(filterState.traits)}
                renderInput={(params) => (
                  <TextField {...params} size="small" label="Traits" variant="outlined" />
                )}
                onChange={(e, value) =>
                  dispatchFilter({
                    type: FilterType.FILTER_TRAITS,
                    traits: value.map((item) => item.id),
                  })
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Autocomplete
                id="combo-box-triggered-ability"
                autoHighlight
                options={triggeredAbilityOptions}
                getOptionLabel={(option) => option.name}
                value={
                  triggeredAbilityOptions.find(
                    (option) => option.searchText === filterState.action
                  ) || null
                }
                renderOption={(props, option) => (
                  <li {...props} key={option.id}>
                    {option.icon && (
                      <span className={`icon icon-${option.icon}`} style={{ marginRight: 8 }} />
                    )}
                    {option.name}
                  </li>
                )}
                renderInput={(params) =>
                  renderTriggeredAbilityInputWithIcon(
                    params,
                    triggeredAbilityOptions.find(
                      (option) => option.searchText === filterState.action
                    )
                  )
                }
                onChange={(e, value) =>
                  dispatchFilter({
                    type: FilterType.FILTER_ACTION,
                    action: value?.searchText || '',
                  })
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Autocomplete
                id="combo-box-keyword"
                autoHighlight
                options={keywordOptions}
                getOptionLabel={(option) => option.name}
                value={
                  keywordOptions.find((option) => option.searchText === filterState.keyword) || null
                }
                renderInput={(params) => (
                  <TextField {...params} size="small" label="Keyword" variant="outlined" />
                )}
                onChange={(e, value) =>
                  dispatchFilter({
                    type: FilterType.FILTER_KEYWORD,
                    keyword: value?.searchText || '',
                  })
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Autocomplete
                id="combo-box-is-unique"
                autoHighlight
                options={yesNoOptions}
                getOptionLabel={(option) => option?.name || ''}
                value={yesNoOptions.find((option) => option.id === filterState.isUnique)}
                renderInput={(params) => (
                  <TextField {...params} size="small" label="Is Unique" variant="outlined" />
                )}
                onChange={(e, value) =>
                  dispatchFilter({
                    type: FilterType.FILTER_IS_UNIQUE,
                    isUnique: value?.id || '',
                  })
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Autocomplete
                id="combo-box-role-restriction-in"
                autoHighlight
                options={roleRestrictions}
                multiple
                getOptionLabel={(option) => option?.name || ''}
                value={findRoleRestrictions(filterState.roleRestrictions)}
                renderInput={(params) => (
                  <TextField {...params} size="small" label="Role Restriction" variant="outlined" />
                )}
                onChange={(e, value) =>
                  dispatchFilter({
                    type: FilterType.FILTER_ROLE_RESTRICTIONS,
                    restrictions: value.map((item) => item.id),
                  })
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Autocomplete
                id="combo-box-format"
                autoHighlight
                options={[...relevantFormats].sort((a, b) => a.position - b.position)}
                getOptionLabel={(option) => option.name}
                value={relevantFormats.find((format) => format.id === filterState.format) ?? null}
                renderInput={(params) => (
                  <TextField {...params} size="small" label="Format" variant="outlined" />
                )}
                onChange={(_, value) =>
                  dispatchFilter({ type: FilterType.FILTER_FORMAT, format: value?.id ?? '' })
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Autocomplete
                id="combo-box-is-illegal"
                autoHighlight
                options={illegalOptions}
                disabled={!filterState.format}
                getOptionLabel={(option) => option?.name || ''}
                value={illegalOptions.find((option) => option.id === filterState.illegal)}
                renderInput={(params) => (
                  <TextField {...params} size="small" label="Pack Legality" variant="outlined" />
                )}
                onChange={(e, value) =>
                  dispatchFilter({
                    type: FilterType.FILTER_ILLEGAL,
                    showIllegal: value?.id || 'true',
                  })
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Autocomplete
                id="combo-box-restricted-in"
                disabled={!filterState.format}
                autoHighlight
                options={restrictedBannedOptions}
                getOptionLabel={(option) => option?.name || ''}
                value={restrictedBannedOptions.find(
                  (option) => option.id === filterState.restricted
                )}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    size="small"
                    label="Show Restricted Cards"
                    variant="outlined"
                  />
                )}
                onChange={(e, value) =>
                  dispatchFilter({
                    type: FilterType.FILTER_RESTRICTED,
                    showRestricted: value?.id || 'true',
                  })
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Autocomplete
                id="combo-box-banned-in"
                autoHighlight
                options={restrictedBannedOptions}
                disabled={!filterState.format}
                getOptionLabel={(option) => option?.name || ''}
                value={restrictedBannedOptions.find((option) => option.id === filterState.banned)}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    size="small"
                    label="Show Banned Cards"
                    variant="outlined"
                  />
                )}
                onChange={(e, value) =>
                  dispatchFilter({
                    type: FilterType.FILTER_BANNED,
                    showBanned: value?.id || 'false',
                  })
                }
              />
            </Grid>
          </Grid>
          <Button
            fullWidth
            variant="outlined"
            color="secondary"
            onClick={() => setPackModalOpen(true)}
          >
            Filter Packs
            {filterState.packs.length > 0 && ` (${filterState.packs.length})`}
          </Button>
        </Stack>
      </Grid>
    </Grid>
  )
  const filterCount = props.deckbuilder ? builderFilterCount : cardListFilterCount
  const filterButtonLabel = props.deckbuilder
    ? showFilters
      ? 'Fewer Filters'
      : `More Filters${filterCount > 0 ? ` (${filterCount})` : ''}`
    : `Filters${filterCount > 0 ? ` (${filterCount})` : ''}`
  const inDrawer = !props.deckbuilder && !isSmOrBigger

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <TextField
            fullWidth
            size="small"
            placeholder={
              props.deckbuilder || !isSmOrBigger
                ? 'Search'
                : 'Search for card name, ability text, artist...'
            }
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            slotProps={{
              htmlInput: { 'aria-label': 'Search cards' },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                ),
              },
            }}
          />
          <Button
            variant="outlined"
            color="secondary"
            startIcon={<FilterListIcon />}
            onClick={() => setShowFilters(!showFilters)}
            sx={{ flex: 'none' }}
          >
            {filterButtonLabel}
          </Button>
          {!props.deckbuilder && filterCount > 0 && isSmOrBigger && (
            <Button
              color="secondary"
              onClick={() => dispatchFilter({ type: FilterType.FILTER_RESET })}
              sx={{ flex: 'none' }}
            >
              Clear Filters
            </Button>
          )}
        </Stack>
        {props.deckbuilder && (
          <Stack spacing={1}>
            {clanRow}
            {deckRow}
          </Stack>
        )}
        {!inDrawer && <Collapse in={showFilters}>{panel}</Collapse>}
      </Stack>
      <Drawer
        anchor="bottom"
        open={inDrawer && showFilters}
        onClose={() => setShowFilters(false)}
        ModalProps={{ keepMounted: true }}
      >
        <Stack spacing={2} sx={{ p: 2, maxHeight: '85vh', overflowY: 'auto' }}>
          <Typography variant="h6">Filters</Typography>
          {inDrawer && panel}
          <Stack direction="row" spacing={1}>
            {filterCount > 0 && (
              <Button
                color="secondary"
                onClick={() => dispatchFilter({ type: FilterType.FILTER_RESET })}
                sx={{ flex: 'none' }}
              >
                Clear Filters
              </Button>
            )}
            <Button
              variant="contained"
              color="secondary"
              fullWidth
              onClick={() => setShowFilters(false)}
            >
              {props.resultCount === undefined
                ? 'Done'
                : `Show ${props.resultCount} ${props.resultCount === 1 ? 'Card' : 'Cards'}`}
            </Button>
          </Stack>
        </Stack>
      </Drawer>
      <Dialog open={packModalOpen} onClose={() => setPackModalOpen(false)} disableScrollLock>
        <DialogTitle id="form-dialog-title">Filter Packs</DialogTitle>
        <DialogContent>
          <div>
            <CycleList
              withCheckbox
              rootLabel="All Packs"
              onSelection={updateFilteredPacksAndCycles}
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
