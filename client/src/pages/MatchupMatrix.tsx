/**
 * Matchup Matrix Page — 7x7 Faction Win Rate Heatmap
 *
 * One duel per cell: what the row sin starts with against the column sin, and how often it wins.
 * Starting HP comes from shared/scales.ts, win rates from shared/balanceData.ts.
 *
 * Features:
 * - Interactive 7x7 heatmap grid with color-coded cells
 * - Hover tooltips with detailed matchup analysis
 * - Faction identity badges with archetype icons
 * - Analysis sections explaining key dynamics
 * - Mobile responsive with horizontal scroll
 * - Dark gothic cathedral branding
 */

import BackLink from "@/components/BackLink";
import { useState, useMemo, memo, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { SinType, PASSIVE_INFO } from "@shared/gameTypes";
import { BALANCE_DATE, BALANCE_SIZES, MATCHUPS } from "@shared/balanceData";
import { startingHp } from "@shared/scales";
import EmberField from "@/components/EmberField";
import ScrollReveal from "@/components/ScrollReveal";
import { usePageMeta } from "@/hooks/usePageMeta";
import { SinCrest } from "@/components/SinCrest";

/* ─── Faction Config ────────────────────────────────────────── */
const FACTIONS: SinType[] = ["wrath", "sloth", "greed", "envy", "pride", "lust", "gluttony"];

const FACTION_COLORS: Record<SinType, string> = {
  wrath: "#ef4444",
  sloth: "#a855f7",
  greed: "#eab308",
  envy: "#10b981",
  pride: "#f0f0f0",
  lust: "#ec4899",
  gluttony: "#cf6f24",
};

const FACTION_LABELS: Record<SinType, string> = {
  wrath: "Wrath",
  sloth: "Sloth",
  greed: "Greed",
  envy: "Envy",
  pride: "Pride",
  lust: "Lust",
  gluttony: "Gluttony",
};

/** How often the row sin wins a duel against the column sin. Measured, see shared/balanceData.ts. */
const MATCHUP_DATA = MATCHUPS;
const DUEL_GAMES = BALANCE_SIZES[0].games;
/** What the row sin starts with in that duel. */
const duelHp = (a: SinType, b: SinType) => startingHp([a, b])[0];

/** What to do about each sin when it sits across the table. */
const HOW_TO_BEAT: Record<SinType, string> = {
  wrath: "Steal its HP instead of wounding it: theft is not thrown back.",
  sloth: "Drain its corruption. Its ward and the damage it does to everyone both come from what it holds.",
  greed: "Spend your corruption, because Greed can only steal what you still hold. Sacrifice a card to end its long curses before the third tick.",
  envy: "Halve or end your worst curse before Envy hits you again. It only feeds what is already there.",
  pride: "Seal something more expensive. If your card costs more than Pride's, it gets no bonus that rite.",
  lust: "Sacrifice a card to cut its curses short. Every later tick that lands on you heals Lust.",
  gluttony: "Expect your discard pile to burn, and strike early, before the burns pay for its expensive cards.",
};

/* ─── Colour: who starts higher ─────────────────────────────── */
function getHeatColor(hp: number): string {
  const d = hp - 333;
  const intensity = Math.min(Math.abs(d) / 60, 1);
  if (Math.abs(d) < 3) return "rgba(255, 255, 255, 0.06)";
  return d > 0 ? `rgba(34, 197, 94, ${0.08 + intensity * 0.3})` : `rgba(239, 68, 68, ${0.08 + intensity * 0.3})`;
}

/* ─── Heatmap Cell ──────────────────────────────────────────── */
const HeatmapCell = memo(function HeatmapCell({
  attacker,
  defender,
  value,
  isHovered,
  onHover,
  onClick,
}: {
  attacker: SinType;
  defender: SinType;
  value: number;
  isHovered: boolean;
  onHover: (key: string | null) => void;
  onClick: (key: string) => void;
}) {
  const isDiagonal = attacker === defender;
  const key = `${attacker}-${defender}`;
  const hasDetail = !isDiagonal;

  return (
    <td
      className={`relative text-center transition-all duration-150 ${hasDetail ? "cursor-pointer" : ""}`}
      style={{
        background: isDiagonal ? "rgba(255, 255, 255, 0.02)" : getHeatColor(duelHp(attacker, defender)),
        borderBottom: "1px solid rgba(255, 255, 255, 0.04)",
        borderRight: "1px solid rgba(255, 255, 255, 0.04)",
        padding: "0",
      }}
      onMouseEnter={() => !isDiagonal && onHover(key)}
      onMouseLeave={() => onHover(null)}
      onClick={() => !isDiagonal && onClick(key)}
    >
      <div
        className={`w-full h-full flex items-center justify-center py-3 px-2 sm:py-4 sm:px-3 transition-all duration-200 ease-out ${
          isHovered ? "scale-[1.12] z-10 ring-1 ring-white/20 rounded-sm shadow-lg" : ""
        }`}
      >
        {isDiagonal ? (
          <span className="text-white/50 text-xs">—</span>
        ) : (
          <span className="tabular-nums leading-tight">
            <span className="block text-sm sm:text-base font-semibold text-white/85">{duelHp(attacker, defender)}</span>
            <span className="block text-xs text-white/55">{value.toFixed(1)}%</span>
          </span>
        )}
      </div>
    </td>
  );
});

/* ─── Matchup Drill-Down Modal ─────────────────────────────── */
function MatchupDrillDown({
  attacker,
  defender,
  onClose,
}: {
  attacker: SinType;
  defender: SinType;
  onClose: () => void;
}) {
  const rate = MATCHUP_DATA[attacker][defender];
  const reverseRate = MATCHUP_DATA[defender][attacker];
  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.75)" }}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-xl"
        style={{
          background: "linear-gradient(135deg, rgba(20, 16, 12, 0.98), rgba(12, 10, 8, 0.98))",
          border: "1px solid rgba(245, 158, 11, 0.15)",
          boxShadow: "0 25px 60px rgba(0,0,0,0.6), 0 0 40px rgba(245, 158, 11, 0.05)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 pb-0">
          <div className="flex items-center gap-3 mb-1">
            <div className="flex items-center gap-2">
              <SinCrest sin={attacker} className="w-8 h-8" />
              <div>
                <span className="text-sm font-bold uppercase tracking-wider" style={{ color: FACTION_COLORS[attacker], fontFamily: "var(--font-heading)" }}>
                  {FACTION_LABELS[attacker]}
                </span>
                <p className="text-[12px] text-white/55">{PASSIVE_INFO[attacker].name}</p>
              </div>
            </div>
            <div className="flex flex-col items-center mx-2">
              <span className="text-lg font-bold tabular-nums text-white/90">{duelHp(attacker, defender)}</span>
              <span className="text-xs text-white/60">HP</span>
              <span className="text-lg font-bold tabular-nums text-white/90">{duelHp(defender, attacker)}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="text-right">
                <span className="text-sm font-bold uppercase tracking-wider" style={{ color: FACTION_COLORS[defender], fontFamily: "var(--font-heading)" }}>
                  {FACTION_LABELS[defender]}
                </span>
                <p className="text-[12px] text-white/55">{PASSIVE_INFO[defender].name}</p>
              </div>
              <SinCrest sin={defender} className="w-8 h-8" />
            </div>
            <button
              onClick={onClose}
              aria-label="Close"
              className="ml-auto w-11 h-11 -mr-3 text-white/60 hover:text-white/85 transition-colors text-2xl leading-none"
            >
              ×
            </button>
          </div>

        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          <p className="text-sm text-white/60 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
            In simulated duels {FACTION_LABELS[attacker]} won {rate.toFixed(1)}% and {FACTION_LABELS[defender]} {reverseRate.toFixed(1)}%.
          </p>
          {(attacker === defender ? [attacker] : [attacker, defender]).map((f) => (
            <div key={f} className="rounded-lg p-3" style={{ background: `${FACTION_COLORS[f]}0d`, border: `1px solid ${FACTION_COLORS[f]}2e` }} data-beat={f}>
              <h4 className="text-xs uppercase tracking-wider mb-1.5 font-bold" style={{ color: FACTION_COLORS[f], fontFamily: "var(--font-heading)" }}>
                Against {FACTION_LABELS[f]}
              </h4>
              <p className="text-sm text-white/60 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                {PASSIVE_INFO[f].description} {HOW_TO_BEAT[f]}
              </p>
            </div>
          ))}
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
}

/* ─── Main Page ─────────────────────────────────────────────── */
export default function MatchupMatrix() {
  usePageMeta({
    title: "Matchup Matrix — Faction vs Faction",
    description: "Starting HP and win rate of every duel between two sins, measured in simulated games on the real engine.",
    canonicalPath: "/matchups",
  });

  const [hoveredCell, setHoveredCell] = useState<string | null>(null);
  const [drilldownCell, setDrilldownCell] = useState<string | null>(null);

  // Whom each sin finds easiest and hardest, read from the HP that evens the duel.
  const factionStats = useMemo(() => {
    return FACTIONS.map((faction) => {
      const duels = FACTIONS.filter((f) => f !== faction).map((opponent) => ({ opponent, hp: duelHp(faction, opponent) }));
      const best = duels.reduce((a, b) => (a.hp < b.hp ? a : b));
      const worst = duels.reduce((a, b) => (a.hp > b.hp ? a : b));
      const avg = duels.reduce((sum, d) => sum + d.hp, 0) / duels.length;
      return { faction, best, worst, avg };
    });
  }, []);

  const handleHover = useCallback((key: string | null) => {
    setHoveredCell(key);
  }, []);

  const handleCellClick = useCallback((key: string) => {
    setDrilldownCell(key);
  }, []);

  // Get tooltip info for hovered cell
  const tooltipInfo = useMemo(() => {
    if (!hoveredCell) return null;
    const [attacker, defender] = hoveredCell.split("-") as [SinType, SinType];
    const rate = MATCHUP_DATA[attacker][defender];
    return { attacker, defender, rate };
  }, [hoveredCell]);

  return (
    <div className="min-h-screen bg-[var(--color-page-bg)] text-white relative overflow-hidden">
      <BackLink />
      {/* Background effects */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <EmberField count={15} />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
          }}
        />
      </div>

      {/* Hero */}
      <header className="relative z-10 pt-16 pb-10 sm:pt-20 sm:pb-14 px-4">
        <div className="max-w-5xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="flex items-center justify-center gap-2 mb-4">
              <div className="h-px w-12 bg-gradient-to-r from-transparent to-amber-500/30" />
              <span
                className="text-[12px] tracking-[0.22em] text-amber-200/75 uppercase"
                style={{ fontFamily: "var(--font-heading)" }}
              >
                Faction Dynamics
              </span>
              <div className="h-px w-12 bg-gradient-to-l from-transparent to-amber-500/30" />
            </div>
            <h1
              className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-wide mb-3"
              style={{ fontFamily: "var(--font-heading)", color: "rgba(255, 255, 255, 0.9)" }}
            >
              Matchup Matrix
            </h1>
            <p
              className="text-sm sm:text-base text-white/60 max-w-xl mx-auto leading-relaxed"
              style={{ fontFamily: "var(--font-body)" }}
            >
              What the row sin starts with in a duel against the column sin, and how often it then wins.
              Measured in {DUEL_GAMES.toLocaleString("en-US")} simulated duels. 50% is even. Real players can do very differently.
            </p>
          </motion.div>
        </div>
      </header>

      {/* Heatmap Grid */}
      <section className="relative z-10 px-4 pb-8">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            {/* Scrollable container for mobile */}
            <div className="overflow-x-auto -mx-4 px-4 pb-2 scrollbar-hide">
              <div className="min-w-[600px]">
                <table
                  className="w-full border-collapse"
                  style={{
                    background: "rgba(10, 10, 15, 0.6)",
                    border: "1px solid rgba(255, 255, 255, 0.06)",
                    borderRadius: "12px",
                    overflow: "hidden",
                  }}
                >
                  {/* Column headers */}
                  <thead>
                    <tr>
                      <th
                        className="p-2 sm:p-3 text-[12px] sm:text-[12px] text-white/55 uppercase tracking-wider text-right"
                        style={{ fontFamily: "var(--font-heading)", borderBottom: "1px solid rgba(255, 255, 255, 0.06)" }}
                      >
                        <span className="hidden sm:inline">Row vs Col</span>
                        <span className="sm:hidden">vs</span>
                      </th>
                      {FACTIONS.map((faction) => (
                        <th
                          key={faction}
                          className="p-1.5 sm:p-2 text-center"
                          style={{ borderBottom: "1px solid rgba(255, 255, 255, 0.06)" }}
                        >
                          <div className="flex flex-col items-center gap-1">
                            <SinCrest sin={faction} className="w-5 h-5 sm:w-6 sm:h-6" />
                            <span
                              className="text-[12px] sm:text-[12px] font-bold uppercase tracking-wider"
                              style={{ color: FACTION_COLORS[faction], fontFamily: "var(--font-heading)" }}
                            >
                              {FACTION_LABELS[faction].slice(0, 3)}
                            </span>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>

                  {/* Data rows */}
                  <tbody>
                    {FACTIONS.map((attacker) => (
                      <tr key={attacker}>
                        {/* Row header */}
                        <td className="p-1.5 sm:p-2 text-right" style={{ borderRight: "1px solid rgba(255, 255, 255, 0.06)" }}>
                          <div className="flex items-center justify-end gap-1.5">
                            <span
                              className="text-[12px] sm:text-[12px] font-bold uppercase tracking-wider"
                              style={{ color: FACTION_COLORS[attacker], fontFamily: "var(--font-heading)" }}
                            >
                              {FACTION_LABELS[attacker].slice(0, 3)}
                            </span>
                            <SinCrest sin={attacker} className="w-5 h-5 sm:w-6 sm:h-6" />
                          </div>
                        </td>

                        {/* Data cells */}
                        {FACTIONS.map((defender) => (
                          <HeatmapCell
                            key={defender}
                            attacker={attacker}
                            defender={defender}
                            value={MATCHUP_DATA[attacker][defender]}
                            isHovered={hoveredCell === `${attacker}-${defender}`}
                            onHover={handleHover}
                            onClick={handleCellClick}
                          />
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center justify-center gap-4 mt-4 text-sm text-white/55">
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-3 rounded" style={{ background: "rgba(239, 68, 68, 0.25)" }} />
                <span>Starts lower: the stronger sin</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-3 rounded" style={{ background: "rgba(255, 255, 255, 0.06)" }} />
                <span>Starts level</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-3 rounded" style={{ background: "rgba(34, 197, 94, 0.25)" }} />
                <span>Starts higher: the weaker sin</span>
              </div>
              <div className="flex items-center gap-1.5 text-amber-200/75">
                <span>Tap any cell for details</span>
              </div>
            </div>

            {/* Tooltip */}
            {tooltipInfo && (
              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 rounded-lg p-4"
                style={{
                  background: "linear-gradient(135deg, rgba(15, 12, 10, 0.9), rgba(20, 15, 12, 0.85))",
                  border: "1px solid rgba(245, 158, 11, 0.15)",
                }}
              >
                <div className="flex items-center gap-3 mb-2">
                  <SinCrest sin={tooltipInfo.attacker} className="w-6 h-6" />
                  <span className="text-sm font-bold" style={{ color: FACTION_COLORS[tooltipInfo.attacker], fontFamily: "var(--font-heading)" }}>
                    {FACTION_LABELS[tooltipInfo.attacker]}
                  </span>
                  <span className="text-white/60 text-xs">vs</span>
                  <SinCrest sin={tooltipInfo.defender} className="w-6 h-6" />
                  <span className="text-sm font-bold" style={{ color: FACTION_COLORS[tooltipInfo.defender], fontFamily: "var(--font-heading)" }}>
                    {FACTION_LABELS[tooltipInfo.defender]}
                  </span>
                  <span className="ml-auto text-sm tabular-nums text-white/80">
                    {duelHp(tooltipInfo.attacker, tooltipInfo.defender)} against {duelHp(tooltipInfo.defender, tooltipInfo.attacker)} HP, wins {tooltipInfo.rate.toFixed(1)}%
                  </span>
                </div>
              </motion.div>
            )}
          </motion.div>
        </div>
      </section>

      {/* Faction Summary Cards */}
      <section className="relative z-10 px-4 pb-10">
        <div className="max-w-5xl mx-auto">
          <h2
            className="text-xl sm:text-2xl font-bold text-white/80 mb-6"
            style={{ fontFamily: "var(--font-heading)" }}
          >
            Faction Matchup Profiles
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {factionStats.map(({ faction, best, worst, avg }) => (
              <motion.div
                key={faction}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-lg p-4"
                style={{
                  background: "linear-gradient(135deg, rgba(15, 12, 10, 0.5), rgba(20, 15, 12, 0.3))",
                  border: `1px solid ${FACTION_COLORS[faction]}15`,
                }}
              >
                <div className="flex items-center gap-2 mb-3">
                  <SinCrest sin={faction} className="w-6 h-6" />
                  <span
                    className="text-sm font-bold uppercase tracking-wider"
                    style={{ color: FACTION_COLORS[faction], fontFamily: "var(--font-heading)" }}
                  >
                    {FACTION_LABELS[faction]}
                  </span>
                  <span className="ml-auto text-xs font-mono text-white/60">
                    {Math.round(avg)} HP on average
                  </span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-white/60">Strongest against</span>
                    <span className="flex items-center gap-1">
                      <SinCrest sin={best.opponent} className="w-3.5 h-3.5" />
                      <span style={{ color: "rgba(134, 239, 172, 0.8)" }} className="font-mono">
                        {best.hp} HP
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-white/60">Weakest against</span>
                    <span className="flex items-center gap-1">
                      <SinCrest sin={worst.opponent} className="w-3.5 h-3.5" />
                      <span style={{ color: "rgba(252, 165, 165, 0.8)" }} className="font-mono">
                        {worst.hp} HP
                      </span>
                    </span>
                  </div>
                </div>
                <div className="mt-2 text-[12px] text-white/55" style={{ fontFamily: "var(--font-body)" }}>
                  {PASSIVE_INFO[faction].name} — {PASSIVE_INFO[faction].description.split(".")[0]}.
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Methodology Note */}
      <ScrollReveal direction="up" delay={50} distance={20}>
      <section className="relative z-10 px-4 pb-16">
        <div className="max-w-5xl mx-auto">
          <div
            className="rounded-xl p-6"
            style={{
              background: "linear-gradient(135deg, rgba(15, 12, 10, 0.4), rgba(20, 15, 12, 0.2))",
              border: "1px solid rgba(255, 255, 255, 0.04)",
            }}
          >
            <h3
              className="text-sm font-semibold text-amber-200/75 mb-3 tracking-wider uppercase"
              style={{ fontFamily: "var(--font-heading)" }}
            >
              Methodology Note
            </h3>
            <p className="text-xs text-white/60 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
              Computer players duelled with many kinds of decks and the full rules: vows, sacrifices and debt, in {BALANCE_DATE}. The
              win rates are with the HP the Scales gave each deck. The HP shown is about what a random deck gets; yours is weighed when
              the game starts. People play in ways a computer does not.
            </p>
          </div>
        </div>
      </section>
      </ScrollReveal>

      {/* Footer */}
      <footer className="relative z-10 px-4 pb-8">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center justify-center gap-2 mb-3">
            <div className="h-px w-12 bg-gradient-to-r from-transparent to-amber-500/20" />
            <svg width="8" height="8" viewBox="0 0 12 12" className="text-amber-500/75">
              <path d="M6 0L7.5 4.5L12 6L7.5 7.5L6 12L4.5 7.5L0 6L4.5 4.5Z" fill="currentColor" />
            </svg>
            <div className="h-px w-12 bg-gradient-to-l from-transparent to-amber-500/20" />
          </div>
          <p className="text-center text-[12px] text-white/50" style={{ fontFamily: "var(--font-heading)" }}>
            7 Deadly Sins. Matchup Matrix, simulated games, {BALANCE_DATE}
          </p>
        </div>
      </footer>

      {/* Drill-Down Modal */}
      {drilldownCell && (() => {
        const [att, def] = drilldownCell.split("-") as [SinType, SinType];
        return (
          <MatchupDrillDown
            attacker={att}
            defender={def}
            onClose={() => setDrilldownCell(null)}
          />
        );
      })()}
    </div>
  );
}
