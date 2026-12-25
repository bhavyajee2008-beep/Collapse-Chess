import { defaultPieces } from 'react-chessboard';
import { Infinity as InfinityIcon, WifiOff } from 'lucide-react';
import { formatClockMs } from '../game/timeControl';
import type { PieceType, PlayerColor } from '../game/types';

interface PlayerBarProps {
  name: string;
  color: PlayerColor;
  isTurn: boolean;
  clockMs: number;
  isUnlimited: boolean;
  capturedPieces: PieceType[];
  materialAdvantage: number; // positive means THIS player is ahead
  disconnected?: boolean;
  isYou?: boolean;
}

export function PlayerBar({
  name,
  color,
  isTurn,
  clockMs,
  isUnlimited,
  capturedPieces,
  materialAdvantage,
  disconnected = false,
  isYou = false,
}: PlayerBarProps) {
  const isLowTime = !isUnlimited && clockMs > 0 && clockMs < 20_000;
  const isOut = !isUnlimited && clockMs <= 0;
  const oppColorPrefix = color === 'white' ? 'b' : 'w';

  const avatarPieceKey = color === 'white' ? 'wK' : 'bK';
  const AvatarSvg = defaultPieces[avatarPieceKey];

  return (
    <div
      className="flex items-center justify-between gap-3 py-2 px-1 w-full select-none"
      data-testid={`player-bar-${color}`}
    >
      {/* Left: Avatar, Name, Captured pieces & Material score */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`w-10 h-10 rounded-lg shrink-0 flex items-center justify-center p-1 border ${
            color === 'white'
              ? 'bg-[#D7D8C5] border-white/25'
              : 'bg-[#1F1E1B] border-white/15'
          }`}
          aria-hidden="true"
        >
          {AvatarSvg && <AvatarSvg svgStyle={{ width: '100%', height: '100%' }} />}
        </div>

        <div className="min-w-0 flex flex-col justify-center">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-extrabold text-[15px] text-white truncate max-w-[140px] sm:max-w-[220px]">
              {name || (color === 'white' ? 'White' : 'Black')}
            </span>
            {isYou && (
              <span className="text-xs font-semibold text-[#A8A59E] shrink-0">
                (you)
              </span>
            )}
            {disconnected && (
              <span
                className="inline-flex items-center gap-1 text-xs font-bold text-[#F0A73A] shrink-0"
                title="Opponent disconnected"
              >
                <WifiOff className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Disconnected</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5 h-5 min-w-0 overflow-hidden">
            {capturedPieces.slice(0, 14).map((type, idx) => {
              const key = `${oppColorPrefix}${type.toUpperCase()}`;
              const PieceSvg = defaultPieces[key];
              if (!PieceSvg) return null;
              return (
                <span key={`${key}-${idx}`} className="w-[15px] h-[15px] -mr-[2px] opacity-90 shrink-0">
                  <PieceSvg svgStyle={{ width: '100%', height: '100%' }} />
                </span>
              );
            })}
            {materialAdvantage > 0 && (
              <span className="text-xs font-bold text-[#B8B5AE] ml-1.5 tabular-nums shrink-0">
                +{materialAdvantage}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right: Chess clock */}
      <div
        className={`shrink-0 min-w-[82px] sm:min-w-[96px] h-10 px-3 rounded-[6px] flex items-center justify-center font-extrabold text-[19px] sm:text-[21px] tabular-nums tracking-tight transition-colors ${
          isUnlimited
            ? 'bg-[#262522] text-[#A8A59E]'
            : isOut
              ? 'bg-[#9E2B2B] text-white'
              : isTurn
                ? isLowTime
                  ? 'bg-[#D93838] text-white'
                  : 'bg-[#FFFFFF] text-[#1A1A1A] shadow-sm'
                : 'bg-[#262522] text-[#8E8B85]'
        }`}
        aria-label={`${color} clock ${isUnlimited ? 'unlimited' : formatClockMs(clockMs)}`}
      >
        {isUnlimited ? (
          <InfinityIcon className="w-5 h-5" aria-hidden="true" />
        ) : (
          formatClockMs(clockMs)
        )}
      </div>
    </div>
  );
}
