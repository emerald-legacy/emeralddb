import { getPublishedDecklistSummaries, getCardsOfTypes } from '../gateways/storage/index'
import {
  CardReference,
  Decklists$findAllPublished,
  PublishedDecklistWithExtraInfo,
} from '@5rdb/api'
import Joi from 'joi'
import { ValidatedRequest } from '../middlewares/validator'
import { HttpError } from '../utils/HttpError'
import { withUsernames } from '../utils/withUsernames'

type Query = NonNullable<Decklists$findAllPublished['request']['query']>

export const MAX_SEARCHED_CARDS = 10

export const schema = {
  query: Joi.object<Query>({
    cards: Joi.string().allow(''),
  }),
}

function toReference(card: CardReference | undefined): CardReference | undefined {
  return card && { id: card.id, name: card.name }
}

// The fields are picked one by one, so a new column never shows up here by accident
export async function handler(
  req: ValidatedRequest<typeof schema>
): Promise<PublishedDecklistWithExtraInfo[]> {
  const cardIds = [...new Set((req.query.cards ?? '').split(',').filter(Boolean))]
  if (cardIds.length > MAX_SEARCHED_CARDS) {
    throw new HttpError(400, `Search for at most ${MAX_SEARCHED_CARDS} cards.`)
  }
  const decklists = await withUsernames(await getPublishedDecklistSummaries(cardIds), 'owner_id')
  const keyCards = await getCardsOfTypes(
    decklists.flatMap((decklist) => Object.keys(decklist.cards)),
    ['stronghold', 'role']
  )
  const keyCardsById = new Map(keyCards.map((card) => [card.id, card]))

  return decklists.map((decklist) => {
    const keyCardsInDeck = Object.keys(decklist.cards).flatMap(
      (cardId) => keyCardsById.get(cardId) ?? []
    )
    return {
      id: decklist.id,
      name: decklist.name,
      version_number: decklist.version_number,
      format: decklist.format,
      primary_clan: decklist.primary_clan,
      secondary_clan: decklist.secondary_clan,
      published_date: decklist.published_date,
      username: decklist.username,
      stronghold: toReference(keyCardsInDeck.find((card) => card.type === 'stronghold')),
      role: toReference(keyCardsInDeck.find((card) => card.type === 'role')),
    }
  })
}
