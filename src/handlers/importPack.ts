import {
  inTransaction,
  insertOrUpdateCard,
  insertOrUpdateCardInPack,
  insertOrUpdatePack,
  insertOrUpdateTrait,
} from '../gateways/storage/index'
import { Pack, Pack$import, Trait } from '@5rdb/api'
import Joi from 'joi'
import { ValidatedRequest } from '../middlewares/validator'
import * as Express from 'express'

export const schema = {
  body: Joi.object<Pack$import['request']['body']>({
    pack: Joi.object<Pack>().required(),
    cards: Joi.array().required(),
    cardsInPack: Joi.array().required(),
    traits: Joi.array()
      .items(Joi.object<Trait>({ id: Joi.string().required(), name: Joi.string().required() }))
      .default([]),
  }),
}

export async function handler(
  req: ValidatedRequest<typeof schema>,
  res: Express.Response
): Promise<Pack | undefined> {
  if (!req.body?.pack?.name) {
    res.status(400).send()
    return
  }
  console.log(`Import pack ${req.body.pack.name}...`)
  const { pack, cards, cardsInPack, traits = [] } = req.body
  // All or nothing, so a failed import doesn't leave half a pack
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
