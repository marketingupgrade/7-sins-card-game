/**
 * RiteTray — the row under the prompt for everything you seal besides cards:
 * the OFFERING, a VOW when one is open, a PACT, and what you owe.
 *
 * Each chip opens a sheet (bottom of the screen on a phone, centred on a
 * desk). The sheets say what each choice does right now, with the number.
 */

import { memo, useEffect, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import type { ActiveEffect, CardDefinition, PlayerState } from "@shared/gameTypes";
import type { OfferingChoice, OfferingMode } from "@shared/offering";
import { BETRAYAL_MULT, PACT_INCOME, PACT_RITES, VOWS, VOW_RITES, type VowId } from "@shared/riteRules";
import { openVowChoices } from "@shared/riteEngine";
import { debtLine, extrasOf, offeringOptions, pactStanding, type SpendView } from "@/lib/riteView";
import { getSinCssVar } from "@/lib/sinColors";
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
  spend: SpendView;
  /** A line the player must read before sealing (a betrayal). */
  warning?: string | null;
  sheet: TraySheet;
  onSheet: (sheet: TraySheet) => void;
  onSwear: (vow: VowId) => Promise<void>;
  dense?: boolean;
}

const VOID = "oklch(0.76 0.15 300)";
const GOLD = "oklch(0.84 0.14 85)";
const BOND = "oklch(0.82 0.11 200)";
const DEBT = "oklch(0.8 0.17 45)";

function Chip({ color, active, glow, onClick, onClear, children, name }: {
  color: string;
  active?: boolean;
  glow?: boolean;
  onClick: () => void;
  onClear?: () => void;
  children: ReactNode;
  name: string;
}) {
  return (
    <span className="relative inline-flex items-stretch rounded-full" style={{ border: `1px solid color-mix(in oklch, ${color} ${active ? 70 : 38}%, transparent)`, background: active ? `color-mix(in oklch, ${color} 16%, transparent)` : "oklch(1 0 0 / 0.03)" }}>
      {glow && <GlowPulse shadow={`0 0 14px color-mix(in oklch, ${color} 55%, transparent)`} min={0.35} />}
      <button
        type="button"
        onClick={onClick}
        data-tray-chip={name}
        className="relative h-8 pl-3 pr-3 text-[12px] font-bold uppercase tracking-wide whitespace-nowrap max-w-[230px] truncate"
        style={{ fontFamily: "var(--font-heading)", color }}
      >
        {children}
      </button>
      {onClear && (
        <button type="button" onClick={onClear} aria-label="Undo" title="Undo" className="relative -ml-1.5 pr-2 pl-1 flex items-center" style={{ color }} data-tray-clear={name}>
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </span>
  );
}

function Sheet({ title, lead, color, onClose, children, name }: { title: string; lead: string; color: string; onClose: () => void; children: ReactNode; name: string }) {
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
            <p className="mt-1 text-[13px] leading-snug text-foreground/65">{lead}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="shrink-0 -mr-1 -mt-1 p-2 rounded text-foreground/50 hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-1">{children}</div>
      </motion.div>
    </motion.div>
  );
}

const RiteTray = memo(function RiteTray({
  gameId, me, players, effects, round, canAct, hand, offering, onOffering, pactWith, onPactWith, spend, warning, sheet, onSheet, onSwear, dense,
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

  const offeredCard = offering ? hand.find((c) => c.id === offering.cardId) : undefined;
  const pactName = pactWith ? players.find((p) => p.id === pactWith)?.username : undefined;
  const nothingToShow = !canAct && !debt && !warning;
  if (nothingToShow && !sheet) return null;

  return (
    <div className={`shrink-0 px-3 flex flex-col items-center gap-1 ${dense ? "pb-0.5" : "pb-1"}`} data-rite-tray>
      {canAct && (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <Chip
            name="offer"
            color={VOID}
            active={!!offering}
            onClick={() => onSheet({ kind: "offer" })}
            onClear={offering ? () => onOffering(null) : undefined}
          >
            {offering ? `Void: ${offeredCard?.name ?? "a card"} · ${options.find((o) => o.mode === offering.mode)?.label}` : "Offer a card"}
          </Chip>
          {vowChoices.length > 0 && (
            <Chip name="vow" color={GOLD} glow onClick={() => onSheet({ kind: "vow" })}>
              Swear a vow
            </Chip>
          )}
          {pactsPossible && (
            <Chip
              name="pact"
              color={BOND}
              active={!!pactWith || !!partner}
              glow={!!asking && !pactWith}
              onClick={() => onSheet({ kind: "pact" })}
              onClear={pactWith ? () => onPactWith(null) : undefined}
            >
              {pactWith
                ? `Pact → ${pactName}`
                : partner
                  ? `Pact: ${partner.rival.username}`
                  : asking
                    ? `${asking.rival.username} offers a pact`
                    : "Pact"}
            </Chip>
          )}
        </div>
      )}
      {warning && (
        <p className="max-w-[640px] text-center text-[12px] board:text-[13px] leading-snug font-bold" style={{ color: "oklch(0.78 0.2 25)" }} data-betrayal-line role="alert">
          {warning}
        </p>
      )}
      {debt && (
        <p className="max-w-[640px] text-center text-[12px] board:text-[13px] leading-snug font-semibold" style={{ color: DEBT }} data-debt-line role="status">
          {debt}
        </p>
      )}

      <AnimatePresence>
        {sheet?.kind === "offer" && (
          <Sheet
            key="offer"
            name="offer"
            title="Give a card to the void"
            lead="Once a rite. The card is gone for good. It is sealed with your cards and lands before any of them."
            color={VOID}
            onClose={() => onSheet(null)}
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-foreground/45 mb-1.5" style={{ fontFamily: "var(--font-heading)" }}>The card</div>
            <div className="flex gap-1.5 overflow-x-auto pb-2 -mx-1 px-1">
              {hand.map((card, i) => {
                const on = draftCard === card.id;
                return (
                  <button
                    key={`${card.id}-${i}`}
                    type="button"
                    onClick={() => setDraftCard(card.id)}
                    data-offer-card={card.id}
                    aria-pressed={on}
                    className="shrink-0 w-[104px] p-2 rounded-lg text-left"
                    style={{
                      border: `1.5px solid ${on ? VOID : "oklch(1 0 0 / 0.12)"}`,
                      background: on ? "oklch(0.76 0.15 300 / 0.14)" : "oklch(1 0 0 / 0.03)",
                    }}
                  >
                    <span className="flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center shrink-0" style={{ background: getSinCssVar(card.sin), color: "oklch(0.1 0.02 60)" }}>
                        {card.cost}
                      </span>
                      <span className="text-[10px] uppercase tracking-wide text-foreground/45 truncate">cost</span>
                    </span>
                    <span className="mt-1 block text-[12px] font-bold leading-tight text-foreground/90 line-clamp-2 min-h-[2.4em]">{card.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="text-[11px] font-bold uppercase tracking-wider text-foreground/45 mt-2 mb-1.5" style={{ fontFamily: "var(--font-heading)" }}>What it buys</div>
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
                    className="w-full px-3 py-2.5 rounded-lg text-left disabled:opacity-45"
                    style={{
                      border: `1.5px solid ${on ? VOID : "oklch(1 0 0 / 0.12)"}`,
                      background: on ? "oklch(0.76 0.15 300 / 0.14)" : "oklch(1 0 0 / 0.03)",
                    }}
                  >
                    <span className="block text-[15px] font-black uppercase tracking-wide" style={{ fontFamily: "var(--font-heading)", color: on ? VOID : "oklch(0.9 0.03 85)" }}>
                      {option.label}
                    </span>
                    <span className="block text-[13px] leading-snug text-foreground/65">{option.detail}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2 mt-3">
              <button
                type="button"
                disabled={!draftCard || !options.find((o) => o.mode === draftMode)?.available}
                onClick={() => {
                  if (!draftCard) return;
                  onOffering({ cardId: draftCard, mode: draftMode });
                  onSheet(null);
                }}
                data-offer-confirm
                className="flex-1 h-12 rounded-lg text-base font-black uppercase tracking-wider disabled:opacity-40"
                style={{ fontFamily: "var(--font-heading)", background: VOID, color: "oklch(0.12 0.03 300)" }}
              >
                {draftCard ? "Offer it" : "Pick a card"}
              </button>
              {offering && (
                <button
                  type="button"
                  onClick={() => {
                    onOffering(null);
                    onSheet(null);
                  }}
                  className="px-4 h-12 rounded-lg text-sm font-bold uppercase tracking-wide border border-white/15 text-foreground/75"
                  style={{ fontFamily: "var(--font-heading)" }}
                >
                  Keep it
                </button>
              )}
            </div>
          </Sheet>
        )}

        {sheet?.kind === "vow" && (
          <Sheet
            key="vow"
            name="vow"
            title="Swear a vow"
            lead={`One of these three, for the rest of the game. You swear ${VOW_RITES.length} times: at rites ${VOW_RITES.join(", ")}.`}
            color={GOLD}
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
                  className="w-full px-3 py-3 rounded-lg text-left disabled:opacity-50"
                  style={{ border: "1.5px solid oklch(0.84 0.14 85 / 0.4)", background: "oklch(0.84 0.14 85 / 0.07)" }}
                >
                  <span className="block text-[16px] font-black" style={{ fontFamily: "var(--font-heading)", color: GOLD }}>
                    {VOWS[vow].name}
                  </span>
                  <span className="block text-[14px] leading-snug text-foreground/75">{swearing === vow ? "Swearing…" : VOWS[vow].text}</span>
                </button>
              ))}
              {vowChoices.length === 0 && <p className="text-sm text-foreground/60 py-3">No vow is open right now.</p>}
            </div>
            {mine.vows.length > 0 && (
              <p className="mt-3 text-[12px] text-foreground/50">Already sworn: {mine.vows.map((v) => VOWS[v].name).join(", ")}.</p>
            )}
          </Sheet>
        )}

        {sheet?.kind === "pact" && (
          <Sheet
            key="pact"
            name="pact"
            title="Pacts"
            lead={`Two players who both ask are bound for ${PACT_RITES} rites: each gains +${PACT_INCOME} corruption a rite, and your area cards pass over each other. Your ask is sealed with your cards.`}
            color={BOND}
            onClose={() => onSheet(null)}
          >
            <div className="space-y-1.5 pt-1">
              {standings.map(({ rival, standing }) => {
                const chosen = pactWith === rival.id;
                const canAsk = standing.kind === "open" || standing.kind === "theyAsk";
                return (
                  <div
                    key={rival.id}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg"
                    style={{ border: `1.5px solid ${chosen ? BOND : "oklch(1 0 0 / 0.12)"}`, background: chosen ? "oklch(0.82 0.11 200 / 0.1)" : "oklch(1 0 0 / 0.03)" }}
                    data-pact-rival={rival.id}
                  >
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: rival.chosenSin ? getSinCssVar(rival.chosenSin) : "gray" }} />
                    <div className="flex-1 min-w-0">
                      <div className="text-[15px] font-bold truncate" style={{ fontFamily: "var(--font-heading)" }}>{rival.username}</div>
                      <div className="text-[12px] leading-snug text-foreground/60">
                        {standing.kind === "partner" && `Bound to you for ${standing.ritesLeft} more ${standing.ritesLeft === 1 ? "rite" : "rites"}.`}
                        {standing.kind === "theyAsk" && "Offered you a pact last rite. Ask back and it is struck."}
                        {standing.kind === "youAsked" && "You asked last rite. Waiting for their answer."}
                        {standing.kind === "open" && (chosen ? "You will ask this rite." : "No pact yet.")}
                        {standing.kind === "closed" && standing.why}
                      </div>
                    </div>
                    {canAsk && (
                      <button
                        type="button"
                        onClick={() => onPactWith(chosen ? null : rival.id)}
                        data-pact-ask={rival.id}
                        className="shrink-0 h-10 px-3 rounded-lg text-[13px] font-black uppercase tracking-wide"
                        style={{
                          fontFamily: "var(--font-heading)",
                          background: chosen ? "transparent" : BOND,
                          color: chosen ? BOND : "oklch(0.14 0.03 200)",
                          border: `1.5px solid ${BOND}`,
                        }}
                      >
                        {chosen ? "Undo" : standing.kind === "theyAsk" ? "Accept" : "Offer"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[12px] leading-snug text-foreground/55">
              Betrayal: aim a card at your partner and it hits {Math.round((BETRAYAL_MULT - 1) * 100)}% harder. The pact ends, and you are an Oathbreaker: no one will bind themselves to you again.
            </p>
            <button
              type="button"
              onClick={() => onSheet(null)}
              className="mt-3 w-full h-11 rounded-lg text-sm font-bold uppercase tracking-wider border border-white/15 text-foreground/80"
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

export default RiteTray;
