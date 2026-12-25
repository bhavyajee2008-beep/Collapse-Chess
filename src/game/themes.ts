import type { BoardThemeId, CollapseStyleId } from './types';

export interface BoardTheme {
  id: BoardThemeId;
  name: string;
  description: string;
  canvas: string;
  canvasDeep: string;
  panel: string;
  panelAlt: string;
  panelHover: string;
  accent: string;
  accentHover: string;
  accentShade: string;
  boardLight: string;
  boardDark: string;
  coordLight: string; // coordinate text drawn on light square
  coordDark: string;  // coordinate text drawn on dark square
  lastMove: string;
  frameOuter: string;
  frameBorder: string;
  textureClass: string;
  dustRgb: string;
}

export const BOARD_THEMES: BoardTheme[] = [
  {
    id: 'classic',
    name: 'Classic',
    description: 'Signature green & cream felt',
    canvas: '#302E2B',
    canvasDeep: '#23211E',
    panel: '#262522',
    panelAlt: '#2B2A26',
    panelHover: '#383632',
    accent: '#81B64C',
    accentHover: '#93C95D',
    accentShade: '#537A2C',
    boardLight: '#EBECD0',
    boardDark: '#769656',
    coordLight: '#5C7A3D',
    coordDark: '#EBECD0',
    lastMove: 'rgba(246, 246, 105, 0.45)',
    frameOuter: '#1E1D1A',
    frameBorder: 'rgba(255,255,255,0.09)',
    textureClass: 'board-tex-matte',
    dustRgb: '248, 246, 238',
  },
  {
    id: 'walnut',
    name: 'Walnut',
    description: 'Warm club wood & brass trim',
    canvas: '#261F1B',
    canvasDeep: '#1A1411',
    panel: '#211A16',
    panelAlt: '#2A211C',
    panelHover: '#392C25',
    accent: '#C49449',
    accentHover: '#D6A85D',
    accentShade: '#846028',
    boardLight: '#F0D9B5',
    boardDark: '#B58863',
    coordLight: '#8B6240',
    coordDark: '#F0D9B5',
    lastMove: 'rgba(242, 206, 98, 0.45)',
    frameOuter: '#16110E',
    frameBorder: 'rgba(218,176,112,0.22)',
    textureClass: 'board-tex-wood',
    dustRgb: '244, 224, 192',
  },
  {
    id: 'slate',
    name: 'Ocean Slate',
    description: 'Cool harbor blue & ice tiles',
    canvas: '#1F262D',
    canvasDeep: '#151B21',
    panel: '#1B2127',
    panelAlt: '#222A32',
    panelHover: '#2E3944',
    accent: '#4FA3A5',
    accentHover: '#62B8BA',
    accentShade: '#316C6E',
    boardLight: '#DEE4E8',
    boardDark: '#627F96',
    coordLight: '#496378',
    coordDark: '#DEE4E8',
    lastMove: 'rgba(130, 214, 224, 0.42)',
    frameOuter: '#12181D',
    frameBorder: 'rgba(170,210,230,0.16)',
    textureClass: 'board-tex-slate',
    dustRgb: '226, 238, 244',
  },
  {
    id: 'chalkboard',
    name: 'Chalk Slate',
    description: 'Classroom slate & ivory chalk',
    canvas: '#1E2421',
    canvasDeep: '#141917',
    panel: '#1A201D',
    panelAlt: '#222925',
    panelHover: '#2F3933',
    accent: '#7CA879',
    accentHover: '#90BC8D',
    accentShade: '#4F724D',
    boardLight: '#E7E4D8',
    boardDark: '#4D6659',
    coordLight: '#3D5448',
    coordDark: '#E7E4D8',
    lastMove: 'rgba(232, 226, 148, 0.4)',
    frameOuter: '#131715',
    frameBorder: 'rgba(235,232,218,0.16)',
    textureClass: 'board-tex-chalk',
    dustRgb: '245, 243, 232',
  },
  {
    id: 'tournament',
    name: 'Emerald',
    description: 'Deep forest marble & jade',
    canvas: '#1E2520',
    canvasDeep: '#141916',
    panel: '#1A201C',
    panelAlt: '#222A25',
    panelHover: '#303B34',
    accent: '#5CA670',
    accentHover: '#70BC84',
    accentShade: '#396E47',
    boardLight: '#E9ECD9',
    boardDark: '#4C7A58',
    coordLight: '#3B6145',
    coordDark: '#E9ECD9',
    lastMove: 'rgba(244, 236, 120, 0.42)',
    frameOuter: '#121814',
    frameBorder: 'rgba(180,220,190,0.14)',
    textureClass: 'board-tex-marble',
    dustRgb: '234, 240, 224',
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    description: 'Brushed graphite & gold trim',
    canvas: '#1C1D21',
    canvasDeep: '#131417',
    panel: '#18191D',
    panelAlt: '#212227',
    panelHover: '#2E3036',
    accent: '#C99B3E',
    accentHover: '#DDB054',
    accentShade: '#87641E',
    boardLight: '#C6CBD4',
    boardDark: '#555B66',
    coordLight: '#40454F',
    coordDark: '#DCE0E8',
    lastMove: 'rgba(229, 193, 94, 0.42)',
    frameOuter: '#101114',
    frameBorder: 'rgba(218,180,96,0.18)',
    textureClass: 'board-tex-slate',
    dustRgb: '220, 224, 232',
  },
];

export interface CollapseStyleOption {
  id: CollapseStyleId;
  name: string;
  description: string;
}

export const COLLAPSE_STYLES: CollapseStyleOption[] = [
  {
    id: 'chalk',
    name: 'Brittle Chalk',
    description: 'Crack veins, split slabs, shattered pieces & dust',
  },
  {
    id: 'quicksand',
    name: 'Sinking Slate',
    description: 'Calm vertical drop receding smoothly into mist',
  },
  {
    id: 'burst',
    name: 'Shatter Burst',
    description: 'High-energy radial blast flinging shards outward',
  },
  {
    id: 'classic',
    name: 'Simple Drop',
    description: 'Clean quick tumble straight below the frame',
  },
];

export function getBoardTheme(id?: BoardThemeId): BoardTheme {
  return BOARD_THEMES.find((t) => t.id === id) || BOARD_THEMES[0];
}

export function getCollapseStyle(id?: CollapseStyleId): CollapseStyleOption {
  return COLLAPSE_STYLES.find((s) => s.id === id) || COLLAPSE_STYLES[0];
}

/** Syncs selected theme design plate variables onto document.documentElement */
export function applyBoardThemeToRoot(theme: BoardTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--theme-canvas', theme.canvas);
  root.style.setProperty('--theme-canvas-deep', theme.canvasDeep);
  root.style.setProperty('--theme-panel', theme.panel);
  root.style.setProperty('--theme-panel-alt', theme.panelAlt);
  root.style.setProperty('--theme-panel-hover', theme.panelHover);
  root.style.setProperty('--theme-accent', theme.accent);
  root.style.setProperty('--theme-accent-hover', theme.accentHover);
  root.style.setProperty('--theme-accent-shade', theme.accentShade);
  root.style.setProperty('--theme-board-light', theme.boardLight);
  root.style.setProperty('--theme-board-dark', theme.boardDark);
  root.style.setProperty('--theme-coord-light', theme.coordLight);
  root.style.setProperty('--theme-coord-dark', theme.coordDark);
  root.style.setProperty('--theme-last-move', theme.lastMove);
  root.style.setProperty('--theme-frame-outer', theme.frameOuter);
  root.style.setProperty('--theme-frame-border', theme.frameBorder);
  root.style.setProperty('--theme-dust-rgb', theme.dustRgb);
}
