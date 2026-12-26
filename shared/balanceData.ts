/** Generated from the test of the Scales: decks of every kind in every line-up, weighed as in a real game, then played 100,000 to 300,000 fresh games each. */
import type { SinType } from "./gameTypes";
type PerSin = Record<SinType, number>;
export const BALANCE_DATE = "December 2026";
export const BALANCE_GAMES = 103600000;
/** highest: the highest win rate of any deck at any table. before: the same with the old cards and 333 HP for everyone. In %. */
export const BALANCE_SIZES: readonly { players: number; label: string; short: string; even: number; limit: number; lineups: number; tables: number; within: number; highest: number; before: number; games: number }[] = [
  { players: 2, label: "Duels", short: "1v1", even: 50.00, limit: 50.99, lineups: 28, tables: 112, within: 112, highest: 50.57, before: 99.5, games: 11200000 },
  { players: 3, label: "Three players", short: "1v1v1", even: 33.33, limit: 33.99, lineups: 84, tables: 168, within: 168, highest: 33.73, before: 91.7, games: 50400000 },
  { players: 4, label: "Four players", short: "1v1v1v1", even: 25.00, limit: 25.99, lineups: 210, tables: 210, within: 210, highest: 25.66, before: 84.6, games: 42000000 },
];
/** Average win rate of each sin over all its tables, in %. */
export const BALANCE_TABLES: readonly { label: string; now: PerSin }[] = [
  { label: "Duels", now: { wrath: 50.00, sloth: 50.01, greed: 49.97, envy: 50.02, pride: 49.98, lust: 50.00, gluttony: 50.02 } },
  { label: "Three players", now: { wrath: 33.35, sloth: 33.35, greed: 33.30, envy: 33.35, pride: 33.34, lust: 33.32, gluttony: 33.33 } },
  { label: "Four players", now: { wrath: 25.02, sloth: 25.00, greed: 25.00, envy: 24.99, pride: 24.99, lust: 25.00, gluttony: 25.00 } },
];
/** Win rate of the row in duels against the column, in %. */
export const MATCHUPS: Record<SinType, PerSin> = {
  wrath: { wrath: 50.0, sloth: 50.0, greed: 50.1, envy: 50.0, pride: 50.1, lust: 49.9, gluttony: 50.0 },
  sloth: { wrath: 50.0, sloth: 50.0, greed: 50.0, envy: 50.0, pride: 50.1, lust: 50.1, gluttony: 49.9 },
  greed: { wrath: 49.9, sloth: 50.0, greed: 50.0, envy: 50.0, pride: 50.0, lust: 50.0, gluttony: 49.9 },
  envy: { wrath: 50.0, sloth: 50.0, greed: 50.0, envy: 50.0, pride: 49.9, lust: 50.2, gluttony: 50.0 },
  pride: { wrath: 49.9, sloth: 49.9, greed: 50.0, envy: 50.1, pride: 50.0, lust: 49.9, gluttony: 50.1 },
  lust: { wrath: 50.1, sloth: 49.9, greed: 50.0, envy: 49.8, pride: 50.1, lust: 50.0, gluttony: 49.9 },
  gluttony: { wrath: 50.0, sloth: 50.1, greed: 50.1, envy: 50.0, pride: 49.9, lust: 50.1, gluttony: 50.0 },
};
