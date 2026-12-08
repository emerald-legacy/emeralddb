import type { CardSide, CardType, Clan, Faction } from '@5rdb/api'

// A compile error when the list misses a value of T, so a new value can't be forgotten here
function allValues<T extends string>() {
  return <const List extends readonly T[]>(
    list: List & ([Exclude<T, List[number]>] extends [never] ? unknown : never)
  ): List => list
}

export const CLANS = allValues<Clan>()([
  'crab',
  'crane',
  'dragon',
  'lion',
  'mantis',
  'phoenix',
  'scorpion',
  'unicorn',
])

export const FACTIONS = allValues<Faction>()([...CLANS, 'neutral', 'shadowlands'])

export const CARD_SIDES = allValues<CardSide>()([
  'conflict',
  'dynasty',
  'province',
  'role',
  'treaty',
])

export const CARD_TYPES = allValues<CardType>()([
  'attachment',
  'character',
  'event',
  'holding',
  'province',
  'role',
  'stronghold',
  'treaty',
  'warlord',
])

export const ELEMENTS = ['air', 'earth', 'fire', 'void', 'water']

export const FORMATS = [
  'standard',
  'single-core',
  'skirmish',
  'jade-edict',
  'emerald',
  'enlightenment',
  'obsidian',
]
