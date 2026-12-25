import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Chess } from 'chess.js';
import {
  applyCollapseMove,
  canColorCheckmate,
  COLLAPSE_PLY,
  computeMaterialSummary,
  getCollapseCountdown,
  getTurnFromFen,
  INITIAL_FEN,
} from './game/collapse';
import {
  computeLiveClocks,
  DEFAULT_TIME_CONTROL,
  isUnlimited,
} from './game/timeControl';
import { playSound } from './game/sounds';
import {
  DEFAULT_SETTINGS,
  type GameDoc,
  type GameStatus,
  type GameVariant,
  type GameWinner,
  type PlayerColor,
  type PromotionPiece,
  type TimeControl,
  type UserSettings,
} from './game/types';
import { auth } from './firebase/config';
import {
  claimOnlineTimeout,
  createOnlineGame,
  ensureGuestIdentity,
  getActivePlayerId,
  handleDrawAction,
  isLinkActive,
  isValidGameId,
  joinOnlineGame,
  resignOnlineGame,
  sanitizeName,
  sendPresenceHeartbeat,
  submitOnlineMove,
  subscribeToGame,
  toMillis,
  triggerOnlineRematch,
} from './firebase/gameService';
import { applyBoardThemeToRoot, getBoardTheme } from './game/themes';
import {
  clearMatchHistory,
  loadMatchHistory,
  saveMatchRecord,
  type MatchRecord,
} from './game/history';
import { Sidebar, type NavSection } from './components/Sidebar';
import { HomeView } from './components/HomeView';
import { WaitingRoom } from './components/WaitingRoom';
import { CollapseBoard } from './components/CollapseBoard';
import { PlayerBar } from './components/PlayerBar';
import { GamePanel } from './components/GamePanel';
import { GameOverModal } from './components/GameOverModal';
import { RulesModal } from './components/RulesModal';
import { SettingsModal } from './components/SettingsModal';
import { ThemesModal } from './components/ThemesModal';
import { HistoryModal } from './components/HistoryModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Logo } from './components/Logo';

const SETTINGS_KEY = 'collapse_chess_settings_v1';
const NAME_KEY = 'collapse_chess_name_v1';
const DISCONNECT_THRESHOLD_MS = 15_000;
const HEARTBEAT_INTERVAL_MS = 5_000;

type AppScreen = 'home' | 'local' | 'online';

interface LocalGameState {
  variant: GameVariant;
  fen: string;
  moves: string[];
  fens: string[];
  lastMoveFrom: string;
  lastMoveTo: string;
  ply: number;
  collapsed: boolean;
  status: GameStatus;
  winner: GameWinner;
  reason: string;
  drawOffer: PlayerColor | '';
  timeControl: TimeControl;
  whiteMs: number;
  blackMs: number;
  lastMoveAtMs: number | null;
  removedOnCollapse: number;
}

function createInitialLocalState(
  tc: TimeControl,
  variant: GameVariant = 'collapse',
): LocalGameState {
  return {
    variant,
    fen: INITIAL_FEN,
    moves: [],
    fens: [INITIAL_FEN],
    lastMoveFrom: '',
    lastMoveTo: '',
    ply: 0,
    collapsed: false,
    status: 'active',
    winner: '',
    reason: '',
    drawOffer: '',
    timeControl: tc,
    whiteMs: tc.baseMs,
    blackMs: tc.baseMs,
    lastMoveAtMs: null,
    removedOnCollapse: 0,
  };
}

/**
 * Accepts share links in /game/ID, /?game=ID, or /#/game/ID format so deep
 * links work reliably on any host.
 */
function parseGameIdFromLocation(): string | null {
  const pathMatch = window.location.pathname.match(/^\/game\/([^/]+)\/?$/);
  if (pathMatch) {
    const candidate = decodeURIComponent(pathMatch[1]);
    if (isValidGameId(candidate)) return candidate;
  }

  const params = new URLSearchParams(window.location.search);
  const queryGame = params.get('game');
  if (queryGame && isValidGameId(queryGame)) return queryGame;

  const hashMatch = window.location.hash.match(/^#\/?game\/([^/?]+)/);
  if (hashMatch) {
    const candidate = decodeURIComponent(hashMatch[1]);
    if (isValidGameId(candidate)) return candidate;
  }

  return null;
}

const VALID_BOARD_THEMES = new Set([
  'classic',
  'walnut',
  'slate',
  'chalkboard',
  'tournament',
  'obsidian',
]);
const VALID_COLLAPSE_STYLES = new Set(['chalk', 'quicksand', 'burst', 'classic']);

function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return DEFAULT_SETTINGS;
    }
    return {
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean'
          ? parsed.soundEnabled
          : DEFAULT_SETTINGS.soundEnabled,
      showLegalMoves:
        typeof parsed.showLegalMoves === 'boolean'
          ? parsed.showLegalMoves
          : DEFAULT_SETTINGS.showLegalMoves,
      showCoordinates:
        typeof parsed.showCoordinates === 'boolean'
          ? parsed.showCoordinates
          : DEFAULT_SETTINGS.showCoordinates,
      autoFlipLocal:
        typeof parsed.autoFlipLocal === 'boolean'
          ? parsed.autoFlipLocal
          : DEFAULT_SETTINGS.autoFlipLocal,
      animationsEnabled:
        typeof parsed.animationsEnabled === 'boolean'
          ? parsed.animationsEnabled
          : DEFAULT_SETTINGS.animationsEnabled,
      boardTheme: VALID_BOARD_THEMES.has(parsed.boardTheme)
        ? parsed.boardTheme
        : DEFAULT_SETTINGS.boardTheme,
      collapseStyle: VALID_COLLAPSE_STYLES.has(parsed.collapseStyle)
        ? parsed.collapseStyle
        : DEFAULT_SETTINGS.collapseStyle,
      showBoardFrame:
        typeof parsed.showBoardFrame === 'boolean'
          ? parsed.showBoardFrame
          : DEFAULT_SETTINGS.showBoardFrame,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadSavedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) || '';
  } catch {
    return '';
  }
}

function computePreCollapseSnapshot(prevFen: string, lastSan: string): string {
  try {
    const c = new Chess();
    c.load(prevFen);
    c.move(lastSan);
    return c.fen();
  } catch {
    return prevFen;
  }
}

function CollapseChessApp() {
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [playerName, setPlayerName] = useState<string>(() => loadSavedName());
  const [selectedTimeControl, setSelectedTimeControl] = useState<TimeControl>(DEFAULT_TIME_CONTROL);
  const [selectedVariant, setSelectedVariant] = useState<GameVariant>('collapse');

  const [screen, setScreen] = useState<AppScreen>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return 'local';
    return parseGameIdFromLocation() ? 'online' : 'home';
  });

  const [onlineGameId, setOnlineGameId] = useState<string | null>(() =>
    parseGameIdFromLocation(),
  );
  const [onlineGame, setOnlineGame] = useState<GameDoc | null>(null);
  const [onlineLoading, setOnlineLoading] = useState<boolean>(false);
  const [onlineNotFound, setOnlineNotFound] = useState<boolean>(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  const [localGame, setLocalGame] = useState<LocalGameState>(() =>
    createInitialLocalState(DEFAULT_TIME_CONTROL, 'collapse'),
  );

  // Uses Firebase Auth UID if signed in, otherwise a persistent guest token (no sign-in required)
  const [myPlayerId, setMyPlayerId] = useState<string>(() => getActivePlayerId());
  const [homeError, setHomeError] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);

  const [creatingRoom, setCreatingRoom] = useState(false);
  const [joiningRoom, setJoiningRoom] = useState(false);
  const [rematchPending, setRematchPending] = useState(false);

  const [manualFlip, setManualFlip] = useState(false);
  const [viewPly, setViewPly] = useState<number>(0);
  const [showGameOverModal, setShowGameOverModal] = useState<boolean>(false);

  const [isCollapsing, setIsCollapsing] = useState<boolean>(false);
  const [preCollapseFen, setPreCollapseFen] = useState<string | null>(null);
  const collapseTimerRef = useRef<number | null>(null);

  const [rulesOpen, setRulesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [themesOpen, setThemesOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [matchHistory, setMatchHistory] = useState<MatchRecord[]>(() => loadMatchHistory());
  const recordedFinishKeyRef = useRef<string>('');

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const prevPlyRef = useRef<number>(0);
  const prevStatusRef = useRef<GameStatus>('waiting');
  const timeoutClaimedRef = useRef<boolean>(false);
  const lowTimeWarnedRef = useRef<number>(-1);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
    applyBoardThemeToRoot(getBoardTheme(settings.boardTheme));
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(NAME_KEY, playerName);
    } catch {
      // ignore storage errors
    }
  }, [playerName]);

  // Keep playerId synced with Firebase Auth user
  useEffect(() => {
    if (!auth) return;
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user?.uid) {
        setMyPlayerId(user.uid);
      } else {
        setMyPlayerId('');
      }
    });
    return unsub;
  }, []);

  // Sync browser back/forward navigation
  useEffect(() => {
    const onPop = () => {
      const id = parseGameIdFromLocation();
      if (id) {
        setOnlineGameId(id);
        setScreen('online');
      } else {
        setOnlineGameId(null);
        setOnlineGame(null);
        setOnlineNotFound(false);
        setOnlineError(null);
        setScreen('home');
      }
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, []);

  // Establish an authenticated session first, then subscribe to the Firestore game document
  useEffect(() => {
    if (screen !== 'online' || !onlineGameId) return;
    let cancelled = false;
    let unsub: (() => void) | undefined;

    setOnlineLoading(true);
    setOnlineNotFound(false);
    setOnlineError(null);
    setJoinError(null);
    timeoutClaimedRef.current = false;

    void ensureGuestIdentity()
      .then((uid) => {
        if (cancelled) return;
        setMyPlayerId(uid);
        unsub = subscribeToGame(
          onlineGameId,
          (docData) => {
            setOnlineLoading(false);
            if (!docData) {
              setOnlineGame(null);
              setOnlineNotFound(true);
              return;
            }
            setOnlineNotFound(false);
            setOnlineGame(docData);
          },
          (err) => {
            setOnlineLoading(false);
            setOnlineError(err.message);
          },
        );
      })
      .catch((err) => {
        if (cancelled) return;
        setOnlineLoading(false);
        setOnlineError(
          err instanceof Error ? err.message : 'Unable to establish an online game session.',
        );
      });

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [screen, onlineGameId]);

  // Determine player's seat/role
  const myRole: PlayerColor | 'both' | 'spectator' = useMemo(() => {
    if (screen !== 'online' || !onlineGame) return 'both';
    if (myPlayerId && onlineGame.whiteId === myPlayerId) return 'white';
    if (myPlayerId && onlineGame.blackId === myPlayerId) return 'black';
    return 'spectator';
  }, [screen, onlineGame, myPlayerId]);

  // Automatically navigate both seated players to rematch room once valid rematchId is written
  useEffect(() => {
    if (screen !== 'online' || !onlineGame || !onlineGame.rematchId) return;
    if (onlineGame.rematchId === onlineGameId) return;
    if (!isValidGameId(onlineGame.rematchId)) return;
    if (myRole !== 'white' && myRole !== 'black') return;

    const targetId = onlineGame.rematchId;
    window.history.pushState({}, '', `/game/${targetId}`);
    setOnlineGameId(targetId);
    setRematchPending(false);
    setShowGameOverModal(false);
  }, [screen, onlineGame, onlineGameId, myRole]);

  const activeMode = screen === 'online' ? 'online' : 'local';
  const liveGame = useMemo(() => {
    if (screen === 'online' && onlineGame) {
      return {
        variant: (onlineGame.variant === 'standard' ? 'standard' : 'collapse') as GameVariant,
        fen: onlineGame.fen,
        moves: onlineGame.moves,
        fens: onlineGame.fens,
        lastMoveFrom: onlineGame.lastMoveFrom,
        lastMoveTo: onlineGame.lastMoveTo,
        ply: onlineGame.ply,
        collapsed: onlineGame.collapsed,
        status: onlineGame.status,
        winner: onlineGame.winner,
        reason: onlineGame.reason,
        drawOffer: onlineGame.drawOffer,
        timeControl: onlineGame.timeControl,
        whiteMs: onlineGame.whiteMs,
        blackMs: onlineGame.blackMs,
        lastMoveAtMs: toMillis(onlineGame.lastMoveAt),
        removedOnCollapse: onlineGame.removedOnCollapse,
        whiteName: onlineGame.whiteName || 'White',
        blackName: onlineGame.blackName || 'Black',
      };
    }
    return {
      ...localGame,
      whiteName: sanitizeName(playerName || 'White'),
      blackName: 'Player 2',
    };
  }, [screen, onlineGame, localGame, playerName]);

  // Heartbeat presence sender (seated players while game is live)
  useEffect(() => {
    if (screen !== 'online' || !onlineGameId || !onlineGame) return;
    if (myRole !== 'white' && myRole !== 'black') return;
    if (onlineGame.status === 'finished' || !isLinkActive(onlineGame)) return;

    void sendPresenceHeartbeat(onlineGameId, myRole);
    const id = window.setInterval(() => {
      void sendPresenceHeartbeat(onlineGameId, myRole);
    }, HEARTBEAT_INTERVAL_MS);

    return () => window.clearInterval(id);
  }, [screen, onlineGameId, onlineGame?.status, onlineGame?.linkActive, myRole]);

  // Live clock tick (100ms precision)
  useEffect(() => {
    if (screen === 'home') return;
    if (liveGame.status !== 'active' || isUnlimited(liveGame.timeControl) || liveGame.ply < 1) {
      return;
    }
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 100);
    return () => window.clearInterval(id);
  }, [screen, liveGame.status, liveGame.timeControl, liveGame.ply]);

  // Disconnect check timer (1s)
  useEffect(() => {
    if (screen !== 'online' || !onlineGame || onlineGame.status !== 'active') return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [screen, onlineGame?.status]);

  const liveTurn = getTurnFromFen(liveGame.fen);
  const clocks = useMemo(
    () =>
      computeLiveClocks({
        whiteMs: liveGame.whiteMs,
        blackMs: liveGame.blackMs,
        turn: liveTurn,
        ply: liveGame.ply,
        status: liveGame.status,
        lastMoveAtMs: liveGame.lastMoveAtMs,
        nowMs,
        timeControl: liveGame.timeControl,
      }),
    [
      liveGame.whiteMs,
      liveGame.blackMs,
      liveTurn,
      liveGame.ply,
      liveGame.status,
      liveGame.lastMoveAtMs,
      nowMs,
      liveGame.timeControl,
    ],
  );

  // Trigger timeout claim / local flag fall
  useEffect(() => {
    if (screen === 'home' || liveGame.status !== 'active' || !clocks.timedOutColor) return;
    if (screen === 'local') {
      const oppColor = clocks.timedOutColor === 'white' ? 'b' : 'w';
      const canMate = canColorCheckmate(liveGame.fen, oppColor);
      setLocalGame((prev) => ({
        ...prev,
        whiteMs: clocks.whiteMs,
        blackMs: clocks.blackMs,
        status: 'finished',
        winner: canMate ? (clocks.timedOutColor === 'white' ? 'black' : 'white') : 'draw',
        reason: canMate
          ? `${clocks.timedOutColor === 'white' ? 'White' : 'Black'} ran out of time`
          : 'Timeout vs insufficient material',
        drawOffer: '',
      }));
      playSound('gameOver', settings.soundEnabled);
    } else if (screen === 'online' && onlineGameId && !timeoutClaimedRef.current) {
      timeoutClaimedRef.current = true;
      void claimOnlineTimeout(onlineGameId).finally(() => {
        window.setTimeout(() => {
          timeoutClaimedRef.current = false;
        }, 2000);
      });
    }
  }, [
    screen,
    clocks.timedOutColor,
    clocks.whiteMs,
    clocks.blackMs,
    liveGame.status,
    liveGame.fen,
    onlineGameId,
    settings.soundEnabled,
  ]);

  // Low-time warning chime
  useEffect(() => {
    if (screen === 'home' || liveGame.status !== 'active' || isUnlimited(liveGame.timeControl)) return;
    const activeMs = liveTurn === 'w' ? clocks.whiteMs : clocks.blackMs;
    if (activeMs > 0 && activeMs < 10_000 && lowTimeWarnedRef.current !== liveGame.ply) {
      lowTimeWarnedRef.current = liveGame.ply;
      playSound('lowTime', settings.soundEnabled);
    }
  }, [
    screen,
    liveGame.status,
    liveGame.timeControl,
    liveGame.ply,
    liveTurn,
    clocks.whiteMs,
    clocks.blackMs,
    settings.soundEnabled,
  ]);

  // Opponent disconnect detection (> 15s without heartbeat)
  const opponentDisconnected = useMemo(() => {
    if (screen !== 'online' || !onlineGame || onlineGame.status !== 'active') return false;
    if (myRole !== 'white' && myRole !== 'black') return false;
    const oppSeen =
      myRole === 'white' ? toMillis(onlineGame.blackLastSeen) : toMillis(onlineGame.whiteLastSeen);
    if (!oppSeen) return false;
    return nowMs - oppSeen > DISCONNECT_THRESHOLD_MS;
  }, [screen, onlineGame, myRole, nowMs]);

  const triggerCollapseAnimation = useCallback(
    (snapshotFen: string) => {
      if (collapseTimerRef.current) window.clearTimeout(collapseTimerRef.current);
      if (!settings.animationsEnabled) {
        setIsCollapsing(false);
        setPreCollapseFen(null);
        return;
      }
      setPreCollapseFen(snapshotFen);
      setIsCollapsing(true);
      playSound('collapse', settings.soundEnabled);
      const durationMs = settings.collapseStyle === 'chalk' ? 2150 : 1550;
      collapseTimerRef.current = window.setTimeout(() => {
        setIsCollapsing(false);
        setPreCollapseFen(null);
        collapseTimerRef.current = null;
      }, durationMs);
    },
    [settings.animationsEnabled, settings.soundEnabled, settings.collapseStyle],
  );

  useEffect(() => {
    return () => {
      if (collapseTimerRef.current) window.clearTimeout(collapseTimerRef.current);
    };
  }, []);

  // Track ply & status transitions
  useEffect(() => {
    if (screen === 'home') {
      prevPlyRef.current = 0;
      prevStatusRef.current = 'waiting';
      setShowGameOverModal(false);
      return;
    }

    const prevPly = prevPlyRef.current;
    const nextPly = liveGame.ply;

    if (nextPly !== prevPly) {
      setViewPly(nextPly);

      if (nextPly > prevPly && prevPly >= 0) {
        if (
          liveGame.variant !== 'standard' &&
          nextPly === COLLAPSE_PLY &&
          liveGame.collapsed &&
          prevPly === COLLAPSE_PLY - 1
        ) {
          const prevFen = liveGame.fens[COLLAPSE_PLY - 1] || liveGame.fen;
          const lastSan = liveGame.moves[COLLAPSE_PLY - 1] || '';
          const preSnap = computePreCollapseSnapshot(prevFen, lastSan);
          triggerCollapseAnimation(preSnap);
        } else if (screen === 'online' && nextPly > prevPly) {
          const lastSan = liveGame.moves[nextPly - 1] || '';
          if (lastSan.includes('#') || lastSan.includes('+')) {
            playSound('check', settings.soundEnabled);
          } else if (lastSan.includes('=')) {
            playSound('promote', settings.soundEnabled);
          } else if (lastSan.includes('x')) {
            playSound('capture', settings.soundEnabled);
          } else {
            playSound('move', settings.soundEnabled);
          }
        }
      }
      prevPlyRef.current = nextPly;
    }

    if (prevStatusRef.current !== 'active' && liveGame.status === 'active') {
      playSound('gameStart', settings.soundEnabled);
      setShowGameOverModal(false);
    }

    if (prevStatusRef.current !== 'finished' && liveGame.status === 'finished') {
      const finishKey =
        screen === 'online' && onlineGameId
          ? `online_${onlineGameId}_${liveGame.ply}`
          : `local_${liveGame.moves.join(',')}_${liveGame.reason}`;
      if (recordedFinishKeyRef.current !== finishKey && (myRole === 'white' || myRole === 'black' || myRole === 'both')) {
        recordedFinishKeyRef.current = finishKey;
        const nextHistory = saveMatchRecord({
          id: `${finishKey}_${Date.now()}`,
          mode: screen === 'online' ? 'online' : 'local',
          variant: liveGame.variant,
          whiteName: liveGame.whiteName,
          blackName: liveGame.blackName,
          winner: liveGame.winner,
          myColor: myRole,
          reason: liveGame.reason || 'Match completed',
          timeControlLabel: liveGame.timeControl.label,
          ply: liveGame.ply,
          removedOnCollapse: liveGame.removedOnCollapse,
          finishedAtMs: Date.now(),
        });
        setMatchHistory(nextHistory);
      }

      const animMs = settings.collapseStyle === 'chalk' ? 2220 : 1620;
      const delayMs =
        liveGame.variant !== 'standard' &&
        liveGame.ply === COLLAPSE_PLY &&
        liveGame.collapsed &&
        settings.animationsEnabled
          ? animMs
          : 320;
      window.setTimeout(() => {
        setShowGameOverModal(true);
        playSound('gameOver', settings.soundEnabled);
      }, delayMs);
    }

    prevStatusRef.current = liveGame.status;
  }, [
    screen,
    onlineGameId,
    myRole,
    liveGame.variant,
    liveGame.whiteName,
    liveGame.blackName,
    liveGame.winner,
    liveGame.reason,
    liveGame.timeControl.label,
    liveGame.removedOnCollapse,
    liveGame.ply,
    liveGame.collapsed,
    liveGame.status,
    liveGame.fens,
    liveGame.moves,
    liveGame.fen,
    settings.soundEnabled,
    settings.animationsEnabled,
    settings.collapseStyle,
    triggerCollapseAnimation,
  ]);

  useEffect(() => {
    if (screen === 'home') {
      document.body.dataset.state = 'title';
    } else if (liveGame.status === 'finished') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [screen, liveGame.status]);

  useEffect(() => {
    if (screen === 'home') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft') {
        setViewPly((p) => Math.max(0, p - 1));
      } else if (e.key === 'ArrowRight') {
        setViewPly((p) => Math.min(liveGame.ply, p + 1));
      } else if (e.key === 'Home') {
        setViewPly(0);
      } else if (e.key === 'End') {
        setViewPly(liveGame.ply);
      } else if (e.key.toLowerCase() === 'f') {
        setManualFlip((f) => !f);
      } else if (e.key.toLowerCase() === 'm') {
        setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, liveGame.ply]);

  const isViewingLive = viewPly === liveGame.ply;
  const displayedFen = liveGame.fens[Math.min(viewPly, liveGame.fens.length - 1)] || liveGame.fen;
  const displayedCollapsed =
    liveGame.variant !== 'standard' && viewPly >= COLLAPSE_PLY ? liveGame.collapsed : false;
  const displayedLastFrom = isViewingLive ? liveGame.lastMoveFrom : '';
  const displayedLastTo = isViewingLive ? liveGame.lastMoveTo : '';

  const countdown = useMemo(
    () => getCollapseCountdown(viewPly, displayedCollapsed, liveGame.variant),
    [viewPly, displayedCollapsed, liveGame.variant],
  );

  const material = useMemo(
    () => computeMaterialSummary(liveGame.fens, viewPly, liveGame.variant),
    [liveGame.fens, viewPly, liveGame.variant],
  );

  const baseOrientation: PlayerColor =
    screen === 'online'
      ? myRole === 'black'
        ? 'black'
        : 'white'
      : settings.autoFlipLocal && liveTurn === 'b'
        ? 'black'
        : 'white';

  const orientation: PlayerColor = manualFlip
    ? baseOrientation === 'white'
      ? 'black'
      : 'white'
    : baseOrientation;

  const topColor: PlayerColor = orientation === 'white' ? 'black' : 'white';
  const bottomColor: PlayerColor = orientation;

  const handleStartLocal = (variantOverride?: GameVariant) => {
    const nextVariant = variantOverride ?? selectedVariant;
    setHomeError(null);
    setJoinError(null);
    setLocalGame(createInitialLocalState(selectedTimeControl, nextVariant));
    setViewPly(0);
    setManualFlip(false);
    setShowGameOverModal(false);
    setIsCollapsing(false);
    setPreCollapseFen(null);
    lowTimeWarnedRef.current = -1;
    prevPlyRef.current = 0;
    prevStatusRef.current = 'active';
    window.history.pushState({}, '', '/');
    setOnlineGameId(null);
    setOnlineGame(null);
    setScreen('local');
    playSound('gameStart', settings.soundEnabled);
  };

  const handlePlayFriend = async () => {
    setCreatingRoom(true);
    setHomeError(null);
    try {
      const { gameId, playerId } = await createOnlineGame(
        playerName,
        selectedTimeControl,
        undefined,
        selectedVariant,
      );
      setMyPlayerId(playerId);
      window.history.pushState({}, '', `/game/${gameId}`);
      setOnlineGameId(gameId);
      setViewPly(0);
      setManualFlip(false);
      setShowGameOverModal(false);
      prevPlyRef.current = 0;
      prevStatusRef.current = 'waiting';
      setScreen('online');
    } catch (err) {
      setHomeError(err instanceof Error ? err.message : 'Unable to create online game.');
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleJoinOnline = async () => {
    if (!onlineGameId) return;
    setJoiningRoom(true);
    setJoinError(null);
    try {
      const playerId = await ensureGuestIdentity();
      setMyPlayerId(playerId);
      const outcome = await joinOnlineGame(onlineGameId, playerName);
      if (outcome === 'expired') {
        setJoinError('This game link has expired because the match is already over.');
      }
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Could not join game.');
    } finally {
      setJoiningRoom(false);
    }
  };

  const handleMove = async (from: string, to: string, promotion?: PromotionPiece) => {
    if (!isViewingLive || liveGame.status !== 'active' || isCollapsing) return;

    if (screen === 'local') {
      const res = applyCollapseMove({
        fen: localGame.fen,
        ply: localGame.ply,
        collapsed: localGame.collapsed,
        from,
        to,
        promotion,
        variant: localGame.variant,
      });
      if (!res.valid) return;

      const now = Date.now();
      let nextWhiteMs = localGame.whiteMs;
      let nextBlackMs = localGame.blackMs;
      const wasWhite = getTurnFromFen(localGame.fen) === 'w';
      if (!isUnlimited(localGame.timeControl) && localGame.ply >= 1 && localGame.lastMoveAtMs !== null) {
        const elapsed = Math.max(0, now - localGame.lastMoveAtMs);
        if (wasWhite) {
          nextWhiteMs = Math.max(0, localGame.whiteMs - elapsed) + localGame.timeControl.incrementMs;
        } else {
          nextBlackMs = Math.max(0, localGame.blackMs - elapsed) + localGame.timeControl.incrementMs;
        }
      }

      if (!res.justCollapsed) {
        if (res.isCheck) playSound('check', settings.soundEnabled);
        else if (res.isPromotion) playSound('promote', settings.soundEnabled);
        else if (res.isCapture) playSound('capture', settings.soundEnabled);
        else playSound('move', settings.soundEnabled);
      } else {
        const preSnap = computePreCollapseSnapshot(localGame.fen, res.san);
        triggerCollapseAnimation(preSnap);
      }

      setLocalGame((prev) => ({
        ...prev,
        fen: res.fen,
        moves: [...prev.moves, res.san],
        fens: [...prev.fens, res.fen],
        lastMoveFrom: res.from,
        lastMoveTo: res.to,
        ply: res.ply,
        collapsed: res.collapsed,
        removedOnCollapse: res.justCollapsed ? res.removedOnCollapse : prev.removedOnCollapse,
        status: res.status,
        winner: res.winner,
        reason: res.reason,
        drawOffer: '',
        whiteMs: nextWhiteMs,
        blackMs: nextBlackMs,
        lastMoveAtMs: now,
      }));
      setNowMs(now);
      setViewPly(res.ply);
      return;
    }

    if (screen === 'online' && onlineGameId) {
      await submitOnlineMove({ gameId: onlineGameId, playerId: myPlayerId, from, to, promotion });
    }
  };

  const handleResign = () => {
    if (screen === 'local') {
      const loser: PlayerColor = liveTurn === 'w' ? 'white' : 'black';
      const winner: PlayerColor = loser === 'white' ? 'black' : 'white';
      setLocalGame((prev) => ({
        ...prev,
        status: 'finished',
        winner,
        reason: `${loser === 'white' ? 'White' : 'Black'} resigned`,
        drawOffer: '',
      }));
    } else if (screen === 'online' && onlineGameId && (myRole === 'white' || myRole === 'black')) {
      void resignOnlineGame(onlineGameId, myRole);
    }
  };

  const handleDraw = (action: 'offer' | 'accept' | 'decline') => {
    if (screen === 'local') {
      setLocalGame((prev) => ({
        ...prev,
        status: 'finished',
        winner: 'draw',
        reason: 'Draw by agreement',
        drawOffer: '',
      }));
    } else if (screen === 'online' && onlineGameId && (myRole === 'white' || myRole === 'black')) {
      void handleDrawAction(onlineGameId, action, myRole);
    }
  };

  const handleRematch = async () => {
    if (screen === 'local') {
      handleStartLocal(localGame.variant);
      return;
    }
    if (screen === 'online' && onlineGameId && onlineGame && (myRole === 'white' || myRole === 'black')) {
      if (onlineGame.rematchId && isValidGameId(onlineGame.rematchId)) {
        window.history.pushState({}, '', `/game/${onlineGame.rematchId}`);
        setOnlineGameId(onlineGame.rematchId);
        setShowGameOverModal(false);
        return;
      }
      setRematchPending(true);
      try {
        const newId = await triggerOnlineRematch(
          onlineGameId,
          myRole,
          playerName,
          onlineGame.timeControl,
          onlineGame.variant === 'standard' ? 'standard' : 'collapse',
        );
        if (newId) {
          window.history.pushState({}, '', `/game/${newId}`);
          setOnlineGameId(newId);
          setShowGameOverModal(false);
        }
      } finally {
        setRematchPending(false);
      }
    }
  };

  const handleUndoLocal = () => {
    if (screen !== 'local' || localGame.status !== 'active' || localGame.ply <= 0 || isCollapsing) {
      return;
    }
    setLocalGame((prev) => {
      if (prev.ply <= 0 || prev.fens.length < 2) return prev;
      const nextPly = prev.ply - 1;
      const nextFens = prev.fens.slice(0, -1);
      const nextMoves = prev.moves.slice(0, -1);
      const nextCollapsed =
        prev.variant === 'standard' ? false : nextPly >= COLLAPSE_PLY ? prev.collapsed : false;
      prevPlyRef.current = nextPly;
      return {
        ...prev,
        fen: nextFens[nextFens.length - 1],
        fens: nextFens,
        moves: nextMoves,
        ply: nextPly,
        collapsed: nextCollapsed,
        lastMoveFrom: '',
        lastMoveTo: '',
        drawOffer: '',
        removedOnCollapse: nextCollapsed ? prev.removedOnCollapse : 0,
      };
    });
    setViewPly((p) => Math.max(0, p - 1));
  };

  const handleGoHome = () => {
    window.history.pushState({}, '', '/');
    setOnlineGameId(null);
    setOnlineGame(null);
    setOnlineNotFound(false);
    setOnlineError(null);
    setShowGameOverModal(false);
    setHomeError(null);
    setJoinError(null);
    recordedFinishKeyRef.current = '';
    setScreen('home');
  };

  const handleNavSelect = (section: NavSection) => {
    if (section === 'rules') setRulesOpen(true);
    else if (section === 'settings') setSettingsOpen(true);
    else if (section === 'themes') setThemesOpen(true);
    else if (section === 'history') setHistoryOpen(true);
    else if (screen !== 'home') {
      handleGoHome();
    }
  };

  const allowedMoveColor: 'w' | 'b' | 'both' | 'none' =
    !isViewingLive || liveGame.status !== 'active'
      ? 'none'
      : screen === 'local'
        ? 'both'
        : myRole === 'white'
          ? 'w'
          : myRole === 'black'
            ? 'b'
            : 'none';

  const turnLabel =
    liveTurn === 'w'
      ? myRole === 'white'
        ? 'Your turn (White)'
        : 'White to move'
      : myRole === 'black'
        ? 'Your turn (Black)'
        : 'Black to move';

  const renderPlayerBarFor = (color: PlayerColor) => {
    const isWhite = color === 'white';
    const isDisconnected =
      screen === 'online' &&
      opponentDisconnected &&
      ((myRole === 'white' && color === 'black') || (myRole === 'black' && color === 'white'));

    return (
      <PlayerBar
        name={isWhite ? liveGame.whiteName : liveGame.blackName}
        color={color}
        isTurn={liveGame.status === 'active' && (isWhite ? liveTurn === 'w' : liveTurn === 'b')}
        clockMs={isWhite ? clocks.whiteMs : clocks.blackMs}
        isUnlimited={isUnlimited(liveGame.timeControl)}
        capturedPieces={isWhite ? material.capturedByWhite : material.capturedByBlack}
        materialAdvantage={isWhite ? material.advantage : -material.advantage}
        disconnected={isDisconnected}
        isYou={screen === 'online' && myRole === color}
      />
    );
  };

  const renderMainContent = () => {
    if (screen === 'home') {
      return (
        <HomeView
          playerName={playerName}
          onNameChange={setPlayerName}
          variant={selectedVariant}
          onVariantChange={setSelectedVariant}
          timeControl={selectedTimeControl}
          onTimeControlChange={setSelectedTimeControl}
          settings={settings}
          onSettingsChange={setSettings}
          history={matchHistory}
          creating={creatingRoom}
          errorMessage={homeError}
          onPlayFriend={handlePlayFriend}
          onPlayLocal={() => handleStartLocal()}
          onOpenRules={() => setRulesOpen(true)}
          onOpenThemes={() => setThemesOpen(true)}
          onOpenHistory={() => setHistoryOpen(true)}
        />
      );
    }

    if (screen === 'online') {
      if (onlineLoading || (!onlineGame && !onlineNotFound && !onlineError)) {
        return (
          <div className="flex-1 flex items-center justify-center p-12 text-[#B8B5AE] font-bold">
            Connecting to game {onlineGameId}...
          </div>
        );
      }

      if (onlineNotFound || onlineError || !onlineGame) {
        return (
          <div className="w-full max-w-md mx-auto px-4 py-12">
            <div className="bg-[#262522] rounded-lg border border-white/[0.08] p-6 text-center space-y-4">
              <h1 className="text-xl font-extrabold text-white">
                {onlineNotFound ? 'Game not found' : 'Could not load game'}
              </h1>
              <p className="text-sm text-[#B8B5AE]">
                {onlineNotFound
                  ? `No game room exists with code "${onlineGameId}".`
                  : onlineError || 'Please check the share link and try again.'}
              </p>
              <button
                type="button"
                onClick={handleGoHome}
                className="btn-primary px-6 py-2.5 text-sm cursor-pointer"
              >
                Back to Home
              </button>
            </div>
          </div>
        );
      }

      // Inactivate link for new/unseated visitors once the game is finished
      const linkClosed = onlineGame.status === 'finished' || !isLinkActive(onlineGame);
      if (linkClosed && myRole === 'spectator') {
        return (
          <div className="w-full max-w-md mx-auto px-4 py-12">
            <div className="bg-[#262522] rounded-lg border border-white/[0.08] p-6 text-center space-y-4 shadow-2xl">
              <h1 className="text-2xl font-extrabold text-white">This game link has expired</h1>
              <p className="text-sm text-[#B8B5AE] leading-relaxed">
                This match is over and the invite link is no longer active. Start a new game to play
                a friend.
              </p>
              <button
                type="button"
                onClick={handleGoHome}
                className="btn-primary px-6 py-3 text-sm cursor-pointer"
              >
                Start a new game
              </button>
            </div>
          </div>
        );
      }

      if (onlineGame.status === 'waiting') {
        const isCreator = myPlayerId === onlineGame.creatorId;
        return (
          <WaitingRoom
            gameId={onlineGameId!}
            game={onlineGame}
            isCreator={isCreator}
            playerName={playerName}
            onNameChange={setPlayerName}
            joining={joiningRoom}
            errorMessage={joinError}
            onJoin={handleJoinOnline}
            onCancel={handleGoHome}
          />
        );
      }
    }

    return (
      <div className="w-full max-w-[1180px] mx-auto px-2 sm:px-4 md:px-6 py-2 sm:py-4 md:py-5">
        <div className="flex md:hidden items-center justify-between px-1 pb-2">
          <button type="button" onClick={handleGoHome} aria-label="Home">
            <Logo compact />
          </button>
          <span className="text-xs font-extrabold text-[#C2BFB9] tabular-nums">
            {countdown.headline} · {countdown.subline}
          </span>
        </div>

        <div className="flex flex-col md:flex-row items-stretch justify-center gap-4 lg:gap-6">
          <div className="w-full md:flex-1 md:max-w-[min(680px,calc(100vh-148px))] mx-auto md:mx-0 flex flex-col">
            {renderPlayerBarFor(topColor)}

            <CollapseBoard
              fen={displayedFen}
              collapsed={displayedCollapsed}
              isCollapsing={isCollapsing}
              preCollapseFen={preCollapseFen}
              orientation={orientation}
              lastMoveFrom={displayedLastFrom}
              lastMoveTo={displayedLastTo}
              showLegalMoves={settings.showLegalMoves}
              showCoordinates={settings.showCoordinates}
              boardThemeId={settings.boardTheme}
              collapseStyle={settings.collapseStyle}
              showBoardFrame={settings.showBoardFrame}
              interactive={isViewingLive && liveGame.status === 'active' && !isCollapsing}
              allowedColor={allowedMoveColor}
              onMove={handleMove}
              overlay={
                showGameOverModal && liveGame.status === 'finished' ? (
                  <GameOverModal
                    winner={liveGame.winner}
                    reason={liveGame.reason}
                    ply={liveGame.ply}
                    removedOnCollapse={liveGame.removedOnCollapse}
                    timeControlLabel={liveGame.timeControl.label}
                    variant={liveGame.variant}
                    rematchPending={rematchPending}
                    opponentOfferedRematch={
                      Boolean(onlineGame?.rematchId) && myRole !== 'spectator'
                    }
                    isSpectator={myRole === 'spectator'}
                    isOnline={screen === 'online'}
                    onRematch={handleRematch}
                    onNewGame={handleGoHome}
                    onReview={() => setShowGameOverModal(false)}
                  />
                ) : null
              }
            />

            {renderPlayerBarFor(bottomColor)}
          </div>

          <GamePanel
            mode={activeMode}
            variant={liveGame.variant}
            gameId={screen === 'online' ? onlineGameId || undefined : undefined}
            status={liveGame.status}
            turnLabel={turnLabel}
            countdown={countdown}
            opponentDisconnected={opponentDisconnected}
            moves={liveGame.moves}
            viewPly={viewPly}
            livePly={liveGame.ply}
            myColor={myRole}
            drawOffer={liveGame.drawOffer}
            timeControlLabel={liveGame.timeControl.label}
            whiteName={liveGame.whiteName}
            blackName={liveGame.blackName}
            winner={liveGame.winner}
            reason={liveGame.reason}
            soundEnabled={settings.soundEnabled}
            canUndo={screen === 'local' && localGame.status === 'active' && localGame.ply > 0 && !isCollapsing}
            onSelectPly={setViewPly}
            onFlipBoard={() => setManualFlip((f) => !f)}
            onToggleSound={() => setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }))}
            onUndo={handleUndoLocal}
            onResign={handleResign}
            onDrawAction={handleDraw}
            onNewGame={handleGoHome}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row game-table-surface text-[#EDEDED] pb-16 md:pb-0">
      <Sidebar
        active={
          rulesOpen
            ? 'rules'
            : settingsOpen
              ? 'settings'
              : themesOpen
                ? 'themes'
                : historyOpen
                  ? 'history'
                  : 'play'
        }
        onSelect={handleNavSelect}
        onGoHome={handleGoHome}
      />

      <main className="flex-1 min-w-0 flex flex-col justify-center">
        {renderMainContent()}
      </main>

      {rulesOpen && <RulesModal onClose={() => setRulesOpen(false)} />}
      {themesOpen && (
        <ThemesModal
          settings={settings}
          onChange={setSettings}
          onPreviewCollapse={
            screen !== 'home' && liveGame.variant !== 'standard'
              ? () => triggerCollapseAnimation(displayedFen)
              : undefined
          }
          onClose={() => setThemesOpen(false)}
        />
      )}
      {historyOpen && (
        <HistoryModal
          history={matchHistory}
          onClear={() => {
            clearMatchHistory();
            setMatchHistory([]);
          }}
          onClose={() => setHistoryOpen(false)}
        />
      )}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={setSettings}
          onOpenThemes={() => setThemesOpen(true)}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CollapseChessApp />
    </ErrorBoundary>
  );
}
