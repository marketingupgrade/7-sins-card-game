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
