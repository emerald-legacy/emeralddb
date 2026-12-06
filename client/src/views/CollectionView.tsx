import type { Collection, CollectionPack, Cycle, Pack } from '@5rdb/api'
import {
  Box,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { useSnackbar } from 'notistack'
import { useEffect, useState, type JSX } from 'react'
import { errorMessage, privateApi } from '../api'
import { Loading } from '../components/Loading'
import { RequestError } from '../components/RequestError'
import { useCollection, useSetCollection } from '../hooks/useCollection'
import { useUiStore } from '../providers/UiStoreProvider'

type Quantities = Record<string, number>

interface CycleGroup {
  cycle: Cycle
  packs: { pack: Pack; collectionPack: CollectionPack }[]
}

const publishers: { id: Cycle['publisher']; name: string }[] = [
  { id: 'emerald-legacy', name: 'Emerald Legacy' },
  { id: 'ffg', name: 'Fantasy Flight Games' },
]

function quantitiesOf(collection: Collection): Quantities {
  return Object.fromEntries(collection.packs.map((pack) => [pack.pack_id, pack.quantity]))
}

// Before the first save every pack is new, so the chip would say nothing
function cycleGroups(collection: Collection, packs: Pack[], cycles: Cycle[]): CycleGroup[] {
  const neverSaved = collection.updated_at === null
  const collectionPacks = new Map(
    collection.packs.map((pack) => [pack.pack_id, neverSaved ? { ...pack, is_new: false } : pack])
  )
  return [...cycles]
    .sort((a, b) => a.position - b.position)
    .map((cycle) => ({
      cycle,
      packs: packs
        .filter((pack) => pack.cycle_id === cycle.id)
        .sort((a, b) => a.position - b.position)
        .flatMap((pack) => {
          const collectionPack = collectionPacks.get(pack.id)
          return collectionPack ? [{ pack, collectionPack }] : []
        }),
    }))
    .filter((group) => group.packs.length > 0)
}

function PackRow(props: {
  pack: Pack
  collectionPack: CollectionPack
  quantity: number
  onChange: (quantity: number) => void
}): JSX.Element {
  const newChip = props.collectionPack.is_new && (
    <Chip label="New" size="small" color="secondary" sx={{ ml: 1 }} />
  )
  if (props.collectionPack.max_quantity > 1) {
    const choices = Array.from({ length: props.collectionPack.max_quantity + 1 }, (_, i) => i)
    return (
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap', py: 0.5 }}>
        <Typography sx={{ minWidth: 120 }}>
          {props.pack.name}
          {newChip}
        </Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={props.quantity}
          onChange={(_, value: number | null) => value !== null && props.onChange(value)}
          aria-label={`Copies of ${props.pack.name}`}
        >
          {choices.map((choice) => (
            <ToggleButton key={choice} value={choice} sx={{ px: 1.5 }}>
              {choice === 0 ? 'None' : `${choice}×`}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Stack>
    )
  }
  return (
    <FormControlLabel
      control={
        <Checkbox
          checked={props.quantity > 0}
          onChange={(event) => props.onChange(event.target.checked ? 1 : 0)}
        />
      }
      label={
        <>
          {props.pack.name}
          {newChip}
        </>
      }
    />
  )
}

function CycleCard(props: {
  group: CycleGroup
  quantities: Quantities
  onChange: (changes: Quantities) => void
}): JSX.Element {
  const { cycle, packs } = props.group
  const ownedCount = packs.filter(({ pack }) => (props.quantities[pack.id] ?? 0) > 0).length
  const setAll = (owned: boolean) =>
    props.onChange(
      Object.fromEntries(
        packs.map(({ pack }) => [pack.id, owned ? Math.max(1, props.quantities[pack.id] ?? 0) : 0])
      )
    )
  return (
    <Paper variant="outlined" sx={{ p: 1.5 }}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <FormControlLabel
          control={
            <Checkbox
              checked={ownedCount === packs.length}
              indeterminate={ownedCount > 0 && ownedCount < packs.length}
              onChange={(event) => setAll(event.target.checked)}
            />
          }
          label={<Typography sx={{ fontWeight: 500 }}>{cycle.name}</Typography>}
        />
        {packs.length > 1 && (
          <Typography variant="body2" color="text.secondary">
            {ownedCount} of {packs.length}
          </Typography>
        )}
      </Stack>
      {packs.length > 1 ||
      packs[0].collectionPack.max_quantity > 1 ||
      packs[0].pack.name !== cycle.name ? (
        <Box
          sx={{
            pl: 4,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            columnGap: 2,
          }}
        >
          {packs.map(({ pack, collectionPack }) => (
            <PackRow
              key={pack.id}
              pack={pack}
              collectionPack={collectionPack}
              quantity={props.quantities[pack.id] ?? 0}
              onChange={(quantity) => props.onChange({ [pack.id]: quantity })}
            />
          ))}
        </Box>
      ) : (
        packs[0].collectionPack.is_new && (
          <Chip label="New" size="small" color="secondary" sx={{ ml: 4 }} />
        )
      )}
    </Paper>
  )
}

function CollectionEditor(props: { collection: Collection }): JSX.Element {
  const { packs, cycles } = useUiStore()
  const setCollection = useSetCollection()
  const { enqueueSnackbar } = useSnackbar()
  const [quantities, setQuantities] = useState(() => quantitiesOf(props.collection))
  const [saving, setSaving] = useState(false)

  const saved = quantitiesOf(props.collection)
  const dirty = Object.keys(quantities).some((id) => quantities[id] !== saved[id])
  const neverSaved = props.collection.updated_at === null
  const groups = cycleGroups(props.collection, packs, cycles)
  const ownedPacks = Object.values(quantities).filter((quantity) => quantity > 0).length

  useEffect(() => {
    if (!dirty) {
      return
    }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const change = (changes: Quantities) => setQuantities((current) => ({ ...current, ...changes }))
  const setEvery = (owned: boolean) =>
    setQuantities(
      Object.fromEntries(
        Object.entries(quantities).map(([id]) => [id, owned ? Math.max(1, quantities[id]) : 0])
      )
    )

  const save = () => {
    setSaving(true)
    privateApi.Collection.update({
      body: {
        packs: Object.entries(quantities)
          .filter(([, quantity]) => quantity > 0)
          .map(([pack_id, quantity]) => ({ pack_id, quantity })),
      },
    })
      .then((response) => {
        const collection = response.data()
        setCollection(collection)
        setQuantities(quantitiesOf(collection))
        enqueueSnackbar('Your collection was saved.', { variant: 'success' })
      })
      .catch((error) => {
        enqueueSnackbar(`Your collection couldn't be saved: ${errorMessage(error)}`, {
          variant: 'error',
        })
      })
      .finally(() => setSaving(false))
  }

  return (
    <Stack sx={{ gap: 3, pb: 2 }}>
      <Stack sx={{ gap: 1 }}>
        <Typography variant="h5" component="h1">
          My Collection
        </Typography>
        <Typography color="text.secondary" sx={{ maxWidth: '70ch' }}>
          Tick the packs you own. The deck builder can then show only the cards you have, and only
          as many copies as you own.
        </Typography>
        <Stack direction="row" sx={{ gap: 1 }}>
          <Button variant="outlined" color="secondary" onClick={() => setEvery(true)}>
            Select All
          </Button>
          <Button variant="outlined" color="secondary" onClick={() => setEvery(false)}>
            Clear
          </Button>
        </Stack>
      </Stack>
      {publishers.map((publisher) => {
        const publisherGroups = groups.filter((group) => group.cycle.publisher === publisher.id)
        return (
          publisherGroups.length > 0 && (
            <Stack key={publisher.id} component="section" sx={{ gap: 1.5 }}>
              <Typography variant="h6" component="h2">
                {publisher.name}
              </Typography>
              {publisherGroups.map((group) => (
                <CycleCard
                  key={group.cycle.id}
                  group={group}
                  quantities={quantities}
                  onChange={change}
                />
              ))}
            </Stack>
          )
        )
      })}
      <Paper
        elevation={4}
        sx={{
          position: 'sticky',
          bottom: 16,
          p: 1.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
          flexWrap: 'wrap',
        }}
      >
        <Typography>
          {ownedPacks === 1 ? '1 pack' : `${ownedPacks} packs`}
          {dirty ? ', not saved yet' : ''}
        </Typography>
        <Button
          variant="contained"
          color="secondary"
          onClick={save}
          disabled={saving || (!dirty && !neverSaved)}
        >
          Save Collection
        </Button>
      </Paper>
    </Stack>
  )
}

export function CollectionView(): JSX.Element {
  const collection = useCollection()
  const { packs } = useUiStore()
  if (collection.error) {
    return <RequestError requestError={errorMessage(collection.error)} />
  }
  if (!collection.data || packs.length === 0) {
    return <Loading />
  }
  return <CollectionEditor collection={collection.data} />
}
