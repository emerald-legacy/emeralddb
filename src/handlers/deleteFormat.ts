import type { Request, Response } from 'express'
import { Formats$delete } from '@5rdb/api'
import {
  deleteFormat,
  getAllCards,
  getAllFormats,
  inTransaction,
  updateCard,
} from '../gateways/storage'
import { HttpError } from '../utils/HttpError'

// Decks of the format keep its id: the builder then reports their format as illegal
export async function handler(
  req: Request<Formats$delete['request']['params']>,
  res: Response
): Promise<void> {
  const formatId = req.params.id
  const formats = await getAllFormats()
  if (!formats.some((format) => format.id === formatId)) {
    throw new HttpError(404, `Format ${formatId} doesn't exist.`)
  }
  const without = (formatIds: string[] | null) =>
    formatIds && formatIds.filter((id) => id !== formatId)
  await inTransaction(async () => {
    const cards = await getAllCards()
    for (const card of cards) {
      if (card.banned_in?.includes(formatId) || card.restricted_in?.includes(formatId)) {
        await updateCard({
          ...card,
          banned_in: without(card.banned_in),
          restricted_in: without(card.restricted_in),
        })
      }
    }
    await deleteFormat(formatId)
  })
  res.status(204).end()
}
