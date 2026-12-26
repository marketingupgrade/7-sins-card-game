/**
 * Pride — HUBRIS. The passive was described on every page and tuned in the
 * balance model, but no engine applied it. These pin the rule and its wiring.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { CARD_MAP } from "../shared/cardData";
import {
  PASSIVE_INFO,
  PRIDE_HUBRIS_MULT,
  getCompoundTickValue,
  hubrisPlayerIds,
  withHubris,
  type LockedPlay,
  type PlayerState,
  type SinType,
} from "../shared/gameTypes";
import { hubrisCasters } from "../client/src/lib/riteFlow";

const costs: Record<string, number> = { cheap: 1, mid: 3, dear: 5, alsoDear: 5, free: 0 };
const costOf = (id: string) => costs[id];
const sins: Record<string, SinType> = { p: "pride", p2: "pride", w: "wrath", s: "sloth" };
const sinOf = (id: string) => sins[id];
const play = (playerId: string, cardId: string) => ({ playerId, cardId });
const who = (plays: { playerId: string; cardId: string }[]) => Array.from(hubrisPlayerIds(plays, costOf, sinOf)).sort();

describe("HUBRIS — who is amplified", () => {
  it("Pride with the costliest card of the rite", () => {
    expect(who([play("p", "dear"), play("w", "mid"), play("s", "cheap")])).toEqual(["p"]);
  });

  it("ties count", () => {
    expect(who([play("p", "dear"), play("w", "alsoDear")])).toEqual(["p"]);
  });

  it("not when someone else sealed a costlier card", () => {
    expect(who([play("p", "mid"), play("w", "dear")])).toEqual([]);
  });

  it("any one of Pride's cards at the top cost is enough", () => {
    expect(who([play("p", "cheap"), play("p", "dear"), play("w", "mid")])).toEqual(["p"]);
  });

  it("never a sin other than Pride", () => {
    expect(who([play("w", "dear"), play("s", "mid")])).toEqual([]);
  });

  it("two Prides tied at the top are both amplified", () => {
    expect(who([play("p", "dear"), play("p2", "alsoDear"), play("w", "mid")])).toEqual(["p", "p2"]);
  });

  it("a free card counts when nothing costlier was sealed", () => {
    expect(who([play("p", "free"), play("w", "free")])).toEqual(["p"]);
  });

  it("no one when no card was sealed, or Pride abstained", () => {
    expect(who([])).toEqual([]);
    expect(who([play("w", "dear")])).toEqual([]);
  });

  it("ignores cards it cannot price", () => {
    expect(who([play("p", "unknown"), play("w", "cheap")])).toEqual([]);
  });
});

describe("HUBRIS — how much", () => {
  it("multiplies the base value and rounds", () => {
    expect(withHubris(10)).toBe(Math.round(10 * PRIDE_HUBRIS_MULT));
    expect(withHubris(0)).toBe(0);
  });

  it("leaves corruption and cards alone, so +1 never becomes +2", () => {
    for (const type of ["energy_regen", "energy_steal", "draw_boost", "discard_burn"] as const) expect(withHubris(2, type)).toBe(2);
    for (const type of ["damage", "heal_gain", "shield_gain"] as const) expect(withHubris(10, type)).toBe(Math.round(10 * PRIDE_HUBRIS_MULT));
  });

  it("every later tick compounds from the amplified base", () => {
    const base = withHubris(10);
    for (let t = 0; t < 5; t++) {
      expect(getCompoundTickValue(base, "standard", t)).toBeGreaterThan(getCompoundTickValue(10, "standard", t));
    }
  });

  it("the passive's description states the rule and the real number", () => {
    const text = PASSIVE_INFO.pride.description;
    expect(text).toContain("ties count");
    expect(text).toContain(`${Math.round((PRIDE_HUBRIS_MULT - 1) * 100)}%`);
  });
});

describe("HUBRIS — the reveal", () => {
  const prideCard = Object.values(CARD_MAP).find((c) => c.sin === "pride" && c.cost >= 3)!;
  const cheapCard = Object.values(CARD_MAP).find((c) => c.sin === "wrath" && c.cost === 1)!;
  const player = (id: string, chosenSin: SinType) => ({ id, chosenSin, username: id, isAlive: true }) as PlayerState;
  const locked = (playerId: string, cardId: string) => ({ playerId, gamePlayerId: `gp-${playerId}`, cardId }) as LockedPlay;

  it("marks the Pride caster from the sealed cards", () => {
    const plays = [locked("a", prideCard.id), locked("b", cheapCard.id)];
    expect(Array.from(hubrisCasters(plays, [player("a", "pride"), player("b", "wrath")]))).toEqual(["a"]);
    expect(hubrisCasters(plays, [player("a", "wrath"), player("b", "pride")]).size).toBe(0);
  });

  it("the stage draws amplified bars and names the passive", () => {
    const stage = fs.readFileSync(path.resolve(__dirname, "../client/src/components/RiteStage.tsx"), "utf8");
    expect(stage).toContain("hubrisCasters(plays, before)");
    expect(stage).toContain("withHubris(lead.baseValue, lead.type)");
    expect(stage).toContain("data-hubris");
  });
});

describe("HUBRIS — both engines apply it", () => {
  for (const rel of ["client/src/lib/gameEngine.ts", "server/gameEngine.ts"]) {
    const src = fs.readFileSync(path.resolve(__dirname, "..", rel), "utf8");

    it(`${rel} decides it once, before any card lands`, () => {
      const decided = src.indexOf("const hubris = hubrisPlayerIds(");
      const loop = src.indexOf("for (const play of sortedPlays)");
      expect(decided).toBeGreaterThan(-1);
      expect(decided).toBeLessThan(loop);
    });

    it(`${rel} amplifies the first tick and the stored effect alike`, () => {
      expect(src).toContain("const cardBase = hubris.has(play.playerId) ? withHubris(effect.baseValue, effect.type) : effect.baseValue;");
      // Vows and betrayal scale the amplified value per target; they never replace it.
      expect(src).toContain("const baseValue = revealBase(reveal, cardBase, effect.type, play.playerId, target.player_id);");
      expect(src).toContain("getCompoundTickValue(baseValue, card.compoundPattern, 0)");
      expect(src).toContain("base_value: baseValue,");
    });
  }

  it("the board tells a Pride player about their passive", () => {
    const board = fs.readFileSync(path.resolve(__dirname, "../client/src/pages/GameBoard.tsx"), "utf8");
    expect(board).not.toContain('chosenSin !== "pride"');
  });
});

/* ─── The caster of a compound tick ─────────────────────────────────── */
// A stored effect names its caster by game_players row id; the rest of the
// engine looks players up by player_id. Passing the row id straight through
// made every such lookup on a compound tick come back empty.

describe("compound ticks know who cast them", () => {
  for (const rel of ["client/src/lib/gameEngine.ts", "server/gameEngine.ts"]) {
    const src = fs.readFileSync(path.resolve(__dirname, "..", rel), "utf8");

    it(`${rel} resolves the caster before applying a tick`, () => {
      expect(src).toContain('.select("player_id").eq("id", effect.source_player_id).single()');
      expect(src).toContain("applyInstantEffect(effect.effect_type, tickValue, target, gameId, caster?.player_id)");
      expect(src).not.toContain("tickValue, target, gameId, effect.source_player_id)");
    });

    it(`${rel} never looks a row id up as a player_id`, () => {
      expect(src).not.toContain('.eq("player_id", effect.source_player_id)');
      expect(src).not.toContain("target_player_id: sourcePlayerId");
      expect(src).not.toContain('.eq("target_player_id", sourcePlayerId)');
    });

    it(`${rel} sees a refused effect write`, () => {
      expect(src).toContain("async function storeEffect(");
      expect(src.match(/from\("active_effects"\)\s*\.insert\(/g)).toHaveLength(1);
    });
  }
});

describe("the database accepts what the engine writes", () => {
  it("the migration lists every effect type cards use", async () => {
    const sql = fs.readFileSync(path.resolve(__dirname, "../docs/effect-types-migration.sql"), "utf8");
    const inCards = new Set(Object.values(CARD_MAP).flatMap((c) => c.effects.map((e) => e.type)));
    // Types the engine writes that no card carries directly.
    for (const type of [...inCards, "shield_block", "energy_gain"]) expect(sql).toContain(`'${type}'`);
    expect(sql).toContain("not valid");
  });
});

/* ─── Two seals at once ─────────────────────────────────────────────── */
// games.locked_plays is merged read-modify-write by every sealer. Two seals
// landing together could drop one player's cards: the reveal then showed
// cards that never landed. The list is rebuilt from each player's own row.

describe("sealed cards survive two players sealing at once", () => {
  for (const rel of ["client/src/lib/gameEngine.ts", "server/gameEngine.ts"]) {
    const src = fs.readFileSync(path.resolve(__dirname, "..", rel), "utf8");

    it(`${rel} resolves from the players' own rows`, () => {
      expect(src).toContain("function sealedPlays(players: any[], merged: LockedPlay[]): LockedPlay[]");
      expect(src).toContain("const lockedPlays = sealedPlays(allPlayers, merged);");
      expect(src).toContain("async function resolveLockedPlays(gameId: string): Promise<LockedPlay[]>");
    });

    it(`${rel} reports the cards that landed, not its own merge`, () => {
      expect(src).not.toMatch(/^\s*await resolveLockedPlays\(gameId\);/m);
    });
  }
});
