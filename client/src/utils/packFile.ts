import type { Pack$import } from '@5rdb/api'

export type PackFile = Pack$import['request']['body']

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isArrayOfObjects(value: unknown): value is Record<string, unknown>[] {
  return Array.isArray(value) && value.every(isObject)
}

// Checks only what the page shows and needs; the server validates every field on import
function isPackFile(value: unknown): value is PackFile {
  return (
    isObject(value) &&
    isObject(value.pack) &&
    typeof value.pack.id === 'string' &&
    typeof value.pack.name === 'string' &&
    typeof value.pack.cycle_id === 'string' &&
    isArrayOfObjects(value.cards) &&
    isArrayOfObjects(value.cardsInPack) &&
    (value.traits === undefined || isArrayOfObjects(value.traits))
  )
}

/** A pack export (`GET /packs/export/{id}`) read from a file; throws with a message to show */
export function parsePackFile(text: string): PackFile {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new Error("The file isn't valid JSON.")
  }
  if (!isPackFile(json)) {
    throw new Error(
      "The file isn't a pack export: it needs `pack` (with id, name and cycle_id), `cards` and `cardsInPack`."
    )
  }
  const packId = json.pack.id
  // The import would write them into the other pack
  const foreign = json.cardsInPack.find((printing) => printing.pack_id !== packId)
  if (foreign) {
    throw new Error(
      `The printing of ${foreign.card_id} belongs to pack ${foreign.pack_id}, not to ${packId}.`
    )
  }
  return json
}
