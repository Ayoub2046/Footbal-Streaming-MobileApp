import React, { createContext, useContext, useMemo } from 'react';
import { DARK_COLORS, LIGHT_COLORS, ThemeColors } from './tokens';

interface ThemeContextValue {
  isDark: boolean;
  colors: ThemeColors;
}

const ThemeContext = createContext<ThemeContextValue>({
  isDark: true,
  colors: DARK_COLORS,
});

export function AppThemeProvider({
  isDark = true,
  children,
}: {
  isDark?: boolean;
  children: React.ReactNode;
}) {
  const value = useMemo<ThemeContextValue>(
    () => ({
      isDark,
      colors: isDark ? DARK_COLORS : LIGHT_COLORS,
    }),
    [isDark]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
