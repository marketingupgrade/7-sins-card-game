/**
 * How a phantom (bot) uses the OFFERING, DEBT, VOWS and PACTS.
 * Pure: it reads the table and returns a plan; the bot engine carries it out.
 */

import { getCardById } from "./cardData";
import { MAX_ENERGY, getCompoundTickValue, type CardDefinition } from "./gameTypes";
import { curseFromRow, curseRemaining, severSaves, severTarget, stokeAdds, stokeTarget, type OfferingChoice, type OfferingMode } from "./offering";
import { DEBT_LIMIT, VOW_LONG_BURN_RITES, allianceStack, canPact, isMarkerRow, ritesAllied, seatExtrasFromRows, type SeatExtras, type VowId } from "./riteRules";
import { aimsDamageAt, fuelFor, openVowChoices } from "./riteEngine";

export type BotTemper = "aggressive" | "defensive" | "opportunistic" | "balanced";

/**
 * How often a bot makes an offering when one is worth making. The bots are
 * meant to be beatable while a newcomer learns these rules. Measured over
 * 1,050 mirror games against three bots at this setting: a player who only
 * plays cards wins 17%, one who always offers for fuel 33%, one who picks the
 * best offering and borrows with care 40%. At 1.0 the first figure is 6%.
 */
export const BOT_KEENNESS = 0.25;
/** How often a bot takes a loan it judges worth taking. */
export const BOT_BORROWING = 0.3;
/**
 * In a duel everything a phantom does lands on the one player facing it, so
 * it reaches for the void and for credit this much less often.
 */
export const BOT_DUEL_RESTRAINT = 0.5;
/** What one point of corruption is worth to a bot, in damage. */
const FUEL_WORTH = 16;
/** A bot borrows only for a card worth at least this much per point borrowed. */
const BORROW_WORTH = 45;

const EFFECT_WEIGHT: Record<string, number> = {
  damage: 1, self_damage: -0.8, heal_gain: 0.8, heal_steal: 0.8, shield_gain: 0.9, shield_steal: 0.9,
  energy_regen: 2, energy_gain: 2, energy_steal: 1.5, heal_block: 0.6, shield_block: 0.6, energy_block: 0.6,
  affliction_amplify: 0.7, affliction_transfer: 0.7, draw_boost: 1.5, draw_reduction: 0.5, discard_burn: 0.4,
};

/** A rough worth for a card: everything it does over its whole run, weighted. */
export function cardWorth(card: CardDefinition, rivals = 3): number {
  return card.effects.reduce((sum, e) => {
    let total = 0;
    for (let t = 0; t < e.duration; t++) total += getCompoundTickValue(e.baseValue, card.compoundPattern, t);
    const reach = e.targetMode === "aoe" ? rivals : e.targetMode === "duo" ? Math.min(2, rivals) : 1;
    return sum + total * (EFFECT_WEIGHT[e.type] ?? 0) * reach;
  }, 0);
}

const VOW_TASTE: Record<BotTemper, VowId[]> = {
  aggressive: ["malice", "long_burn", "kindling", "hoard", "iron", "clean_cut", "forgiven"],
  defensive: ["iron", "clean_cut", "forgiven", "hoard", "kindling", "malice", "long_burn"],
  opportunistic: ["kindling", "hoard", "long_burn", "malice", "iron", "forgiven", "clean_cut"],
  balanced: ["hoard", "iron", "malice", "kindling", "clean_cut", "long_burn", "forgiven"],
};

const BETRAY_CHANCE: Record<BotTemper, number> = { aggressive: 0.6, opportunistic: 0.5, balanced: 0.25, defensive: 0.1 };
/** The bigger the stack, the harder it is to resist: how much of that chance applies after 0, 1, 2 … rites allied. */
const TEMPTATION: readonly number[] = [0, 0, 0.05, 0.15, 0.35, 0.6, 1];
/** How often a phantom that does not strike ends the alliance in peace, once three rites have passed. */
const PART_CHANCE: Record<BotTemper, number> = { aggressive: 0.04, opportunistic: 0.08, balanced: 0.12, defensive: 0.2 };
const PART_FROM = 3;
/** How often a phantom aims where its ally already aims. */
const FOLLOW_CHANCE = 0.7;

export interface BotRitePlan {
  /** A vow to swear before sealing. */
  vow: VowId | null;
  offering: OfferingChoice | null;
  /** Corruption the bot's offering adds, to spend this rite. */
  fuel: number;
  /** player_id to offer or accept a pact with. */
  pactWith: string | null;
  /** player_id of an ally the bot will not aim at. */
  spare: string | null;
  /** player_id of an ally the bot backstabs this rite. */
  betray: string | null;
  /** The bot ends its alliance in peace this rite. */
  part: boolean;
  /** player_id of the rival its ally already aims damage at: strike together. */
  follow: string | null;
  /** A card to play on credit, sealed before anything else. */
  borrowFor: string | null;
}

export function planBotRite(args: {
  gameId: string;
  round: number;
  bot: any;
  players: readonly any[];
  rows: readonly any[];
  temper: BotTemper;
  /** Is this player_id another bot? Bots do not make pacts with each other. */
  isBot?: (playerId: string) => boolean;
  random?: () => number;
}): BotRitePlan {
  const { bot, players, rows, temper, round } = args;
  const random = args.random ?? Math.random;
  // Bots never bind themselves to each other: a pact between phantoms would be
  // two of them ganging up on the living players at the table.
  const human = (p: any) => !(args.isBot?.(p.player_id) ?? false);
  const alive = players.filter((p) => p.is_alive);
  const rivals = alive.filter((p) => p.id !== bot.id);
  const seats = seatExtrasFromRows(rows, players.map((p) => p.id));
  const mine: SeatExtras = seats[bot.id];
  const plan: BotRitePlan = { vow: null, offering: null, fuel: 0, pactWith: null, spare: null, betray: null, part: false, follow: null, borrowFor: null };
  if (rivals.length === 0) return plan;
  // A game that began as a duel, not the last two of a larger table.
  const restraint = players.length === 2 ? BOT_DUEL_RESTRAINT : 1;

  // VOW — the first on offer that suits the bot's temper.
  const choices = openVowChoices(args.gameId, bot.id, round, mine.vows);
  if (choices.length > 0) plan.vow = VOW_TASTE[temper].find((v) => choices.includes(v)) ?? choices[0];
  const vows = plan.vow ? [...mine.vows, plan.vow] : mine.vows;

  // OFFERING — give up the weakest card for whichever use is worth most.
  const hand: string[] = bot.hand || [];
  const cards = hand.map((id) => getCardById(id)).filter((c): c is CardDefinition => !!c);
  const worth = (c: CardDefinition) => cardWorth(c, rivals.length);
  let energy = bot.current_energy ?? 0;
  if (cards.length >= 2 && !bot.consumed_this_round) {
    const weakest = [...cards].sort((a, b) => worth(a) - worth(b))[0];
    const curses = rows.filter((r) => !isMarkerRow(r)).map(curseFromRow);
    const cut = severTarget(curses, bot.id);
    const feed = stokeTarget(curses, bot.id, new Set<string>(alive.map((p) => p.id)));
    const hurt = (bot.current_hp ?? 0) / Math.max(1, bot.max_hp ?? 1) < 0.5;
    const fuelGain = vows.includes("kindling") ? 2 : fuelFor(mine);
    const value: Record<OfferingMode, number> = {
      fuel: energy >= MAX_ENERGY ? 0 : FUEL_WORTH * fuelGain,
      sever: cut ? (vows.includes("clean_cut") ? curseRemaining(cut) : severSaves(cut)) * (temper === "defensive" || hurt ? 1.4 : 1) : 0,
      stoke: feed ? stokeAdds(feed) * (vows.includes("long_burn") ? VOW_LONG_BURN_RITES : 1) * (temper === "aggressive" ? 1.3 : 1) : 0,
    };
    const mode = (Object.keys(value) as OfferingMode[]).sort((a, b) => value[b] - value[a])[0];
    // Not worth a card unless it buys something real.
    if (value[mode] >= Math.max(8, worth(weakest) * 0.5) && random() < BOT_KEENNESS * restraint) {
      plan.offering = { cardId: weakest.id, mode };
      if (mode === "fuel") {
        plan.fuel = Math.min(fuelGain, MAX_ENERGY - energy);
        energy += plan.fuel;
      }
    }
  }

  // DEBT — borrow only for a card that is clearly worth it, never while already in debt.
  const hpShare = (bot.current_hp ?? 0) / Math.max(1, bot.max_hp ?? 1);
  if (!mine.debt && hpShare > (temper === "aggressive" ? 0.35 : temper === "defensive" ? 0.7 : 0.5)) {
    const playable = cards.filter((c) => c.id !== plan.offering?.cardId);
    const bestNow = Math.max(0, ...playable.filter((c) => c.cost <= energy).map(worth));
    const onCredit = playable
      .filter((c) => c.cost > energy && c.cost <= energy + DEBT_LIMIT)
      .filter((c) => worth(c) >= BORROW_WORTH * (c.cost - energy) && worth(c) >= bestNow * 1.5)
      .sort((a, b) => worth(b) - worth(a))[0];
    if (onCredit && random() < BOT_BORROWING * restraint) plan.borrowFor = onCredit.id;
  }

  // PACTS
  const hpLeader = [...rivals].sort((a, b) => b.current_hp - a.current_hp)[0];
  if (mine.pact) {
    const partner = alive.find((p) => p.id === mine.pact!.partnerId);
    if (partner) {
      const held = ritesAllied(mine.pact, round);
      const lethal = held > 0 && allianceStack(held) >= partner.current_hp;
      const tempting = partner.id === hpLeader.id || partner.current_hp / Math.max(1, partner.max_hp ?? 1) < 0.3;
      const pull = BETRAY_CHANCE[temper] * TEMPTATION[Math.min(held, TEMPTATION.length - 1)];
      const nerve = lethal ? Math.max(0.6, BETRAY_CHANCE[temper]) : tempting ? pull : pull * 0.4;
      if (nerve > 0 && rivals.length >= 2 && random() < nerve) plan.betray = partner.player_id;
      else if (rivals.length >= 2) {
        plan.spare = partner.player_id;
        // Hurt, the heal is worth more than a bigger stack.
        plan.part = held >= PART_FROM && round < mine.pact.untilRound && random() < PART_CHANCE[temper] * (hpShare < 0.4 ? 2 : 1);
        const sealed: any[] = Array.isArray(partner.locked_cards) ? partner.locked_cards : [];
        const aim = sealed.find((play) => rivals.some((r) => r.id !== partner.id && aimsDamageAt(play, r.player_id)));
        if (aim && random() < FOLLOW_CHANCE) plan.follow = aim.targetPlayerId;
      }
    }
  } else if (!mine.oathbreaker && alive.length > 2) {
    const asking = mine.pactOffersFrom
      .map((id) => alive.find((p) => p.id === id))
      .find((p) => p && human(p) && canPact(mine, seats[p.id], alive.length));
    if (asking) {
      // Wary of binding itself to whoever is running away with the game.
      const runaway = asking.id === hpLeader.id && asking.current_hp > (bot.current_hp ?? 0) * 1.25;
      if (random() < (runaway ? 0.25 : 0.8)) plan.pactWith = asking.player_id;
    } else if (!mine.pactOfferTo && round >= 2 && random() < 0.12) {
      const wanted = rivals.filter((p) => human(p) && p.id !== hpLeader.id && canPact(mine, seats[p.id], alive.length));
      if (wanted.length > 0) plan.pactWith = wanted[Math.floor(random() * wanted.length)].player_id;
    }
  }

  return plan;
}
