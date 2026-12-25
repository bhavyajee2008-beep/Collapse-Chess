import {
  GoogleAuthProvider,
  signInAnonymously,
  signInWithPopup,
  User,
} from 'firebase/auth';
import {
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from './config';
import {
  applyCollapseMove,
  canColorCheckmate,
  getTurnFromFen,
  INITIAL_FEN,
} from '../game/collapse';
import { isUnlimited } from '../game/timeControl';
import type {
  GameDoc,
  GameVariant,
  PlayerColor,
  PromotionPiece,
  TimeControl,
} from '../game/types';

export const GAME_ID_LENGTH = 10;
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function sanitizeName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 32);
  return cleaned || 'Guest';
}

function getCryptoRandomInt(maxExclusive: number): number {
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  let value = 0;
  do {
    crypto.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return value % maxExclusive;
}

export function generateGameId(): string {
  let id = '';
  for (let i = 0; i < GAME_ID_LENGTH; i++) {
    id += ROOM_CHARS[getCryptoRandomInt(ROOM_CHARS.length)];
  }
  return id;
}

export function isValidGameId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{4,24}$/.test(id);
}

function requireFirebaseServices() {
  if (!isFirebaseConfigured || !db || !auth) {
    throw new Error(
      'Online multiplayer is not configured. Set VITE_FIREBASE_* variables in .env.local or use Local 2-Player mode.',
    );
  }
  return { db, auth };
}

export function getActivePlayerId(): string {
  return auth?.currentUser?.uid || '';
}

export function isPrivatePreviewHost(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hostname.startsWith('ais-dev-');
}

export function getShareUrl(gameId: string): string {
  return `${window.location.origin}/game/${gameId}`;
}

export interface AuthErrorState {
  code: string;
  needsAnonymousSetup: boolean;
  message: string;
}

let pendingAnonSignIn: Promise<string> | null = null;

/**
 * Ensures the visitor has a verified Firebase Auth session (reusing an existing
 * Google/Anonymous user or signing in anonymously) so Firestore security rules
 * can cryptographically enforce seat ownership and turn order.
 */
export async function ensureGuestIdentity(): Promise<string> {
  const { auth: firebaseAuth } = requireFirebaseServices();
  if (firebaseAuth.currentUser) {
    return firebaseAuth.currentUser.uid;
  }
  if (!pendingAnonSignIn) {
    pendingAnonSignIn = signInAnonymously(firebaseAuth)
      .then((cred) => cred.user.uid)
      .catch((err) => {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
          throw new Error(
            'Anonymous authentication is disabled in Firebase. Enable Anonymous sign-in in Firebase Console to play online.',
          );
        }
        throw new Error('Could not establish an authenticated game session. Please try again.');
      })
      .finally(() => {
        pendingAnonSignIn = null;
      });
  }
  return pendingAnonSignIn;
}

export async function signInWithGooglePopup(): Promise<User> {
  const { auth: firebaseAuth } = requireFirebaseServices();
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(firebaseAuth, provider);
  return cred.user;
}

export function toMillis(ts: unknown): number | null {
  if (!ts) return null;
  if (ts instanceof Timestamp) return ts.toMillis();
  if (
    typeof ts === 'object' &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'number') return ts;
  return null;
}

export function isLinkActive(game: GameDoc): boolean {
  if (game.status === 'finished') return false;
  if (typeof game.linkActive === 'boolean') return game.linkActive;
  return true;
}

export async function createOnlineGame(
  playerName: string,
  timeControl: TimeControl,
  forcedCreatorColor?: PlayerColor,
  variant: GameVariant = 'collapse',
): Promise<{ gameId: string; color: PlayerColor; playerId: string }> {
  const { db: firestoreDb } = requireFirebaseServices();
  const playerId = await ensureGuestIdentity();
  const gameId = generateGameId();
  const color: PlayerColor =
    forcedCreatorColor ?? (getCryptoRandomInt(2) === 0 ? 'white' : 'black');
  const safeName = sanitizeName(playerName);
  const path = `games/${gameId}`;

  const docData: GameDoc = {
    creatorId: playerId,
    creatorColor: color,
    whiteId: color === 'white' ? playerId : '',
    blackId: color === 'black' ? playerId : '',
    whiteName: color === 'white' ? safeName : '',
    blackName: color === 'black' ? safeName : '',
    fen: INITIAL_FEN,
    moves: [],
    fens: [INITIAL_FEN],
    lastMoveFrom: '',
    lastMoveTo: '',
    ply: 0,
    collapsed: false,
    status: 'waiting',
    linkActive: true,
    winner: '',
    reason: '',
    drawOffer: '',
    timeControl: {
      baseMs: Math.max(0, Math.round(timeControl.baseMs)),
      incrementMs: Math.max(0, Math.round(timeControl.incrementMs)),
      label: timeControl.label.slice(0, 24),
    },
    whiteMs: Math.max(0, Math.round(timeControl.baseMs)),
    blackMs: Math.max(0, Math.round(timeControl.baseMs)),
    lastMoveAt: serverTimestamp(),
    whiteLastSeen: serverTimestamp(),
    blackLastSeen: serverTimestamp(),
    rematchId: '',
    rematchOffer: '',
    removedOnCollapse: 0,
    variant,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(firestoreDb, 'games', gameId), docData);
    return { gameId, color, playerId };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function joinOnlineGame(
  gameId: string,
  playerName: string,
): Promise<PlayerColor | 'spectator' | 'expired'> {
  if (!isValidGameId(gameId)) throw new Error('Invalid game ID.');
  const { db: firestoreDb } = requireFirebaseServices();
  const playerId = await ensureGuestIdentity();
  const safeName = sanitizeName(playerName);
  const ref = doc(firestoreDb, 'games', gameId);
  const path = `games/${gameId}`;

  try {
    return await runTransaction(firestoreDb, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Game not found.');
      const data = snap.data() as GameDoc;

      if (data.whiteId === playerId) return 'white';
      if (data.blackId === playerId) return 'black';
      if (!isLinkActive(data)) return 'expired';
      if (data.status !== 'waiting') return 'spectator';

      if (data.whiteId === '') {
        tx.update(ref, {
          whiteId: playerId,
          whiteName: safeName,
          status: 'active',
          linkActive: true,
          whiteLastSeen: serverTimestamp(),
          lastMoveAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return 'white';
      }

      if (data.blackId === '') {
        tx.update(ref, {
          blackId: playerId,
          blackName: safeName,
          status: 'active',
          linkActive: true,
          blackLastSeen: serverTimestamp(),
          lastMoveAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return 'black';
      }

      return 'spectator';
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'Game not found.') throw err;
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function submitOnlineMove(params: {
  gameId: string;
  playerId: string;
  from: string;
  to: string;
  promotion?: PromotionPiece;
}): Promise<{ valid: boolean; error?: string }> {
  const { gameId, from, to, promotion = 'q' } = params;
  if (!isValidGameId(gameId)) return { valid: false, error: 'Invalid game ID.' };
  const { db: firestoreDb } = requireFirebaseServices();
  const playerId = await ensureGuestIdentity();
  const ref = doc(firestoreDb, 'games', gameId);
  const path = `games/${gameId}`;

  try {
    return await runTransaction(firestoreDb, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return { valid: false, error: 'Game not found.' };
      const data = snap.data() as GameDoc;
      if (data.status !== 'active' || !isLinkActive(data)) {
        return { valid: false, error: 'Game is no longer active.' };
      }

      const turn = getTurnFromFen(data.fen);
      const isWhiteTurn = turn === 'w';
      if (isWhiteTurn && data.whiteId !== playerId) {
        return { valid: false, error: 'It is White’s turn.' };
      }
      if (!isWhiteTurn && data.blackId !== playerId) {
        return { valid: false, error: 'It is Black’s turn.' };
      }

      const result = applyCollapseMove({
        fen: data.fen,
        ply: data.ply,
        collapsed: data.collapsed,
        from,
        to,
        promotion,
        variant: data.variant === 'standard' ? 'standard' : 'collapse',
      });

      if (!result.valid) {
        return { valid: false, error: result.error || 'Illegal move.' };
      }

      // Compute updated clock using authoritative lastMoveAt timestamp
      let nextWhiteMs = data.whiteMs;
      let nextBlackMs = data.blackMs;
      const nowMs = Date.now();
      const prevMoveAtMs = toMillis(data.lastMoveAt);

      if (!isUnlimited(data.timeControl) && data.ply >= 1 && prevMoveAtMs !== null) {
        const elapsed = Math.max(0, nowMs - prevMoveAtMs);
        if (isWhiteTurn) {
          nextWhiteMs = Math.max(0, data.whiteMs - elapsed);
          if (nextWhiteMs <= 0) {
            const canMate = canColorCheckmate(data.fen, 'b');
            tx.update(ref, {
              whiteMs: 0,
              status: 'finished',
              linkActive: false,
              winner: canMate ? 'black' : 'draw',
              reason: canMate ? 'White ran out of time' : 'Timeout vs insufficient material',
              drawOffer: '',
              updatedAt: serverTimestamp(),
            });
            return { valid: false, error: 'Flag fell before move was recorded.' };
          }
          nextWhiteMs += data.timeControl.incrementMs;
        } else {
          nextBlackMs = Math.max(0, data.blackMs - elapsed);
          if (nextBlackMs <= 0) {
            const canMate = canColorCheckmate(data.fen, 'w');
            tx.update(ref, {
              blackMs: 0,
              status: 'finished',
              linkActive: false,
              winner: canMate ? 'white' : 'draw',
              reason: canMate ? 'Black ran out of time' : 'Timeout vs insufficient material',
              drawOffer: '',
              updatedAt: serverTimestamp(),
            });
            return { valid: false, error: 'Flag fell before move was recorded.' };
          }
          nextBlackMs += data.timeControl.incrementMs;
        }
      }

      const nextMoves = [...data.moves, result.san].slice(0, 500);
      const nextFens = [...data.fens, result.fen].slice(0, 501);

      tx.update(ref, {
        fen: result.fen,
        moves: nextMoves,
        fens: nextFens,
        lastMoveFrom: result.from,
        lastMoveTo: result.to,
        ply: result.ply,
        collapsed: result.collapsed,
        removedOnCollapse: result.justCollapsed ? result.removedOnCollapse : data.removedOnCollapse,
        status: result.status,
        linkActive: result.status !== 'finished',
        winner: result.winner,
        reason: result.reason,
        drawOffer: '',
        whiteMs: Math.round(nextWhiteMs),
        blackMs: Math.round(nextBlackMs),
        lastMoveAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return { valid: true };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function resignOnlineGame(gameId: string, myColor: PlayerColor): Promise<void> {
  if (!isValidGameId(gameId)) return;
  const { db: firestoreDb } = requireFirebaseServices();
  const playerId = await ensureGuestIdentity();
  const ref = doc(firestoreDb, 'games', gameId);
  const path = `games/${gameId}`;
  try {
    await runTransaction(firestoreDb, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const data = snap.data() as GameDoc;
      if (data.status !== 'active' || !isLinkActive(data)) return;
      const seatId = myColor === 'white' ? data.whiteId : data.blackId;
      if (seatId !== playerId) return;
      const winner: PlayerColor = myColor === 'white' ? 'black' : 'white';
      tx.update(ref, {
        status: 'finished',
        linkActive: false,
        winner,
        reason: `${myColor === 'white' ? 'White' : 'Black'} resigned`,
        drawOffer: '',
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function handleDrawAction(
  gameId: string,
  action: 'offer' | 'accept' | 'decline',
  myColor: PlayerColor,
): Promise<void> {
  if (!isValidGameId(gameId)) return;
  const { db: firestoreDb } = requireFirebaseServices();
  const playerId = await ensureGuestIdentity();
  const ref = doc(firestoreDb, 'games', gameId);
  const path = `games/${gameId}`;
  try {
    await runTransaction(firestoreDb, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const data = snap.data() as GameDoc;
      if (data.status !== 'active' || !isLinkActive(data)) return;
      const seatId = myColor === 'white' ? data.whiteId : data.blackId;
      if (seatId !== playerId) return;

      if (action === 'offer') {
        tx.update(ref, {
          drawOffer: myColor,
          updatedAt: serverTimestamp(),
        });
      } else if (action === 'decline') {
        if (!data.drawOffer) return;
        tx.update(ref, {
          drawOffer: '',
          updatedAt: serverTimestamp(),
        });
      } else if (action === 'accept' && data.drawOffer && data.drawOffer !== myColor) {
        tx.update(ref, {
          status: 'finished',
          linkActive: false,
          winner: 'draw',
          reason: 'Draw by agreement',
          drawOffer: '',
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function claimOnlineTimeout(gameId: string): Promise<void> {
  if (!isValidGameId(gameId)) return;
  const { db: firestoreDb } = requireFirebaseServices();
  const playerId = await ensureGuestIdentity();
  const ref = doc(firestoreDb, 'games', gameId);
  const path = `games/${gameId}`;
  try {
    await runTransaction(firestoreDb, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const data = snap.data() as GameDoc;
      if (data.whiteId !== playerId && data.blackId !== playerId) return;
      if (
        data.status !== 'active' ||
        !isLinkActive(data) ||
        isUnlimited(data.timeControl) ||
        data.ply < 1
      ) {
        return;
      }

      const lastMoveAtMs = toMillis(data.lastMoveAt);
      if (lastMoveAtMs === null) return;
      const elapsed = Date.now() - lastMoveAtMs;
      const turn = getTurnFromFen(data.fen);

      if (turn === 'w' && data.whiteMs - elapsed <= 0) {
        const canMate = canColorCheckmate(data.fen, 'b');
        tx.update(ref, {
          whiteMs: 0,
          status: 'finished',
          linkActive: false,
          winner: canMate ? 'black' : 'draw',
          reason: canMate ? 'White ran out of time' : 'Timeout vs insufficient material',
          drawOffer: '',
          updatedAt: serverTimestamp(),
        });
      } else if (turn === 'b' && data.blackMs - elapsed <= 0) {
        const canMate = canColorCheckmate(data.fen, 'w');
        tx.update(ref, {
          blackMs: 0,
          status: 'finished',
          linkActive: false,
          winner: canMate ? 'white' : 'draw',
          reason: canMate ? 'Black ran out of time' : 'Timeout vs insufficient material',
          drawOffer: '',
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function sendPresenceHeartbeat(gameId: string, myColor: PlayerColor): Promise<void> {
  if (!isValidGameId(gameId) || !db) return;
  const ref = doc(db, 'games', gameId);
  try {
    if (myColor === 'white') {
      await updateDoc(ref, {
        whiteLastSeen: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        blackLastSeen: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Heartbeat failures are non-critical
  }
}

export async function triggerOnlineRematch(
  gameId: string,
  myColor: PlayerColor,
  myName: string,
  timeControl: TimeControl,
  variant: GameVariant = 'collapse',
): Promise<string | null> {
  if (!isValidGameId(gameId)) return null;
  const { db: firestoreDb } = requireFirebaseServices();
  const playerId = await ensureGuestIdentity();
  const ref = doc(firestoreDb, 'games', gameId);
  const path = `games/${gameId}`;
  const swappedColor: PlayerColor = myColor === 'white' ? 'black' : 'white';

  try {
    const newGame = await createOnlineGame(myName, timeControl, swappedColor, variant);
    await runTransaction(firestoreDb, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const data = snap.data() as GameDoc;
      const seatId = myColor === 'white' ? data.whiteId : data.blackId;
      if (seatId !== playerId) return;
      if (data.status !== 'finished') return;
      if (data.rematchId) return;
      tx.update(ref, {
        rematchId: newGame.gameId,
        rematchOffer: myColor,
        updatedAt: serverTimestamp(),
      });
    });
    return newGame.gameId;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeToGame(
  gameId: string,
  onData: (game: GameDoc | null) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  if (!isValidGameId(gameId) || !db) {
    onError(new Error('Online multiplayer is unavailable for this room.'));
    return () => {};
  }
  const path = `games/${gameId}`;
  return onSnapshot(
    doc(db, 'games', gameId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
      } else {
        onData(snap.data() as GameDoc);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}
