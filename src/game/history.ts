import type { GameVariant, GameWinner, PlayerColor } from './types';

export interface MatchRecord {
  id: string;
  mode: 'local' | 'online';
  variant?: GameVariant;
  whiteName: string;
  blackName: string;
  winner: GameWinner;
  myColor: PlayerColor | 'both';
  reason: string;
  timeControlLabel: string;
  ply: number;
  removedOnCollapse: number;
  finishedAtMs: number;
}

export interface RecordStats {
  total: number;
  wins: number;
  losses: number;
  draws: number;
  collapseWins: number;
}

const HISTORY_KEY = 'collapse_chess_history_v1';
const MAX_HISTORY_ITEMS = 20;

function isValidMatchRecord(item: unknown): item is MatchRecord {
  if (typeof item !== 'object' || item === null || Array.isArray(item)) return false;
  const r = item as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    (r.mode === 'local' || r.mode === 'online') &&
    (r.variant === undefined || r.variant === 'collapse' || r.variant === 'standard') &&
    typeof r.whiteName === 'string' &&
    typeof r.blackName === 'string' &&
    (r.winner === 'white' || r.winner === 'black' || r.winner === 'draw' || r.winner === '') &&
    (r.myColor === 'white' || r.myColor === 'black' || r.myColor === 'both') &&
    typeof r.reason === 'string' &&
    typeof r.timeControlLabel === 'string' &&
    typeof r.ply === 'number' &&
    typeof r.removedOnCollapse === 'number' &&
    typeof r.finishedAtMs === 'number'
  );
}

export function loadMatchHistory(): MatchRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(isValidMatchRecord).slice(0, MAX_HISTORY_ITEMS)
      : [];
  } catch {
    return [];
  }
}

export function saveMatchRecord(record: MatchRecord): MatchRecord[] {
  const existing = loadMatchHistory();
  if (existing.some((r) => r.id === record.id)) return existing;
  const next = [record, ...existing].slice(0, MAX_HISTORY_ITEMS);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function clearMatchHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore storage errors
  }
}

export function computeRecordStats(history: MatchRecord[]): RecordStats {
  let wins = 0;
  let losses = 0;
  let draws = 0;
  let collapseWins = 0;

  for (const m of history) {
    if (m.winner === 'draw') {
      draws += 1;
      continue;
    }
    const isCollapseReason = /border|collapse/i.test(m.reason);
    if (m.myColor === 'both') {
      wins += 1;
      if (isCollapseReason) collapseWins += 1;
      continue;
    }
    if (m.winner === m.myColor) {
      wins += 1;
      if (isCollapseReason) collapseWins += 1;
    } else if (m.winner === 'white' || m.winner === 'black') {
      losses += 1;
    }
  }

  return {
    total: history.length,
    wins,
    losses,
    draws,
    collapseWins,
  };
}

function sanitizePgnValue(raw: string): string {
  return raw.replace(/[\r\n"[\]]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Builds clean readable PGN text for Copy PGN export */
export function buildPgnText(params: {
  whiteName: string;
  blackName: string;
  moves: string[];
  winner: GameWinner;
  reason: string;
  timeControlLabel: string;
  variant?: GameVariant;
}): string {
  const resultToken =
    params.winner === 'white'
      ? '1-0'
      : params.winner === 'black'
        ? '0-1'
        : params.winner === 'draw'
          ? '1/2-1/2'
          : '*';
  const isStandard = params.variant === 'standard';
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
  const headers = [
    `[Event "${isStandard ? 'Normal Chess' : 'Collapse Chess'}"]`,
    `[Variant "${isStandard ? 'Standard' : 'Collapse Chess 8x8 -> 6x6'}"]`,
    `[Date "${dateStr}"]`,
    `[White "${sanitizePgnValue(params.whiteName || 'White')}"]`,
    `[Black "${sanitizePgnValue(params.blackName || 'Black')}"]`,
    `[TimeControl "${sanitizePgnValue(params.timeControlLabel)}"]`,
    `[Result "${resultToken}"]`,
    params.reason ? `[Termination "${sanitizePgnValue(params.reason)}"]` : '',
  ].filter(Boolean);

  const bodyTokens: string[] = [];
  for (let i = 0; i < params.moves.length; i += 2) {
    const moveNum = Math.floor(i / 2) + 1;
    bodyTokens.push(`${moveNum}. ${params.moves[i]}`);
    if (params.moves[i + 1]) bodyTokens.push(params.moves[i + 1]);
  }
  bodyTokens.push(resultToken);

  return `${headers.join('\n')}\n\n${bodyTokens.join(' ')}`;
}
