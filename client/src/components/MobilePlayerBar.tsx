/**
 * MobilePlayerBar — one fighter on the phone board, on one line.
 *
 *   face | name, HP, corruption | what is compounding on them
 *
 * The right side is always kept free for the forecast (HP per rite: now,
 * then the next three), so a bar never changes height or moves another. A
 * selected card stacks on top, hatched, before you seal.
 *
 * Tap the bar to pick it as a target. Otherwise a tap on the face shows the
 * passive and a tap on the forecast lists every effect.
 */
import { memo, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import { PlayerState, SinType, MAX_ENERGY, getCompoundTickValue, ActiveEffect, PASSIVE_INFO } from "@shared/gameTypes";
import MobileAfflictionSheet from "./MobileAfflictionSheet";
import { VOWS } from "@shared/riteRules";
import { extrasOf } from "@/lib/riteView";
import { getSinCssVar } from "@/lib/sinColors";
import { ForecastStep, forecastActive } from "@/lib/compound";
import CompoundBars from "./CompoundBars";
import EffectRune, { runeOf } from "./EffectRune";
import GlowPulse from "./GlowPulse";
import SeatMarks from "./SeatMarks";
import Icon, { type IconName } from "./Icon";

/** Five heights, so the board fits any phone. "xl" is for a trio, "xxl" for a duel: there is room. */
export type BarSize = "s" | "m" | "l" | "xl" | "xxl";
export const BAR_HEIGHT: Record<BarSize, number> = { s: 46, m: 62, l: 74, xl: 94, xxl: 146 };
const FACE: Record<BarSize, number> = { s: 32, m: 42, l: 50, xl: 66, xxl: 84 };
const CHART: Record<BarSize, { height: number; width: number }> = { s: { height: 18, width: 108 }, m: { height: 20, width: 128 }, l: { height: 30, width: 136 }, xl: { height: 46, width: 136 }, xxl: { height: 88, width: 136 } };

interface MobilePlayerBarProps {
  player: PlayerState;
  isTargetable: boolean;
  isSelected: boolean;
  onSelect: () => void;
  activeEffects: ActiveEffect[];
  /** Every effect in the game — the forecast also credits what this player siphons. */
  allEffects?: readonly ActiveEffect[];
  /** What the local player's current selection would add to this player. */
  pending?: readonly ForecastStep[];
  /** Shared bar scale across all players. */
  scaleMax?: number;
  currentRound: number;
  /** The player looking at the board, and everyone at the table: for the pact and debt marks. */
  viewer?: PlayerState | null;
  players?: readonly PlayerState[];
  isMe?: boolean;
  size?: BarSize;
  /** During the reveal: this fighter is playing the card on stage, or is hit by it. */
  spot?: "caster" | "target";
  /** What is landing on them, lit by the sin that played it. */
  spotRune?: { sin?: string | null; text: string; icon: IconName; mark: string };
}

export const MobilePlayerBar = memo(function MobilePlayerBar({
  player,
  isTargetable,
  isSelected,
  onSelect,
  activeEffects,
  allEffects,
  pending,
  scaleMax,
  currentRound,
  viewer,
  players,
  isMe,
  size = "m",
  spot,
  spotRune,
}: MobilePlayerBarProps) {
  const sin = (player.chosenSin || "wrath") as SinType;
  const sinColor = getSinCssVar(sin);
  const forecast = forecastActive(allEffects ?? activeEffects, player.gamePlayerId, 4, player.chosenSin);
  const hasForecast = forecast.some((s) => s.net !== 0) || !!pending?.some((s) => s.net !== 0);
  const hpPercent = player.maxHp > 0 ? Math.max(0, (player.currentHp / player.maxHp) * 100) : 0;
  const target = isTargetable && player.isAlive;
  const chart = CHART[size];

  // The face flashes when HP drops.
  const prevHp = useRef(player.currentHp);
  const [hit, setHit] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    if (player.currentHp < prevHp.current && player.isAlive) {
      setHit(true);
      t = setTimeout(() => setHit(false), 400);
    }
    prevHp.current = player.currentHp;
    return () => clearTimeout(t);
  }, [player.currentHp, player.isAlive]);

  const ward = activeEffects
    .filter((e) => e.effectType === "shield_gain")
    .reduce((sum, e) => sum + Math.round(getCompoundTickValue(e.baseValue, e.compoundPattern || "standard", e.currentTick || 0)), 0);
  const wardPercent = player.maxHp > 0 ? Math.min((ward / player.maxHp) * 100, 100 - hpPercent) : 0;

  const [showPassive, setShowPassive] = useState(false);
  useEffect(() => {
    if (!showPassive) return;
    const t = setTimeout(() => setShowPassive(false), 4000);
    return () => clearTimeout(t);
  }, [showPassive]);
  const passive = PASSIVE_INFO[sin];

  const bars = (
    <CompoundBars
      className="w-full"
      values={forecast.map((s) => s.net)}
      pending={pending?.map((s) => s.net)}
      labels={size === "s" ? undefined : forecast.map((_, i) => (i === 0 ? "now" : `r${currentRound + i}`))}
      signed
      size={size === "s" ? "sm" : "md"}
      height={chart.height}
      barWidth={26}
      scaleMax={scaleMax}
    />
  );

  return (
    <motion.div
      data-player-id={player.id}
      data-spot={spot}
      whileTap={target ? { scale: 0.98 } : {}}
      onClick={target ? onSelect : undefined}
      role={target ? "button" : undefined}
      aria-label={target ? `Target ${player.username}` : undefined}
      className={`relative w-full flex items-center gap-2.5 px-2.5 rounded-xl ${player.isAlive ? "" : "opacity-35 grayscale"}`}
      style={{
        height: BAR_HEIGHT[size],
        background: isMe ? "oklch(0.17 0.025 70 / 0.92)" : "oklch(0.12 0.01 60 / 0.88)",
        border: `1.5px solid ${
          spot === "target" ? runeOf(spotRune?.sin).glow : spot === "caster" || isSelected ? "oklch(0.82 0.14 85)" : target ? sinColor : isMe ? "oklch(0.75 0.12 70 / 0.35)" : "transparent"
        }`,
        transition: "border-color 150ms",
      }}
    >
      {target && <GlowPulse shadow={`0 0 14px ${sinColor}`} min={0.25} duration={1.2} />}

      {/* Face */}
      <button
        type="button"
        tabIndex={target ? -1 : 0}
        aria-label={`${sin}: ${passive.name.toLowerCase()}`}
        onClick={target ? undefined : () => setShowPassive((v) => !v)}
        className="relative shrink-0 rounded-full"
        style={{ width: FACE[size], height: FACE[size] }}
      >
        <img
          src={FACTION_PORTRAITS[sin]}
          alt=""
          className="w-full h-full rounded-full object-cover"
          style={{ border: `2px solid ${sinColor}`, filter: hit ? "brightness(2) saturate(2.5)" : "none", transition: "filter 0.3s" }}
        />
        {spot === "caster" && (
          // On the face, so the name keeps its room.
          <span
            className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-[3px] rounded text-[10px] font-black uppercase leading-none"
            style={{ fontFamily: "var(--font-heading)", background: "oklch(0.8 0.14 85)", color: "oklch(0.15 0.02 80)" }}
          >
            Plays
          </span>
        )}
        {player.isAlive && player.hasLockedIn && !spot && (
          <span
            className="absolute -bottom-0.5 -right-1 w-[18px] h-[18px] rounded-full flex items-center justify-center text-[11px] font-black"
            style={{ background: "oklch(0.8 0.14 85)", color: "oklch(0.15 0.02 80)" }}
            role="img"
            aria-label="Sealed"
            data-sealed
          >
            <Icon name="check" size={12} />
          </span>
        )}
      </button>
      {showPassive && (
        <div className="absolute left-2 top-full mt-1 z-50 w-60 p-3 rounded-xl" style={{ background: "oklch(0.15 0.015 60)", boxShadow: "0 10px 30px oklch(0 0 0 / 0.7)" }} role="status">
          <p className="text-[13px] font-black uppercase tracking-wide" style={{ color: sinColor, fontFamily: "var(--font-heading)" }}>{passive.name}</p>
          <p className="mt-0.5 text-[14px] leading-snug text-foreground/80">{passive.description}</p>
          {extrasOf(player).vows.map((v) => (
            <p key={v} className="mt-1.5 text-[14px] leading-snug text-foreground/80">
              Vow: <EffectRune sin={sin}>{VOWS[v].perk}</EffectRune>
            </p>
          ))}
        </div>
      )}

      {/* Name, HP, corruption */}
      <div className="relative flex-1 min-w-0">
        <div
          className={`flex items-center gap-1.5 ${size === "xxl" ? "h-[24px]" : "h-[17px]"}`}
          // Nothing compounding: the name and its marks may use that room too.
          style={{ width: hasForecast ? undefined : `calc(100% + ${chart.width + 10}px)` }}
        >
          <span
            className={`${size === "xxl" && !(hasForecast && !isMe && (player.username?.length ?? 0) > 8) ? "text-[18px]" : "text-[13px]"} font-bold ${isMe ? "shrink-0" : "truncate"}`}
            style={{ fontFamily: "var(--font-heading)", color: isMe ? "oklch(0.88 0.11 85)" : "oklch(0.94 0.01 80)", textDecoration: player.isAlive ? "none" : "line-through" }}
          >
            {isMe ? "You" : player.username || "Player"}
          </span>
          {spot === "target" && spotRune ? (
            // Icon and number: the words are on the card below, and the name has to stay readable.
            <span className={size === "xxl" ? "absolute left-0 bottom-full flex items-center" : "shrink-0 flex items-center"} role="img" aria-label={spotRune.text} data-spot-mark>
              <EffectRune sin={spotRune.sin} size="sm" icon={spotRune.icon} live className={size === "xxl" ? "!text-[20px]" : "!text-[15px]"}>{spotRune.mark}</EffectRune>
            </span>
          ) : spot === "target" ? (
            <span
              className="shrink-0 px-1.5 py-[3px] rounded text-[10px] font-black uppercase leading-none"
              style={{ fontFamily: "var(--font-heading)", background: "oklch(0.58 0.22 25)", color: "white" }}
            >
              Hit
            </span>
          ) : (
            players && <SeatMarks player={player} viewer={viewer} players={players} round={currentRound} tight={hasForecast} className="shrink-0" />
          )}
        </div>
        <div className={`relative ${size === "xxl" ? "h-[26px] mt-1" : "h-[18px] mt-px"} rounded-full overflow-hidden`} style={{ background: "oklch(1 0 0 / 0.08)" }} role="img" aria-label={`${player.currentHp} of ${player.maxHp} HP`}>
          <div
            className={`absolute inset-0 origin-left transition-transform duration-500 ease-out ${hpPercent > 60 ? "bg-green-600" : hpPercent > 30 ? "bg-yellow-600" : "bg-red-600"}`}
            style={{ transform: `scaleX(${hpPercent / 100})` }}
          />
          {ward > 0 && <div className="absolute inset-y-0 bg-cyan-500/70" style={{ left: `${hpPercent}%`, width: `${wardPercent}%` }} />}
          <span className={`absolute inset-0 flex items-center justify-center gap-1 ${size === "xxl" ? "text-[18px]" : "text-[13px]"} font-black text-white tabular-nums leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]`} style={{ fontFamily: "var(--font-heading)" }}>
            {player.currentHp}
            {ward > 0 && <span className="text-[11px] text-cyan-200">+{ward}</span>}
          </span>
        </div>
        {player.isAlive && size !== "s" && (
          <div className={`flex gap-[3px] ${size === "xxl" ? "mt-2" : "mt-[5px]"}`} role="img" aria-label={`${player.currentEnergy} of ${MAX_ENERGY} corruption`}>
            {Array.from({ length: MAX_ENERGY }).map((_, i) => (
              <span key={i} className={`flex-1 rounded-full ${size === "xxl" ? "h-1.5" : "h-1"}`} style={{ background: i < player.currentEnergy ? sinColor : "oklch(1 0 0 / 0.1)" }} />
            ))}
          </div>
        )}
      </div>

      {/* What is compounding on them. The room is kept even when it is empty. */}
      <div className="shrink-0" style={{ width: chart.width }} data-forecast>
        {player.isAlive && hasForecast &&
          (target ? bars : (
            <MobileAfflictionSheet player={player} activeEffects={activeEffects} currentRound={currentRound} fullWidth>
              {bars}
            </MobileAfflictionSheet>
          ))}
      </div>
    </motion.div>
  );
});

export default MobilePlayerBar;
