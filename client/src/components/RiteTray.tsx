/**
 * RiteTray — the row for everything you can do besides playing cards:
 * SACRIFICE a card, take a VOW when one is open, make an ALLIANCE, and
 * BACKSTAB the ally you made.
 *
 * Every button says what you get, not only what it is called. Each opens a
 * sheet (bottom of the screen on a phone, centred on a desk) where the
 * choice comes with its numbers for this very moment.
 */

import { memo, useEffect, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "@/components/icons";
import type { ActiveEffect, CardDefinition, PlayerState } from "@shared/gameTypes";
import type { OfferingChoice, OfferingMode } from "@shared/offering";
import { GRUDGE_MULT, GRUDGE_STEP, HEAL_STEPS, PACT_RITES, STACK_STEPS, VOWS, VOW_RITES, backstabDrain, type VowId } from "@shared/riteRules";
import { openVowChoices } from "@shared/riteEngine";
import { JOINT_LABEL, debtLine, extrasOf, offeringOptions, pactStanding, type SpendView } from "@/lib/riteView";
import { CARD_ART_URLS } from "@/lib/cardArtUrls";
import { effectSentence, orderedEffects } from "@/lib/cardText";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import { getSinCssVar, type SinName } from "@/lib/sinColors";
import CompoundBars from "./CompoundBars";
import EffectRune, { runeOf } from "./EffectRune";
import Icon, { type IconName } from "./Icon";
import GlowPulse from "./GlowPulse";

export type TraySheet = null | { kind: "offer"; cardId?: string } | { kind: "vow" } | { kind: "pact" };

interface RiteTrayProps {
  gameId: string;
  me: PlayerState;
  players: readonly PlayerState[];
  effects: readonly ActiveEffect[];
  round: number;
  /** It is your move and you have not sealed. */
  canAct: boolean;
  hand: readonly CardDefinition[];
  offering: OfferingChoice | null;
  onOffering: (choice: OfferingChoice | null) => void;
  /** player id of the rival you are asking this rite */
  pactWith: string | null;
  onPactWith: (playerId: string | null) => void;
  /** You take the shared stack this rite. */
  backstab: boolean;
  onBackstab: (on: boolean) => void;
  /** You end the alliance in peace this rite. */
  part: boolean;
  onPart: (on: boolean) => void;
  spend: SpendView;
  /** A line the player must read before sealing (a backstab). */
  warning?: string | null;
  sheet: TraySheet;
  onSheet: (sheet: TraySheet) => void;
  onSwear: (vow: VowId) => Promise<void>;
  /** Phone: debt and a backstab are said in the prompt line instead of here. */
  phone?: boolean;
}

const DEBT = "oklch(0.8 0.17 45)";

/** A button that says what you do and, glowing under it, what you get. */
function Extra({ sin, icon, lit, onClick, onClear, title, rune, name }: {
  sin: string;
  icon: IconName;
  /** Chosen, running, or waiting for you: the light moves. */
  lit?: boolean;
  onClick: () => void;
  onClear?: () => void;
  title: string;
  rune: string;
  name: string;
}) {
  const { core, glow } = runeOf(sin);
  return (
    <span
      className="relative flex-auto board:flex-none board:min-w-[190px] min-w-0 flex items-stretch rounded-xl"
      style={{
        border: `1px solid color-mix(in oklch, ${glow} ${lit ? 85 : 30}%, transparent)`,
        background: `radial-gradient(ellipse 70% 90% at 50% 100%, color-mix(in oklch, ${glow} ${lit ? 34 : 13}%, transparent), transparent), oklch(0.12 0.012 50 / 0.92)`,
      }}
    >
      {lit && <GlowPulse shadow={`0 0 14px color-mix(in oklch, ${glow} 60%, transparent)`} min={0.3} />}
      <button type="button" onClick={onClick} data-tray-chip={name} className="relative flex-1 min-w-0 h-12 px-1.5 board:px-5 flex flex-col items-center justify-center gap-0.5">
        <span className="max-w-full flex items-center justify-center gap-1 text-[14px] leading-none text-foreground/80">
          <Icon name={icon} size={16} style={{ color: core }} />
          <span className="truncate">{title}</span>
        </span>
        <EffectRune sin={sin} live={lit} style={{ fontSize: "clamp(10px, 3vw, 14px)" }}>{rune}</EffectRune>
      </button>
      {onClear && (
        <button type="button" onClick={onClear} aria-label="Undo" title="Undo" className="relative shrink-0 w-8 -ml-1.5 flex items-center justify-center" style={{ color: core }} data-tray-clear={name}>
          <X className="w-4 h-4" />
        </button>
      )}
    </span>
  );
}

/** The board's bottom sheet (centred on a desk). */
export function Sheet({ title, lead, color, onClose, children, name }: { title: string; lead?: string; color: string; onClose: () => void; children: ReactNode; name: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-[200] flex items-end board:items-center justify-center"
      onClick={onClose}
      data-rite-sheet={name}
    >
      <div className="absolute inset-0" style={{ background: "oklch(0.05 0.01 280 / 0.72)" }} />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 34 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[480px] max-h-[86dvh] flex flex-col rounded-t-2xl board:rounded-2xl"
        style={{
          background: "oklch(0.11 0.015 40)",
          borderTop: `2px solid ${color}`,
          boxShadow: "0 -16px 48px oklch(0 0 0 / 0.6)",
          paddingBottom: "max(14px, env(safe-area-inset-bottom))",
        }}
      >
        <div className="shrink-0 flex items-start gap-3 px-4 pt-4 pb-2">
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-black leading-tight" style={{ fontFamily: "var(--font-heading)", color }}>{title}</h2>
            {lead && <p className="mt-1 text-[14px] leading-snug text-foreground/70">{lead}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="shrink-0 -mr-1 -mt-1 p-2 rounded text-foreground/60 hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-1">{children}</div>
      </motion.div>
    </motion.div>
  );
}

const RiteTray = memo(function RiteTray({
  gameId, me, players, effects, round, canAct, hand, offering, onOffering, pactWith, onPactWith, backstab, onBackstab, part, onPart, spend, warning, sheet, onSheet, onSwear, phone,
}: RiteTrayProps) {
  const mine = extrasOf(me);
  const vowChoices = useMemo(() => openVowChoices(gameId, me.gamePlayerId, round, mine.vows), [gameId, me.gamePlayerId, round, mine.vows]);
  const options = useMemo(() => offeringOptions(me, players, effects), [me, players, effects]);
  const rivals = useMemo(() => players.filter((p) => p.id !== me.id && p.isAlive), [players, me.id]);
  const standings = useMemo(() => rivals.map((r) => ({ rival: r, standing: pactStanding(me, r, players, round) })), [rivals, me, players, round]);
  const asking = standings.find((s) => s.standing.kind === "theyAsk");
  const partner = standings.find((s) => s.standing.kind === "partner");
  const pactsPossible = players.length > 2;
  const debt = debtLine(spend, mine.debt?.points ?? 0);

  // The offering sheet's own picks, kept until it is confirmed.
  const [draftCard, setDraftCard] = useState<string | null>(null);
  const [draftMode, setDraftMode] = useState<OfferingMode>("fuel");
  const [swearing, setSwearing] = useState<VowId | null>(null);
  const sheetKind = sheet?.kind ?? null;
  const sheetCard = sheet?.kind === "offer" ? sheet.cardId : undefined;
  useEffect(() => {
    if (sheetKind !== "offer") return;
    setDraftCard(sheetCard ?? offering?.cardId ?? null);
    setDraftMode(offering?.mode ?? "fuel");
  }, [sheetKind, sheetCard, offering?.cardId, offering?.mode]);

  const sin = me.chosenSin ?? "wrath";
  const accent = runeOf(sin);
  const chosen = offering ? options.find((o) => o.mode === offering.mode) : undefined;
  const offeredName = offering ? hand.find((c) => c.id === offering.cardId)?.name : undefined;
  const pactName = pactWith ? players.find((p) => p.id === pactWith)?.username : undefined;
  const nothingToShow = !canAct && (phone || (!debt && !warning));
  if (nothingToShow && !sheet) return null;

  const laterVows = VOW_RITES.filter((r) => r > round);
  const draftOption = options.find((o) => o.mode === draftMode);
  const draftDef = draftCard ? hand.find((c) => c.id === draftCard) : undefined;
  const ally = partner?.standing.kind === "partner" ? partner.standing : null;

  return (
    <div className={`shrink-0 px-3 flex flex-col items-center gap-1 ${phone ? "" : "pb-1"}`} data-rite-tray>
      {canAct && (
        <div className="w-full flex board:justify-center gap-1.5">
          <Extra
            name="offer"
            icon="sacrifice"
            sin={sin}
            lit={!!offering}
            title={offeredName ? `Sacrifice ${offeredName}` : "Sacrifice"}
            rune={chosen ? chosen.rune : "Gain corruption"}
            onClick={() => onSheet({ kind: "offer" })}
            onClear={offering ? () => onOffering(null) : undefined}
          />
          {vowChoices.length > 0 && <Extra name="vow" icon="vow" sin={sin} lit title="Vow" rune="Gain a power" onClick={() => onSheet({ kind: "vow" })} />}
          {/* With a vow open the row is full: the alliance is still one tap away on the board. */}
          {ally && vowChoices.length === 0 && (
            <Extra
              name="part"
              icon="pact"
              sin={sin}
              lit={part}
              title={part ? "Parting" : "Part in peace"}
              rune={`+${ally.heal} HP each`}
              onClick={() => onPart(!part)}
              onClear={part ? () => onPart(false) : undefined}
            />
          )}
          {pactsPossible && !ally && (
            <Extra
              name="pact"
              icon="pact"
              sin={sin}
              lit={!!pactWith || !!asking}
              title={pactWith ? `Ally ${pactName}` : asking ? `${asking.rival.username} asks` : "Alliance"}
              rune={pactWith ? "Asked on seal" : "Gain an ally"}
              onClick={() => onSheet({ kind: "pact" })}
              onClear={pactWith ? () => onPactWith(null) : undefined}
            />
          )}
          {ally && (
            <Extra
              name="backstab"
              icon="betrayal"
              sin={sin}
              lit
              title={backstab ? "Drawn" : "Backstab"}
              rune={`${ally.stack} damage`}
              onClick={() => onBackstab(!backstab)}
              onClear={backstab ? () => onBackstab(false) : undefined}
            />
          )}
        </div>
      )}
      {!phone && warning && (
        <p className="max-w-[640px] text-center text-[13px] leading-snug font-bold" style={{ color: "oklch(0.78 0.2 25)" }} data-backstab-line role="alert">
          {warning}
        </p>
      )}
      {!phone && debt && (
        <p className="max-w-[640px] text-center text-[13px] leading-snug font-semibold" style={{ color: DEBT }} data-debt-line role="status">
          {debt}
        </p>
      )}

      <AnimatePresence>
        {sheet?.kind === "offer" && (
          <Sheet
            key="offer"
            name="offer"
            title="Sacrifice a card"
            lead="Give up one card from your hand and get one of these. Once per rite."
            color={accent.core}
            onClose={() => onSheet(null)}
          >
            <Step n={1}>What do you want?</Step>
            <div className="space-y-1.5">
              {options.map((option) => {
                const on = draftMode === option.mode && option.available;
                return (
                  <button
                    key={option.mode}
                    type="button"
                    disabled={!option.available}
                    onClick={() => setDraftMode(option.mode)}
                    data-offer-mode={option.mode}
                    aria-pressed={on}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left disabled:opacity-45"
                    style={{ border: `1.5px solid ${on ? accent.core : "transparent"}`, background: on ? `color-mix(in oklch, ${accent.glow} 20%, transparent)` : "oklch(1 0 0 / 0.045)" }}
                  >
                    <span className="flex-1 min-w-0">
                      {option.available ? (
                        <EffectRune sin={sin} live={on} className="!text-[16px]">{option.label}</EffectRune>
                      ) : (
                        <span className="block text-[16px] font-bold leading-tight" style={{ fontFamily: "var(--font-heading)" }}>{option.label}</span>
                      )}
                      <span className="block mt-0.5 text-[14px] leading-snug text-foreground/70">{option.detail}</span>
                    </span>
                    {option.tag && (
                      <span className="shrink-0 text-xl font-black tabular-nums" style={{ fontFamily: "var(--font-heading)", color: on ? accent.core : "oklch(0.94 0.02 85 / 0.75)" }}>{option.tag}</span>
                    )}
                  </button>
                );
              })}
            </div>

            <Step n={2}>Which card do you give up?</Step>
            <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
              {hand.map((card, i) => {
                const on = draftCard === card.id;
                return (
                  <button
                    key={`${card.id}-${i}`}
                    type="button"
                    onClick={() => setDraftCard(card.id)}
                    data-offer-card={card.id}
                    aria-pressed={on}
                    className="relative shrink-0 w-[84px] rounded-lg overflow-hidden text-left"
                    style={{ border: `2px solid ${on ? accent.core : "transparent"}`, background: "oklch(1 0 0 / 0.05)" }}
                  >
                    <img src={CARD_ART_URLS[card.id] ?? FACTION_PORTRAITS[card.sin]} alt="" className="w-full h-[52px] object-cover" />
                    <span className="absolute top-1 left-1 w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center" style={{ background: "oklch(0.08 0.01 30 / 0.9)", border: `1.5px solid ${getSinCssVar(card.sin)}`, color: "white" }}>
                      {card.cost}
                    </span>
                    <span className="block px-1.5 py-1 text-[12px] font-semibold leading-tight text-foreground/90 line-clamp-2 h-[38px]">{card.name}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1 h-[38px] text-[14px] leading-[19px] text-foreground/65 line-clamp-2">
              {draftDef ? `You lose ${draftDef.name} for the rest of the game. ${orderedEffects(draftDef).map((e) => effectSentence(e, draftDef.compoundPattern)).join(" ")}` : "It is gone for the rest of the game, so pick the one you need least."}
            </p>

            <div className="flex gap-2 mt-2">
              {offering && (
                <button
                  type="button"
                  onClick={() => {
                    onOffering(null);
                    onSheet(null);
                  }}
                  className="px-4 h-12 rounded-xl text-sm font-bold border border-white/15 text-foreground/80"
                  style={{ fontFamily: "var(--font-heading)" }}
                >
                  Keep it
                </button>
              )}
              <button
                type="button"
                disabled={!draftDef || !draftOption?.available}
                onClick={() => {
                  if (!draftCard) return;
                  onOffering({ cardId: draftCard, mode: draftMode });
                  onSheet(null);
                }}
                data-offer-confirm
                className="flex-1 min-w-0 h-12 px-3 rounded-xl text-[15px] font-black truncate disabled:opacity-40"
                style={{ fontFamily: "var(--font-heading)", background: accent.core, color: "oklch(0.12 0.03 300)" }}
              >
                {draftDef && draftOption ? `Get ${draftOption.buys}` : "Choose a card"}
              </button>
            </div>
            <p className="mt-2 text-center text-[13px] text-foreground/60">It happens when you seal. Until then you can undo it.</p>
          </Sheet>
        )}

        {sheet?.kind === "vow" && (
          <Sheet
            key="vow"
            name="vow"
            title="Vow: gain a power"
            lead={`Choose one bonus. It is free and lasts the whole game.${laterVows.length ? ` You choose another at rite ${laterVows.join(" and ")}.` : ""}`}
            color={accent.core}
            onClose={() => onSheet(null)}
          >
            <div className="space-y-2 pt-1">
              {vowChoices.map((vow) => (
                <button
                  key={vow}
                  type="button"
                  disabled={!!swearing}
                  onClick={async () => {
                    setSwearing(vow);
                    try {
                      await onSwear(vow);
                      onSheet(null);
                    } finally {
                      setSwearing(null);
                    }
                  }}
                  data-vow={vow}
                  className="w-full px-3.5 py-3 rounded-xl text-left disabled:opacity-50"
                  style={{ border: `1.5px solid color-mix(in oklch, ${accent.glow} 55%, transparent)`, background: `radial-gradient(ellipse 80% 100% at 0% 0%, color-mix(in oklch, ${accent.glow} 22%, transparent), transparent), oklch(1 0 0 / 0.03)` }}
                >
                  <EffectRune sin={sin} size="md" live>{swearing === vow ? "Swearing…" : VOWS[vow].perk}</EffectRune>
                  <span className="block mt-1 text-[15px] leading-snug text-foreground/85">{VOWS[vow].text}</span>
                  <span className="block mt-1 text-[14px] leading-snug text-foreground/60">Good if {VOWS[vow].good}.</span>
                </button>
              ))}
              {vowChoices.length === 0 && <p className="text-sm text-foreground/60 py-3">No vow is open right now.</p>}
            </div>
            {mine.vows.length > 0 && (
              <p className="mt-3 text-[14px] text-foreground/60">You already have: {mine.vows.map((v) => VOWS[v].perk).join(", ")}.</p>
            )}
          </Sheet>
        )}

        {sheet?.kind === "pact" && (
          <Sheet
            key="pact"
            name="pact"
            title={partner ? `Allied with ${partner.rival.username}` : "Alliance: gain an ally"}
            lead={`Aim at the same rival and you both hit ${JOINT_LABEL} harder. Your cards that hit several rivals skip each other.`}
            color={accent.core}
            onClose={() => onSheet(null)}
          >
            {!partner && (
              <>
                <div className="mb-1.5 text-[15px] font-bold" style={{ fontFamily: "var(--font-heading)" }}>Who do you ask?</div>
                <div className="space-y-1.5">
                  {standings.map(({ rival, standing }) => {
                    const picked = pactWith === rival.id;
                    const canAsk = standing.kind === "open" || standing.kind === "theyAsk";
                    return (
                      <div
                        key={rival.id}
                        className="flex items-center gap-3 px-3 py-2 rounded-xl"
                        style={{ border: `1.5px solid ${picked ? accent.core : "transparent"}`, background: picked ? `color-mix(in oklch, ${accent.glow} 18%, transparent)` : "oklch(1 0 0 / 0.045)" }}
                        data-pact-rival={rival.id}
                      >
                        <img src={FACTION_PORTRAITS[rival.chosenSin ?? "wrath"]} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" style={{ border: `2px solid ${getSinCssVar(rival.chosenSin ?? "wrath")}` }} />
                        <div className="flex-1 min-w-0">
                          <div className="text-[15px] font-bold truncate leading-tight" style={{ fontFamily: "var(--font-heading)" }}>{rival.username}</div>
                          <div className="text-[14px] leading-snug text-foreground/65">
                            {standing.kind === "theyAsk" && "They asked you. Accept and it is on."}
                            {standing.kind === "youAsked" && "You asked last rite. Now it is up to them."}
                            {standing.kind === "open" && (picked ? "Asked when you seal." : `${rival.currentHp} HP left`)}
                            {standing.kind === "closed" && standing.why}
                          </div>
                        </div>
                        {canAsk && (
                          <button
                            type="button"
                            onClick={() => onPactWith(picked ? null : rival.id)}
                            data-pact-ask={rival.id}
                            className="shrink-0 h-10 px-3.5 rounded-lg text-[14px] font-black"
                            style={{ fontFamily: "var(--font-heading)", background: picked ? "transparent" : accent.core, color: picked ? accent.core : "oklch(0.14 0.03 200)", border: `1.5px solid ${accent.core}` }}
                          >
                            {picked ? "Undo" : standing.kind === "theyAsk" ? "Accept" : "Ask"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="mt-2 text-[14px] leading-snug text-foreground/60">It starts only if they ask you too, this rite or the next. Stand alone while others are allied and you gain +1 corruption every rite.</p>
                <div className="mt-5 mb-1 text-[15px] font-bold" style={{ fontFamily: "var(--font-heading)" }}>What you build together</div>
              </>
            )}
            <div className="flex flex-col items-center pt-1 pb-3">
              <span className="mb-1 text-[14px] text-foreground/65">{ally ? (ally.held < PACT_RITES ? `The stack you two share. Next rite: ${STACK_STEPS[ally.held]}` : "The stack you two share, at its peak") : "Every rite together, your shared stack grows"}</span>
              <CompoundBars values={STACK_STEPS} labels={STACK_STEPS.map((_, i) => `Rite ${i + 1}`)} lit={ally ? ally.held : STACK_STEPS.length} sin={sin as SinName} live size="lg" height={72} colWidth={50} barWidth={38} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Outcome
                sin={sin}
                icon="pact"
                title="Part in peace"
                chosen="Parting"
                rune={ally ? `+${ally.heal} HP each` : "Heal together"}
                picked={part}
                onClick={ally && canAct ? () => { onPart(!part); if (!part) onSheet(null); } : undefined}
              >
                {ally ? (ally.held < PACT_RITES ? `Next rite: +${HEAL_STEPS[ally.held]}. No hard feelings.` : "This rite it happens by itself.") : `From +${HEAL_STEPS[0]} up to +${HEAL_STEPS[PACT_RITES - 1]} HP each.`}
              </Outcome>
              <Outcome
                sin={sin}
                icon="betrayal"
                title="Backstab"
                chosen="Knife drawn"
                rune={ally ? `${ally.stack} damage` : "Take the stack"}
                picked={backstab}
                onClick={ally && canAct ? () => { onBackstab(!backstab); if (!backstab) onSheet(null); } : undefined}
              >
                {ally ? `Straight through ward. You drain ${backstabDrain(ally.stack)}.` : "It all hits your ally. You drain half."}
              </Outcome>
            </div>
            <p className="mt-2.5 text-[14px] leading-snug text-foreground/70">
              Or do nothing and let it grow. Either of you can end it in any rite, and a knife beats a handshake. A backstabber is a Traitor: no one allies with them again, and the one they stabbed hits them {Math.round((GRUDGE_MULT - 1) * 100)}% harder, plus {Math.round(GRUDGE_STEP * 100)}% more every rite.
            </p>

            <button
              type="button"
              onClick={() => onSheet(null)}
              className="mt-3 w-full h-12 rounded-xl text-[15px] font-bold border border-white/15 text-foreground/90"
              style={{ fontFamily: "var(--font-heading)" }}
            >
              Done
            </button>
          </Sheet>
        )}
      </AnimatePresence>
    </div>
  );
});

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 mt-3 first:mt-1 mb-1.5 text-[15px] font-bold" style={{ fontFamily: "var(--font-heading)" }}>
      <span className="w-5 h-5 rounded-full flex items-center justify-center text-[12px]" style={{ background: "oklch(0.92 0.02 85)", color: "oklch(0.12 0.02 60)" }}>{n}</span>
      {children}
    </div>
  );
}

/** One of the two ways an alliance ends. */
function Outcome({ sin, icon, title, chosen, rune, picked, onClick, children }: { sin: string; icon: IconName; title: string; chosen?: string; rune: string; picked?: boolean; onClick?: () => void; children: ReactNode }) {
  const { core, glow } = runeOf(sin);
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick, "aria-pressed": !!picked } : {})}
      data-outcome={icon}
      className="flex flex-col items-center text-center px-2 py-3 rounded-xl"
      style={{
        border: `1.5px solid ${picked ? core : `color-mix(in oklch, ${glow} ${onClick ? 70 : 30}%, transparent)`}`,
        background: `radial-gradient(ellipse 80% 70% at 50% 0%, color-mix(in oklch, ${glow} ${onClick ? 30 : 14}%, transparent), transparent), oklch(1 0 0 / 0.03)`,
      }}
    >
      <Icon name={icon} size={44} glow={glow} style={{ color: core }} />
      <span className="mt-1.5 text-[15px] font-bold text-foreground/90" style={{ fontFamily: "var(--font-heading)" }}>{picked ? chosen ?? title : title}</span>
      <EffectRune sin={sin} live={!!onClick} className="my-0.5 !text-[15px]">{rune}</EffectRune>
      <span className="text-[13px] leading-snug text-foreground/70">{children}</span>
    </Tag>
  );
}

export default RiteTray;
