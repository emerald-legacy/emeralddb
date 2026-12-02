import {
  getDecklist,
  deleteDecklist,
  getAllDecklistsForDeck,
  deleteDeck,
} from '../gateways/storage/index'
import { Request, Response } from 'express'
import { requireCurrentUser } from '../utils/requireCurrentUser'
import { HttpError } from '../utils/HttpError'

export async function handler(req: Request<{ decklistId: string }>, res: Response): Promise<void> {
  const decklistId = req.params.decklistId
  const decklist = await getDecklist(decklistId)
  if (!decklist) {
    throw new HttpError(404, 'The decklist does not exist')
  }
  const user = await requireCurrentUser(req)
  if (decklist.owner_id !== user.public_id) {
    throw new HttpError(403, 'Only the owner can delete a decklist')
  }
  await deleteDecklist(decklistId)
  if ((await getAllDecklistsForDeck(decklist.deck_id)).length === 0) {
    await deleteDeck(decklist.deck_id)
  }
  res.status(200).send()
}
