import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { API_BASE_URL } from '../config';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { FadeInView } from '../components/FadeInView';
import { Input } from '../components/Input';
import { ScreenHeader } from '../components/ScreenHeader';
import { leerSesion } from '../storage';
import { radius, spacing, typography, useTheme } from '../theme';
import { formatearMiles, soloNumeros } from '../utils/formato';
import type { Articulo, Cliente } from '../types';

type Props = { onCreada?: (idFactura: number) => void };
type Linea = { articulo: Articulo; cantidad: number };
type Metodo = 'efectivo' | 'transferencia' | 'tarjeta' | 'otro';

const dinero = (valor: number | string) => Number(valor).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

export function NuevaFacturaScreen({ onCreada }: Props) {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = useMemo(() => createStyles(colors, t), [colors, t]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [articulos, setArticulos] = useState<Articulo[]>([]);
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [clienteNuevo, setClienteNuevo] = useState(true);
  const [buscarArticulo, setBuscarArticulo] = useState('');
  const [idCliente, setIdCliente] = useState<number | null>(null);
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [celular, setCelular] = useState('');
  const [correo, setCorreo] = useState('');
  const [metodo, setMetodo] = useState<Metodo>('efectivo');
  const [tipoVenta, setTipoVenta] = useState<'contado' | 'fiado'>('contado');
  const [abonoInicial, setAbonoInicial] = useState('0');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [facturaCreada, setFacturaCreada] = useState<{ id: number; numero: string } | null>(null);
  const scrollRef = useRef<any>(null);

  const total = useMemo(() => lineas.reduce((suma, linea) => suma + Number(linea.articulo.precio_venta) * linea.cantidad, 0), [lineas]);
  const articulosFiltrados = useMemo(() => {
    const texto = buscarArticulo.trim().toLocaleLowerCase();
    if (!texto) return articulos;
    return articulos.filter((articulo) => articulo.nombre.toLocaleLowerCase().includes(texto) || articulo.codigo?.toLocaleLowerCase().includes(texto));
  }, [articulos, buscarArticulo]);

  useEffect(() => { void cargarDatos(); }, []);
  useEffect(() => {
    if (facturaCreada) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [facturaCreada]);

  async function cargarDatos() {
    try {
      const token = await leerSesion('token_sesion');
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const [respuestaClientes, respuestaArticulos] = await Promise.all([fetch(`${API_BASE_URL}/api/clientes`, { headers }), fetch(`${API_BASE_URL}/api/articulos`, { headers })]);
      const datosClientes = await respuestaClientes.json();
      const datosArticulos = await respuestaArticulos.json();
      if (!respuestaClientes.ok || !respuestaArticulos.ok) throw new Error('No fue posible cargar clientes y artículos.');
      setClientes(datosClientes as Cliente[]);
      setArticulos(datosArticulos as Articulo[]);
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible cargar los datos.');
    } finally {
      setCargando(false);
    }
  }

  function agregarArticulo(articulo: Articulo) {
    setLineas((actuales) => {
      const existente = actuales.find((linea) => linea.articulo.id_articulo === articulo.id_articulo);
      if (existente) return actuales.map((linea) => linea.articulo.id_articulo === articulo.id_articulo ? { ...linea, cantidad: Math.min(linea.cantidad + 1, articulo.existencia) } : linea);
      return [...actuales, { articulo, cantidad: 1 }];
    });
  }

  function cambiarCantidad(idArticulo: number, cantidad: number) {
    if (cantidad <= 0) setLineas((actuales) => actuales.filter((linea) => linea.articulo.id_articulo !== idArticulo));
    else setLineas((actuales) => actuales.map((linea) => linea.articulo.id_articulo === idArticulo ? { ...linea, cantidad: Math.min(cantidad, linea.articulo.existencia) } : linea));
  }

  async function guardarFactura() {
    const montoFiado = Number(abonoInicial.replace(/\./g, '').replace(',', '.'));
    if (!lineas.length) { setMensaje('Agrega al menos un artículo.'); return; }
    if (!clienteNuevo && idCliente == null) { setMensaje('Selecciona un cliente o activa “Registrar cliente nuevo”.'); return; }
    if (clienteNuevo && !nombre.trim()) { setMensaje('El nombre del nuevo cliente es obligatorio.'); return; }
    if (tipoVenta === 'fiado' && (!Number.isFinite(montoFiado) || montoFiado < 0 || montoFiado >= total)) { setMensaje('El abono inicial del fiado debe ser menor que el total. Usa 0 si no hay abono.'); return; }
    setGuardando(true);
    setMensaje('');
    setFacturaCreada(null);
    try {
      const token = await leerSesion('token_sesion');
      const montoPago = tipoVenta === 'fiado' ? montoFiado : total;
      const respuesta = await fetch(`${API_BASE_URL}/api/facturas`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ id_cliente: clienteNuevo ? null : idCliente, datos_cliente: clienteNuevo ? { nombre: nombre.trim(), apellido: apellido.trim() || null, celular: celular.trim() || null, correo: correo.trim() || null } : null, articulos: lineas.map((linea) => ({ id_articulo: linea.articulo.id_articulo, cantidad: linea.cantidad })), metodo_pago: metodo, monto_pago: montoPago }) });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible guardar la factura.');
      setFacturaCreada({ id: datos.id_factura, numero: datos.numero_factura });
      Alert.alert(tipoVenta === 'fiado' ? 'Venta fiada registrada' : 'Factura registrada', `Número: ${datos.numero_factura}\nTotal: ${dinero(datos.total)}${tipoVenta === 'fiado' ? `\nSaldo pendiente: ${dinero(Number(datos.total) - montoPago)}` : ''}`, [
        { text: 'Ver factura', onPress: () => onCreada?.(datos.id_factura) },
        { text: 'OK' },
      ]);
      setLineas([]); setIdCliente(null); setClienteNuevo(true); setNombre(''); setApellido(''); setCelular(''); setCorreo(''); setTipoVenta('contado'); setAbonoInicial('0');
      await cargarDatos();
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible guardar la factura.');
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) return <View style={styles.cargando}><ActivityIndicator color={colors.primary} /></View>;

  return (
    <FadeInView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView showsVerticalScrollIndicator ref={scrollRef} contentContainerStyle={styles.contenedor}>
      <ScreenHeader title="Nueva factura" subtitle="Selecciona el cliente y agrega los artículos de la venta." />

      {facturaCreada && (
        <View style={styles.exito}>
          <Text style={styles.exitoTexto}>Factura creada: {facturaCreada.numero}</Text>
          <Button title="Ver factura" size="sm" onPress={() => { onCreada?.(facturaCreada.id); setFacturaCreada(null); }} />
        </View>
      )}

      <Card style={styles.seccion}>
        <Text style={styles.seccionTitulo}>Cliente</Text>
        <View style={styles.opciones}>
          <Pressable onPress={() => setClienteNuevo(false)} style={[styles.opcion, !clienteNuevo && styles.opcionActiva]}>
            <Text style={[styles.opcionTexto, !clienteNuevo && styles.opcionTextoActivo]}>Cliente existente</Text>
          </Pressable>
          <Pressable onPress={() => { setClienteNuevo(true); setIdCliente(null); }} style={[styles.opcion, clienteNuevo && styles.opcionActiva]}>
            <Text style={[styles.opcionTexto, clienteNuevo && styles.opcionTextoActivo]}>Registrar cliente nuevo</Text>
          </Pressable>
        </View>
        {!clienteNuevo && (
          <View style={styles.listaClientes}>
            {clientes.map((cliente) => (
              <Pressable key={cliente.id_cliente} onPress={() => setIdCliente(cliente.id_cliente)} style={[styles.clienteItem, idCliente === cliente.id_cliente && styles.clienteSeleccionado]}>
                <Text style={styles.clienteNombre}>{cliente.nombre} {cliente.apellido ?? ''}</Text>
                <Text style={styles.clienteDetalle}>{cliente.celular ?? cliente.correo ?? 'Sin contacto'}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {clienteNuevo && (
          <View style={styles.formulario}>
            <Input value={nombre} onChangeText={setNombre} placeholder="Nombre *" />
            <Input value={apellido} onChangeText={setApellido} placeholder="Apellido" />
            <Input value={celular} onChangeText={setCelular} placeholder="Celular" keyboardType="phone-pad" />
            <Input value={correo} onChangeText={setCorreo} placeholder="Correo electrónico" keyboardType="email-address" autoCapitalize="none" />
          </View>
        )}
      </Card>

      <Card style={styles.seccion}>
        <Text style={styles.seccionTitulo}>Artículos</Text>
        <Input value={buscarArticulo} onChangeText={setBuscarArticulo} placeholder="Buscar por nombre o código" />
        <View style={styles.listaArticulos}>
          {articulosFiltrados.map((articulo) => (
            <View key={articulo.id_articulo} style={styles.articuloItem}>
              <View style={styles.articuloInfo}>
                <Text style={styles.articuloNombre}>{articulo.nombre}</Text>
                <Text style={styles.articuloDetalle}>{articulo.codigo ? `Código: ${articulo.codigo} · ` : ''}{dinero(articulo.precio_venta)} · Existencia: {articulo.existencia}</Text>
              </View>
              <Button title="Agregar" size="sm" disabled={!articulo.existencia} onPress={() => agregarArticulo(articulo)} />
            </View>
          ))}
          {!articulosFiltrados.length && <Text style={styles.vacio}>No se encontraron artículos.</Text>}
        </View>
      </Card>

      {!!lineas.length && (
        <Card style={styles.seccion}>
          <Text style={styles.seccionTitulo}>Detalle de la venta</Text>
          {lineas.map((linea) => (
            <View key={linea.articulo.id_articulo} style={styles.lineaItem}>
              <Text style={styles.lineaNombre}>{linea.articulo.nombre}</Text>
              <View style={styles.cantidadControl}>
                <Pressable onPress={() => cambiarCantidad(linea.articulo.id_articulo, linea.cantidad - 1)} style={styles.cantidadBtn}>
                  <Text style={styles.cantidadBtnTexto}>−</Text>
                </Pressable>
                <Text style={styles.cantidadTexto}>{linea.cantidad}</Text>
                <Pressable onPress={() => cambiarCantidad(linea.articulo.id_articulo, linea.cantidad + 1)} style={styles.cantidadBtn}>
                  <Text style={styles.cantidadBtnTexto}>+</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </Card>
      )}

      <Card style={styles.seccion}>
        <Text style={styles.seccionTitulo}>Tipo de venta</Text>
        <View style={styles.opciones}>
          <Pressable onPress={() => setTipoVenta('contado')} style={[styles.opcion, tipoVenta === 'contado' && styles.opcionActiva]}>
            <Text style={[styles.opcionTexto, tipoVenta === 'contado' && styles.opcionTextoActivo]}>Pago completo</Text>
          </Pressable>
          <Pressable onPress={() => setTipoVenta('fiado')} style={[styles.opcion, tipoVenta === 'fiado' && styles.opcionActiva]}>
            <Text style={[styles.opcionTexto, tipoVenta === 'fiado' && styles.opcionTextoActivo]}>Fiado</Text>
          </Pressable>
        </View>
        {tipoVenta === 'fiado' && (
          <>
            <Input label="Abono inicial (opcional)" value={abonoInicial} onChangeText={(t) => setAbonoInicial(formatearMiles(soloNumeros(t, true), true))} keyboardType="decimal-pad" placeholder="0" />
            <Text style={styles.ayuda}>El saldo quedará pendiente para registrar abonos después.</Text>
          </>
        )}
        <Text style={styles.seccionTitulo}>{tipoVenta === 'fiado' && Number(abonoInicial.replace(/\./g, '').replace(',', '.')) === 0 ? 'Método para futuros abonos' : 'Método de pago'}</Text>
        <View style={styles.metodos}>
          {(['efectivo', 'transferencia', 'tarjeta', 'otro'] as Metodo[]).map((opcion) => (
            <Pressable key={opcion} onPress={() => setMetodo(opcion)} style={[styles.metodo, metodo === opcion && styles.metodoActivo]}>
              <Text style={[styles.metodoTexto, metodo === opcion && styles.metodoTextoActivo]}>{opcion}</Text>
            </Pressable>
          ))}
        </View>
      </Card>

      {!!mensaje && <Text style={styles.mensaje}>{mensaje}</Text>}

      <View style={styles.totalCard}>
        <Text style={styles.total}>Total: {dinero(total)}</Text>
        {tipoVenta === 'fiado' && <Text style={styles.saldoFiado}>Saldo fiado: {dinero(Math.max(0, total - (Number(abonoInicial.replace(/\./g, '').replace(',', '.')) || 0)))}</Text>}
      </View>

      <Button title={guardando ? 'Guardando...' : tipoVenta === 'fiado' ? 'Confirmar venta fiada' : 'Confirmar factura'} onPress={() => void guardarFactura()} disabled={guardando} fullWidth size="lg" />
    </ScrollView>
    </FadeInView>
  );
}

function createStyles(colors: any, t: any) {
  return StyleSheet.create({
  contenedor: { flexGrow: 1, backgroundColor: colors.background, padding: spacing.xl, paddingBottom: spacing.xxl },
  cargando: { alignItems: 'center', backgroundColor: colors.background, flex: 1, justifyContent: 'center' },
  exito: { backgroundColor: colors.successLight, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.lg, borderWidth: 1, borderColor: colors.success },
  exitoTexto: { color: colors.success, fontWeight: '800', marginBottom: spacing.sm },
  seccion: { marginBottom: spacing.lg },
  seccionTitulo: { ...t.caption, fontWeight: '700', color: colors.textSecondary, marginBottom: spacing.sm, textTransform: 'uppercase', letterSpacing: 0.5 },
  opciones: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  opcion: { flex: 1, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' },
  opcionActiva: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  opcionTexto: { color: colors.textSecondary, fontWeight: '600', fontSize: 13 },
  opcionTextoActivo: { color: colors.primary },
  listaClientes: { gap: spacing.xs, marginBottom: spacing.md },
  clienteItem: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  clienteSeleccionado: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  clienteNombre: { color: colors.text, fontWeight: '700' },
  clienteDetalle: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  formulario: { gap: spacing.xs, marginTop: spacing.sm },
  listaArticulos: { marginTop: spacing.sm, gap: spacing.sm },
  articuloItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  articuloInfo: { flex: 1 },
  articuloNombre: { color: colors.text, fontWeight: '700' },
  articuloDetalle: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  vacio: { color: colors.textMuted, textAlign: 'center', paddingVertical: spacing.md },
  lineaItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm },
  lineaNombre: { color: colors.text, fontWeight: '600', flex: 1 },
  cantidadControl: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  cantidadBtn: { width: 32, height: 32, borderRadius: radius.sm, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  cantidadBtnTexto: { color: colors.primary, fontSize: 18, fontWeight: '800' },
  cantidadTexto: { color: colors.text, fontWeight: '800', minWidth: 24, textAlign: 'center' },
  metodos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm },
  metodo: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  metodoActivo: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  metodoTexto: { color: colors.textSecondary, textTransform: 'capitalize', fontSize: 13 },
  metodoTextoActivo: { color: colors.primary, fontWeight: '700' },
  ayuda: { color: colors.textMuted, fontSize: 12, marginTop: spacing.xs },
  mensaje: { color: colors.danger, fontSize: 13, marginBottom: spacing.md },
  totalCard: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, alignItems: 'flex-end' },
  total: { color: colors.primary, fontSize: 22, fontWeight: '800' },
  saldoFiado: { color: colors.warning, fontSize: 15, fontWeight: '700', marginTop: spacing.xs },
});
}