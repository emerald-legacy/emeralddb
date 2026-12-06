import {
  inTransaction,
  insertOrUpdateCard,
  insertOrUpdateCardInPack,
  insertOrUpdatePack,
  insertOrUpdateTrait,
} from '../gateways/storage/index'
import { CardInPack, Pack, Pack$import, Trait } from '@5rdb/api'
import Joi from 'joi'
import { ValidatedRequest } from '../middlewares/validator'
import { cardBodySchema } from './validators/cardBodySchema'

export const schema = {
  body: Joi.object<Pack$import['request']['body']>({
    pack: Joi.object<Pack>({
      id: Joi.string().required(),
      name: Joi.string().required(),
      position: Joi.number().required(),
      cycle_id: Joi.string().required(),
      publisher_id: Joi.string().allow('', null),
      released_at: Joi.date().allow(null),
      rotated: Joi.boolean(),
      size: Joi.number(),
    }).required(),
    cards: Joi.array().items(cardBodySchema).required(),
    cardsInPack: Joi.array()
      .items(
        Joi.object<CardInPack>({
          card_id: Joi.string().required(),
          pack_id: Joi.string().required(),
          flavor: Joi.string().allow('', null),
          illustrator: Joi.string().allow('', null),
          image_url: Joi.string().allow('', null),
          position: Joi.string().allow('', null),
          quantity: Joi.number().integer().min(0).allow(null),
          rotated: Joi.boolean().required(),
        })
      )
      .required(),
    traits: Joi.array()
      .items(Joi.object<Trait>({ id: Joi.string().required(), name: Joi.string().required() }))
      .default([]),
  }),
}

export async function handler(req: ValidatedRequest<typeof schema>): Promise<Pack> {
  console.log(`Import pack ${req.body.pack.name}...`)
  const { pack, cards, cardsInPack, traits = [] } = req.body
  await inTransaction(async () => {
    // Traits first: the cards refer to them
    await Promise.all(traits.map((trait) => insertOrUpdateTrait(trait)))
    await insertOrUpdatePack(pack)
    await Promise.all(cards.map((card) => insertOrUpdateCard(card)))
    await Promise.all(cardsInPack.map((cardInPack) => insertOrUpdateCardInPack(cardInPack)))
  })
  console.log(`Successfully imported pack ${req.body.pack.name}`)
  return req.body.pack
}
