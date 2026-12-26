/**
 * AllianceBand — the stack two allies share, on the board between them and
 * you. The same bars as on every card, because it is the same thing: it
 * compounds. The lit bars are what either of you could take right now.
 */
import { memo } from "react";
import type { PlayerState } from "@shared/gameTypes";
import { HONOUR_HEAL, STACK_STEPS } from "@shared/riteRules";
import { pactStanding } from "@/lib/riteView";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import type { SinName } from "@/lib/sinColors";
import CompoundBars from "./CompoundBars";
import EffectRune, { runeOf } from "./EffectRune";
import Icon from "./Icon";

interface AllianceBandProps {
  me: PlayerState;
  players: readonly PlayerState[];
  round: number;
  onOpen?: () => void;
  /** Short phones: one line less. */
  dense?: boolean;
  className?: string;
}

function Face({ player, dense }: { player: PlayerState; dense?: boolean }) {
  const { core, glow } = runeOf(player.chosenSin);
  return (
    <img
      src={FACTION_PORTRAITS[player.chosenSin ?? "wrath"]}
      alt=""
      className={`relative ${dense ? "w-7 h-7" : "w-9 h-9"} board:w-12 board:h-12 rounded-full object-cover shrink-0`}
      style={{ border: `2px solid ${core}`, boxShadow: `0 0 12px color-mix(in oklch, ${glow} 70%, transparent)` }}
    />
  );
}

const AllianceBand = memo(function AllianceBand({ me, players, round, onOpen, dense, className = "" }: AllianceBandProps) {
  const ally = players.find((p) => p.id !== me.id && p.isAlive && pactStanding(me, p, players, round).kind === "partner");
  const standing = ally ? pactStanding(me, ally, players, round) : null;
  if (!ally || standing?.kind !== "partner" || standing.held < 1) return null;
  const mine = runeOf(me.chosenSin).glow;
  const theirs = runeOf(ally.chosenSin).glow;
  return (
    <button
      type="button"
      onClick={onOpen}
      data-alliance-band={standing.stack}
      aria-label={`Allied with ${ally.username}. Shared stack ${standing.stack}. ${standing.ritesLeft} rites left.`}
      className={`relative w-full max-w-[560px] flex items-center gap-2.5 px-2 ${dense ? "py-0.5" : "py-1"} rounded-xl text-left ${className}`}
      style={{
        border: "1px solid transparent",
        background: `linear-gradient(oklch(0.09 0.012 40), oklch(0.09 0.012 40)) padding-box, linear-gradient(90deg, ${mine}, ${theirs}) border-box`,
      }}
    >
      <span aria-hidden className="absolute inset-0 rounded-xl" style={{ background: `linear-gradient(90deg, color-mix(in oklch, ${mine} 26%, transparent), transparent 40%, transparent 60%, color-mix(in oklch, ${theirs} 26%, transparent))` }} />
      <Face player={me} dense={dense} />
      <span className="relative flex-1 min-w-0">
        <span className="flex items-center gap-1 text-[12px] leading-none text-foreground/70 whitespace-nowrap">
          <Icon name="pact" size={14} style={{ color: runeOf(ally.chosenSin).core }} />
          <span className="truncate">{ally.username}</span>
        </span>
        <EffectRune sin={me.chosenSin} live className="mt-0.5 !text-[16px] board:!text-[20px]">{`Stack ${standing.stack}`}</EffectRune>
        {!dense && <span className="block text-[11px] leading-tight text-foreground/60 truncate">
          {standing.ritesLeft === 1 ? "Last rite. Keep faith?" : `${standing.ritesLeft} rites to +${HONOUR_HEAL} HP`}
        </span>}
      </span>
      <CompoundBars values={STACK_STEPS} lit={standing.held} sin={(me.chosenSin ?? "wrath") as SinName} live size="sm" height={dense ? 20 : 30} colWidth={26} barWidth={20} />
      <Face player={ally} dense={dense} />
    </button>
  );
});

export default AllianceBand;
