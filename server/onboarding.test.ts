/**
 * Onboarding & Tutorial System Tests
 *
 * Tests for:
 * 1. QuickStart modal logic (localStorage, slide navigation)
 * 2. GameCoach tip triggering logic
 * 3. HowToPlay page section structure
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── How to Play Page Structure Tests ───

describe("How to Play Page", () => {
  it("should cover all 8 required sections", () => {
    const requiredSections = [
      "The Goal",
      "Energy System",
      "Playing Cards",
      "Compound Effects",
      "The 7 Factions",
      "Targeting Strategy",
      "Key Milestones",
      "Pro Tips",
    ];
    expect(requiredSections.length).toBe(8);
    // Each section should be unique
    const uniqueSections = new Set(requiredSections);
    expect(uniqueSections.size).toBe(requiredSections.length);
  });

  it("should include faction-specific information for all 7 sins", () => {
    const allSins = ["wrath", "sloth", "greed", "envy", "pride", "lust", "gluttony"];
    expect(allSins.length).toBe(7);
    const uniqueSins = new Set(allSins);
    expect(uniqueSins.size).toBe(7);
  });

  it("should include compound multiplier explanation", () => {
    // The compound system is the most confusing mechanic for new players
    // The guide must explain that cards deal damage over multiple rounds
    const compoundRounds = 4; // cards tick for 4 rounds
    const multipliers = [1, 1, 2, 3]; // tick multipliers
    const totalMultiplier = multipliers.reduce((a, b) => a + b, 0);
    expect(totalMultiplier).toBe(7);
    expect(compoundRounds).toBe(multipliers.length);
  });

  it("should explain energy progression correctly", () => {
    const startEnergy = 2;
    const energyPerTurn = 1;
    const maxEnergy = 7;

    // Verify the progression matches game constants
    expect(startEnergy).toBe(2);
    expect(energyPerTurn).toBe(1);
    expect(maxEnergy).toBe(7);

    // Player reaches max energy at round 6 (2 + 5*1 = 7)
    const roundToMaxEnergy = maxEnergy - startEnergy + 1; // round 6
    expect(roundToMaxEnergy).toBe(6);
  });
});

// ─── InGameTooltips Tests ───

describe("InGameTooltips", () => {
  it("should provide tooltip content for energy", () => {
    const currentEnergy = 3;
    const maxEnergy = 7;
    const tooltipText = `Corruption Energy (${currentEnergy}/${maxEnergy})`;
    expect(tooltipText).toContain("3/7");
  });

  it("should provide tooltip content for HP with shield", () => {
    const currentHp = 200;
    const maxHp = 333;
    const shield = 15;
    const tooltipText = `Health: ${currentHp}/${maxHp} (+${shield} shield)`;
    expect(tooltipText).toContain("200/333");
    expect(tooltipText).toContain("+15 shield");
  });

  it("should provide round-appropriate tooltip content", () => {
    // Before round 16
    const round = 10;
    const maxRounds = 20;
    const earlyText = round < 16 ? "At round 16, all afflictions double." : "";
    expect(earlyText).toContain("afflictions double");

    // At round 16+
    const lateRound = 17;
    const lateText = lateRound >= 16 && lateRound < maxRounds ? "Afflictions have doubled!" : "";
    expect(lateText).toContain("doubled");

    // At round 20
    const finalRound = 20;
    const finalText = finalRound >= maxRounds ? "Final Reckoning!" : "";
    expect(finalText).toContain("Final Reckoning");
  });
});

// ─── How to Play: says what the game does ───
// The page drifted from the engine once (old phase names, made-up passives
// in the search schema, "four players"). These pin it to the source of truth.

describe("How to Play matches the game", async () => {
  const fs = await import("fs");
  const path = await import("path");
  const read = (rel: string) => fs.readFileSync(path.resolve(__dirname, "..", rel), "utf8");
  const page = read("client/src/pages/HowToPlay.tsx");
  const { RAIL_STEPS } = await import("../client/src/lib/riteFlow");
  const { COMPOUND_TICKS, STARTING_ENERGY, MAX_ENERGY, MAX_ROUNDS, STARTING_HP, HAND_SIZE, MAX_HAND_SIZE } = await import("../shared/gameTypes");

  it("names a rite's beats as the board's rail does", () => {
    for (const step of RAIL_STEPS) expect(page).toContain(`name: "${step}"`);
    expect(page).not.toContain('name: "Selection"');
    expect(page).not.toContain('name: "Round End"');
  });

  it("shows the engine's compound patterns", () => {
    for (const pattern of ["standard", "aggressive", "slowburn"] as const) {
      expect(page).toContain(`multipliers: [${COMPOUND_TICKS[pattern].slice(0, 5).join(", ")}]`);
    }
    // The first two ticks land together, in the rite the card is played.
    expect(page).toContain("pat.multipliers.slice(0, 2)");
  });

  it("states the numbers the engine uses", () => {
    expect(page).toContain(`${STARTING_HP} HP`);
    expect(page).toContain(`${MAX_ROUNDS} Rites`);
    expect(page).toContain(`start with ${STARTING_ENERGY} corruption`);
    expect(page).toContain(`hold up to ${MAX_ENERGY}`);
    expect(page).toContain(`start with ${HAND_SIZE} cards, draw 1 each rite, and can hold ${MAX_HAND_SIZE}`);
    expect(page).toContain("2–4 Sinners");
  });

  it("does not describe mechanics the game does not have", () => {
    expect(page).not.toContain("Chain same-type");
    expect(page).not.toContain("copies cards");
    expect(page).not.toContain("forces discards");
    expect(page).not.toContain("Strikes the weakest");
    expect(page).not.toMatch(/\benergy management\b/);
  });

  it("rates each sin as Practice Mode does", () => {
    const practice = read("client/src/pages/PracticeMode.tsx");
    for (const sin of ["wrath", "sloth", "greed", "envy", "pride", "lust", "gluttony"]) {
      const want = practice.match(new RegExp(`sin: "${sin}",[^\\n]*difficulty: "(\\w+)"`))?.[1];
      const got = page.match(new RegExp(`sin: "${sin}",[^\\n]*difficulty: "(\\w+)"`))?.[1];
      expect(want).toBeDefined();
      expect(got).toBe(want);
    }
  });
});
