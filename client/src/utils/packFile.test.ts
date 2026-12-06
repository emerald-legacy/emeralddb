import test from 'ava'
import { parsePackFile } from './packFile'

const pack = { id: 'core', name: 'Core Set', cycle_id: 'core', position: 1 }
const printing = { card_id: 'a-card', pack_id: 'core', rotated: false }

function file(content: unknown): string {
  return JSON.stringify(content)
}

test('reads a pack export', (t) => {
  const content = { pack, cards: [{ id: 'a-card' }], cardsInPack: [printing], traits: [] }
  t.deepEqual(parsePackFile(file(content)), content)
})

test('traits may be left out', (t) => {
  t.notThrows(() => parsePackFile(file({ pack, cards: [], cardsInPack: [] })))
})

test('rejects a file that is no JSON', (t) => {
  t.throws(() => parsePackFile('{ "pack": '), { message: "The file isn't valid JSON." })
})

test('rejects JSON that is no pack export', (t) => {
  const message = /isn't a pack export/
  t.throws(() => parsePackFile(file([])), { message })
  t.throws(() => parsePackFile(file({ cards: [], cardsInPack: [] })), { message })
  t.throws(() => parsePackFile(file({ pack: { id: 'core' }, cards: [], cardsInPack: [] })), {
    message,
  })
  t.throws(() => parsePackFile(file({ pack, cards: {}, cardsInPack: [] })), { message })
  t.throws(() => parsePackFile(file({ pack, cards: [], cardsInPack: ['a-card'] })), { message })
  t.throws(() => parsePackFile(file({ pack, cards: [], cardsInPack: [], traits: null })), {
    message,
  })
})

test('rejects printings of another pack', (t) => {
  const other = { ...printing, pack_id: 'other-pack' }
  t.throws(() => parsePackFile(file({ pack, cards: [], cardsInPack: [printing, other] })), {
    message: 'The printing of a-card belongs to pack other-pack, not to core.',
  })
})
