/**
 * DeckGuide — how the deck wins, and what it stacks.
 *
 * PlanPicker: choose a way to win. PlanStrip: how far the plan is filled.
 * DeckGuide: the whole reading of a deck (plan, stack, best hand, costs, list).
 */
import { useMemo } from "react";
import { X } from "@/components/icons";
import type { CardDefinition, EffectType, SinType } from "@shared/gameTypes";
import { MAX_ENERGY } from "@shared/gameTypes";
import { deckWorth } from "@shared/scales";
import { CARD_ART_URLS } from "@/lib/cardArtUrls";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import { SIN_HEX_COLORS } from "@/lib/sinColors";
import { EFFECT_META } from "@/lib/effectMeta";
import { EFFECT_UNIT } from "@/lib/cardText";
import { bestStack, DECK_SIZE, deckGaps, deckStack, roleProgress, stackedHurt, suggestCards, type DeckPlan, type PlanId } from "@/lib/deckPlans";
import CompoundBars, { toneColor } from "@/components/CompoundBars";

const HEAD = { fontFamily: "var(--font-heading)" };

/** The sin's colour, light enough to read as text on near-black. */
const ink = (sin: SinType) => `color-mix(in oklch, ${SIN_HEX_COLORS[sin]} 78%, white)`;

export function PlanPicker({ plans, chosen, leaning, sin, onPick, onSkip }: {
  plans: DeckPlan[];
  chosen?: PlanId;
  leaning?: PlanId;
  sin: SinType;
  onPick: (id: PlanId) => void;
  onSkip: () => void;
}) {
  const color = ink(sin);
  return (
    <section data-plan-picker className="mb-4">
      <div className="flex items-end justify-between gap-3 mb-2">
        <h2 className="text-base sm:text-lg font-black leading-tight text-foreground" style={HEAD}>How do you want to win?</h2>
        <button onClick={onSkip} className="shrink-0 h-9 px-2 text-xs text-foreground/70 underline underline-offset-2">
          {chosen ? "Keep my plan" : "No plan"}
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-2">
        {plans.map((p) => (
          <button
            key={p.id}
            data-plan={p.id}
            onClick={() => onPick(p.id)}
            className="text-left rounded-xl p-3 touch-manipulation"
            style={{
              background: `linear-gradient(160deg, color-mix(in oklch, ${color} 14%, oklch(0.10 0.015 40)), oklch(0.10 0.015 40) 70%)`,
              border: `1.5px solid ${p.id === chosen ? color : "oklch(1 0 0 / 0.12)"}`,
            }}
          >
            <span className="block text-[15px] font-black leading-tight" style={{ ...HEAD, color }}>{p.name}</span>
            <span className="block mt-1 text-[13px] leading-snug text-foreground/75">{p.pitch}</span>
            {p.id === leaning && p.id !== chosen && <span className="block mt-1.5 text-[11px] font-bold text-amber-200/80">Your deck leans this way</span>}
          </button>
        ))}
      </div>
    </section>
  );
}

/** The plan at a glance: one meter per role, and the button that fills the rest. */
export function PlanStrip({ plan, deck, sin, onChange, onFill }: {
  plan?: DeckPlan;
  deck: CardDefinition[];
  sin: SinType;
  onChange: () => void;
  onFill: () => void;
}) {
  const color = ink(sin);
  if (!plan) {
    return (
      <button data-plan-strip onClick={onChange} className="w-full h-11 px-3 flex items-center justify-between gap-2 text-left text-sm" style={{ borderTop: "1px solid oklch(1 0 0 / 0.07)" }}>
        <span className="text-foreground/70">No plan yet</span>
        <span className="font-bold underline underline-offset-2" style={{ color }}>Choose how to win</span>
      </button>
    );
  }
  return (
    <div data-plan-strip className="px-3 py-2" style={{ borderTop: "1px solid oklch(1 0 0 / 0.07)" }}>
      <div className="flex items-center gap-2">
        <button onClick={onChange} className="min-w-0 flex-1 h-8 text-left truncate" aria-label="Change plan">
          <b className="text-sm" style={{ ...HEAD, color }}>{plan.name}</b>
          <span className="ml-2 text-xs text-foreground/65 underline underline-offset-2">change</span>
        </button>
        {deck.length < DECK_SIZE && (
          <button onClick={onFill} data-plan-fill className="shrink-0 h-8 px-3 rounded-lg text-xs font-black uppercase tracking-wide" style={{ ...HEAD, color, border: `1px solid ${color}` }}>
            Fill the last {DECK_SIZE - deck.length}
          </button>
        )}
      </div>
      <div className="mt-1.5 flex gap-3">
        {roleProgress(plan, deck).map(({ role, have }) => {
          const done = have >= role.want;
          return (
            <div key={role.name} className="flex-1 min-w-0" title={role.why}>
              <div className="flex items-baseline justify-between gap-1 text-[11px] leading-tight">
                <span className="truncate text-foreground/70">{role.name}</span>
                <span className="shrink-0 font-bold tabular-nums" style={{ ...HEAD, color: done ? "oklch(0.8 0.16 150)" : "oklch(0.9 0.03 80)" }}>{have}/{role.want}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full overflow-hidden" style={{ background: "oklch(1 0 0 / 0.1)" }}>
                <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${Math.min(100, (have / role.want) * 100)}%`, background: done ? "oklch(0.7 0.17 150)" : color }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl p-3.5" style={{ background: "oklch(1 0 0 / 0.03)", border: "1px solid oklch(1 0 0 / 0.07)" }}>
      <h3 className="text-[15px] font-black leading-tight text-foreground" style={HEAD}>{title}</h3>
      {note && <p className="mt-0.5 text-[13px] leading-snug text-foreground/70">{note}</p>}
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

function Thumb({ card, className = "" }: { card: CardDefinition; className?: string }) {
  return <img src={CARD_ART_URLS[card.id] ?? FACTION_PORTRAITS[card.sin]} alt="" loading="lazy" className={`object-cover rounded-md shrink-0 ${className}`} />;
}

export default function DeckGuide({ deck, pool, plan, sin, onAdd, onRemove, onOpen, onShowEffect, actions }: {
  deck: CardDefinition[];
  pool: CardDefinition[];
  plan?: DeckPlan;
  sin: SinType;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  onOpen: (card: CardDefinition) => void;
  /** Show the cards that carry this effect in the browser. */
  onShowEffect: (type: EffectType) => void;
  actions: React.ReactNode;
}) {
  const color = ink(sin);
  const stack = useMemo(() => deckStack(deck), [deck]);
  const best = useMemo(() => bestStack(deck), [deck]);
  const hurt = useMemo(() => stackedHurt(best), [best]);
  const gaps = useMemo(() => deckGaps(deck), [deck]);
  const next = useMemo(() => (plan && deck.length < DECK_SIZE ? suggestCards(plan, pool, deck, Math.min(3, DECK_SIZE - deck.length)) : []), [plan, pool, deck]);
  const curve = useMemo(() => {
    const n = [0, 0, 0, 0, 0, 0, 0];
    deck.forEach((c) => n[Math.min(c.cost, 6)]++);
    return n;
  }, [deck]);
  const listed = useMemo(() => [...deck].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name)), [deck]);
  const mostCards = Math.max(1, ...stack.map((r) => r.cards));

  return (
    <div data-deck-guide className="p-3 sm:p-4 space-y-3" style={{ fontFamily: "var(--font-body)" }}>
      {plan && (
        <Section title={plan.name} note={plan.play}>
          <ul className="space-y-1.5">
            {roleProgress(plan, deck).map(({ role, have }) => (
              <li key={role.name} className="flex items-baseline gap-2 text-sm leading-snug">
                <b className="shrink-0 w-11 tabular-nums" style={{ ...HEAD, color: have >= role.want ? "oklch(0.8 0.16 150)" : color }}>{have}/{role.want}</b>
                <span className="text-foreground/85">{role.name}<span className="text-foreground/65">: {role.why.charAt(0).toLowerCase() + role.why.slice(1)}</span></span>
              </li>
            ))}
          </ul>
          {next.length > 0 && (
            <div className="mt-3">
              <p className="text-[13px] font-bold text-foreground/70">Good next cards</p>
              <div className="mt-1.5 space-y-1.5">
                {next.map((c) => (
                  <div key={c.id} className="flex items-center gap-2.5">
                    <button onClick={() => onOpen(c)} className="min-w-0 flex-1 flex items-center gap-2.5 text-left">
                      <Thumb card={c} className="w-10 h-10" />
                      <span className="min-w-0">
                        <b className="block truncate text-sm text-foreground">{c.name}</b>
                        <span className="block truncate text-xs text-foreground/70">Costs {c.cost} · {c.effects.map((e) => EFFECT_META[e.type].name).join(", ")}</span>
                      </span>
                    </button>
                    <button onClick={() => onAdd(c.id)} className="shrink-0 h-10 px-3.5 rounded-lg text-xs font-black uppercase" style={{ ...HEAD, color, border: `1px solid ${color}` }}>Add</button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Section>
      )}

      {deck.length === 0 ? (
        <p className="py-6 text-center text-sm text-foreground/70">Add cards and this page shows what they stack up to.</p>
      ) : (
        <>
          <Section title="What you're stacking" note="Every effect in this deck. Tap one to see its cards.">
            <div className="space-y-1">
              {stack.map((r) => {
                const meta = EFFECT_META[r.type];
                return (
                  <button key={r.type} data-stack={r.type} onClick={() => onShowEffect(r.type)} className="block w-full text-left py-1.5" title={meta.hint}>
                    <span className="flex items-baseline justify-between gap-2 text-sm">
                      <b style={{ color: toneColor(meta.tone) }}>{meta.name}</b>
                      <span className="shrink-0 text-xs text-foreground/60 tabular-nums"><b className="text-foreground/90" style={HEAD}>{r.cards}</b> card{r.cards === 1 ? "" : "s"} · <span style={HEAD}>{r.total}</span> {EFFECT_UNIT[r.type]}</span>
                    </span>
                    <span className="block mt-1 h-2 rounded-full overflow-hidden" style={{ background: "oklch(1 0 0 / 0.07)" }}>
                      <span className="block h-full rounded-full transition-[width] duration-300" style={{ width: `${(r.cards / mostCards) * 100}%`, background: toneColor(meta.tone) }} />
                    </span>
                    <span className="block mt-0.5 text-xs text-foreground/65">{meta.hint}</span>
                  </button>
                );
              })}
            </div>
          </Section>

          {hurt.length > 0 && (
            <Section
              title="Your hardest stack"
              note={`Played together on one rival, for ${best.reduce((n, c) => n + c.cost, 0)} of the ${MAX_ENERGY} corruption you can hold. Before ward and passives.`}
            >
              <div className="flex items-end justify-between gap-4">
                <CompoundBars values={hurt} tone="harm" sin={sin} live size="md" height={72} fit={210} colWidth={46} barWidth={36} labels={hurt.map((_, i) => `rite ${i + 1}`)} />
                <p className="shrink-0 text-right leading-none">
                  <b className="block text-3xl tabular-nums" style={{ ...HEAD, color }}>{hurt.reduce((a, b) => a + b, 0)}</b>
                  <span className="text-xs text-foreground/70">of 333 HP</span>
                </p>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {best.map((c) => (
                  <button key={c.id} onClick={() => onOpen(c)} className="flex items-center gap-1.5 max-w-full pr-2.5 rounded-md text-[13px] text-foreground/80" style={{ background: "oklch(1 0 0 / 0.06)" }}>
                    <Thumb card={c} className="w-9 h-9" />
                    <span className="truncate">{c.name}</span>
                  </button>
                ))}
              </div>
            </Section>
          )}

          {gaps.length > 0 && (
            <Section title="Watch out">
              <ul className="space-y-1 text-sm leading-snug" style={{ color: "oklch(0.84 0.12 70)" }}>
                {gaps.map((g) => <li key={g}>{g}</li>)}
              </ul>
            </Section>
          )}

          <Section title="On the Scales" note="Before a game the decks are weighed against each other: a stronger deck starts lower, a weaker one higher. About what yours does, compared with a random deck of your sin:">
            <div className="grid grid-cols-3 gap-1.5" data-scales>
              {[2, 3, 4].map((n) => {
                const hp = -Math.round(deckWorth(deck.map((c) => c.id), n) * (1 - 1 / n));
                return (
                  <div key={n} className="rounded-lg px-2 py-2 text-center" style={{ background: "oklch(1 0 0 / 0.05)" }}>
                    <b className="block text-lg tabular-nums text-foreground" style={HEAD}>{hp > 0 ? "+" : hp < 0 ? "\u2212" : ""}{Math.abs(hp)} HP</b>
                    <span className="block text-xs text-foreground/70">{n === 2 ? "in a duel" : `with ${n} players`}</span>
                  </div>
                );
              })}
            </div>
          </Section>

          <Section title="Costs" note={`Average ${(deck.reduce((n, c) => n + c.cost, 0) / deck.length).toFixed(1)} corruption. You start with 2 and gain 1 a rite.`}>
            <div className="flex items-end gap-1.5 h-20">
              {curve.map((n, cost) => (
                <div key={cost} className="flex-1 h-full flex flex-col items-center justify-end">
                  <span className="text-xs font-bold text-foreground/80 tabular-nums">{n || ""}</span>
                  <div className="w-full rounded-t" style={{ height: `${(n / Math.max(...curve)) * 60}%`, minHeight: 2, background: n ? color : "oklch(1 0 0 / 0.1)" }} />
                  <span className="mt-1 text-xs text-foreground/70">{cost === 6 ? "6+" : cost}</span>
                </div>
              ))}
            </div>
          </Section>

          <Section title={`Cards (${deck.length} of ${DECK_SIZE})`}>
            <div className="space-y-1">
              {listed.map((c) => (
                <div key={c.id} className="flex items-center gap-2">
                  <button onClick={() => onOpen(c)} className="min-w-0 flex-1 flex items-center gap-2.5 text-left">
                    <Thumb card={c} className="w-9 h-10" />
                    <span className="min-w-0">
                      <b className="block truncate text-sm text-foreground/90">{c.name}</b>
                      <span className="block truncate text-xs text-foreground/65">Costs {c.cost} · {c.effects.map((e) => EFFECT_META[e.type].name).join(", ")}</span>
                    </span>
                  </button>
                  <button onClick={() => onRemove(c.id)} aria-label={`Remove ${c.name}`} className="shrink-0 w-10 h-10 flex items-center justify-center rounded-lg text-foreground/60 hover:text-red-400">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </Section>
        </>
      )}
      {actions}
    </div>
  );
}
