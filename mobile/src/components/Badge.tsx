import { StyleSheet, Text, View } from 'react-native';
import { useMemo } from 'react';
import { useTheme } from '../theme';

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const toneMap = (colors: any): Record<Tone, { bg: string; text: string }> => ({
  success: { bg: colors.successLight, text: colors.success },
  warning: { bg: colors.warningLight, text: colors.warning },
  danger: { bg: colors.dangerLight, text: colors.danger },
  info: { bg: colors.primaryLight, text: colors.primary },
  neutral: { bg: colors.surfaceAlt, text: colors.textSecondary },
});

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { bg, text } = toneMap(colors)[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: text }]}>{label}</Text>
    </View>
  );
}

function createStyles(colors: any) {
  return StyleSheet.create({
    badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' },
    text: { fontSize: 12, fontWeight: '700', textTransform: 'capitalize' },
  });
}