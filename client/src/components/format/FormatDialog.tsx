import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import type { Format } from '@5rdb/api'
import { useState, type JSX, type ReactNode } from 'react'
import { CycleList } from '../CycleList'
import { deckRulesOf, DeckRulesFields, STANDARD_DECK_RULES } from './DeckRulesFields'

export function newFormat(position: number): Format {
  return {
    id: '',
    name: '',
    legal_packs: [],
    supported: false,
    position,
    maintainer: null,
    description: null,
    info_link: null,
    ...STANDARD_DECK_RULES,
  }
}

function Section(props: { title: string; children: ReactNode }): JSX.Element {
  return (
    <Stack component="section" spacing={2}>
      <Typography variant="h6" component="h3">
        {props.title}
      </Typography>
      {props.children}
    </Stack>
  )
}

function packCount(count: number): string {
  return count === 1 ? '1 legal pack' : `${count} legal packs`
}

export function FormatDialog(props: {
  format: Format
  isNew: boolean
  existingIds: readonly string[]
  saving: boolean
  onSave: (format: Format) => void
  onClose: () => void
}): JSX.Element {
  const [draft, setDraft] = useState(props.format)
  const [packsOpen, setPacksOpen] = useState(false)
  // Missing values are only pointed out once the field was left
  const [touched, setTouched] = useState({ name: false, id: false })
  const set = (changes: Partial<Format>) => setDraft((current) => ({ ...current, ...changes }))
  const legalPacks = draft.legal_packs ?? []

  const idError = !props.isNew
    ? undefined
    : draft.id.trim() === ''
      ? 'Needed'
      : props.existingIds.includes(draft.id.trim())
        ? 'Another format has this ID'
        : undefined
  const nameError = draft.name.trim() === '' ? 'Needed' : undefined
  const positionError = Number.isInteger(draft.position) ? undefined : 'A whole number'
  const rulesError = draft.deck_maximum < draft.deck_minimum
  const invalid = Boolean(idError || nameError || positionError || rulesError)
  const shownIdError = touched.id || draft.id !== '' ? idError : undefined
  const shownNameError = touched.name ? nameError : undefined

  function save() {
    props.onSave({
      ...draft,
      id: draft.id.trim(),
      name: draft.name.trim(),
      maintainer: draft.maintainer?.trim() || null,
      description: draft.description?.trim() || null,
      info_link: draft.info_link?.trim() || null,
    })
  }

  return (
    <Dialog open onClose={props.onClose} maxWidth="md" fullWidth>
      <DialogTitle>{props.isNew ? 'New format' : `Edit ${props.format.name}`}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={3} divider={<Divider flexItem />}>
          <Section title="Basics">
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                value={draft.name}
                onChange={(e) => set({ name: e.target.value })}
                label="Name"
                onBlur={() => setTouched((current) => ({ ...current, name: true }))}
                error={shownNameError !== undefined}
                helperText={shownNameError ?? 'As players see it'}
                size="small"
                fullWidth
                autoFocus
              />
              <TextField
                value={draft.id}
                onChange={(e) => set({ id: e.target.value })}
                label="ID"
                disabled={!props.isNew}
                onBlur={() => setTouched((current) => ({ ...current, id: true }))}
                error={shownIdError !== undefined}
                helperText={
                  shownIdError ??
                  (props.isNew ? "Decks refer to it; it can't be changed later" : ' ')
                }
                size="small"
                fullWidth
              />
            </Stack>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={2}
              sx={{ alignItems: { sm: 'flex-start' } }}
            >
              <TextField
                value={Number.isNaN(draft.position) ? '' : draft.position}
                onChange={(e) => set({ position: Number.parseInt(e.target.value) })}
                label="Position"
                error={positionError !== undefined}
                helperText={positionError ?? 'Lower numbers come first in every list'}
                type="number"
                size="small"
                sx={{ minWidth: 220 }}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={draft.supported}
                    onChange={(e) => set({ supported: e.target.checked })}
                  />
                }
                label="Players can build decks in it"
              />
            </Stack>
          </Section>
          <Section title="About">
            <TextField
              value={draft.description ?? ''}
              onChange={(e) => set({ description: e.target.value })}
              label="Description"
              multiline
              minRows={2}
              size="small"
              fullWidth
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                value={draft.maintainer ?? ''}
                onChange={(e) => set({ maintainer: e.target.value })}
                label="Maintainer"
                size="small"
                fullWidth
              />
              <TextField
                value={draft.info_link ?? ''}
                onChange={(e) => set({ info_link: e.target.value })}
                label="Link to more information"
                type="url"
                size="small"
                fullWidth
              />
            </Stack>
          </Section>
          <Section title="Card pool">
            <Stack
              direction="row"
              spacing={2}
              sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
            >
              <Typography color={legalPacks.length === 0 ? 'warning.main' : 'text.primary'}>
                {legalPacks.length === 0
                  ? 'No legal packs yet, so no card is legal'
                  : packCount(legalPacks.length)}
              </Typography>
              <Button variant="outlined" color="secondary" onClick={() => setPacksOpen(true)}>
                Choose packs
              </Button>
            </Stack>
          </Section>
          <DeckRulesFields
            rules={deckRulesOf(draft)}
            onChange={(rules) => setDraft((current) => ({ ...current, ...rules }))}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button variant="outlined" color="secondary" onClick={props.onClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="secondary"
          onClick={save}
          disabled={invalid || props.saving}
        >
          {props.isNew ? 'Create format' : 'Save'}
        </Button>
      </DialogActions>
      <Dialog open={packsOpen} onClose={() => setPacksOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Legal packs of {draft.name || 'the new format'}</DialogTitle>
        <DialogContent dividers>
          <Box>
            <CycleList
              withCheckbox
              rootLabel="All Packs"
              onSelection={(selectedPacks) => set({ legal_packs: selectedPacks })}
              selectedPacks={legalPacks}
              selectedCycles={[]}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Typography color="text.secondary" sx={{ flex: 1 }}>
            {packCount(legalPacks.length)}
          </Typography>
          <Button variant="contained" color="secondary" onClick={() => setPacksOpen(false)}>
            Done
          </Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  )
}
