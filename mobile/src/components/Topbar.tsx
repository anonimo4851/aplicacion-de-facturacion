import { Pressable, StyleSheet, Text, View } from 'react-native';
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
  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <View style={styles.left}>
        <Pressable onPress={onToggleSidebar} style={[styles.iconBtn, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}>
          <Ionicons name="menu-outline" size={20} color={colors.textSecondary} />
        </Pressable>
        <Text style={[styles.establecimiento, { color: colors.text }]}>{establecimiento}</Text>
        <View style={styles.conn}>
          <View style={[styles.dot, { backgroundColor: conectado ? colors.success : colors.danger }]} />
          <Text style={[styles.connText, { color: colors.textSecondary }]}>{conectado ? 'Conectado' : 'Sin conexión'}</Text>
        </View>
      </View>
      <View style={styles.right}>
        <Text style={[styles.usuario, { color: colors.text }]}>{nombre}</Text>
        <Text style={[styles.rol, { color: colors.textSecondary }]}>{rol}</Text>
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
  container: { height: 64, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  left: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  establecimiento: { fontSize: 18, fontWeight: '800' },
  conn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  connText: { fontSize: 12, fontWeight: '600' },
  right: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  usuario: { fontSize: 14, fontWeight: '700' },
  rol: { fontSize: 12, textTransform: 'capitalize' },
  iconBtn: { width: 36, height: 36, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});