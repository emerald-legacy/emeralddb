import type { CardInPack, Collection, Cycle, Pack } from '@5rdb/api'
import type { OwnedPack, UserCollectionRow } from '../typings/knexTables'

// released_at is a date: an Emerald Legacy pack can be owned from midnight of that day,
// in the server's time zone
export function isOwnablePack(pack: Pack, cycle: Cycle | undefined, now: Date): boolean {
  if (cycle?.publisher === 'ffg') {
    return true
  }
  return pack.released_at !== null && new Date(pack.released_at) <= now
}

// The FFG core set gave too few copies of each card, so players often have more than one
export function maxQuantity(packId: string): number {
  return packId === 'core' ? 3 : 1
}

export function ownablePacks(packs: Pack[], cycles: Cycle[], now: Date): Pack[] {
  const cyclesById = new Map(cycles.map((cycle) => [cycle.id, cycle]))
  return packs.filter((pack) => isOwnablePack(pack, cyclesById.get(pack.cycle_id), now))
}

// A missing printing quantity counts as 1
export function ownedCardCopies(
  ownedPacks: OwnedPack[],
  printings: CardInPack[]
): Record<string, number> {
  const owned = new Map(ownedPacks.map((pack) => [pack.pack_id, pack.quantity]))
  const copies: Record<string, number> = {}
  for (const printing of printings) {
    const packCount = owned.get(printing.pack_id)
    if (packCount) {
      copies[printing.card_id] =
        (copies[printing.card_id] ?? 0) + (printing.quantity ?? 1) * packCount
    }
  }
  return copies
}

export function makeCollection(
  state: UserCollectionRow | undefined,
  ownable: Pack[],
  ownedPacks: OwnedPack[],
  printings: CardInPack[]
): Collection {
  const owned = new Map(ownedPacks.map((pack) => [pack.pack_id, pack.quantity]))
  const acknowledged = new Set(state?.acknowledged_pack_ids)
  return {
    updated_at: state?.updated_at ?? null,
    packs: ownable.map((pack) => ({
      pack_id: pack.id,
      quantity: owned.get(pack.id) ?? 0,
      max_quantity: maxQuantity(pack.id),
      is_new: !acknowledged.has(pack.id),
    })),
    card_copies: ownedCardCopies(ownedPacks, printings),
  }
}
