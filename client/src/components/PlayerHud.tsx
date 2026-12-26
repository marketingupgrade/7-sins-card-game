/**
 * PlayerHud — one fighter on the board.
 *
 * Urban Rivals keeps a fighter down to a face, a life total and a resource
 * count. This does the same (portrait, HP, corruption pips) and gives the
 * rest of the panel to the game's own idea: what is compounding on this
 * player. The forecast shows the HP change already locked in for the next
 * rites, as bars that get taller when things are getting worse. Selecting a
 * card stacks its effect on top (hatched) before you seal.
 *
 * Effects that don't move HP (blocks, corruption, cards) are short word
 * chips underneath. The full list of effects is in the forecast's tooltip.
 */
import { memo, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  ActiveEffect,
  MAX_ENERGY,
  PASSIVE_INFO,
  PlayerState,
  SinType,
  getCompoundTickValue,
} from "@shared/gameTypes";
import { CARD_MAP } from "@shared/cardData";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import { isBot } from "@/lib/botEngine";
import { getSinCssVar } from "@/lib/sinColors";
import { ForecastStep, forecastActive, movesHp } from "@/lib/compound";
import { EFFECT_META } from "@/lib/effectMeta";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import CompoundBars from "./CompoundBars";
import GlowPulse from "./GlowPulse";
import SeatMarks from "./SeatMarks";
import Icon from "./Icon";

export const FORECAST_STEPS = 4;

interface PlayerHudProps {
  player: PlayerState;
  /** Every active effect in the game (the HUD picks out its own). */
  effects: readonly ActiveEffect[];
  /** What the local player's current selection would add to this player. */
  pending?: readonly ForecastStep[];
  currentRound: number;
  /** The player looking at the board, and everyone at the table: for the pact and debt marks. */
  viewer?: PlayerState | null;
  players?: readonly PlayerState[];
  /** Shared bar scale so panels can be compared at a glance. */
  scaleMax?: number;
  isMe?: boolean;
  /** A selected card is waiting for a target and this player can be it. */
  isTargetable?: boolean;
  onSelect?: () => void;
  /** During the reveal: this fighter is playing the card on stage, or is hit by it. */
  spot?: "caster" | "target";
}

const PlayerHud = memo(function PlayerHud({
  player,
  effects,
  pending,
  currentRound,
  viewer,
  players,
  scaleMax,
  isMe,
  isTargetable,
  onSelect,
  spot,
}: PlayerHudProps) {
  const sin = (player.chosenSin || "wrath") as SinType;
  const sinColor = getSinCssVar(sin);
  const hpPercent = player.maxHp > 0 ? Math.max(0, (player.currentHp / player.maxHp) * 100) : 0;
  const passive = PASSIVE_INFO[sin];

  // Brief flash on the portrait when HP drops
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

  const mine = effects.filter((e) => e.targetPlayerId === player.gamePlayerId);
  const shield = mine
    .filter((e) => e.effectType === "shield_gain")
    .reduce((sum, e) => sum + Math.round(e.baseValue), 0);
  const shieldPercent = player.maxHp > 0 ? Math.min((shield / player.maxHp) * 100, 100 - hpPercent) : 0;

  const forecast = forecastActive(effects, player.gamePlayerId, FORECAST_STEPS, player.chosenSin);
  const hasForecast = forecast.some((s) => s.net !== 0) || !!pending?.some((s) => s.net !== 0);
  const hpEffects = mine.filter((e) => movesHp(e.effectType));
  // Non-HP effects: one chip per type, with how many rites it has left
  const statuses = Object.values(
    mine
      .filter((e) => !movesHp(e.effectType) && e.effectType !== "shield_gain")
      .reduce<Record<string, { name: string; hint: string; left: number }>>((acc, e) => {
        const left = Math.max(1, e.durationRounds - (e.currentTick ?? 0));
        const meta = EFFECT_META[e.effectType];
        const cur = acc[e.effectType];
        acc[e.effectType] = { name: meta.name, hint: meta.hint, left: Math.max(left, cur?.left ?? 0) };
        return acc;
      }, {})
  );

  const clickable = !!isTargetable && player.isAlive;

  return (
    <motion.div
      data-player-id={player.id}
      whileTap={clickable ? { scale: 0.98 } : {}}
      onClick={clickable ? onSelect : undefined}
      className={`relative w-[300px] rounded-xl p-3.5 ${!player.isAlive ? "opacity-30 grayscale" : ""} ${clickable ? "cursor-pointer" : ""}`}
      style={{
        background: "oklch(0.10 0.012 40 / 0.88)",
        border: `1.5px solid ${
          spot === "target" ? "oklch(0.68 0.22 25)" : spot === "caster" ? "oklch(0.82 0.14 85)" : clickable ? sinColor : isMe ? "oklch(0.75 0.12 70 / 0.45)" : "oklch(1 0 0 / 0.08)"
        }`,
        boxShadow: spot === "target" ? "0 0 22px oklch(0.62 0.24 25 / 0.55)" : spot === "caster" ? "0 0 18px oklch(0.8 0.14 85 / 0.4)" : undefined,
        transition: "border-color 150ms, box-shadow 150ms",
        backdropFilter: "blur(8px)",
      }}
      data-spot={spot}
    >
      {clickable && <GlowPulse shadow={`0 0 18px ${sinColor}`} min={0.25} duration={1.4} />}

      {/* ── Who ── */}
      <div className="flex items-center gap-3">
        <div className="relative w-12 h-12 shrink-0">
          <div className="w-full h-full rounded-full overflow-hidden" style={{ border: `2px solid ${sinColor}` }}>
            <img
              src={FACTION_PORTRAITS[sin]}
              alt=""
              className="w-full h-full object-cover"
              loading="lazy"
              style={{ filter: hit ? "brightness(2) saturate(2.5)" : "none", transition: "filter 0.3s ease" }}
            />
          </div>
          {player.isAlive && player.hasLockedIn && (
            <span
              title="Sealed"
              className="absolute -bottom-1 -right-1 w-[18px] h-[18px] rounded-full flex items-center justify-center text-[11px] font-black"
              style={{ background: "oklch(0.8 0.14 85)", color: "oklch(0.15 0.02 80)" }}
            >
              <Icon name="check" size={12} />
            </span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div
            className="text-base font-bold text-foreground truncate leading-tight"
            style={{ fontFamily: "var(--font-heading)", textDecoration: player.isAlive ? "none" : "line-through" }}
            title={player.username}
          >
            {player.username}
            {isBot(player.id) && <span className="ml-1.5 text-[10px] font-bold text-foreground/35 align-middle">BOT</span>}
          </div>
          <div className="flex items-center justify-between gap-2 mt-0.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <span
                  className="text-[10px] font-bold uppercase tracking-[0.06em] cursor-help truncate"
                  style={{ fontFamily: "var(--font-heading)", color: sinColor }}
                >
                  {sin}
                  {passive && <span className="text-foreground/40"> · {passive.name.toLowerCase()}</span>}
                </span>
              </TooltipTrigger>
              {passive && (
                <TooltipContent side="bottom" className="max-w-[240px] p-3 border border-white/10" style={{ background: "oklch(0.12 0.02 280 / 0.97)" }}>
                  <p className="text-sm font-black uppercase tracking-wider mb-1" style={{ color: sinColor, fontFamily: "var(--font-heading)" }}>
                    {passive.name}
                  </p>
                  <p className="text-sm leading-relaxed text-muted-foreground">{passive.description}</p>
                </TooltipContent>
              )}
            </Tooltip>
            {/* Corruption: filled pips */}
            {player.isAlive && (
              <span className="flex gap-[2px] shrink-0" title={`${player.currentEnergy} of ${MAX_ENERGY} corruption`}>
                {Array.from({ length: MAX_ENERGY }).map((_, i) => (
                  <span
                    key={i}
                    className="w-[7px] h-[7px] rounded-full"
                    style={{ background: i < player.currentEnergy ? sinColor : "oklch(1 0 0 / 0.1)" }}
                  />
                ))}
              </span>
            )}
          </div>
          {players && <SeatMarks player={player} viewer={viewer} players={players} round={currentRound} className="mt-1 flex-wrap" />}
        </div>
      </div>

      {/* ── HP ── */}
      <div className="relative h-6 mt-2.5 rounded-full overflow-hidden" style={{ background: "oklch(1 0 0 / 0.07)" }}>
        <div
          className={`absolute inset-y-0 left-0 w-full origin-left transition-transform duration-500 ease-out ${
            hpPercent > 60 ? "bg-green-500" : hpPercent > 30 ? "bg-yellow-500" : "bg-red-500"
          }`}
          style={{ transform: `scaleX(${hpPercent / 100})` }}
        />
        {shield > 0 && (
          <div className="absolute inset-y-0 bg-cyan-400/70" style={{ left: `${hpPercent}%`, width: `${shieldPercent}%` }} />
        )}
        <div className="absolute inset-0 flex items-center justify-center gap-1.5" style={{ fontFamily: "var(--font-heading)" }}>
          <span className="text-sm font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] tabular-nums">
            {player.currentHp}
            <span className="text-white/55 text-[11px]"> / {player.maxHp}</span>
          </span>
          {shield > 0 && <span className="text-[11px] font-black text-cyan-200 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">+{shield} ward</span>}
        </div>
      </div>

      {/* ── What is compounding ── */}
      {player.isAlive && (
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="mt-2 flex items-end gap-3" data-forecast>
              <div className="w-[84px] shrink-0 pb-[15px]" style={{ fontFamily: "var(--font-heading)" }}>
                <div className="text-[9px] font-black uppercase tracking-[0.1em] text-foreground/40 leading-tight">
                  {hasForecast ? "Compounding" : "Nothing compounding"}
                </div>
              </div>
              <CompoundBars
                className="flex-1"
                values={forecast.map((s) => s.net)}
                pending={pending?.map((s) => s.net)}
                labels={forecast.map((_, i) => (i === 0 ? "now" : `r${currentRound + i}`))}
                signed
                size="lg"
                height={26}
                scaleMax={scaleMax}
              />
            </div>
          </TooltipTrigger>
          {hpEffects.length > 0 && (
            <TooltipContent side="bottom" className="p-3 border border-white/10 max-w-[300px]" style={{ background: "oklch(0.12 0.02 280 / 0.97)" }}>
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-foreground/50 mb-1.5" style={{ fontFamily: "var(--font-heading)" }}>
                Still ticking on {player.username}
              </p>
              <div className="space-y-1">
                {hpEffects.map((e) => {
                  const start = e.currentTick ?? 0;
                  const left = Array.from({ length: Math.max(0, e.durationRounds - start) }, (_, k) =>
                    getCompoundTickValue(e.baseValue, e.compoundPattern ?? "standard", start + k)
                  );
                  return (
                    <div key={e.id} className="flex items-baseline justify-between gap-4 text-xs">
                      <span className="text-foreground/75 truncate">
                        {CARD_MAP[e.cardId]?.name ?? "Passive"}
                        <span className="text-foreground/40"> · {EFFECT_META[e.effectType].name}</span>
                      </span>
                      <span className="font-bold tabular-nums text-foreground/90 shrink-0">{left.join(" · ")}</span>
                    </div>
                  );
                })}
              </div>
            </TooltipContent>
          )}
        </Tooltip>
      )}

      {statuses.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {statuses.map((s) => (
            <span
              key={s.name}
              title={`${s.hint} — ${s.left} more rite${s.left === 1 ? "" : "s"}`}
              className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider text-foreground/65"
              style={{ fontFamily: "var(--font-heading)", background: "oklch(1 0 0 / 0.06)" }}
            >
              {s.name} <span className="text-foreground/40 tabular-nums">{s.left}</span>
            </span>
          ))}
        </div>
      )}
    </motion.div>
  );
});

export default PlayerHud;
