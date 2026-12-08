import type { CardType, Format } from '@5rdb/api'

// As on the server (validators/cardLegality.ts): no card types listed allows every type.
// Without the format (still loading or unknown), the type is shown as allowed.
export function allowsCardType(
  format: Pick<Format, 'card_types'> | undefined,
  type: CardType
): boolean {
  return !format || format.card_types === null || format.card_types.includes(type)
}
