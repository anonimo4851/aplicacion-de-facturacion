import { StyleSheet, Text, View } from 'react-native';
import { useMemo } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { typography, useTheme } from '../theme';

type Props = { title: string; description?: string; icon?: keyof typeof Ionicons.glyphMap };

export function EmptyState({ title, description, icon = 'file-tray-outline' }: Props) {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = useMemo(() => createStyles(colors, t), [colors, t]);
  return (
    <View style={styles.container}>
      <Ionicons name={icon} size={48} color={colors.textMuted} />
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
    </View>
  );
}

function createStyles(colors: any, t: any) {
  return StyleSheet.create({
    container: { alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
    title: { ...t.subtitle, marginTop: 8 },
    description: { ...t.caption, textAlign: 'center', marginTop: 4 },
  });
}