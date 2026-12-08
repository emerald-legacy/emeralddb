import test from 'ava'
import type { Card, CardInput } from '@5rdb/api'
import { changedFields } from './cardChanges'

const original: Card = {
  id: 'some-card',
  name: 'Some Card',
  faction: 'crab',
  side: 'conflict',
  type: 'event',
  is_unique: false,
  role_restrictions: [],
  deck_limit: 3,
  name_extra: null,
  text: null,
  restricted_in: null,
  banned_in: null,
  allowed_clans: null,
  traits: ['tactic'],
  cost: '1',
  influence_cost: null,
  role_influence: null,
  influence_modifier: null,
  elements: null,
  strength: null,
  glory: null,
  fate: null,
  honor: null,
  influence_pool: null,
  strength_bonus: null,
  military: null,
  political: null,
  military_bonus: null,
  political_bonus: null,
}

const unchanged: CardInput = original

test('an unchanged card has no changes', (t) => {
  t.deepEqual(changedFields(original, unchanged), [])
})

test('a changed cost is listed (regression)', (t) => {
  t.deepEqual(changedFields(original, { ...unchanged, cost: '2' }), [
    { fieldId: 'cost', old: '1', new: '2' },
  ])
})

test('every field that is sent is compared, also clearing one', (t) => {
  t.deepEqual(changedFields(original, { ...unchanged, cost: null, deck_limit: 1 }), [
    { fieldId: 'deck_limit', old: '3', new: '1' },
    { fieldId: 'cost', old: '1', new: '{null}' },
  ])
})

test('arrays are compared by their contents', (t) => {
  t.deepEqual(changedFields(original, { ...unchanged, traits: ['tactic'] }), [])
  t.deepEqual(changedFields(original, { ...unchanged, traits: ['tactic', 'kiho'] }), [
    { fieldId: 'traits', old: 'tactic', new: 'tactic,kiho' },
  ])
})
