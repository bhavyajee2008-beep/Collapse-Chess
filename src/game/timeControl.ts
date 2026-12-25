import { TimeControl } from './types';

export const PRESET_TIME_CONTROLS: TimeControl[] = [
  { baseMs: 1 * 60_000, incrementMs: 0, label: '1 min' },
  { baseMs: 3 * 60_000, incrementMs: 2_000, label: '3 | 2' },
  { baseMs: 5 * 60_000, incrementMs: 0, label: '5 min' },
  { baseMs: 10 * 60_000, incrementMs: 0, label: '10 min' },
  { baseMs: 15 * 60_000, incrementMs: 10_000, label: '15 | 10' },
  { baseMs: 30 * 60_000, incrementMs: 0, label: '30 min' },
  { baseMs: 0, incrementMs: 0, label: 'No limit' },
];

export const DEFAULT_TIME_CONTROL: TimeControl = PRESET_TIME_CONTROLS[3]; // 10 min

export function createCustomTimeControl(minutes: number, incrementSec: number): TimeControl {
  const clampedMin = Math.max(1, Math.min(180, Math.round(minutes)));
  const clampedInc = Math.max(0, Math.min(60, Math.round(incrementSec)));
  const label = clampedInc > 0 ? `${clampedMin} | ${clampedInc}` : `${clampedMin} min`;
  return {
    baseMs: clampedMin * 60_000,
    incrementMs: clampedInc * 1000,
    label,
  };
}

export function formatClockMs(ms: number): string {
  const safeMs = Math.max(0, Math.floor(ms));
  if (safeMs < 10_000) {
    const secs = Math.floor(safeMs / 1000);
    const tenths = Math.floor((safeMs % 1000) / 100);
    return `0:0${secs}.${tenths}`;
  }
  const totalSeconds = Math.ceil(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function isUnlimited(tc: TimeControl): boolean {
  return tc.baseMs <= 0;
}

export function computeLiveClocks(params: {
  whiteMs: number;
  blackMs: number;
  turn: 'w' | 'b';
  ply: number;
  status: 'waiting' | 'active' | 'finished';
  lastMoveAtMs: number | null;
  nowMs: number;
  timeControl: TimeControl;
}): { whiteMs: number; blackMs: number; timedOutColor: 'white' | 'black' | null } {
  const { whiteMs, blackMs, turn, ply, status, lastMoveAtMs, nowMs, timeControl } = params;

  if (isUnlimited(timeControl) || status !== 'active' || ply < 1 || lastMoveAtMs === null) {
    return { whiteMs, blackMs, timedOutColor: null };
  }

  const elapsed = Math.max(0, nowMs - lastMoveAtMs);
  if (turn === 'w') {
    const liveWhite = Math.max(0, whiteMs - elapsed);
    return {
      whiteMs: liveWhite,
      blackMs,
      timedOutColor: liveWhite <= 0 ? 'white' : null,
    };
  } else {
    const liveBlack = Math.max(0, blackMs - elapsed);
    return {
      whiteMs,
      blackMs: liveBlack,
      timedOutColor: liveBlack <= 0 ? 'black' : null,
    };
  }
}
