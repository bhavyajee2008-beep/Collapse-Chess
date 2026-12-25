import { X } from 'lucide-react';

interface RulesModalProps {
  onClose: () => void;
}

export function RulesModal({ onClose }: RulesModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
      onClick={onClose}
    >
      <div
        className="modal-pop w-full max-w-lg bg-[#262522] rounded-lg border border-white/[0.1] shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <h2 id="rules-modal-title" className="text-xl font-extrabold text-white">
            How Collapse Chess Works
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#B8B5AE] hover:bg-[#383632] hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 text-[15px] leading-relaxed text-[#D8D5CF]">
          <p>
            Standard chess applies until both players finish their 10th move. Right after Black’s
            10th move, the <strong className="text-white">28 outer border squares</strong> (files{' '}
            <strong className="text-white">a</strong> &amp; <strong className="text-white">h</strong>,
            ranks <strong className="text-white">1</strong> &amp;{' '}
            <strong className="text-white">8</strong>) drop away—leaving an intense 6×6 board from{' '}
            <strong className="text-white">b2</strong> to <strong className="text-white">g7</strong>.
          </p>

          <div className="bg-[#302E2B] rounded-lg p-4 border border-[#81B64C]/35">
            <h3 className="font-extrabold text-[#A2D06D] mb-1">Save your king early</h3>
            <p className="text-sm text-[#D8D5CF]">
              Both kings start on the border (<strong className="text-white">e1</strong> and{' '}
              <strong className="text-white">e8</strong>). Step off the back rank within 10 moves,
              for example <strong className="text-white">1. e4</strong> then{' '}
              <strong className="text-white">2. Ke2</strong>. Castling will not save your king
              because <strong className="text-white">g1</strong> and{' '}
              <strong className="text-white">c1</strong> are also border squares.
            </p>
          </div>

          <ol className="space-y-3 list-decimal list-inside marker:font-extrabold marker:text-[#81B64C]">
            <li>
              <strong className="text-white">One-time trigger:</strong> The collapse happens once,
              right after Black’s 10th move (ply 20).
            </li>
            <li>
              <strong className="text-white">Pieces removed:</strong> Every piece left on a border
              square falls off and is removed from play.
            </li>
            <li>
              <strong className="text-white">King survival:</strong> If your king is on the border
              at the drop, you lose. If both kings are on the border, the game is a draw.
            </li>
            <li>
              <strong className="text-white">Early finish:</strong> Checkmate, stalemate,
              resignation, or draw before move 10 ends the game normally.
            </li>
            <li>
              <strong className="text-white">6×6 endgame:</strong> After the drop, no piece can move
              to or through removed squares, and castling is disabled.
            </li>
            <li>
              <strong className="text-white">Early promotion:</strong> White promotes on rank{' '}
              <strong className="text-white">7</strong>, Black on rank{' '}
              <strong className="text-white">2</strong>. Pawns already standing there when the board
              collapses promote to queens immediately.
            </li>
            <li>
              <strong className="text-white">Result check:</strong> Right after removal and
              auto-promotion, checkmate, stalemate, and insufficient material are re-evaluated on
              the 6×6 board.
            </li>
          </ol>

          <p className="text-sm text-[#A8A59E]">
            Clocks keep ticking straight through the drop, and the outer ring shatters like brittle
            chalk right after Black’s 10th move.
          </p>
        </div>

        <div className="px-5 py-3.5 border-t border-white/[0.08] flex justify-end">
          <button type="button" onClick={onClose} className="btn-primary px-6 py-2 text-sm">
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
