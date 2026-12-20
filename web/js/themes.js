// Board/UI themes. A theme describes the board surface, the grid and the
// default colours of the marks. Players may override xColor/oColor and the
// UI accent in the settings.

export const THEMES = {
  chalk: {
    id: 'chalk', name: { en: 'Chalkboard', sv: 'Griffeltavla' },
    surface: 'slate', stroke: 'chalk', glow: false,
    bg: '#22322b', bg2: '#16211c', frame: '#8a5a32', frame2: '#5e3a1e',
    grid: '#e9efe9', xColor: '#ffd166', oColor: '#7bdff2', accent: '#ffd166', ui: 'dark',
  },
  notebook: {
    id: 'notebook', name: { en: 'Notebook', sv: 'Anteckningsbok' },
    surface: 'paper', stroke: 'ink', glow: false,
    bg: '#fbf8ef', bg2: '#efe8d4', frame: '#2f4b7c', frame2: '#1d3156',
    grid: '#30343f', xColor: '#1f4fbf', oColor: '#d0312d', accent: '#1f4fbf', ui: 'light',
  },
  neon: {
    id: 'neon', name: { en: 'Neon', sv: 'Neon' },
    surface: 'glass', stroke: 'neon', glow: true,
    bg: '#0b0820', bg2: '#05030f', frame: '#3b2a8f', frame2: '#1a1040',
    grid: '#9b8cff', xColor: '#ff2bd6', oColor: '#22e1ff', accent: '#ff2bd6', ui: 'dark',
  },
  marker: {
    id: 'marker', name: { en: 'Whiteboard', sv: 'Whiteboard' },
    surface: 'whiteboard', stroke: 'marker', glow: false,
    bg: '#f7f9fb', bg2: '#dfe6ec', frame: '#a7b1bb', frame2: '#6f7a85',
    grid: '#263238', xColor: '#e53935', oColor: '#1e88e5', accent: '#e53935', ui: 'light',
  },
  wood: {
    id: 'wood', name: { en: 'Carved wood', sv: 'Snidat trä' },
    surface: 'wood', stroke: 'carve', glow: false,
    bg: '#c58b4c', bg2: '#8a5526', frame: '#5b3416', frame2: '#3a1f0b',
    grid: '#4a2810', xColor: '#7a1f12', oColor: '#16453a', accent: '#e0a458', ui: 'dark',
  },
  candy: {
    id: 'candy', name: { en: 'Candy', sv: 'Godis' },
    surface: 'candy', stroke: 'candy', glow: true,
    bg: '#fff0f7', bg2: '#ffd9ec', frame: '#ff8fc4', frame2: '#e0609e',
    grid: '#b06ad8', xColor: '#ff4f9a', oColor: '#2ec4a6', accent: '#ff4f9a', ui: 'light',
  },
};
export const THEME_IDS = Object.keys(THEMES);

/** The theme with the player's colour overrides applied. */
export function resolveTheme(id, settings = {}) {
  const t = { ...(THEMES[id] || THEMES.chalk) };
  if (settings.xColor) t.xColor = settings.xColor;
  if (settings.oColor) t.oColor = settings.oColor;
  if (settings.accent) t.accent = settings.accent;
  return t;
}
