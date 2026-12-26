/**
 * Balance Analysis Page — Deep-dive into faction balance methodology and results
 *
 * Presents the complete balance analysis as a premium, themed web page with:
 * - Executive summary hero section
 * - Measured win rates (shared/balanceData.ts), before and after the last tuning
 * - What each passive does and what changed
 * - Discussion section for community engagement
 * - Consistent dark gothic cathedral branding
 */

import { type ReactNode, memo, useCallback, lazy, Suspense } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import {
  GREED_TAX_PCT, LUST_TEMPTATION_PCT, PRIDE_HUBRIS_MULT, SLOTH_ENDURANCE_AOE_MULT, WRATH_VENGEANCE_PCT,
  type SinType,
} from "@shared/gameTypes";
import { BALANCE_DATE, BALANCE_GAMES, BALANCE_TABLES, WIN_BEFORE, WIN_NOW } from "@shared/balanceData";
import EmberField from "@/components/EmberField";
import { usePageMeta } from "@/hooks/usePageMeta";
import Icon from "@/components/Icon";

/* Lazy-load the discussion thread to keep initial bundle lean */
const DiscussionThread = lazy(() => import("@/components/DiscussionThread"));

/* ─── Faction Colors ─────────────────────────────────────────── */
const FACTION_COLORS: Record<string, string> = {
  wrath: "#ef4444",
  sloth: "#a855f7",
  greed: "#eab308",
  envy: "#10b981",
  pride: "#f0f0f0",
  lust: "#ec4899",
  gluttony: "#b45309",
};

const SIN_ORDER: SinType[] = ["wrath", "sloth", "greed", "envy", "pride", "lust", "gluttony"];
const SIN_LABELS: Record<SinType, string> = { wrath: "Wrath", sloth: "Sloth", greed: "Greed", envy: "Envy", pride: "Pride", lust: "Lust", gluttony: "Gluttony" };
const pct = (n: number) => `${Math.round(n * 100)}%`;

/* ─── Section Component ──────────────────────────────────────── */
const Section = memo(function Section({
  id,
  number,
  title,
  children,
}: {
  id: string;
  number: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <motion.section
      id={id}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.5 }}
      className="mb-16 md:mb-20"
    >
      <div className="flex items-center gap-3 mb-6">
        <span
          className="text-amber-500/40 text-sm tracking-widest"
          style={{ fontFamily: "var(--font-heading)" }}
        >
          {number}
        </span>
        <div className="h-px flex-1 bg-gradient-to-r from-amber-500/20 to-transparent" />
      </div>
      <h2
        className="text-2xl md:text-3xl text-white/90 mb-6 tracking-wide"
        style={{ fontFamily: "var(--font-heading)" }}
      >
        {title}
      </h2>
      {children}
    </motion.section>
  );
});

/* ─── Win rates, before and now ──────────────────────────────── */
const AXIS_MAX = 45;

function WinRateChart() {
  return (
    <figure className="my-6 rounded-xl border border-white/5 p-4 sm:p-6" style={{ background: "rgba(15, 12, 10, 0.6)" }} data-win-chart>
      <figcaption className="text-base text-white/80 mb-1" style={{ fontFamily: "var(--font-heading)" }}>
        Win rate of each sin, average over six kinds of table
      </figcaption>
      <p className="text-sm text-white/55 mb-4 flex flex-wrap gap-x-5 gap-y-1" style={{ fontFamily: "var(--font-body)" }}>
        <span className="inline-flex items-center gap-2"><i className="inline-block w-4 h-2.5 rounded-sm" style={{ background: "#f59e0b" }} />Now</span>
        <span className="inline-flex items-center gap-2"><i className="inline-block w-4 h-1.5 rounded-sm" style={{ background: "rgba(255,255,255,0.35)" }} />Before</span>
        <span className="inline-flex items-center gap-2"><i className="inline-block w-0 h-4 border-l border-dashed border-white/60" />25%, even</span>
      </p>
      <div className="relative space-y-3">
        {SIN_ORDER.map((sin) => (
          <div key={sin} className="grid grid-cols-[5rem_1fr_3rem] gap-3 items-center" title={`${SIN_LABELS[sin]}: ${WIN_NOW[sin].toFixed(1)}% now, ${WIN_BEFORE[sin].toFixed(1)}% before`}>
            <span className="text-sm text-white/75" style={{ fontFamily: "var(--font-heading)" }}>{SIN_LABELS[sin]}</span>
            <div className="relative py-0.5">
              <div className="h-3 rounded-r" style={{ width: `${(WIN_NOW[sin] / AXIS_MAX) * 100}%`, background: "#f59e0b" }} />
              <div className="h-1.5 mt-0.5 rounded-r" style={{ width: `${(WIN_BEFORE[sin] / AXIS_MAX) * 100}%`, background: "rgba(255,255,255,0.35)" }} />
              <span className="absolute -inset-y-1.5 border-l border-dashed border-white/60" style={{ left: `${(25 / AXIS_MAX) * 100}%` }} />
            </div>
            <span className="text-sm text-white/85 text-right tabular-nums">{WIN_NOW[sin].toFixed(0)}%</span>
          </div>
        ))}
      </div>
    </figure>
  );
}

/* ─── Data Table Component ───────────────────────────────────── */
function DataTable({
  headers,
  rows,
  highlightCol,
}: {
  headers: string[];
  rows: (string | React.ReactNode)[][];
  highlightCol?: number;
}) {
  return (
    <div className="overflow-x-auto my-6 rounded-xl border border-white/5">
      <table className="w-full text-sm">
        <thead>
          <tr style={{ background: "rgba(245, 158, 11, 0.05)" }}>
            {headers.map((h, i) => (
              <th
                key={i}
                className="px-4 py-3 text-left text-amber-200/60 font-semibold tracking-wider text-xs uppercase"
                style={{ fontFamily: "var(--font-heading)" }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr
              key={ri}
              className="border-t border-white/5 hover:bg-white/[0.02] transition-colors"
            >
              {row.map((cell, ci) => (
                <td
                  key={ci}
                  className={`px-4 py-2.5 ${
                    ci === highlightCol ? "text-amber-200/80 font-semibold" : "text-white/50"
                  }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ─── Stat Card ──────────────────────────────────────────────── */
function StatCard({ value, label, accent }: { value: string; label: string; accent?: string }) {
  return (
    <div
      className="rounded-xl p-4 text-center border border-white/5"
      style={{
        background: "linear-gradient(135deg, rgba(15, 12, 10, 0.6), rgba(20, 15, 12, 0.4))",
      }}
    >
      <div
        className="text-2xl md:text-3xl font-bold tracking-wide"
        style={{ fontFamily: "var(--font-heading)", color: accent || "rgba(245, 158, 11, 0.9)" }}
      >
        {value}
      </div>
      <div className="text-xs text-white/30 mt-1 tracking-wider uppercase" style={{ fontFamily: "var(--font-heading)" }}>
        {label}
      </div>
    </div>
  );
}

/* ─── Faction Badge ──────────────────────────────────────────── */
function FactionBadge({ name, color }: { name: string; color: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-semibold tracking-wider uppercase"
      style={{
        fontFamily: "var(--font-heading)",
        color,
        background: `${color}15`,
        border: `1px solid ${color}25`,
      }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />
      {name}
    </span>
  );
}

/* ─── Table of Contents ──────────────────────────────────────── */
const TOC_ITEMS = [
  { id: "summary", label: "Where we stand" },
  { id: "tables", label: "Table by table" },
  { id: "passives", label: "The seven passives" },
  { id: "changes", label: "What we changed" },
  { id: "uneven", label: "Still uneven" },
  { id: "methodology", label: "How we measure" },
  { id: "discussion", label: "Discussion" },
];

function TableOfContents() {
  const scrollTo = useCallback((id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  return (
    <nav className="hidden lg:block fixed left-6 top-1/2 -translate-y-1/2 z-30">
      <div
        className="rounded-xl p-3 border border-white/5"
        style={{
          background: "linear-gradient(135deg, rgba(10, 8, 6, 0.9), rgba(15, 12, 10, 0.85))",
          backdropFilter: "blur(8px)",
        }}
      >
        <p
          className="text-[8px] tracking-[0.4em] text-amber-200/25 uppercase mb-3 px-2"
          style={{ fontFamily: "var(--font-heading)" }}
        >
          Contents
        </p>
        <ul className="space-y-0.5">
          {TOC_ITEMS.map((item) => (
            <li key={item.id}>
              <button
                onClick={() => scrollTo(item.id)}
                className="w-full text-left px-2 py-1 text-[11px] text-white/30 hover:text-amber-200/70 rounded transition-colors duration-200 tracking-wide"
                style={{ fontFamily: "var(--font-heading)" }}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MAIN PAGE
   ═══════════════════════════════════════════════════════════════ */

export default function BalanceAnalysis() {
  usePageMeta({
    title: "Balance Analysis — How We Tune the Seven Sins",
    description: "Measured win rates of the seven sins, what each passive does, what we changed and what is still uneven.",
    canonicalPath: "/balance",
  });

  return (
    <div className="min-h-screen bg-[var(--color-page-bg-deep)] relative">
      {/* Atmospheric background */}
      <EmberField count={12} />
      <div className="absolute inset-0 noise-overlay pointer-events-none" style={{ zIndex: 1 }} />

      {/* Table of Contents (desktop sidebar) */}
      <TableOfContents />

      {/* ═══ HERO SECTION ═══ */}
      <header className="relative z-10 pt-20 pb-16 md:pt-28 md:pb-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          {/* Back link */}
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-white/30 hover:text-amber-200/60 text-xs tracking-widest uppercase mb-8 transition-colors"
            style={{ fontFamily: "var(--font-heading)" }}
          >
            <Icon name="back" size={16} />
            Back to Cathedral
          </Link>

          {/* Ornament */}
          <div className="flex items-center justify-center gap-2 mb-6">
            <div className="h-px w-12 bg-gradient-to-r from-transparent to-amber-500/30" />
            <svg width="10" height="10" viewBox="0 0 12 12" className="text-amber-500/30">
              <path d="M6 0L7.5 4.5L12 6L7.5 7.5L6 12L4.5 7.5L0 6L4.5 4.5Z" fill="currentColor" />
            </svg>
            <div className="h-px w-12 bg-gradient-to-l from-transparent to-amber-500/30" />
          </div>

          <p
            className="text-[9px] md:text-[10px] tracking-[0.5em] text-amber-200/30 uppercase mb-4"
            style={{ fontFamily: "var(--font-heading)" }}
          >
            Technical Deep-Dive
          </p>

          <h1
            className="text-3xl md:text-5xl lg:text-6xl text-white/90 mb-4 tracking-wider"
            style={{ fontFamily: "var(--font-heading)" }}
          >
            Balance Analysis
          </h1>

          <p className="text-white/40 text-base md:text-lg max-w-2xl mx-auto leading-relaxed italic" style={{ fontFamily: "var(--font-body)" }}>
            Four players at the table, so every sin should win one game in four. We are not there yet. This is how close it is, and what is still uneven.
          </p>

          {/* Key stats row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-10 max-w-3xl mx-auto">
            <StatCard value="25%" label="Target Win Rate" />
            <StatCard value="424" label="Total Cards" />
            <StatCard value="7" label="Passives Tuned" />
            <StatCard value={BALANCE_DATE} label="Latest Tuning" />
          </div>

          {/* Ornament */}
          <div className="flex items-center justify-center gap-2 mt-10">
            <div className="h-px w-20 bg-gradient-to-r from-transparent to-white/10" />
            <div className="w-1 h-1 rotate-45 bg-white/15" />
            <div className="h-px w-20 bg-gradient-to-l from-transparent to-white/10" />
          </div>
        </div>
      </header>

      {/* ═══ CONTENT ═══ */}
      <main className="relative z-10 max-w-4xl mx-auto px-4 pb-20">

        <Section id="summary" number="01" title="Where we stand">
          <div className="prose-gothic">
            <p>
              Every sin now wins between <strong>{Math.min(...SIN_ORDER.map((s) => WIN_NOW[s])).toFixed(0)}% and {Math.max(...SIN_ORDER.map((s) => WIN_NOW[s])).toFixed(0)}%</strong> of
              its games, averaged over six kinds of table. Before this pass it was {Math.min(...SIN_ORDER.map((s) => WIN_BEFORE[s])).toFixed(0)}% to {Math.max(...SIN_ORDER.map((s) => WIN_BEFORE[s])).toFixed(0)}%.
              These are simulated games between computer players, on the same engine that runs yours.
            </p>
          </div>
          <WinRateChart />
        </Section>

        <Section id="tables" number="02" title="Table by table">
          <div className="prose-gothic">
            <p>Win rate now, per kind of table. Even is 25% with four players, 33% with three and 50% in a duel.</p>
          </div>
          <DataTable
            headers={["Table", ...SIN_ORDER.map((s) => SIN_LABELS[s])]}
            rows={BALANCE_TABLES.map((t) => [t.label, ...SIN_ORDER.map((s) => `${t.now[s].toFixed(0)}%`)])}
          />
        </Section>

        <Section id="passives" number="03" title="The seven passives">
          <ul className="my-6 space-y-3">
            {([

              [<FactionBadge name="Wrath" color={FACTION_COLORS.wrath} />, "Vengeance", `Throws ${pct(WRATH_VENGEANCE_PCT)} of the damage it takes back at the attacker`, "The same"],
              [<FactionBadge name="Sloth" color={FACTION_COLORS.sloth} />, "Endurance", `Each rite: ward from the corruption it holds, and ${SLOTH_ENDURANCE_AOE_MULT} damage per corruption to every rival`, "1 damage per corruption"],
              [<FactionBadge name="Greed" color={FACTION_COLORS.greed} />, "Tax", `${pct(GREED_TAX_PCT)} of the third tick of its damage becomes ward`, "6%, usually 1 ward"],
              [<FactionBadge name="Envy" color={FACTION_COLORS.envy} />, "Jealousy", "A hit doubles the target's worst curse", "Made it 48% worse"],
              [<FactionBadge name="Pride" color={FACTION_COLORS.pride} />, "Hubris", `Seal the costliest card: damage, healing and ward ${pct(PRIDE_HUBRIS_MULT - 1)} stronger`, "59% stronger, and corruption doubled"],
              [<FactionBadge name="Lust" color={FACTION_COLORS.lust} />, "Temptation", `Damage over time heals it for ${pct(LUST_TEMPTATION_PCT)}`, "1%, usually 0 HP"],
              [<FactionBadge name="Gluttony" color={FACTION_COLORS.gluttony} />, "Devourer", "About 2 corruption for every 5 cards burned", "About 2 for every card"],
            ] as [ReactNode, string, string, string][]).map(([badge, name, now, before]) => (
              <li key={name} className="rounded-xl border border-white/5 p-4" style={{ background: "rgba(15, 12, 10, 0.6)" }}>
                <div className="flex items-center gap-3 mb-2">
                  {badge}
                  <span className="text-sm text-white/60" style={{ fontFamily: "var(--font-heading)" }}>{name}</span>
                </div>
                <p className="text-base text-white/85 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>{now}.</p>
                <p className="text-sm text-white/50 mt-1" style={{ fontFamily: "var(--font-body)" }}>Before: {before.charAt(0).toLowerCase() + before.slice(1)}.</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="changes" number="04" title="What we changed, and why">
          <div className="prose-gothic">
            <p>
              <strong>Corruption wins games, not damage.</strong> You gain one corruption a rite. Corruption effects compound like
              everything else, so a card that steals 1 for three rites takes 4, and 12 from a full table. Greed kept winning
              even when we took all its damage away. Its thefts are shorter now, and so are the corruption gains of Greed and Pride.
            </p>
            <p>
              <strong>Hubris rounded up.</strong> Pride's bonus turned +1 corruption into +2. It no longer touches corruption or card draw.
            </p>
            <p>
              <strong>Lust and Greed had passives that did nothing.</strong> Our older tuning ran on a simplified model of the game. That model
              called Lust the strongest sin, so its healing was cut to 1%. In the real game Lust was the weakest. Both passives work again.
            </p>
            <p>
              <strong>Cards.</strong> Greed's damage, ward and thefts of HP and ward are about a quarter lower. Envy's damage and thefts are about a tenth higher.
              The cards of Wrath, Sloth, Lust and Gluttony did not change.
            </p>
          </div>
        </Section>

        <Section id="uneven" number="05" title="Still uneven">
          <div className="prose-gothic">
            <p>
              <strong>Duels.</strong> With one rival, Wrath and Envy win far more than half and Sloth far less. Changing the passives for duels
              barely helped, so this needs another answer. The game is built for three and four.
            </p>
            <p>
              <strong>Tables of three.</strong> Envy wins about 43% where 33% is even.
            </p>
            <p>
              <strong>Phantoms among themselves.</strong> When no human plays, Gluttony wins most often. With you at the table, that edge is nearly gone.
            </p>
          </div>
        </Section>

        <Section id="methodology" number="06" title="How we measure">
          <div className="prose-gothic">
            <p>
              {BALANCE_GAMES.toLocaleString("en-US")} simulated games in {BALANCE_DATE}, with random decks of 30 from each sin. The skilled players pick their best cards
              for the corruption they have, borrow, sacrifice, swear vows and ally. Some of them backstab. Phantoms are the ones you meet in the game.
            </p>
            <p>
              A win rate can be about two points off by chance. And people are not computer players: a deck you built yourself, or a friend who
              holds a grudge, will change these numbers. Per pairing of sins, see the <Link href="/matchups" className="underline hover:text-white">matchup matrix</Link>.
            </p>
          </div>
        </Section>

        <Section id="discussion" number="07" title="Discussion">
          <div>
            {/* ── Community Discussion (database-backed) ── */}
            <div className="mt-10 pt-8 border-t border-white/5">
              <Suspense fallback={
                <div className="flex items-center justify-center py-8">
                  <div className="w-6 h-6 border-2 border-amber-500/20 border-t-amber-500/60 rounded-full animate-spin" />
                </div>
              }>
                <DiscussionThread pageContext="balance" />
              </Suspense>
            </div>
          </div>
        </Section>

        {/* ── Footer ── */}
        <div className="mt-20 pt-8 border-t border-white/5">
          <div className="flex items-center justify-center gap-2 mb-4">
            <div className="h-px w-16 bg-gradient-to-r from-transparent to-amber-500/20" />
            <svg width="10" height="10" viewBox="0 0 12 12" className="text-amber-500/20">
              <path d="M6 0L7.5 4.5L12 6L7.5 7.5L6 12L4.5 7.5L0 6L4.5 4.5Z" fill="currentColor" />
            </svg>
            <div className="h-px w-16 bg-gradient-to-l from-transparent to-amber-500/20" />
          </div>
          <div className="text-center">
            <p className="text-xs text-white/40 tracking-wider" style={{ fontFamily: "var(--font-heading)" }}>
              7 Deadly Sins Card Game. Balance Analysis, {BALANCE_DATE}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
