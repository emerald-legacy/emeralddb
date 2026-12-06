import type { Card } from '@5rdb/api'
import { factions } from './enums'

type BinderCard = Pick<Card, 'id' | 'name' | 'faction' | 'side' | 'type' | 'cost'>

const CATEGORIES = [
  'stronghold',
  'warlord',
  'province',
  'dynasty holding',
  'dynasty character',
  'dynasty event',
  'conflict attachment',
  'conflict character',
  'conflict event',
  'role',
  'treaty',
]

// Roles and treaties come after every faction, Shadowlands included
const LAST_TYPES = ['role', 'treaty']

function category(card: BinderCard): string {
  if (['character', 'event', 'holding', 'attachment'].includes(card.type)) {
    return `${card.side} ${card.type}`
  }
  return card.type
}

// Unknown values sort after the known ones
function rank(list: string[], value: string): number {
  const index = list.indexOf(value)
  return index === -1 ? list.length : index
}

// Numeric costs first, then other values like X, then no cost
function costRank(cost: string | null): number {
  if (cost === null || cost === '') {
    return Infinity
  }
  const value = Number(cost)
  return Number.isNaN(value) ? Number.MAX_SAFE_INTEGER : value
}

export function compareBinderOrder(a: BinderCard, b: BinderCard): number {
  const factionIds = factions.map((faction) => faction.id)
  return (
    Number(LAST_TYPES.includes(a.type)) - Number(LAST_TYPES.includes(b.type)) ||
    rank(factionIds, a.faction) - rank(factionIds, b.faction) ||
    rank(CATEGORIES, category(a)) - rank(CATEGORIES, category(b)) ||
    costRank(a.cost) - costRank(b.cost) ||
    a.name.localeCompare(b.name) ||
    a.id.localeCompare(b.id)
  )
}
