import { compareHandRanks, evaluateFive } from '../core/hand-evaluator.js';
import type { PublicActionEvent } from '../core/public-events.js';
import type { HandResultSummary } from '../game/hand-result.js';

/** A snapshot at the most recent settlement, never at a partial bet or award. */
export type RoomProgress = Readonly<{
  completed: number;
  limit: number;
  stack: number;
  qualified: boolean;
  cleared: boolean;
  won: boolean;
}>;

const hero = 0;
const openingStack = 100;

export function startRoom(): RoomProgress {
  return {completed: 0, limit: 7, stack: openingStack, qualified: false, cleared: false, won: false};
}

/** Only compare public, evaluated hands that actually competed for the same pot. */
export function earnedShowdown(result: HandResultSummary, actions: readonly PublicActionEvent[]): boolean {
  const mine = result.seats.find(s => s.seatIndex === hero);
  if (!mine?.bestFive || mine.net <= 0) return false;
  // A large uncalled raise can be refunded in full. Posting blinds isn't a choice.
  const paid = actions.reduce((total, a) => a.type === 'playerActed' && a.seatIndex === hero
    ? total + a.paid : total, 0);
  if (paid <= mine.returned) return false;

  const rank = evaluateFive(mine.bestFive);
  return result.pots.some(pot => {
    if (pot.winnerSeatIndexes.length !== 1 || pot.winnerSeatIndexes[0] !== hero) return false;
    const rivals = result.seats.filter(s => s.seatIndex !== hero &&
      pot.eligibleSeatIndexes.includes(s.seatIndex) && s.holeCards && s.bestFive);
    return rivals.length > 0 && rivals.every(rival =>
      compareHandRanks(rank, evaluateFive(rival.bestFive!)) > 0);
  });
}

export function settleRoom(previous: RoomProgress, result: HandResultSummary,
  actions: readonly PublicActionEvent[]): RoomProgress {
  const stack = result.seats.find(s => s.seatIndex === hero)!.finalStack;
  const completed = result.handNumber;
  const qualified = previous.qualified || earnedShowdown(result, actions);
  const cleared = result.seats.every(s => s.seatIndex === hero || s.finalStack === 0);
  // Qualification survives future hands, but the lead must still exist at exit.
  const won = stack > openingStack && (qualified || completed >= previous.limit || cleared);
  return {completed, limit: previous.limit, stack, qualified, cleared, won};
}
