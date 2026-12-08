import '../testEnv'
import test from 'ava'
import { makeCard, makePrinting } from '../testUtils'
import { handler } from './getAllCards'
import cardStore = require('../gateways/storage/private/card')
import cardInPackStore = require('../gateways/storage/private/card_in_pack')

test.serial('cards are sorted by name, with their printings in order', async (t) => {
  cardStore.getAllCards = async () => [
    makeCard({ id: 'b', name: 'Bayushi Kachiko' }),
    makeCard({ id: 'a', name: 'Akodo Toturi' }),
    makeCard({ id: 'c', name: 'Cautious Scout' }),
  ]
  cardInPackStore.getAllCardsInPacks = async () => [
    makePrinting({ card_id: 'b', pack_id: 'core' }),
    makePrinting({ card_id: 'a', pack_id: 'core' }),
    makePrinting({ card_id: 'b', pack_id: 'reprint' }),
  ]

  const cards = await handler()

  t.deepEqual(
    cards.map((card) => [card.id, card.versions.map((version) => version.pack_id)]),
    [
      ['a', ['core']],
      ['b', ['core', 'reprint']],
      ['c', []],
    ]
  )
})

test.serial('line breaks in the text are newlines', async (t) => {
  cardStore.getAllCards = async () => [
    makeCard({ id: 'a', text: 'First line<br/>Second line' }),
    makeCard({ id: 'b', text: null }),
  ]
  cardInPackStore.getAllCardsInPacks = async () => []

  const cards = await handler()

  t.deepEqual(
    cards.map((card) => card.text),
    ['First line\nSecond line', null]
  )
})
