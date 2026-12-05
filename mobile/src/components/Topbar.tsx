import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme';

type Props = {
  establecimiento: string;
  conectado: boolean;
  nombre: string;
  rol: string;
  isDark: boolean;
  onToggleTheme: () => void;
  onToggleSidebar: () => void;
  onSalir: () => void;
};

export function Topbar({ establecimiento, conectado, nombre, rol, isDark, onToggleTheme, onToggleSidebar, onSalir }: Props) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const compacto = width < 640;
  const muyCompacto = width < 420;
  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderBottomColor: colors.border, paddingHorizontal: compacto ? 12 : 20 }]}>
      <View style={styles.left}>
        <Pressable onPress={onToggleSidebar} style={[styles.iconBtn, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}>
          <Ionicons name="menu-outline" size={20} color={colors.textSecondary} />
        </Pressable>
        <Text style={[styles.establecimiento, { color: colors.text }]} numberOfLines={1}>{establecimiento}</Text>
        {!compacto && (
          <View style={styles.conn}>
            <View style={[styles.dot, { backgroundColor: conectado ? colors.success : colors.danger }]} />
            <Text style={[styles.connText, { color: colors.textSecondary }]}>{conectado ? 'Conectado' : 'Sin conexión'}</Text>
          </View>
        )}
      </View>
      <View style={styles.right}>
        {!muyCompacto && <Text style={[styles.usuario, { color: colors.text }]} numberOfLines={1}>{nombre}</Text>}
        {!compacto && <Text style={[styles.rol, { color: colors.textSecondary }]}>{rol}</Text>}
        <Pressable onPress={onToggleTheme} style={[styles.iconBtn, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}>
          <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={18} color={colors.textSecondary} />
        </Pressable>
        <Pressable onPress={onSalir} style={[styles.iconBtn, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}>
          <Ionicons name="log-out-outline" size={18} color={colors.textSecondary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { height: 64, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  left: { flexDirection: 'row', alignItems: 'center', gap: 16, flex: 1, minWidth: 0 },
  establecimiento: { fontSize: 18, fontWeight: '800', flexShrink: 1 },
  conn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  connText: { fontSize: 12, fontWeight: '600' },
  right: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 0 },
  usuario: { fontSize: 14, fontWeight: '700', maxWidth: 140 },
  rol: { fontSize: 12, textTransform: 'capitalize' },
  iconBtn: { width: 36, height: 36, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});