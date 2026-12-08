import { afterCommit } from './transaction'

let changes = 0

// The number of committed changes of the cards, their printings or the formats since the
// start, so caches of them know when they're old
export function cardDataChanges(): number {
  return changes
}

export function cardDataChanged(): void {
  afterCommit(() => {
    changes += 1
  })
}
