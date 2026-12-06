import { getDeck, deleteDeck } from '../gateways/storage/index'
import { Request, Response } from 'express'
import { requireCurrentUser } from '../utils/requireCurrentUser'
import { HttpError } from '../utils/HttpError'

export async function handler(req: Request<{ deckId: string }>, res: Response): Promise<void> {
  const deckId = req.params.deckId
  const deck = await getDeck(deckId)
  if (!deck) {
    throw new HttpError(404, 'The deck does not exist')
  }
  const user = await requireCurrentUser(req)
  if (deck.owner_id !== user.public_id) {
    throw new HttpError(403, 'Only the owner can delete a deck')
  }
  await deleteDeck(deckId)
  res.status(200).send()
}
