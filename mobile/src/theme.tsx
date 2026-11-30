import { createContext, useContext, useEffect, useState } from 'react';
import { Appearance } from 'react-native';
import { guardarSesion, leerSesion } from './storage';

export const lightColors = {
  primary: '#2563EB',
  primaryDark: '#1D4ED8',
  primaryLight: '#DBEAFE',
  success: '#16A34A',
  successLight: '#DCFCE7',
  warning: '#D97706',
  warningLight: '#FEF3C7',
  danger: '#DC2626',
  dangerLight: '#FEE2E2',
  background: '#F1F5F9',
  surface: '#FFFFFF',
  surfaceAlt: '#F8FAFC',
  border: '#E2E8F0',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  white: '#FFFFFF',
};

export const darkColors = {
  primary: '#3B82F6',
  primaryDark: '#2563EB',
  primaryLight: '#1E3A8A',
  success: '#22C55E',
  successLight: '#14532D',
  warning: '#F59E0B',
  warningLight: '#78350F',
  danger: '#EF4444',
  dangerLight: '#7F1D1D',
  background: '#0F172A',
  surface: '#1E293B',
  surfaceAlt: '#334155',
  border: '#334155',
  text: '#F1F5F9',
  textSecondary: '#CBD5E1',
  textMuted: '#64748B',
  white: '#FFFFFF',
};

export type ThemeColors = typeof lightColors;

type ThemeContextValue = {
  colors: ThemeColors;
  isDark: boolean;
  toggle: () => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  colors: lightColors,
  isDark: false,
  toggle: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    (async () => {
      const saved = await leerSesion('tema_oscuro');
      if (saved === '1') setIsDark(true);
      else if (saved === null) {
        const scheme = Appearance.getColorScheme();
        setIsDark(scheme === 'dark');
      }
    })();
  }, []);

  const toggle = async () => {
    const next = !isDark;
    setIsDark(next);
    await guardarSesion('tema_oscuro', next ? '1' : '0');
  };

  const colors = isDark ? darkColors : lightColors;
  return <ThemeContext.Provider value={{ colors, isDark, toggle }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 999,
};

export function typography(colors: ThemeColors) {
  return {
    title: { fontSize: 24, fontWeight: '800' as const, color: colors.text },
    subtitle: { fontSize: 16, fontWeight: '600' as const, color: colors.textSecondary },
    body: { fontSize: 14, color: colors.text },
    caption: { fontSize: 12, color: colors.textMuted },
    button: { fontSize: 15, fontWeight: '700' as const, color: colors.white },
  };
}