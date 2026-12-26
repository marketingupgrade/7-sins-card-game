/**
 * Matchup Matrix Page — 7x7 Faction Win Rate Heatmap
 *
 * Visualizes pairwise faction matchup dynamics in a 4-player FFA context.
 * Data derived from Monte Carlo simulation (v5.12 balance: 333 HP, x1.75 defense, Final Reckoning, 59 rebalanced cards, 7 retuned passives).
 *
 * Features:
 * - Interactive 7x7 heatmap grid with color-coded cells
 * - Hover tooltips with detailed matchup analysis
 * - Faction identity badges with archetype icons
 * - Analysis sections explaining key dynamics
 * - Mobile responsive with horizontal scroll
 * - Dark gothic cathedral branding
 */

import { useState, useMemo, memo, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { SinType, PASSIVE_INFO } from "@shared/gameTypes";
import { BALANCE_DATE, MATCHUPS, MATCHUP_GAMES } from "@shared/balanceData";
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
  gluttony: "#b45309",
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

/** How often the row sin finishes ahead of the column sin at the same table. Measured, see shared/balanceData.ts. */
const MATCHUP_DATA = MATCHUPS;

/** What to do about each sin when it sits across the table. */
const HOW_TO_BEAT: Record<SinType, string> = {
  wrath: "Steal its HP instead of wounding it: theft is not thrown back.",
  sloth: "Drain its corruption. Its ward and the damage it does to everyone both come from what it holds.",
  greed: "Spend your corruption, because Greed can only steal what you still hold. Sacrifice a card to end its long curses before the third tick.",
  envy: "Halve or end your worst curse before Envy hits you again. It only doubles what is already there.",
  pride: "Seal something more expensive. If your card costs more than Pride's, it gets no bonus that rite.",
  lust: "Sacrifice a card to cut its curses short. Every later tick that lands on you heals Lust.",
  gluttony: "Expect your discard pile to burn, and strike early, before the burns pay for its expensive cards.",
};

/* ─── Color Interpolation ───────────────────────────────────── */
function getHeatColor(value: number): string {
  // 50 = neutral, <50 = disadvantage (red), >50 = advantage (green)
  const deviation = value - 50;
  if (Math.abs(deviation) < 0.5) return "rgba(255, 255, 255, 0.06)";
  if (deviation > 0) {
    const intensity = Math.min(deviation / 4, 1);
    return `rgba(34, 197, 94, ${0.08 + intensity * 0.25})`;
  } else {
    const intensity = Math.min(Math.abs(deviation) / 4, 1);
    return `rgba(239, 68, 68, ${0.08 + intensity * 0.25})`;
  }
}

function getTextColor(value: number): string {
  const deviation = value - 50;
  if (Math.abs(deviation) < 0.5) return "rgba(255, 255, 255, 0.4)";
  if (deviation > 0) return "rgba(134, 239, 172, 0.9)";
  return "rgba(252, 165, 165, 0.9)";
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
        background: isDiagonal ? "rgba(255, 255, 255, 0.02)" : getHeatColor(value),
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
          <span className="text-white/15 text-xs">—</span>
        ) : (
          <span
            className="text-xs sm:text-sm font-mono font-semibold tabular-nums"
            style={{ color: getTextColor(value) }}
          >
            {value.toFixed(1)}%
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
  // Within three points is a coin flip at this number of games.
  const winner = rate >= 53 ? attacker : rate <= 47 ? defender : null;
  const winnerColor = winner ? FACTION_COLORS[winner] : "rgba(255,255,255,0.4)";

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
                <p className="text-[9px] text-white/25">{PASSIVE_INFO[attacker].name}</p>
              </div>
            </div>
            <div className="flex flex-col items-center mx-2">
              <span className="text-lg font-mono font-bold" style={{ color: getTextColor(rate) }}>
                {rate.toFixed(1)}%
              </span>
              <span className="text-[8px] text-white/20">vs</span>
              <span className="text-sm font-mono" style={{ color: getTextColor(reverseRate) }}>
                {reverseRate.toFixed(1)}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="text-right">
                <span className="text-sm font-bold uppercase tracking-wider" style={{ color: FACTION_COLORS[defender], fontFamily: "var(--font-heading)" }}>
                  {FACTION_LABELS[defender]}
                </span>
                <p className="text-[9px] text-white/25">{PASSIVE_INFO[defender].name}</p>
              </div>
              <SinCrest sin={defender} className="w-8 h-8" />
            </div>
            <button
              onClick={onClose}
              aria-label="Close"
              className="ml-auto w-11 h-11 -mr-3 text-white/50 hover:text-white/80 transition-colors text-2xl leading-none"
            >
              ×
            </button>
          </div>

          {/* Winner badge */}
          {winner && (
            <div className="flex items-center justify-center gap-2 mt-3 mb-1">
              <div className="h-px flex-1" style={{ background: `${winnerColor}20` }} />
              <span className="text-[10px] uppercase tracking-wider font-bold" style={{ color: winnerColor, fontFamily: "var(--font-heading)" }}>
                {FACTION_LABELS[winner]} ahead
              </span>
              <div className="h-px flex-1" style={{ background: `${winnerColor}20` }} />
            </div>
          )}
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          <p className="text-sm text-white/60 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
            {winner
              ? `${FACTION_LABELS[winner]} finished ahead more often.`
              : "Close to a coin flip."}{" "}
            Two other sins sit at the table as well, and they decide a lot.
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
    description: "Interactive matrix of estimated matchups for every faction combination, measured in simulated games on the live rules.",
    canonicalPath: "/matchups",
  });

  const [hoveredCell, setHoveredCell] = useState<string | null>(null);
  const [drilldownCell, setDrilldownCell] = useState<string | null>(null);

  // Compute strongest/weakest matchups for each faction
  const factionStats = useMemo(() => {
    return FACTIONS.map((faction) => {
      const matchups = FACTIONS.filter((f) => f !== faction).map((opp) => ({
        opponent: opp,
        rate: MATCHUP_DATA[faction][opp],
      }));
      const best = matchups.reduce((a, b) => (a.rate > b.rate ? a : b));
      const worst = matchups.reduce((a, b) => (a.rate < b.rate ? a : b));
      const avg = matchups.reduce((sum, m) => sum + m.rate, 0) / matchups.length;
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
                className="text-[10px] tracking-[0.4em] text-amber-200/40 uppercase"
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
              className="text-sm sm:text-base text-white/40 max-w-xl mx-auto leading-relaxed"
              style={{ fontFamily: "var(--font-body)" }}
            >
              How often the row sin finishes ahead of the column sin when both sit at the same table of four.
              Measured in {MATCHUP_GAMES.toLocaleString("en-US")} simulated games on the live rules. 50% is even. Real players can do very differently.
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
                        className="p-2 sm:p-3 text-[9px] sm:text-[10px] text-white/20 uppercase tracking-wider text-right"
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
                              className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider"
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
                              className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider"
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
            <div className="flex flex-wrap items-center justify-center gap-4 mt-4 text-[10px] text-white/30">
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-3 rounded" style={{ background: "rgba(239, 68, 68, 0.25)" }} />
                <span>Disadvantage (&lt;50%)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-3 rounded" style={{ background: "rgba(255, 255, 255, 0.06)" }} />
                <span>Even (~50%)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-3 rounded" style={{ background: "rgba(34, 197, 94, 0.25)" }} />
                <span>Advantage (&gt;50%)</span>
              </div>
              <div className="flex items-center gap-1.5 text-amber-200/30">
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
                  <span className="text-white/30 text-xs">vs</span>
                  <SinCrest sin={tooltipInfo.defender} className="w-6 h-6" />
                  <span className="text-sm font-bold" style={{ color: FACTION_COLORS[tooltipInfo.defender], fontFamily: "var(--font-heading)" }}>
                    {FACTION_LABELS[tooltipInfo.defender]}
                  </span>
                  <span className="ml-auto text-sm font-mono" style={{ color: getTextColor(tooltipInfo.rate) }}>
                    {tooltipInfo.rate.toFixed(1)}%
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
                  <span className="ml-auto text-xs font-mono text-white/30">
                    avg {avg.toFixed(1)}%
                  </span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-white/40">Best vs</span>
                    <span className="flex items-center gap-1">
                      <SinCrest sin={best.opponent} className="w-3.5 h-3.5" />
                      <span style={{ color: "rgba(134, 239, 172, 0.8)" }} className="font-mono">
                        {best.rate.toFixed(1)}%
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-white/40">Worst vs</span>
                    <span className="flex items-center gap-1">
                      <SinCrest sin={worst.opponent} className="w-3.5 h-3.5" />
                      <span style={{ color: "rgba(252, 165, 165, 0.8)" }} className="font-mono">
                        {worst.rate.toFixed(1)}%
                      </span>
                    </span>
                  </div>
                </div>
                <div className="mt-2 text-[10px] text-white/25" style={{ fontFamily: "var(--font-body)" }}>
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
              className="text-sm font-semibold text-amber-200/60 mb-3 tracking-wider uppercase"
              style={{ fontFamily: "var(--font-heading)" }}
            >
              Methodology Note
            </h3>
            <p className="text-xs text-white/35 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
              Computer players sat at tables of four with four different sins and the full rules: vows, sacrifices, debt,
              alliances and backstabs. They ran on the same engine that runs your games, in {BALANCE_DATE}. Whoever falls last
              finishes highest. A cell can be a few points off by chance, and people play in ways a computer does not.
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
            <svg width="8" height="8" viewBox="0 0 12 12" className="text-amber-500/20">
              <path d="M6 0L7.5 4.5L12 6L7.5 7.5L6 12L4.5 7.5L0 6L4.5 4.5Z" fill="currentColor" />
            </svg>
            <div className="h-px w-12 bg-gradient-to-l from-transparent to-amber-500/20" />
          </div>
          <p className="text-center text-[10px] text-white/15" style={{ fontFamily: "var(--font-heading)" }}>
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
