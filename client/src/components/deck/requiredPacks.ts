import type { CardWithVersions, Pack } from '@5rdb/api'

export interface RequiredPack {
  pack: Pack
  // Only set when the player has a collection
  owned?: boolean
}

// A card the player has in another printing counts towards that pack, so a reprint doesn't make
// a pack look missing
export function requiredPacks(
  cards: Record<string, number>,
  allCards: CardWithVersions[],
  allPacks: Pack[],
  chosenPrinting: (card: CardWithVersions) => string | undefined,
  ownedPackIds?: Set<string>
): RequiredPack[] {
  const packIds = new Set<string>()
  for (const [cardId, quantity] of Object.entries(cards)) {
    const card = allCards.find((c) => c.id === cardId)
    if (!card || quantity <= 0) {
      continue
    }
    const chosen = chosenPrinting(card)
    const owned =
      chosen && ownedPackIds?.has(chosen)
        ? chosen
        : card.versions.find((version) => ownedPackIds?.has(version.pack_id))?.pack_id
    const packId = owned ?? chosen
    if (packId) {
      packIds.add(packId)
    }
  }
  return allPacks
    .filter((pack) => packIds.has(pack.id))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((pack) => (ownedPackIds ? { pack, owned: ownedPackIds.has(pack.id) } : { pack }))
}
