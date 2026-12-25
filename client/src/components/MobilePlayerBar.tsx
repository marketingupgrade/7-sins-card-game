/**
 * MobilePlayerBar — one fighter on the phone board.
 *
 * Row one is who they are: face, name, corruption, HP.
 * Row two is the game's idea: what is compounding on them over the next
 * four rites, as labelled bars (now, then each rite after). A selected
 * card stacks on top, hatched, before you seal.
 *
 * `compact` folds the forecast into the first row for short screens.
 * Tap the bar to pick it as a target; tap the forecast for the full list.
 */
import { motion } from "framer-motion";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import { isBot } from "@/lib/botEngine";
import { PlayerState, SinType, MAX_ENERGY, getCompoundTickValue, ActiveEffect, PASSIVE_INFO } from "@shared/gameTypes";
import MobileAfflictionSheet from "./MobileAfflictionSheet";
import { getSinCssVar } from "@/lib/sinColors";
import { ForecastStep, forecastActive } from "@/lib/compound";
import CompoundBars from "./CompoundBars";
import SeatMarks from "./SeatMarks";

interface MobilePlayerBarProps {
  player: PlayerState;
  isCurrentTurn: boolean;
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
  /** One row instead of two (short screens, crowded tables). */
  compact?: boolean;
  /** During the reveal: this fighter is playing the card on stage, or is hit by it. */
  spot?: "caster" | "target";
}


export const MobilePlayerBar = memo(function MobilePlayerBar({
  player,
  isCurrentTurn,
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
  compact,
  spot,
}: MobilePlayerBarProps) {
  const forecast = forecastActive(allEffects ?? activeEffects, player.gamePlayerId, 4);
  const hasForecast = forecast.some((s) => s.net !== 0) || !!pending?.some((s) => s.net !== 0);
  const hasPending = !!pending?.some((s) => s.net !== 0);
  const forecastBars = (
    <CompoundBars
      className={compact ? "w-[104px]" : "flex-1"}
      values={forecast.map((s) => s.net)}
      pending={pending?.map((s) => s.net)}
      labels={compact ? undefined : forecast.map((_, i) => (i === 0 ? "now" : `r${currentRound + i}`))}
      signed
      size={compact ? "sm" : "md"}
      height={compact ? 18 : 16}
      barWidth={compact ? 26 : 40}
      scaleMax={scaleMax}
    />
  );
  // Row two: a caption that says what the bars are, then the bars.
  const forecastRow = (
    <div className="flex items-end gap-2.5 w-full" data-forecast>
      <div className="w-[92px] shrink-0 pb-[13px] text-left" style={{ fontFamily: "var(--font-heading)" }}>
        <div className="text-[9px] font-black uppercase tracking-[0.1em] leading-tight" style={{ color: hasPending ? "oklch(0.92 0.12 85)" : "oklch(1 0 0 / 0.45)" }}>
          {hasPending ? "With your pick" : "Compounding"}
        </div>
        <div className="text-[9px] leading-tight text-foreground/35">HP per rite</div>
      </div>
      {forecastBars}
    </div>
  );
  const sinColor = getSinCssVar(player.chosenSin || "wrath");
  const hpPercent = player.maxHp > 0 ? (player.currentHp / player.maxHp) * 100 : 0;
  const playerIsBot = isBot(player.id);

  // HP flash on damage
  const prevHpRef = useRef(player.currentHp);
  const [hpFlash, setHpFlash] = useState(false);
  useEffect(() => {
    if (player.currentHp < prevHpRef.current && player.isAlive) {
      setHpFlash(true);
      setTimeout(() => setHpFlash(false), 400);
    }
    prevHpRef.current = player.currentHp;
  }, [player.currentHp, player.isAlive]);

  // Shield calculation
  const shieldValue = activeEffects
    .filter((e) => e.effectType === "shield_gain")
    .reduce((sum, e) => sum + Math.round(getCompoundTickValue(e.baseValue, e.compoundPattern || "standard", e.currentTick || 0)), 0);

  const displayName = (player.username || "Player") + (playerIsBot ? " ⚙" : "");

  // Passive tooltip on avatar long-press / tap
  const [showPassive, setShowPassive] = useState(false);
  const passiveTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const togglePassive = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (isTargetable) return; // don't interfere with targeting
    e.stopPropagation();
    setShowPassive(prev => !prev);
    clearTimeout(passiveTimeout.current);
    passiveTimeout.current = setTimeout(() => setShowPassive(false), 3000);
  }, [isTargetable]);

  return (
    <motion.div
      data-player-id={player.id}
      whileTap={isTargetable ? { scale: 0.97 } : {}}
      onClick={isTargetable ? onSelect : undefined}
      data-spot={spot}
      className={`
        relative px-2 ${compact ? "py-1" : "py-1.5"} rounded-lg w-full
        ${!player.isAlive ? "opacity-30" : ""}
        ${isTargetable && player.isAlive ? "cursor-pointer" : ""}
      `}
      style={{
        minHeight: compact ? 44 : 56,
        background: isMe
          ? "linear-gradient(135deg, oklch(0.14 0.02 70 / 0.9), oklch(0.10 0.01 70 / 0.8))"
          : "linear-gradient(135deg, oklch(0.12 0.01 280 / 0.8), oklch(0.08 0.005 280 / 0.7))",
        border: spot === "target"
          ? "2px solid oklch(0.68 0.22 25)"
          : spot === "caster"
          ? "2px solid oklch(0.82 0.14 85)"
          : isSelected
          ? `2px solid ${sinColor}`
          : isTargetable && player.isAlive
            ? `2px solid color-mix(in oklch, ${sinColor} 50%, transparent)`
            : isCurrentTurn
              ? "2px solid oklch(0.75 0.12 70 / 0.4)"
              : isMe
                ? "1px solid oklch(0.75 0.12 70 / 0.25)"
                : "1px solid oklch(0.3 0.02 280 / 0.3)",
        boxShadow: spot === "target"
          ? "0 0 18px oklch(0.62 0.24 25 / 0.55)"
          : spot === "caster"
          ? "0 0 14px oklch(0.8 0.14 85 / 0.4)"
          : isSelected
          ? `0 0 12px color-mix(in oklch, ${sinColor} 40%, transparent)`
          : hpFlash
            ? `0 0 16px oklch(0.65 0.22 25 / 0.5)`
            : "none",
      }}
    >
      {/* Active turn glow */}
      {isCurrentTurn && player.isAlive && (
        <motion.div
          className="absolute inset-0 rounded-lg pointer-events-none"
          animate={{ opacity: [0.05, 0.15, 0.05] }}
          transition={{ duration: 2, repeat: Infinity }}
          style={{ boxShadow: "inset 0 0 15px oklch(0.75 0.12 70 / 0.2)" }}
        />
      )}

      <div className="flex items-center gap-2">
      {/* Avatar + Passive tooltip */}
      <div className="relative flex-shrink-0">
        <div
          className={`${compact ? "w-8 h-8" : "w-10 h-10"} rounded-full overflow-hidden border-2`}
          style={{ borderColor: sinColor }}
          onClick={togglePassive}
        >
          <motion.img
            src={FACTION_PORTRAITS[player.chosenSin as SinType]}
            alt={player.chosenSin || ""}
            className="w-full h-full object-cover"
            loading="lazy"
            animate={hpFlash ? { x: [-2, 2, -2, 0] } : {}}
            transition={{ duration: 0.3 }}
            style={{
              filter: !player.isAlive
                ? "grayscale(1) brightness(0.3)"
                : hpFlash
                  ? "brightness(2) saturate(3)"
                  : "none",
            }}
          />
        </div>
        {/* Passive popup */}
        {showPassive && player.chosenSin && PASSIVE_INFO[player.chosenSin as SinType] && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.95 }}
            className="absolute left-0 top-full mt-1 z-50 w-48 p-2 rounded-lg border border-border/50"
            style={{ background: 'oklch(0.12 0.02 280 / 0.95)', backdropFilter: 'blur(12px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-1 mb-0.5">
              <span className="text-xs">{PASSIVE_INFO[player.chosenSin as SinType].icon}</span>
              <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: sinColor, fontFamily: 'var(--font-heading)' }}>
                {PASSIVE_INFO[player.chosenSin as SinType].name}
              </span>
            </div>
            <p className="text-[10px] leading-snug text-muted-foreground">
              {PASSIVE_INFO[player.chosenSin as SinType].description}
            </p>
          </motion.div>
        )}
      </div>

      {/* Name + HP bar stack */}
      <div className="flex-1 min-w-0">
        {/* Name row */}
        <div className="flex items-center gap-1">
          <span
            className="text-xs font-bold text-foreground truncate"
            style={{
              fontFamily: "var(--font-heading)",
              maxWidth: 150,
              textDecoration: !player.isAlive ? "line-through" : "none",
            }}
          >
            {displayName}
          </span>
          {player.isAlive && player.hasLockedIn && !spot && (
            <span
              className="text-[9px] font-black uppercase px-1 py-0.5 rounded flex-shrink-0"
              style={{ fontFamily: "var(--font-heading)", background: "oklch(0.8 0.14 85)", color: "oklch(0.15 0.02 80)" }}
            >
              Sealed
            </span>
          )}
          {spot && (
            <span
              className="text-[9px] font-black uppercase px-1 py-0.5 rounded flex-shrink-0"
              style={{
                fontFamily: "var(--font-heading)",
                background: spot === "target" ? "oklch(0.62 0.24 25)" : "oklch(0.8 0.14 85)",
                color: spot === "target" ? "white" : "oklch(0.15 0.02 80)",
              }}
            >
              {spot === "target" ? "Hit" : "Plays"}
            </span>
          )}
          {isMe && (
            <span
              className="text-[9px] font-bold px-1 py-0.5 rounded-full flex-shrink-0"
              style={{
                background: "oklch(0.75 0.12 70 / 0.15)",
                color: "oklch(0.75 0.12 70 / 0.8)",
                border: "1px solid oklch(0.75 0.12 70 / 0.2)",
              }}
            >
              YOU
            </span>
          )}
          {players && <SeatMarks player={player} viewer={viewer} players={players} round={currentRound} />}
          {isTargetable && player.isAlive && (
            <motion.span
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 1, repeat: Infinity }}
              className="text-[9px] font-bold uppercase flex-shrink-0"
              style={{ fontFamily: "var(--font-heading)", color: sinColor }}
            >
              TARGET
            </motion.span>
          )}
          {/* Corruption pips */}
          <span className="ml-auto flex gap-[3px] shrink-0" title={`${player.currentEnergy} of ${MAX_ENERGY} corruption`}>
            {Array.from({ length: MAX_ENERGY }).map((_, i) => (
              <span
                key={i}
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: i < player.currentEnergy ? sinColor : "oklch(1 0 0 / 0.12)" }}
              />
            ))}
          </span>
        </div>

        {/* HP bar — taller for readability */}
        <div className="relative h-5 bg-muted/50 rounded-full overflow-hidden mt-0.5">
          <motion.div
            animate={{ width: `${hpPercent}%` }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className={`absolute inset-y-0 left-0 rounded-full ${
              hpPercent > 60 ? "bg-green-500" : hpPercent > 30 ? "bg-yellow-500" : "bg-red-500"
            }`}
          />
          {shieldValue > 0 && (
            <motion.div
              animate={{ width: `${Math.min((shieldValue / player.maxHp) * 100, 100 - hpPercent)}%` }}
              className="absolute inset-y-0 bg-cyan-400/70 rounded-full"
              style={{ left: `${hpPercent}%` }}
            />
          )}
          <div className="absolute inset-0 flex items-center justify-center">
            <span
              className="text-xs font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
              style={{ fontFamily: "var(--font-heading)" }}
            >
              {player.currentHp}/{player.maxHp}
              {shieldValue > 0 && <span className="text-cyan-300 ml-0.5">+{shieldValue}</span>}
            </span>
          </div>
        </div>
      </div>

      {/* Compact: the forecast rides in the first row. Tap for the list
          (not while this bar is a target — then a tap picks the target). */}
      {compact && player.isAlive &&
        (isTargetable ? (
          forecastBars
        ) : (
          <MobileAfflictionSheet player={player} activeEffects={activeEffects} currentRound={currentRound}>
            {forecastBars}
          </MobileAfflictionSheet>
        ))}
      </div>

      {/* Row two: what is compounding on them, rite by rite. */}
      {!compact && player.isAlive && (
        <div className="mt-1.5 pt-1.5" style={{ borderTop: "1px solid oklch(1 0 0 / 0.07)" }}>
          {!hasForecast ? (
            <p className="text-[10px] uppercase tracking-[0.1em] text-foreground/30" style={{ fontFamily: "var(--font-heading)" }}>
              Nothing compounding yet
            </p>
          ) : isTargetable ? (
            forecastRow
          ) : (
            <MobileAfflictionSheet player={player} activeEffects={activeEffects} currentRound={currentRound} fullWidth>
              {forecastRow}
            </MobileAfflictionSheet>
          )}
        </div>
      )}
    </motion.div>
  );
});

export default MobilePlayerBar;
