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
  GREED_TAX_PCT, LUST_TEMPTATION_PCT, PRIDE_HUBRIS_MULT, SLOTH_ENDURANCE_AOE_MULT, WRATH_VENGEANCE_PCT, ENVY_JEALOUSY_PCT,
  type SinType,
} from "@shared/gameTypes";
import { BALANCE_DATE, BALANCE_GAMES, BALANCE_SIZES, BALANCE_TABLES } from "@shared/balanceData";
import { startingHp } from "@shared/scales";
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

/* ─── The most uneven table, before and now ────────────────── */
function WinRateChart() {
  return (
    <figure className="my-6 rounded-xl border border-white/5 p-4 sm:p-6" style={{ background: "rgba(15, 12, 10, 0.6)" }} data-win-chart>
      <figcaption className="text-base text-white/80 mb-1" style={{ fontFamily: "var(--font-heading)" }}>
        How often the strongest deck wins at the most uneven table
      </figcaption>
      <p className="text-sm text-white/55 mb-4 flex flex-wrap gap-x-5 gap-y-1" style={{ fontFamily: "var(--font-body)" }}>
        <span className="inline-flex items-center gap-2"><i className="inline-block w-4 h-2.5 rounded-sm" style={{ background: "#f59e0b" }} />Now</span>
        <span className="inline-flex items-center gap-2"><i className="inline-block w-4 h-1.5 rounded-sm" style={{ background: "rgba(255,255,255,0.35)" }} />Before</span>
        <span className="inline-flex items-center gap-2"><i className="inline-block w-0 h-4 border-l border-dashed border-white/60" />Even</span>
      </p>
      <div className="relative space-y-4">
        {BALANCE_SIZES.map((t) => (
          <div key={t.players} className="grid grid-cols-[6.5rem_1fr_3.75rem] gap-3 items-center" title={`${t.label}: ${t.highest.toFixed(2)}% now, ${t.before.toFixed(1)}% before, ${t.even}% is even`}>
            <span className="text-sm leading-tight text-white/75" style={{ fontFamily: "var(--font-heading)" }}>{t.label}</span>
            <div className="relative py-0.5">
              <div className="h-3 rounded-r" style={{ width: `${t.highest}%`, background: "#f59e0b" }} />
              <div className="h-1.5 mt-0.5 rounded-r" style={{ width: `${t.before}%`, background: "rgba(255,255,255,0.35)" }} />
              <span className="absolute -inset-y-1.5 border-l border-dashed border-white/60" style={{ left: `${t.even}%` }} />
            </div>
            <span className="text-sm text-white/85 text-right tabular-nums">{t.highest.toFixed(1)}%</span>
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
  { id: "tables", label: "Sin by sin" },
  { id: "scales", label: "The Scales" },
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
    description: "Measured win rates of every line-up of the seven sins, how starting HP evens them out, and what is still uneven.",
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
            Whoever you play and whoever you meet, every sin at the table should win equally often. We are not there yet for every way to play. This is how close it is, and what is still uneven.
          </p>

          {/* Key stats row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-10 max-w-3xl mx-auto">
            <StatCard value={String(BALANCE_SIZES.reduce((n, t) => n + t.tables, 0))} label="Tables Tested" />
            <StatCard value="424" label="Total Cards" />
            <StatCard value={`${Math.round(BALANCE_GAMES / 1e6)}M`} label="Simulated Games" />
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
              An average can be even while single games are not: a sin that loses every duel and wins at every full table looks fine.
              So we measure <strong>every line-up of sins on its own</strong>, and with every kind of deck: random ones, themed ones, the strongest and
              the weakest we can build, and one against the other. The aim is that no deck wins more than one point above its fair share.
            </p>
          </div>
          <WinRateChart />
          <DataTable
            headers={["Table", "Tables tested", "Even", "Highest win rate", "Limit", "Within"]}
            rows={BALANCE_SIZES.map((t) => [t.label, String(t.tables), `${t.even.toFixed(2)}%`, `${t.highest.toFixed(2)}%`, `${t.limit.toFixed(2)}%`, `${t.within} of ${t.tables}`])}
          />
          <p className="text-sm text-white/60" style={{ fontFamily: "var(--font-body)" }}>
            Before: the old card numbers, with 333 HP for everyone and the same kinds of decks.
          </p>
        </Section>

        <Section id="tables" number="02" title="Sin by sin">
          <div className="prose-gothic">
            <p>Win rate of each sin, averaged over all its tables. Even is 50% in a duel, 33.33% with three players and 25% with four.</p>
          </div>
          <DataTable
            headers={["Table", ...SIN_ORDER.map((s) => SIN_LABELS[s])]}
            rows={BALANCE_TABLES.map((t) => [t.label, ...SIN_ORDER.map((s) => `${t.now[s].toFixed(1)}%`)])}
          />
        </Section>

        <Section id="scales" number="03" title="The Scales">
          <div className="prose-gothic">
            <p>
              A card is as strong in one game as in the next, so card numbers alone cannot make Wrath even against Sloth and against Envy
              at the same time. We tried to add up what cards are worth, too. It fails: a card that is good next to one card is wasted next to another,
              and with the best formula we found some decks still won 63% of their duels.
            </p>
            <p>
              So <strong>the game weighs the decks that are really on the table</strong>. When the host begins, those decks play each other tens of
              thousands of times on the host's device, with the same rules as your game. From that it works out the starting HP at which everyone wins
              about equally often. The stronger side starts lower, the weaker one higher, and a table averages 333 a head.
            </p>
            <p>About what the row starts with against the column in a duel, with random decks:</p>
          </div>
          <DataTable
            headers={["", ...SIN_ORDER.map((s) => SIN_LABELS[s])]}
            rows={SIN_ORDER.map((a) => [SIN_LABELS[a], ...SIN_ORDER.map((b) => String(startingHp([a, b])[0]))])}
          />
        </Section>

        <Section id="passives" number="04" title="The seven passives">
          <ul className="my-6 space-y-3">
            {([

              [<FactionBadge name="Wrath" color={FACTION_COLORS.wrath} />, "Vengeance", `Throws ${pct(WRATH_VENGEANCE_PCT)} of the damage it takes back at the attacker`, "62%"],
              [<FactionBadge name="Sloth" color={FACTION_COLORS.sloth} />, "Endurance", `Each rite: ward from the corruption it holds, and ${SLOTH_ENDURANCE_AOE_MULT} damage per corruption to every rival`, "1 damage per corruption"],
              [<FactionBadge name="Greed" color={FACTION_COLORS.greed} />, "Tax", `${pct(GREED_TAX_PCT)} of the third tick of its damage becomes ward`, "6%, usually 1 ward"],
              [<FactionBadge name="Envy" color={FACTION_COLORS.envy} />, "Jealousy", `A hit makes the target's worst curse ${pct(ENVY_JEALOUSY_PCT)} stronger`, "Made it 48% worse"],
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

        <Section id="changes" number="05" title="What we changed, and why">
          <div className="prose-gothic">
            <p>
              <strong>Corruption wins games, not damage.</strong> You gain one corruption a rite. Corruption effects compound like
              everything else, so a card that steals 1 for three rites takes 4, and 12 from a full table. Most of those thefts and gains
              are shorter now, or gone. So are extra cards.
            </p>
            <p>
              <strong>Cards of one sin are worth the same.</strong> We measured what each of the 424 cards adds to a deck and moved its numbers or its
              cost until they were close together.
            </p>
            <p>
              <strong>Hubris rounded up.</strong> Pride's bonus turned +1 corruption into +2. It no longer touches corruption or card draw.
            </p>
            <p>
              <strong>Lust and Greed had passives that did nothing.</strong> Our older tuning ran on a simplified model of the game. That model
              called Lust the strongest sin, so its healing was cut to 1%. In the real game Lust was the weakest. Both passives work again.
            </p>
            <p>
              <strong>One hit point decided too much.</strong> The player with the fewest HP went first and took every unaimed hit. With
              different starting HP that was settled before the first card. Now the share of HP you have left counts.
            </p>
          </div>
        </Section>

        <Section id="uneven" number="06" title="Still uneven">
          <div className="prose-gothic">
            <p>
              <strong>People.</strong> You bluff, hold grudges and make deals. That is the point of the game, and no simulation catches it.
              If you play better than your rivals, you win more often. The Scales weigh decks, not players.
            </p>
            <p>
              <strong>Phantoms.</strong> The Scales are set for players who know the game. Phantoms play simpler, and against each other some sins
              still win more than their share.
            </p>
            <p>
              <strong>Slow phones.</strong> The weighing takes a few seconds, up to about ten on a slow phone. Such a phone plays fewer games, so its result is
              a little less exact.
            </p>
            <p>
              <strong>Decks we did not try.</strong> There are more decks than anyone can test. We tried many kinds, and each game weighs its own.
            </p>
          </div>
        </Section>

        <Section id="methodology" number="07" title="How we measure">
          <div className="prose-gothic">
            <p>
              {BALANCE_GAMES.toLocaleString("en-US")} simulated games in {BALANCE_DATE}. For each table we let the Scales weigh the decks exactly as in a real game,
              and then played 100,000 to 300,000 new games with the HP that came out. The players pick their best cards for the corruption they have,
              borrow, sacrifice, swear vows and ally. Some of them backstab. They learned what is worth playing from millions of games against each other.
            </p>
            <p>
              The simulation is a fast copy of the rules. A test plays its games again in the engine that runs yours and compares every
              hand, hit point and curse after every rite.
            </p>
            <p>
              Even 100,000 games leave some luck: about 0.16 points in a duel. Per pair of sins, see
              the <Link href="/matchups" className="underline hover:text-white">matchup matrix</Link>.
            </p>
          </div>
        </Section>

        <Section id="discussion" number="08" title="Discussion">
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
