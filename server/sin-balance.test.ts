import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { ALL_CARDS } from "../shared/cardData";
import {
  ENVY_JEALOUSY_PCT, GLUTTONY_DEVOURER_ENERGY, GREED_TAX_PCT, LUST_TEMPTATION_PCT, PRIDE_HUBRIS_MULT,
  SLOTH_ENDURANCE_AOE_MULT, WRATH_VENGEANCE_PCT, getCompoundTickValue,
} from "../shared/gameTypes";

/** Corruption a single play of a card takes or gives over all its ticks, counting every rival. */
function corruption(card: (typeof ALL_CARDS)[number], type: "energy_steal" | "energy_regen") {
  let sum = 0;
  for (const e of card.effects) {
    if (e.type !== type) continue;
    const seats = e.targetMode === "aoe" ? 3 : e.targetMode === "duo" ? 2 : 1;
    for (let t = 0; t < e.duration; t++) sum += getCompoundTickValue(e.baseValue, card.compoundPattern, t) * seats;
  }
  return sum;
}

describe("sin balance: what the tuning found must stay true", () => {
  it("every passive does something you can notice on an ordinary hit", () => {
    // Lust healed 1% and Greed warded 5.6%: on a 13-damage tick both rounded to 0 or 1.
    const tick = 13;
    for (const pct of [WRATH_VENGEANCE_PCT, GREED_TAX_PCT, LUST_TEMPTATION_PCT, ENVY_JEALOUSY_PCT, PRIDE_HUBRIS_MULT - 1])
      expect(Math.round(tick * pct)).toBeGreaterThanOrEqual(4);
    expect(SLOTH_ENDURANCE_AOE_MULT * 2).toBeGreaterThanOrEqual(4);
    expect(Math.round(2 * GLUTTONY_DEVOURER_ENERGY)).toBe(1);
  });

  it("Greed's thefts take at most 6 corruption a card, not 12 and more", () => {
    for (const c of ALL_CARDS) if (c.sin === "greed") expect(corruption(c, "energy_steal"), c.id).toBeLessThanOrEqual(6);
  });

  it("no Greed or Pride card feeds itself more than 4 corruption", () => {
    for (const c of ALL_CARDS) if (c.sin === "greed" || c.sin === "pride") expect(corruption(c, "energy_regen"), c.id).toBeLessThanOrEqual(4);
  });

  it("no page still quotes the old passive numbers", () => {
    for (const f of ["GameRules", "Lobby", "Brandbook", "FAQ", "HowToPlay", "BalanceAnalysis", "MatchupMatrix"]) {
      const src = readFileSync(`client/src/pages/${f}.tsx`, "utf8");
      expect(src, f).not.toMatch(/1\.029|1\.590|1\.59\b|47\.6|1\.698|1\.585/);
    }
  });
});
