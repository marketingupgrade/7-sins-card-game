/**
 * Who goes first when the order matters.
 *
 * Fewest HP first, so when everyone would fall together the one with the most
 * HP is the one left standing. Exact ties go by a draw that is new every rite.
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

/** game_players rows in the order the rules treat them this rite. */
export function inTurnOrder<T extends { current_hp?: number | null; player_id: string }>(rows: readonly T[], gameId: string, round: number): T[] {
  return [...rows].sort(
    (a, b) => (a.current_hp ?? 0) - (b.current_hp ?? 0) || tieRank(gameId, round, a.player_id) - tieRank(gameId, round, b.player_id)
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
