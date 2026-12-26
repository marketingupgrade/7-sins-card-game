/**
 * Measured balance, shown on /balance and /matchups.
 *
 * From simulated games on the real engine (client/src/lib/gameEngine.ts) with
 * the cards and passives as they are in this repository. If you change a card
 * or a passive, these numbers are no longer true: measure again.
 */
import type { SinType } from "./gameTypes";

type PerSin = Record<SinType, number>;

export const BALANCE_DATE = "December 2026";
export const BALANCE_GAMES = 20000;

/** Average over the six kinds of table below, each scaled so that 25 is even. */
export const WIN_NOW: PerSin = { wrath: 25.7, sloth: 21.1, greed: 27.1, envy: 26.5, pride: 26.2, lust: 22.7, gluttony: 25.8 };
/** The same measurement on version 8.0.0. */
export const WIN_BEFORE: PerSin = { wrath: 22.1, sloth: 15.5, greed: 37.6, envy: 18.6, pride: 34.6, lust: 10.9, gluttony: 35.7 };

/** Win rate in percent per kind of table, not scaled. */
export const BALANCE_TABLES: readonly { label: string; now: PerSin }[] = [
  { label: "Four skilled players", now: { wrath: 23.4, sloth: 23.8, greed: 28.8, envy: 25.2, pride: 28.6, lust: 23.1, gluttony: 22.0 } },
  { label: "Four, everyone attacks the weakest", now: { wrath: 25.0, sloth: 21.8, greed: 27.7, envy: 23.8, pride: 30.5, lust: 23.2, gluttony: 22.9 } },
  { label: "Three skilled players", now: { wrath: 33.5, sloth: 28.6, greed: 32.1, envy: 42.6, pride: 34.8, lust: 30.6, gluttony: 31.2 } },
  { label: "You against three phantoms", now: { wrath: 31.4, sloth: 31.6, greed: 38.7, envy: 26.9, pride: 38.1, lust: 37.7, gluttony: 36.6 } },
  { label: "Four phantoms", now: { wrath: 22.6, sloth: 21.1, greed: 32.4, envy: 22.4, pride: 18.8, lust: 18.0, gluttony: 39.4 } },
  { label: "Duel", now: { wrath: 70.1, sloth: 31.2, greed: 42.6, envy: 72.8, pride: 50.7, lust: 43.3, gluttony: 40.6 } },
];

/** MATCHUPS[a][b]: how often a finishes ahead of b at the same table of four skilled players. */
export const MATCHUP_GAMES = 5000;
export const MATCHUPS: Record<SinType, PerSin> = {
  wrath: { wrath: 50.0, sloth: 46.7, greed: 49.2, envy: 52.4, pride: 50.8, lust: 48.3, gluttony: 55.2 },
  sloth: { wrath: 53.3, sloth: 50.0, greed: 49.5, envy: 47.4, pride: 51.0, lust: 51.0, gluttony: 52.9 },
  greed: { wrath: 50.8, sloth: 50.5, greed: 50.0, envy: 48.7, pride: 51.2, lust: 50.5, gluttony: 53.1 },
  envy: { wrath: 47.6, sloth: 52.6, greed: 51.3, envy: 50.0, pride: 52.5, lust: 51.4, gluttony: 55.2 },
  pride: { wrath: 49.2, sloth: 49.0, greed: 48.8, envy: 47.5, pride: 50.0, lust: 49.4, gluttony: 55.3 },
  lust: { wrath: 51.7, sloth: 49.0, greed: 49.5, envy: 48.6, pride: 50.6, lust: 50.0, gluttony: 53.1 },
  gluttony: { wrath: 44.8, sloth: 47.1, greed: 46.9, envy: 44.8, pride: 44.7, lust: 46.9, gluttony: 50.0 },
};
