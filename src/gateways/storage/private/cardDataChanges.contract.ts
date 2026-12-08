import '../../../contractEnv'
import path from 'path'
import test from 'ava'
import { makeCard, makeFormat, makePrinting } from '../../../testUtils'
import { deleteCard, insertOrUpdateCard, updateCard } from './card'
import { deleteCardInPack, insertOrUpdateCardInPack } from './card_in_pack'
import { cardDataChanges } from './cardDataChanges'
import { insertOrUpdateCycle } from './cycle'
import { insertOrUpdateFormat } from './formats'
import { insertOrUpdatePack } from './pack'
import { db, inTransaction } from './transaction'

test.before(async () => {
  await db().migrate.latest({
    directory: path.resolve(__dirname, '..', '..', '..', '..', '..', 'migrations'),
  })
  await db().raw('TRUNCATE cards, cycles, packs, formats CASCADE')
  await insertOrUpdateCycle({ id: 'core', name: 'Core', position: 1, size: 1, publisher: 'ffg' })
  await insertOrUpdatePack({ id: 'core', name: 'Core Set', position: 1, cycle_id: 'core' })
})

test.after.always(async () => {
  await db().destroy()
})

async function changesBy(write: () => Promise<unknown>): Promise<number> {
  const before = cardDataChanges()
  await write()
  return cardDataChanges() - before
}

const card = makeCard({ id: 'changed-card' })

const writes: [string, () => Promise<unknown>][] = [
  ['insertOrUpdateCard', () => insertOrUpdateCard(card)],
  ['updateCard', () => updateCard({ ...card, name: 'Renamed' })],
  [
    'insertOrUpdateCardInPack',
    () => insertOrUpdateCardInPack(makePrinting({ card_id: card.id, pack_id: 'core' })),
  ],
  ['deleteCardInPack', () => deleteCardInPack(card.id, 'core')],
  ['deleteCard', () => deleteCard(card.id)],
  [
    'insertOrUpdateFormat',
    () =>
      insertOrUpdateFormat(
        makeFormat({ id: 'changed', name: 'Changed', supported: true, position: 1 })
      ),
  ],
]

for (const [name, write] of writes) {
  test.serial(`${name} counts as a card data change`, async (t) => {
    t.is(await changesBy(write), 1)
  })
}

test.serial('in a transaction, the change counts with the commit', async (t) => {
  const before = cardDataChanges()
  await inTransaction(async () => {
    await insertOrUpdateCard(card)
    t.is(cardDataChanges(), before, 'not before the commit')
  })
  t.is(cardDataChanges(), before + 1)
})

test.serial('a rolled back change is not counted', async (t) => {
  const before = cardDataChanges()
  await t.throwsAsync(
    inTransaction(async () => {
      await insertOrUpdateCard({ ...card, name: 'Never stored' })
      throw new Error('failed')
    })
  )
  await new Promise((resolve) => setTimeout(resolve, 10))
  t.is(cardDataChanges(), before)
})
