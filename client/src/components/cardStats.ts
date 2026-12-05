import type { Card } from '@5rdb/api'

export type StatId = 'cost' | 'military' | 'political' | 'glory' | 'strength' | 'influence'
export type StatRange = [number, number]
export type StatRanges = Partial<Record<StatId, StatRange>>

export interface Stat {
  id: StatId
  name: string
  words: string[]
  min: number
  max: number
  icon?: string
}

// A value above max counts as max, so the last step of a slider means "max or more"
export const stats: Stat[] = [
  { id: 'cost', name: 'Cost', words: ['cost'], min: 0, max: 6 },
  {
    id: 'military',
    name: 'Military',
    words: ['mil', 'military'],
    min: 0,
    max: 7,
    icon: 'conflict-military',
  },
  {
    id: 'political',
    name: 'Political',
    words: ['pol', 'political'],
    min: 0,
    max: 7,
    icon: 'conflict-political',
  },
  { id: 'glory', name: 'Glory', words: ['glory'], min: 0, max: 4 },
  { id: 'strength', name: 'Strength', words: ['str', 'strength'], min: 0, max: 6 },
  { id: 'influence', name: 'Influence', words: ['inf', 'influence'], min: 0, max: 4 },
]

function cardValues(card: Card, id: StatId): (string | number | null)[] {
  switch (id) {
    case 'cost':
      return [card.cost]
    case 'military':
      return [card.military, card.military_bonus]
    case 'political':
      return [card.political, card.political_bonus]
    case 'glory':
      return [card.glory]
    case 'strength':
      return [card.strength, card.strength_bonus]
    case 'influence':
      return [card.influence_cost]
  }
}

function toNumber(value: string | number | null): number | null {
  if (value === null) {
    return null
  }
  const number = Number.parseInt(String(value).replace('+', ''), 10)
  return Number.isNaN(number) ? null : number
}

export function matchesStatRanges(card: Card, ranges: StatRanges): boolean {
  return stats.every((stat) => {
    const range = ranges[stat.id]
    if (!range) {
      return true
    }
    return cardValues(card, stat.id).some((value) => {
      const number = toNumber(value)
      if (number === null) {
        return false
      }
      const clamped = Math.min(stat.max, Math.max(stat.min, number))
      return clamped >= range[0] && clamped <= range[1]
    })
  })
}

export function isFullRange(stat: Stat, [low, high]: StatRange): boolean {
  return low <= stat.min && high >= stat.max
}

export function statRangeText(stat: Stat, [low, high]: StatRange): string {
  if (low === high) {
    return high === stat.max ? `${low} or more` : `${low}`
  }
  if (low === stat.min) {
    return `≤ ${high}`
  }
  if (high === stat.max) {
    return `≥ ${low}`
  }
  return `${low}–${high}`
}

export function parseStatQuery(text: string): { stat: Stat; range: StatRange } | undefined {
  const match = text
    .trim()
    .toLowerCase()
    .match(/^([a-z]+)\s*(<=|>=|<|>|=|:)?\s*(\d+)$/)
  if (!match) {
    return undefined
  }
  const stat = stats.find((candidate) => candidate.words.includes(match[1]))
  if (!stat) {
    return undefined
  }
  const number = Math.min(stat.max, Number.parseInt(match[3], 10))
  switch (match[2]) {
    case '<':
      return number > stat.min ? { stat, range: [stat.min, number - 1] } : undefined
    case '<=':
      return { stat, range: [stat.min, number] }
    case '>':
      return number < stat.max ? { stat, range: [number + 1, stat.max] } : undefined
    case '>=':
      return { stat, range: [number, stat.max] }
    default:
      return { stat, range: [number, number] }
  }
}
