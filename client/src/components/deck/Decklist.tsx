import { DecklistViewModel } from '@5rdb/api'
import {
  Box,
  Button,
  Grid,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { errorMessage, privateApi } from '../../api'
import { useUiStore } from '../../providers/UiStoreProvider'
import { allowsCardType } from '../../utils/formatRules'
import { useCurrentUser } from '../../providers/UserProvider'
import { CardLink } from '../card/CardLink'
import { InfluenceElement } from '../card/InfluenceElement'
import { useSnackbar } from 'notistack'
import { CardWithQuantity, createDeckStatistics } from './deckStatistics'
import { useDeckValidation } from '../../hooks/useDeckValidation'
import { useCopyLimits } from '../../hooks/useFormatLegality'
import { CardQuantitySelector } from '../builder/CardQuantitySelector'
import { Loading } from '../Loading'
import { useRef, useState, type JSX } from 'react'
import { CardFactionIcon } from '../card/CardFactionIcon'
import { cardCorners, getImageUrl } from '../../utils/imageUrl'
import { attemptFor, SaveAttempt } from '../builder/saveDecklist'
import { ResourceQueries } from '../../hooks/resourceQueries'
import { useCardPool } from '../../hooks/useCardPool'

function cappedLimit(cap: { limit: number; title?: string }) {
  return { deckLimit: cap.limit, title: cap.title }
}

export function DeckCardSubList(props: {
  cards: CardWithQuantity[]
  faction?: string | undefined
  format: string
  cardPackIds?: Record<string, string> | null
  onQuantityChange?: ((cardId: string, quantity: number) => void) | undefined
  sortByName: boolean
}): JSX.Element {
  const copiesOf = useCopyLimits(props.onQuantityChange ? props.format : undefined)
  const pool = useCardPool()
  let list
  if (!props.sortByName) {
    list = props.cards.sort(
      (a, b) => a.cost?.localeCompare(b.cost || '') || a.name.localeCompare(b.name)
    )
  } else {
    list = props.cards.sort((a, b) => a.name.localeCompare(b.name))
  }
  return (
    <>
      {list.map((card) => (
        <Typography variant="subtitle2" key={card.id}>
          {props.onQuantityChange ? (
            <CardQuantitySelector
              {...cappedLimit(pool.copyLimit(card.id, copiesOf(card)))}
              onQuantityChange={(newQuantity) => props.onQuantityChange!(card.id, newQuantity)}
              quantity={card.quantity}
            />
          ) : (
            `${card.quantity}x`
          )}{' '}
          <CardLink cardId={card.id} format={props.format} packId={props.cardPackIds?.[card.id]} />
          {props.faction && card.faction !== props.faction && (
            <>
              {' '}
              <InfluenceElement
                faction={card.faction}
                influence={(card.influence_cost || -1) * card.quantity}
              />
            </>
          )}
        </Typography>
      ))}
    </>
  )
}

export function ProvinceCardSubList(props: {
  cards: CardWithQuantity[]
  format: string
  cardPackIds?: Record<string, string> | null
  onQuantityChange?: ((cardId: string, quantity: number) => void) | undefined
}): JSX.Element {
  const pool = useCardPool()
  const list = props.cards.sort((a, b) => a.name.localeCompare(b.name))
  return (
    <>
      {list.map((card) => (
        <Typography variant="subtitle2" key={card.id}>
          {props.onQuantityChange && (
            <CardQuantitySelector
              {...cappedLimit(pool.copyLimit(card.id, 1))}
              onQuantityChange={(newQuantity) => props.onQuantityChange!(card.id, newQuantity)}
              quantity={card.quantity}
            />
          )}
          <CardLink
            cardId={card.id}
            format={props.format}
            packId={props.cardPackIds?.[card.id]}
          />{' '}
        </Typography>
      ))}
    </>
  )
}

export function DeckCardSubListWithTitle(props: {
  cards: CardWithQuantity[]
  title: string
  faction?: string
  format: string
  cardPackIds?: Record<string, string> | null
  sortByName?: boolean
  onQuantityChange?: ((cardId: string, quantity: number) => void) | undefined
}): JSX.Element {
  const quantity = props.cards.map((card) => card.quantity).reduce((a, b) => a + b, 0)
  return (
    <>
      <Typography variant="subtitle2">
        <b>
          {props.title} ({quantity})
        </b>
      </Typography>
      <DeckCardSubList
        cards={props.cards}
        faction={props.faction}
        format={props.format}
        cardPackIds={props.cardPackIds}
        onQuantityChange={props.onQuantityChange}
        sortByName={props.sortByName || false}
      />
    </>
  )
}

function ProvinceCardSubListWithTitle(props: {
  cards: CardWithQuantity[]
  title: string
  format: string
  cardPackIds?: Record<string, string> | null
  onQuantityChange?: ((cardId: string, quantity: number) => void) | undefined
}): JSX.Element {
  const quantity = props.cards.map((card) => card.quantity).reduce((a, b) => a + b, 0)
  return (
    <>
      <Typography variant="subtitle2">
        <b>
          {props.title} ({quantity})
        </b>
      </Typography>
      <ProvinceCardSubList
        cards={props.cards}
        format={props.format}
        cardPackIds={props.cardPackIds}
        onQuantityChange={props.onQuantityChange}
      />
    </>
  )
}

function SortToggle(props: { byName: boolean; onChange: (byName: boolean) => void }): JSX.Element {
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', my: 0.5 }}>
      <Typography variant="subtitle2">Sort by</Typography>
      <ToggleButtonGroup
        size="small"
        exclusive
        value={props.byName ? 'name' : 'cost'}
        onChange={(_, value: string | null) => {
          if (value) {
            props.onChange(value === 'name')
          }
        }}
      >
        <ToggleButton value="cost" sx={{ py: 0, px: 1 }}>
          Cost
        </ToggleButton>
        <ToggleButton value="name" sx={{ py: 0, px: 1 }}>
          Name
        </ToggleButton>
      </ToggleButtonGroup>
    </Stack>
  )
}

export function Decklist(props: {
  decklist: DecklistViewModel
  withoutHeader?: boolean
  onQuantityChange?: ((cardId: string, quantity: number) => void) | undefined
}): JSX.Element {
  const { cards, formats } = useUiStore()
  const { isLoggedIn } = useCurrentUser()
  const queryClient = useQueryClient()
  const { enqueueSnackbar } = useSnackbar()
  const [sortDynByName, setSortDynByName] = useState(false)
  const [sortConfByName, setSortConfByName] = useState(false)
  const navigate = useNavigate()
  const { decklist } = props
  const { validation, failed: validationFailed } = useDeckValidation(
    decklist.cards,
    decklist.format
  )
  // Reused for the same version, so a second click or a retry doesn't create a second copy
  const lastCopyAttempt = useRef<SaveAttempt | undefined>(undefined)

  if (cards.length === 0) {
    return <Loading />
  }

  function copyDeck() {
    const attempt = attemptFor(lastCopyAttempt.current, decklist.id)
    lastCopyAttempt.current = attempt
    privateApi.Deck.create({ deckId: attempt.deckId, body: { forkedFrom: decklist.id } })
      .then((response) => {
        const newDeck = response.data()
        void queryClient.invalidateQueries({ queryKey: ResourceQueries.allUserDecks })
        navigate(`/builder/${newDeck.id}/edit`)
        enqueueSnackbar('Successfully copied deck!', { variant: 'success' })
      })
      .catch((error) => {
        enqueueSnackbar('Error while copying deck: ' + errorMessage(error), { variant: 'error' })
      })
  }

  const stats = createDeckStatistics(decklist.cards, decklist.format, cards)
  // The server derives the clans; until it answers, the ones saved with the decklist
  const primaryClan = validation?.primary_clan || decklist.primary_clan || ''
  const secondaryClan = validation?.secondary_clan || decklist.secondary_clan || ''
  const { dynastyCharacters, dynastyEvents, holdings } = stats.dynastyCards
  const { conflictCharacters, conflictEvents, attachments } = stats.conflictCards

  const errors = validationFailed
    ? ['The deck could not be validated. Please try again later.']
    : (validation?.errors ?? [])
  const limits = validation?.statistics
  const isOutside = (size: number, limit: { minimum: number; maximum: number } | undefined) =>
    limit !== undefined && (size < limit.minimum || size > limit.maximum)
  const illegalDynastySize = isOutside(stats.dynastyCards.size, limits?.dynastyDeck)
  const illegalConflictSize = isOutside(stats.conflictCards.size, limits?.conflictDeck)

  return (
    <Grid container spacing={2}>
      <Grid hidden={errors.length === 0} size={12}>
        <Box
          sx={{
            p: 1,
            border: '1px solid',
            borderColor: 'red',
            borderRadius: '4px',
            bgcolor: 'pink',
            fontSize: 12,
          }}
        >
          {errors.map((error) => (
            <Typography variant="caption" key={error}>
              {error}
              <br />
            </Typography>
          ))}
        </Box>
      </Grid>
      <Grid size={{ xs: 12, sm: 6, lg: 6 }}>
        {stats.stronghold && (
          <img
            src={getImageUrl(
              (decklist.card_pack_ids?.[stats.stronghold.id]
                ? stats.stronghold.versions.find(
                    (v) => v.pack_id === decklist.card_pack_ids![stats.stronghold!.id]
                  )
                : undefined
              )?.image_url || stats.stronghold.versions[0]?.image_url
            )}
            style={{ width: '80%', maxWidth: '250px', height: 'auto', borderRadius: cardCorners }}
            alt={stats.stronghold.name}
          />
        )}
      </Grid>
      <Grid size={{ xs: 12, sm: 6, lg: 6 }}>
        <Stack sx={{ justifyContent: 'space-between', height: '100%' }}>
          <div>
            {!props.withoutHeader && isLoggedIn() && (
              <Button
                variant="outlined"
                color="primary"
                onClick={() => copyDeck()}
                style={{ margin: 1 }}
                fullWidth
                size="small"
              >
                Copy Deck
              </Button>
            )}
            {!props.withoutHeader && (
              <>
                <Typography variant="h4">
                  {decklist.name} (v{decklist.version_number})
                </Typography>
                <Typography variant="h4">
                  {primaryClan && <CardFactionIcon faction={primaryClan} colored />}{' '}
                  {secondaryClan && <CardFactionIcon faction={secondaryClan} colored />}
                </Typography>
              </>
            )}
            {allowsCardType(
              formats.find((format) => format.id === stats.format),
              'stronghold'
            ) && (
              <div>
                <div>
                  <Typography>
                    Format: {formats.find((format) => format.id === stats.format)?.name || 'N/A'}
                  </Typography>
                </div>
                <div>
                  {stats.stronghold && (
                    <b>
                      <CardLink
                        cardId={stats.stronghold.id}
                        format={stats.format}
                        packId={decklist.card_pack_ids?.[stats.stronghold.id]}
                      />
                    </b>
                  )}
                </div>
                <div>
                  {stats.role && (
                    <CardLink
                      cardId={stats.role.id}
                      format={stats.format}
                      packId={decklist.card_pack_ids?.[stats.role.id]}
                    />
                  )}
                </div>
                <ProvinceCardSubListWithTitle
                  cards={stats.provinces}
                  title="Provinces"
                  format={stats.format}
                  cardPackIds={decklist.card_pack_ids}
                  onQuantityChange={props.onQuantityChange}
                />
              </div>
            )}
          </div>
          <div>
            Influence: {limits ? `${limits.influence.used}/${limits.influence.maximum}` : '…'}
          </div>
        </Stack>
      </Grid>
      <Grid size={{ xs: 12, sm: 6 }}>
        <Typography variant="subtitle1" color={illegalDynastySize ? 'error' : 'inherit'}>
          <b>Dynasty Cards ({stats.dynastyCards.size})</b>
        </Typography>
        <Typography variant="subtitle2">
          {limits
            ? `Minimum: ${limits.dynastyDeck.minimum}, Maximum: ${limits.dynastyDeck.maximum}`
            : '…'}
        </Typography>
        <SortToggle byName={sortDynByName} onChange={setSortDynByName} />
        <DeckCardSubListWithTitle
          cards={dynastyCharacters}
          title="Characters"
          format={stats.format}
          cardPackIds={decklist.card_pack_ids}
          onQuantityChange={props.onQuantityChange}
          sortByName={sortDynByName}
        />
        <DeckCardSubListWithTitle
          cards={dynastyEvents}
          title="Events"
          format={stats.format}
          cardPackIds={decklist.card_pack_ids}
          onQuantityChange={props.onQuantityChange}
          sortByName={sortDynByName}
        />
        <DeckCardSubListWithTitle
          cards={holdings}
          title="Holdings"
          format={stats.format}
          cardPackIds={decklist.card_pack_ids}
          onQuantityChange={props.onQuantityChange}
        />
      </Grid>
      <Grid size={{ xs: 12, sm: 6 }}>
        <Typography variant="subtitle1" color={illegalConflictSize ? 'error' : 'inherit'}>
          <b>Conflict Cards ({stats.conflictCards.size})</b>
        </Typography>
        <Typography variant="subtitle2">
          {limits
            ? `Minimum: ${limits.conflictDeck.minimum}, Maximum: ${limits.conflictDeck.maximum}`
            : '…'}
        </Typography>
        <SortToggle byName={sortConfByName} onChange={setSortConfByName} />
        <DeckCardSubListWithTitle
          cards={conflictEvents}
          title="Events"
          faction={primaryClan}
          format={stats.format}
          cardPackIds={decklist.card_pack_ids}
          onQuantityChange={props.onQuantityChange}
          sortByName={sortConfByName}
        />
        <DeckCardSubListWithTitle
          cards={attachments}
          title="Attachments"
          faction={primaryClan}
          format={stats.format}
          cardPackIds={decklist.card_pack_ids}
          onQuantityChange={props.onQuantityChange}
          sortByName={sortConfByName}
        />
        <DeckCardSubListWithTitle
          cards={conflictCharacters}
          title="Characters"
          faction={primaryClan}
          format={stats.format}
          cardPackIds={decklist.card_pack_ids}
          onQuantityChange={props.onQuantityChange}
          sortByName={sortConfByName}
        />
      </Grid>
    </Grid>
  )
}
