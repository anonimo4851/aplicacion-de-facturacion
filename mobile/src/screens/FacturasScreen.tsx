import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { API_BASE_URL } from '../config';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { CategoriaPicker } from '../components/CategoriaPicker';
import { EmptyState } from '../components/EmptyState';
import { FadeInView } from '../components/FadeInView';
import { Input } from '../components/Input';
import { ScreenHeader } from '../components/ScreenHeader';
import { leerSesion } from '../storage';
import { radius, spacing, typography, useTheme } from '../theme';
import { exportarCSV } from '../utils/exportar';
import { useMemo } from 'react';
import type { Factura, Reserva } from '../types';

type Props = { rol: 'administrador' | 'cajero'; onDetalle: (idFactura: number) => void; onDetalleReserva: (idReserva: number) => void };
const dinero = (valor: string) => Number(valor).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

export function FacturasScreen({ rol, onDetalle, onDetalleReserva }: Props) {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = useMemo(() => createStyles(colors, t), [colors, t]);
  const [facturas, setFacturas] = useState<Factura[]>([]);
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [vista, setVista] = useState<'facturas' | 'reservas'>('facturas');
  const [numero, setNumero] = useState('');
  const [cliente, setCliente] = useState('');
  const [estado, setEstado] = useState('');
  const [minimo, setMinimo] = useState('');
  const [maximo, setMaximo] = useState('');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [metodoPago, setMetodoPago] = useState('');
  const [categoria, setCategoria] = useState('');
  const [categoriaSin, setCategoriaSin] = useState(false);
  const [categorias, setCategorias] = useState<{ id_categoria: number; nombre: string }[]>([]);
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState('');
  const estados = vista === 'facturas' ? ['', 'pendiente', 'pagada', 'anulada'] : ['', 'pendiente', 'abonada', 'pagada', 'cancelada'];

  async function cargarRegistros(vistaActual = vista, categoriaActual = categoria, sinCategoriaActual = categoriaSin) {
    setCargando(true);
    setMensaje('');
    try {
      const token = await leerSesion('token_sesion');
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      if (vistaActual === 'reservas') {
        const parametros = new URLSearchParams();
        if (estado) parametros.set('estado', estado);
        if (cliente.trim()) parametros.set('cliente', cliente.trim());
        if (categoriaActual.trim()) parametros.set('categoria', categoriaActual.trim());
        if (sinCategoriaActual) parametros.set('sin_categoria', 'true');
        const consulta = parametros.toString() ? `?${parametros.toString()}` : '';
        const respuesta = await fetch(`${API_BASE_URL}/api/reservas${consulta}`, { headers });
        const datos = await respuesta.json();
        if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible consultar las reservas.');
        setReservas(datos as Reserva[]);
      } else {
        const parametros = new URLSearchParams();
        if (numero.trim()) parametros.set('numero_factura', numero.trim());
        if (cliente.trim()) parametros.set('cliente', cliente.trim());
        if (estado) parametros.set('estado', estado);
        if (minimo.trim()) parametros.set('monto_minimo', minimo.trim());
        if (maximo.trim()) parametros.set('monto_maximo', maximo.trim());
        if (fechaDesde.trim()) parametros.set('fecha_desde', fechaDesde.trim());
        if (fechaHasta.trim()) parametros.set('fecha_hasta', fechaHasta.trim());
        if (metodoPago.trim()) parametros.set('metodo_pago', metodoPago.trim());
        if (categoriaActual.trim()) parametros.set('categoria', categoriaActual.trim());
        if (sinCategoriaActual) parametros.set('sin_categoria', 'true');
        const consulta = parametros.toString() ? `?${parametros.toString()}` : '';
        const respuesta = await fetch(`${API_BASE_URL}/api/facturas${consulta}`, { headers });
        const datos = await respuesta.json();
        if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible consultar las facturas.');
        setFacturas(datos as Factura[]);
      }
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible consultar los registros.');
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => { void cargarRegistros(); }, [vista]);

  useEffect(() => {
    void (async () => {
      try {
        const token = await leerSesion('token_sesion');
        const respuesta = await fetch(`${API_BASE_URL}/api/categorias`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
        if (respuesta.ok) setCategorias(await respuesta.json());
      } catch { /* sin categorías */ }
    })();
  }, []);

  function confirmarAnulacion(idFactura: number, numeroFactura: string) {
    const mensaje = `¿Deseas anular la factura ${numeroFactura}? Su inventario será devuelto y se conservará el historial.`;
    if (Platform.OS === 'web') {
      if (window.confirm(mensaje)) void anularFactura(idFactura);
      return;
    }
    Alert.alert('Anular factura', mensaje, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Anular', style: 'destructive', onPress: () => void anularFactura(idFactura) },
    ]);
  }

  async function anularFactura(idFactura: number) {
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/facturas/${idFactura}`, { method: 'DELETE', headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!respuesta.ok) { const datos = await respuesta.json(); throw new Error(datos.detail ?? 'No fue posible anular la factura.'); }
      await cargarRegistros();
      Alert.alert('Factura anulada', 'La factura se anuló correctamente.');
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible anular la factura.');
    }
  }

  function toneEstado(estado: string): 'success' | 'warning' | 'danger' | 'neutral' {
    if (estado === 'pagada') return 'success';
    if (estado === 'pendiente' || estado === 'abonada') return 'warning';
    if (estado === 'anulada' || estado === 'cancelada') return 'danger';
    return 'neutral';
  }

  const lista: Array<Factura | Reserva> = vista === 'facturas' ? facturas : reservas;

  return (
    <FadeInView style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList showsVerticalScrollIndicator style={{ flex: 1 }}
        data={lista}
        keyExtractor={(item) => (vista === 'facturas' ? String((item as Factura).id_factura) : String((item as Reserva).id_reserva))}
        renderItem={({ item }) => (
          <View>
            {vista === 'facturas' ? (
              <Card style={styles.tarjeta}>
                <Pressable onPress={() => onDetalle((item as Factura).id_factura)}>
                  <View style={styles.tarjetaHeader}>
                    <Text style={styles.numero}>{(item as Factura).numero_factura}</Text>
                    <Badge label={(item as Factura).estado} tone={toneEstado((item as Factura).estado)} />
                  </View>
                  <Text style={styles.detalle}>Total: {dinero((item as Factura).total)}</Text>
                  {(item as Factura).estado === 'pendiente' && <Text style={styles.saldoFiado}>Saldo fiado: {dinero((item as Factura).saldo_pendiente)}</Text>}
                  <Text style={styles.detalle}>Artículos: {(item as Factura).detalles.length}</Text>
                  <Text style={styles.verDetalle}>Ver detalle →</Text>
                </Pressable>
                {rol === 'administrador' && (item as Factura).estado !== 'anulada' && (
                  <Button title="Anular factura" variant="danger" size="sm" onPress={() => confirmarAnulacion((item as Factura).id_factura, (item as Factura).numero_factura)} style={styles.anularBtn} />
                )}
              </Card>
            ) : (
              <Pressable onPress={() => onDetalleReserva((item as Reserva).id_reserva)}>
                <Card style={styles.tarjeta}>
                  <View style={styles.tarjetaHeader}>
                    <Text style={styles.numero}>{(item as Reserva).numero_reserva}</Text>
                    <Badge label={(item as Reserva).estado} tone={toneEstado((item as Reserva).estado)} />
                  </View>
                  <Text style={styles.detalle}>Cliente: {(item as Reserva).nombre_cliente}</Text>
                  <Text style={styles.detalle}>Total: {dinero((item as Reserva).total)}</Text>
                  <Text style={styles.detalle}>Saldo pendiente: {dinero((item as Reserva).saldo_pendiente)}</Text>
                  <Text style={styles.verDetalle}>Ver detalle →</Text>
                </Card>
              </Pressable>
            )}
          </View>
        )}
        contentContainerStyle={styles.contenedor}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <>
            <ScreenHeader title="Facturas y reservas" subtitle="Consulta y filtra tus operaciones." />

            <View style={styles.tabs}>
              <Pressable onPress={() => { setVista('facturas'); setEstado(''); }} style={[styles.tab, vista === 'facturas' && styles.tabActivo]}>
                <Ionicons name="document-text-outline" size={16} color={vista === 'facturas' ? colors.primary : colors.textSecondary} />
                <Text style={[styles.tabTexto, vista === 'facturas' && styles.tabTextoActivo]}>Facturas</Text>
              </Pressable>
              <Pressable onPress={() => { setVista('reservas'); setEstado(''); }} style={[styles.tab, vista === 'reservas' && styles.tabActivo]}>
                <Ionicons name="calendar-outline" size={16} color={vista === 'reservas' ? colors.primary : colors.textSecondary} />
                <Text style={[styles.tabTexto, vista === 'reservas' && styles.tabTextoActivo]}>Reservas</Text>
              </Pressable>
            </View>

            <Card style={styles.filtros}>
              {vista === 'facturas' && <Input value={numero} onChangeText={setNumero} placeholder="Número de factura" />}
              <Input value={cliente} onChangeText={setCliente} placeholder="Cliente (nombre, celular o correo)" />
              <Text style={styles.etiqueta}>Estado</Text>
              <View style={styles.estados}>
                {estados.map((opcion) => (
                  <Pressable key={opcion || 'todos'} onPress={() => setEstado(opcion)} style={[styles.estadoOpcion, estado === opcion && styles.estadoSeleccionado]}>
                    <Text style={[styles.estadoTexto, estado === opcion && styles.estadoTextoSeleccionado]}>
                      {opcion === 'pendiente' && vista === 'facturas' ? 'Fiados' : opcion || 'Todos'}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.etiqueta}>Categoría</Text>
              <CategoriaPicker
                categorias={categorias}
                seleccionada={categoriaSin ? 'Sin categoría' : categoria}
                onSeleccionar={(c) => { setCategoria(c.nombre); setCategoriaSin(false); void cargarRegistros(vista, c.nombre, false); }}
                onSinCategoria={() => { setCategoria(''); setCategoriaSin(true); void cargarRegistros(vista, '', true); }}
                onLimpiar={() => { setCategoria(''); setCategoriaSin(false); void cargarRegistros(vista, '', false); }}
              />
              {vista === 'facturas' && (
                <>
                  <View style={styles.fila}>
                    <Input value={minimo} onChangeText={setMinimo} placeholder="Monto mínimo" keyboardType="decimal-pad" style={styles.mitad} />
                    <Input value={maximo} onChangeText={setMaximo} placeholder="Monto máximo" keyboardType="decimal-pad" style={styles.mitad} />
                  </View>
                  <View style={styles.fila}>
                    <Input value={fechaDesde} onChangeText={setFechaDesde} placeholder="Desde (YYYY-MM-DD)" style={styles.mitad} />
                    <Input value={fechaHasta} onChangeText={setFechaHasta} placeholder="Hasta (YYYY-MM-DD)" style={styles.mitad} />
                  </View>
                  <Input value={metodoPago} onChangeText={setMetodoPago} placeholder="Método de pago" />
                </>
              )}
              <View style={styles.botonesFiltros}>
                <Button title="Aplicar filtros" onPress={() => void cargarRegistros()} fullWidth />
                <Button title="Exportar CSV" variant="outline" onPress={() => void exportarCSV(vista === 'facturas' ? 'facturas.csv' : 'reservas.csv', vista === 'facturas'
                  ? facturas.map((f) => ({ numero: f.numero_factura, total: f.total, estado: f.estado, articulos: f.detalles.length }))
                  : reservas.map((r) => ({ numero: r.numero_reserva, cliente: r.nombre_cliente, total: r.total, abonado: r.total_abonado, saldo: r.saldo_pendiente, estado: r.estado })))} fullWidth />
              </View>
            </Card>

            {!!mensaje && <Text style={styles.mensaje}>{mensaje}</Text>}

            {cargando ? <ActivityIndicator color={colors.primary} style={styles.cargando} /> : null}
          </>
        }
        ListEmptyComponent={
          cargando ? undefined : vista === 'facturas' ? (
            <EmptyState title="No se encontraron facturas" description="Ajusta los filtros o crea una nueva factura." icon="document-text-outline" />
          ) : (
            <EmptyState title="No se encontraron reservas" description="Ajusta los filtros o crea una nueva reserva." icon="calendar-outline" />
          )
        }
      />
    </FadeInView>
  );
}

function createStyles(colors: any, t: any) {
  return StyleSheet.create({
  contenedor: { flexGrow: 1, backgroundColor: colors.background, padding: spacing.xl, paddingBottom: spacing.xxl },
  tabs: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, paddingVertical: spacing.md },
  tabActivo: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  tabTexto: { color: colors.textSecondary, fontWeight: '600', fontSize: 14 },
  tabTextoActivo: { color: colors.primary },
  filtros: { marginBottom: spacing.lg },
  botonesFiltros: { gap: spacing.md },
  etiqueta: { ...t.caption, fontWeight: '700', color: colors.textSecondary, marginBottom: spacing.xs, textTransform: 'uppercase', letterSpacing: 0.5 },
  estados: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
  estadoOpcion: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  estadoSeleccionado: { backgroundColor: colors.primary, borderColor: colors.primary },
  estadoTexto: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  estadoTextoSeleccionado: { color: colors.white },
  fila: { flexDirection: 'row', gap: spacing.sm },
  mitad: { flex: 1 },
  mensaje: { color: colors.danger, fontSize: 13, marginBottom: spacing.md },
  cargando: { marginTop: spacing.xxl },
  tarjeta: { marginBottom: spacing.md },
  tarjetaHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  numero: { color: colors.text, fontSize: 16, fontWeight: '800' },
  detalle: { color: colors.textSecondary, fontSize: 13, marginTop: 4 },
  saldoFiado: { color: colors.warning, fontWeight: '700', marginTop: spacing.xs },
  verDetalle: { color: colors.primary, fontSize: 13, fontWeight: '700', marginTop: spacing.sm },
  anularBtn: { marginTop: spacing.md, alignSelf: 'flex-start' },
});
}