import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Copy,
  Check,
  FileText,
  Flag,
  Handshake,
  RotateCw,
  Undo2,
  Volume2,
  VolumeX,
  WifiOff,
  Plus,
} from 'lucide-react';
import type { CollapseCountdown } from '../game/collapse';
import { buildPgnText } from '../game/history';
import type { GameStatus, GameVariant, GameWinner, PlayerColor } from '../game/types';

interface GamePanelProps {
  mode: 'local' | 'online';
  variant: GameVariant;
  gameId?: string;
  status: GameStatus;
  turnLabel: string;
  countdown: CollapseCountdown;
  opponentDisconnected: boolean;
  moves: string[];
  viewPly: number;
  livePly: number;
  myColor: PlayerColor | 'both' | 'spectator';
  drawOffer: PlayerColor | '';
  timeControlLabel: string;
  whiteName: string;
  blackName: string;
  winner: GameWinner;
  reason: string;
  soundEnabled: boolean;
  canUndo?: boolean;
  onSelectPly: (ply: number) => void;
  onFlipBoard: () => void;
  onToggleSound: () => void;
  onUndo?: () => void;
  onResign: () => void;
  onDrawAction: (action: 'offer' | 'accept' | 'decline') => void;
  onNewGame: () => void;
}

export function GamePanel({
  mode,
  variant,
  gameId,
  status,
  turnLabel,
  countdown,
  opponentDisconnected,
  moves,
  viewPly,
  livePly,
  myColor,
  drawOffer,
  timeControlLabel,
  whiteName,
  blackName,
  winner,
  reason,
  soundEnabled,
  canUndo = false,
  onSelectPly,
  onFlipBoard,
  onToggleSound,
  onUndo,
  onResign,
  onDrawAction,
  onNewGame,
}: GamePanelProps) {
  const [confirmResign, setConfirmResign] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPgn, setCopiedPgn] = useState(false);
  const moveEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (viewPly === livePly) {
      moveEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [moves.length, viewPly, livePly]);

  useEffect(() => {
    if (status !== 'active') setConfirmResign(false);
  }, [status]);

  // Build pairs for two-column chess.com move list
  const moveRows: { num: number; white: string; whitePly: number; black?: string; blackPly?: number }[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    moveRows.push({
      num: Math.floor(i / 2) + 1,
      white: moves[i],
      whitePly: i + 1,
      black: moves[i + 1],
      blackPly: moves[i + 1] !== undefined ? i + 2 : undefined,
    });
  }

  const isPlayer = myColor === 'white' || myColor === 'black' || myColor === 'both';
  const incomingDrawOffer =
    status === 'active' &&
    drawOffer !== '' &&
    (myColor === 'white' || myColor === 'black') &&
    drawOffer !== myColor;
  const sentDrawOffer =
    status === 'active' &&
    drawOffer !== '' &&
    (myColor === 'white' || myColor === 'black') &&
    drawOffer === myColor;

  const isStandard = variant === 'standard';
  const progressCount = countdown.isCollapsed ? 10 : Math.min(10, Math.floor(livePly / 2));

  const copyShareUrl = () => {
    if (!gameId) return;
    const url = `${window.location.origin}/game/${gameId}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const copyPgn = () => {
    const pgn = buildPgnText({
      whiteName,
      blackName,
      moves,
      winner,
      reason,
      timeControlLabel,
      variant,
    });
    navigator.clipboard?.writeText(pgn).catch(() => {});
    setCopiedPgn(true);
    window.setTimeout(() => setCopiedPgn(false), 1800);
  };

  return (
    <aside
      aria-label="Game controls and move history"
      className="w-full md:w-[320px] lg:w-[356px] shrink-0 bg-[var(--theme-panel)] rounded-xl border border-white/[0.08] flex flex-col overflow-hidden md:self-stretch md:max-h-[min(780px,calc(100vh-44px))] shadow-[0_14px_34px_rgba(0,0,0,0.34)]"
    >
      {/* Top: Calm collapse countdown meter */}
      <div
        className="px-4 py-3.5 border-b border-white/[0.08] bg-[var(--theme-panel-alt)]"
        data-testid="collapse-counter"
      >
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-lg font-extrabold text-white tracking-tight">
            {countdown.headline}
          </div>
          <span
            className={`text-xs font-bold tabular-nums ${
              countdown.isCollapsed ? 'text-[var(--theme-accent)]' : 'text-[#C2BFB9]'
            }`}
          >
            {countdown.subline}
          </span>
        </div>

        {/* 10-move progress track (Collapse Chess only) */}
        {!isStandard && (
          <div className="grid grid-cols-10 gap-1 mt-2.5" aria-hidden="true">
            {Array.from({ length: 10 }, (_, idx) => {
              const moveNum = idx + 1;
              const filled = moveNum <= progressCount;
              return (
                <div
                  key={moveNum}
                  className="h-1.5 rounded-[2px] transition-colors"
                  style={{
                    backgroundColor: filled ? 'var(--theme-accent)' : 'rgba(255,255,255,0.1)',
                  }}
                />
              );
            })}
          </div>
        )}

        <div className="mt-2 flex items-center justify-between text-xs text-[#A8A59E]">
          <span>{status === 'active' ? turnLabel : status === 'finished' ? 'Game over' : 'Waiting'}</span>
          <span className="tabular-nums">{isStandard ? `Standard 8×8 · ${timeControlLabel}` : timeControlLabel}</span>
        </div>
      </div>

      {/* Disconnect alert */}
      {opponentDisconnected && status === 'active' && (
        <div className="px-4 py-2.5 bg-[#46361D] border-b border-[#F0A73A]/30 flex items-center gap-2 text-xs font-bold text-[#FFD180]">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Opponent disconnected</span>
        </div>
      )}

      {/* Incoming draw offer */}
      {incomingDrawOffer && (
        <div className="px-4 py-3 bg-[#33312D] border-b border-white/[0.08] flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-white">Opponent offered a draw</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onDrawAction('accept')}
              className="px-3 py-1 rounded bg-[#81B64C] text-white text-xs font-extrabold hover:bg-[#91C85A] cursor-pointer"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => onDrawAction('decline')}
              className="px-2.5 py-1 rounded bg-[#474540] text-[#EDEDED] text-xs font-bold hover:bg-[#57544E] cursor-pointer"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {/* Room / Moves utility strip */}
      <div className="px-4 py-2 border-b border-white/[0.06] flex items-center justify-between gap-2 text-xs text-[#A8A59E]">
        <span className="truncate">
          {myColor === 'spectator'
            ? `Spectating · Room ${gameId}`
            : mode === 'online' && gameId
              ? `Room ${gameId} · ${myColor}`
              : `${moves.length} ${moves.length === 1 ? 'ply' : 'plies'}`}
        </span>
        <div className="flex items-center gap-3 shrink-0">
          {moves.length > 0 && (
            <button
              type="button"
              onClick={copyPgn}
              className="inline-flex items-center gap-1 font-bold text-[#C2BFB9] hover:text-white cursor-pointer"
              title="Copy PGN notation"
            >
              {copiedPgn ? (
                <Check className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
              ) : (
                <FileText className="w-3.5 h-3.5" />
              )}
              <span>{copiedPgn ? 'Copied' : 'PGN'}</span>
            </button>
          )}
          {mode === 'online' && gameId && status !== 'finished' && (
            <button
              type="button"
              onClick={copyShareUrl}
              className="inline-flex items-center gap-1 font-bold text-[#C2BFB9] hover:text-white cursor-pointer"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedLink ? 'Copied' : 'Link'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Two-column move list */}
      <div
        className="flex-1 overflow-y-auto min-h-[150px] md:min-h-[240px] divide-y divide-white/[0.03]"
        aria-label="Move list"
      >
        {moveRows.length === 0 ? (
          <div className="h-full min-h-[120px] flex items-center justify-center px-6 text-center text-sm text-[#8D8A84]">
            No moves yet. Make the first move on the board.
          </div>
        ) : (
          <div className="py-1">
            {moveRows.map((row) => (
              <div
                key={row.num}
                className={`grid grid-cols-[44px_1fr_1fr] items-center px-2 py-0.5 text-sm tabular-nums ${
                  row.num % 2 === 0 ? 'bg-[#2B2A26]' : 'bg-transparent'
                } ${!isStandard && row.num === 10 ? 'border-b border-[#81B64C]/45' : ''}`}
              >
                <span className="text-[#8D8A84] font-bold text-xs pl-2">{row.num}.</span>
                <button
                  type="button"
                  onClick={() => onSelectPly(row.whitePly)}
                  className={`text-left px-2 py-1 rounded font-bold transition-colors truncate cursor-pointer ${
                    viewPly === row.whitePly
                      ? 'bg-[#48453F] text-white'
                      : 'text-[#D8D5CF] hover:bg-[#383632]'
                  }`}
                >
                  {row.white}
                </button>
                {row.black ? (
                  <button
                    type="button"
                    onClick={() => onSelectPly(row.blackPly!)}
                    className={`text-left px-2 py-1 rounded font-bold transition-colors truncate cursor-pointer ${
                      viewPly === row.blackPly
                        ? 'bg-[#48453F] text-white'
                        : 'text-[#D8D5CF] hover:bg-[#383632]'
                    }`}
                  >
                    {row.black}
                  </button>
                ) : (
                  <span />
                )}
              </div>
            ))}
            {!isStandard && livePly >= 20 && (
              <div
                className="px-4 py-1.5 text-center text-xs font-bold text-[var(--theme-accent)] bg-white/[0.04]"
              >
                Outer ring collapsed · 6×6 begins
              </div>
            )}
            <div ref={moveEndRef} />
          </div>
        )}
      </div>

      {/* Step navigation arrows + flip + mute */}
      <div className="px-2.5 py-2 border-t border-white/[0.08] bg-black/20 flex items-center justify-between gap-0.5">
        <button
          type="button"
          onClick={() => onSelectPly(0)}
          disabled={viewPly <= 0}
          aria-label="Go to starting position"
          className="flex-1 h-9 rounded flex items-center justify-center text-[#C2BFB9] hover:bg-[var(--theme-panel-hover)] hover:text-white disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer"
        >
          <ChevronsLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onSelectPly(Math.max(0, viewPly - 1))}
          disabled={viewPly <= 0}
          aria-label="Previous move"
          className="flex-1 h-9 rounded flex items-center justify-center text-[#C2BFB9] hover:bg-[var(--theme-panel-hover)] hover:text-white disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => onSelectPly(Math.min(livePly, viewPly + 1))}
          disabled={viewPly >= livePly}
          aria-label="Next move"
          className="flex-1 h-9 rounded flex items-center justify-center text-[#C2BFB9] hover:bg-[var(--theme-panel-hover)] hover:text-white disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => onSelectPly(livePly)}
          disabled={viewPly >= livePly}
          aria-label="Jump to live position"
          className="flex-1 h-9 rounded flex items-center justify-center text-[#C2BFB9] hover:bg-[var(--theme-panel-hover)] hover:text-white disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer"
        >
          <ChevronsRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onFlipBoard}
          aria-label="Flip board"
          title="Flip board (F)"
          className="flex-1 h-9 rounded flex items-center justify-center text-[#C2BFB9] hover:bg-[var(--theme-panel-hover)] hover:text-white cursor-pointer"
        >
          <RotateCw className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
          title={soundEnabled ? 'Mute sound (M)' : 'Unmute sound (M)'}
          className="flex-1 h-9 rounded flex items-center justify-center text-[#C2BFB9] hover:bg-[var(--theme-panel-hover)] hover:text-white cursor-pointer"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-[#9E9B95]" />}
        </button>
      </div>

      {/* Bottom game actions */}
      <div className="px-3 py-3 border-t border-white/[0.08] bg-[var(--theme-panel)] flex items-center gap-2">
        {status === 'active' && isPlayer ? (
          confirmResign ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setConfirmResign(false);
                  onResign();
                }}
                className="flex-1 py-2.5 rounded-lg bg-[#C93B3B] hover:bg-[#DC4848] text-white text-sm font-extrabold cursor-pointer"
              >
                Confirm Resign
              </button>
              <button
                type="button"
                onClick={() => setConfirmResign(false)}
                className="px-4 py-2.5 rounded-lg bg-[#3C3A36] hover:bg-[#494742] text-white text-sm font-bold cursor-pointer"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              {mode === 'local' && onUndo && (
                <button
                  type="button"
                  onClick={onUndo}
                  disabled={!canUndo}
                  aria-label="Undo last move"
                  title="Undo last move"
                  className="btn-secondary py-2.5 px-3 text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Undo2 className="w-4 h-4" />
                  <span className="hidden sm:inline">Undo</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onDrawAction('offer')}
                disabled={sentDrawOffer}
                className="btn-secondary flex-1 py-2.5 px-3 text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Handshake className="w-4 h-4" />
                <span>{sentDrawOffer ? 'Draw Sent' : 'Draw'}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmResign(true)}
                className="btn-secondary flex-1 py-2.5 px-3 text-sm flex items-center justify-center gap-1.5 hover:text-[#FF9E9E] cursor-pointer"
              >
                <Flag className="w-4 h-4" />
                <span>Resign</span>
              </button>
            </>
          )
        ) : (
          <button
            type="button"
            onClick={onNewGame}
            className="btn-primary w-full py-2.5 px-4 text-sm flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New game</span>
          </button>
        )}
      </div>
    </aside>
  );
}
