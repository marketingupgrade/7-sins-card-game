/**
 * DeckBuilder — build a 30-card deck for one sin.
 *
 * Pick a way to win (lib/deckPlans), and the page shows how far the deck is
 * towards it, which cards it still needs, and what everything in it stacks
 * up to. Every card says what it does without a tap (DeckCardTile).
 *
 * On a phone the page is two views (cards, deck) with a fixed foot; from
 * `lg` both sit side by side. Nothing scrolls sideways at any width.
 *
 * Decks are saved per account (tRPC) or, for guests, in localStorage.
 */

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { Link, useSearch } from "wouter";
import { motion } from "framer-motion";
import { ChevronLeft, Search, SlidersHorizontal } from "lucide-react";
import { ALL_CARDS } from "@shared/cardData";
import type { CardDefinition, CardTier, EffectType, SinType } from "@shared/gameTypes";
import { SIN_ARCHETYPE_ICONS } from "@/lib/iconUtils";
import { SIN_HEX_COLORS as SIN_COLORS } from "@/lib/sinColors";
import { useSupabaseAuth } from "@/contexts/AuthContext";
import { DECK_SIZE as MAX_DECK_SIZE, leaningPlan, plansForPool, roleFor, roleProgress, suggestCards, type PlanId } from "@/lib/deckPlans";
import { effectSentence } from "@/lib/cardText";
import { EFFECT_META } from "@/lib/effectMeta";
import { encodeDeck, decodeDeck, validateDeckCode } from "@/lib/deckCodes";
import { usePageMeta } from "@/hooks/usePageMeta";
import { toneColor } from "@/components/CompoundBars";
import DeckCardTile from "@/components/deck/DeckCardTile";
import DeckGuide, { PlanPicker, PlanStrip } from "@/components/deck/DeckGuide";
import { Choices, DeckCardSheet, Dialog } from "@/components/deck/DeckSheets";

// ─── Constants ──────────────────────────────────────────────
const GUEST_MAX_DECKS = 1;
const SINS: SinType[] = ["wrath", "sloth", "greed", "envy", "pride", "lust", "gluttony"];

const SIN_LABELS: Record<SinType, string> = {
  wrath: "Wrath", sloth: "Sloth", greed: "Greed",
  envy: "Envy", pride: "Pride", lust: "Lust", gluttony: "Gluttony",
};

const SIN_TAGLINES: Record<SinType, string> = {
  wrath: "Burn brighter. Burn everything.",
  sloth: "Why rush? Everything dies eventually.",
  greed: "Everything has a price. Yours is higher.",
  envy: "If I can't have it, neither can you.",
  pride: "Kneel. Or be made to kneel.",
  lust: "Come closer. It only hurts at first.",
  gluttony: "More. Always more. Never enough.",
};

const SORT_OPTIONS = [
  { value: "cost-asc", label: "Cheapest" },
  { value: "cost-desc", label: "Dearest" },
  { value: "name-asc", label: "Name" },
  { value: "tier-desc", label: "Rarest" },
];

// ─── Types ──────────────────────────────────────────────────
interface SavedDeck {
  id: string;
  name: string;
  faction: SinType;
  cardIds: string[];
  createdAt: number;
  updatedAt: number;
}

// ─── LocalStorage Helpers ───────────────────────────────────
const STORAGE_KEY = "7sins_decks";

function loadLocalDecks(): SavedDeck[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveLocalDecks(decks: SavedDeck[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
}

// ─── tRPC Fetch Helpers ─────────────────────────────────────
async function trpcQuery(path: string, input?: unknown) {
  const params = input !== undefined
    ? `?input=${encodeURIComponent(JSON.stringify({ json: input }))}`
    : "";
  const res = await fetch(`/api/trpc/${path}${params}`);
  const data = await res.json();
  if (data?.result?.data?.json) return data.result.data.json;
  throw new Error(data?.error?.message || "Query failed");
}

async function trpcMutate(path: string, input: unknown) {
  const res = await fetch(`/api/trpc/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ json: input }),
  });
  const data = await res.json();
  if (data?.result?.data?.json) return data.result.data.json;
  throw new Error(data?.error?.message || "Mutation failed");
}

// ─── Main Component ─────────────────────────────────────────
export default function DeckBuilder() {
  usePageMeta({
    title: "Deck Builder — Build Your Strategy",
    description: "Build and customize your deck from 400+ cards across the seven sins. Pick how you want to win, see what your cards stack up to, and share the result.",
    canonicalPath: "/deck-builder",
  });

  const { user } = useSupabaseAuth();
  const searchString = useSearch();
  const urlImportProcessed = useRef(false);

  // State
  const [selectedFaction, setSelectedFaction] = useState<SinType | null>(null);
  const [deckCardIds, setDeckCardIds] = useState<string[]>([]);
  const [deckName, setDeckName] = useState("My Deck");
  const [savedDecks, setSavedDecks] = useState<SavedDeck[]>([]);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<CardTier | "all">("all");
  const [effectFilter, setEffectFilter] = useState("all");
  const [sortBy, setSortBy] = useState("cost-asc");
  const [showDeckPanel, setShowDeckPanel] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [detailCard, setDetailCard] = useState<CardDefinition | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [planId, setPlanId] = useState<PlanId | null>(null);
  const [pickingPlan, setPickingPlan] = useState(false);
  const [planSkipped, setPlanSkipped] = useState(false);
  const browserRef = useRef<HTMLDivElement>(null);

  // Auto-import from URL query parameter (?import=W:01,02,...)
  useEffect(() => {
    if (urlImportProcessed.current) return;
    const params = new URLSearchParams(searchString);
    const importParam = params.get("import");
    if (!importParam) return;
    urlImportProcessed.current = true;
    const validation = validateDeckCode(importParam);
    if (!validation.valid) {
      setSaveMessage(`Invalid deck link: ${validation.error}`);
      setTimeout(() => setSaveMessage(null), 4000);
      return;
    }
    const result = decodeDeck(importParam);
    if (!result) {
      setSaveMessage("Failed to decode deck from link");
      setTimeout(() => setSaveMessage(null), 4000);
      return;
    }
    setSelectedFaction(result.faction);
    setDeckCardIds(result.cardIds.slice(0, MAX_DECK_SIZE));
    setSaveMessage(`Imported ${result.cardIds.length} ${result.faction.charAt(0).toUpperCase() + result.faction.slice(1)} cards from shared link!`);
    setTimeout(() => setSaveMessage(null), 4000);
    // Clean URL
    window.history.replaceState({}, "", window.location.pathname);
  }, [searchString]);

  // Load saved decks on mount
  useEffect(() => {
    if (user) {
      trpcQuery("deck.list", { supabaseUserId: user.id })
        .then((decks: any[]) => {
          setSavedDecks(
            decks.map((d: any) => ({
              id: d.id,
              name: d.name,
              faction: d.faction,
              cardIds: typeof d.cardIds === "string" ? JSON.parse(d.cardIds) : d.cardIds,
              createdAt: d.createdAt,
              updatedAt: d.updatedAt,
            }))
          );
        })
        .catch(() => {
          setSavedDecks(loadLocalDecks());
        });
    } else {
      setSavedDecks(loadLocalDecks());
    }
  }, [user]);

  // Faction cards
  const factionCards = useMemo(() => {
    if (!selectedFaction) return [];
    return ALL_CARDS.filter((c) => c.sin === selectedFaction);
  }, [selectedFaction]);

  // Plans this sin can carry, and the effects it has, most common first
  const plans = useMemo(() => plansForPool(factionCards), [factionCards]);
  const plan = plans.find((p) => p.id === planId);
  const planRanking = useMemo(() => (plan ? suggestCards(plan, factionCards, [], factionCards.length).map((c) => c.id) : []), [plan, factionCards]);
  const effectOptions = useMemo(() => {
    const count: Partial<Record<EffectType, number>> = {};
    factionCards.forEach((c) => c.effects.forEach((e) => { count[e.type] = (count[e.type] ?? 0) + 1; }));
    return (Object.keys(count) as EffectType[])
      .sort((a, b) => count[b]! - count[a]!)
      .map((type) => ({ value: type as string, label: EFFECT_META[type].name }));
  }, [factionCards]);

  // Filtered & sorted cards
  const filteredCards = useMemo(() => {
    let cards = factionCards;
    if (tierFilter !== "all") cards = cards.filter((c) => c.tier === tierFilter);
    if (effectFilter !== "all") cards = cards.filter((c) => c.effects.some((e) => e.type === effectFilter));
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      cards = cards.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.effects.some((e) => EFFECT_META[e.type].name.toLowerCase().includes(q) || effectSentence(e, c.compoundPattern).toLowerCase().includes(q))
      );
    }
    // Sort
    const sorted = [...cards];
    switch (sortBy) {
      case "plan": {
        // Ranked once per plan, not per card added: the list must not jump under the player's thumb.
        const rank = new Map(planRanking.map((id, i) => [id, i]));
        sorted.sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));
        break;
      }
      case "cost-asc": sorted.sort((a, b) => a.cost - b.cost); break;
      case "cost-desc": sorted.sort((a, b) => b.cost - a.cost); break;
      case "name-asc": sorted.sort((a, b) => a.name.localeCompare(b.name)); break;
      case "tier-desc": {
        const tierOrder = { epic: 0, rare: 1, common: 2 };
        sorted.sort((a, b) => tierOrder[a.tier] - tierOrder[b.tier] || a.cost - b.cost);
        break;
      }
    }
    return sorted;
  }, [factionCards, tierFilter, effectFilter, searchQuery, sortBy, planRanking]);

  // Deck cards (resolved from IDs)
  const deckCards = useMemo(() => {
    return deckCardIds
      .map((id) => ALL_CARDS.find((c) => c.id === id))
      .filter(Boolean) as CardDefinition[];
  }, [deckCardIds]);

  const leaning = useMemo(() => leaningPlan(plans, deckCards), [plans, deckCards]);
  /** Roles the plan still needs filling. */
  const openRoles = useMemo(
    () => (plan ? roleProgress(plan, deckCards).filter((r) => r.have < r.role.want).map((r) => r.role) : []),
    [plan, deckCards]
  );

  // Toggle card in/out of deck
  const toggleCard = useCallback((cardId: string) => {
    setDeckCardIds((prev) => {
      if (prev.includes(cardId)) {
        return prev.filter((id) => id !== cardId);
      }
      if (prev.length >= MAX_DECK_SIZE) return prev;
      return [...prev, cardId];
    });
  }, []);

  // Clear deck
  const clearDeck = useCallback(() => {
    setDeckCardIds([]);
    setActiveDeckId(null);
    setDeckName("My Deck");
  }, []);

  /** Back to the seven sins. */
  const leaveBuilder = useCallback(() => {
    setSelectedFaction(null);
    clearDeck();
    setPlanId(null);
    setPlanSkipped(false);
    setPickingPlan(false);
    setShowDeckPanel(false);
    setShowFilters(false);
    setEffectFilter("all");
    setTierFilter("all");
    setSearchQuery("");
    setSortBy("cost-asc");
  }, [clearDeck]);

  /** Let the plan pick the cards that are still missing. */
  const fillRest = useCallback(() => {
    if (!plan) return;
    const added = suggestCards(plan, factionCards, deckCards, MAX_DECK_SIZE - deckCards.length);
    setDeckCardIds((prev) => [...prev, ...added.map((c) => c.id)]);
    setShowDeckPanel(true);
    setSaveMessage(`${added.length} cards added for "${plan.name}". Swap any you don't like.`);
    setTimeout(() => setSaveMessage(null), 4000);
  }, [plan, factionCards, deckCards]);

  // Import/Export deck codes
  const [showImportModal, setShowImportModal] = useState(false);
  const [importCode, setImportCode] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [copied, setCopied] = useState<"code" | "link" | null>(null);

  const handleExport = useCallback(() => {
    if (!selectedFaction || deckCardIds.length === 0) return;
    setCopied(null);
    setShowExportModal(true);
  }, [selectedFaction, deckCardIds]);

  const exportCode = useMemo(() => {
    if (!selectedFaction) return "";
    return encodeDeck(selectedFaction, deckCardIds) || "";
  }, [selectedFaction, deckCardIds]);

  const copyText = useCallback((text: string, what: "code" | "link") => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    }).catch(() => {});
  }, []);

  const handleImport = useCallback(() => {
    setImportCode("");
    setImportError(null);
    setShowImportModal(true);
  }, []);

  const applyImport = useCallback(() => {
    const validation = validateDeckCode(importCode);
    if (!validation.valid) {
      setImportError(validation.error || "Invalid code");
      return;
    }
    const result = decodeDeck(importCode);
    if (!result) {
      setImportError("Failed to decode deck");
      return;
    }
    // Apply the imported deck
    setSelectedFaction(result.faction);
    setDeckCardIds(result.cardIds.slice(0, MAX_DECK_SIZE));
    setShowImportModal(false);
    setSaveMessage(`Imported ${result.cardIds.length} cards for ${result.faction.charAt(0).toUpperCase() + result.faction.slice(1)}!`);
    setTimeout(() => setSaveMessage(null), 3000);
  }, [importCode]);

  // Guest deck limit check
  const isGuest = !user;

  // Save deck
  const saveDeck = useCallback(async () => {
    if (!selectedFaction || deckCardIds.length === 0) return;

    if (!user && !activeDeckId && savedDecks.length >= GUEST_MAX_DECKS) {
      setSaveMessage("Sign in to save more decks! Guests are limited to 1 deck.");
      setTimeout(() => setSaveMessage(null), 4000);
      return;
    }

    setIsSaving(true);
    setSaveMessage(null);

    const now = Date.now();
    const deck: SavedDeck = {
      id: activeDeckId || `deck_${now}_${Math.random().toString(36).slice(2, 8)}`,
      name: deckName || "Unnamed Deck",
      faction: selectedFaction,
      cardIds: deckCardIds,
      createdAt: activeDeckId
        ? savedDecks.find((d) => d.id === activeDeckId)?.createdAt || now
        : now,
      updatedAt: now,
    };

    try {
      if (user) {
        // Check if this is an update to an existing DB deck (numeric ID from server)
        const isExistingDbDeck = activeDeckId && !String(activeDeckId).startsWith("deck_");
        if (isExistingDbDeck) {
          // Update existing deck in Supabase
          await trpcMutate("deck.update", {
            deckId: typeof activeDeckId === "string" ? parseInt(activeDeckId, 10) : activeDeckId,
            supabaseUserId: user.id,
            name: deck.name,
            cardIds: JSON.stringify(deck.cardIds),
          });
        } else {
          // Create new deck in Supabase
          const result = await trpcMutate("deck.create", {
            supabaseUserId: user.id,
            name: deck.name,
            faction: deck.faction,
            cardIds: JSON.stringify(deck.cardIds),
          });
          // Use the server-assigned ID so future saves become updates
          if (result?.id) {
            deck.id = String(result.id);
          }
        }
      }

      const updated = activeDeckId
        ? savedDecks.map((d) => (d.id === activeDeckId ? deck : d))
        : [...savedDecks, deck];
      setSavedDecks(updated);
      saveLocalDecks(updated);
      setActiveDeckId(deck.id);
      setSaveMessage("Deck saved!");
    } catch (err: any) {
      console.error("[SaveDeck]", err);
      setSaveMessage("The cathedral refused the binding. Try again.");
    } finally {
      setIsSaving(false);
      setTimeout(() => setSaveMessage(null), 3000);
    }
  }, [selectedFaction, deckCardIds, deckName, activeDeckId, savedDecks, user]);

  // Load a saved deck
  const loadDeck = useCallback((deck: SavedDeck) => {
    setSelectedFaction(deck.faction);
    setDeckCardIds(deck.cardIds);
    setDeckName(deck.name);
    setActiveDeckId(deck.id);
  }, []);

  // Delete a saved deck
  const deleteDeck = useCallback(
    async (deckId: string) => {
      const updated = savedDecks.filter((d) => d.id !== deckId);
      setSavedDecks(updated);
      saveLocalDecks(updated);
      if (activeDeckId === deckId) {
        clearDeck();
      }
      if (user) {
        try {
          await trpcMutate("deck.delete", { deckId: parseInt(deckId, 10) || 0, supabaseUserId: user.id });
        } catch { /* localStorage already updated */ }
      }
    },
    [savedDecks, activeDeckId, clearDeck, user]
  );

  // Faction selection screen
  if (!selectedFaction) {
    return (
      <div className="min-h-screen bg-background relative overflow-hidden">
        {/* Noise overlay */}
        <div className="fixed inset-0 opacity-[0.03] pointer-events-none z-0"
          style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E\")" }}
        />

        <div className="relative z-10 max-w-6xl mx-auto px-4 py-16 sm:py-24">
          {/* Header */}
          <div className="text-center mb-12">
            <p className="text-amber-200/40 text-sm tracking-[0.4em] uppercase mb-3" style={{ fontFamily: "var(--font-heading)" }}>
              Forge Your Arsenal
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold text-amber-100/90 tracking-wide" style={{ fontFamily: "var(--font-heading)" }}>
              Deck Builder
            </h1>
            <p className="text-white/60 text-base mt-3 max-w-md mx-auto">
              Choose a sin, choose how you want to win, then pick {MAX_DECK_SIZE} cards.
            </p>
          </div>

          {/* Guest deck limit banner */}
          {isGuest && (
            <div className="mb-6 mx-auto max-w-lg p-3 rounded-lg border border-amber-500/20 bg-amber-500/5 text-center">
              <p className="text-amber-200/60 text-sm" style={{ fontFamily: "var(--font-body)" }}>
                {savedDecks.length >= GUEST_MAX_DECKS
                  ? <>You've used your free deck slot. <a href="/login" className="text-amber-400 underline hover:text-amber-300">Sign in</a> to save unlimited decks.</>
                  : <>Guests can save {GUEST_MAX_DECKS} deck. <a href="/login" className="text-amber-400 underline hover:text-amber-300">Sign in</a> for unlimited decks.</>
                }
              </p>
            </div>
          )}

          {/* Faction Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6 mb-12">
            {SINS.map((sin, i) => {
              const color = SIN_COLORS[sin];
              const factionCount = ALL_CARDS.filter((c) => c.sin === sin).length;
              const factionDecks = savedDecks.filter((d) => d.faction === sin);

              return (
                <motion.button
                  key={sin}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.08 }}
                  onClick={() => setSelectedFaction(sin)}
                  className="group relative flex flex-col items-center p-5 sm:p-6 rounded-xl border border-white/5 hover:border-white/20 bg-black/30 hover:bg-black/50 transition-all duration-300 hover:-translate-y-1"
                  style={{ boxShadow: `0 0 0 0 ${color}00` }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.boxShadow = `0 8px 30px ${color}15, 0 0 0 1px ${color}30`;
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.boxShadow = `0 0 0 0 ${color}00`;
                  }}
                >
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 mb-3 transition-all duration-300 group-hover:scale-110"
                    style={{ borderColor: `${color}40` }}
                  >
                    <img src={SIN_ARCHETYPE_ICONS[sin]} alt={sin} className="w-full h-full object-cover" />
                  </div>

                  <h3 className="text-base sm:text-lg font-bold tracking-wider uppercase" style={{ fontFamily: "var(--font-heading)", color }}>
                    {SIN_LABELS[sin]}
                  </h3>

                  <p className="text-xs text-white/50 mt-1 text-center leading-tight italic">
                    {SIN_TAGLINES[sin]}
                  </p>

                  <p className="text-xs text-white/45 mt-2">{factionCount} cards</p>

                  {factionDecks.length > 0 && (
                    <div className="mt-2 px-2 py-0.5 rounded-full text-xs font-medium" style={{ background: `${color}15`, color: `${color}cc` }}>
                      {factionDecks.length} deck{factionDecks.length > 1 ? "s" : ""} saved
                    </div>
                  )}
                </motion.button>
              );
            })}
          </div>

          {/* Saved Decks */}
          {savedDecks.length > 0 && (
            <div className="mt-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-500/20 to-transparent" />
                <h2 className="text-sm tracking-[0.3em] text-amber-200/40 uppercase" style={{ fontFamily: "var(--font-heading)" }}>
                  Saved Decks
                </h2>
                <div className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-500/20 to-transparent" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {savedDecks.map((deck) => {
                  const color = SIN_COLORS[deck.faction];
                  return (
                    <div
                      key={deck.id}
                      className="flex items-center gap-3 p-3 rounded-lg border border-white/5 bg-black/30 hover:bg-black/50 transition-all group"
                    >
                      <div className="w-10 h-10 rounded-full overflow-hidden border shrink-0" style={{ borderColor: `${color}30` }}>
                        <img src={SIN_ARCHETYPE_ICONS[deck.faction]} alt="Sin faction icon" className="w-full h-full object-cover" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate" style={{ color, fontFamily: "var(--font-heading)" }}>
                          {deck.name}
                        </p>
                        <p className="text-xs text-white/25">
                          {SIN_LABELS[deck.faction]} · {deck.cardIds.length}/{MAX_DECK_SIZE} cards
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => loadDeck(deck)}
                          className="h-10 px-3 rounded text-xs font-medium bg-amber-500/10 text-amber-200/70 hover:bg-amber-500/20 hover:text-amber-200 transition-all"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => deleteDeck(deck.id)}
                          className="h-10 px-3 rounded text-xs font-medium bg-red-500/10 text-red-400/50 hover:bg-red-500/20 hover:text-red-400 transition-all"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Back to home */}
          <div className="text-center mt-12">
            <Link href="/" className="text-sm text-white/20 hover:text-amber-200/40 transition-colors tracking-wider uppercase" style={{ fontFamily: "var(--font-heading)" }}>
              Return to Cathedral
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ─── Deck Building View ─────────────────────────────────────
  const sinColor = SIN_COLORS[selectedFaction];
  const isFull = deckCardIds.length >= MAX_DECK_SIZE;
  const filtersOn = (tierFilter !== "all" ? 1 : 0) + (effectFilter !== "all" ? 1 : 0);
  const showPicker = pickingPlan || (!planId && !planSkipped && deckCardIds.length === 0);

  const saveButton = (
    <button
      onClick={saveDeck}
      disabled={isSaving || deckCardIds.length === 0}
      data-deck-save
      className="h-11 px-5 rounded-lg text-sm font-black uppercase tracking-wider disabled:opacity-35 touch-manipulation"
      style={{ fontFamily: "var(--font-heading)", background: "linear-gradient(135deg, oklch(0.75 0.15 85), oklch(0.65 0.18 70))", color: "oklch(0.10 0.02 70)" }}
    >
      {isSaving ? "Saving" : "Save"}
    </button>
  );

  const actions = (
    <div className="grid grid-cols-3 gap-2 pt-1">
      {[
        { label: "Share", run: handleExport, off: deckCardIds.length === 0 },
        { label: "Import", run: handleImport, off: false },
        { label: "Empty deck", run: () => setDeckCardIds([]), off: deckCardIds.length === 0 },
      ].map((a) => (
        <button key={a.label} onClick={a.run} disabled={a.off} className="h-11 rounded-lg text-xs font-bold text-foreground/75 border border-white/12 disabled:opacity-35 touch-manipulation">
          {a.label}
        </button>
      ))}
    </div>
  );

  return (
    // dvh, not vh: on a phone 100vh reaches under the browser's own bar and
    // hides the foot of the page.
    <div className="h-dvh flex flex-col bg-background overflow-hidden" data-deck-builder={selectedFaction}>
      {/* Header. The site's music and menu buttons float top right: keep clear of them. */}
      <header className="shrink-0 border-b border-white/10" style={{ background: "oklch(0.09 0.012 40)", paddingTop: "env(safe-area-inset-top)" }}>
        <div className="h-16 pl-1.5 pr-[104px] flex items-center gap-1.5 sm:gap-3">
          <button onClick={leaveBuilder} aria-label="Back to all sins" className="shrink-0 w-10 h-11 flex items-center justify-center rounded-lg text-foreground/70 hover:bg-white/5">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <img src={SIN_ARCHETYPE_ICONS[selectedFaction]} alt={SIN_LABELS[selectedFaction]} className="shrink-0 w-9 h-9 rounded-full object-cover" style={{ border: `2px solid ${sinColor}` }} />
          <input
            type="text"
            value={deckName}
            onChange={(e) => setDeckName(e.target.value)}
            maxLength={40}
            aria-label="Deck name"
            placeholder="Name this deck"
            className="min-w-0 flex-1 sm:flex-none sm:w-64 h-11 px-1.5 bg-transparent border-b border-white/15 text-base text-foreground focus:border-amber-400/60 focus:outline-none"
            style={{ fontFamily: "var(--font-heading)" }}
          />
          <div className="hidden lg:flex items-center gap-3 ml-auto">
            <span className="text-base font-bold tabular-nums" style={{ color: isFull ? "oklch(0.8 0.16 150)" : undefined }}>{deckCardIds.length} of {MAX_DECK_SIZE}</span>
            {saveButton}
          </div>
        </div>
        {(plan || !showPicker) && <PlanStrip plan={plan} deck={deckCards} sin={selectedFaction} onChange={() => { setPickingPlan(true); setShowDeckPanel(false); browserRef.current?.scrollTo({ top: 0 }); }} onFill={fillRest} />}
      </header>

      <div className="flex-1 min-h-0 flex">
        {/* Cards */}
        <div ref={browserRef} data-deck-browser className={`w-full lg:w-3/5 overflow-y-auto overscroll-contain p-3 sm:p-4 ${showDeckPanel ? "hidden lg:block" : ""}`}>
          {showPicker && (
            <PlanPicker
              plans={plans}
              chosen={planId ?? undefined}
              leaning={leaning?.id}
              sin={selectedFaction}
              onPick={(id) => { setPlanId(id); setPickingPlan(false); setSortBy("plan"); }}
              onSkip={() => { setPickingPlan(false); if (!planId) setPlanSkipped(true); }}
            />
          )}

          <div className="flex items-center gap-2 mb-3">
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/40" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Name or effect"
                aria-label="Search cards"
                className="w-full h-11 pl-9 pr-3 rounded-lg text-base text-foreground placeholder:text-foreground/35 border border-white/12 focus:border-amber-400/50 focus:outline-none"
                style={{ background: "oklch(1 0 0 / 0.04)" }}
              />
            </div>
            <button
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              data-deck-filters
              className="shrink-0 h-11 px-3.5 flex items-center gap-2 rounded-lg text-sm font-bold text-foreground/85 border"
              style={{ borderColor: showFilters || filtersOn ? sinColor : "oklch(1 0 0 / 0.12)" }}
            >
              <SlidersHorizontal className="w-4 h-4" />
              Filter{filtersOn ? ` (${filtersOn})` : ""}
            </button>
          </div>

          {showFilters && (
            <div data-filter-panel className="mb-3 rounded-xl p-3.5 space-y-3.5 border border-white/10" style={{ background: "oklch(1 0 0 / 0.03)" }}>
              <Choices label="Does what" value={effectFilter} onChange={setEffectFilter} color={sinColor} options={[{ value: "all", label: "Anything" }, ...effectOptions]} />
              <Choices label="Rarity" value={tierFilter} onChange={(v) => setTierFilter(v as CardTier | "all")} color={sinColor} options={[{ value: "all", label: "Any" }, { value: "common", label: "Common" }, { value: "rare", label: "Rare" }, { value: "epic", label: "Epic" }]} />
              <Choices label="Order" value={sortBy} onChange={setSortBy} color={sinColor} options={[...(plan ? [{ value: "plan", label: "Best for my plan" }] : []), ...SORT_OPTIONS]} />
            </div>
          )}

          <div className="flex items-center justify-between gap-2 mb-2 min-h-6 text-[13px] text-foreground/70">
            <span>
              {filteredCards.length} card{filteredCards.length === 1 ? "" : "s"}
              {effectFilter !== "all" && <> with <b style={{ color: toneColor(EFFECT_META[effectFilter as EffectType].tone) }}>{EFFECT_META[effectFilter as EffectType].name}</b></>}
            </span>
            {(filtersOn > 0 || searchQuery.trim()) && (
              <button onClick={() => { setTierFilter("all"); setEffectFilter("all"); setSearchQuery(""); }} className="h-8 px-1 underline underline-offset-2 text-foreground/75">Clear</button>
            )}
          </div>

          {filteredCards.length === 0 ? (
            <p className="py-12 text-center text-base text-foreground/55">No cards match. Clear the filters to see them all.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
              {filteredCards.map((card) => (
                <DeckCardTile
                  key={card.id}
                  card={card}
                  inDeck={deckCardIds.includes(card.id)}
                  full={isFull}
                  role={openRoles.find((r) => r.match(card))?.name}
                  onToggle={toggleCard}
                  onOpen={setDetailCard}
                />
              ))}
            </div>
          )}
        </div>

        {/* The deck, read out */}
        <aside className={`w-full lg:w-2/5 overflow-y-auto overscroll-contain lg:border-l border-white/10 ${showDeckPanel ? "" : "hidden lg:block"}`}>
          <DeckGuide
            deck={deckCards}
            pool={factionCards}
            plan={plan}
            sin={selectedFaction}
            onAdd={toggleCard}
            onRemove={toggleCard}
            onOpen={setDetailCard}
            onShowEffect={(type) => { setEffectFilter(type); setTierFilter("all"); setSearchQuery(""); setShowDeckPanel(false); browserRef.current?.scrollTo({ top: 0 }); }}
            actions={actions}
          />
        </aside>
      </div>

      {/* Phone: the two halves of the page, and Save, always in reach */}
      <nav className="lg:hidden shrink-0 px-3 pt-2 flex items-center gap-2 border-t border-white/10" style={{ background: "oklch(0.09 0.012 40)", paddingBottom: "max(8px, env(safe-area-inset-bottom))" }}>
        <div className="flex-1 grid grid-cols-2 rounded-lg p-0.5" style={{ background: "oklch(1 0 0 / 0.06)" }}>
          {[
            { on: !showDeckPanel, label: "Cards", go: false },
            { on: showDeckPanel, label: `Deck ${deckCardIds.length}/${MAX_DECK_SIZE}`, go: true },
          ].map((t) => (
            <button
              key={t.label}
              onClick={() => setShowDeckPanel(t.go)}
              aria-pressed={t.on}
              data-deck-tab={t.go ? "deck" : "cards"}
              className="h-10 rounded-md text-sm font-bold whitespace-nowrap touch-manipulation"
              style={{ fontFamily: "var(--font-heading)", background: t.on ? sinColor : "transparent", color: t.on ? "oklch(0.12 0.02 40)" : "oklch(0.85 0.03 80)" }}
            >
              {t.label}
            </button>
          ))}
        </div>
        {saveButton}
      </nav>

      {saveMessage && (
        <p role="status" className="fixed left-1/2 -translate-x-1/2 bottom-20 lg:bottom-6 z-[60] w-max max-w-[calc(100vw-24px)] px-4 py-2.5 rounded-lg text-sm text-center text-foreground shadow-xl" style={{ background: "oklch(0.18 0.03 50)", border: "1px solid oklch(0.8 0.14 85 / 0.4)" }}>
          {saveMessage}
        </p>
      )}

      {detailCard && (
        <DeckCardSheet
          card={detailCard}
          inDeck={deckCardIds.includes(detailCard.id)}
          full={isFull}
          role={plan ? roleFor(plan, detailCard) : undefined}
          onToggle={() => { toggleCard(detailCard.id); setDetailCard(null); }}
          onClose={() => setDetailCard(null)}
        />
      )}

      {showImportModal && (
        <Dialog title="Import a deck" onClose={() => setShowImportModal(false)}>
          <p className="text-sm text-foreground/65">Paste a deck code. It starts with a letter for the sin, like W:01,02,03.</p>
          <textarea
            value={importCode}
            onChange={(e) => { setImportCode(e.target.value); setImportError(null); }}
            aria-label="Deck code"
            className="mt-3 w-full h-28 px-3 py-2 rounded-lg text-base font-mono text-foreground resize-none border border-white/15 focus:border-amber-400/50 focus:outline-none"
            style={{ background: "oklch(1 0 0 / 0.04)" }}
          />
          {importError && <p className="mt-1.5 text-sm text-red-300">{importError}</p>}
          <button onClick={applyImport} disabled={!importCode.trim()} className="mt-3 w-full h-12 rounded-lg text-sm font-black uppercase tracking-wider disabled:opacity-35" style={{ fontFamily: "var(--font-heading)", background: sinColor, color: "oklch(0.12 0.02 40)" }}>
            Import
          </button>
        </Dialog>
      )}

      {showExportModal && (
        <Dialog title="Share this deck" onClose={() => setShowExportModal(false)}>
          <p className="max-h-32 overflow-y-auto rounded-lg p-3 text-sm font-mono break-all text-foreground/80" style={{ background: "oklch(1 0 0 / 0.05)" }}>{exportCode}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={() => copyText(exportCode, "code")} className="h-12 rounded-lg text-sm font-bold text-foreground/85 border border-white/15">{copied === "code" ? "Copied" : "Copy code"}</button>
            <button onClick={() => copyText(`${window.location.origin}/deck-builder?import=${encodeURIComponent(exportCode)}`, "link")} className="h-12 rounded-lg text-sm font-black" style={{ background: sinColor, color: "oklch(0.12 0.02 40)" }}>{copied === "link" ? "Copied" : "Copy link"}</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
