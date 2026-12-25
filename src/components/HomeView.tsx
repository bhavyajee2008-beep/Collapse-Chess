import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Clock,
  History,
  MonitorSmartphone,
  Palette,
  Sparkles,
  Users,
} from 'lucide-react';
import { INITIAL_FEN } from '../game/collapse';
import { computeRecordStats, type MatchRecord } from '../game/history';
import { BOARD_THEMES, getCollapseStyle } from '../game/themes';
import {
  createCustomTimeControl,
  PRESET_TIME_CONTROLS,
} from '../game/timeControl';
import type { BoardThemeId, GameVariant, TimeControl, UserSettings } from '../game/types';
import { CollapseBoard } from './CollapseBoard';
import { Logo } from './Logo';

interface HomeViewProps {
  playerName: string;
  onNameChange: (name: string) => void;
  variant: GameVariant;
  onVariantChange: (variant: GameVariant) => void;
  timeControl: TimeControl;
  onTimeControlChange: (tc: TimeControl) => void;
  settings: UserSettings;
  onSettingsChange: (next: UserSettings) => void;
  history: MatchRecord[];
  creating: boolean;
  errorMessage: string | null;
  onPlayFriend: () => void;
  onPlayLocal: () => void;
  onOpenRules: () => void;
  onOpenThemes: () => void;
  onOpenHistory: () => void;
}

export function HomeView({
  playerName,
  onNameChange,
  variant,
  onVariantChange,
  timeControl,
  onTimeControlChange,
  settings,
  onSettingsChange,
  history,
  creating,
  errorMessage,
  onPlayFriend,
  onPlayLocal,
  onOpenRules,
  onOpenThemes,
  onOpenHistory,
}: HomeViewProps) {
  const [showCustom, setShowCustom] = useState(false);
  const [customMin, setCustomMin] = useState(10);
  const [customInc, setCustomInc] = useState(5);
  const [previewCollapsing, setPreviewCollapsing] = useState(false);
  const previewTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);
    };
  }, []);

  const triggerPreviewCollapse = () => {
    if (previewCollapsing) return;
    setPreviewCollapsing(true);
    const duration = settings.collapseStyle === 'chalk' ? 2200 : 1650;
    previewTimerRef.current = window.setTimeout(() => {
      setPreviewCollapsing(false);
      previewTimerRef.current = null;
    }, duration);
  };

  const isPresetMatch = (preset: TimeControl) =>
    preset.baseMs === timeControl.baseMs && preset.incrementMs === timeControl.incrementMs;

  const applyCustom = (minutes: number, inc: number) => {
    setCustomMin(minutes);
    setCustomInc(inc);
    onTimeControlChange(createCustomTimeControl(minutes, inc));
  };

  const selectTheme = (boardTheme: BoardThemeId) => {
    onSettingsChange({ ...settings, boardTheme });
  };

  const stats = computeRecordStats(history);
  const collapseStyleMeta = getCollapseStyle(settings.collapseStyle);
  const isStandard = variant === 'standard';

  return (
    <div className="w-full max-w-[1080px] mx-auto px-4 sm:px-6 py-5 sm:py-8 md:py-9">
      {/* Mobile brand row */}
      <div className="flex md:hidden items-center justify-between mb-5">
        <Logo />
        <button
          type="button"
          onClick={onOpenRules}
          className="text-xs font-bold text-[#C2BFB9] hover:text-white inline-flex items-center gap-1 cursor-pointer"
        >
          <BookOpen className="w-4 h-4" />
          <span>Rules</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_404px] gap-6 lg:gap-11 items-center">
        {/* Left: Tactile framed board stage showcasing selected plate & collapse preview */}
        <div className="hidden sm:flex flex-col items-center">
          <div className="w-full max-w-[548px]">
            <CollapseBoard
              fen={INITIAL_FEN}
              collapsed={false}
              isCollapsing={previewCollapsing}
              preCollapseFen={previewCollapsing ? INITIAL_FEN : null}
              orientation="white"
              lastMoveFrom=""
              lastMoveTo=""
              showLegalMoves={false}
              showCoordinates={true}
              boardThemeId={settings.boardTheme}
              collapseStyle={settings.collapseStyle}
              showBoardFrame={settings.showBoardFrame}
              interactive={false}
              allowedColor="none"
              onMove={() => {}}
            />
          </div>

          <div className="mt-4 flex items-center justify-center gap-4 flex-wrap text-xs">
            <span className="font-semibold text-[#A8A59E]">
              {isStandard
                ? 'Classic 8×8 rules · No board drop'
                : '8×8 → 6×6 after Black’s 10th move'}
            </span>
            {!isStandard && (
              <button
                type="button"
                onClick={triggerPreviewCollapse}
                disabled={previewCollapsing}
                className="inline-flex items-center gap-1.5 font-extrabold text-[var(--theme-accent)] hover:brightness-110 disabled:opacity-50 transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {previewCollapsing
                    ? 'Collapsing…'
                    : `Preview ${collapseStyleMeta.name.toLowerCase()}`}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Right: Elevated Play Lobby Card */}
        <div className="bg-[var(--theme-panel)] rounded-xl border border-white/[0.09] p-5 sm:p-6 shadow-[0_18px_46px_rgba(0,0,0,0.42)]">
          <h1 className="text-[28px] sm:text-[32px] font-extrabold text-white tracking-tight leading-tight text-balance">
            {isStandard ? 'Normal Chess' : 'Collapse Chess'}
          </h1>
          <p className="mt-1.5 text-sm font-medium text-[#B8B5AE]">
            {isStandard
              ? 'Classic 8×8 chess online or on one device.'
              : 'Real-time chess where the outer ring disappears after 10 moves.'}
          </p>

          {/* Game mode toggle */}
          <div className="mt-5">
            <span className="block text-xs font-bold text-[#C2BFB9] mb-1.5">
              Game mode
            </span>
            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--theme-panel-alt)] border border-white/[0.08]"
              role="radiogroup"
              aria-label="Game mode"
            >
              {(
                [
                  { id: 'collapse', label: 'Collapse Chess' },
                  { id: 'standard', label: 'Normal Chess' },
                ] as const
              ).map((option) => {
                const selected = variant === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      onVariantChange(option.id);
                      if (option.id === 'standard' && previewCollapsing) {
                        if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);
                        previewTimerRef.current = null;
                        setPreviewCollapsing(false);
                      }
                    }}
                    className={`h-9 rounded-md text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap px-2 ${
                      selected
                        ? 'bg-[var(--theme-accent)] text-white shadow-sm'
                        : 'text-[#B8B5AE] hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Name input */}
          <div className="mt-5">
            <label htmlFor="player-name" className="block text-xs font-bold text-[#C2BFB9] mb-1.5">
              Your name
            </label>
            <input
              id="player-name"
              type="text"
              value={playerName}
              maxLength={32}
              placeholder="Enter your name"
              onChange={(e) => onNameChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !creating) onPlayFriend();
              }}
              className="w-full h-11 px-3.5 rounded-lg bg-[var(--theme-panel-alt)] border border-white/[0.1] text-white placeholder-[#7B7872] font-bold text-[15px] focus:border-[var(--theme-accent)] focus:outline-none transition-colors"
            />
          </div>

          {/* Time control picker */}
          <div className="mt-5">
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C2BFB9]">
                <Clock className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                Time control
              </span>
              <span className="text-xs font-extrabold text-white tabular-nums">
                {timeControl.label}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {PRESET_TIME_CONTROLS.map((preset) => {
                const selected = !showCustom && isPresetMatch(preset);
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setShowCustom(false);
                      onTimeControlChange(preset);
                    }}
                    className={`h-10 rounded-md text-xs font-extrabold tabular-nums transition-colors cursor-pointer whitespace-nowrap px-1 ${
                      selected
                        ? 'bg-[var(--theme-accent)] text-white'
                        : 'bg-[var(--theme-panel-alt)] text-[#D8D5CF] hover:bg-[var(--theme-panel-hover)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  const next = !showCustom;
                  setShowCustom(next);
                  if (next) applyCustom(customMin, customInc);
                }}
                className={`h-10 rounded-md text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap px-1 ${
                  showCustom
                    ? 'bg-[var(--theme-accent)] text-white'
                    : 'bg-[var(--theme-panel-alt)] text-[#D8D5CF] hover:bg-[var(--theme-panel-hover)]'
                }`}
              >
                Custom
              </button>
            </div>

            {showCustom && (
              <div className="mt-3 p-3 rounded-lg bg-[var(--theme-panel-alt)] grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="custom-min" className="block text-[11px] font-bold text-[#A8A59E] mb-1">
                    Minutes (1–180)
                  </label>
                  <input
                    id="custom-min"
                    type="number"
                    min={1}
                    max={180}
                    value={customMin}
                    onChange={(e) => applyCustom(Number(e.target.value) || 1, customInc)}
                    className="w-full h-9 px-2.5 rounded bg-[var(--theme-panel)] border border-white/[0.1] text-white font-bold text-sm tabular-nums focus:border-[var(--theme-accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="custom-inc" className="block text-[11px] font-bold text-[#A8A59E] mb-1">
                    Increment (0–60s)
                  </label>
                  <input
                    id="custom-inc"
                    type="number"
                    min={0}
                    max={60}
                    value={customInc}
                    onChange={(e) => applyCustom(customMin, Math.max(0, Number(e.target.value) || 0))}
                    className="w-full h-9 px-2.5 rounded bg-[var(--theme-panel)] border border-white/[0.1] text-white font-bold text-sm tabular-nums focus:border-[var(--theme-accent)] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Instant Design Plate quick picker */}
          <div className="mt-5">
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C2BFB9]">
                <Palette className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                Board plate
              </span>
              <button
                type="button"
                onClick={onOpenThemes}
                className="text-xs font-bold text-[#A8A59E] hover:text-white transition-colors cursor-pointer"
              >
                All styles
              </button>
            </div>
            <div className="grid grid-cols-6 gap-2">
              {BOARD_THEMES.map((theme) => {
                const active = settings.boardTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => selectTheme(theme.id)}
                    aria-label={`Select ${theme.name} board plate`}
                    aria-pressed={active}
                    title={theme.name}
                    className={`group h-9 rounded-md overflow-hidden grid grid-cols-2 grid-rows-2 border transition-all cursor-pointer ${
                      active
                        ? 'border-[var(--theme-accent)] ring-2 ring-[var(--theme-accent)]/45 scale-[1.04]'
                        : 'border-white/15 hover:border-white/40 opacity-85 hover:opacity-100'
                    }`}
                  >
                    <span style={{ backgroundColor: theme.boardLight }} />
                    <span style={{ backgroundColor: theme.boardDark }} />
                    <span style={{ backgroundColor: theme.boardDark }} />
                    <span style={{ backgroundColor: theme.boardLight }} />
                  </button>
                );
              })}
            </div>
          </div>

          {errorMessage && (
            <div className="mt-4 p-3 rounded-lg bg-[#3C2222] border border-[#E04F4F]/40 text-xs text-[#FFB3B3] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#FF8585]" />
              <p>{errorMessage}</p>
            </div>
          )}

          {/* Primary CTAs */}
          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onPlayFriend}
              disabled={creating}
              className="btn-primary w-full py-3.5 px-5 text-[17px] flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <Users className="w-5 h-5" />
              <span>{creating ? 'Creating room...' : 'Play a friend'}</span>
            </button>

            <button
              type="button"
              onClick={onPlayLocal}
              className="btn-secondary w-full py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <MonitorSmartphone className="w-4 h-4 text-[#C2BFB9]" />
              <span>Local 2-Player (same device)</span>
            </button>
          </div>

          {/* Footer links & real record summary */}
          <div className="mt-5 pt-4 border-t border-white/[0.06] flex items-center justify-center gap-2 text-xs text-[#9E9B95] flex-wrap">
            {stats.total > 0 ? (
              <button
                type="button"
                onClick={onOpenHistory}
                className="inline-flex items-center gap-1 font-bold text-[#C2BFB9] hover:text-white cursor-pointer tabular-nums"
              >
                <History className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                <span>
                  {stats.total} played · {stats.wins} won
                </span>
              </button>
            ) : (
              <span>No sign-in needed</span>
            )}
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenRules}
              className="font-bold text-[#C2BFB9] hover:text-white underline underline-offset-2 cursor-pointer"
            >
              Read rules
            </button>
          </div>

          {/* Mobile small creator credit */}
          <div className="md:hidden mt-4 text-center text-[11px] font-semibold text-[#787570]">
            Created by Bhavya Jain(CY)
          </div>
        </div>
      </div>
    </div>
  );
}
