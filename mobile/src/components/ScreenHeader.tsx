import { StyleSheet, Text, View } from 'react-native';
import { useMemo } from 'react';
import { typography, useTheme } from '../theme';

type Props = { title: string; subtitle?: string; right?: React.ReactNode };

export function ScreenHeader({ title, subtitle, right }: Props) {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = useMemo(() => createStyles(colors, t), [colors, t]);
  return (
    <View style={styles.container}>
      <View style={styles.texts}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

function createStyles(colors: any, t: any) {
  return StyleSheet.create({
    container: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, paddingTop: 4 },
    texts: { flex: 1 },
    title: { ...t.title, fontSize: 22 },
    subtitle: { ...t.caption, marginTop: 4 },
  });
}