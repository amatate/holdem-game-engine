// Narrow adapter for the internal equity.ts simulation. The equity loop uses
// compareHandRanks, which compares the vectors only. Do not use this module for
// actual player hands. scripts/verify-night.mjs runs the bundled replay against
// the full reference engine to detect any change in that assumption.
export { sampleRank as evaluateBest } from './sample-rank.js';
export { compareHandRanks } from '../core/hand-evaluator.js';
