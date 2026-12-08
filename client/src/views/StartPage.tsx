import { useQuery } from '@tanstack/react-query'
import type { JSX } from 'react'
import { Link } from 'react-router'
import { publicApi } from '../api'
import { ResourceQueries } from '../hooks/resourceQueries'
import { useUiStore } from '../providers/UiStoreProvider'
import { decksPerFormat } from './decksPerFormat'
import styles from './StartPage.module.css'

const TILES = [
  {
    to: '/cards',
    title: 'Cards',
    text: 'Explore the full card database, including all cycles and packs.',
  },
  { to: '/decks', title: 'Decks', text: 'View and share public decklists.' },
  {
    to: '/builder',
    title: 'Builder',
    text: 'Build your own decks with our powerful deckbuilder tool.',
  },
  {
    to: '/rules',
    title: 'Rules',
    text: 'Access the complete rules reference and search for specific rulings.',
  },
]

const FORMATS_SHOWN = 5

function many(count: number, one: string, more: string): string {
  return count === 1 ? one : more
}

// Nothing while loading or on an error: the front page doesn't wait for it
function DeckBuilderStatistics(): JSX.Element | null {
  const { formats, isLoading } = useUiStore()
  const { data: statistics } = useQuery({
    queryKey: ResourceQueries.statistics,
    queryFn: () => publicApi.Statistics.find().then((response) => response.data()),
  })
  if (!statistics || isLoading) {
    return null
  }
  const formatDecks = decksPerFormat(statistics.decks_per_format, formats, FORMATS_SHOWN)
  return (
    <section className={styles.statistics} aria-labelledby="deck-statistics">
      <h2 id="deck-statistics">EmeraldDB in Numbers</h2>
      <dl className={styles.figures}>
        <div>
          <dt>{many(statistics.accounts, 'samurai has joined', 'samurai have joined')}</dt>
          <dd>{statistics.accounts.toLocaleString()}</dd>
        </div>
        <div>
          <dt>
            {many(statistics.decks, 'deck', 'decks')} built by{' '}
            {statistics.deck_owners.toLocaleString()} of them
          </dt>
          <dd>{statistics.decks.toLocaleString()}</dd>
        </div>
        <div>
          <dt>{many(statistics.published_decks, 'deck published', 'decks published')}</dt>
          <dd>{statistics.published_decks.toLocaleString()}</dd>
        </div>
      </dl>
      {formatDecks.length > 0 && (
        <>
          <div className={styles.formatBar} aria-hidden="true">
            {formatDecks.map((format) => (
              <span
                key={format.name}
                style={{ flexGrow: format.decks, backgroundColor: format.colour }}
                title={`${format.name}: ${format.decks.toLocaleString()}`}
              />
            ))}
          </div>
          <ul className={styles.formatKey} aria-label="Decks per format">
            {formatDecks.map((format) => (
              <li key={format.name}>
                <span style={{ backgroundColor: format.colour }} />
                {format.name} <strong>{format.decks.toLocaleString()}</strong>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

const StartPage = () => {
  return (
    <div className={styles.startPage}>
      <header className={styles.header}>
        <h1>Welcome to EmeraldDB</h1>
        <p>
          Your comprehensive resource for the Emerald Legacy LCG and the Legend of the Five Rings
          LCG
        </p>
      </header>
      <main className={styles.mainContent}>
        <section className={styles.features}>
          {TILES.map((tile) => (
            <Link key={tile.to} to={tile.to} className={styles.feature}>
              <h2>{tile.title}</h2>
              <p>{tile.text}</p>
            </Link>
          ))}
        </section>
        <div className={styles.releaseNotesContainer}>
          <section className={styles.releaseNotes}>
            <h2>What's new?</h2>
            <ul>
              <li>
                <b>My Collection</b>: tick the packs you own, and the deck builder shows only your
                cards, with only as many copies as you own
              </li>
              <li>
                Your decks in the builder: search, filter by format and clan, grouped by format,
                with illegal decks marked
              </li>
              <li>The published decks have the same search and filters</li>
              <li>
                The card list can be sorted in <b>binder order</b>: by clan, card type and cost
              </li>
              <li>You stay logged in, also in Safari, Firefox and Brave</li>
              <li>A documented public API for tools and bots</li>
            </ul>
            <p>
              If you want to know more or want to report a bug or an idea, visit{' '}
              <a href="https://github.com/emerald-legacy/emeralddb">
                https://github.com/emerald-legacy/emeralddb
              </a>
            </p>
          </section>
          <section className={styles.releaseNotes}>
            <a href="https://emeraldlegacy.org">
              <img src="/static/emerald-legacy-logo.webp" alt="Emerald Legacy Logo" width="300" />
            </a>
            <p>
              Visit <a href="https://emeraldlegacy.org">https://emeraldlegacy.org</a> for the latest
              news, stories, and cards.
            </p>
            <p>
              Emerald Legacy is a fan-driven project, which develops the Emerald Legacy LCG, a
              continuation of the Legend of the Five Rings LCG by FFG.
            </p>
          </section>
        </div>
        <DeckBuilderStatistics />
      </main>
    </div>
  )
}

export default StartPage
