/**
 * The Scales: what each sin starts with, for every line-up.
 *
 * A card is equally strong in every game, so card numbers alone cannot make
 * Wrath against Sloth and Wrath against Envy both even. Starting HP can: more
 * HP always helps, so every line-up has a point where all its sins win equally
 * often. The table always averages 333 HP a head.
 *
 * SCALES is generated from simulated games on the real engine (scaleData.ts).
 */
import type { SinType } from "./gameTypes";
import { STARTING_HP } from "./gameTypes";
import { SCALES } from "./scaleData";

export const SIN_ORDER: readonly SinType[] = ["wrath", "sloth", "greed", "envy", "pride", "lust", "gluttony"];

/** The same line-up has one name, whoever sits where. */
export function lineupKey(sins: readonly SinType[]): string {
  return [...sins].sort((a, b) => SIN_ORDER.indexOf(a) - SIN_ORDER.indexOf(b)).join("+");
}

/** Starting HP of each player, in the order given. A table of one sin only is even as it is. */
export function startingHp(sins: readonly SinType[]): number[] {
  const row = SCALES[lineupKey(sins)];
  if (!row) return sins.map(() => STARTING_HP);
  const kinds = SIN_ORDER.filter((s) => sins.includes(s));
  return sins.map((s) => STARTING_HP + row[kinds.indexOf(s)]);
}
