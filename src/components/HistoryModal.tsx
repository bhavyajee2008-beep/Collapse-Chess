import { Trash2, Trophy, X } from 'lucide-react';
import { computeRecordStats, type MatchRecord } from '../game/history';

interface HistoryModalProps {
  history: MatchRecord[];
  onClear: () => void;
  onClose: () => void;
}

function formatDateShort(ms: number): string {
  try {
    return new Date(ms).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export function HistoryModal({ history, onClear, onClose }: HistoryModalProps) {
  const stats = computeRecordStats(history);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-modal-title"
      onClick={onClose}
    >
      <div
        className="modal-pop w-full max-w-lg bg-[var(--theme-panel)] rounded-xl border border-white/[0.1] shadow-2xl overflow-hidden max-h-[86vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div>
            <h2 id="history-modal-title" className="text-xl font-extrabold text-white">
              Match History
            </h2>
            <p className="text-xs text-[#A8A59E] mt-0.5">
              Saved privately on this device.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close match history"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#B8B5AE] hover:bg-[var(--theme-panel-hover)] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary strip */}
        <div className="grid grid-cols-4 gap-px bg-white/[0.06] border-b border-white/[0.08]">
          {[
            { label: 'Played', value: stats.total },
            { label: 'Wins', value: stats.wins },
            { label: 'Draws', value: stats.draws },
            { label: 'Collapse KO', value: stats.collapseWins },
          ].map((item) => (
            <div key={item.label} className="bg-[var(--theme-panel-alt)] px-3 py-3 text-center">
              <div className="text-lg font-extrabold text-white tabular-nums">{item.value}</div>
              <div className="text-[11px] font-bold text-[#9E9B95] mt-0.5">{item.label}</div>
            </div>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {history.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Trophy className="w-8 h-8 text-[#6E6B65] mx-auto" />
              <div className="text-sm font-bold text-[#C2BFB9]">No finished games yet</div>
              <p className="text-xs text-[#8D8A84]">
                Complete a local or online match and it will appear here automatically.
              </p>
            </div>
          ) : (
            history.map((m) => {
              const outcomeText =
                m.winner === 'draw'
                  ? 'Draw'
                  : m.myColor === 'both'
                    ? `${m.winner === 'white' ? 'White' : 'Black'} won`
                    : m.winner === m.myColor
                      ? 'Victory'
                      : 'Defeat';
              const outcomeTone =
                outcomeText === 'Victory'
                  ? 'text-[var(--theme-accent)]'
                  : outcomeText === 'Draw'
                    ? 'text-[#D6D3CC]'
                    : outcomeText === 'Defeat'
                      ? 'text-[#C2BFB9]'
                      : 'text-white';
              const fullMoves = Math.max(1, Math.ceil(m.ply / 2));

              return (
                <div
                  key={m.id}
                  className="bg-[var(--theme-panel-alt)] rounded-lg border border-white/[0.06] px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-white truncate">
                      <span className="truncate">{m.whiteName}</span>
                      <span className="text-[#7E7B75] font-semibold">vs</span>
                      <span className="truncate">{m.blackName}</span>
                    </div>
                    <div className="text-xs text-[#A8A59E] mt-0.5 truncate">
                      {m.variant === 'standard' ? 'Normal' : 'Collapse'} · {m.reason} · {fullMoves} moves · {m.timeControlLabel} · {formatDateShort(m.finishedAtMs)}
                    </div>
                  </div>
                  <div className={`text-xs font-extrabold shrink-0 ${outcomeTone}`}>
                    {outcomeText}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-white/[0.08] flex items-center justify-between gap-2">
          {history.length > 0 ? (
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A8A59E] hover:text-white cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear history</span>
            </button>
          ) : (
            <span />
          )}
          <button type="button" onClick={onClose} className="btn-primary px-6 py-2 text-sm cursor-pointer">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
