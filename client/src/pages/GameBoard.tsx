/**
 * GameBoard Page - The Arena of Sin (Redesigned)
 *
 * Clean, icon-free interface focusing on readability and premium card game feel.
 * No Lucide icons - all UI uses text, shapes, and faction portraits.
 * Prominent action feed shows recent plays. Larger text throughout.
 *
 * Epic Multimedia Features:
 * - Floor runes (via BabylonScene props)
 * - Arena decay (via BabylonScene currentRound prop)
 * - SinCorruptionBorder (growing glowing border cracks)
 * - Impact layer (particle burst, bloom + flash on epics), driven by
 *   ResolutionReveal's per-card impact beat
 * - VictoryCinematic (5-step win cinematic)
 * - Dynamic music tempo (speeds up as rounds progress)
 * - HP reactions (avatar portraits shake/desaturate on damage)
 */

import GameCard from "@/components/GameCard";
import CompoundBalanceSheet from "@/components/CompoundBalanceSheet";
import PlayerHud, { FORECAST_STEPS } from "@/components/PlayerHud";
import { forecastActive, forecastPending, mergeForecast } from "@/lib/compound";
import FitToBox from "@/components/FitToBox";
import { useViewportSize } from "@/hooks/useViewportSize";
import { useGameState } from "@/hooks/useGameState";
import { useNarrator } from "@/hooks/useNarrator";
import { getBossCardQuip } from "@shared/bossCards";
import CampaignRoundOneOverlay from "@/components/CampaignRoundOneOverlay";
import { usePlayerId } from "@/hooks/usePlayerId";
import { useBotController } from "@/hooks/useBotController";
import { lockInCards, getGameLog, consumeCard } from "@/lib/gameEngine";
import { motion, AnimatePresence } from "framer-motion";
import "@/lib/reducedMotion";
import GlowPulse from "@/components/GlowPulse";
import { useCallback, useEffect, useMemo, useState, useRef, lazy, Suspense } from "react";
import { useTutorial } from "@/contexts/TutorialContext";
import { useLocation, useParams } from "wouter";
import { CARD_MAP } from "@shared/cardData";
import {
  PlayerState,
  SinType,
  MAX_ROUNDS,
  LockedPlay,
  SERVER_TURN_TIMER_SECONDS,
} from "@shared/gameTypes";
import { trpc } from "@/lib/trpc";
import EmberField from "@/components/EmberField";
const GameBoardBabylonScene = lazy(() => import("@/components/GameBoardBabylonScene"));
const GameOverScreen = lazy(() => import("@/components/GameOverScreen").then(m => ({ default: m.GameOverScreen })));
import { SoundToggle } from "@/components/SoundToggle";
import { soundEngine } from "@/lib/soundEngine";
import { musicEngine } from "@/lib/musicEngine";
import { MusicToggle } from "@/components/MusicToggle";
import FloatingNumbers from "@/components/FloatingNumbers";
import YourTurnBanner from "@/components/YourTurnBanner";
import HpCriticalOverlay from "@/components/HpCriticalOverlay";
import GameCoach, { markGamePlayed } from "@/components/GameCoach";
import PracticeAnnotations from "@/components/PracticeAnnotations";
import HandSorter, { sortCards, type SortMode } from "@/components/HandSorter";
import RoundTransitionWipe from "@/components/RoundTransitionWipe";
import SinDrone from "@/components/SinDrone";
import SinReactiveBackground from "@/components/SinReactiveBackground";
const DeathSequence = lazy(() => import("@/components/DeathSequence"));
import SinCursor from "@/components/SinCursor";
import GameLoadingScreen from "@/components/GameLoadingScreen";
import CathedralTransition from "@/components/CathedralTransition";
import DynamicMusic from "@/components/DynamicMusic";
const CinematicFlash = lazy(() => import("@/components/CinematicFlash"));
const ResolutionReveal = lazy(() => import("@/components/ResolutionReveal"));
import SinCorruptionBorder from "@/components/SinCorruptionBorder";
const VictoryCinematic = lazy(() => import("@/components/VictoryCinematic"));
import MobilePlayerBar from "@/components/MobilePlayerBar";
import MobileCardThumbnail from "@/components/MobileCardThumbnail";
import MobileCardZoom from "@/components/MobileCardZoom";
import CardHoverPreview from "@/components/CardHoverPreview";
const BattleLog = lazy(() => import("@/components/BattleLog"));
const RoundEndPrompt = lazy(() => import("@/components/RoundEndPrompt"));
import { useIsMobile } from "@/hooks/useIsMobile";
import { useAINarrator } from "@/hooks/useAINarrator";
import SinWhisper from "@/components/SinWhisper";
import { getSinHexColor } from "@/lib/sinColors";
import { usePageMeta } from "@/hooks/usePageMeta";
const CardImpactVFX = lazy(() => import("@/components/CardImpactVFX"));
const BloomOverlay = lazy(() => import("@/components/BloomOverlay"));
const SparkleTrail = lazy(() => import("@/components/SparkleTrail"));
const GodRays = lazy(() => import("@/components/GodRays"));

export default function GameBoard() {
  usePageMeta({
    title: "Battle in Progress",
    description: "Live game board for the 7 Deadly Sins Card Game.",
    noindex: true,
  });

  const { gameId } = useParams<{ gameId: string }>();
  const playerId = usePlayerId();
  const [, setLocation] = useLocation();
  const { gameState, isLoading, refetch } = useGameState(gameId || null);
  const { addMessage, addRandomLine } = useNarrator();
  const [selectedTarget, setSelectedTarget] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [logEntries, setLogEntries] = useState<any[]>([]);
  const [selectedCards, setSelectedCards] = useState<Array<{ cardId: string; targetPlayerId?: string }>>([]);
  const [isLockingIn, setIsLockingIn] = useState(false);
  const [hasLockedIn, setHasLockedIn] = useState(false);
  const [hasConsumedThisRound, setHasConsumedThisRound] = useState(false);
  const [showBalanceSheet, setShowBalanceSheet] = useState(false);
  const { setCurrentPage } = useTutorial();

  // The latest thing that happened (who sealed, narrator lines). Shown as
  // one line in the header for a few seconds; the battle log keeps history.
  const [feedLine, setFeedLine] = useState<{ id: number; text: string } | null>(null);
  const feedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Targeting tracer refs

  // Tier 1 Multimedia State
  const [floatingNumbers, setFloatingNumbers] = useState<Array<{id: string, value: number, type: 'damage'|'heal'|'shield', x: number, y: number}>>([]);
  const [showYourTurn, setShowYourTurn] = useState(false);
  const [showRoundWipe, setShowRoundWipe] = useState(false);
  const [wipeRound, setWipeRound] = useState(1);
  const prevIsMyTurn = useRef(false);

  // Tier 2+3 Multimedia State
  const [deathShow, setDeathShow] = useState(false);
  const [deathPlayerName, setDeathPlayerName] = useState('');
  const [deathSin, setDeathSin] = useState<SinType>('wrath');
  const [deathLethalBlow, setDeathLethalBlow] = useState(false);
  const [deathKillerCard, setDeathKillerCard] = useState<string | undefined>(undefined);
  const prevAliveCounts = useRef<number>(4);
  const [soundVolume] = useState(0.3);

  // Epic visual features state
  const [cinematicFlashTrigger, setCinematicFlashTrigger] = useState(0);
  const [cinematicFlashColor, setCinematicFlashColor] = useState('#ffffff');
  // Fed by ResolutionReveal's impact beat (handleImpact below): drives the
  // arena's floor runes. Previously only the removed play-one-card path set
  // these, so since simultaneous lock-in the runes never appeared.
  const [cardPlayCount, setCardPlayCount] = useState(0);
  const [lastPlayedSin, setLastPlayedSin] = useState<SinType>('wrath');
  const [victoryCinematicShow, setVictoryCinematicShow] = useState(false);
  const [showGameOver, setShowGameOver] = useState(false);
  const prevGameStatus = useRef<string>('active');
  const [mobileZoomCard, setMobileZoomCard] = useState<string | null>(null);
  const isMobile = useIsMobile();

  // Desktop card hover preview state
  const [hoverPreviewCard, setHoverPreviewCard] = useState<string | null>(null);
  const [hoverPreviewPos, setHoverPreviewPos] = useState({ x: 0, y: 0 });
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Turn timer: countdown based on server-side selectionDeadline
  const [turnTimerActive, setTurnTimerActive] = useState(false);
  const configuredTimer = gameState?.turnTimerSeconds ?? SERVER_TURN_TIMER_SECONDS;
  const [turnTimerSeconds, setTurnTimerSeconds] = useState(configuredTimer);
  const turnTimerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoLockTriggeredRef = useRef(false);
  const handleLockInRef = useRef<() => void>(() => {});

  // Server-side timer enforcement: poll server to auto-pass idle players
  const checkTimerMutation = trpc.game.checkTimer.useMutation();
  const serverTimerCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Phase 2: Impact VFX state
  const [impactVfxTrigger, setImpactVfxTrigger] = useState(0);
  const [impactVfxSin, setImpactVfxSin] = useState<SinType>('wrath');
  const [impactVfxIntensity, setImpactVfxIntensity] = useState<'light' | 'medium' | 'heavy'>('medium');
  const [bloomTrigger, setBloomTrigger] = useState(0);
  const [bloomSin, setBloomSin] = useState<SinType>('wrath');

  // Resolution Reveal: Cache lockedPlays so animation persists after server clears them
  const [cachedLockedPlays, setCachedLockedPlays] = useState<LockedPlay[]>([]);
  const cachedLockedPlaysRef = useRef<LockedPlay[]>([]);
  cachedLockedPlaysRef.current = cachedLockedPlays;
  const [cachedResolutionPlayers, setCachedResolutionPlayers] = useState<PlayerState[]>([]);
  const [preResolutionPlayers, setPreResolutionPlayers] = useState<PlayerState[]>([]);
  const [isShowingResolution, setIsShowingResolution] = useState(false);
  const resolutionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // End-of-round prompt state
  const [showRoundEndPrompt, setShowRoundEndPrompt] = useState(false);
  const roundEndPromptTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { setCurrentPage("game"); }, [setCurrentPage]);

  // Dismiss the round-end prompt and proceed to next round
  const dismissRoundEndPrompt = useCallback(() => {
    setShowRoundEndPrompt(false);
    setIsShowingResolution(false);
    setCachedLockedPlays([]);
    setCachedResolutionPlayers([]);
    setPreResolutionPlayers([]);
    if (roundEndPromptTimerRef.current) clearTimeout(roundEndPromptTimerRef.current);
  }, []);

  // Open battle log from the round-end prompt
  const viewBattleLogFromPrompt = useCallback(() => {
    setShowRoundEndPrompt(false);
    setIsShowingResolution(false);
    setCachedLockedPlays([]);
    setCachedResolutionPlayers([]);
    setPreResolutionPlayers([]);
    if (roundEndPromptTimerRef.current) clearTimeout(roundEndPromptTimerRef.current);
    setShowLog(true);
  }, []);

  // Resolution complete callback — called by ResolutionReveal when animation finishes
  // Now shows the round-end prompt instead of immediately clearing
  // One card's impact beat in the resolution reveal. Layers the board-wide
  // effects on top of ResolutionReveal's own shake/particles/sound.
  const handleImpact = useCallback((play: LockedPlay, casterSin: SinType) => {
    const card = CARD_MAP[play.cardId];
    if (!card) return;
    setImpactVfxSin(casterSin);
    setImpactVfxIntensity(card.cost >= 5 ? "heavy" : card.cost <= 1 ? "light" : "medium");
    setImpactVfxTrigger(t => t + 1);
    setLastPlayedSin(casterSin);
    setCardPlayCount(c => c + 1);
    if (card.tier === "epic") {
      setBloomSin(casterSin);
      setBloomTrigger(t => t + 1);
      setCinematicFlashColor(getSinHexColor(casterSin));
      setCinematicFlashTrigger(t => t + 1);
    }
  }, []);

  const handleResolutionComplete = useCallback(() => {
    setShowRoundEndPrompt(true);
    // Auto-dismiss after 6 seconds if user doesn't interact
    if (roundEndPromptTimerRef.current) clearTimeout(roundEndPromptTimerRef.current);
    roundEndPromptTimerRef.current = setTimeout(() => {
      setShowRoundEndPrompt(false);
      setIsShowingResolution(false);
      setCachedLockedPlays([]);
      setCachedResolutionPlayers([]);
      setPreResolutionPlayers([]);
    }, 6000);
  }, []);

  // Resolution Reveal: Cache lockedPlays when they appear, show animation even after server clears them
  // Track which boss-twist plays we've already announced this game so the
  // narrator only fires the dramatic quip the first time the card resolves.
  const announcedBossPlaysRef = useRef<Set<string>>(new Set());

  // One reveal per set of sealed plays. Five paths can start a reveal (my
  // seal, a bot's seal, the timer, a pass, and this phase watcher), and the
  // game row often sits in round_end with the same locked_plays after the
  // player dismisses the prompt — which re-cached them and replayed the
  // round they had just watched. Keeps the last few keys only.
  const revealedPlaysRef = useRef<string[]>([]);
  const claimReveal = useCallback((plays: LockedPlay[]) => {
    const key = plays
      .map(p => `${p.playerId}:${p.cardId ?? "pass"}:${p.targetPlayerId ?? ""}`)
      .sort()
      .join("|");
    if (revealedPlaysRef.current.includes(key)) return false;
    revealedPlaysRef.current = [...revealedPlaysRef.current.slice(-4), key];
    return true;
  }, []);

  useEffect(() => {
    if (!gameState) return;
    const lp = gameState.lockedPlays;

    // Campaign hook: when the boss seals their twist card, fire the
    // pre-canned narrator line (one-shot per play key).
    if (lp && lp.length > 0) {
      for (const play of lp) {
        if (!play.cardId) continue;
        const quip = getBossCardQuip(play.cardId);
        if (!quip) continue;
        const key = `${play.playerId}-${play.cardId}-${gameState.currentRound}`;
        if (announcedBossPlaysRef.current.has(key)) continue;
        announcedBossPlaysRef.current.add(key);
        addMessage(quip, "dramatic");
      }
    }

    // Cache and reveal sealed plays only once the round is actually
    // resolving. locked_plays is written the moment each player seals, so
    // without the phase check the reveal fired during selection and showed
    // whoever sealed second the opponent's cards and targets first.
    const resolving = gameState.turnPhase === "resolution" || gameState.turnPhase === "round_end";
    if (resolving && lp && lp.length > 0 && !isShowingResolution && claimReveal(lp)) {
      setCachedLockedPlays([...lp]);
      setCachedResolutionPlayers([...gameState.players]);
      setPreResolutionPlayers([...gameState.players]);
      setIsShowingResolution(true);
      // Safety fallback timer — if animation doesn't call onComplete, auto-dismiss
      if (resolutionTimerRef.current) clearTimeout(resolutionTimerRef.current);
      const maxDuration = Math.max(8000, lp.filter(p => !('pass' in p) && p.cardId).length * 3500 + 3000);
      resolutionTimerRef.current = setTimeout(() => {
        // Show round-end prompt instead of immediately clearing
        setShowRoundEndPrompt(true);
        if (roundEndPromptTimerRef.current) clearTimeout(roundEndPromptTimerRef.current);
        roundEndPromptTimerRef.current = setTimeout(() => {
          setShowRoundEndPrompt(false);
          setIsShowingResolution(false);
          setCachedLockedPlays([]);
          setCachedResolutionPlayers([]);
          setPreResolutionPlayers([]);
        }, 6000);
      }, maxDuration);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState?.lockedPlays, gameState?.turnPhase, gameState?.currentRound, gameState?.players, isShowingResolution]);

  useEffect(() => {
    musicEngine.init();
    musicEngine.setScene("arena");
    return () => { musicEngine.setScene("menu"); };
  }, []);


  // Feature: Victory cinematic trigger
  useEffect(() => {
    if (!gameState) return;
    if (gameState.status === 'finished' && prevGameStatus.current === 'active') {
      setVictoryCinematicShow(true);
      // Closes GameCoach's "first game" window. This was imported but never
      // called, so unseen coaching tips kept appearing in every later game.
      markGamePlayed();
    }
    prevGameStatus.current = gameState.status;
  }, [gameState?.status]);

  // ─── AI Narrator & Sin Whisperer ─────────────────────────────
  const addToActionFeedRef = useRef<(text: string) => void>(() => {});
  const { whisper: aiWhisper, isWhisperLoading } = useAINarrator({
    gameId: gameId || null,
    playerId,
    gameState,
    addMessage,
    addToActionFeed: (text: string) => addToActionFeedRef.current(text),
  });

  const addToActionFeed = useCallback((text: string) => {
    setFeedLine({ id: Date.now(), text });
    if (feedTimerRef.current) clearTimeout(feedTimerRef.current);
    feedTimerRef.current = setTimeout(() => setFeedLine(null), 6000);
  }, []);
  useEffect(() => () => { if (feedTimerRef.current) clearTimeout(feedTimerRef.current); }, []);

  useBotController({
    gameState,
    onRefetch: refetch,
    onBotAction: (result) => {
      if (result.action === "play" && result.botName) {
        addToActionFeed(`${result.botName} sealed ${result.cardsPlayed || 0} sin${(result.cardsPlayed || 0) !== 1 ? "s" : ""}`);
      } else if (result.action === "pass" && result.botName) {
        addToActionFeed(`${result.botName} contemplates their damnation.`);
      }
    },
    onAllBotsLocked: (summary) => {
      const quips = [
        "The shadows have chosen. Your move, mortal.",
        "All sinners have cast their lot.",
        "The cathedral hums with dark intent.",
        "Fate is sealed. Let the cards speak.",
        "Every soul has made their choice.",
      ];
      addMessage(quips[Math.floor(Math.random() * quips.length)], "action");
    },
    onResolutionTriggered: (plays, players) => {
      // A bot's lock-in triggered resolution — start the animation
      if (plays.length > 0 && players.length > 0 && !isShowingResolution && claimReveal(plays)) {
        setCachedLockedPlays(plays);
        setCachedResolutionPlayers(players);
        setPreResolutionPlayers([...players]);
        setIsShowingResolution(true);
        if (resolutionTimerRef.current) clearTimeout(resolutionTimerRef.current);
        const maxDuration = Math.max(8000, plays.filter(p => !("pass" in p) && p.cardId).length * 3500 + 3000);
        resolutionTimerRef.current = setTimeout(() => {
          setShowRoundEndPrompt(true);
          if (roundEndPromptTimerRef.current) clearTimeout(roundEndPromptTimerRef.current);
          roundEndPromptTimerRef.current = setTimeout(() => {
            setShowRoundEndPrompt(false);
            setIsShowingResolution(false);
            setCachedLockedPlays([]);
            setCachedResolutionPlayers([]);
            setPreResolutionPlayers([]);
          }, 6000);
        }, maxDuration);
      }
    },
  });

  const myPlayer = gameState?.players.find((p) => p.id === playerId);
  const alivePlayers = useMemo(
    () => gameState?.players.filter((p) => p.isAlive) || [],
    [gameState?.players]
  );
  // Feature: Adaptive tension music — considers round, HP ratio, and deaths
  useEffect(() => {
    if (!gameState || !myPlayer) return;
    const round = gameState.currentRound;
    const hpRatio = myPlayer.currentHp / (myPlayer.maxHp || 25);
    const deadCount = gameState.players.filter(p => !p.isAlive).length;
    const totalPlayers = gameState.players.length;
    const roundTension = Math.min(1, (round - 1) / 12);
    const hpTension = Math.max(0, 1 - hpRatio);
    const deathTension = deadCount / Math.max(1, totalPlayers - 1);
    const tension = Math.min(1, roundTension * 0.4 + hpTension * 0.35 + deathTension * 0.25);
    musicEngine.setTension(tension);
  }, [gameState?.currentRound, myPlayer?.currentHp, alivePlayers.length]);

  // In simultaneous mode, "my turn" means selection phase and I haven't locked in yet
  const turnPhase = gameState?.turnPhase || "selection";
  const isMyTurn = useMemo(() => {
    if (!gameState || !myPlayer || !myPlayer.isAlive) return false;
    if (gameState.status !== "active") return false;
    // In simultaneous mode, it's always "your turn" during selection phase if you haven't locked in
    return turnPhase === "selection" && !myPlayer.hasLockedIn && !hasLockedIn;
  }, [gameState, myPlayer, turnPhase, hasLockedIn]);

  const currentTurnPlayer = useMemo(() => {
    if (!gameState) return null;
    return alivePlayers[gameState.currentPlayerIndex % alivePlayers.length] || null;
  }, [gameState, alivePlayers]);

  // Reset lock-in state when round changes
  useEffect(() => {
    if (turnPhase === "selection") {
      setHasLockedIn(false);
      setSelectedCards([]);
      setHasConsumedThisRound(false); // Reset consume allowance each round
      // Reset turn timer
      setTurnTimerActive(false);
      setTurnTimerSeconds(configuredTimer);
      autoLockTriggeredRef.current = false;
      if (turnTimerIntervalRef.current) {
        clearInterval(turnTimerIntervalRef.current);
        turnTimerIntervalRef.current = null;
      }
    }
  }, [turnPhase, gameState?.currentRound]);

  // Turn timer: Start countdown from server deadline when any player locks in
  // CRITICAL: Do NOT start the timer while resolution animation is still playing.
  // The DB may already be in 'selection' for the new round, but the player is still
  // watching the previous round's card play-out animation.
  useEffect(() => {
    if (!gameState || !myPlayer || hasLockedIn || turnPhase !== "selection") return;
    if (isShowingResolution || showRoundEndPrompt) return; // Wait for animation to finish
    if (gameState.selectionDeadline && !turnTimerActive) {
      // Calculate remaining seconds from server deadline
      const deadline = new Date(gameState.selectionDeadline).getTime();
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setTurnTimerActive(true);
      setTurnTimerSeconds(remaining);
      soundEngine.play("card_play"); // Subtle alert sound
    } else if (!gameState.selectionDeadline && !turnTimerActive) {
      // Fallback: check if any opponent locked in (for backward compat)
      const opponents = gameState.players.filter((p: PlayerState) => p.id !== playerId && p.isAlive);
      const anyOpponentLocked = opponents.some(p => p.hasLockedIn);
      if (anyOpponentLocked) {
        setTurnTimerActive(true);
        setTurnTimerSeconds(configuredTimer);
        soundEngine.play("card_play");
      }
    }
  }, [gameState?.selectionDeadline, gameState?.players, hasLockedIn, turnPhase, turnTimerActive, playerId, myPlayer, isShowingResolution, showRoundEndPrompt]);

  // Turn timer: Tick down every second (uses refs to avoid declaration-order issues)
  useEffect(() => {
    if (!turnTimerActive || hasLockedIn) {
      if (turnTimerIntervalRef.current) {
        clearInterval(turnTimerIntervalRef.current);
        turnTimerIntervalRef.current = null;
      }
      return;
    }
    turnTimerIntervalRef.current = setInterval(() => {
      setTurnTimerSeconds((prev: number) => {
        if (prev <= 1) {
          // Timer expired — auto lock-in
          if (!autoLockTriggeredRef.current) {
            autoLockTriggeredRef.current = true;
            handleLockInRef.current();
          }
          return 0;
        }
        // Play tick sound at 3 seconds
        if (prev === 4) soundEngine.play("turn_pass");
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (turnTimerIntervalRef.current) {
        clearInterval(turnTimerIntervalRef.current);
        turnTimerIntervalRef.current = null;
      }
    };
  }, [turnTimerActive, hasLockedIn]);

  // Server-side timer enforcement: poll every 3s during selection to catch disconnected players
  useEffect(() => {
    if (!gameId || turnPhase !== "selection" || !gameState?.selectionDeadline) {
      if (serverTimerCheckRef.current) {
        clearInterval(serverTimerCheckRef.current);
        serverTimerCheckRef.current = null;
      }
      return;
    }
    serverTimerCheckRef.current = setInterval(async () => {
      try {
        const result = await checkTimerMutation.mutateAsync({ gameId });
        if (result.enforced) {
          // Server auto-passed idle players and triggered resolution
          if (result.resolvedPlays && result.resolutionPlayers && claimReveal(result.resolvedPlays)) {
            setCachedLockedPlays(result.resolvedPlays);
            setCachedResolutionPlayers(result.resolutionPlayers);
            setPreResolutionPlayers([...result.resolutionPlayers]);
            setIsShowingResolution(true);
          }
          // Show timeout narrator quip for each auto-passed player
          if (result.autoPassedPlayerNames && result.autoPassedPlayerNames.length > 0) {
            for (const name of result.autoPassedPlayerNames) {
              addRandomLine("timeout", { player: name });
              addToActionFeed(`${name} was auto-passed (timed out)`);
            }
          }
          refetch();
        }
      } catch {
        // Silently ignore — game may have moved past selection
      }
    }, 3000);
    return () => {
      if (serverTimerCheckRef.current) {
        clearInterval(serverTimerCheckRef.current);
        serverTimerCheckRef.current = null;
      }
    };
  }, [gameId, turnPhase, gameState?.selectionDeadline]);

  // Card sorting state
  const [cardSortMode, setCardSortMode] = useState<SortMode>(() => {
    return (localStorage.getItem("7sins_sort_mode") as SortMode) || "default";
  });

  const myCardsUnsorted = useMemo(
    () => (myPlayer?.hand || []).map((id) => CARD_MAP[id]).filter(Boolean),
    [myPlayer?.hand]
  );

  const myCards = useMemo(
    () => sortCards(
      myCardsUnsorted,
      cardSortMode,
      myPlayer?.currentEnergy ?? 0,
      myPlayer?.currentHp ?? 0,
      myPlayer?.maxHp ?? 333,
      gameState?.currentRound ?? 1,
    ),
    [myCardsUnsorted, cardSortMode, myPlayer?.currentEnergy, myPlayer?.currentHp, myPlayer?.maxHp, gameState?.currentRound]
  );

  // Desktop hand scale. A full card is 220×340 and the hand row needs
  // ~400px with hover headroom — fine on a 1440px-tall monitor, but on a
  // 900px laptop it alone was 45% of the screen. Give it ~34% of the window
  // height (never below 0.62, where card text stops being legible), and
  // shrink further only if the hand is wider than the window. Below that
  // floor the cards fan (overlap) instead of shrinking or scrolling
  // sideways; the hovered card already lifts above its neighbours.
  const viewport = useViewportSize();
  const { handZoom, handOverlap } = useMemo(() => {
    const n = Math.max(1, myCards.length);
    const CARD = 228; // 220px card + 8px gap, at zoom 1
    const byHeight = (viewport.h * 0.34) / 400;
    const byWidth = (viewport.w - 64) / (n * CARD);
    const zoom = Math.max(0.62, Math.min(1.15, byHeight, byWidth));
    const available = (viewport.w - 64) / zoom; // in the hand's own (zoomed) px
    const overlap = n > 1 ? Math.max(0, (n * CARD - 8 - available) / (n - 1)) : 0;
    return { handZoom: zoom, handOverlap: Math.ceil(overlap) };
  }, [viewport.w, viewport.h, myCards.length]);

  // A card that leaves the hand (sealed, discarded, burned) unmounts under
  // the cursor, so its mouseleave never fires and the big hover preview
  // would hang on screen for the rest of the round. Drop it here instead.
  // Same once the player seals: the preview is a planning aid, and it would
  // otherwise sit over the board during resolution.
  useEffect(() => {
    if (hoverPreviewCard && (hasLockedIn || !myCards.some(c => c.id === hoverPreviewCard))) {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
      setHoverPreviewCard(null);
    }
  }, [myCards, hoverPreviewCard, hasLockedIn]);

  const opponents = useMemo(() => {
    if (!gameState) return { north: null, east: null, west: null };
    const others = gameState.players.filter((p) => p.id !== playerId);
    if (others.length === 1) return { north: others[0], east: null, west: null };
    if (others.length === 2) return { north: null, east: others[1], west: others[0] };
    return { north: others[1], east: others[2], west: others[0] };
  }, [gameState, playerId]);

  // Fetch game log — always fetch on round changes so badge count is accurate,
  // and poll every 3s when the panel is open
  useEffect(() => {
    if (!gameId) return;
    const fetchLog = async () => {
      try { const log = await getGameLog(gameId); setLogEntries(log); } catch {}
    };
    fetchLog();
    if (showLog) {
      const interval = setInterval(fetchLog, 3000);
      return () => clearInterval(interval);
    }
  }, [showLog, gameId, gameState?.currentRound]);

  // YOUR TURN banner trigger
  useEffect(() => {
    if (isMyTurn && !prevIsMyTurn.current) {
      setShowYourTurn(true);
    }
    prevIsMyTurn.current = isMyTurn;
  }, [isMyTurn]);

  // Death detection
  useEffect(() => {
    if (!gameState) return;
    const currentAlive = gameState.players.filter(p => p.isAlive).length;
    if (currentAlive < prevAliveCounts.current) {
      const deadPlayer = gameState.players.find(p => !p.isAlive && p.currentHp <= 0);
      if (deadPlayer) {
        setDeathPlayerName(deadPlayer.username);
        setDeathSin((deadPlayer.chosenSin || 'wrath') as SinType);
        // Lethal blow: overkill by 10+ HP or killed by a big card
        const overkill = Math.abs(deadPlayer.currentHp);
        setDeathLethalBlow(overkill >= 10);
        // Name the last sealed sin aimed at them this round. (This read a
        // ref only the removed play-one-card path ever set, so the death
        // screen's "slain by" callout never appeared.)
        const killer = [...cachedLockedPlaysRef.current]
          .reverse()
          .find(p => p.cardId && p.targetPlayerId === deadPlayer.id);
        setDeathKillerCard(killer ? CARD_MAP[killer.cardId]?.name : undefined);
        setDeathShow(true);
      }
    }
    prevAliveCounts.current = currentAlive;
  }, [gameState]);

  // Leading sin for reactive background
  const leadingSin = useMemo(() => {
    if (!alivePlayers.length) return null;
    const sorted = [...alivePlayers].sort((a, b) => b.currentHp - a.currentHp);
    return (sorted[0]?.chosenSin || 'wrath') as SinType;
  }, [alivePlayers]);

  const [lastRound, setLastRound] = useState(0);
  useEffect(() => {
    if (gameState && gameState.currentRound !== lastRound) {
      if (gameState.currentRound > 1 && lastRound > 0) {
        // Trigger round wipe
        setWipeRound(gameState.currentRound);
        setShowRoundWipe(true);
        const message = `Rite ${gameState.currentRound} commences`;
        addRandomLine("roundStart", { round: String(gameState.currentRound) });
        addToActionFeed(message);
      }
      setLastRound(gameState.currentRound);
    }
  }, [gameState?.currentRound, lastRound, addRandomLine, addToActionFeed]);

  useEffect(() => {
    if (gameState?.status === "active" && lastRound === 0) {
      addRandomLine("gameStart");
      addToActionFeed("The arena awakens...");
    }
  }, [gameState?.status, lastRound, addRandomLine, addToActionFeed]);

  // ─── Multi-card selection helpers ─────────────────────────────
  const selectedCardsEnergyCost = useMemo(() => {
    return selectedCards.reduce((sum, sel) => {
      const card = CARD_MAP[sel.cardId];
      return sum + (card?.cost ?? 0);
    }, 0);
  }, [selectedCards]);

  const energyRemaining = useMemo(() => {
    return (myPlayer?.currentEnergy ?? 0) - selectedCardsEnergyCost;
  }, [myPlayer?.currentEnergy, selectedCardsEnergyCost]);


  // Brandbook: detect when no cards are affordable to hint the PASS button
  const canAffordAnyCard = useMemo(() => {
    if (!myCards.length) return false;
    return myCards.some((c) => c.cost <= energyRemaining);
  }, [myCards, energyRemaining]);

  // ── Compound forecast: what the current selection would stack on everyone ──
  const pendingByPlayer = useMemo(
    () =>
      forecastPending(
        selectedCards.flatMap((sel) => {
          const card = CARD_MAP[sel.cardId];
          return card ? [{ card, targetPlayerId: sel.targetPlayerId }] : [];
        }),
        myPlayer,
        gameState?.players ?? [],
        FORECAST_STEPS
      ),
    [selectedCards, myPlayer, gameState?.players]
  );
  // One bar scale for every panel, so the tallest bar on the table is the
  // player in the most trouble.
  const forecastScale = useMemo(() => {
    let max = 1;
    for (const p of gameState?.players ?? []) {
      const steps = mergeForecast(
        forecastActive(gameState?.activeEffects ?? [], p.gamePlayerId, FORECAST_STEPS),
        pendingByPlayer[p.id]
      );
      for (const st of steps) max = Math.max(max, Math.abs(st.net));
    }
    return max;
  }, [gameState?.players, gameState?.activeEffects, pendingByPlayer]);
  // A selected card still needs a victim (only possible with 2+ opponents;
  // in a duel cards aim themselves).
  const needsTargetPick = useMemo(
    () =>
      isMyTurn &&
      selectedCards.some((sel) => {
        const card = CARD_MAP[sel.cardId];
        return !!card && !sel.targetPlayerId && card.effects.some((e) => e.targetMode === "single" || e.targetMode === "duo");
      }),
    [isMyTurn, selectedCards]
  );
  // The action bar's single line of status.
  const statusLine = useMemo((): { text: string; urgent?: boolean } => {
    const others = alivePlayers.filter((p) => p.id !== playerId);
    const waiting = others.filter((p) => !p.hasLockedIn).length;
    if (turnPhase === "resolution" || turnPhase === "round_end" || isShowingResolution) return { text: "The cathedral tallies the cost." };
    if (hasLockedIn) return { text: waiting > 0 ? `Sealed. Waiting on ${waiting} other${waiting === 1 ? "" : "s"}.` : "Sealed." };
    if (!isMyTurn) return { text: "Pick your sins." };
    if (needsTargetPick) return { text: "Choose who suffers.", urgent: true };
    if (selectedCards.length > 0) {
      return { text: `${selectedCards.length} sin${selectedCards.length === 1 ? "" : "s"} · ${energyRemaining} corruption left` };
    }
    if (!canAffordAnyCard) return { text: "Your corruption runs dry." };
    return { text: "Pick your sins." };
  }, [alivePlayers, playerId, turnPhase, isShowingResolution, hasLockedIn, isMyTurn, needsTargetPick, selectedCards.length, energyRemaining, canAffordAnyCard]);

  const isPracticeGame = useMemo(() => {
    try { return !!gameId && localStorage.getItem("7sins_practice_game") === gameId; } catch { return false; }
  }, [gameId]);

  const toggleCardSelection = useCallback((cardId: string) => {
    setSelectedCards(prev => {
      const existing = prev.find(s => s.cardId === cardId);
      if (existing) {
        // Deselect
        return prev.filter(s => s.cardId !== cardId);
      }
      // Check energy budget
      const card = CARD_MAP[cardId];
      if (!card) return prev;
      const currentCost = prev.reduce((sum, s) => sum + (CARD_MAP[s.cardId]?.cost ?? 0), 0);
      if (currentCost + card.cost > (myPlayer?.currentEnergy ?? 0)) return prev;
      // 1v1 (practice, campaign, or a table down to two): there is only one
      // possible victim, so asking the player to "mark the damned" is a
      // pointless extra click that new players miss — and an untargeted
      // sin is wasted. Pre-assign the sole living opponent.
      const needsTarget = card.effects.some(e => e.targetMode === "single" || e.targetMode === "duo");
      const living = gameState?.players.filter(p => p.id !== playerId && p.isAlive) ?? [];
      if (needsTarget && living.length === 1) {
        return [...prev, { cardId, targetPlayerId: living[0].id }];
      }
      return [...prev, { cardId }];
    });
  }, [myPlayer?.currentEnergy, gameState?.players, playerId]);

  const handleLockIn = useCallback(async () => {
    if (!gameId || !playerId) return;
    setIsLockingIn(true);
    try {
      // Play sound for lock-in
      soundEngine.play("card_play");

      const result = await lockInCards(gameId, playerId, selectedCards);
      setHasLockedIn(true);
      addMessage(result.narratorQuip, "action");
      addToActionFeed(`${myPlayer?.username} sealed ${selectedCards.length} sin${selectedCards.length !== 1 ? "s" : ""}`);
      setSelectedTarget(null);
      setSelectedCards([]);

      // If resolution was triggered, start animation from returned data
      // (the DB is already resolved by now, so we can't rely on polling)
      if (result.resolvedPlays && result.resolvedPlays.length > 0 && result.resolutionPlayers && claimReveal(result.resolvedPlays)) {
        setCachedLockedPlays(result.resolvedPlays);
        setCachedResolutionPlayers(result.resolutionPlayers);
        setPreResolutionPlayers([...result.resolutionPlayers]);
        setIsShowingResolution(true);
        // Safety fallback timer
        if (resolutionTimerRef.current) clearTimeout(resolutionTimerRef.current);
        const maxDuration = Math.max(8000, result.resolvedPlays.filter(p => !("pass" in p) && p.cardId).length * 3500 + 3000);
        resolutionTimerRef.current = setTimeout(() => {
          setShowRoundEndPrompt(true);
          if (roundEndPromptTimerRef.current) clearTimeout(roundEndPromptTimerRef.current);
          roundEndPromptTimerRef.current = setTimeout(() => {
            setShowRoundEndPrompt(false);
            setIsShowingResolution(false);
            setCachedLockedPlays([]);
            setCachedResolutionPlayers([]);
            setPreResolutionPlayers([]);
          }, 6000);
        }, maxDuration);
      }

      // Trigger floating damage numbers
    } catch (err: any) {
      console.error("[LockIn]", err);
      addMessage("Even sin has rules, mortal. Try again.", "info");
      // Usually means our view is stale (the round moved on without us) —
      // resync so the board shows the real phase instead of a dead button.
      refetch();
    } finally {
      setIsLockingIn(false);
    }
  }, [gameId, playerId, selectedCards, addMessage, addToActionFeed, myPlayer, refetch]);

  const handlePassLockIn = useCallback(async () => {
    if (!gameId || !playerId) return;
    setIsLockingIn(true);
    try {
      soundEngine.play("turn_pass");
      const result = await lockInCards(gameId, playerId, []);
      setHasLockedIn(true);
      addMessage("Choosing to do nothing? Bold strategy.", "action");
      addToActionFeed(`${myPlayer?.username} abstains this rite.`);
      setSelectedTarget(null);
      setSelectedCards([]);

      // If resolution was triggered (all others already locked in), start animation
      if (result.resolvedPlays && result.resolvedPlays.length > 0 && result.resolutionPlayers && claimReveal(result.resolvedPlays)) {
        setCachedLockedPlays(result.resolvedPlays);
        setCachedResolutionPlayers(result.resolutionPlayers);
        setPreResolutionPlayers([...result.resolutionPlayers]);
        setIsShowingResolution(true);
        if (resolutionTimerRef.current) clearTimeout(resolutionTimerRef.current);
        const maxDuration = Math.max(8000, result.resolvedPlays.filter(p => !("pass" in p) && p.cardId).length * 3500 + 3000);
        resolutionTimerRef.current = setTimeout(() => {
          setShowRoundEndPrompt(true);
          if (roundEndPromptTimerRef.current) clearTimeout(roundEndPromptTimerRef.current);
          roundEndPromptTimerRef.current = setTimeout(() => {
            setShowRoundEndPrompt(false);
            setIsShowingResolution(false);
            setCachedLockedPlays([]);
            setCachedResolutionPlayers([]);
            setPreResolutionPlayers([]);
          }, 6000);
        }, maxDuration);
      }

      // Reset selection state
    } catch (err: any) {
      console.error("[PassLockIn]", err);
      addMessage("Pass failed. Try again.", "info");
      refetch();
    } finally {
      setIsLockingIn(false);
    }
  }, [gameId, playerId, addMessage, addToActionFeed, myPlayer, refetch]);

  // Keep refs in sync for turn timer auto-lock
  useEffect(() => {
    handleLockInRef.current = selectedCards.length > 0 ? handleLockIn : handlePassLockIn;
  }, [selectedCards.length, handleLockIn, handlePassLockIn]);

  const handleSelectTarget = useCallback((targetId: string) => {
    // In simultaneous mode, clicking a target assigns it to the first card that still needs a target
    if (selectedCards.length === 0) return;
    // Find the first selected card that needs a target but doesn't have one yet
    const needsTargetIdx = selectedCards.findIndex(s => {
      const card = CARD_MAP[s.cardId];
      if (!card) return false;
      const needsTarget = card.effects.some((e) => e.targetMode === "single" || e.targetMode === "duo");
      return needsTarget && !s.targetPlayerId;
    });
    if (needsTargetIdx >= 0) {
      setSelectedCards(prev => prev.map((s, i) =>
        i === needsTargetIdx ? { ...s, targetPlayerId: targetId } : s
      ));
    } else {
      // All cards have targets — re-assign the last one
      const lastIdx = selectedCards.length - 1;
      setSelectedCards(prev => prev.map((s, i) =>
        i === lastIdx ? { ...s, targetPlayerId: targetId } : s
      ));
    }
    setSelectedTarget(targetId);
  }, [selectedCards]);

  const getPlayerEffects = (player: PlayerState) =>
    gameState?.activeEffects.filter((e) => e.targetPlayerId === player.gamePlayerId) || [];

  // Victory cinematic → then game over screen
  if (gameState?.status === "finished" && !victoryCinematicShow && showGameOver) {
    return (
      <Suspense fallback={null}>
        <GameOverScreen
          players={gameState.players}
          winnerId={gameState.winnerId}
          currentPlayerId={playerId}
          currentRound={gameState.currentRound}
          gameId={gameId}
          onRematch={() => {
            setLocation("/");
          }}
        />
      </Suspense>
    );
  }

  if (gameState?.status === "finished" && victoryCinematicShow) {
    const winner = gameState.players.find(p => p.id === gameState.winnerId);
    return (
      <Suspense fallback={null}>
        <VictoryCinematic
          show={victoryCinematicShow}
          isWinner={gameState.winnerId === playerId}
          winnerName={winner?.username || "Unknown"}
          winnerSin={(winner?.chosenSin as SinType) || 'wrath'}
          onComplete={() => { setVictoryCinematicShow(false); setShowGameOver(true); }}
        />
      </Suspense>
    );
  }

  if (isLoading || !gameState) {
    return <GameLoadingScreen />;
  }

  const mySin = (myPlayer?.chosenSin || 'wrath') as SinType;

  return (
    <>
    <div className="h-dvh relative overflow-hidden flex flex-col bg-arena noise-overlay">
      {/* Campaign Round-1 boss reveal — fires once per gameId */}
      <CampaignRoundOneOverlay
        gameId={gameId}
        currentRound={gameState.currentRound}
        status={gameState.status}
      />
      {/* 3D Gothic Arena Background — with floor runes + arena decay */}
      <Suspense fallback={null}>
        <GameBoardBabylonScene
          activeSin={mySin}
          currentRound={gameState.currentRound}
          cardPlayCount={cardPlayCount}
          lastCardSin={lastPlayedSin}
        />
      </Suspense>

      {/* Tier 2: Sin-Reactive Background */}
      <SinReactiveBackground
        leadingSin={leadingSin}
        round={gameState.currentRound}
        intensity={Math.min(1, 0.3 + (gameState.currentRound / MAX_ROUNDS) * 0.7)}
      />

      {/* Tier 2: Sin Drone (ambient audio) */}
      <SinDrone sin={mySin} volume={soundVolume * 0.5} isActive={true} />

      {/* Tier 3: Sin Cursor */}
      <SinCursor sin={mySin} isActive={true} />

      <EmberField count={12} />

      {/* Phase 4: God Rays — cathedral light beams */}
      <Suspense fallback={null}>
        <GodRays
          sin={mySin}
          intensity={0.25 + Math.min(0.3, (gameState.currentRound - 1) * 0.03)}
        />
      </Suspense>

      {/* Feature: Sin Corruption Border — glowing cracks spread from edges */}
      <SinCorruptionBorder
        sin={mySin}
        intensity={Math.min(1, (gameState.currentRound - 1) / 9)}
        hpRatio={(myPlayer?.currentHp ?? 25) / (myPlayer?.maxHp ?? 25)}
      />

      {/* Feature: Cinematic Flash on heavy damage (20+) */}
      <Suspense fallback={null}>
        <CinematicFlash
          trigger={cinematicFlashTrigger}
          color={cinematicFlashColor}
          intensity="epic"
        />
      </Suspense>

      {/* Tier 1: Floating Numbers */}
      <FloatingNumbers
        numbers={floatingNumbers}
        onComplete={(id) => setFloatingNumbers(prev => prev.filter(n => n.id !== id))}
      />

      {/* Tier 1: YOUR TURN Banner */}
      <YourTurnBanner
        show={showYourTurn}
        sinType={mySin}
      />

      {/* Tier 1: Round Transition Wipe */}
      <RoundTransitionWipe
        round={wipeRound}
        show={showRoundWipe}
        onComplete={() => setShowRoundWipe(false)}
      />

      {/* Tier 1: Cathedral Transition — branded narrator quote between rounds */}
      <CathedralTransition
        round={gameState.currentRound}
        maxRounds={MAX_ROUNDS}
        show={showRoundWipe}
        type="round"
      />

      {/* Tier 1: HP Critical Heartbeat */}
      <HpCriticalOverlay
        hpPercent={(myPlayer?.currentHp ?? 25) / (myPlayer?.maxHp ?? 25)}
        isActive={myPlayer?.isAlive ?? true}
      />

      {/* Practice Mode Annotations */}
      {gameId && myPlayer && gameState && (
        <PracticeAnnotations
          gameId={gameId}
          currentRound={gameState.currentRound}
          myPlayer={myPlayer}
          isMyTurn={isMyTurn}
          hasLockedIn={hasLockedIn}
          selectedCardsCount={selectedCards.length}
          turnPhase={turnPhase}
        />
      )}

      {/* First-Game Coaching Tips — not in practice: PracticeAnnotations is
          already teaching there, and running both stacked two overlapping
          panels saying the same thing ("select a card, click your opponent"). */}
      {myPlayer && gameState && !isPracticeGame && (
        <GameCoach
          round={gameState.currentRound}
          playerHp={myPlayer.currentHp}
          maxHp={myPlayer.maxHp}
          energy={myPlayer.currentEnergy}
          isSelectionPhase={turnPhase === "selection"}
          hasSelectedCard={selectedCards.length > 0}
          hasActiveCompounds={(gameState.activeEffects?.filter(e => e.sourcePlayerId === myPlayer.gamePlayerId)?.length ?? 0) > 0}
          cardJustPlayed={false}
          afflictionsDoubled={gameState.currentRound >= 16}
        />
      )}

      {/* Top Bar — Gothic Stone Header (compact on mobile) */}
      <div className="relative z-10 flex items-center justify-between px-2 md:px-4 py-1 md:py-3 [@media(min-width:768px)_and_(max-height:900px)]:py-1.5 border-b-2 border-candle/20 bg-gradient-to-b from-background/80 to-background/40 backdrop-blur-sm" style={{ boxShadow: 'inset 0 -1px 0 oklch(0.75 0.12 70 / 0.15)' }}>
        <div className="flex items-center gap-2 md:gap-4">
          <div className="flex items-center gap-1.5 md:gap-2">
            <img src="https://game-icons.net/icons/ffffff/000000/1x1/lorc/scroll-unfurled.svg" alt="" aria-hidden="true" className="w-3.5 md:w-5 h-3.5 md:h-5 opacity-60" />
            <span className="text-sm md:text-xl font-black text-candle tracking-wider" style={{ fontFamily: "var(--font-heading)" }}>
              <span className="hidden md:inline">Rite </span><span className="md:hidden">R</span>{gameState.currentRound}<span className="hidden md:inline"> of </span><span className="md:hidden">/</span>{MAX_ROUNDS}
            </span>
          </div>
        </div>

        {/* One line: the latest event for a few seconds, otherwise the one
            standing rule about compounding. */}
        <p
          key={feedLine?.id ?? "rule"}
          className={`flex-1 text-center truncate px-2 ${feedLine ? "text-xs md:text-sm" : "text-[10px] md:text-xs uppercase tracking-[0.18em]"}`}
          style={{
            fontFamily: feedLine ? "var(--font-body)" : "var(--font-heading)",
            color: feedLine ? "oklch(0.88 0.04 80 / 0.8)" : gameState.currentRound >= 16 ? "oklch(0.75 0.2 30 / 0.9)" : "oklch(0.8 0.08 80 / 0.55)",
          }}
        >
          {feedLine?.text ?? (gameState.currentRound >= 16 ? "Afflictions doubled" : "Afflictions double at rite 16")}
        </p>

        <div className="flex items-center gap-1 md:gap-3">
          <button
            onClick={() => setShowLog(!showLog)}
            className="relative p-1 md:p-2 rounded-lg transition-all hover:bg-candle/10 group"
            title="Scroll of Sins"
          >
            <img
              src="https://game-icons.net/icons/ffffff/000000/1x1/lorc/scroll-unfurled.svg"
              alt="Scroll of Sins"
              className="w-3.5 md:w-5 h-3.5 md:h-5 opacity-60 group-hover:opacity-90 transition-opacity"
            />
            {logEntries.filter(e => e.action_type === 'play_card').length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full text-[8px] font-bold flex items-center justify-center" style={{ background: 'oklch(0.55 0.22 25)', color: 'white' }}>
                {logEntries.filter(e => e.action_type === 'play_card').length}
              </span>
            )}
          </button>
          <SoundToggle />
          <MusicToggle />
        </div>
      </div>

      {/* Arena Grid — Gothic Cathedral Interior */}
      {/* Below the header. Desktop: the arena grid scales to fit whatever
          height is left (FitToBox), and the action bar + hand are fixed-size
          rows, so nothing is ever pushed off-screen. Previously this whole
          column (~1,150px of content at any window size) scrolled inside a
          box with no visible scrollbar, and on anything shorter than ~1440px
          the hand and Seal button sat below the fold. Mobile works the same
          way, with the battle overview as the flexible part. */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden">
        <FitToBox className="hidden board:block flex-1" minZoom={0.55} maxZoom={1.3}>
          {/* The whole table: them above, you below (the Urban Rivals
              layout). Each fighter is a face, a life total, corruption, and
              what is compounding on them — nothing else lives here. */}
          <div className="flex flex-col items-center gap-6 px-6 py-4">
            <div className="flex items-start justify-center gap-4">
              {[opponents.west, opponents.north, opponents.east].filter(Boolean).map((opp) => (
                <PlayerHud
                  key={opp!.id}
                  player={opp!}
                  effects={gameState.activeEffects}
                  pending={pendingByPlayer[opp!.id]}
                  currentRound={gameState.currentRound}
                  scaleMax={forecastScale}
                  isTargetable={needsTargetPick && opp!.isAlive}
                  onSelect={() => handleSelectTarget(opp!.id)}
                />
              ))}
            </div>
            {myPlayer && (
              <div data-tutorial="player-panel">
                <PlayerHud
                  player={myPlayer}
                  effects={gameState.activeEffects}
                  pending={pendingByPlayer[myPlayer.id]}
                  currentRound={gameState.currentRound}
                  scaleMax={forecastScale}
                  isMe
                />
              </div>
            )}
          </div>
        </FitToBox>

        {/* Card-by-card reveal and the round-end prompt: one fixed layer under
            the header for every layout. (There used to be a desktop and a
            mobile copy mounted at once, one hidden with CSS — so every
            impact sound and effect fired twice.) */}
        {isShowingResolution && cachedLockedPlays.length > 0 && (
          <div
            // Desktop: centred over the arena, clear of the hand.
            className="fixed inset-x-0 top-12 board:top-16 bottom-0 board:bottom-[30%] z-40 pointer-events-none flex items-center justify-center"
            style={isMobile ? { background: 'oklch(0.05 0.02 280 / 0.85)' } : undefined}
          >
            <Suspense fallback={null}>
              <ResolutionReveal
                lockedPlays={cachedLockedPlays}
                players={cachedResolutionPlayers}
                currentRound={gameState.currentRound}
                isResolving={isShowingResolution}
                onComplete={handleResolutionComplete}
                onImpact={handleImpact}
              />
            </Suspense>
          </div>
        )}
        <Suspense fallback={null}>
          <RoundEndPrompt
            isOpen={showRoundEndPrompt}
            currentRound={gameState.currentRound}
            onViewBattleLog={viewBattleLogFromPrompt}
            onContinue={dismissRoundEndPrompt}
            isMobile={isMobile}
            resolvedPlays={cachedLockedPlays}
            preResolutionPlayers={preResolutionPlayers}
            postResolutionPlayers={gameState?.players}
            currentPlayerId={playerId}
          />
        </Suspense>

        {/* Phone layout: opponents' bars, your bar, and the arena showing
            through between them. Each bar carries its own compound forecast,
            so the old "battle overview" (a second list of every player) is
            gone. The column scrolls on its own if the bars can't fit. */}
        <div className="board:hidden flex-1 min-h-0 flex flex-col justify-between overflow-y-auto overscroll-contain">
          <div className="shrink-0 flex flex-col gap-1.5 px-2 pt-2 pb-1 [@media(max-height:539px)]:flex-row [@media(max-height:539px)]:pt-1 [@media(max-height:539px)]:*:flex-1 [@media(max-height:539px)]:*:min-w-0">
            {[opponents.west, opponents.north, opponents.east].filter(Boolean).map((opp) => (
              <MobilePlayerBar
                key={opp!.id}
                player={opp!}
                isCurrentTurn={currentTurnPlayer?.id === opp!.id}
                isTargetable={needsTargetPick && opp!.isAlive}
                isSelected={selectedTarget === opp!.id}
                onSelect={() => handleSelectTarget(opp!.id)}
                activeEffects={getPlayerEffects(opp!)}
                allEffects={gameState.activeEffects}
                pending={pendingByPlayer[opp!.id]}
                scaleMax={forecastScale}
                currentRound={gameState.currentRound}
              />
            ))}
          </div>
          {myPlayer && (
            <div data-tutorial="player-panel" className="shrink-0 px-2 pb-1">
              <MobilePlayerBar
                player={myPlayer}
                isCurrentTurn={isMyTurn}
                isTargetable={false}
                isSelected={false}
                onSelect={() => {}}
                activeEffects={getPlayerEffects(myPlayer)}
                allEffects={gameState.activeEffects}
                pending={pendingByPlayer[myPlayer.id]}
                scaleMax={forecastScale}
                currentRound={gameState.currentRound}
                isMe
              />
            </div>
          )}
        </div>



        {/* Sin Whisperer — AI temptation during selection phase */}
        {gameState?.aiWhisperer && isMyTurn && !hasLockedIn && (
          <div className="shrink-0 px-4 py-1">
            <SinWhisper
              whisper={aiWhisper}
              isLoading={isWhisperLoading}
              faction={mySin}
            />
          </div>
        )}

        {/* Action bar: a clock (only while it runs), one line saying where
            you are, and the two things you can do. */}
        <div className="shrink-0 relative z-20 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 px-3 py-1.5 board:py-2 min-h-[52px]">
          {isMyTurn && turnTimerActive && !hasLockedIn && turnTimerSeconds > 0 && (
            <div
              className="relative overflow-hidden px-3 py-1 rounded-lg text-lg font-black tabular-nums"
              title="Someone has sealed. When this runs out you seal whatever you have picked."
              style={{
                fontFamily: "var(--font-heading)",
                color: turnTimerSeconds <= 5 ? "oklch(0.80 0.22 30)" : "oklch(0.82 0.12 85)",
                background: turnTimerSeconds <= 5 ? "oklch(0.45 0.25 30 / 0.25)" : "oklch(0.30 0.05 85 / 0.3)",
              }}
            >
              {turnTimerSeconds}s
              <div className="absolute bottom-0 left-0 right-0 h-0.5">
                {/* scaleX, not width: this re-animates every second. */}
                <motion.div
                  className="h-full w-full origin-left"
                  style={{ background: turnTimerSeconds <= 5 ? "oklch(0.70 0.25 30)" : "oklch(0.70 0.15 85)" }}
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: turnTimerSeconds / configuredTimer }}
                  transition={{ duration: 1, ease: "linear" }}
                />
              </div>
            </div>
          )}

          {myPlayer?.isAlive && (
            <p
              className={`text-sm board:text-base text-center ${statusLine.urgent ? "font-bold" : ""}`}
              style={{ fontFamily: "var(--font-body)", color: statusLine.urgent ? "oklch(0.82 0.16 70)" : "oklch(0.8 0.03 80 / 0.6)" }}
            >
              {statusLine.text}
            </p>
          )}

          {isMyTurn && (
            <div className="flex justify-center gap-2 board:gap-3">
              <motion.button
                data-tutorial="lock-in-btn"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                className="relative px-6 board:px-9 py-2.5 rounded-lg text-base board:text-lg font-black uppercase tracking-wider disabled:opacity-50"
                style={{
                  fontFamily: "var(--font-heading)",
                  background: selectedCards.length > 0
                    ? "linear-gradient(135deg, oklch(0.75 0.15 85), oklch(0.65 0.18 70))"
                    : "oklch(0.30 0.04 75)",
                  color: selectedCards.length > 0 ? "oklch(0.10 0.02 70)" : "oklch(0.60 0.05 70)",
                }}
                onClick={handleLockIn}
                disabled={isLockingIn || selectedCards.length === 0}
              >
                {selectedCards.length > 0 && !isLockingIn && (
                  <GlowPulse shadow="0 0 20px oklch(0.75 0.15 85 / 0.4)" min={0.4} />
                )}
                {isLockingIn ? "Sealing…" : "Seal fate"}
              </motion.button>
              <motion.button
                data-tutorial="pass-btn"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                className={`relative px-5 board:px-7 py-2.5 rounded-lg border text-base board:text-lg font-bold uppercase tracking-wide transition-colors ${
                  !canAffordAnyCard && selectedCards.length === 0
                    ? "border-candle/60 text-candle"
                    : "border-white/15 text-muted-foreground hover:text-foreground"
                }`}
                style={{ fontFamily: "var(--font-heading)" }}
                onClick={handlePassLockIn}
                disabled={isLockingIn}
              >
                {!canAffordAnyCard && selectedCards.length === 0 && !isLockingIn && (
                  // Nothing affordable: Abstain is the only move, so it breathes.
                  <GlowPulse shadow="0 0 18px oklch(0.75 0.15 85 / 0.5), inset 0 0 0 1px oklch(0.75 0.15 85 / 0.5)" min={0.3} />
                )}
                Abstain
              </motion.button>
            </div>
          )}
        </div>

        {/* Card Hand — Desktop: full cards, Mobile: compact thumbnails */}
        <div data-tutorial="card-hand" className="relative px-2 md:px-4 pb-4 md:pb-3 shrink-0 overflow-visible">
          {/* Sort controls — docked in the hand row's corner on desktop
              rather than taking a row of their own. */}
          <div className="flex justify-center mb-1 md:mb-0 md:absolute md:left-4 md:bottom-4 md:z-30">
            <HandSorter
              energy={myPlayer?.currentEnergy ?? 0}
              hp={myPlayer?.currentHp ?? 0}
              maxHp={myPlayer?.maxHp ?? 333}
              round={gameState?.currentRound ?? 1}
              isMyTurn={isMyTurn}
              onSortChange={setCardSortMode}
              sortMode={cardSortMode}
            />
          </div>
          {/* Desktop hand — UX: tighter gap, hover-lift for Fitts's Law proximity */}
          {/* Scales with the window (see handZoom). No deck pile here: the
              same pile already sits beside your panel in the arena, and the
              duplicate cost ~150px of hand width. */}
          <div className="hidden board:flex items-end justify-center gap-2 pb-4 pt-6" style={{ zoom: handZoom }}>
            <AnimatePresence>
              {myCards.map((card, i) => (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, y: 80, rotate: -8, scale: 0.85 }}
                  animate={{
                    opacity: 1,
                    y: selectedCards.some(s => s.cardId === card.id) ? -16 : 0,
                    rotate: (i - myCards.length / 2) * 1.5,
                    scale: selectedCards.some(s => s.cardId === card.id) ? 1.05 : 1,
                  }}
                  whileHover={{ y: -24, scale: 1.08, zIndex: 50, transition: { duration: 0.15 } }}
                  exit={{ opacity: 0, y: 60, scale: 0.9, transition: { duration: 0.2 } }}
                  transition={{
                    type: "spring",
                    stiffness: 350,
                    damping: 28,
                    mass: 0.8,
                    delay: i * 0.06,
                  }}
                  style={i > 0 && handOverlap ? { marginLeft: -handOverlap } : undefined}
                  className="flex-shrink-0 relative"
                >
                  <div
                    className="relative"
                    data-card-id={card.id}
                    onMouseEnter={(e) => {
                      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
                      const rect = e.currentTarget.getBoundingClientRect();
                      setHoverPreviewPos({ x: rect.left + rect.width / 2, y: rect.top });
                      hoverTimerRef.current = setTimeout(() => {
                        setHoverPreviewCard(card.id);
                      }, 350);
                    }}
                    onMouseLeave={() => {
                      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
                      setHoverPreviewCard(null);
                    }}
                  >
                    <GameCard
                      card={card}
                      isPlayable={isMyTurn}
                      isSelected={selectedCards.some(s => s.cardId === card.id)}
                      onClick={() => toggleCardSelection(card.id)}
                      playerEnergy={energyRemaining + (selectedCards.some(s => s.cardId === card.id) ? card.cost : 0)}
                    />
                    {selectedCards.findIndex(s => s.cardId === card.id) >= 0 && (
                      <div className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-candle text-background text-xs font-black flex items-center justify-center shadow-lg z-10">
                        {selectedCards.findIndex(s => s.cardId === card.id) + 1}
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* Mobile hand — compact thumbnails */}
          <div className="board:hidden">
            <div className="flex items-end gap-1.5 overflow-x-auto pb-1 scrollbar-thin px-2 pr-4" style={{ WebkitOverflowScrolling: 'touch' }}>
              <AnimatePresence>
                {myCards.map((card, i) => (
                  <motion.div
                    key={card.id}
                    initial={{ opacity: 0, y: 40, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 30, scale: 0.9, transition: { duration: 0.15 } }}
                    transition={{
                      type: "spring",
                      stiffness: 400,
                      damping: 30,
                      delay: i * 0.05,
                    }}
                    className="flex-shrink-0"
                  >
                    <div className="relative">
                      <MobileCardThumbnail
                        card={card}
                        isPlayable={isMyTurn}
                        isSelected={selectedCards.some(s => s.cardId === card.id)}
                        canAfford={energyRemaining + (selectedCards.some(s => s.cardId === card.id) ? card.cost : 0) >= card.cost}
                        onClick={() => {
                          const isSelected = selectedCards.some(s => s.cardId === card.id);
                          const affordable = energyRemaining + (isSelected ? card.cost : 0) >= card.cost;
                          if (isSelected) {
                            // Second tap on selected card → open zoom
                            setMobileZoomCard(card.id);
                          } else if (affordable && isMyTurn) {
                            toggleCardSelection(card.id);
                          } else {
                            // Can't afford or not your turn → open zoom to view details
                            setMobileZoomCard(card.id);
                          }
                        }}
                      />
                      {selectedCards.findIndex(s => s.cardId === card.id) >= 0 && (
                        <div className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-candle text-background text-[11px] font-black flex items-center justify-center shadow-lg z-10">
                          {selectedCards.findIndex(s => s.cardId === card.id) + 1}
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>

          {/* Action buttons moved above card hand */}
        </div>

        {/* Mobile Card Zoom Overlay */}
        {isMobile && mobileZoomCard && (
          <MobileCardZoom
            card={CARD_MAP[mobileZoomCard]}
            isPlayable={isMyTurn && energyRemaining >= (CARD_MAP[mobileZoomCard]?.cost ?? 0)}
            canAfford={energyRemaining >= (CARD_MAP[mobileZoomCard]?.cost ?? 0)}
            onPlay={() => {
              toggleCardSelection(mobileZoomCard);
              setMobileZoomCard(null);
            }}
            onClose={() => setMobileZoomCard(null)}
            canConsume={isMyTurn && turnPhase === "selection" && !hasConsumedThisRound}
            onConsume={async () => {
              if (!gameId || !playerId || !mobileZoomCard) return;
              try {
                const result = await consumeCard(gameId, playerId, mobileZoomCard);
                if (result.success) {
                  setHasConsumedThisRound(true);
                  addMessage(result.message, "action");
                  addToActionFeed(`${myPlayer?.username} banished a card to the void`);
                  soundEngine.play("dark_magic");
                  setMobileZoomCard(null);
                  refetch();
                } else {
                  addMessage(result.message, "info");
                }
              } catch (err: any) {
                addMessage("Even the void rejects this offering.", "info");
              }
            }}
          />
        )}

      {/* Desktop Card Hover Preview — portal-style floating preview */}
      {!isMobile && hoverPreviewCard && CARD_MAP[hoverPreviewCard] && (
        <CardHoverPreview
          card={CARD_MAP[hoverPreviewCard]}
          position={hoverPreviewPos}
          visible={!!hoverPreviewCard}
          canAfford={energyRemaining >= (CARD_MAP[hoverPreviewCard]?.cost ?? 0)}
        />
      )}
      </div>

      {/* Tier 2: Death Sequence */}
    <Suspense fallback={null}>
      <DeathSequence
        show={deathShow}
        playerName={deathPlayerName}
        sin={deathSin}
        lethalBlow={deathLethalBlow}
        killerCardName={deathKillerCard}
        onComplete={() => { setDeathShow(false); setDeathLethalBlow(false); setDeathKillerCard(undefined); }}
      />
    </Suspense>

    {/* Phase 2: GPU Particle Impact VFX */}
    <Suspense fallback={null}>
      <CardImpactVFX
        trigger={impactVfxTrigger}
        sin={impactVfxSin}
        intensity={impactVfxIntensity}
      />
    </Suspense>

    {/* Phase 2: Bloom Overlay for Epic Cards */}
    <Suspense fallback={null}>
      <BloomOverlay
        trigger={bloomTrigger}
        sin={bloomSin}
      />
    </Suspense>

    {/* Phase 3: Sparkle Trail on card selection */}
    <Suspense fallback={null}>
      <SparkleTrail
        active={selectedCards.length > 0}
        sin={(myPlayer?.chosenSin as SinType) || 'wrath'}
      />
    </Suspense>

    {/* Tier 3: Dynamic Music Intensity */}
    <DynamicMusic
      round={gameState.currentRound}
      enabled
      volume={0.12}
    />

    <CompoundBalanceSheet
        activeEffects={gameState.activeEffects}
        players={gameState.players}
        currentRound={gameState.currentRound}
        isOpen={showBalanceSheet}
        onClose={() => setShowBalanceSheet(false)}
      />

    {/* Battle Log Panel */}
    <Suspense fallback={null}>
      <BattleLog
        isOpen={showLog}
        onClose={() => setShowLog(false)}
        logEntries={logEntries}
        players={gameState.players}
        currentRound={gameState.currentRound}
      />
    </Suspense>
    </div>
    </>
  );
}
