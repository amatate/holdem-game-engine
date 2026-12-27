import type { HandRank } from '../core/hand-evaluator.js';
import type { Card, Suit } from '../core/types.js';

// Bit r represents rank r. These helpers only extract ranks known to exist.
function highest(mask: number): number {
  return 31 - Math.clz32(mask);
}

function top(mask: number, count: number): number[] {
  const ranks: number[] = [];
  for (let i = 0; i < count; i++) {
    const rank = highest(mask);
    ranks.push(rank);
    mask ^= 1 << rank;
  }
  return ranks;
}

function straightHigh(mask: number): number {
  if (mask & (1 << 14)) mask |= 1 << 1; // Ace also plays below two.
  const ends = mask & (mask << 1) & (mask << 2) & (mask << 3) & (mask << 4);
  return ends ? highest(ends) : 0;
}

// Only for the night Worker's completed, canonical equity samples. Keep
// evaluateBest for actual showdowns, where the exact best five are visible.
export function sampleRank(cards: readonly Card[]): Pick<HandRank, 'vector'> {
  if (cards.length !== 7) throw new Error('sampleRank requires exactly seven cards');
  const suits: Record<Suit, number> = { c: 0, d: 0, h: 0, s: 0 };
  const counts: Record<Suit, number> = { c: 0, d: 0, h: 0, s: 0 };
  let flush: Suit | undefined;
  let all = 0, pairs = 0, trips = 0, quads = 0;
  for (const { rank, suit } of cards) {
    const bit = 1 << rank;
    if (suits[suit] & bit) throw new Error('Hand requires distinct cards');
    suits[suit] |= bit;
    if (++counts[suit] === 5) flush = suit;

    // Each mask includes all ranks with *at least* that many copies.
    quads |= trips & bit;
    trips |= pairs & bit;
    pairs |= all & bit;
    all |= bit;
  }

  // Five suited cards leave only two other cards, so neither a full house
  // nor quads can coexist with a flush in a seven-card hand.
  if (flush) {
    const high = straightHigh(suits[flush]);
    return { vector: high ? [8, high] : [5, ...top(suits[flush], 5)] };
  }
  if (quads) return { vector: [7, highest(quads), highest(all ^ quads)] };
  if (trips) {
    const three = highest(trips);
    const pair = pairs ^ (1 << three); // Includes a possible second triple.
    if (pair) return { vector: [6, three, highest(pair)] };
  }
  const high = straightHigh(all);
  if (high) return { vector: [4, high] };
  if (trips) return { vector: [3, highest(trips), ...top(all ^ trips, 2)] };
  if (pairs) {
    const first = highest(pairs);
    const rest = pairs ^ (1 << first);
    if (rest) {
      const second = highest(rest);
      const kicker = highest(all ^ (1 << first) ^ (1 << second));
      return { vector: [2, first, second, kicker] };
    }
    return { vector: [1, first, ...top(all ^ pairs, 3)] };
  }
  return { vector: [0, ...top(all, 5)] };
}
