import Joi from 'joi'
import { FormatLegality, Formats$legality } from '@5rdb/api'
import { ValidatedRequest } from '../middlewares/validator'
import { HttpError } from '../utils/HttpError'
import { getValidationData } from './validators/validationData'
import { cardLegality, DeckContext, roleElements } from './validators/cardLegality'

type Query = NonNullable<Formats$legality['request']['query']>

export const schema = {
  query: Joi.object<Query>({
    clan: Joi.string().allow(''),
    role: Joi.string().allow(''),
  }),
}

export async function handler(
  req: ValidatedRequest<typeof schema, Formats$legality['request']['params']>
): Promise<FormatLegality> {
  const { cards, formats } = await getValidationData()
  const format = formats.find((candidate) => candidate.id === req.params.formatId)
  if (!format) {
    throw new HttpError(404, `Format ${req.params.formatId} doesn't exist.`)
  }
  const { clan, role } = req.query
  // With a clan or a role, it's for a deck: cards restricted to a role then need the role
  let deck: DeckContext | undefined
  if (clan !== undefined || role !== undefined) {
    const roleCard = role ? cards.find((card) => card.id === role) : undefined
    if (role && roleCard?.type !== 'role') {
      throw new HttpError(400, `${role} is not a role.`)
    }
    deck = { clan: clan ?? '', roleElements: roleElements(roleCard) }
  }
  return {
    format: format.id,
    cards: Object.fromEntries(cards.map((card) => [card.id, cardLegality(card, format, deck)])),
  }
}
