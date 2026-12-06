import type { Request } from 'express'
import type { Collection, Pack } from '@5rdb/api'
import {
  getAllCycles,
  getAllPacks,
  getCardsInPacks,
  getCollectionState,
  getOwnedPacks,
} from '../gateways/storage'
import { makeCollection, ownablePacks } from '../utils/collection'
import { requireCurrentUser } from '../utils/requireCurrentUser'

export async function currentOwnablePacks(): Promise<Pack[]> {
  const [packs, cycles] = await Promise.all([getAllPacks(), getAllCycles()])
  return ownablePacks(packs, cycles, new Date())
}

export async function loadCollection(userId: string): Promise<Collection> {
  const [state, ownable, ownedPacks] = await Promise.all([
    getCollectionState(userId),
    currentOwnablePacks(),
    getOwnedPacks(userId),
  ])
  const printings = await getCardsInPacks(ownedPacks.map((pack) => pack.pack_id))
  return makeCollection(state, ownable, ownedPacks, printings)
}

export async function handler(req: Request): Promise<Collection> {
  const user = await requireCurrentUser(req)
  return loadCollection(user.public_id)
}
