import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { Colors, ThemeColors, ThemeMode } from './colors';

interface ThemeContextValue {
  theme: ThemeColors;
  isDark: boolean;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: Colors.dark,
  isDark: true,
  themeMode: 'system',
  setThemeMode: () => {},
});

interface ThemeProviderProps {
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  children: React.ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({
  themeMode,
  onChangeThemeMode,
  children,
}) => {
  const systemScheme = useColorScheme();
  const isDark =
    themeMode === 'dark' ? true : themeMode === 'light' ? false : systemScheme !== 'light';

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: isDark ? Colors.dark : Colors.light,
      isDark,
      themeMode,
      setThemeMode: onChangeThemeMode,
    }),
    [isDark, themeMode, onChangeThemeMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

export function useThemedStyles<T>(factory: (theme: ThemeColors, isDark: boolean) => T): T {
  const { theme, isDark } = useTheme();
  return useMemo(() => factory(theme, isDark), [factory, theme, isDark]);
}
