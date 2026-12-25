import { Chess, Square } from 'chess.js';
import type {
  GameVariant,
  GameWinner,
  PieceColor,
  PieceType,
  PlayerColor,
  PromotionPiece,
} from './types';

export const COLLAPSE_PLY = 20; // Right after Black's 10th move
export const COLLAPSE_FULL_MOVES = 10;
export const DANGER_MOVE_START = 8; // Border pulses red starting on move 8

export const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const FILES_8 = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const RANKS_8 = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;
export const INNER_FILES = ['b', 'c', 'd', 'e', 'f', 'g'] as const;
export const INNER_RANKS = ['7', '6', '5', '4', '3', '2'] as const;

export interface BoardPiece {
  color: PieceColor;
  type: PieceType;
}

export interface CollapseMoveOption {
  from: string;
  to: string;
  san: string;
  isCapture: boolean;
  isPromotion: boolean;
  captured?: PieceType;
}

export interface CollapseOutcome {
  fen: string;
  removedCount: number;
  removedSquares: string[];
  promotedSquares: string[];
  whiteKingLost: boolean;
  blackKingLost: boolean;
  winner: GameWinner;
  reason: string;
  isFinished: boolean;
}

export interface MoveApplicationResult {
  valid: boolean;
  fen: string;
  san: string;
  from: string;
  to: string;
  ply: number;
  collapsed: boolean;
  justCollapsed: boolean;
  isCapture: boolean;
  isCheck: boolean;
  isPromotion: boolean;
  removedOnCollapse: number;
  promotedOnCollapse: string[];
  status: 'active' | 'finished';
  winner: GameWinner;
  reason: string;
  error?: string;
}

export interface CollapseCountdown {
  currentMove: number;      // 1..10 while counting down, 10+ after
  movesRemaining: number;   // 10 down to 1 before collapse, 0 after
  isDangerZone: boolean;    // true on moves 8, 9, 10 before collapse
  isFinalMove: boolean;     // true on move 10 before collapse (ply 18 or 19)
  isCollapsed: boolean;
  headline: string;         // e.g. "Move 7 of 10" or "6×6 Endgame"
  subline: string;          // e.g. "Board drops in 4 moves" or "Outer ring collapsed"
}

export function isBorderSquare(square: string): boolean {
  if (!square || square.length !== 2) return false;
  const file = square[0];
  const rank = square[1];
  return file === 'a' || file === 'h' || rank === '1' || rank === '8';
}

export function isInnerSquare(square: string): boolean {
  if (!square || square.length !== 2) return false;
  const file = square[0];
  const rank = square[1];
  return file >= 'b' && file <= 'g' && rank >= '2' && rank <= '7';
}

export function getAllBorderSquares(): string[] {
  const squares: string[] = [];
  for (const r of RANKS_8) {
    for (const f of FILES_8) {
      const sq = `${f}${r}`;
      if (isBorderSquare(sq)) squares.push(sq);
    }
  }
  return squares;
}

export function getTurnFromFen(fen: string): PieceColor {
  const parts = fen.split(' ');
  return parts[1] === 'b' ? 'b' : 'w';
}

export function parseFenBoard(fen: string): Map<string, BoardPiece> {
  const map = new Map<string, BoardPiece>();
  const placement = fen.split(' ')[0] || '';
  const rows = placement.split('/');
  for (let r = 0; r < rows.length && r < 8; r++) {
    let f = 0;
    const rank = RANKS_8[r];
    for (const ch of rows[r]) {
      if (ch >= '1' && ch <= '8') {
        f += Number(ch);
      } else {
        const lower = ch.toLowerCase();
        if (lower === 'p' || lower === 'n' || lower === 'b' || lower === 'r' || lower === 'q' || lower === 'k') {
          const color: PieceColor = ch === ch.toUpperCase() ? 'w' : 'b';
          const file = FILES_8[f];
          if (file) {
            map.set(`${file}${rank}`, { color, type: lower });
          }
        }
        f += 1;
      }
    }
  }
  return map;
}

export function buildFenPlacement(board: Map<string, BoardPiece>): string {
  const ranks: string[] = [];
  for (const r of RANKS_8) {
    let row = '';
    let empty = 0;
    for (const f of FILES_8) {
      const piece = board.get(`${f}${r}`);
      if (!piece) {
        empty += 1;
      } else {
        if (empty > 0) {
          row += String(empty);
          empty = 0;
        }
        row += piece.color === 'w' ? piece.type.toUpperCase() : piece.type;
      }
    }
    if (empty > 0) row += String(empty);
    ranks.push(row);
  }
  return ranks.join('/');
}

export function findKingSquare(fen: string, color: PieceColor): string | null {
  const board = parseFenBoard(fen);
  for (const [sq, piece] of board.entries()) {
    if (piece.color === color && piece.type === 'k') return sq;
  }
  return null;
}

export function isKingOnBorder(fen: string, color: PieceColor): boolean {
  const sq = findKingSquare(fen, color);
  return sq !== null && isBorderSquare(sq);
}

export function isSideInCheck(fen: string, color: PieceColor): boolean {
  const chess = new Chess();
  try {
    // Ensure turn matches color we want to query safely
    const parts = fen.split(' ');
    const originalTurn = parts[1] === 'b' ? 'b' : 'w';
    const whiteKing = findKingSquare(fen, 'w');
    const blackKing = findKingSquare(fen, 'b');
    if (!whiteKing || !blackKing) return false;

    if (originalTurn === color) {
      chess.load(fen, { skipValidation: true });
      return chess.inCheck();
    }
    const swapped = [...parts];
    swapped[1] = color;
    swapped[3] = '-';
    chess.load(swapped.join(' '), { skipValidation: true });
    return chess.inCheck();
  } catch {
    return false;
  }
}

export function getCollapseCountdown(
  ply: number,
  collapsed: boolean,
  variant: GameVariant = 'collapse',
): CollapseCountdown {
  if (variant === 'standard') {
    const currentMove = Math.floor(ply / 2) + 1;
    return {
      currentMove,
      movesRemaining: 0,
      isDangerZone: false,
      isFinalMove: false,
      isCollapsed: false,
      headline: 'Normal Chess',
      subline: `Move ${currentMove}`,
    };
  }
  if (collapsed || ply >= COLLAPSE_PLY) {
    return {
      currentMove: COLLAPSE_FULL_MOVES,
      movesRemaining: 0,
      isDangerZone: false,
      isFinalMove: false,
      isCollapsed: true,
      headline: '6×6 Endgame',
      subline: 'Outer ring collapsed',
    };
  }
  const currentMove = Math.min(COLLAPSE_FULL_MOVES, Math.floor(ply / 2) + 1);
  const movesRemaining = COLLAPSE_FULL_MOVES - currentMove + 1;
  const isDangerZone = currentMove >= DANGER_MOVE_START;
  const isFinalMove = currentMove === COLLAPSE_FULL_MOVES;
  const subline =
    movesRemaining === 1
      ? ply % 2 === 1
        ? 'Drops after this move!'
        : 'Drops after Black moves!'
      : `Board drops in ${movesRemaining} moves`;

  return {
    currentMove,
    movesRemaining,
    isDangerZone,
    isFinalMove,
    isCollapsed: false,
    headline: `Move ${currentMove} of ${COLLAPSE_FULL_MOVES}`,
    subline,
  };
}

/**
 * Checks whether a single square is light or dark (a1 is dark, h1 is light).
 */
export function isLightSquare(square: string): boolean {
  const fileIdx = square.charCodeAt(0) - 'a'.charCodeAt(0);
  const rankIdx = Number(square[1]) - 1;
  return (fileIdx + rankIdx) % 2 === 1;
}

/**
 * Strict insufficient material check on either 8x8 or 6x6 boards:
 * - K vs K
 * - K+B vs K
 * - K+N vs K
 * - K+B vs K+B (same-colored bishops)
 */
export function isInsufficientMaterial(fen: string): boolean {
  const board = parseFenBoard(fen);
  const minors: { color: PieceColor; type: PieceType; light: boolean }[] = [];

  for (const [sq, piece] of board.entries()) {
    if (piece.type === 'k') continue;
    if (piece.type === 'p' || piece.type === 'r' || piece.type === 'q') {
      return false;
    }
    minors.push({ color: piece.color, type: piece.type, light: isLightSquare(sq) });
  }

  if (minors.length === 0) return true; // K vs K
  if (minors.length === 1) return true; // K+B vs K or K+N vs K
  if (minors.length === 2) {
    const [a, b] = minors;
    if (a.type === 'b' && b.type === 'b' && a.light === b.light) {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether the given color has enough material to theoretically checkmate
 * (used for timeout draw adjudication).
 */
export function canColorCheckmate(fen: string, color: PieceColor): boolean {
  const board = parseFenBoard(fen);
  let knights = 0;
  let bishops = 0;

  for (const piece of board.values()) {
    if (piece.color !== color) continue;
    if (piece.type === 'p' || piece.type === 'r' || piece.type === 'q') return true;
    if (piece.type === 'n') knights += 1;
    if (piece.type === 'b') bishops += 1;
  }

  // Standard chess.com timeout rule: lone king, single knight, or single bishop cannot force mate
  if (bishops >= 2) return true;
  if (bishops >= 1 && knights >= 1) return true;
  if (knights >= 2) return true; // vs opponent pieces mate is technically possible
  return false;
}

/**
 * Generates all legal moves from the given position, enforcing collapse restrictions
 * when `collapsed === true`.
 */
export function getLegalMoves(fen: string, collapsed: boolean, fromSquare?: string): CollapseMoveOption[] {
  const whiteKing = findKingSquare(fen, 'w');
  const blackKing = findKingSquare(fen, 'b');
  if (!whiteKing || !blackKing) return [];

  const chess = new Chess();
  try {
    chess.load(fen, { skipValidation: collapsed });
  } catch {
    return [];
  }

  const rawMoves = chess.moves({
    verbose: true,
    ...(fromSquare ? { square: fromSquare as Square } : {}),
  });

  const results: CollapseMoveOption[] = [];
  const seenKey = new Set<string>();

  for (const m of rawMoves) {
    if (collapsed) {
      if (isBorderSquare(m.from) || isBorderSquare(m.to)) continue;
      // Castling is disabled after collapse
      if (m.flags.includes('k') || m.flags.includes('q')) continue;
    }

    const isCollapsePromo =
      collapsed &&
      m.piece === 'p' &&
      ((m.color === 'w' && m.to[1] === '7') || (m.color === 'b' && m.to[1] === '2'));
    const isPromotion = isCollapsePromo || Boolean(m.promotion);

    // Deduplicate promotion variants into one option per from->to square pair
    const key = `${m.from}-${m.to}`;
    if (isPromotion) {
      if (seenKey.has(key)) continue;
      seenKey.add(key);
    }

    results.push({
      from: m.from,
      to: m.to,
      san: m.san,
      isCapture: Boolean(m.captured),
      isPromotion,
      captured: m.captured as PieceType | undefined,
    });
  }

  return results;
}

/**
 * Evaluates checkmate, stalemate, and insufficient material on the board
 * using Collapse Chess filtered legal moves.
 */
export function evaluatePositionResult(
  fen: string,
  collapsed: boolean,
): { isFinished: boolean; winner: GameWinner; reason: string } {
  const whiteKing = findKingSquare(fen, 'w');
  const blackKing = findKingSquare(fen, 'b');

  if (!whiteKing && !blackKing) {
    return { isFinished: true, winner: 'draw', reason: 'Both kings fell off the board' };
  }
  if (!whiteKing) {
    return { isFinished: true, winner: 'black', reason: 'White king fell off the board' };
  }
  if (!blackKing) {
    return { isFinished: true, winner: 'white', reason: 'Black king fell off the board' };
  }

  if (isInsufficientMaterial(fen)) {
    return { isFinished: true, winner: 'draw', reason: 'Insufficient material' };
  }

  const legalMoves = getLegalMoves(fen, collapsed);
  const turn = getTurnFromFen(fen);
  const inCheck = isSideInCheck(fen, turn);

  if (legalMoves.length === 0) {
    if (inCheck) {
      const winner: PlayerColor = turn === 'w' ? 'black' : 'white';
      return { isFinished: true, winner, reason: 'Checkmate' };
    }
    return { isFinished: true, winner: 'draw', reason: 'Stalemate' };
  }

  return { isFinished: false, winner: '', reason: '' };
}

/**
 * Executes the one-time board collapse right after Black's 10th move.
 * - Removes all pieces on border squares (files a, h; ranks 1, 8).
 * - Disables castling rights.
 * - Clears en passant if outside inner board.
 * - Immediately promotes White pawns on rank 7 and Black pawns on rank 2 to Queens.
 * - Checks king survival, then checkmate, stalemate, and insufficient material.
 */
export function performBoardCollapse(fen: string): CollapseOutcome {
  const parts = fen.split(' ');
  const turn = parts[1] === 'b' ? 'b' : 'w';
  const ep = parts[3] || '-';
  const halfMove = parts[4] || '0';
  const fullMove = parts[5] || '11';

  const board = parseFenBoard(fen);
  const removedSquares: string[] = [];
  const promotedSquares: string[] = [];

  for (const [sq] of Array.from(board.entries())) {
    if (isBorderSquare(sq)) {
      board.delete(sq);
      removedSquares.push(sq);
    }
  }

  // Pawns already on rank 7 (White) or rank 2 (Black) promote immediately to queens
  for (const [sq, piece] of board.entries()) {
    if (piece.type === 'p') {
      if ((piece.color === 'w' && sq[1] === '7') || (piece.color === 'b' && sq[1] === '2')) {
        board.set(sq, { color: piece.color, type: 'q' });
        promotedSquares.push(sq);
      }
    }
  }

  const nextEp = ep !== '-' && isInnerSquare(ep) ? ep : '-';
  const nextFen = `${buildFenPlacement(board)} ${turn} - ${nextEp} ${halfMove} ${fullMove}`;

  let whiteKingPresent = false;
  let blackKingPresent = false;
  for (const piece of board.values()) {
    if (piece.type === 'k') {
      if (piece.color === 'w') whiteKingPresent = true;
      if (piece.color === 'b') blackKingPresent = true;
    }
  }

  const whiteKingLost = !whiteKingPresent;
  const blackKingLost = !blackKingPresent;

  if (whiteKingLost && blackKingLost) {
    return {
      fen: nextFen,
      removedCount: removedSquares.length,
      removedSquares,
      promotedSquares,
      whiteKingLost,
      blackKingLost,
      winner: 'draw',
      reason: 'Both kings fell off the board',
      isFinished: true,
    };
  }
  if (whiteKingLost) {
    return {
      fen: nextFen,
      removedCount: removedSquares.length,
      removedSquares,
      promotedSquares,
      whiteKingLost,
      blackKingLost,
      winner: 'black',
      reason: 'White king fell off the board',
      isFinished: true,
    };
  }
  if (blackKingLost) {
    return {
      fen: nextFen,
      removedCount: removedSquares.length,
      removedSquares,
      promotedSquares,
      whiteKingLost,
      blackKingLost,
      winner: 'white',
      reason: 'Black king fell off the board',
      isFinished: true,
    };
  }

  // Test checkmate, stalemate, and insufficient material on the 6x6 board
  const result = evaluatePositionResult(nextFen, true);
  return {
    fen: nextFen,
    removedCount: removedSquares.length,
    removedSquares,
    promotedSquares,
    whiteKingLost: false,
    blackKingLost: false,
    winner: result.winner,
    reason: result.reason,
    isFinished: result.isFinished,
  };
}

/**
 * Applies a single move under Collapse Chess rules.
 * Handles:
 * - Pre-collapse standard chess validation & early finish
 * - Post-collapse border filtering & castling ban
 * - Post-collapse pawn promotion on rank 7 (White) and rank 2 (Black)
 * - Automatic collapse trigger right after Black's 10th move (ply 20)
 */
export function applyCollapseMove(params: {
  fen: string;
  ply: number;
  collapsed: boolean;
  from: string;
  to: string;
  promotion?: PromotionPiece;
  variant?: GameVariant;
}): MoveApplicationResult {
  const { fen, ply, collapsed, from, to, promotion = 'q', variant = 'collapse' } = params;
  const effectiveCollapsed = variant === 'standard' ? false : collapsed;
  const fail = (error: string): MoveApplicationResult => ({
    valid: false,
    fen,
    san: '',
    from,
    to,
    ply,
    collapsed,
    justCollapsed: false,
    isCapture: false,
    isCheck: false,
    isPromotion: false,
    removedOnCollapse: 0,
    promotedOnCollapse: [],
    status: 'active',
    winner: '',
    reason: '',
    error,
  });

  if (effectiveCollapsed && (isBorderSquare(from) || isBorderSquare(to))) {
    return fail('That square has collapsed.');
  }

  const chess = new Chess();
  try {
    chess.load(fen, { skipValidation: effectiveCollapsed });
  } catch {
    return fail('Invalid board position.');
  }

  const movingPiece = chess.get(from as Square);
  if (!movingPiece) return fail('No piece on source square.');

  const isStandardPromo =
    !effectiveCollapsed &&
    movingPiece.type === 'p' &&
    ((movingPiece.color === 'w' && to[1] === '8') || (movingPiece.color === 'b' && to[1] === '1'));
  const isCollapsePromo =
    effectiveCollapsed &&
    movingPiece.type === 'p' &&
    ((movingPiece.color === 'w' && to[1] === '7') || (movingPiece.color === 'b' && to[1] === '2'));

  // Disallow castling after collapse
  if (effectiveCollapsed && movingPiece.type === 'k') {
    const fileDiff = Math.abs(from.charCodeAt(0) - to.charCodeAt(0));
    if (fileDiff > 1) return fail('Castling is disabled after collapse.');
  }

  let executed;
  try {
    executed = chess.move({
      from: from as Square,
      to: to as Square,
      ...(isStandardPromo ? { promotion } : {}),
    });
  } catch {
    return fail('Illegal move.');
  }

  if (!executed) return fail('Illegal move.');

  let nextFen = chess.fen();
  let san = executed.san;
  const isCapture = Boolean(executed.captured);
  const nextPly = ply + 1;

  // Handle post-collapse promotion on rank 7 (White) / rank 2 (Black)
  if (isCollapsePromo) {
    const board = parseFenBoard(nextFen);
    board.set(to, { color: movingPiece.color, type: promotion });
    const parts = nextFen.split(' ');
    parts[0] = buildFenPlacement(board);
    parts[2] = '-'; // castling permanently disabled
    nextFen = parts.join(' ');
    const baseSan = san.replace(/[+#]$/, '');
    san = `${baseSan}=${promotion.toUpperCase()}`;
  }

  // Always check early finish (checkmate / stalemate / insufficient material) before collapse (or always in standard mode)
  if (!effectiveCollapsed) {
    const preCollapseResult = evaluatePositionResult(nextFen, false);
    if (preCollapseResult.isFinished) {
      return {
        valid: true,
        fen: nextFen,
        san,
        from,
        to,
        ply: nextPly,
        collapsed: false,
        justCollapsed: false,
        isCapture,
        isCheck: isSideInCheck(nextFen, getTurnFromFen(nextFen)),
        isPromotion: isStandardPromo,
        removedOnCollapse: 0,
        promotedOnCollapse: [],
        status: 'finished',
        winner: preCollapseResult.winner,
        reason: preCollapseResult.reason,
      };
    }

    // Trigger collapse right after Black's 10th move (ply 20) in Collapse Chess only
    if (variant !== 'standard' && nextPly === COLLAPSE_PLY) {
      const outcome = performBoardCollapse(nextFen);
      const nextTurn = getTurnFromFen(outcome.fen);
      const checkAfter =
        outcome.whiteKingLost || outcome.blackKingLost ? false : isSideInCheck(outcome.fen, nextTurn);
      if (isStandardPromo) {
        // leave SAN as-is
      }
      return {
        valid: true,
        fen: outcome.fen,
        san,
        from,
        to,
        ply: nextPly,
        collapsed: true,
        justCollapsed: true,
        isCapture,
        isCheck: checkAfter,
        isPromotion: isStandardPromo,
        removedOnCollapse: outcome.removedCount,
        promotedOnCollapse: outcome.promotedSquares,
        status: outcome.isFinished ? 'finished' : 'active',
        winner: outcome.winner,
        reason: outcome.reason,
      };
    }

    return {
      valid: true,
      fen: nextFen,
      san,
      from,
      to,
      ply: nextPly,
      collapsed: false,
      justCollapsed: false,
      isCapture,
      isCheck: isSideInCheck(nextFen, getTurnFromFen(nextFen)),
      isPromotion: isStandardPromo,
      removedOnCollapse: 0,
      promotedOnCollapse: [],
      status: 'active',
      winner: '',
      reason: '',
    };
  }

  // Post-collapse evaluation
  const postResult = evaluatePositionResult(nextFen, true);
  const nextTurn = getTurnFromFen(nextFen);
  const checkAfter = isSideInCheck(nextFen, nextTurn);
  if (isCollapsePromo) {
    if (postResult.isFinished && postResult.reason === 'Checkmate') {
      san += '#';
    } else if (checkAfter) {
      san += '+';
    }
  }

  return {
    valid: true,
    fen: nextFen,
    san,
    from,
    to,
    ply: nextPly,
    collapsed: true,
    justCollapsed: false,
    isCapture,
    isCheck: checkAfter,
    isPromotion: isCollapsePromo,
    removedOnCollapse: 0,
    promotedOnCollapse: [],
    status: postResult.isFinished ? 'finished' : 'active',
    winner: postResult.winner,
    reason: postResult.reason,
  };
}

const PIECE_VALUE: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const CAPTURE_ORDER: PieceType[] = ['q', 'r', 'b', 'n', 'p'];

export interface MaterialSummary {
  whiteMaterial: number;
  blackMaterial: number;
  advantage: number; // positive = white up, negative = black up
  capturedByWhite: PieceType[]; // black pieces captured by white
  capturedByBlack: PieceType[]; // white pieces captured by black
}

/**
 * Computes material score and captured pieces from FEN history, ignoring
 * pieces lost purely to the border collapse on ply 20.
 */
export function computeMaterialSummary(
  fens: string[],
  currentPly: number,
  variant: GameVariant = 'collapse',
): MaterialSummary {
  const safeFens = fens.length > 0 ? fens : [INITIAL_FEN];
  const latestFen = safeFens[Math.min(currentPly, safeFens.length - 1)] || INITIAL_FEN;
  const currentBoard = parseFenBoard(latestFen);

  let whiteMaterial = 0;
  let blackMaterial = 0;
  for (const piece of currentBoard.values()) {
    if (piece.color === 'w') whiteMaterial += PIECE_VALUE[piece.type];
    else blackMaterial += PIECE_VALUE[piece.type];
  }

  const capturedByWhite: PieceType[] = [];
  const capturedByBlack: PieceType[] = [];

  const countPieces = (fen: string) => {
    const counts: Record<PieceColor, Record<PieceType, number>> = {
      w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
      b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    };
    const b = parseFenBoard(fen);
    for (const p of b.values()) {
      counts[p.color][p.type] += 1;
    }
    return counts;
  };

  const maxStep = Math.min(currentPly, safeFens.length - 1);
  for (let i = 0; i < maxStep; i++) {
    const plyAfter = i + 1;
    // Skip collapse drop diff in Collapse Chess (many pieces fall off border simultaneously)
    if (variant !== 'standard' && plyAfter === COLLAPSE_PLY) continue;

    const prev = countPieces(safeFens[i]);
    const next = countPieces(safeFens[i + 1]);
    const mover: PieceColor = i % 2 === 0 ? 'w' : 'b';
    const opp: PieceColor = mover === 'w' ? 'b' : 'w';

    for (const t of CAPTURE_ORDER) {
      const diff = prev[opp][t] - next[opp][t];
      if (diff > 0) {
        for (let k = 0; k < diff; k++) {
          if (mover === 'w') capturedByWhite.push(t);
          else capturedByBlack.push(t);
        }
      }
    }
  }

  capturedByWhite.sort((a, b) => CAPTURE_ORDER.indexOf(a) - CAPTURE_ORDER.indexOf(b));
  capturedByBlack.sort((a, b) => CAPTURE_ORDER.indexOf(a) - CAPTURE_ORDER.indexOf(b));

  return {
    whiteMaterial,
    blackMaterial,
    advantage: whiteMaterial - blackMaterial,
    capturedByWhite,
    capturedByBlack,
  };
}
