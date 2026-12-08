import { Statistics } from '@5rdb/api'
import { db } from './transaction'

// pg returns counts as strings (bigint)
async function count(query: Promise<{ count?: string | number }[]>): Promise<number> {
  const [row] = await query
  return Number(row?.count ?? 0)
}

// A deck has the format of its newest version
async function getDecksPerFormat(): Promise<Statistics['decks_per_format']> {
  const newestVersions = db()('decklists')
    .distinctOn('deck_id')
    .select('deck_id', 'format')
    .orderBy([{ column: 'deck_id' }, { column: 'created_at', order: 'desc' }])
  const rows = await db()
    .from(newestVersions.as('newest'))
    .select('format')
    .count<{ format: string; decks: string }[]>({ decks: '*' })
    .groupBy('format')
    .orderBy([{ column: 'decks', order: 'desc' }, { column: 'format' }])
  return rows.map((row) => ({ format: row.format, decks: Number(row.decks) }))
}

export async function getStatistics(): Promise<Statistics> {
  const [decks, deckOwners, accounts, publishedDecks, decksPerFormat] = await Promise.all([
    count(db()('decks').count({ count: '*' })),
    count(db()('decks').countDistinct({ count: 'owner_id' })),
    count(db()('users').count({ count: '*' })),
    count(db()('decklists').whereNotNull('published_date').countDistinct({ count: 'deck_id' })),
    getDecksPerFormat(),
  ])
  return {
    decks,
    deck_owners: deckOwners,
    accounts,
    published_decks: publishedDecks,
    decks_per_format: decksPerFormat,
  }
}
