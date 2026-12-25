import React, { useMemo, useRef, useState } from 'react';
import { defaultPieces } from 'react-chessboard';
import {
  FILES_8,
  findKingSquare,
  getLegalMoves,
  getTurnFromFen,
  INNER_FILES,
  INNER_RANKS,
  isBorderSquare,
  isLightSquare,
  isSideInCheck,
  parseFenBoard,
  RANKS_8,
} from '../game/collapse';
import { getBoardTheme } from '../game/themes';
import type { BoardThemeId, CollapseStyleId, PieceColor, PlayerColor, PromotionPiece } from '../game/types';

const PIECE_NAME: Record<string, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

interface CollapseBoardProps {
  fen: string;
  collapsed: boolean;
  isCollapsing: boolean; // True during the collapse animation
  preCollapseFen: string | null; // Snapshot right before pieces on border vanish
  orientation: PlayerColor;
  lastMoveFrom: string;
  lastMoveTo: string;
  showLegalMoves: boolean;
  showCoordinates: boolean;
  boardThemeId?: BoardThemeId;
  collapseStyle?: CollapseStyleId;
  showBoardFrame?: boolean;
  interactive: boolean;
  allowedColor: PieceColor | 'both' | 'none';
  onMove: (from: string, to: string, promotion?: PromotionPiece) => void;
  overlay?: React.ReactNode;
}

interface PendingPromotion {
  from: string;
  to: string;
  color: PieceColor;
}

interface DragState {
  from: string;
  pieceKey: string;
  clientX: number;
  clientY: number;
  hasMoved: boolean;
  startX: number;
  startY: number;
}

const PROMO_CHOICES: PromotionPiece[] = ['q', 'r', 'b', 'n'];

/** Deterministic pseudo-random helper in [0, 1) so every tile shatters uniquely without jitter. */
function hash2(row: number, col: number, salt: number): number {
  const n = Math.sin((row + 1) * 127.1 + (col + 1) * 311.7 + salt * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/** Three crisp diagonal chalk-fracture polygons that partition a chess piece cleanly. */
const PIECE_SHARD_CLIPS = [
  'polygon(0% 0%, 100% 0%, 100% 34%, 64% 42%, 34% 31%, 0% 39%)', // crown / top
  'polygon(0% 39%, 34% 31%, 64% 42%, 100% 34%, 100% 69%, 58% 64%, 26% 74%, 0% 65%)', // mid torso
  'polygon(0% 65%, 26% 74%, 58% 64%, 100% 69%, 100% 100%, 0% 100%)', // base pedestal
];

/** Two jagged diagonal fracture polygons per border tile (variant A & B). */
function getTileSlabClips(variant: number): [string, string, string] {
  if (variant < 0.33) {
    return [
      'polygon(0% 0%, 100% 0%, 66% 52%, 28% 64%, 0% 42%)',
      'polygon(0% 42%, 28% 64%, 66% 52%, 100% 0%, 100% 100%, 0% 100%)',
      'M0 42 L28 64 L66 52 L100 0',
    ];
  }
  if (variant < 0.66) {
    return [
      'polygon(0% 0%, 58% 0%, 42% 46%, 72% 100%, 0% 100%)',
      'polygon(58% 0%, 100% 0%, 100% 100%, 72% 100%, 42% 46%)',
      'M58 0 L42 46 L72 100',
    ];
  }
  return [
    'polygon(0% 0%, 100% 0%, 100% 58%, 54% 40%, 18% 76%, 0% 56%)',
    'polygon(0% 56%, 18% 76%, 54% 40%, 100% 58%, 100% 100%, 0% 100%)',
    'M0 56 L18 76 L54 40 L100 58',
  ];
}

export function CollapseBoard({
  fen,
  collapsed,
  isCollapsing,
  preCollapseFen,
  orientation,
  lastMoveFrom,
  lastMoveTo,
  showLegalMoves,
  showCoordinates,
  boardThemeId = 'classic',
  collapseStyle = 'chalk',
  showBoardFrame = true,
  interactive,
  allowedColor,
  onMove,
  overlay,
}: CollapseBoardProps) {
  const boardTheme = getBoardTheme(boardThemeId);
  const boardRef = useRef<HTMLDivElement>(null);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [hoverSquare, setHoverSquare] = useState<string | null>(null);
  const suppressNextClickRef = useRef<string | null>(null);

  // During the brittle-chalk collapse animation, display the 8x8 pre-collapse snapshot
  const activeFen = isCollapsing && preCollapseFen ? preCollapseFen : fen;
  const renderAsSixBySix = collapsed && !isCollapsing;

  const boardMap = useMemo(() => parseFenBoard(activeFen), [activeFen]);
  const turn = useMemo(() => getTurnFromFen(activeFen), [activeFen]);
  const checkedKingSq = useMemo(() => {
    if (isCollapsing) return null;
    return isSideInCheck(activeFen, turn) ? findKingSquare(activeFen, turn) : null;
  }, [activeFen, turn, isCollapsing]);

  const activeSourceSquare = dragState?.hasMoved ? dragState.from : selectedSquare;

  const legalMovesForSelected = useMemo(() => {
    if (!interactive || isCollapsing || !activeSourceSquare) return [];
    const piece = boardMap.get(activeSourceSquare);
    if (!piece || piece.color !== turn) return [];
    if (allowedColor !== 'both' && piece.color !== allowedColor) return [];
    return getLegalMoves(fen, collapsed, activeSourceSquare);
  }, [interactive, isCollapsing, activeSourceSquare, boardMap, turn, allowedColor, fen, collapsed]);

  const legalByTarget = useMemo(() => {
    const map = new Map<string, { isCapture: boolean; isPromotion: boolean }>();
    for (const m of legalMovesForSelected) {
      map.set(m.to, { isCapture: m.isCapture, isPromotion: m.isPromotion });
    }
    return map;
  }, [legalMovesForSelected]);

  const files = useMemo(() => {
    const base = renderAsSixBySix ? [...INNER_FILES] : [...FILES_8];
    return orientation === 'white' ? base : base.reverse();
  }, [renderAsSixBySix, orientation]);

  const ranks = useMemo(() => {
    const base = renderAsSixBySix ? [...INNER_RANKS] : [...RANKS_8];
    return orientation === 'white' ? base : base.reverse();
  }, [renderAsSixBySix, orientation]);

  const canInteractWithPiece = (square: string): boolean => {
    if (!interactive || isCollapsing) return false;
    const p = boardMap.get(square);
    if (!p) return false;
    if (p.color !== turn) return false;
    if (allowedColor === 'none') return false;
    if (allowedColor !== 'both' && p.color !== allowedColor) return false;
    return true;
  };

  const attemptMove = (from: string, to: string) => {
    if (from === to) return;
    const movingPiece = boardMap.get(from);
    if (!movingPiece) return;
    const moves = getLegalMoves(fen, collapsed, from);
    const match = moves.find((m) => m.to === to);
    if (!match) return;

    if (match.isPromotion) {
      setPendingPromotion({ from, to, color: movingPiece.color });
      setSelectedSquare(null);
      return;
    }

    setSelectedSquare(null);
    onMove(from, to);
  };

  const handleSquareClick = (square: string) => {
    if (suppressNextClickRef.current === square) {
      suppressNextClickRef.current = null;
      return;
    }
    if (!interactive || isCollapsing || pendingPromotion) return;

    if (selectedSquare) {
      if (selectedSquare === square) {
        setSelectedSquare(null);
        return;
      }
      if (legalByTarget.has(square)) {
        attemptMove(selectedSquare, square);
        return;
      }
    }

    if (canInteractWithPiece(square)) {
      setSelectedSquare(square);
    } else {
      setSelectedSquare(null);
    }
  };

  const squareFromClientPoint = (clientX: number, clientY: number): string | null => {
    const el = boardRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return null;
    }
    const gridSize = renderAsSixBySix ? 6 : 8;
    const col = Math.floor(((clientX - rect.left) / rect.width) * gridSize);
    const row = Math.floor(((clientY - rect.top) / rect.height) * gridSize);
    const file = files[col];
    const rank = ranks[row];
    if (!file || !rank) return null;
    return `${file}${rank}`;
  };

  const handlePointerDown = (e: React.PointerEvent, square: string) => {
    if (e.button !== 0 || pendingPromotion) return;
    if (!canInteractWithPiece(square)) return;
    const piece = boardMap.get(square);
    if (!piece) return;

    const pieceKey = `${piece.color}${piece.type.toUpperCase()}`;
    setDragState({
      from: square,
      pieceKey,
      clientX: e.clientX,
      clientY: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      hasMoved: false,
    });
    setHoverSquare(square);
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback if pointer capture unavailable
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragState) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    const hasMoved = dragState.hasMoved || Math.hypot(dx, dy) > 6;
    setDragState({ ...dragState, clientX: e.clientX, clientY: e.clientY, hasMoved });
    if (hasMoved) {
      setHoverSquare(squareFromClientPoint(e.clientX, e.clientY));
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragState) return;
    const wasDragging = dragState.hasMoved;
    const fromSq = dragState.from;
    const dropSq = wasDragging ? squareFromClientPoint(e.clientX, e.clientY) : null;
    setDragState(null);
    setHoverSquare(null);

    if (wasDragging) {
      suppressNextClickRef.current = fromSq;
      if (dropSq && dropSq !== fromSq) {
        const moves = getLegalMoves(fen, collapsed, fromSq);
        if (moves.some((m) => m.to === dropSq)) {
          attemptMove(fromSq, dropSq);
        }
      }
      window.setTimeout(() => {
        if (suppressNextClickRef.current === fromSq) {
          suppressNextClickRef.current = null;
        }
      }, 60);
    }
  };

  const handlePointerCancel = () => {
    setDragState(null);
    setHoverSquare(null);
  };

  const renderSquareCell = (square: string, rowIdx: number, colIdx: number, gridSize: number) => {
    const piece = boardMap.get(square);
    const light = isLightSquare(square);
    const isLastMove = square === lastMoveFrom || square === lastMoveTo;
    const isSelected = square === selectedSquare;
    const isCheckedKing = square === checkedKingSq;
    const legalMeta = showLegalMoves ? legalByTarget.get(square) : undefined;
    const isBorder = isBorderSquare(square);
    const isDragSource = dragState?.hasMoved && dragState.from === square;
    const isDropHover = dragState?.hasMoved && hoverSquare === square && legalByTarget.has(square);

    const pieceKey = piece ? `${piece.color}${piece.type.toUpperCase()}` : '';
    const PieceSvg = pieceKey ? defaultPieces[pieceKey] : null;

    const showRankLabel = showCoordinates && colIdx === 0;
    const showFileLabel = showCoordinates && rowIdx === gridSize - 1;
    const coordStyle: React.CSSProperties = {
      color: light ? 'var(--theme-coord-light)' : 'var(--theme-coord-dark)',
    };

    const label = piece
      ? `${square}, ${piece.color === 'w' ? 'white' : 'black'} ${PIECE_NAME[piece.type]}`
      : `${square}, empty`;

    return (
      <button
        key={square}
        type="button"
        data-square={square}
        data-border={isBorder ? 'true' : 'false'}
        aria-label={label}
        onClick={() => handleSquareClick(square)}
        onPointerDown={(e) => handlePointerDown(e, square)}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        style={{
          backgroundColor: light ? 'var(--theme-board-light)' : 'var(--theme-board-dark)',
        }}
        className={`relative w-full h-full flex items-center justify-center p-0 border-0 touch-none select-none overflow-hidden focus-visible:outline-2 focus-visible:outline-[#F6F669] focus-visible:z-20 ${
          boardTheme.textureClass
        } ${canInteractWithPiece(square) ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
      >
        {/* Last move translucent highlight */}
        {isLastMove && !isCollapsing && (
          <span
            className="absolute inset-0 pointer-events-none"
            style={{ backgroundColor: 'var(--theme-last-move)' }}
            aria-hidden="true"
          />
        )}

        {/* Selected square highlight */}
        {isSelected && (
          <span
            className="absolute inset-0 bg-[#F6F669]/55 pointer-events-none"
            aria-hidden="true"
          />
        )}

        {/* Drag hover ring */}
        {isDropHover && (
          <span
            className="absolute inset-0 ring-4 ring-inset ring-white/75 pointer-events-none z-10"
            aria-hidden="true"
          />
        )}

        {/* King in check red glow (standard chess feedback) */}
        {isCheckedKing && (
          <span className="absolute inset-0 king-check-glow z-0" aria-hidden="true" />
        )}

        {/* Legal move dot / capture ring */}
        {legalMeta && !isCollapsing && (
          legalMeta.isCapture ? (
            <span
              className="absolute inset-[6%] rounded-full border-[5px] sm:border-[6px] border-black/20 pointer-events-none z-20"
              aria-hidden="true"
            />
          ) : (
            <span
              className="absolute w-[31%] h-[31%] rounded-full bg-black/20 pointer-events-none z-20"
              aria-hidden="true"
            />
          )
        )}

        {/* Piece artwork from react-chessboard defaultPieces */}
        {PieceSvg && (
          <span
            className={`relative z-10 w-[88%] h-[88%] pointer-events-none transition-opacity duration-100 ${
              isDragSource ? 'opacity-25' : 'opacity-100'
            }`}
          >
            <PieceSvg svgStyle={{ width: '100%', height: '100%', display: 'block' }} />
          </span>
        )}

        {/* Board coordinates */}
        {showRankLabel && (
          <span
            className="absolute top-[3%] left-[5%] text-[10px] sm:text-[11px] font-extrabold leading-none pointer-events-none z-10"
            style={coordStyle}
            aria-hidden="true"
          >
            {square[1]}
          </span>
        )}
        {showFileLabel && (
          <span
            className="absolute bottom-[3%] right-[5%] text-[10px] sm:text-[11px] font-extrabold leading-none pointer-events-none z-10"
            style={coordStyle}
            aria-hidden="true"
          >
            {square[0]}
          </span>
        )}
      </button>
    );
  };

  /**
   * Renders a single crumbling outer-border square as:
   *  - Two jagged chalk slabs cleaving apart into 3D space
   *  - An SVG crack vein flashing across the tile face right before shear
   *  - If a piece stood there: 3 independent brittle chalk piece shards
   *  - Soft billowing chalk dust puffs and crisp tumbling chalk crumbs
   */
  const renderChalkCollapseTile = (square: string, rowIdx: number, colIdx: number) => {
    const piece = boardMap.get(square);
    const light = isLightSquare(square);
    const squareBg = light ? 'var(--theme-board-light)' : 'var(--theme-board-dark)';
    const pieceKey = piece ? `${piece.color}${piece.type.toUpperCase()}` : '';
    const PieceSvg = pieceKey ? defaultPieces[pieceKey] : null;

    // Corner-first domino wave around the outer perimeter
    const distFromCorner = Math.min(rowIdx, 7 - rowIdx) + Math.min(colIdx, 7 - colIdx);
    const delayMs = distFromCorner * 68 + Math.floor(hash2(rowIdx, colIdx, 1) * 95);

    const outX = colIdx === 0 ? -1 : colIdx === 7 ? 1 : (colIdx - 3.5) / 3.5;
    const outY = rowIdx === 0 ? -0.35 : rowIdx === 7 ? 0.55 : (rowIdx - 3.5) / 3.5;

    // Alternate simpler user-chosen collapse styles
    if (collapseStyle !== 'chalk') {
      const styleClass =
        collapseStyle === 'quicksand'
          ? 'collapse-quicksand'
          : collapseStyle === 'burst'
            ? 'collapse-burst'
            : 'collapse-classic';
      const tileStyle = {
        backgroundColor: squareBg,
        '--sx': `${Math.round(outX * 92 + (hash2(rowIdx, colIdx, 3) - 0.5) * 40)}px`,
        '--sy': `${Math.round(outY * 95 + 40 + hash2(rowIdx, colIdx, 4) * 60)}px`,
        '--srot': `${Math.round((colIdx - 3.5) * 14 + (rowIdx % 2 === 0 ? 1 : -1) * 18)}deg`,
        '--rx': `${Math.round(40 + hash2(rowIdx, colIdx, 6) * 40)}deg`,
        '--ry': `${Math.round((colIdx % 2 === 0 ? -1 : 1) * 35)}deg`,
        animationDelay: `${collapseStyle === 'burst' ? Math.floor(hash2(rowIdx, colIdx, 1) * 120) : delayMs}ms`,
      } as React.CSSProperties;

      return (
        <div
          key={square}
          data-square={square}
          data-border="true"
          className={`relative w-full h-full flex items-center justify-center pointer-events-none ${styleClass} ${boardTheme.textureClass}`}
          style={tileStyle}
          aria-hidden="true"
        >
          {PieceSvg && (
            <span className="relative z-10 w-[88%] h-[88%]">
              <PieceSvg svgStyle={{ width: '100%', height: '100%', display: 'block' }} />
            </span>
          )}
        </div>
      );
    }

    const [clipA, clipB, crackPath] = getTileSlabClips(hash2(rowIdx, colIdx, 2));

    const slabAStyle = {
      backgroundColor: squareBg,
      clipPath: clipA,
      '--sx': `${Math.round(outX * 64 - 18 - hash2(rowIdx, colIdx, 3) * 28)}px`,
      '--sy': `${Math.round(165 + hash2(rowIdx, colIdx, 4) * 145 + outY * 42)}px`,
      '--srot': `${Math.round(-36 - hash2(rowIdx, colIdx, 5) * 44)}deg`,
      '--rx': `${Math.round(38 + hash2(rowIdx, colIdx, 6) * 44)}deg`,
      '--ry': `${Math.round(-28 - hash2(rowIdx, colIdx, 7) * 28)}deg`,
      animationDelay: `${delayMs}ms`,
    } as React.CSSProperties;

    const slabBStyle = {
      backgroundColor: squareBg,
      clipPath: clipB,
      '--sx': `${Math.round(outX * 72 + 18 + hash2(rowIdx, colIdx, 8) * 32)}px`,
      '--sy': `${Math.round(185 + hash2(rowIdx, colIdx, 9) * 155 + outY * 46)}px`,
      '--srot': `${Math.round(34 + hash2(rowIdx, colIdx, 10) * 48)}deg`,
      '--rx': `${Math.round(48 + hash2(rowIdx, colIdx, 11) * 40)}deg`,
      '--ry': `${Math.round(24 + hash2(rowIdx, colIdx, 12) * 30)}deg`,
      animationDelay: `${delayMs + 34}ms`,
    } as React.CSSProperties;

    const crumbCount = PieceSvg ? 5 : 3;
    const dustCount = PieceSvg ? 2 : 1;

    return (
      <div
        key={square}
        data-square={square}
        data-border="true"
        className="relative w-full h-full overflow-visible pointer-events-none"
      >
        {/* Slab A */}
        <div
          className="chalk-slab absolute inset-0 shadow-[inset_0_0_0_1px_rgba(255,252,240,0.35)]"
          style={slabAStyle}
          aria-hidden="true"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-white/22 via-transparent to-black/10" />
        </div>

        {/* Slab B */}
        <div
          className="chalk-slab absolute inset-0 shadow-[inset_0_0_0_1px_rgba(255,252,240,0.35)]"
          style={slabBStyle}
          aria-hidden="true"
        >
          <div className="absolute inset-0 bg-gradient-to-tl from-white/18 via-transparent to-black/15" />
        </div>

        {/* Hairline chalk fracture vein flashing right before slabs cleave apart */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full z-20 pointer-events-none"
          aria-hidden="true"
        >
          <path
            d={crackPath}
            fill="none"
            stroke={`rgba(${boardTheme.dustRgb}, 0.96)`}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="chalk-crack-path"
            style={{ animationDelay: `${Math.max(0, delayMs - 30)}ms` }}
          />
        </svg>

        {/* Chess piece fractures into 3 brittle chalk shards tumbling independently */}
        {PieceSvg && (
          <div className="absolute inset-[6%] z-30 overflow-visible" aria-hidden="true">
            {PIECE_SHARD_CLIPS.map((clip, shardIdx) => {
              const lateralDir = shardIdx === 0 ? -1 : shardIdx === 1 ? 1 : outX * 0.6;
              const shardStyle = {
                clipPath: clip,
                '--px': `${Math.round(outX * 52 + lateralDir * (22 + hash2(rowIdx, colIdx, 20 + shardIdx) * 34))}px`,
                '--py': `${Math.round(135 + shardIdx * 38 + hash2(rowIdx, colIdx, 30 + shardIdx) * 90)}px`,
                '--prot': `${Math.round(lateralDir * (42 + hash2(rowIdx, colIdx, 40 + shardIdx) * 78))}deg`,
                '--prx': `${Math.round(35 + hash2(rowIdx, colIdx, 50 + shardIdx) * 55)}deg`,
                '--pry': `${Math.round((shardIdx % 2 === 0 ? -1 : 1) * (22 + hash2(rowIdx, colIdx, 60 + shardIdx) * 40))}deg`,
                animationDelay: `${delayMs + shardIdx * 28}ms`,
              } as React.CSSProperties;

              return (
                <div
                  key={`${square}-shard-${shardIdx}`}
                  className="chalk-piece-shard absolute inset-0"
                  style={shardStyle}
                >
                  <PieceSvg svgStyle={{ width: '100%', height: '100%', display: 'block' }} />
                </div>
              );
            })}
          </div>
        )}

        {/* Powdery translucent chalk dust plumes */}
        {Array.from({ length: dustCount }, (_, dIdx) => {
          const dustStyle = {
            left: `${24 + hash2(rowIdx, colIdx, 70 + dIdx) * 52}%`,
            top: `${24 + hash2(rowIdx, colIdx, 75 + dIdx) * 52}%`,
            width: PieceSvg ? '88%' : '66%',
            height: PieceSvg ? '88%' : '66%',
            marginLeft: PieceSvg ? '-44%' : '-33%',
            marginTop: PieceSvg ? '-44%' : '-33%',
            background: `radial-gradient(circle, rgba(${boardTheme.dustRgb},0.52) 0%, rgba(${boardTheme.dustRgb},0.2) 45%, rgba(${boardTheme.dustRgb},0) 74%)`,
            '--dx': `${Math.round(outX * 34 + (hash2(rowIdx, colIdx, 80 + dIdx) - 0.5) * 38)}px`,
            '--dy': `${Math.round(24 + hash2(rowIdx, colIdx, 85 + dIdx) * 48)}px`,
            '--dscale': `${(1.9 + hash2(rowIdx, colIdx, 90 + dIdx) * 0.9).toFixed(2)}`,
            animationDelay: `${delayMs + dIdx * 80 + 50}ms`,
          } as React.CSSProperties;

          return (
            <span
              key={`${square}-dust-${dIdx}`}
              className="chalk-dust absolute rounded-full z-20"
              style={dustStyle}
              aria-hidden="true"
            />
          );
        })}

        {/* Crisp angular chalk crumbs & chips */}
        {Array.from({ length: crumbCount }, (_, kIdx) => {
          const isPieceDust = PieceSvg && kIdx < 2;
          const chipColor = isPieceDust
            ? piece?.color === 'w'
              ? `rgb(${boardTheme.dustRgb})`
              : '#A6A49C'
            : kIdx % 2 === 0
              ? `rgb(${boardTheme.dustRgb})`
              : light
                ? boardTheme.boardLight
                : boardTheme.boardDark;
          const size = 4 + Math.round(hash2(rowIdx, colIdx, 100 + kIdx) * 6);
          const crumbStyle = {
            left: `${18 + hash2(rowIdx, colIdx, 110 + kIdx) * 64}%`,
            top: `${16 + hash2(rowIdx, colIdx, 120 + kIdx) * 64}%`,
            width: `${size}px`,
            height: `${Math.max(3, Math.round(size * 0.72))}px`,
            backgroundColor: chipColor,
            clipPath: 'polygon(12% 0%, 100% 18%, 84% 100%, 0% 78%)',
            '--cx': `${Math.round(outX * 48 + (hash2(rowIdx, colIdx, 130 + kIdx) - 0.5) * 90)}px`,
            '--cy': `${Math.round(115 + hash2(rowIdx, colIdx, 140 + kIdx) * 165)}px`,
            '--crot': `${Math.round((kIdx % 2 === 0 ? 1 : -1) * (160 + hash2(rowIdx, colIdx, 150 + kIdx) * 260))}deg`,
            animationDelay: `${delayMs + 40 + Math.round(hash2(rowIdx, colIdx, 160 + kIdx) * 150)}ms`,
          } as React.CSSProperties;

          return (
            <span
              key={`${square}-crumb-${kIdx}`}
              className="chalk-crumb absolute z-40"
              style={crumbStyle}
              aria-hidden="true"
            />
          );
        })}
      </div>
    );
  };

  // While collapsing, split into the falling brittle-chalk outer ring and rising inner 6x6 board
  const renderBoardContent = () => {
    if (isCollapsing) {
      return (
        <div
          className="collapse-stage collapse-tremor relative w-full h-full overflow-visible rounded-[6px]"
          data-testid="chess-board"
          data-board-size="collapsing"
        >
          {/* Subtle recessed board void underneath */}
          <div
            className="absolute inset-0 rounded-[6px] bg-[#1E1D1A]/85 shadow-inner pointer-events-none"
            aria-hidden="true"
          />

          {/* Inner 6x6 rises smoothly from inset 12.5% to full 100% */}
          <div className="absolute inset-[12.5%] grid grid-cols-6 grid-rows-6 inner-board-expanding rounded-[6px] overflow-hidden">
            {ranks
              .filter((r) => r !== '1' && r !== '8')
              .map((rank, rIdx) =>
                files
                  .filter((f) => f !== 'a' && f !== 'h')
                  .map((file, cIdx) => {
                    const sq = `${file}${rank}`;
                    return renderSquareCell(sq, rIdx, cIdx, 6);
                  }),
              )}
            {/* Crisp white-chalk seam flash right as the outer ring breaks free */}
            <div className="chalk-seam-ring absolute inset-0 rounded-[6px] z-30" aria-hidden="true" />
          </div>

          {/* Outer 28 border tiles shatter into chalk slabs, crumbling pieces, dust & chips */}
          <div className="absolute inset-0 grid grid-cols-8 grid-rows-8 pointer-events-none z-30 overflow-visible">
            {ranks.map((rank, rIdx) =>
              files.map((file, cIdx) => {
                const sq = `${file}${rank}`;
                if (!isBorderSquare(sq)) {
                  return <div key={sq} className="w-full h-full" />;
                }
                return renderChalkCollapseTile(sq, rIdx, cIdx);
              }),
            )}
          </div>
        </div>
      );
    }

    const gridColsClass = renderAsSixBySix
      ? 'grid-cols-6 grid-rows-6'
      : 'grid-cols-8 grid-rows-8';
    const gridSize = renderAsSixBySix ? 6 : 8;

    return (
      <div
        ref={boardRef}
        className={`relative w-full h-full grid ${gridColsClass} rounded-[6px] overflow-hidden shadow-[0_8px_28px_rgba(0,0,0,0.42)]`}
        data-testid="chess-board"
        data-board-size={renderAsSixBySix ? '6x6' : '8x8'}
      >
        {ranks.map((rank, rIdx) =>
          files.map((file, cIdx) => renderSquareCell(`${file}${rank}`, rIdx, cIdx, gridSize)),
        )}
      </div>
    );
  };

  const FloatingDragPiece = dragState?.hasMoved ? defaultPieces[dragState.pieceKey] : null;

  return (
    <div className={showBoardFrame ? 'board-table-frame w-full' : 'w-full'}>
      <div className="relative w-full aspect-square select-none">
        {renderBoardContent()}

      {/* Pawn promotion picker overlay */}
      {pendingPromotion && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/50 rounded-[6px]"
          role="dialog"
          aria-label="Choose promotion piece"
        >
          <div className="modal-pop flex items-center gap-2 bg-[#262522] p-3 rounded-lg border border-white/15 shadow-2xl">
            <span className="text-xs font-extrabold text-[#B8B5AE] pr-1 hidden sm:inline">
              Promote to
            </span>
            {PROMO_CHOICES.map((p) => {
              const key = `${pendingPromotion.color}${p.toUpperCase()}`;
              const PieceSvg = defaultPieces[key];
              return (
                <button
                  key={p}
                  type="button"
                  aria-label={`Promote to ${PIECE_NAME[p]}`}
                  onClick={() => {
                    onMove(pendingPromotion.from, pendingPromotion.to, p);
                    setPendingPromotion(null);
                  }}
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg bg-[#EBECD0] hover:bg-[#F6F669] transition-colors flex items-center justify-center p-1.5 shadow cursor-pointer"
                >
                  {PieceSvg && <PieceSvg svgStyle={{ width: '100%', height: '100%' }} />}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setPendingPromotion(null)}
              className="ml-1 px-2.5 py-1.5 text-xs font-bold text-[#B8B5AE] hover:text-white rounded-md hover:bg-[#383632]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Game-over modal overlay positioned over the board */}
      {overlay}

      {/* Floating dragged piece following cursor/finger */}
      {FloatingDragPiece && dragState && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{
            left: dragState.clientX,
            top: dragState.clientY,
            width: 68,
            height: 68,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <FloatingDragPiece svgStyle={{ width: '100%', height: '100%', display: 'block' }} />
        </div>
      )}
      </div>
    </div>
  );
}
