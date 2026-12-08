import test from 'ava'
import { makeFormat } from '../../../src/testUtils'
import { decksPerFormat, OTHER_COLOUR } from './decksPerFormat'

const formats = [
  makeFormat({ id: 'emerald', name: 'Emerald Legacy' }),
  makeFormat({ id: 'sanctuary', name: 'Sanctuary' }),
  makeFormat({ id: 'new', name: 'New' }),
]

test('the formats by their names and colours, in the order of the counts', (t) => {
  t.deepEqual(
    decksPerFormat(
      [
        { format: 'sanctuary', decks: 7 },
        { format: 'emerald', decks: 3 },
      ],
      formats,
      5
    ),
    [
      { name: 'Sanctuary', decks: 7, colour: '#c69612' },
      { name: 'Emerald Legacy', decks: 3, colour: '#1e6b35' },
    ]
  )
})

test('a format without a colour of its own gets one the others do not use', (t) => {
  t.deepEqual(
    decksPerFormat(
      [
        { format: 'new', decks: 5 },
        { format: 'emerald', decks: 3 },
      ],
      formats,
      5
    ).map((format) => format.colour),
    ['#b83a5a', '#1e6b35']
  )
})

test('past the limit and unknown formats are added up as Other, last', (t) => {
  t.deepEqual(
    decksPerFormat(
      [
        { format: 'retired', decks: 9 },
        { format: 'sanctuary', decks: 5 },
        { format: 'emerald', decks: 3 },
        { format: 'new', decks: 1 },
        { format: '', decks: 2 },
      ],
      formats,
      2
    ),
    [
      { name: 'Sanctuary', decks: 5, colour: '#c69612' },
      { name: 'Emerald Legacy', decks: 3, colour: '#1e6b35' },
      { name: 'Other', decks: 12, colour: OTHER_COLOUR },
    ]
  )
})

test('no decks, no formats', (t) => {
  t.deepEqual(decksPerFormat([], formats, 5), [])
})
