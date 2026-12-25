import { Palette, X } from 'lucide-react';
import { getBoardTheme, getCollapseStyle } from '../game/themes';
import type { UserSettings } from '../game/types';

interface SettingsModalProps {
  settings: UserSettings;
  onChange: (next: UserSettings) => void;
  onOpenThemes?: () => void;
  onClose: () => void;
}

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}

function ToggleRow({ label, description, checked, onToggle }: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 border-b border-white/[0.06] last:border-b-0">
      <div>
        <div className="font-bold text-[15px] text-white">{label}</div>
        <div className="text-xs text-[#A8A59E] mt-0.5">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onToggle}
        className={`relative w-12 h-7 rounded-full shrink-0 transition-colors cursor-pointer ${
          checked ? 'bg-[var(--theme-accent)]' : 'bg-[#45433E]'
        }`}
      >
        <span
          className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsModal({ settings, onChange, onOpenThemes, onClose }: SettingsModalProps) {
  const toggle = (key: keyof UserSettings) => {
    onChange({ ...settings, [key]: !settings[key] });
  };

  const activeTheme = getBoardTheme(settings.boardTheme);
  const activeStyle = getCollapseStyle(settings.collapseStyle);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
    >
      <div
        className="modal-pop w-full max-w-md bg-[var(--theme-panel)] rounded-xl border border-white/[0.1] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <h2 id="settings-modal-title" className="text-xl font-extrabold text-white">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#B8B5AE] hover:bg-[var(--theme-panel-hover)] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-2">
          {onOpenThemes && (
            <div className="flex items-center justify-between gap-4 py-3 border-b border-white/[0.06]">
              <div>
                <div className="font-bold text-[15px] text-white">Design plates</div>
                <div className="text-xs text-[#A8A59E] mt-0.5">
                  {activeTheme.name} · {activeStyle.name}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenThemes();
                }}
                className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Customize</span>
              </button>
            </div>
          )}
          <ToggleRow
            label="Sound effects"
            description="Play move, capture, check, and collapse drop audio"
            checked={settings.soundEnabled}
            onToggle={() => toggle('soundEnabled')}
          />
          <ToggleRow
            label="Show legal moves"
            description="Dots on empty squares and rings on captures"
            checked={settings.showLegalMoves}
            onToggle={() => toggle('showLegalMoves')}
          />
          <ToggleRow
            label="Board coordinates"
            description="Display file letters and rank numbers on the board"
            checked={settings.showCoordinates}
            onToggle={() => toggle('showCoordinates')}
          />
          <ToggleRow
            label="Beveled table frame"
            description="Weighted trim border around the chess board"
            checked={settings.showBoardFrame}
            onToggle={() => toggle('showBoardFrame')}
          />
          <ToggleRow
            label="Collapse drop animation"
            description="Animate border squares and pieces before zooming to 6×6"
            checked={settings.animationsEnabled}
            onToggle={() => toggle('animationsEnabled')}
          />
          <ToggleRow
            label="Auto-flip in local play"
            description="Rotate board to the side to move during pass-and-play"
            checked={settings.autoFlipLocal}
            onToggle={() => toggle('autoFlipLocal')}
          />
        </div>

        <div className="px-5 py-3.5 border-t border-white/[0.08] flex justify-end">
          <button type="button" onClick={onClose} className="btn-primary px-6 py-2 text-sm cursor-pointer">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
