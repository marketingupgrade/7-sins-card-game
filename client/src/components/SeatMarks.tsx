/**
 * SeatMarks — the small tags beside a fighter's name: vows sworn, debt owed,
 * an ally, a traitor's mark. Nothing is rendered for a seat that has none.
 */

import { memo } from "react";
import type { PlayerState } from "@shared/gameTypes";
import { VOWS, allianceStack, ritesAllied } from "@shared/riteRules";
import { runeOf } from "./EffectRune";
import Icon from "./Icon";
import { extrasOf } from "@/lib/riteView";

interface SeatMarksProps {
  player: PlayerState;
  /** The player looking at the board. */
  viewer?: PlayerState | null;
  players: readonly PlayerState[];
  round: number;
  className?: string;
}

const TAG = "inline-flex items-center gap-0.5 text-[10px] font-black uppercase leading-none px-1 py-[3px] rounded shrink-0 whitespace-nowrap";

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
          style={{ color: runeOf(player.chosenSin).core, textShadow: `0 0 6px ${runeOf(player.chosenSin).glow}`, letterSpacing: "0.12em" }}
          title={seat.vows.map((v) => `${VOWS[v].name}: ${VOWS[v].perk}`).join("\n")}
          data-mark="vows"
        >
          {seat.vows.map((v) => <Icon key={v} name="vow" size={14} />)}
        </span>
      )}
      {seat.debt && (
        <span
          className={TAG}
          style={{ background: "oklch(0.55 0.22 28 / 0.22)", color: "oklch(0.8 0.17 40)" }}
          title={`Owes ${seat.debt.points} corruption. It bleeds HP every rite until it is paid.`}
          data-mark="debt"
        >
          <Icon name="coins" size={11} />
          Owes {seat.debt.points}
        </span>
      )}
      {partner && seat.pact && viewer?.id !== player.id && (
        <span
          className={TAG}
          style={{ background: `color-mix(in oklch, ${runeOf(partner.chosenSin).glow} 24%, transparent)`, color: runeOf(partner.chosenSin).core }}
          title={`Allied with ${partner.username} for ${Math.max(0, seat.pact.untilRound - round + 1)} more rites. Either can take the stack: ${allianceStack(ritesAllied(seat.pact, round))} damage.`}
          data-mark="pact"
        >
          <Icon name="pact" size={13} />
          {viewer && partner.id === viewer.id ? "Your ally" : partner.username.slice(0, 10)}
        </span>
      )}
      {offersViewer && (
        <span className={TAG} style={{ background: `color-mix(in oklch, ${runeOf(player.chosenSin).glow} 30%, transparent)`, color: runeOf(player.chosenSin).core }} data-mark="pact-offer">
          <Icon name="pact" size={13} />
          Asks you
        </span>
      )}
      {seat.oathbreaker && (
        <span
          className={TAG}
          style={{ background: "oklch(0.3 0.03 20 / 0.6)", color: "oklch(0.72 0.1 25)" }}
          title="Backstabbed an ally. No one can ally with them again."
          data-mark="oathbreaker"
        >
          <Icon name="betrayal" size={12} />
          Traitor
        </span>
      )}
    </span>
  );
});

export default SeatMarks;
