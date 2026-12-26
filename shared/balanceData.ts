/** PLACEHOLDER while the measurement runs: these numbers are not measured. */
import type { SinType } from "./gameTypes";
type PerSin = Record<SinType, number>;
export const BALANCE_DATE = "Measuring now";
export const BALANCE_GAMES = 1;
export const BALANCE_SIZES: readonly { players: number; label: string; short: string; even: number; limit: number; lineups: number; tables: number; within: number; highest: number; before: number; games: number }[] = [
  { players: 2, label: "Duels", short: "1v1", even: 50.00, limit: 50.99, lineups: 28, tables: 28, within: 21, highest: 50.99, before: 80, games: 1 },
  { players: 3, label: "Three players", short: "1v1v1", even: 33.33, limit: 33.99, lineups: 84, tables: 84, within: 77, highest: 33.99, before: 80, games: 1 },
  { players: 4, label: "Four players", short: "1v1v1v1", even: 25.00, limit: 25.99, lineups: 210, tables: 210, within: 203, highest: 25.99, before: 80, games: 1 },
];
export const BALANCE_TABLES: readonly { label: string; now: PerSin }[] = [
  { label: "Duels", now: { wrath: 50, sloth: 50, greed: 50, envy: 50, pride: 50, lust: 50, gluttony: 50 } },
  { label: "Three players", now: { wrath: 33.3, sloth: 33.3, greed: 33.3, envy: 33.3, pride: 33.3, lust: 33.3, gluttony: 33.3 } },
  { label: "Four players", now: { wrath: 25, sloth: 25, greed: 25, envy: 25, pride: 25, lust: 25, gluttony: 25 } },
];
export const MATCHUPS: Record<SinType, PerSin> = {
  wrath: { wrath: 50, sloth: 50, greed: 50, envy: 50, pride: 50, lust: 50, gluttony: 50 },
  sloth: { wrath: 50, sloth: 50, greed: 50, envy: 50, pride: 50, lust: 50, gluttony: 50 },
  greed: { wrath: 50, sloth: 50, greed: 50, envy: 50, pride: 50, lust: 50, gluttony: 50 },
  envy: { wrath: 50, sloth: 50, greed: 50, envy: 50, pride: 50, lust: 50, gluttony: 50 },
  pride: { wrath: 50, sloth: 50, greed: 50, envy: 50, pride: 50, lust: 50, gluttony: 50 },
  lust: { wrath: 50, sloth: 50, greed: 50, envy: 50, pride: 50, lust: 50, gluttony: 50 },
  gluttony: { wrath: 50, sloth: 50, greed: 50, envy: 50, pride: 50, lust: 50, gluttony: 50 },
};
