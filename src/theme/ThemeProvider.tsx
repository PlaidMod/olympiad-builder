import React, { createContext, useContext, useState } from 'react';
import type { BuilderTheme, ThemeMode } from './themes';
import { DarkTheme, LightTheme } from './themes';

interface ThemeContextValue {
  theme: BuilderTheme;
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>('dark');
  const theme = mode === 'dark' ? DarkTheme : LightTheme;
  const toggleMode = () => setMode((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <ThemeContext.Provider value={{ theme, toggleMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useBuilderTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useBuilderTheme must be used within ThemeProvider');
  return ctx;
}
