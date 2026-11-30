import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radius, spacing, useTheme } from '../theme';

type Item = { key: string; label: string; icon: keyof typeof Ionicons.glyphMap; roles: string[] };

const items: Item[] = [
  { key: 'inicio', label: 'Inicio', icon: 'home-outline', roles: ['administrador', 'cajero'] },
  { key: 'articulos', label: 'Artículos', icon: 'cube-outline', roles: ['administrador', 'cajero'] },
  { key: 'clientes', label: 'Clientes', icon: 'people-outline', roles: ['administrador', 'cajero'] },
  { key: 'nuevaFactura', label: 'Nueva factura', icon: 'add-circle-outline', roles: ['administrador', 'cajero'] },
  { key: 'facturas', label: 'Facturas', icon: 'document-text-outline', roles: ['administrador', 'cajero'] },
  { key: 'reservas', label: 'Reservas', icon: 'calendar-outline', roles: ['administrador', 'cajero'] },
  { key: 'usuarios', label: 'Usuarios', icon: 'person-circle-outline', roles: ['administrador'] },
  { key: 'configuracion', label: 'Configuración', icon: 'settings-outline', roles: ['administrador'] },
  { key: 'movimientos', label: 'Historial inventario', icon: 'time-outline', roles: ['administrador'] },
  { key: 'chat', label: 'Chat interno', icon: 'chatbubbles-outline', roles: ['administrador', 'cajero'] },
  { key: 'sugerencias', label: 'Sugerencias', icon: 'bulb-outline', roles: ['administrador', 'cajero'] },
];

type Props = { rol: string; actual: string; collapsed: boolean; onToggle: () => void; onSelect: (key: string) => void };

export function Sidebar({ rol, actual, collapsed, onToggle, onSelect }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderRightColor: colors.border, width: collapsed ? 72 : 220 }]}>
      <View style={styles.logo}>
        <Ionicons name="receipt-outline" size={24} color={colors.primary} />
        {!collapsed && <Text style={[styles.logoText, { color: colors.text }]}>Facturación</Text>}
        <Pressable onPress={onToggle} style={styles.toggle}>
          <Ionicons name={collapsed ? 'chevron-forward' : 'chevron-back'} size={16} color={colors.textMuted} />
        </Pressable>
      </View>
      <ScrollView style={styles.menu} showsVerticalScrollIndicator={false}>
        {items.filter((item) => item.roles.includes(rol)).map((item) => {
          const activo = item.key === actual;
          return (
            <Pressable key={item.key} onPress={() => onSelect(item.key)} style={[styles.item, activo && { backgroundColor: colors.primaryLight }, collapsed && styles.itemCollapsed]}>
              <Ionicons name={item.icon} size={20} color={activo ? colors.primary : colors.textSecondary} />
              {!collapsed && <Text style={[styles.itemText, { color: activo ? colors.primary : colors.textSecondary, fontWeight: activo ? '700' : '500' }]}>{item.label}</Text>}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: 220, borderRightWidth: 1, paddingVertical: 16 },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, marginBottom: 16 },
  logoText: { fontSize: 18, fontWeight: '800' },
  toggle: { marginLeft: 'auto', padding: 4 },
  menu: { flex: 1, paddingHorizontal: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, marginBottom: 4 },
  itemCollapsed: { justifyContent: 'center', paddingHorizontal: 0 },
  itemText: { fontSize: 14 },
});