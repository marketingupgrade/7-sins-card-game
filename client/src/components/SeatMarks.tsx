/**
 * SeatMarks — the small tags beside a fighter's name: vows sworn, debt owed,
 * a pact, a broken oath. Nothing is rendered for a seat that has none.
 */

import { memo } from "react";
import type { PlayerState } from "@shared/gameTypes";
import { VOWS } from "@shared/riteRules";
import { extrasOf } from "@/lib/riteView";

interface SeatMarksProps {
  player: PlayerState;
  /** The player looking at the board. */
  viewer?: PlayerState | null;
  players: readonly PlayerState[];
  round: number;
  className?: string;
}

const TAG = "text-[9px] font-black uppercase leading-none px-1 py-[3px] rounded shrink-0 whitespace-nowrap";

const SeatMarks = memo(function SeatMarks({ player, viewer, players, round, className = "" }: SeatMarksProps) {
  const seat = extrasOf(player);
  if (!player.isAlive) return null;
  const partner = seat.pact ? players.find((p) => p.gamePlayerId === seat.pact!.partnerId) : undefined;
  const offersViewer = !!viewer && viewer.id !== player.id && extrasOf(viewer).pactOffersFrom.includes(player.gamePlayerId);
  if (seat.vows.length === 0 && !seat.debt && !partner && !seat.oathbreaker && !offersViewer) return null;

  return (
    <span className={`inline-flex items-center gap-1 min-w-0 ${className}`} data-seat-marks={player.id} style={{ fontFamily: "var(--font-heading)" }}>
      {seat.vows.length > 0 && (
        <span
          className={TAG}
          style={{ background: "oklch(0.8 0.14 85 / 0.14)", color: "oklch(0.86 0.13 85)", letterSpacing: "0.12em" }}
          title={seat.vows.map((v) => `${VOWS[v].name}: ${VOWS[v].text}`).join("\n")}
          data-mark="vows"
        >
          {"✦".repeat(seat.vows.length)}
        </span>
      )}
      {seat.debt && (
        <span
          className={TAG}
          style={{ background: "oklch(0.55 0.22 28 / 0.22)", color: "oklch(0.8 0.17 40)" }}
          title={`Owes ${seat.debt.points} corruption. It bleeds HP every rite until it is paid.`}
          data-mark="debt"
        >
          Owes {seat.debt.points}
        </span>
      )}
      {partner && seat.pact && (
        <span
          className={TAG}
          style={{ background: "oklch(0.7 0.12 200 / 0.18)", color: "oklch(0.82 0.11 200)" }}
          title={`Bound by a pact with ${partner.username} for ${Math.max(0, seat.pact.untilRound - round + 1)} more rites.`}
          data-mark="pact"
        >
          Pact · {viewer && partner.id === viewer.id ? "you" : partner.username.slice(0, 10)}
        </span>
      )}
      {offersViewer && (
        <span className={TAG} style={{ background: "oklch(0.7 0.12 200 / 0.18)", color: "oklch(0.82 0.11 200)" }} data-mark="pact-offer">
          Offers pact
        </span>
      )}
      {seat.oathbreaker && (
        <span
          className={TAG}
          style={{ background: "oklch(0.3 0.03 20 / 0.6)", color: "oklch(0.72 0.1 25)" }}
          title="Broke a pact. No one will bind themselves to them again."
          data-mark="oathbreaker"
        >
          Oathbreaker
        </span>
      )}
    </span>
  );
});

export default SeatMarks;
