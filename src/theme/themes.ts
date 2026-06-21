export type ThemeMode = 'dark' | 'light';

export interface BuilderTheme {
  mode: ThemeMode;
  colors: {
    background: string;
    text: string;
    textMuted: string;
    primary: string;
    accent: string;
    accentGlow: string;
    surface: string;
    surfaceHover: string;
    border: string;
    danger: string;
    success: string;
    warning: string;
    card: string;
  };
  typography: {
    fontFamily: string;
    monoFamily: string;
  };
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
  };
  radius: {
    sm: number;
    md: number;
    lg: number;
    xl: number;
    pill: number;
  };
}

export const DarkTheme: BuilderTheme = {
  mode: 'dark',
  colors: {
    background: '#070b14',
    text: '#f7f9fc',
    textMuted: '#a3b2c7',
    primary: '#7dd3fc',
    accent: '#38bdf8',
    accentGlow: 'rgba(56,189,248,0.18)',
    surface: 'rgba(18, 33, 52, 0.52)',
    surfaceHover: 'rgba(35, 63, 91, 0.62)',
    border: 'rgba(125, 211, 252, 0.22)',
    danger: '#fb7185',
    success: '#22c55e',
    warning: '#f59e0b',
    card: 'rgba(11, 21, 36, 0.58)',
  },
  typography: {
    fontFamily: '"Avenir Next", "Trebuchet MS", "Segoe UI", system-ui, sans-serif',
    monoFamily: '"JetBrains Mono", "SF Mono", "Cascadia Code", ui-monospace, monospace',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  radius: { sm: 6, md: 10, lg: 14, xl: 20, pill: 999 },
};

export const LightTheme: BuilderTheme = {
  mode: 'light',
  colors: {
    background: '#f6f8fb',
    text: '#0f172a',
    textMuted: '#64748b',
    primary: '#0284c7',
    accent: '#0ea5e9',
    accentGlow: 'rgba(14,165,233,0.13)',
    surface: '#ffffff',
    surfaceHover: '#eef6ff',
    border: '#d8e1ed',
    danger: '#e11d48',
    success: '#16a34a',
    warning: '#d97706',
    card: '#ffffff',
  },
  typography: {
    fontFamily: '"Avenir Next", "Trebuchet MS", "Segoe UI", system-ui, sans-serif',
    monoFamily: '"JetBrains Mono", "SF Mono", "Cascadia Code", ui-monospace, monospace',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  radius: { sm: 6, md: 10, lg: 14, xl: 20, pill: 999 },
};
