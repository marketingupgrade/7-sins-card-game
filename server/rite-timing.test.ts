/**
 * Rite timing — the pieces that keep a player's turn from being spent
 * while they are still watching the last rite. These live in React hooks,
 * so they are pinned by reading the source, as the other UI tests are.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const read = (rel: string) => fs.readFileSync(path.resolve(__dirname, "../client/src", rel), "utf8");

describe("bots wait for the reveal", () => {
  const board = read("pages/GameBoard.tsx");
  const hook = read("hooks/useBotController.ts");

  it("the board pauses the bot controller while a rite is on stage", () => {
    expect(board).toMatch(/useBotController\(\{[^}]*paused: isShowingResolution/s);
  });

  it("a paused controller schedules no seals", () => {
    const effect = hook.slice(hook.indexOf("Watch for selection phase"));
    expect(effect).toContain("if (paused) return;");
    // and resumes when the pause lifts
    expect(effect).toMatch(/\[gameState\?\.turnPhase,[^\]]*paused\]/);
  });
});

describe("one reveal per rite", () => {
  const board = read("pages/GameBoard.tsx");

  it("keys a reveal by the game and the rite alone", () => {
    // Not by the sealed plays: two sources can differ by a card, and the
    // rite was then shown twice.
    expect(board).toContain("const key = `${gameId}#${round}`;");
    expect(board).toContain("claimReveal(round)");
  });

  it("reads the rite before awaiting the engine, which resolves the whole rite", () => {
    // Sealing returns after the game has moved to the next rite; a rite
    // number read afterwards made the same plays look new and replayed them.
    const seals = board.match(/const round = roundRef\.current;\s*\n\s*const result = await (lockInCards|checkTimerMutation)/g) ?? [];
    expect(seals.length).toBe(3);
    expect(board).not.toMatch(/beginReveal\(result\.resolvedPlays, result\.resolutionPlayers\)/);
  });

  it("shows the tally for a rite where everyone abstained", () => {
    expect(board).not.toContain("plays.length === 0 || players.length === 0");
    expect(read("hooks/useBotController.ts")).not.toContain("resolvedPlays.length > 0");
  });
});
