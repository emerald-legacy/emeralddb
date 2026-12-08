import test from 'ava'
import {
  EMERALD_RULES,
  makeCard,
  makeFormat,
  OBSIDIAN_RULES,
  SKIRMISH_RULES,
} from '../../testUtils'
import { CardWithQuantity, classifyDeck, ClassifiedDeck } from './classifyDeck'
import { DeckStatistics } from './deckStatistics'
import {
  allowedClans,
  allowedInFormat,
  bannedCards,
  conflictDeckSize,
  DeckRule,
  dynastyDeckSize,
  influence,
  keyCards,
  provinceElements,
  rallyCards,
  restrictedCards,
  roleRestrictions,
  rotatedCards,
  splashClans,
  tooManyCopies,
} from './deckRules'

function card(id: string, overrides: Partial<CardWithQuantity> = {}): CardWithQuantity {
  return {
    ...makeCard({ id, name: id, faction: 'crab', allowed_clans: ['crab'] }),
    versions: [],
    quantity: 1,
    ...overrides,
  }
}

function deckOf(...cards: CardWithQuantity[]): ClassifiedDeck {
  return classifyDeck(Object.fromEntries(cards.map((c) => [c.id, c.quantity])), cards)
}

const emerald = makeFormat({ id: 'emerald', name: 'Emerald Legacy', ...EMERALD_RULES })
const obsidian = makeFormat({ id: 'obsidian', name: 'Obsidian', ...OBSIDIAN_RULES })
const skirmish = makeFormat({ id: 'skirmish', name: 'Skirmish', ...SKIRMISH_RULES })

// A crab deck in Emerald Legacy that keeps every rule
function stats(overrides: Partial<DeckStatistics> = {}): DeckStatistics {
  return {
    format: emerald,
    primaryClan: 'crab',
    secondaryClan: '',
    roleElements: [],
    isSeeker: false,
    influence: { used: 0, maximum: 10 },
    dynastyDeck: { size: 40, minimum: 40, maximum: 45 },
    conflictDeck: { size: 40, minimum: 40, maximum: 45 },
    rallyCards: 0,
    bannedCards: [],
    restrictedCards: [],
    rotatedCards: [],
    ...overrides,
  }
}

function errors(rule: DeckRule, deck: ClassifiedDeck, overrides: Partial<DeckStatistics> = {}) {
  return rule(deck, stats(overrides))
}

test('tooManyCopies: at most the deck limit, and two in Skirmish and Obsidian', (t) => {
  t.deepEqual(errors(tooManyCopies, deckOf(card('a', { quantity: 3 }))), [])
  t.deepEqual(errors(tooManyCopies, deckOf(card('a', { quantity: 4 }))), [
    'The deck contains more copies than allowed of: a (at most 3)',
  ])
  t.deepEqual(errors(tooManyCopies, deckOf(card('a', { quantity: 2, deck_limit: 1 }))), [
    'The deck contains more copies than allowed of: a (at most 1)',
  ])
  t.deepEqual(errors(tooManyCopies, deckOf(card('a', { quantity: 3 })), { format: obsidian }), [
    'The deck contains more copies than allowed of: a (at most 2)',
  ])
})

test('allowedInFormat: no Shadowlands; Skirmish reports its own card types elsewhere', (t) => {
  const shadowlands = card('s', { faction: 'shadowlands' })
  t.deepEqual(errors(allowedInFormat, deckOf(shadowlands, card('a'))), [
    "The deck contains cards that aren't allowed in the format: s",
  ])
  const province = card('p', { type: 'province', side: 'province' })
  const treaty = card('t', { type: 'treaty', side: 'treaty' })
  t.deepEqual(errors(allowedInFormat, deckOf(province, treaty), { format: skirmish }), [
    "The deck contains cards that aren't allowed in the format: t",
  ])
})

test('roleRestrictions: a restricted card needs one of its roles', (t) => {
  const keeperCard = card('k', { role_restrictions: ['keeper'] })
  t.deepEqual(errors(roleRestrictions, deckOf(keeperCard), { roleElements: ['keeper'] }), [])
  t.deepEqual(errors(roleRestrictions, deckOf(keeperCard), { roleElements: ['seeker'] }), [
    "'k' requires a different role.",
  ])
})

test('splashClans: only the primary and the secondary clan, and neutral cards', (t) => {
  const deck = deckOf(card('a'), card('b', { faction: 'lion' }), card('n', { faction: 'neutral' }))
  t.deepEqual(errors(splashClans, deck, { secondaryClan: 'lion' }), [])
  t.deepEqual(errors(splashClans, deck, { secondaryClan: 'crane' }), ['Too many splash clans.'])
})

test('bannedCards: none', (t) => {
  t.deepEqual(errors(bannedCards, deckOf()), [])
  t.deepEqual(errors(bannedCards, deckOf(), { bannedCards: [card('a')] }), [
    'The deck contains banned cards: a',
  ])
})

test('restrictedCards: at most one', (t) => {
  t.deepEqual(errors(restrictedCards, deckOf(), { restrictedCards: [card('a')] }), [])
  t.deepEqual(errors(restrictedCards, deckOf(), { restrictedCards: [card('a'), card('b')] }), [
    'The deck contains more than one restricted card: a, b',
  ])
})

test('rotatedCards: none', (t) => {
  t.deepEqual(errors(rotatedCards, deckOf()), [])
  t.deepEqual(errors(rotatedCards, deckOf(), { rotatedCards: [card('a')] }), [
    "The deck contains cards from packs that aren't legal in the format: a",
  ])
})

test("allowedClans: every card allows the deck's clan", (t) => {
  t.deepEqual(errors(allowedClans, deckOf(card('a'))), [])
  t.deepEqual(errors(allowedClans, deckOf(card('a', { allowed_clans: ['lion'] }))), [
    'The deck contains cards that are not allowed in that clan: a',
  ])
})

test('dynastyDeckSize and conflictDeckSize: between the minimum and the maximum', (t) => {
  for (const size of [40, 45]) {
    t.deepEqual(
      errors(dynastyDeckSize, deckOf(), { dynastyDeck: { size, minimum: 40, maximum: 45 } }),
      []
    )
    t.deepEqual(
      errors(conflictDeckSize, deckOf(), { conflictDeck: { size, minimum: 40, maximum: 45 } }),
      []
    )
  }
  for (const size of [39, 46]) {
    t.deepEqual(
      errors(dynastyDeckSize, deckOf(), { dynastyDeck: { size, minimum: 40, maximum: 45 } }),
      ['The dynasty deck must contain between 40 and 45 cards.']
    )
    t.deepEqual(
      errors(conflictDeckSize, deckOf(), { conflictDeck: { size, minimum: 40, maximum: 45 } }),
      ['The conflict deck must contain between 40 and 45 cards.']
    )
  }
})

test('influence: at most the maximum', (t) => {
  t.deepEqual(errors(influence, deckOf(), { influence: { used: 10, maximum: 10 } }), [])
  t.deepEqual(errors(influence, deckOf(), { influence: { used: 11, maximum: 10 } }), [
    'The conflict deck uses too much influence.',
  ])
})

test('rallyCards: at most maximum minus minimum, unless Rally raises the maximum', (t) => {
  t.deepEqual(errors(rallyCards, deckOf(), { rallyCards: 5 }), [])
  t.deepEqual(errors(rallyCards, deckOf(), { rallyCards: 6 }), [
    'The deck contains more than 5 Rally cards.',
  ])
  t.deepEqual(errors(rallyCards, deckOf(), { rallyCards: 6, format: obsidian }), [])
  const twoRally = makeFormat({ id: 'two', ...EMERALD_RULES, deck_minimum: 40, deck_maximum: 42 })
  t.deepEqual(errors(rallyCards, deckOf(), { rallyCards: 3, format: twoRally }), [
    'The deck contains more than 2 Rally cards.',
  ])
})

function province(id: string, elements: string[], quantity = 1): CardWithQuantity {
  return card(id, { type: 'province', side: 'province', elements, quantity })
}
const fiveProvinces = ['air', 'earth', 'fire', 'water', 'void'].map((element) =>
  province(element, [element])
)
const stronghold = card('stronghold', { type: 'stronghold', side: 'province' })
const role = card('role', { type: 'role', side: 'role' })

test('keyCards: 5 provinces, 1 stronghold and at most 1 role', (t) => {
  t.deepEqual(errors(keyCards, deckOf(...fiveProvinces, stronghold, role)), [])
  t.deepEqual(errors(keyCards, deckOf(...fiveProvinces, stronghold)), [])
  t.deepEqual(errors(keyCards, deckOf(province('air', ['air'], 4), { ...role, quantity: 2 })), [
    'A deck must contain exactly 5 provinces.',
    'A deck must contain exactly 1 stronghold.',
    'A deck may contain only 1 role.',
  ])
})

test('keyCards: none of them in Skirmish', (t) => {
  t.deepEqual(errors(keyCards, deckOf(card('a')), { format: skirmish }), [])
  t.deepEqual(errors(keyCards, deckOf(...fiveProvinces, stronghold, role), { format: skirmish }), [
    'Provinces are not allowed in Skirmish.',
    'Strongholds are not allowed in Skirmish.',
    'Roles are not allowed in Skirmish.',
  ])
})

test('keyCards: only the types the format leaves out are not allowed', (t) => {
  const noRole = makeFormat({
    id: 'no-role',
    name: 'No Role',
    card_types: ['province', 'stronghold', 'character'],
  })
  t.deepEqual(errors(keyCards, deckOf(...fiveProvinces, stronghold, role), { format: noRole }), [
    'Roles are not allowed in No Role.',
  ])
  t.deepEqual(errors(keyCards, deckOf(stronghold), { format: noRole }), [
    'A deck must contain exactly 5 provinces.',
  ])
})

const NOT_COVERED = ['The chosen provinces do not cover the needed elements.']

test('provinceElements: five different elements', (t) => {
  t.deepEqual(errors(provinceElements, deckOf(...fiveProvinces)), [])
  const twoFire = [...fiveProvinces.slice(0, 4), province('fire-2', ['fire'])]
  t.deepEqual(errors(provinceElements, deckOf(...twoFire)), NOT_COVERED)
})

test('provinceElements: a province with two elements counts as either', (t) => {
  const airOrVoid = province('air-or-void', ['air', 'void'])
  t.deepEqual(errors(provinceElements, deckOf(...fiveProvinces.slice(0, 4), airOrVoid)), [])
  const airOrEarth = province('air-or-earth', ['air', 'earth'])
  t.deepEqual(
    errors(provinceElements, deckOf(...fiveProvinces.slice(0, 4), airOrEarth)),
    NOT_COVERED
  )
})

test("provinceElements: a seeker may have its role's element twice", (t) => {
  const twoFire = [...fiveProvinces.slice(0, 4), province('fire-2', ['fire'])]
  const seekerOfFire = { isSeeker: true, roleElements: ['seeker', 'fire'] }
  t.deepEqual(errors(provinceElements, deckOf(...twoFire), seekerOfFire), [])
  const seekerOfAir = { isSeeker: true, roleElements: ['seeker', 'air'] }
  t.deepEqual(errors(provinceElements, deckOf(...twoFire), seekerOfAir), NOT_COVERED)
})

test('provinceElements: only checked with 5 provinces, and not in Skirmish', (t) => {
  const twoFire = [fiveProvinces[2], province('fire-2', ['fire'])]
  t.deepEqual(errors(provinceElements, deckOf(...twoFire)), [])
  const fireAgain = [...fiveProvinces.slice(0, 4), province('fire-2', ['fire'])]
  t.deepEqual(errors(provinceElements, deckOf(...fireAgain), { format: skirmish }), [])
})
