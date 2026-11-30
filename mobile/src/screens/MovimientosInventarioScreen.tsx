import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { API_BASE_URL } from '../config';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { ScreenHeader } from '../components/ScreenHeader';
import { leerSesion } from '../storage';
import { radius, spacing, typography, useTheme } from '../theme';

type Movimiento = {
  id_movimiento: number;
  id_articulo: number;
  nombre_articulo: string;
  tipo_movimiento: string;
  cantidad: number;
  descripcion: string | null;
  fecha_movimiento: string;
  usuario: string;
};

export function MovimientosInventarioScreen() {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = createStyles(colors, t);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState('');

  useEffect(() => { void cargar(); }, []);

  async function cargar() {
    setCargando(true);
    setMensaje('');
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/movimientos-inventario`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible consultar los movimientos.');
      setMovimientos(datos as Movimiento[]);
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible consultar los movimientos.');
    } finally {
      setCargando(false);
    }
  }

  function tono(tipo: string): 'success' | 'danger' | 'neutral' {
    if (tipo === 'venta' || tipo === 'salida') return 'danger';
    if (tipo === 'devolucion') return 'success';
    return 'neutral';
  }

  if (mensaje) return (
    <View style={styles.centrado}>
      <Ionicons name="alert-circle-outline" size={48} color={colors.danger} />
      <Text style={styles.error}>{mensaje}</Text>
    </View>
  );

  return (
    <ScrollView contentContainerStyle={styles.contenedor}>
      <ScreenHeader title="Historial de inventario" subtitle="Movimientos de entrada y salida." />

      {cargando ? (
        <View style={styles.centrado}><ActivityIndicator color={colors.primary} size="large" /></View>
      ) : movimientos.length ? (
        movimientos.map((movimiento) => (
          <Card key={movimiento.id_movimiento} style={styles.tarjeta}>
            <View style={styles.fila}>
              <Text style={styles.nombre}>{movimiento.nombre_articulo}</Text>
              <Badge tone={tono(movimiento.tipo_movimiento)} label={movimiento.tipo_movimiento} />
            </View>
            <Text style={styles.detalle}>Cantidad: {movimiento.cantidad}</Text>
            <Text style={styles.detalle}>Usuario: {movimiento.usuario}</Text>
            <Text style={styles.detalle}>{new Date(movimiento.fecha_movimiento).toLocaleString('es-CO')}</Text>
            {!!movimiento.descripcion && <Text style={styles.detalle}>{movimiento.descripcion}</Text>}
          </Card>
        ))
      ) : (
        <EmptyState title="Sin movimientos" description="Aún no hay movimientos de inventario registrados." icon="time-outline" />
      )}
    </ScrollView>
  );
}

function Badge({ label, tone }: { label: string; tone: 'success' | 'danger' | 'neutral' }) {
  const { colors } = useTheme();
  const bg = tone === 'success' ? colors.successLight : tone === 'danger' ? colors.dangerLight : colors.surfaceAlt;
  const color = tone === 'success' ? colors.success : tone === 'danger' ? colors.danger : colors.textSecondary;
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: bg }}>
      <Text style={{ fontSize: 12, fontWeight: '700', textTransform: 'capitalize', color }}>{label}</Text>
    </View>
  );
}

function createStyles(colors: any, t: any) {
  return StyleSheet.create({
    contenedor: { flexGrow: 1, backgroundColor: colors.background, padding: 20 },
    centrado: { alignItems: 'center', backgroundColor: colors.background, flex: 1, justifyContent: 'center', padding: 20, gap: 12 },
    error: { color: colors.danger, textAlign: 'center' },
    tarjeta: { marginBottom: 12 },
    fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
    nombre: { color: colors.text, fontSize: 16, fontWeight: '700', flex: 1 },
    detalle: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
  });
}