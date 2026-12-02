// Loads the gateways, so testEnv must come first
import './testEnv'
import type { Card, CardInPack, Format } from '@5rdb/api'
import { clearValidationData } from './handlers/validators/validationData'
import cardStore = require('./gateways/storage/private/card')
import cardInPackStore = require('./gateways/storage/private/card_in_pack')
import formatStore = require('./gateways/storage/private/formats')

/** Every card gets a printing in 'core', which every format allows */
export function stubCardData(cards: Card[], formats: Format[]): void {
  cardStore.getAllCards = async () => cards
  cardInPackStore.getAllCardsInPacks = async () =>
    cards.map((card): CardInPack => ({ card_id: card.id, pack_id: 'core', rotated: false }))
  formatStore.getAllFormats = async () =>
    formats.map((format) => ({ ...format, legal_packs: ['core'] }))
  // The stubs replace the data, so the cached copy must go
  clearValidationData()
}
