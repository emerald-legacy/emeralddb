import test from 'ava'
import { makeCard } from '../../../src/testUtils'
import { matchesStatRanges, parseStatQuery, stats, statRangeText } from './cardStats'

const cost = stats[0]
const military = stats[1]

test('parseStatQuery turns comparisons into ranges', (t) => {
  t.deepEqual(parseStatQuery('cost<3')?.range, [0, 2])
  t.deepEqual(parseStatQuery('cost <= 3')?.range, [0, 3])
  t.deepEqual(parseStatQuery('mil>=4')?.range, [4, 7])
  t.deepEqual(parseStatQuery('Military > 2')?.range, [3, 7])
  t.deepEqual(parseStatQuery('glory 2')?.range, [2, 2])
  t.deepEqual(parseStatQuery('inf:1')?.range, [1, 1])
  t.is(parseStatQuery('str=4')?.stat.id, 'strength')
})

test('parseStatQuery caps at the last step and ignores other text', (t) => {
  t.deepEqual(parseStatQuery('cost=9')?.range, [6, 6])
  t.is(parseStatQuery('cost<0'), undefined)
  t.is(parseStatQuery('mil>7'), undefined)
  t.is(parseStatQuery('crab'), undefined)
  t.is(parseStatQuery('honor>3'), undefined)
  t.is(parseStatQuery('cost<'), undefined)
})

test('matchesStatRanges compares numbers and treats the last step as "or more"', (t) => {
  t.true(matchesStatRanges(makeCard({ cost: '2' }), { cost: [1, 3] }))
  t.false(matchesStatRanges(makeCard({ cost: '4' }), { cost: [1, 3] }))
  t.true(matchesStatRanges(makeCard({ cost: '7' }), { cost: [6, 6] }))
  t.false(matchesStatRanges(makeCard({ cost: 'X' }), { cost: [0, 6] }))
  t.false(matchesStatRanges(makeCard({ cost: null }), { cost: [0, 6] }))
  t.true(matchesStatRanges(makeCard({ cost: '1' }), {}))
})

test('matchesStatRanges uses a skill bonus when there is no skill', (t) => {
  t.true(matchesStatRanges(makeCard({ military_bonus: '+2' }), { military: [2, 3] }))
  t.true(matchesStatRanges(makeCard({ military: '1', military_bonus: null }), { military: [0, 1] }))
  t.false(matchesStatRanges(makeCard({ military: '-' }), { military: [0, 7] }))
})

test('matchesStatRanges needs every range to match', (t) => {
  const card = makeCard({ cost: '2', glory: 1 })
  t.true(matchesStatRanges(card, { cost: [2, 2], glory: [0, 1] }))
  t.false(matchesStatRanges(card, { cost: [2, 2], glory: [2, 4] }))
})

test('statRangeText', (t) => {
  t.is(statRangeText(cost, [2, 2]), '2')
  t.is(statRangeText(cost, [0, 3]), '≤ 3')
  t.is(statRangeText(cost, [3, 6]), '≥ 3')
  t.is(statRangeText(cost, [6, 6]), '6 or more')
  t.is(statRangeText(military, [2, 4]), '2–4')
})
