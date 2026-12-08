import test from 'ava'
import { makeFormat } from '../../../src/testUtils'
import { decksPerFormat } from './decksPerFormat'

const formats = [
  makeFormat({ id: 'emerald', name: 'Emerald Legacy' }),
  makeFormat({ id: 'obsidian', name: 'Obsidian' }),
]

test('the formats by their names, in the order of the counts', (t) => {
  t.deepEqual(
    decksPerFormat(
      [
        { format: 'obsidian', decks: 7 },
        { format: 'emerald', decks: 3 },
      ],
      formats
    ),
    [
      { name: 'Obsidian', decks: 7 },
      { name: 'Emerald Legacy', decks: 3 },
    ]
  )
})

test('unknown formats are added up as Other, last', (t) => {
  t.deepEqual(
    decksPerFormat(
      [
        { format: 'retired', decks: 9 },
        { format: 'emerald', decks: 3 },
        { format: '', decks: 2 },
      ],
      formats
    ),
    [
      { name: 'Emerald Legacy', decks: 3 },
      { name: 'Other', decks: 11 },
    ]
  )
})

test('no decks, no formats', (t) => {
  t.deepEqual(decksPerFormat([], formats), [])
})
