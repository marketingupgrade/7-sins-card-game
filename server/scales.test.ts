import { describe, it, expect } from "vitest";
import { SCALES } from "../shared/scaleData";
import { SIN_ORDER, lineupKey, startingHp } from "../shared/scales";
import { STARTING_HP, type SinType } from "../shared/gameTypes";

/** Every line-up of n players: sins in SIN_ORDER, the same one allowed more than once. */
function lineups(n: number, from = 0): SinType[][] {
  if (n === 0) return [[]];
  return SIN_ORDER.slice(from).flatMap((s, i) => lineups(n - 1, from + i).map((rest) => [s, ...rest]));
}
const ALL = [2, 3, 4].flatMap((n) => lineups(n));

describe("the Scales: starting HP per line-up", () => {
  it("knows all 301 line-ups with more than one sin, and nothing else", () => {
    const mixed = ALL.filter((l) => new Set(l).size > 1).map(lineupKey);
    expect(mixed).toHaveLength(301);
    expect(Object.keys(SCALES).sort()).toEqual([...mixed].sort());
    for (const l of mixed) expect(SCALES[l], l).toHaveLength(new Set(l.split("+")).size);
  });

  it("averages 333 HP a head at every table", () => {
    for (const l of ALL) {
      const mean = startingHp(l).reduce((a, b) => a + b, 0) / l.length;
      expect(Math.abs(mean - STARTING_HP), l.join("+")).toBeLessThanOrEqual(1);
    }
  });

  it("gives the same sin the same HP wherever it sits", () => {
    for (const l of ALL) {
      const hp = new Map(l.map((s, i) => [s, startingHp(l)[i]]));
      const turned = [...l].reverse();
      expect(startingHp(turned)).toEqual(turned.map((s) => hp.get(s)));
    }
  });

  it("starts nobody below half or above one and a half times the average", () => {
    for (const l of ALL) for (const hp of startingHp(l)) {
      expect(hp).toBeGreaterThan(STARTING_HP * 0.5);
      expect(hp).toBeLessThan(STARTING_HP * 1.5);
    }
  });

  it("leaves a table of one sin at 333", () => {
    for (const s of SIN_ORDER) expect(startingHp([s, s, s])).toEqual([STARTING_HP, STARTING_HP, STARTING_HP]);
  });
});
