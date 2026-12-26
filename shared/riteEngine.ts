/**
 * The database side of the OFFERING, DEBT, VOWS and PACTS.
 *
 * The browser engine and the server engine are two copies of the same game.
 * These rules live here once and both call in, each passing its own Supabase
 * client, so the two cannot drift apart on them.
 *
 * A rite, with these rules:
 *   seal     validateSeal    — what a player may seal beyond their cards
 *   reveal   openReveal      — offerings land, pacts are struck or broken,
 *                              corruption is borrowed; then the cards resolve
 *   rite end closeRite       — debts are paid or bleed, pacts and offers run out
 *   new rite beginRite       — pact income, extra draws
 *   any time swearVow        — take one of the vows on offer
 */

import { inTickOrder, inTurnOrder } from "./turnOrder";
import { getCardById } from "./cardData";
import { MAX_ENERGY, type LockedPlay } from "./gameTypes";
import {
  OFFERING_FUEL,
  OFFERING_MODES,
  curseFromRow,
  curseRemaining,
  offeringOrder,
  sealedOfferingOf,
  severSaves,
  severTarget,
  severedBase,
  stokeAdds,
  stokeTarget,
  type Curse,
  type OfferingChoice,
  type OfferingMode,
  type SealedOffering,
} from "./offering";
import {
  JOINT_MULT,
  LONE_INCOME,
  DEBT_MARK,
  OATHBREAKER_MARK,
  PACT_MARK,
  PACT_OFFER_MARK,
  PACT_RITES,
  honourHeal,
  VOW_IRON_HP,
  VOW_KINDLING_FUEL,
  VOW_LONG_BURN_RITES,
  VOW_MARK,
  VOW_MALICE_MULT,
  VOWS,
  allianceStack,
  backstabDrain,
  canPact,
  debtBleed,
  isMarkerRow,
  ritesAllied,
  sealedBackstabOf,
  sealedPactOf,
  seatExtrasFromRows,
  sealedPartOf,
  spendLimit,
  vengeanceMult,
  vowOptions,
  vowSlotsOpen,
  type SealedBackstab,
  type SealedPart,
  type SealedPact,
  type SeatExtras,
  type VowId,
} from "./riteRules";

type Sb = any;

/** What a player seals besides cards. */
export interface SealExtras {
  offering?: OfferingChoice | null;
  /** player_id of the rival to ask (or accept) as an ally */
  pactWith?: string | null;
  /** Take the stack you share with your ally. */
  backstab?: boolean;
  /** End the alliance in peace. A backstab in the same seal wins. */
  part?: boolean;
}

const MARKER_RITES = 99;

function markerRow(gameId: string, cardId: string, targetId: string, sourceId: string, round: number, more: Record<string, unknown> = {}) {
  return {
    game_id: gameId,
    target_player_id: targetId,
    source_player_id: sourceId,
    effect_type: "damage",
    base_value: 0,
    applied_at_round: round,
    duration_rounds: MARKER_RITES,
    card_id: cardId,
    current_tick: 0,
    compound_pattern: "standard",
    ...more,
  };
}

async function insertMarker(sb: Sb, row: Record<string, unknown>): Promise<void> {
  const { error } = await sb.from("active_effects").insert(row);
  if (error) console.error(`[rite] marker not stored (${String(row.card_id)}): ${error.message}`);
}

async function log(sb: Sb, gameId: string, rowId: string, round: number, type: string, data: Record<string, unknown>): Promise<void> {
  await sb.from("game_log").insert({ game_id: gameId, player_id: rowId, action_type: type, action_data: data, round_number: round });
}

/** Corruption a fuel offering gives this seat. */
export function fuelFor(extras: SeatExtras | undefined): number {
  return extras?.vows.includes("kindling") ? VOW_KINDLING_FUEL : OFFERING_FUEL;
}

function curses(rows: readonly any[]): Curse[] {
  return rows.filter((r) => !isMarkerRow(r)).map(curseFromRow);
}

// ─── Seal ────────────────────────────────────────────────────
/**
 * Check what a player wants to seal and return what to store with their
 * cards. Throws with a message for the player when it is not allowed.
 */
export function validateSeal(args: {
  player: any;
  players: readonly any[];
  rows: readonly any[];
  cardIds: readonly string[];
  extras?: SealExtras | null;
}): { entries: Array<SealedOffering | SealedPact | SealedBackstab | SealedPart>; energyLeft: number; borrowed: number } {
  const { player, players, rows } = args;
  const extras = args.extras ?? {};
  const seats = seatExtrasFromRows(rows, players.map((p) => p.id));
  const mine = seats[player.id];
  const hand: string[] = player.hand || [];
  const entries: Array<SealedOffering | SealedPact | SealedBackstab | SealedPart> = [];

  let cost = 0;
  for (const id of args.cardIds) {
    if (!hand.includes(id)) throw new Error(`Card ${id} not in hand`);
    const card = getCardById(id);
    if (!card) throw new Error(`Invalid card ${id}`);
    cost += card.cost;
  }

  let fuel = 0;
  const offering = extras.offering;
  if (offering) {
    if (!OFFERING_MODES.includes(offering.mode)) throw new Error("Unknown offering");
    if (!hand.includes(offering.cardId)) throw new Error("The offered card is not in your hand");
    if (args.cardIds.includes(offering.cardId)) throw new Error("You cannot play and offer the same card");
    if (player.consumed_this_round) throw new Error("You already gave a card to the void this rite");
    const all = curses(rows);
    const alive = new Set<string>(players.filter((p) => p.is_alive).map((p) => p.id));
    if (offering.mode === "sever" && !severTarget(all, player.id)) throw new Error("There is no curse on you to sever");
    if (offering.mode === "stoke" && !stokeTarget(all, player.id, alive)) throw new Error("You have no curse on a rival to stoke");
    if (offering.mode === "fuel") fuel = fuelFor(mine);
    entries.push({ offer: offering.mode, offerCardId: offering.cardId, playerId: player.player_id, gamePlayerId: player.id });
  }

  const limit = spendLimit(player.current_energy ?? 0, fuel, mine?.debt?.points ?? 0);
  if (cost > limit.total) {
    throw new Error(limit.credit > 0 ? "That costs more than you can borrow" : "Not enough corruption");
  }

  if (extras.pactWith) {
    const other = players.find((p) => p.player_id === extras.pactWith);
    if (!other || !other.is_alive || other.id === player.id) throw new Error("No such rival to ally with");
    const aliveCount = players.filter((p) => p.is_alive).length;
    if (!canPact(mine, seats[other.id], aliveCount)) throw new Error("You cannot ally with them now");
    entries.push({ pact: other.player_id, playerId: player.player_id, gamePlayerId: player.id });
  }

  if (extras.backstab) {
    const ally = mine?.pact ? players.find((p) => p.id === mine.pact!.partnerId) : undefined;
    if (!ally || !ally.is_alive) throw new Error("You have no ally to backstab");
    entries.push({ backstab: ally.player_id, playerId: player.player_id, gamePlayerId: player.id });
  }

  if (extras.part && !extras.backstab) {
    const ally = mine?.pact ? players.find((p) => p.id === mine.pact!.partnerId) : undefined;
    if (!ally || !ally.is_alive) throw new Error("You have no ally to part with");
    entries.push({ part: ally.player_id, playerId: player.player_id, gamePlayerId: player.id });
  }

  return { entries, energyLeft: Math.max(0, limit.own - cost), borrowed: Math.max(0, cost - limit.own) };
}

// ─── Reveal ──────────────────────────────────────────────────
export interface RevealContext {
  /** player_ids whose damage is raised by the Vow of Malice */
  malice: Set<string>;
  /** player_id → their ally's player_id, for alliances that hold through this reveal */
  partnerOf: Map<string, string>;
  /** "victim>traitor" by player_id → how much harder the stabbed hit the one who stabbed them, from the next rite */
  grudges: Map<string, number>;
  /** "caster>rival" by player_id: allies who aim damage at the same rival this rite */
  joint: Set<string>;
}

/** Does this card put damage on the one rival it is aimed at? */
export function aimsDamageAt(play: Pick<LockedPlay, "cardId" | "targetPlayerId">, targetPlayerId: string): boolean {
  if (play.targetPlayerId !== targetPlayerId) return false;
  const card = getCardById(play.cardId);
  return !!card && card.effects.some((e) => e.targetMode === "single" && e.type === "damage");
}

/** The rivals two allies both aim damage at, by player_id. */
export function sharedTargets(a: string, b: string, plays: readonly LockedPlay[]): string[] {
  const aims = (who: string) =>
    plays
      .filter((play) => play.playerId === who && !!play.targetPlayerId && play.targetPlayerId !== a && play.targetPlayerId !== b && aimsDamageAt(play, play.targetPlayerId))
      .map((play) => play.targetPlayerId as string);
  const theirs = aims(b);
  return aims(a).filter((t, i, all) => all.indexOf(t) === i && theirs.includes(t));
}

/**
 * Run at the start of the reveal, before any card lands.
 * `players` are the game_players rows; their hand and energy are kept in step.
 */
export async function openReveal(sb: Sb, gameId: string, round: number, players: any[], lockedPlays: readonly LockedPlay[]): Promise<RevealContext> {
  const { data } = await sb.from("active_effects").select("*").eq("game_id", gameId);
  let rows: any[] = data || [];
  const ids = players.map((p) => p.id);
  const alive = players.filter((p) => p.is_alive);
  let seats = seatExtrasFromRows(rows, ids);

  // 1. OFFERINGS — severs, then stokes, then fuel; within each, in turn order (`players` comes sorted).
  const offerings = alive
    .map((p) => ({ p, o: sealedOfferingOf(p.locked_cards) }))
    .filter((x): x is { p: any; o: SealedOffering } => !!x.o && (x.p.hand || []).includes(x.o.offerCardId))
    .sort((a, b) => offeringOrder(a.o.offer) - offeringOrder(b.o.offer));

  for (const { p, o } of offerings) {
    const mine = seats[p.id];
    const all = curses(rows);
    const aliveIds = new Set<string>(alive.map((x) => x.id));
    let mode: OfferingMode = o.offer;
    let curse: Curse | null = null;
    if (mode === "sever") curse = severTarget(all, p.id);
    if (mode === "stoke") curse = stokeTarget(all, p.id, aliveIds);
    // An offering that finds nothing to cut or feed is not wasted: it burns as fuel.
    if (!curse) mode = "fuel";

    // One copy goes to the void; a second copy of the same card stays in hand.
    const gone = (p.hand as string[]).indexOf(o.offerCardId);
    p.hand = (p.hand as string[]).filter((_, i) => i !== gone);
    const update: Record<string, unknown> = { hand: p.hand, consumed_this_round: true };
    let value = 0;

    if (mode === "sever" && curse) {
      const newBase = mine.vows.includes("clean_cut") ? 0 : severedBase(curse.baseValue);
      value = newBase === 0 ? curseRemaining(curse) : severSaves(curse);
      if (newBase <= 0) {
        await sb.from("active_effects").delete().eq("id", curse.id);
        rows = rows.filter((r) => r.id !== curse!.id);
      } else {
        await sb.from("active_effects").update({ base_value: newBase }).eq("id", curse.id);
        rows = rows.map((r) => (r.id === curse!.id ? { ...r, base_value: newBase } : r));
      }
    } else if (mode === "stoke" && curse) {
      const extra = mine.vows.includes("long_burn") ? VOW_LONG_BURN_RITES : 1;
      for (let i = 0; i < extra; i++) value += stokeAdds({ ...curse, duration: curse.duration + i });
      await sb.from("active_effects").update({ duration_rounds: curse.duration + extra }).eq("id", curse.id);
      rows = rows.map((r) => (r.id === curse!.id ? { ...r, duration_rounds: curse!.duration + extra } : r));
    } else {
      value = fuelFor(mine);
      p.current_energy = Math.min((p.current_energy ?? 0) + value, MAX_ENERGY);
      update.current_energy = p.current_energy;
    }

    await sb.from("game_players").update(update).eq("id", p.id);
    const curseRow = curse ? rows.find((r) => r.id === curse!.id) ?? null : null;
    await log(sb, gameId, p.id, round, "offering", {
      mode,
      asked: o.offer,
      cardId: o.offerCardId,
      cardName: getCardById(o.offerCardId)?.name ?? o.offerCardId,
      value,
      curseCardId: curse ? (data || []).find((r: any) => r.id === curse!.id)?.card_id ?? null : null,
      curseOn: curse?.targetId ?? null,
      ended: mode === "sever" && !curseRow,
    });
  }

  // 2. BACKSTABS — the stack goes into the ally before any card lands.
  const stabs: Array<{ by: any; on: any; stack: number }> = [];
  for (const p of alive) {
    const pact = seats[p.id]?.pact;
    if (!pact) continue;
    const ally = alive.find((x) => x.id === pact.partnerId);
    if (!ally) continue;
    // Aiming a damage card at your own ally is a backstab too, whatever button was pressed.
    const meant = !!sealedBackstabOf(p.locked_cards) || lockedPlays.some((play) => play.playerId === p.player_id && aimsDamageAt(play, ally.player_id));
    if (meant) stabs.push({ by: p, on: ally, stack: allianceStack(ritesAllied(pact, round)) });
  }
  const fresh = new Set<string>();
  for (const { by, on, stack } of stabs) {
    // The last sinner standing has won, even when everyone draws a knife at once.
    if (alive.filter((x) => x.is_alive).length <= 1) break;
    const mutual = stabs.some((x) => x.by.id === on.id);
    const drained = mutual ? 0 : backstabDrain(stack);
    on.current_hp = Math.max(0, (on.current_hp ?? 0) - stack);
    on.is_alive = on.current_hp > 0;
    await sb.from("game_players").update({ current_hp: on.current_hp, is_alive: on.is_alive }).eq("id", on.id);
    if (drained > 0) {
      by.current_hp = Math.min(by.max_hp ?? by.current_hp + drained, (by.current_hp ?? 0) + drained);
      await sb.from("game_players").update({ current_hp: by.current_hp }).eq("id", by.id);
    }
    const mark = markerRow(gameId, OATHBREAKER_MARK, by.id, on.id, round);
    await insertMarker(sb, mark);
    rows.push(mark);
    fresh.add(`${on.id}>${by.id}`);
    await log(sb, gameId, by.id, round, "betrayal", { partner: on.id, stack, drained, mutual, killed: !on.is_alive });
  }
  if (stabs.length > 0) {
    const broken = new Set<string>();
    for (const { by, on } of stabs) {
      broken.add(by.id);
      broken.add(on.id);
    }
    const dead = rows.filter((r) => r.card_id === PACT_MARK && broken.has(r.target_player_id));
    for (const r of dead) if (r.id) await sb.from("active_effects").delete().eq("id", r.id);
    rows = rows.filter((r) => !dead.includes(r));
  }
  seats = seatExtrasFromRows(rows, ids);

  // 3. PARTINGS — either ally can end it in peace: both heal a share of the stack.
  const parted = new Set<string>();
  for (const p of alive) {
    const pact = seats[p.id]?.pact;
    if (!pact || parted.has(p.id) || !sealedPartOf(p.locked_cards)) continue;
    const ally = alive.find((x) => x.id === pact.partnerId && x.is_alive);
    if (!ally || !p.is_alive) continue;
    const held = ritesAllied(pact, round);
    const heal = honourHeal(held);
    for (const x of [p, ally]) {
      parted.add(x.id);
      if (heal <= 0) continue;
      x.current_hp = Math.min(x.max_hp ?? Infinity, (x.current_hp ?? 0) + heal);
      await sb.from("game_players").update({ current_hp: x.current_hp }).eq("id", x.id);
    }
    await log(sb, gameId, p.id, round, "pact", { kind: "honoured", partner: ally.id, heal, rites: held, early: true });
  }
  if (parted.size > 0) {
    const over = rows.filter((r) => r.card_id === PACT_MARK && parted.has(r.target_player_id));
    for (const r of over) if (r.id) await sb.from("active_effects").delete().eq("id", r.id);
    rows = rows.filter((r) => !over.includes(r));
    seats = seatExtrasFromRows(rows, ids);
  }

  // 4. PACTS — struck when both sides ask, in this rite or across two.
  const asks = alive
    .map((p) => ({ p, ask: sealedPactOf(p.locked_cards) }))
    .filter((x): x is { p: any; ask: SealedPact } => !!x.ask);
  const struck = new Set<string>();
  for (const { p, ask } of asks) {
    if (struck.has(p.id)) continue;
    const other = alive.find((x) => x.player_id === ask.pact);
    if (!other || other.id === p.id) continue;
    if (!canPact(seats[p.id], seats[other.id], alive.length)) continue;
    const mutual = asks.some((x) => x.p.id === other.id && x.ask.pact === p.player_id) || seats[p.id].pactOffersFrom.includes(other.id);
    const stale = rows.filter(
      (r) => r.card_id === PACT_OFFER_MARK && (r.source_player_id === p.id || (mutual && r.source_player_id === other.id))
    );
    for (const r of stale) if (r.id) await sb.from("active_effects").delete().eq("id", r.id);
    rows = rows.filter((r) => !stale.includes(r));
    if (mutual) {
      for (const [a, b] of [[p, other], [other, p]]) {
        const row = markerRow(gameId, PACT_MARK, a.id, b.id, round, { duration_rounds: PACT_RITES });
        await insertMarker(sb, row);
        rows.push(row);
      }
      struck.add(p.id);
      struck.add(other.id);
      await log(sb, gameId, p.id, round, "pact", { kind: "struck", partner: other.id, rites: PACT_RITES });
    } else {
      const row = markerRow(gameId, PACT_OFFER_MARK, other.id, p.id, round, { duration_rounds: 1 });
      await insertMarker(sb, row);
      rows.push(row);
      await log(sb, gameId, p.id, round, "pact", { kind: "offered", partner: other.id });
    }
    seats = seatExtrasFromRows(rows, ids);
  }

  // 5. DEBT — whatever the sealed cards cost beyond a player's corruption is borrowed now.
  for (const p of alive) {
    const hand: string[] = p.hand || [];
    const cost = lockedPlays
      .filter((play) => play.playerId === p.player_id && hand.includes(play.cardId))
      .reduce((sum, play) => sum + (getCardById(play.cardId)?.cost ?? 0), 0);
    const energy = p.current_energy ?? 0;
    if (cost <= energy) continue;
    const owed = seats[p.id]?.debt?.points ?? 0;
    const borrowed = Math.min(cost - energy, spendLimit(energy, 0, owed).credit);
    if (borrowed <= 0) continue;
    const existing = rows.find((r) => r.card_id === DEBT_MARK && r.target_player_id === p.id);
    if (existing?.id) {
      await sb.from("active_effects").update({ base_value: owed + borrowed }).eq("id", existing.id);
    } else {
      await insertMarker(sb, markerRow(gameId, DEBT_MARK, p.id, p.id, round, { base_value: borrowed }));
    }
    p.current_energy = energy + borrowed;
    await sb.from("game_players").update({ current_energy: p.current_energy }).eq("id", p.id);
    await log(sb, gameId, p.id, round, "debt", { kind: "borrowed", borrowed, owed: owed + borrowed });
  }

  const partnerOf = new Map<string, string>();
  const malice = new Set<string>();
  for (const p of players) {
    const seat = seats[p.id];
    if (seat?.vows.includes("malice")) malice.add(p.player_id);
    // A pact struck in this very reveal starts with the next rite.
    if (seat?.pact && !struck.has(p.id)) {
      const partner = players.find((x) => x.id === seat.pact!.partnerId);
      if (partner) partnerOf.set(p.player_id, partner.player_id);
    }
  }
  // Allies who aim damage at the same rival strike together.
  const joint = new Set<string>();
  for (const p of players) {
    const mate = partnerOf.get(p.player_id);
    if (!mate || p.player_id > mate) continue;
    const other = players.find((x) => x.player_id === mate);
    for (const target of sharedTargets(p.player_id, mate, lockedPlays)) {
      const rival = players.find((x) => x.player_id === target);
      if (!rival?.is_alive || !p.is_alive || !other?.is_alive) continue;
      joint.add(`${p.player_id}>${target}`);
      joint.add(`${mate}>${target}`);
      await log(sb, gameId, p.id, round, "pact", { kind: "joint", partner: other.id, on: rival.id, percent: Math.round((JOINT_MULT - 1) * 100) });
    }
  }
  const grudges = new Map<string, number>();
  for (const p of players) {
    for (const rowId of seats[p.id]?.betrayedBy ?? []) {
      const traitor = players.find((x) => x.id === rowId);
      if (traitor && !fresh.has(`${p.id}>${rowId}`)) {
        grudges.set(`${p.player_id}>${traitor.player_id}`, vengeanceMult(round - (seats[p.id].betrayedAt[rowId] ?? round)));
      }
    }
  }
  return { malice, partnerOf, grudges, joint };
}

/** Base value of a damage effect once vows, vengeance and a joint strike are counted. */
export function revealBase(ctx: RevealContext, base: number, effectType: string, casterPlayerId: string, targetPlayerId: string): number {
  if (effectType !== "damage" || casterPlayerId === targetPlayerId) return base;
  let out = base;
  if (ctx.malice.has(casterPlayerId)) out *= VOW_MALICE_MULT;
  const aim = `${casterPlayerId}>${targetPlayerId}`;
  out *= ctx.grudges.get(aim) ?? 1;
  if (ctx.joint.has(aim)) out *= JOINT_MULT;
  return Math.round(out);
}

/** The rival a caster's untargeted, duo and area cards pass over, if they hold a pact. */
export function sparedBy(ctx: RevealContext, casterPlayerId: string): string | undefined {
  return ctx.partnerOf.get(casterPlayerId);
}

// ─── Rite end ────────────────────────────────────────────────
/**
 * Run when a rite ends, after the curses have ticked. Unspent corruption
 * pays debt; what is still owed bleeds. Pacts and offers past their time end.
 * `newRound` is the rite about to begin.
 */
export async function closeRite(sb: Sb, gameId: string, newRound: number): Promise<void> {
  const [{ data: playerData }, { data: rowData }] = await Promise.all([
    sb.from("game_players").select("*").eq("game_id", gameId),
    sb.from("active_effects").select("*").eq("game_id", gameId),
  ]);
  const players: any[] = playerData || [];
  // Debts bleed in turn order too: smallest share of HP left first.
  const rows: any[] = inTickOrder((rowData || []).filter(isMarkerRow) as any[], inTurnOrder(players, gameId, newRound));
  if (rows.length === 0) return;
  const seats = seatExtrasFromRows(rows, players.map((p) => p.id));
  const byId = new Map<string, any>(players.map((p) => [p.id, p]));
  const aliveCount = players.filter((p) => p.is_alive).length;
  const standing = () => players.filter((p) => p.is_alive).length;

  for (const row of rows) {
    const cardId = row.card_id as string;
    const seat = byId.get(row.target_player_id);

    if (cardId === DEBT_MARK) {
      if (!seat || !seat.is_alive) {
        await sb.from("active_effects").delete().eq("id", row.id);
        continue;
      }
      const owed = row.base_value ?? 0;
      const energy = seat.current_energy ?? 0;
      const paid = Math.min(energy, owed);
      const left = owed - paid;
      if (left <= 0) {
        await sb.from("active_effects").delete().eq("id", row.id);
        await sb.from("game_players").update({ current_energy: energy - paid }).eq("id", seat.id);
        seat.current_energy = energy - paid;
        await log(sb, gameId, seat.id, newRound - 1, "debt", { kind: "cleared", paid });
        continue;
      }
      // The last sinner standing has won: a debt cannot take the game back.
      if (standing() <= 1) {
        await sb.from("game_players").update({ current_energy: energy - paid }).eq("id", seat.id);
        await sb.from("active_effects").update({ base_value: left }).eq("id", row.id);
        continue;
      }
      const rites = row.current_tick ?? 0;
      const bleed = debtBleed(left, rites, seats[seat.id]?.vows.includes("forgiven"));
      const hp = Math.max(0, (seat.current_hp ?? 0) - bleed);
      seat.current_hp = hp;
      seat.current_energy = energy - paid;
      seat.is_alive = hp > 0;
      await sb.from("game_players").update({ current_energy: seat.current_energy, current_hp: hp, is_alive: seat.is_alive }).eq("id", seat.id);
      await sb.from("active_effects").update({ base_value: left, current_tick: rites + 1 }).eq("id", row.id);
      await log(sb, gameId, seat.id, newRound - 1, "debt", { kind: "bled", paid, bleed, owed: left, rites: rites + 1 });
    } else if (cardId === PACT_MARK) {
      const partner = byId.get(row.source_player_id);
      const over = newRound > (row.applied_at_round ?? 0) + (row.duration_rounds ?? 0);
      if (over && seat?.is_alive && partner?.is_alive && aliveCount > 2) {
        const heal = honourHeal(row.duration_rounds ?? 0);
        const hp = Math.min(seat.max_hp ?? Infinity, (seat.current_hp ?? 0) + heal);
        seat.current_hp = hp;
        await sb.from("game_players").update({ current_hp: hp }).eq("id", seat.id);
        await log(sb, gameId, seat.id, newRound - 1, "pact", { kind: "honoured", partner: partner.id, heal, rites: row.duration_rounds ?? 0 });
      }
      if (over || !seat?.is_alive || !partner?.is_alive || aliveCount <= 2) {
        await sb.from("active_effects").delete().eq("id", row.id);
      }
    } else if (cardId === PACT_OFFER_MARK) {
      if (newRound > (row.applied_at_round ?? 0) + 1 || !seat?.is_alive) {
        await sb.from("active_effects").delete().eq("id", row.id);
      }
    }
  }
}

// ─── New rite ────────────────────────────────────────────────
/**
 * Run after every living player has had their corruption and their card for
 * the new rite. `draw` draws one more card for a seat (by game_players row id).
 */
export async function beginRite(sb: Sb, gameId: string, draw: (rowId: string) => Promise<void>): Promise<void> {
  const { data: rowData } = await sb.from("active_effects").select("*").eq("game_id", gameId);
  let rows: any[] = (rowData || []).filter(isMarkerRow);
  if (rows.length === 0) return;
  const { data: playerData } = await sb.from("game_players").select("*").eq("game_id", gameId);
  const players: any[] = (playerData || []).filter((p: any) => p.is_alive);
  // A death after closeRite (Endurance, or a debt that bled out) leaves an alliance with
  // the dead: it would block a new ally and the income for standing alone.
  const living = new Set<string>(players.map((p) => p.id));
  const stale = rows.filter(
    (r) => r.card_id === PACT_MARK && (players.length <= 2 || !living.has(r.target_player_id) || !living.has(r.source_player_id))
  );
  for (const r of stale) await sb.from("active_effects").delete().eq("id", r.id);
  rows = rows.filter((r) => !stale.includes(r));
  const seats = seatExtrasFromRows(rows, players.map((p) => p.id));
  for (const p of players) {
    const seat = seats[p.id];
    if (!seat.pact && players.length > 2 && players.some((x) => seats[x.id].pact)) {
      const energy = Math.min((p.current_energy ?? 0) + LONE_INCOME, MAX_ENERGY);
      if (energy !== p.current_energy) await sb.from("game_players").update({ current_energy: energy }).eq("id", p.id);
    }
    if (seat.vows.includes("hoard")) await draw(p.id);
  }
}

// ─── Vows ────────────────────────────────────────────────────
/** The vows a seat may choose from right now; empty when no slot is open. */
export function openVowChoices(gameId: string, rowId: string, round: number, held: readonly VowId[]): VowId[] {
  if (held.length >= vowSlotsOpen(round)) return [];
  return vowOptions(`${gameId}:${rowId}`, held.length, held);
}

export async function swearVow(sb: Sb, gameId: string, playerId: string, vowId: VowId): Promise<{ success: boolean; message: string }> {
  const { data: game } = await sb.from("games").select("*").eq("id", gameId).single();
  if (!game || game.status !== "active") return { success: false, message: "Game not active" };
  const { data: player } = await sb.from("game_players").select("*").eq("game_id", gameId).eq("player_id", playerId).single();
  if (!player || !player.is_alive) return { success: false, message: "Only the living can swear" };
  const { data: rowData } = await sb.from("active_effects").select("*").eq("game_id", gameId).eq("target_player_id", player.id);
  const held = seatExtrasFromRows(rowData || [], [player.id])[player.id].vows;
  const choices = openVowChoices(gameId, player.id, game.current_round, held);
  if (!choices.includes(vowId)) return { success: false, message: "That vow is not on offer" };

  await insertMarker(sb, markerRow(gameId, `${VOW_MARK}${vowId}`, player.id, player.id, game.current_round));
  if (vowId === "iron") {
    await sb
      .from("game_players")
      .update({ max_hp: (player.max_hp ?? 0) + VOW_IRON_HP, current_hp: (player.current_hp ?? 0) + VOW_IRON_HP })
      .eq("id", player.id);
  }
  await log(sb, gameId, player.id, game.current_round, "vow", { vow: vowId, name: VOWS[vowId].name });
  return { success: true, message: `${VOWS[vowId].name} sworn.` };
}
