import React from 'react'
import styles from './StartPage.module.css'
import { Link } from 'react-router'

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
      </main>
    </div>
  )
}

export default StartPage
