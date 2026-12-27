import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Card } from '../../src/core/types.js';
import { accepts, type Shot } from '../../src/night/model.js';
import { open, valid, type Save } from '../../src/night/session.js';

// Captured by sending save, then {count,key} to the **published bundled Worker**.
// Keep the old inputs AND outputs. A round trip against today's engine alone can
// silently pass when both replay and fresh play have drifted in the same way.
interface Archive {
  scenario: string;
  save: Save;
  reload: Record<number, string>; // Key count and original slot label at that point.
  checks: Record<number, unknown>;
}
const file = new URL('../fixtures/white-shirt-v1.json', import.meta.url);
const release: { version: string; cases: Archive[] } = JSON.parse(readFileSync(file, 'utf8'));

const cards = (hand: readonly Card[] | null) => hand?.map(card => card.code).join('') ?? null;

// The save contract covers actual player decisions, money and private knowledge.
// Dialog, character poses, log wording, hand titles and animation are free to change.
function progress({ book: b, page: p }: Shot) {
  const common = {
    day: b.night, cash: b.cash, debt: b.debt, gifts: b.gifts,
    powers: b.powers, used: b.used, watched: b.watched,
  };
  if (p.kind === 'scene') {
    if (p.end) {
      return {
        ...common, end: true, place: b.place,
        games: b.games.map(game => [game.hands, game.net, game.cash]),
      };
    }
    return { ...common, choice: p.choices.map(([key]) => key).sort() };
  }
  const v = p.view;
  const table = {
    ...common, opponents: p.people, hand: v.handNumber, button: v.buttonPosition,
    hero: cards(v.holeCards), board: cards(v.board), stacks: v.seats.map(seat => seat.stack),
    pot: v.potTotal,
  };
  if (p.result) {
    const { seats, pots } = p.result;
    return {
      ...table, revealed: seats.map(seat => cards(seat.holeCards)),
      net: seats.map(seat => seat.net), refund: seats.map(seat => seat.returned),
      pots: pots.map(pot => [pot.amount, pot.eligibleSeatIndexes, pot.winnerSeatIndexes, pot.awards]),
    };
  }
  const a = p.abilities;
  const actions = p.choices.map(([key]) => key);
  const legal = p.legal!;
  return {
    ...table, chat: actions.filter(key => key.startsWith('talk:')).sort(),
    call: legal.call?.pay ?? null, raise: legal.raiseTo ? [legal.raiseTo.min, legal.raiseTo.max] : null,
    allIn: legal.allIn?.mode ?? null,
    abilities: a ? {
      charges: a.charges, used: a.usedThisDecision,
      can: actions.filter(key => /^(?:hide:)?(?:peek|read|swap):/.test(key)).sort(),
      knowledge: a.knowledge.map(k => {
        switch (k.type) {
          case 'read': return [k.type, k.targetSeatIndex, k.street, k.band];
          case 'swap': return [k.type, k.holeCardIndex, k.oldCard.code, k.newCard.code];
          case 'peek': return [k.type, k.targetSeatIndex, k.card.code];
        }
      }),
    } : null,
  };
}

describe('白衬衫 · 线上旧档 ' + release.version, () => {
  const load = async (slot: Save) => {
    const context = 'restoring ' + slot.keys.length + ' commands from ' + slot.label;
    expect(valid(slot), context).toBe(true);
    try {
      return await open(slot);
    } catch (cause) {
      throw new Error(context, { cause });
    }
  };
  it.each(release.cases)('$scenario', async ({ save, reload, checks }) => {
    const keys = [...save.keys];
    let session = await open({ ...save, keys: [] });
    for (const [index, key] of keys.entries()) {
      const context = 'after ' + index + ' commands, before ' + key;
      if (Object.hasOwn(checks, index)) {
        expect(progress(session.snapshot()), context).toEqual(checks[index]);
      }
      const label = reload[index];
      if (label !== undefined) {
        // Resume from a real old command prefix, then continue from that fresh
        // session. Restoring only the visible cards can miss future RNG drift.
        const slot = { ...save, label, keys: keys.slice(0, index) };
        session = await load(slot);
        expect(progress(session.snapshot()), context + ' on reload').toEqual(checks[index]);
      }
      expect(accepts(session.snapshot().page, key), context).toBe(true);
      await session.step(key);
    }
    expect(progress(session.snapshot()), 'last step').toEqual(checks[keys.length]);
    expect(progress((await load(save)).snapshot()), 'reopen final slot').toEqual(checks[keys.length]);
  }, 20_000);
});
