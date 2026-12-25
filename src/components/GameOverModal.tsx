import { Crown, Handshake, RotateCcw, PlusCircle, Eye } from 'lucide-react';
import type { GameVariant, GameWinner } from '../game/types';

interface GameOverModalProps {
  winner: GameWinner;
  reason: string;
  ply: number;
  removedOnCollapse: number;
  timeControlLabel: string;
  variant?: GameVariant;
  rematchPending?: boolean;
  opponentOfferedRematch?: boolean;
  isSpectator?: boolean;
  isOnline?: boolean;
  onRematch: () => void;
  onNewGame: () => void;
  onReview: () => void;
}

export function GameOverModal({
  winner,
  reason,
  ply,
  removedOnCollapse,
  timeControlLabel,
  variant = 'collapse',
  rematchPending = false,
  opponentOfferedRematch = false,
  isSpectator = false,
  isOnline = false,
  onRematch,
  onNewGame,
  onReview,
}: GameOverModalProps) {
  const headline =
    winner === 'white'
      ? 'White Wins!'
      : winner === 'black'
        ? 'Black Wins!'
        : 'Draw';

  const isDraw = winner === 'draw';
  const fullMoves = Math.max(1, Math.ceil(ply / 2));

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/50 rounded-[6px]"
      role="dialog"
      aria-modal="true"
      aria-label="Game over"
    >
      <div className="modal-pop w-full max-w-[320px] bg-[#262522] rounded-lg border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.65)] overflow-hidden">
        <div
          className={`px-5 py-4 text-center border-b border-white/[0.08] ${
            isDraw ? 'bg-[#383632]' : 'bg-[#2E3824]'
          }`}
        >
          <div className="flex items-center justify-center mb-2">
            {isDraw ? (
              <Handshake className="w-8 h-8 text-[#D8D5CF]" />
            ) : (
              <Crown className="w-8 h-8 text-[#F5C542]" />
            )}
          </div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight">{headline}</h2>
          <p className="text-sm font-semibold text-[#C2BFB9] mt-0.5">{reason || 'Game complete'}</p>
        </div>

        <div className="px-5 py-3 flex items-center justify-between text-center border-b border-white/[0.08] bg-[#2B2A26]">
          <div className="flex-1">
            <div className="text-lg font-extrabold text-white tabular-nums">{fullMoves}</div>
            <div className="text-[11px] font-bold text-[#9E9B95]">Moves</div>
          </div>
          {variant !== 'standard' && (
            <>
              <div className="w-px h-7 bg-white/[0.08]" />
              <div className="flex-1">
                <div className="text-lg font-extrabold text-white tabular-nums">{removedOnCollapse}</div>
                <div className="text-[11px] font-bold text-[#9E9B95]">Dropped</div>
              </div>
            </>
          )}
          <div className="w-px h-7 bg-white/[0.08]" />
          <div className="flex-1">
            <div className="text-sm font-extrabold text-white tabular-nums">{timeControlLabel}</div>
            <div className="text-[11px] font-bold text-[#9E9B95]">Clock</div>
          </div>
        </div>

        <div className="p-4 flex flex-col gap-2.5">
          {!isSpectator && (
            <button
              type="button"
              onClick={onRematch}
              disabled={rematchPending}
              className="btn-primary w-full py-3 px-4 text-[15px] flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>
                {rematchPending
                  ? 'Creating rematch...'
                  : opponentOfferedRematch
                    ? 'Join Rematch'
                    : 'Rematch'}
              </span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onNewGame}
              className="btn-secondary py-2.5 px-3 text-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>New game</span>
            </button>
            <button
              type="button"
              onClick={onReview}
              className="btn-secondary py-2.5 px-3 text-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              <span>Review</span>
            </button>
          </div>

          {isOnline && (
            <p className="text-[11px] text-center text-[#9E9B95] pt-0.5">
              This invite link is now inactive for new visitors.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
