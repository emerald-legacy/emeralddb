// A new object: the deck list and the card picker share the cards, React misses in-place changes
export function withCardQuantity(
  cards: Record<string, number>,
  cardId: string,
  quantity: number
): Record<string, number> {
  const { [cardId]: _previousQuantity, ...otherCards } = cards
  return quantity > 0 ? { ...otherCards, [cardId]: quantity } : otherCards
}
