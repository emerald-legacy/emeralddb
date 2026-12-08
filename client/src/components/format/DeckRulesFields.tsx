import {
  Autocomplete,
  Checkbox,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import type { Format } from '@5rdb/api'
import type { JSX } from 'react'
import { cardTypes } from '../../utils/enums'

export type DeckRules = Pick<
  Format,
  | 'deck_minimum'
  | 'deck_maximum'
  | 'max_copies'
  | 'card_types'
  | 'fixed_influence'
  | 'rally_raises_minimum'
  | 'rally_raises_maximum'
  | 'uses_rotation'
>

// The rules of most formats, for a new one
export const STANDARD_DECK_RULES: DeckRules = {
  deck_minimum: 40,
  deck_maximum: 45,
  max_copies: 3,
  card_types: null,
  fixed_influence: null,
  rally_raises_minimum: false,
  rally_raises_maximum: false,
  uses_rotation: false,
}

export function deckRulesOf(format: Format): DeckRules {
  return {
    deck_minimum: format.deck_minimum,
    deck_maximum: format.deck_maximum,
    max_copies: format.max_copies,
    card_types: format.card_types,
    fixed_influence: format.fixed_influence,
    rally_raises_minimum: format.rally_raises_minimum,
    rally_raises_maximum: format.rally_raises_maximum,
    uses_rotation: format.uses_rotation,
  }
}

function toNumber(text: string): number {
  return Number.parseInt(text) || 0
}

function toOptionalNumber(text: string): number | null {
  return text.trim() === '' ? null : toNumber(text)
}

export function DeckRulesFields(props: {
  rules: DeckRules
  onChange: (rules: DeckRules) => void
}): JSX.Element {
  const { rules, onChange } = props
  const set = (changes: Partial<DeckRules>) => onChange({ ...rules, ...changes })

  return (
    <Stack spacing={2}>
      <Typography variant="h6">Deck rules</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField
          value={rules.deck_minimum}
          onChange={(e) => set({ deck_minimum: toNumber(e.target.value) })}
          label="Fewest cards per deck"
          helperText="In the dynasty and in the conflict deck"
          type="number"
          size="small"
          fullWidth
        />
        <TextField
          value={rules.deck_maximum}
          onChange={(e) => set({ deck_maximum: toNumber(e.target.value) })}
          label="Most cards per deck"
          error={rules.deck_maximum < rules.deck_minimum}
          helperText={rules.deck_maximum < rules.deck_minimum ? 'At least the fewest cards' : ' '}
          type="number"
          size="small"
          fullWidth
        />
        <TextField
          value={rules.max_copies}
          onChange={(e) => set({ max_copies: toNumber(e.target.value) })}
          label="Most copies of a card"
          helperText="Unless the card allows fewer"
          type="number"
          size="small"
          fullWidth
        />
      </Stack>
      <Autocomplete
        multiple
        options={cardTypes.map((type) => type.id)}
        getOptionLabel={(id) => cardTypes.find((type) => type.id === id)?.name ?? id}
        value={rules.card_types ?? []}
        onChange={(_, types) => set({ card_types: types.length > 0 ? types : null })}
        renderInput={(params) => (
          <TextField
            {...params}
            label="Card types"
            helperText="Empty for every type. With provinces, stronghold and role, decks need 5 provinces, 1 stronghold and at most 1 role; without them, none."
            size="small"
          />
        )}
      />
      <TextField
        value={rules.fixed_influence ?? ''}
        onChange={(e) => set({ fixed_influence: toOptionalNumber(e.target.value) })}
        label="Influence"
        helperText="Empty for the stronghold's influence pool"
        type="number"
        size="small"
      />
      <Stack>
        <FormControlLabel
          control={
            <Checkbox
              checked={rules.rally_raises_minimum}
              onChange={(e) => set({ rally_raises_minimum: e.target.checked })}
            />
          }
          label="Rally cards don't count towards the dynasty deck's fewest cards"
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={rules.rally_raises_maximum}
              onChange={(e) => set({ rally_raises_maximum: e.target.checked })}
            />
          }
          label="Rally cards don't count towards the most cards per deck either"
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={rules.uses_rotation}
              onChange={(e) => set({ uses_rotation: e.target.checked })}
            />
          }
          label="Printings in rotated packs don't count"
        />
      </Stack>
    </Stack>
  )
}
