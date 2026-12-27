import { deepStrictEqual } from 'node:assert';
import { describe, expect, it } from 'vitest';
import { createStandardDeck, parseCard, shuffleDeck } from '../../src/core/cards.js';
import { evaluateBest } from '../../src/core/hand-evaluator.js';
import { createSeededRandom } from '../../src/core/random.js';
import type { Card } from '../../src/core/types.js';
import { sampleRank } from '../../src/night/sample-rank.js';

const cases: [string, number[]][] = [
  ['As Kd Qh Js 9c 5d 3s', [0, 14, 13, 12, 11, 9]],
  ['As Ad Ks Qd 9h 5c 2d', [1, 14, 13, 12, 9]],
  ['As Ad Ks Kd 9h 9c 2d', [2, 14, 13, 9]], // Third pair supplies the kicker.
  ['2s 2c 4s 4c 5d 5h As', [2, 5, 4, 14]],
  ['Ac Ad As Ks Qd 9h 8s', [3, 14, 13, 12]],
  ['Ad Ac As 2d 3h 4s 5c', [4, 5]], // Wheel outranks trips.
  ['Ad 2d 3c 4s 5s 6s 7c', [4, 7]],
  ['Qc Kd As 2c 3d 6h 7c', [0, 14, 13, 12, 7, 6]], // No wraparound.
  ['As 2s 3s 4s 6s 5d 5h', [5, 14, 6, 4, 3, 2]], // Off-suit five.
  ['2h 4h 7h 9h Jh Qh Ah', [5, 14, 12, 11, 9, 7]],
  ['Js Jd Jh 9s 9c 9h As', [6, 11, 9]],
  ['Ts Tc Th Qh Qd Ad As', [6, 10, 14]],
  ['7s 7d 7c 7h As Ah Ad', [7, 7, 14]],
  ['As 2s 3s 4s 5s 6c 7d', [8, 5]],
  ['Ts 9s 8s 7s 6s 5s 4s', [8, 10]],
  ['Ac Kc Qc Jc Tc 9c 8c', [8, 14]],
];

function check(cards: readonly Card[]) {
  deepStrictEqual(sampleRank(cards).vector, evaluateBest(cards).vector, cards.map(c => c.code).join(' '));
}

describe('白衬衫 · 仅供胜率模拟的七张牌比较', () => {
  it.each(cases)('完整比较向量与发牌顺序无关 %s', (codes, vector) => {
    const cards = Object.freeze(codes.split(' ').map(code => Object.freeze(parseCard(code))));
    expect(sampleRank(cards)).toEqual({ vector });
    expect(sampleRank([...cards].reverse())).toEqual({ vector });
    check(cards);
  });

  it('拒绝不完整、多余和重复的样本', () => {
    const deck = createStandardDeck();
    for (const size of [0, 5, 6, 8]) expect(() => sampleRank(deck.slice(0, size))).toThrow();
    expect(() => sampleRank([...deck.slice(0, 6), parseCard('2c')])).toThrow();
  });

  it('对照规则引擎，穷举五、六、七张同花的点数组合', () => {
    const suited = createStandardDeck().filter(card => card.suit === 'd');
    const others = [parseCard('As'), parseCard('5c')];
    let seen = 0;
    for (let mask = 0; mask < (1 << suited.length); mask++) {
      const cards = suited.filter((_, index) => mask & (1 << index));
      if (cards.length < 5 || cards.length > 7) continue;
      check([...cards, ...others.slice(0, 7 - cards.length)]);
      seen++;
    }
    expect(seen).toBe(4719);
  });

  it('固定种子，同一公共牌下两名玩家都与逐组枚举一致', () => {
    const random = createSeededRandom('night-sample-rank-v1');
    const deck = createStandardDeck();
    for (let i = 0; i < 1024; i++) {
      const deal = shuffleDeck(deck, random);
      const board = deal.slice(4, 9);
      check([...deal.slice(0, 2), ...board]);
      check([...deal.slice(2, 4), ...board]);
    }
  });
});
