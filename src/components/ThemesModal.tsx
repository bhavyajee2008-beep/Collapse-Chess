import { Check, Sparkles, X } from 'lucide-react';
import { BOARD_THEMES, COLLAPSE_STYLES } from '../game/themes';
import type { BoardThemeId, CollapseStyleId, UserSettings } from '../game/types';

interface ThemesModalProps {
  settings: UserSettings;
  onChange: (next: UserSettings) => void;
  onPreviewCollapse?: () => void;
  onClose: () => void;
}

export function ThemesModal({
  settings,
  onChange,
  onPreviewCollapse,
  onClose,
}: ThemesModalProps) {
  const selectTheme = (boardTheme: BoardThemeId) => {
    onChange({ ...settings, boardTheme });
  };

  const selectCollapseStyle = (collapseStyle: CollapseStyleId) => {
    onChange({ ...settings, collapseStyle });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="themes-modal-title"
      onClick={onClose}
    >
      <div
        className="modal-pop w-full max-w-xl bg-[var(--theme-panel)] rounded-xl border border-white/[0.1] shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div>
            <h2 id="themes-modal-title" className="text-xl font-extrabold text-white">
              Design Plates
            </h2>
            <p className="text-xs text-[#A8A59E] mt-0.5">
              Customize your board, table feel, and collapse effect. Saved automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close design plates"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#B8B5AE] hover:bg-[var(--theme-panel-hover)] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-6">
          {/* Board theme plates */}
          <div>
            <div className="text-xs font-extrabold text-[#C2BFB9] mb-3">
              Board & Table Plate
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {BOARD_THEMES.map((theme) => {
                const active = settings.boardTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => selectTheme(theme.id)}
                    aria-pressed={active}
                    className={`group text-left rounded-lg p-2.5 border transition-all cursor-pointer ${
                      active
                        ? 'bg-[var(--theme-panel-hover)] border-[var(--theme-accent)] shadow-[0_0_0_1px_var(--theme-accent)]'
                        : 'bg-[var(--theme-panel-alt)] border-white/[0.07] hover:border-white/20'
                    }`}
                  >
                    {/* Miniature 4x2 plate preview swatch */}
                    <div
                      className="relative w-full aspect-[16/10] rounded-md overflow-hidden grid grid-cols-4 grid-rows-2 mb-2.5"
                      style={{
                        border: `2px solid ${theme.frameOuter}`,
                        boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.08)',
                      }}
                    >
                      {Array.from({ length: 8 }, (_, idx) => {
                        const r = Math.floor(idx / 4);
                        const c = idx % 4;
                        const isLight = (r + c) % 2 === 0;
                        return (
                          <span
                            key={idx}
                            style={{
                              backgroundColor: isLight ? theme.boardLight : theme.boardDark,
                            }}
                          />
                        );
                      })}
                      {/* Tiny accent corner strip */}
                      <span
                        className="absolute bottom-1 right-1 w-3.5 h-3.5 rounded-full flex items-center justify-center shadow"
                        style={{ backgroundColor: theme.accent }}
                      >
                        {active && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm font-extrabold text-white truncate">
                        {theme.name}
                      </span>
                      {theme.id === 'classic' && (
                        <span className="text-[11px] font-bold text-[#9E9B95] shrink-0">
                          Default
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#A8A59E] mt-0.5 truncate">
                      {theme.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Collapse animation style */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="text-xs font-extrabold text-[#C2BFB9]">
                Collapse Animation Style
              </div>
              {onPreviewCollapse && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPreviewCollapse();
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--theme-accent)] hover:brightness-110 transition cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Preview on board</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {COLLAPSE_STYLES.map((style) => {
                const active = settings.collapseStyle === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => selectCollapseStyle(style.id)}
                    aria-pressed={active}
                    className={`text-left rounded-lg px-3.5 py-3 border transition-all cursor-pointer ${
                      active
                        ? 'bg-[var(--theme-panel-hover)] border-[var(--theme-accent)] shadow-[0_0_0_1px_var(--theme-accent)]'
                        : 'bg-[var(--theme-panel-alt)] border-white/[0.07] hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-white">{style.name}</span>
                      {active ? (
                        <Check className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                      ) : style.id === 'chalk' ? (
                        <span className="text-[11px] font-bold text-[#9E9B95]">Default</span>
                      ) : null}
                    </div>
                    <p className="text-[11px] text-[#A8A59E] mt-1 leading-snug">
                      {style.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Board frame toggle */}
          <div className="flex items-center justify-between gap-4 pt-3 border-t border-white/[0.08]">
            <div>
              <div className="font-bold text-sm text-white">Beveled table frame</div>
              <div className="text-xs text-[#A8A59E] mt-0.5">
                Wrap the board in a weighted trim border matching your selected plate
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showBoardFrame}
              aria-label="Beveled table frame"
              onClick={() => onChange({ ...settings, showBoardFrame: !settings.showBoardFrame })}
              className={`relative w-12 h-7 rounded-full shrink-0 transition-colors cursor-pointer ${
                settings.showBoardFrame ? 'bg-[var(--theme-accent)]' : 'bg-[#45433E]'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  settings.showBoardFrame ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-white/[0.08] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() =>
              onChange({
                ...settings,
                boardTheme: 'classic',
                collapseStyle: 'chalk',
                showBoardFrame: true,
              })
            }
            className="text-xs font-bold text-[#A8A59E] hover:text-white cursor-pointer"
          >
            Reset to defaults
          </button>
          <button type="button" onClick={onClose} className="btn-primary px-6 py-2 text-sm cursor-pointer">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
