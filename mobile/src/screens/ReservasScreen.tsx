import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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

type Props = { onCreada?: (idReserva: number) => void };
type Linea = { articulo: Articulo; cantidad: number };
type Metodo = 'efectivo' | 'transferencia' | 'tarjeta' | 'otro';

const dinero = (valor: number | string) => Number(valor).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

export function ReservasScreen({ onCreada }: Props) {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = useMemo(() => createStyles(colors, t), [colors, t]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [articulos, setArticulos] = useState<Articulo[]>([]);
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [clienteNuevo, setClienteNuevo] = useState(true);
  const [idCliente, setIdCliente] = useState<number | null>(null);
  const [buscar, setBuscar] = useState('');
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [celular, setCelular] = useState('');
  const [correo, setCorreo] = useState('');
  const [abono, setAbono] = useState('0');
  const [metodo, setMetodo] = useState<Metodo>('efectivo');
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState('');
  const [reservaCreada, setReservaCreada] = useState<{ id: number; numero: string } | null>(null);
  const total = useMemo(() => lineas.reduce((suma, linea) => suma + Number(linea.articulo.precio_venta) * linea.cantidad, 0), [lineas]);
  const disponibles = useMemo(() => {
    const texto = buscar.trim().toLocaleLowerCase();
    return texto ? articulos.filter((a) => a.nombre.toLocaleLowerCase().includes(texto) || a.codigo?.toLocaleLowerCase().includes(texto)) : articulos;
  }, [articulos, buscar]);

  useEffect(() => { void cargarDatos(); }, []);

  async function cargarDatos() {
    try {
      const token = await leerSesion('token_sesion');
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const [rClientes, rArticulos] = await Promise.all([fetch(`${API_BASE_URL}/api/clientes`, { headers }), fetch(`${API_BASE_URL}/api/articulos`, { headers })]);
      const dClientes = await rClientes.json();
      const dArticulos = await rArticulos.json();
      if (!rClientes.ok || !rArticulos.ok) throw new Error('No fue posible cargar clientes y artículos.');
      setClientes(dClientes as Cliente[]);
      setArticulos(dArticulos as Articulo[]);
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible cargar los datos.');
    } finally {
      setCargando(false);
    }
  }

  function agregar(articulo: Articulo) {
    setLineas((actuales) => {
      const existe = actuales.find((linea) => linea.articulo.id_articulo === articulo.id_articulo);
      return existe
        ? actuales.map((linea) => linea.articulo.id_articulo === articulo.id_articulo ? { ...linea, cantidad: Math.min(linea.cantidad + 1, articulo.existencia) } : linea)
        : [...actuales, { articulo, cantidad: 1 }];
    });
  }

  function cambiarCantidad(idArticulo: number, cantidad: number) {
    setLineas((actuales) => cantidad <= 0
      ? actuales.filter((linea) => linea.articulo.id_articulo !== idArticulo)
      : actuales.map((linea) => linea.articulo.id_articulo === idArticulo ? { ...linea, cantidad: Math.min(cantidad, linea.articulo.existencia) } : linea));
  }

  async function guardar() {
    setReservaCreada(null);
    const valorAbono = Number(abono.replace(/\./g, '').replace(',', '.'));
    if (!lineas.length) { setMensaje('Agrega al menos un artículo.'); return; }
    if (!clienteNuevo && idCliente == null) { setMensaje('Selecciona un cliente existente o registra uno nuevo.'); return; }
    if (clienteNuevo && !nombre.trim()) { setMensaje('El nombre del cliente es obligatorio.'); return; }
    if (!Number.isFinite(valorAbono) || valorAbono < 0 || valorAbono > total) { setMensaje('El abono debe estar entre cero y el total de la reserva.'); return; }
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/reservas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ id_cliente: clienteNuevo ? null : idCliente, datos_cliente: clienteNuevo ? { nombre: nombre.trim(), apellido: apellido.trim() || null, celular: celular.trim() || null, correo: correo.trim() || null } : null, articulos: lineas.map((linea) => ({ id_articulo: linea.articulo.id_articulo, cantidad: linea.cantidad })), abono_inicial: valorAbono, metodo_pago: valorAbono > 0 ? metodo : null }),
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible guardar la reserva.');
      Alert.alert('Reserva registrada', `Número: ${datos.numero_reserva}\nSaldo pendiente: ${dinero(datos.saldo_pendiente)}`);
      setReservaCreada({ id: datos.id_reserva, numero: datos.numero_reserva });
      setLineas([]); setClienteNuevo(true); setIdCliente(null); setNombre(''); setApellido(''); setCelular(''); setCorreo(''); setAbono('0'); await cargarDatos();
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible guardar la reserva.');
    }
  }

  if (cargando) return <View style={styles.cargando}><ActivityIndicator color={colors.primary} /></View>;

  return (
    <FadeInView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView showsVerticalScrollIndicator contentContainerStyle={styles.contenedor}>
      <ScreenHeader title="Nueva reserva" subtitle="Reserva artículos y registra un abono inicial opcional." />

      {reservaCreada && (
        <View style={styles.exito}>
          <Text style={styles.exitoTexto}>Reserva creada: {reservaCreada.numero}</Text>
          <Button title="Ver reserva" size="sm" onPress={() => { onCreada?.(reservaCreada.id); setReservaCreada(null); }} />
        </View>
      )}

      <Card style={styles.seccion}>
        <Text style={styles.seccionTitulo}>Cliente</Text>
        <View style={styles.opciones}>
          <Pressable onPress={() => setClienteNuevo(true)} style={[styles.opcion, clienteNuevo && styles.opcionActiva]}>
            <Text style={[styles.opcionTexto, clienteNuevo && styles.opcionTextoActivo]}>Registrar cliente automáticamente</Text>
          </Pressable>
          <Pressable onPress={() => setClienteNuevo(false)} style={[styles.opcion, !clienteNuevo && styles.opcionActiva]}>
            <Text style={[styles.opcionTexto, !clienteNuevo && styles.opcionTextoActivo]}>Seleccionar cliente existente</Text>
          </Pressable>
        </View>
        {clienteNuevo ? (
          <View style={styles.formulario}>
            <Input value={nombre} onChangeText={setNombre} placeholder="Nombre *" />
            <Input value={apellido} onChangeText={setApellido} placeholder="Apellido" />
            <Input value={celular} onChangeText={setCelular} placeholder="Celular" keyboardType="phone-pad" />
            <Input value={correo} onChangeText={setCorreo} placeholder="Correo" keyboardType="email-address" autoCapitalize="none" />
          </View>
        ) : (
          <View style={styles.listaClientes}>
            {clientes.map((cliente) => (
              <Pressable key={cliente.id_cliente} onPress={() => setIdCliente(cliente.id_cliente)} style={[styles.clienteItem, idCliente === cliente.id_cliente && styles.clienteSeleccionado]}>
                <Text style={styles.clienteNombre}>{cliente.nombre} {cliente.apellido ?? ''}</Text>
                <Text style={styles.clienteDetalle}>{cliente.celular ?? cliente.correo ?? 'Sin contacto'}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </Card>

      <Card style={styles.seccion}>
        <Text style={styles.seccionTitulo}>Artículos</Text>
        <Input value={buscar} onChangeText={setBuscar} placeholder="Buscar por nombre o código" />
        <View style={styles.listaArticulos}>
          {disponibles.map((articulo) => (
            <View key={articulo.id_articulo} style={styles.articuloItem}>
              <View style={styles.articuloInfo}>
                <Text style={styles.articuloNombre}>{articulo.nombre}</Text>
                <Text style={styles.articuloDetalle}>{articulo.codigo ? `Código: ${articulo.codigo} · ` : ''}{dinero(articulo.precio_venta)} · Existencia: {articulo.existencia}</Text>
              </View>
              <Button title="Agregar" size="sm" disabled={!articulo.existencia} onPress={() => agregar(articulo)} />
            </View>
          ))}
        </View>
        {!!lineas.length && (
          <>
            <Text style={styles.seccionTitulo}>Artículos reservados</Text>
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
          </>
        )}
      </Card>

      <Card style={styles.seccion}>
        <Text style={styles.seccionTitulo}>Abono inicial</Text>
        <Input value={abono} onChangeText={(t) => setAbono(formatearMiles(soloNumeros(t, true), true))} placeholder="0" keyboardType="decimal-pad" />
        <Text style={styles.seccionTitulo}>Método de pago</Text>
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
      </View>

      <Button title="Confirmar reserva" onPress={() => void guardar()} fullWidth size="lg" />
    </ScrollView>
    </FadeInView>
  );
}

function createStyles(colors: any, t: any) {
  return StyleSheet.create({
  contenedor: { flexGrow: 1, backgroundColor: colors.background, padding: spacing.xl },
  cargando: { alignItems: 'center', backgroundColor: colors.background, flex: 1, justifyContent: 'center' },
  exito: { backgroundColor: colors.successLight, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.lg },
  exitoTexto: { color: colors.success, fontWeight: '800', marginBottom: spacing.sm },
  seccion: { marginBottom: spacing.lg },
  seccionTitulo: { ...t.caption, fontWeight: '700', color: colors.textSecondary, marginBottom: spacing.sm, textTransform: 'uppercase', letterSpacing: 0.5 },
  opciones: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  opcion: { flex: 1, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' },
  opcionActiva: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  opcionTexto: { color: colors.textSecondary, fontWeight: '600', fontSize: 13 },
  opcionTextoActivo: { color: colors.primary },
  formulario: { gap: spacing.xs, marginTop: spacing.sm },
  listaClientes: { gap: spacing.xs, marginBottom: spacing.md },
  clienteItem: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  clienteSeleccionado: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  clienteNombre: { color: colors.text, fontWeight: '700' },
  clienteDetalle: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  listaArticulos: { marginTop: spacing.sm, gap: spacing.sm },
  articuloItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  articuloInfo: { flex: 1 },
  articuloNombre: { color: colors.text, fontWeight: '700' },
  articuloDetalle: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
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
  mensaje: { color: colors.danger, fontSize: 13, marginBottom: spacing.md },
  totalCard: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, alignItems: 'flex-end' },
  total: { color: colors.primary, fontSize: 22, fontWeight: '800' },
});
}