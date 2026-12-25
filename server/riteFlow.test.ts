/**
 * Rite flow — the phase a player is in, what the prompt says, when the
 * guide speaks, and how the reveal and the tally describe a rite.
 */
import { describe, it, expect } from "vitest";
import type { LockedPlay, PlayerState } from "../shared/gameTypes";
import { CARD_MAP } from "../shared/cardData";
import {
  ONE_TIME_TIPS,
  RAIL_STEPS,
  describePlay,
  guideTip,
  orderPlays,
  promptFor,
  railIndex,
  ritePhase,
  tallyRows,
  type GuideContext,
  type PromptContext,
} from "../client/src/lib/riteFlow";

const player = (id: string, over: Partial<PlayerState> = {}): PlayerState =>
  ({
    id,
    gamePlayerId: `gp-${id}`,
    username: id.toUpperCase(),
    seatIndex: 0,
    chosenSin: "wrath",
    currentHp: 333,
    maxHp: 333,
    isAlive: true,
    hand: [],
    deckSize: 20,
    discardSize: 0,
    currentEnergy: 3,
    maxEnergy: 7,
    bonusEnergy: 0,
    lockedCards: [],
    hasLockedIn: false,
    consumedThisRound: false,
    ...over,
  }) as PlayerState;

const play = (playerId: string, cardId: string, over: Partial<LockedPlay> = {}): LockedPlay => ({
  playerId,
  gamePlayerId: `gp-${playerId}`,
  cardId,
  ...over,
});

const pick: PromptContext = {
  phase: "pick",
  selectedCount: 0,
  needsTarget: false,
  canAffordAny: true,
  energy: 2,
  energyLeft: 2,
  waitingOn: [],
  manyFoes: false,
};

const guide = (over: Partial<GuideContext> = {}): GuideContext => ({
  ...pick,
  round: 1,
  hpPercent: 100,
  anythingCompounding: false,
  ...over,
});

describe("ritePhase", () => {
  const base = { revealing: false, tallying: false, serverResolving: false, hasLockedIn: false, isAlive: true };

  it("is pick until the player seals", () => {
    expect(ritePhase(base)).toBe("pick");
    expect(ritePhase({ ...base, hasLockedIn: true })).toBe("sealed");
  });

  it("is sealed, not pick, while the server resolves before the reveal starts", () => {
    // The old status line fell through to "Pick your sins." here.
    expect(ritePhase({ ...base, serverResolving: true })).toBe("sealed");
  });

  it("puts the reveal and the tally ahead of everything else", () => {
    expect(ritePhase({ ...base, revealing: true, hasLockedIn: true })).toBe("reveal");
    expect(ritePhase({ ...base, revealing: true, tallying: true })).toBe("tally");
    expect(ritePhase({ ...base, revealing: true, isAlive: false })).toBe("reveal");
  });

  it("is out for a fallen player between reveals", () => {
    expect(ritePhase({ ...base, isAlive: false })).toBe("out");
  });

  it("maps every phase onto the three-step rail", () => {
    expect(RAIL_STEPS).toEqual(["Pick", "Reveal", "Compound"]);
    expect(railIndex("pick")).toBe(0);
    expect(railIndex("sealed")).toBe(0);
    expect(railIndex("reveal")).toBe(1);
    expect(railIndex("tally")).toBe(2);
  });
});

describe("promptFor", () => {
  it("opens the rite with what there is to spend", () => {
    const p = promptFor(pick);
    expect(p.headline).toBe("Pick your sins");
    expect(p.hint).toContain("2 corruption");
    expect(p.tone).toBe("act");
  });

  it("counts the selection and what is left", () => {
    expect(promptFor({ ...pick, selectedCount: 1, energyLeft: 1 }).headline).toBe("1 sin ready");
    const two = promptFor({ ...pick, selectedCount: 2, energyLeft: 0 });
    expect(two.headline).toBe("2 sins ready");
    expect(two.hint).toContain("0 corruption left");
  });

  it("asks for a target before anything else", () => {
    const p = promptFor({ ...pick, selectedCount: 1, needsTarget: true });
    expect(p.headline).toBe("Choose who suffers");
    expect(p.tone).toBe("warn");
  });

  it("points at Abstain when nothing is affordable", () => {
    const p = promptFor({ ...pick, canAffordAny: false, energy: 1, energyLeft: 1 });
    expect(p.headline).toBe("Nothing you can afford");
    expect(p.hint).toContain("Abstain");
  });

  it("names who a sealed player is waiting for", () => {
    expect(promptFor({ ...pick, phase: "sealed", waitingOn: ["Ana"] }).hint).toBe("Waiting for Ana.");
    expect(promptFor({ ...pick, phase: "sealed", waitingOn: ["Ana", "Bo"] }).hint).toBe("Waiting for Ana and Bo.");
    expect(promptFor({ ...pick, phase: "sealed", waitingOn: ["Ana", "Bo", "Cy"] }).hint).toBe("Waiting for Ana and 2 others.");
    expect(promptFor({ ...pick, phase: "sealed" }).hint).toBe("Revealing…");
  });

  it("never asks a waiting player to act", () => {
    for (const phase of ["sealed", "reveal", "tally", "out"] as const) {
      expect(promptFor({ ...pick, phase }).tone).toBe("wait");
    }
  });
});

describe("guideTip", () => {
  it("walks a first rite: pick, picked, sealed, reveal, tally", () => {
    expect(guideTip(guide())?.id).toBe("r1-pick");
    expect(guideTip(guide({ selectedCount: 1 }))?.id).toBe("r1-picked");
    expect(guideTip(guide({ phase: "sealed" }))?.id).toBe("r1-sealed");
    expect(guideTip(guide({ phase: "reveal" }))?.id).toBe("r1-reveal");
    expect(guideTip(guide({ phase: "tally" }))?.id).toBe("r1-tally");
  });

  it("puts a missing target first", () => {
    expect(guideTip(guide({ selectedCount: 1, needsTarget: true }))?.id).toBe("target");
  });

  it("points at the forecast in rite 2 once something is compounding", () => {
    expect(guideTip(guide({ round: 2, anythingCompounding: true }))?.id).toBe("r2-pick");
    expect(guideTip(guide({ round: 2, anythingCompounding: false }))).toBeNull();
  });

  it("explains the player's own passive in their words", () => {
    const tip = guideTip(guide({ round: 2, selectedCount: 1, passive: "Reflects damage back to the attacker." }));
    expect(tip?.id).toBe("r2-passive");
    expect(tip?.text).toContain("Reflects damage back");
    expect(guideTip(guide({ round: 2, selectedCount: 1 }))).toBeNull();
  });

  it("words the prompt for a loan and for a seal without cards", () => {
    const base = guide({ round: 5 });
    expect(promptFor({ ...base, selectedCount: 2, energyLeft: 0, borrowing: 2 }).hint).toBe("Borrowing 2 corruption. Seal, or take a card back.");
    expect(promptFor({ ...base, selectedCount: 0, energyLeft: 3, extrasReady: true })).toMatchObject({ headline: "Ready to seal", hint: "3 corruption left. Seal, or add cards." });
    // Something to aim still comes first.
    expect(promptFor({ ...base, selectedCount: 1, needsTarget: true, extrasReady: true }).headline).toBe("Choose who suffers");
  });

  it("goes quiet in the middle of the game once its one-time lessons are given", () => {
    for (let round = 4; round <= 15; round++) {
      expect(guideTip(guide({ round, pactsPossible: true }), ONE_TIME_TIPS)).toBeNull();
      expect(guideTip(guide({ round, phase: "reveal" }))).toBeNull();
    }
  });

  it("teaches the void and pacts once each, mid-game, and never over a warning", () => {
    expect(guideTip(guide({ round: 3 }))?.id).toBe("r3-energy");
    expect(guideTip(guide({ round: 4 }))?.id).toBe("offer");
    expect(guideTip(guide({ round: 5, pactsPossible: true }), new Set(["offer"]))?.id).toBe("pact");
    // No pacts in a duel, so no lesson on them.
    expect(guideTip(guide({ round: 5 }), new Set(["offer"]))).toBeNull();
    expect(guideTip(guide({ round: 5, hpPercent: 20 }))?.id).toBe("low-hp");
    for (const id of ["offer", "pact", "vow-open", "pact-offered", "borrowing"]) expect(ONE_TIME_TIPS.has(id)).toBe(true);
  });

  it("speaks up when a vow, a pact offer or a loan needs the player", () => {
    expect(guideTip(guide({ round: 2, vowOpen: true }))?.id).toBe("vow-open");
    // Rite 1 teaches the basics first; the vow chip glows by itself.
    expect(guideTip(guide({ round: 1, vowOpen: true }))?.id).toBe("r1-pick");
    expect(guideTip(guide({ round: 6, pactOffered: true }))?.id).toBe("pact-offered");
    expect(guideTip(guide({ round: 6, selectedCount: 2, borrowing: 1 }))?.id).toBe("borrowing");
  });

  it("says a one-time tip once", () => {
    const broke = guide({ round: 12, canAffordAny: false });
    expect(guideTip(broke)?.id).toBe("cant-afford");
    expect(guideTip(broke, new Set(["cant-afford"]))).toBeNull();
    expect(ONE_TIME_TIPS.has("cant-afford")).toBe(true);
    expect(ONE_TIME_TIPS.has("r1-pick")).toBe(false);
  });

  it("warns about low HP, the doubling and the reckoning when they arrive", () => {
    expect(guideTip(guide({ round: 8, hpPercent: 25 }))?.id).toBe("low-hp");
    expect(guideTip(guide({ round: 16 }))?.id).toBe("doubled");
    expect(guideTip(guide({ round: 19 }))?.id).toBe("reckoning");
    expect(guideTip(guide({ round: 20 }), new Set(["reckoning"]))).toBeNull();
  });

  it("never returns an empty line", () => {
    for (let round = 1; round <= 20; round++) {
      for (const phase of ["pick", "sealed", "reveal", "tally", "out"] as const) {
        for (const selectedCount of [0, 1]) {
          const tip = guideTip(guide({ round, phase, selectedCount, anythingCompounding: true, passive: "It works." }));
          if (tip) expect(tip.text.length).toBeGreaterThan(10);
        }
      }
    }
  });
});

describe("orderPlays", () => {
  const players = [player("a", { currentHp: 200, seatIndex: 0 }), player("b", { currentHp: 100, seatIndex: 1 }), player("c", { currentHp: 100, seatIndex: 2 })];

  it("drops passes and unknown cards", () => {
    const plays = [play("a", "wrath_05"), { playerId: "b", gamePlayerId: "gp-b", cardId: "", pass: true } as unknown as LockedPlay, play("c", "no_such_card")];
    expect(orderPlays(plays, players).map((p) => p.playerId)).toEqual(["a"]);
  });

  it("resolves the weakest first, then by seat", () => {
    const plays = [play("a", "wrath_05"), play("c", "wrath_05"), play("b", "wrath_05")];
    expect(orderPlays(plays, players).map((p) => p.playerId)).toEqual(["b", "c", "a"]);
  });

  it("puts skip-queue cards ahead of everything", () => {
    const plays = [play("b", "wrath_05"), play("a", "wrath_05", { skipQueue: true })];
    expect(orderPlays(plays, players).map((p) => p.playerId)).toEqual(["a", "b"]);
  });

  it("plays one player's cheaper card first", () => {
    const cheap = CARD_MAP["wrath_03"];
    const dear = CARD_MAP["wrath_34"];
    expect(cheap.cost).toBeLessThan(dear.cost);
    expect(orderPlays([play("a", dear.id), play("a", cheap.id)], players).map((p) => p.cardId)).toEqual([cheap.id, dear.id]);
  });

  it("does not mutate what it was given", () => {
    const plays = [play("a", "wrath_05"), play("b", "wrath_05")];
    const copy = [...plays];
    orderPlays(plays, players);
    expect(plays).toEqual(copy);
  });
});

describe("describePlay", () => {
  const me = player("me");
  const foe = player("foe", { currentHp: 300 });
  const weak = player("weak", { currentHp: 50 });

  it("names the chosen target, and says 'you' to the one it hits", () => {
    const story = describePlay(play("foe", "wrath_05", { targetPlayerId: "me" }), [me, foe, weak], "me");
    expect(story?.targetLabel).toBe("you");
    expect(story?.hitsViewer).toBe(true);
    expect(story?.caster?.id).toBe("foe");
    const other = describePlay(play("me", "wrath_05", { targetPlayerId: "foe" }), [me, foe, weak], "me");
    expect(other?.targetLabel).toBe("FOE");
    expect(other?.hitsViewer).toBe(false);
  });

  it("falls back to the weakest enemy when no target was sealed, as the engine does", () => {
    const story = describePlay(play("me", "wrath_05"), [me, foe, weak], "me");
    expect(story?.targets.map((t) => t.id)).toEqual(["weak"]);
  });

  it("describes self and everyone", () => {
    const selfCard = Object.values(CARD_MAP).find((c) => c.effects.length === 1 && c.effects[0].targetMode === "self")!;
    const aoeCard = Object.values(CARD_MAP).find((c) => c.effects.length === 1 && c.effects[0].targetMode === "aoe")!;
    expect(describePlay(play("me", selfCard.id), [me, foe, weak], "me")?.targetLabel).toBe("yourself");
    expect(describePlay(play("foe", selfCard.id), [me, foe, weak], "me")?.targetLabel).toBe("themself");
    const aoe = describePlay(play("foe", aoeCard.id), [me, foe, weak], "me");
    expect(aoe?.targetLabel).toBe("everyone else");
    expect(aoe?.hitsViewer).toBe(true);
  });

  it("returns null for a card that does not exist", () => {
    expect(describePlay(play("me", "nope"), [me, foe], "me")).toBeNull();
  });
});

describe("tallyRows", () => {
  it("lists the viewer first with each fighter's change", () => {
    const before = [player("a"), player("me")];
    const after = [player("a", { currentHp: 300 }), player("me", { currentHp: 340 })];
    const rows = tallyRows(before, after, "me");
    expect(rows.map((r) => r.id)).toEqual(["me", "a"]);
    expect(rows[0]).toMatchObject({ before: 333, after: 340, delta: 7, fell: false });
    expect(rows[1]).toMatchObject({ before: 333, after: 300, delta: -33, fell: false });
  });

  it("marks who fell this rite and floors HP at zero", () => {
    const rows = tallyRows([player("a", { currentHp: 10 })], [player("a", { currentHp: -4, isAlive: false })]);
    expect(rows[0]).toMatchObject({ after: 0, delta: -10, fell: true });
  });

  it("leaves out those who were already dead", () => {
    const before = [player("a", { isAlive: false, currentHp: 0 }), player("b")];
    const after = [player("a", { isAlive: false, currentHp: 0 }), player("b")];
    expect(tallyRows(before, after).map((r) => r.id)).toEqual(["b"]);
  });
});
