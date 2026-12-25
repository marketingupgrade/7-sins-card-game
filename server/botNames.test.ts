import { describe, expect, it } from "vitest";
import { BOT_NAME_COMBINATIONS, randomBotName } from "../client/src/lib/botNames";

describe("phantom names", () => {
  it("draws from a large pool", () => {
    expect(BOT_NAME_COMBINATIONS).toBeGreaterThanOrEqual(1000);
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) seen.add(randomBotName());
    // 300 draws from 1,600 names: far more than the old list of fifteen.
    expect(seen.size).toBeGreaterThan(200);
  });

  it("never repeats a name already at the table", () => {
    const table: string[] = [];
    for (let i = 0; i < 200; i++) table.push(randomBotName(table));
    expect(new Set(table.map((n) => n.toLowerCase())).size).toBe(200);
  });

  it("still finds a free name when the generator is stuck", () => {
    const stuck = () => 0;
    const first = randomBotName([], stuck);
    const second = randomBotName([first], stuck);
    expect(second).not.toBe(first);
    expect(randomBotName([first.toUpperCase()], stuck)).not.toBe(first);
  });

  it("keeps names short enough for a player bar", () => {
    for (let i = 0; i < 500; i++) expect(randomBotName().length).toBeLessThanOrEqual(16);
  });
});
