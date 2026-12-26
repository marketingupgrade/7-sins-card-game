/**
 * Who goes first when the order matters.
 *
 * Smallest share of HP left first, so when everyone would fall together the one
 * who is best off is the one left standing. It is the share and not the number,
 * because players start with different HP (scales.ts): with everyone still whole,
 * a start of 330 against 340 should not decide who goes first or who gets hit. Exact ties go by a draw that is new every rite.
 * It never looks at the seat: seats used to break ties, and at a table of four
 * the host's seat then won far less often than the last one.
 */

/** This rite's draw for one player: the same on every device, unrelated to seat or to other rites. */
export function tieRank(gameId: string, round: number, playerId: string): number {
  let h = 0x811c9dc5;
  for (const ch of `${gameId}|${round}|${playerId}`) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193);
  // Mix the bits, or players whose ids differ in one letter would draw neighbouring numbers.
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export interface HasHp { current_hp?: number | null; max_hp?: number | null }

/** Below 0 when `a` has the smaller share of their HP left. In whole numbers, so equal shares are exactly equal. */
export function byShareLeft(a: HasHp, b: HasHp): number {
  return (a.current_hp ?? 0) * (b.max_hp || 1) - (b.current_hp ?? 0) * (a.max_hp || 1);
}

/** The same two numbers from a player on screen. */
export const hpOf = (p: { currentHp: number; maxHp: number }): HasHp => ({ current_hp: p.currentHp, max_hp: p.maxHp });

/** game_players rows in the order the rules treat them this rite. */
export function inTurnOrder<T extends HasHp & { player_id: string }>(rows: readonly T[], gameId: string, round: number): T[] {
  return [...rows].sort(
    (a, b) => byShareLeft(a, b) || tieRank(gameId, round, a.player_id) - tieRank(gameId, round, b.player_id)
  );
}

/** Stored effects in the order they tick: by whom they hit, in turn order, then oldest first. */
export function inTickOrder<T extends { id: string; target_player_id: string; applied_at_round?: number | null }>(
  effects: readonly T[],
  playersInOrder: readonly { id: string }[]
): T[] {
  const place = new Map(playersInOrder.map((p, i) => [p.id, i] as const));
  return [...effects].sort(
    (a, b) =>
      (place.get(a.target_player_id) ?? 99) - (place.get(b.target_player_id) ?? 99) ||
      (a.applied_at_round ?? 0) - (b.applied_at_round ?? 0) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

/** Who has won when time runs out: the most HP, whatever they started with; an exact tie goes by the draw. */
export function mostHpFirst<T extends HasHp & { player_id: string }>(rows: readonly T[], gameId: string, round: number): T[] {
  return [...rows].sort(
    (a, b) => (b.current_hp ?? 0) - (a.current_hp ?? 0) || tieRank(gameId, round, b.player_id) - tieRank(gameId, round, a.player_id)
  );
}
