import { StyleSheet, View, ViewStyle } from 'react-native';
import { useMemo } from 'react';
import { useTheme } from '../theme';

type Props = { children: React.ReactNode; style?: ViewStyle; padded?: boolean };

export function Card({ children, style, padded = true }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={[styles.card, padded && styles.padded, style]}>
      {children}
    </View>
  );
}

function createStyles(colors: any) {
  return StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: '#0F172A',
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
      elevation: 2,
    },
    padded: { padding: 16 },
  });
}