export type PieceColor = 'w' | 'b';
export type PlayerColor = 'white' | 'black';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

export type GameStatus = 'waiting' | 'active' | 'finished';
export type GameWinner = 'white' | 'black' | 'draw' | '';
export type GameVariant = 'collapse' | 'standard';

export type BoardThemeId =
  | 'classic'
  | 'walnut'
  | 'slate'
  | 'chalkboard'
  | 'tournament'
  | 'obsidian';

export type CollapseStyleId = 'chalk' | 'quicksand' | 'burst' | 'classic';

export interface TimeControl {
  baseMs: number;      // 0 = No limit
  incrementMs: number; // ms added per move
  label: string;       // e.g. "10 min", "3 | 2", "No limit"
}

export interface GameDoc {
  creatorId: string;
  creatorColor: PlayerColor;
  whiteId: string;
  blackId: string;
  whiteName: string;
  blackName: string;
  fen: string;
  moves: string[];
  fens: string[];
  lastMoveFrom: string;
  lastMoveTo: string;
  ply: number;
  collapsed: boolean;
  status: GameStatus;
  linkActive: boolean;
  winner: GameWinner;
  reason: string;
  drawOffer: PlayerColor | '';
  timeControl: TimeControl;
  whiteMs: number;
  blackMs: number;
  lastMoveAt: unknown;
  whiteLastSeen: unknown;
  blackLastSeen: unknown;
  rematchId: string;
  rematchOffer: PlayerColor | '';
  removedOnCollapse: number;
  variant?: GameVariant;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface UserSettings {
  soundEnabled: boolean;
  showLegalMoves: boolean;
  showCoordinates: boolean;
  autoFlipLocal: boolean;
  animationsEnabled: boolean;
  boardTheme: BoardThemeId;
  collapseStyle: CollapseStyleId;
  showBoardFrame: boolean;
}

export const DEFAULT_SETTINGS: UserSettings = {
  soundEnabled: true,
  showLegalMoves: true,
  showCoordinates: true,
  autoFlipLocal: false,
  animationsEnabled: true,
  boardTheme: 'classic',
  collapseStyle: 'chalk',
  showBoardFrame: true,
};
