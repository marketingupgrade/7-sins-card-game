import { describe, it, expect } from "vitest";
import { CARD_WORTH, SCALES } from "../shared/scaleData";
import { SIN_ORDER, deckWorth, lineupKey, startingHp } from "../shared/scales";
import { ALL_CARDS } from "../shared/cardData";
import { STARTING_HP, type SinType } from "../shared/gameTypes";

/** Every line-up of n players: sins in SIN_ORDER, the same one allowed more than once. */
function lineups(n: number, from = 0): SinType[][] {
  if (n === 0) return [[]];
  return SIN_ORDER.slice(from).flatMap((s, i) => lineups(n - 1, from + i).map((rest) => [s, ...rest]));
}
const ALL = [2, 3, 4].flatMap((n) => lineups(n));

/** What the lobby and the deck builder show, and where the weighing begins. The weighing itself: weigh.test.ts. */
describe("the estimate of starting HP", () => {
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

  it("keeps everyone with a random deck within 60% of the average", () => {
    for (const l of ALL) for (const hp of startingHp(l)) {
      expect(hp).toBeGreaterThan(STARTING_HP * 0.4);
      expect(hp).toBeLessThan(STARTING_HP * 1.6);
    }
  });

  it("knows what every card is worth, and the cards of a sin average out at 0", () => {
    expect(Object.keys(CARD_WORTH).sort()).toEqual(ALL_CARDS.map((c) => c.id).sort());
    for (const s of SIN_ORDER) for (const n of [2, 3, 4]) {
      expect(Math.abs(deckWorth(ALL_CARDS.filter((c) => c.sin === s).map((c) => c.id), n)), `${s} ${n}`).toBeLessThan(3);
    }
  });

  it("starts the stronger deck lower and keeps the table average", () => {
    const byWorth = (s: SinType) => ALL_CARDS.filter((c) => c.sin === s).map((c) => c.id).sort((a, b) => CARD_WORTH[b][0] - CARD_WORTH[a][0]);
    const strong = byWorth("sloth").slice(0, 30), weak = byWorth("sloth").slice(-30);
    const [a, b] = startingHp(["sloth", "sloth"], [strong, weak]);
    expect(a).toBeLessThan(b);
    expect(Math.abs((a + b) / 2 - STARTING_HP)).toBeLessThanOrEqual(1);
    expect(a - b).toBeCloseTo(deckWorth(weak, 2) - deckWorth(strong, 2), -1);
  });

  it("leaves a table of one sin at 333", () => {
    for (const s of SIN_ORDER) expect(startingHp([s, s, s])).toEqual([STARTING_HP, STARTING_HP, STARTING_HP]);
  });
});
