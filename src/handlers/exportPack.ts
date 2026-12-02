import { getAllCardsInPack, getCard, getPack, getTraits } from '../gateways/storage/index'
import { Request } from 'express'
import { Pack$export } from '@5rdb/api'
import { HttpError } from '../utils/HttpError'

export async function handler(
  req: Request<Pack$export['request']['params']>
): Promise<Pack$export['response']> {
  const pack = await getPack(req.params.id)
  if (!pack) {
    throw new HttpError(404, `Pack ${req.params.id} doesn't exist.`)
  }
  console.log(`Export pack ${pack.name}`)
  const cardsInPack = await getAllCardsInPack(pack.id)
  const cards = (
    await Promise.all(cardsInPack.map(async (cardInPack) => await getCard(cardInPack.card_id)))
  ).filter((card) => card !== undefined)
  const traitIds = new Set(cards.flatMap((card) => card.traits ?? []))
  return {
    pack: pack,
    cards: cards,
    cardsInPack: cardsInPack,
    traits: await getTraits([...traitIds]),
  }
}
