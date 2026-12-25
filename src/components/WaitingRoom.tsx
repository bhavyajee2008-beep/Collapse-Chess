import { useState } from 'react';
import { Check, Copy, Share2, Clock, ArrowLeft, AlertTriangle } from 'lucide-react';
import { getShareUrl, isPrivatePreviewHost } from '../firebase/gameService';
import type { GameDoc } from '../game/types';

interface WaitingRoomProps {
  gameId: string;
  game: GameDoc;
  isCreator: boolean;
  playerName: string;
  onNameChange: (name: string) => void;
  joining: boolean;
  errorMessage?: string | null;
  onJoin: () => void;
  onCancel: () => void;
}

export function WaitingRoom({
  gameId,
  game,
  isCreator,
  playerName,
  onNameChange,
  joining,
  errorMessage,
  onJoin,
  onCancel,
}: WaitingRoomProps) {
  const [copied, setCopied] = useState(false);

  const shareUrl = getShareUrl(gameId);
  const onPrivatePreview = isPrivatePreviewHost();
  const isStandard = game.variant === 'standard';
  const modeLabel = isStandard ? 'Normal Chess' : 'Collapse Chess';
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `Play ${modeLabel} with me! (${game.timeControl.label})\n${shareUrl}`,
  )}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  if (isCreator) {
    return (
      <div className="w-full max-w-md mx-auto px-4 py-10">
        <div className="bg-[#262522] rounded-lg border border-white/[0.08] p-6 shadow-2xl">
          <div className="text-center">
            <h1 className="text-2xl font-extrabold text-white">Waiting for opponent</h1>
            <p className="mt-1.5 text-sm text-[#B8B5AE]">
              Send this link to a friend. No sign-in required.
            </p>
          </div>

          {onPrivatePreview && (
            <div className="mt-4 p-3 rounded-lg bg-[#3C2A1E] border border-[#F0A73A]/45 text-xs text-[#FFE2B2] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#F0A73A]" />
              <p className="leading-relaxed">
                This is a private <strong className="text-white">ais-dev</strong> preview URL, so
                other devices get a 403 error. Open your{' '}
                <strong className="text-white">Published</strong> link or Shared App URL before
                sending the invite link.
              </p>
            </div>
          )}

          <div className="mt-5 flex items-center justify-center gap-2.5 flex-wrap text-xs font-bold text-[#C2BFB9] bg-[#302E2B] rounded-lg py-2.5 px-4">
            <span className="text-white">{isStandard ? 'Normal' : 'Collapse'}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#81B64C]" />
              {game.timeControl.label}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              You play <strong className="text-white capitalize">{game.creatorColor}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums text-white">{gameId}</span>
          </div>

          {/* Share link input + Copy */}
          <div className="mt-5">
            <label htmlFor="share-link-input" className="block text-xs font-bold text-[#C2BFB9] mb-1.5">
              Game link
            </label>
            <div className="flex gap-2">
              <input
                id="share-link-input"
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.target.select()}
                className="flex-1 min-w-0 h-11 px-3 rounded-lg bg-[#302E2B] border border-white/[0.1] text-white text-sm font-semibold focus:outline-none focus:border-[#81B64C]"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="btn-primary px-4 h-11 text-sm inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* WhatsApp share */}
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary mt-3 w-full py-3 px-4 text-sm flex items-center justify-center gap-2 no-underline"
          >
            <Share2 className="w-4 h-4 text-[#81B64C]" />
            <span>Share on WhatsApp</span>
          </a>

          <div className="mt-6 pt-4 border-t border-white/[0.06] flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#A8A59E]">
              Link expires automatically after game ends
            </span>
            <button
              type="button"
              onClick={onCancel}
              className="text-xs font-bold text-[#C2BFB9] hover:text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Friend opening the share link (zero sign-in required!)
  const hostName = game.creatorColor === 'white' ? game.whiteName : game.blackName;
  const yourColor = game.creatorColor === 'white' ? 'black' : 'white';

  return (
    <div className="w-full max-w-md mx-auto px-4 py-10">
      <div className="bg-[#262522] rounded-lg border border-white/[0.08] p-6 shadow-2xl">
        <div className="text-center">
          <h1 className="text-2xl font-extrabold text-white">Join {modeLabel}</h1>
          <p className="mt-1.5 text-sm text-[#B8B5AE]">
            <strong className="text-white">{hostName || 'Your friend'}</strong> invited you to play.
          </p>
        </div>

        <div className="mt-5 flex items-center justify-center gap-2.5 flex-wrap text-xs font-bold text-[#C2BFB9] bg-[#302E2B] rounded-lg py-2.5 px-4">
          <span className="text-white">{isStandard ? 'Normal' : 'Collapse'}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#81B64C]" />
            {game.timeControl.label}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            You play <strong className="text-white capitalize">{yourColor}</strong>
          </span>
        </div>

        <div className="mt-5">
          <label htmlFor="join-name-input" className="block text-xs font-bold text-[#C2BFB9] mb-1.5">
            Your name
          </label>
          <input
            id="join-name-input"
            type="text"
            value={playerName}
            maxLength={32}
            placeholder="Enter your name"
            onChange={(e) => onNameChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !joining) onJoin();
            }}
            className="w-full h-11 px-3.5 rounded-lg bg-[#302E2B] border border-white/[0.1] text-white placeholder-[#7B7872] font-bold text-[15px] focus:border-[#81B64C] focus:outline-none"
          />
        </div>

        {errorMessage && (
          <p className="mt-3 text-xs font-bold text-[#FF8C8C] text-center">{errorMessage}</p>
        )}

        <button
          type="button"
          data-start="true"
          onClick={onJoin}
          disabled={joining}
          className="btn-primary mt-5 w-full py-3.5 text-[17px] cursor-pointer"
        >
          {joining ? 'Joining game...' : 'Join game'}
        </button>

        <button
          type="button"
          onClick={onCancel}
          className="mt-3 w-full py-2 text-xs font-bold text-[#A8A59E] hover:text-white cursor-pointer"
        >
          Back to home
        </button>
      </div>
    </div>
  );
}
