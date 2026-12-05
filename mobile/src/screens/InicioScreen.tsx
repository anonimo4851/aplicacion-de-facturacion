import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMemo } from 'react';
import { Ionicons } from '@expo/vector-icons';

import { Badge } from '../components/Badge';
import { Card } from '../components/Card';
import { FadeInView } from '../components/FadeInView';
import { ScreenHeader } from '../components/ScreenHeader';
import { radius, spacing, typography, useTheme } from '../theme';
import type { Rol } from '../types';

type Props = { nombre: string; rol: Rol; onSalir: () => void; onModulo: (titulo: string, descripcion: string) => void };

type Modulo = { titulo: string; descripcion: string; roles: Rol[]; icon: keyof typeof Ionicons.glyphMap; tone: 'info' | 'success' | 'warning' | 'neutral' };

const modulos: Modulo[] = [
  { titulo: 'Artículos', descripcion: 'Consulta existencias, precios y categorías.', roles: ['administrador', 'cajero'], icon: 'cube-outline', tone: 'info' },
  { titulo: 'Clientes', descripcion: 'Registra y consulta la información de clientes.', roles: ['administrador', 'cajero'], icon: 'people-outline', tone: 'success' },
  { titulo: 'Nueva factura', descripcion: 'Registra una venta y genera su comprobante.', roles: ['administrador', 'cajero'], icon: 'add-circle-outline', tone: 'info' },
  { titulo: 'Facturas', descripcion: 'Consulta facturas y aplica filtros.', roles: ['administrador', 'cajero'], icon: 'document-text-outline', tone: 'neutral' },
  { titulo: 'Reservas', descripcion: 'Consulta reservas y registra abonos.', roles: ['administrador', 'cajero'], icon: 'calendar-outline', tone: 'warning' },
  { titulo: 'Usuarios', descripcion: 'Gestiona usuarios y roles.', roles: ['administrador'], icon: 'person-circle-outline', tone: 'neutral' },
  { titulo: 'Configuración', descripcion: 'Modifica la información del establecimiento.', roles: ['administrador'], icon: 'settings-outline', tone: 'neutral' },
  { titulo: 'Historial inventario', descripcion: 'Consulta movimientos de entrada y salida.', roles: ['administrador'], icon: 'time-outline', tone: 'neutral' },
];

export function InicioScreen({ nombre, rol, onSalir, onModulo }: Props) {
  const { colors, isDark, toggle } = useTheme();
  const t = typography(colors);
  const styles = useMemo(() => createStyles(colors, t), [colors, t]);

  return (
    <ScrollView showsVerticalScrollIndicator contentContainerStyle={styles.contenedor}>
      <FadeInView>
      <View style={styles.hero}>
        <View>
          <Text style={styles.saludo}>Hola, {nombre}</Text>
          <View style={styles.rolRow}>
            <Badge label={rol} tone="info" />
          </View>
        </View>
        <View style={styles.headerActions}>
          <Pressable onPress={toggle} style={styles.iconBtn}>
            <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={18} color={colors.textSecondary} />
          </Pressable>
          <Pressable onPress={onSalir} style={styles.salir}>
            <Ionicons name="log-out-outline" size={18} color={colors.textSecondary} />
            <Text style={styles.textoSalir}>Salir</Text>
          </Pressable>
        </View>
      </View>

      <ScreenHeader title="¿Qué deseas hacer?" subtitle="Selecciona un módulo para comenzar." />

      <View style={styles.grid}>
        {modulos
          .filter((modulo) => modulo.roles.includes(rol))
          .map((modulo) => (
            <Pressable key={modulo.titulo} onPress={() => onModulo(modulo.titulo, modulo.descripcion)} style={styles.moduloPressable}>
              <Card style={styles.modulo}>
                <View style={styles.moduloHeader}>
                  <View style={[styles.iconWrap, { backgroundColor: modulo.tone === 'info' ? colors.primaryLight : modulo.tone === 'success' ? colors.successLight : modulo.tone === 'warning' ? colors.warningLight : colors.surfaceAlt }]}>
                    <Ionicons name={modulo.icon} size={22} color={modulo.tone === 'info' ? colors.primary : modulo.tone === 'success' ? colors.success : modulo.tone === 'warning' ? colors.warning : colors.textSecondary} />
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </View>
                <Text style={styles.moduloTitulo}>{modulo.titulo}</Text>
                <Text style={styles.moduloDescripcion}>{modulo.descripcion}</Text>
              </Card>
            </Pressable>
          ))}
      </View>
      <Text style={styles.copyright}>© 2026 assasing485. Todos los derechos reservados.</Text>
      </FadeInView>
    </ScrollView>
  );
}

function createStyles(colors: any, t: any) {
  return StyleSheet.create({
    contenedor: { flexGrow: 1, backgroundColor: colors.background, padding: 20 },
    hero: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, paddingTop: 4 },
    saludo: { ...t.title, fontSize: 26 },
    rolRow: { marginTop: 4 },
    headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    iconBtn: { width: 36, height: 36, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
    salir: { flexDirection: 'row', alignItems: 'center', gap: 4, borderColor: colors.border, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.surface },
    textoSalir: { color: colors.textSecondary, fontWeight: '600', fontSize: 13 },
    grid: { gap: 12 },
    moduloPressable: { width: '100%' },
    modulo: { gap: 8 },
    moduloHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    iconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    moduloTitulo: { ...t.subtitle, color: colors.text, fontSize: 17 },
    moduloDescripcion: { ...t.caption, color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
    copyright: { textAlign: 'center', color: colors.textMuted, fontSize: 11, marginTop: 24 },
  });
}