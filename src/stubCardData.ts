// A test helper, like testUtils.ts, but it loads the gateways, so testEnv comes first
import './testEnv'
import type { Card, CardInPack, Format } from '@5rdb/api'
import { clearValidationData } from './handlers/validators/validationData'
// `import = require` keeps the module objects assignable, so the tests can stub their exports
import cardStore = require('./gateways/storage/private/card')
import cardInPackStore = require('./gateways/storage/private/card_in_pack')
import formatStore = require('./gateways/storage/private/formats')

/**
 * Replaces the card data the deck validation loads, so handlers that validate or derive
 * from a deck (saving a decklist) run without a database. Every card has a printing in the
 * 'core' pack, which every format allows.
 */
export function stubCardData(cards: Card[], formats: Format[]): void {
  cardStore.getAllCards = async () => cards
  cardInPackStore.getAllCardsInPacks = async () =>
    cards.map((card): CardInPack => ({ card_id: card.id, pack_id: 'core', rotated: false }))
  formatStore.getAllFormats = async () =>
    formats.map((format) => ({ ...format, legal_packs: ['core'] }))
  // The stubs replace the data, so the cached copy must go
  clearValidationData()
}
