import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { API_BASE_URL } from '../config';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { FadeInView } from '../components/FadeInView';
import { Input } from '../components/Input';
import { ScreenHeader } from '../components/ScreenHeader';
import { leerSesion } from '../storage';
import { radius, spacing, typography, useTheme } from '../theme';
import { estaEnLinea } from '../utils/red';
import { guardarCache, leerCache } from '../utils/cache';
import { useMemo } from 'react';
import type { Cliente, Rol } from '../types';

type Props = { rol: Rol };

export function ClientesScreen({ rol }: Props) {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = useMemo(() => createStyles(colors, t), [colors, t]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [buscar, setBuscar] = useState('');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [formularioVisible, setFormularioVisible] = useState(false);
  const [editando, setEditando] = useState<Cliente | null>(null);
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [celular, setCelular] = useState('');
  const [correo, setCorreo] = useState('');

  async function cargarClientes(texto = buscar) {
    setCargando(true);
    setMensaje('');
    const enLinea = await estaEnLinea();
    if (!enLinea) {
      const cache = await leerCache<Cliente[]>('clientes');
      if (cache) {
        setClientes(cache);
        setMensaje('Sin conexión. Mostrando datos guardados.');
      } else {
        setMensaje('Sin conexión y sin datos guardados.');
      }
      setCargando(false);
      return;
    }
    try {
      const token = await leerSesion('token_sesion');
      const parametro = texto.trim() ? `?buscar=${encodeURIComponent(texto.trim())}` : '';
      const respuesta = await fetch(`${API_BASE_URL}/api/clientes${parametro}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible consultar los clientes.');
      setClientes(datos as Cliente[]);
      void guardarCache('clientes', datos);
    } catch (error) {
      const cache = await leerCache<Cliente[]>('clientes');
      if (cache) {
        setClientes(cache);
        setMensaje('Error de conexión. Mostrando datos guardados.');
      } else {
        setMensaje(error instanceof Error ? error.message : 'No fue posible consultar los clientes.');
      }
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => { void cargarClientes(''); }, []);

  function abrirFormulario(cliente?: Cliente) {
    setEditando(cliente ?? null);
    setNombre(cliente?.nombre ?? '');
    setApellido(cliente?.apellido ?? '');
    setCelular(cliente?.celular ?? '');
    setCorreo(cliente?.correo ?? '');
    setMensaje('');
    setFormularioVisible(true);
  }

  async function guardarCliente() {
    if (!nombre.trim()) {
      setMensaje('El nombre es obligatorio.');
      return;
    }
    setGuardando(true);
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/clientes${editando ? `/${editando.id_cliente}` : ''}`, {
        method: editando ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ nombre: nombre.trim(), apellido: apellido.trim() || null, celular: celular.trim() || null, correo: correo.trim() || null }),
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible guardar el cliente.');
      setFormularioVisible(false);
      await cargarClientes();
      Alert.alert('Cliente guardado', 'El cliente se guardó correctamente.');
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible guardar el cliente.');
    } finally {
      setGuardando(false);
    }
  }

  function eliminarCliente(cliente: Cliente) {
    Alert.alert('Eliminar cliente', `¿Deseas eliminar a ${cliente.nombre} ${cliente.apellido ?? ''}?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => void confirmarEliminacion(cliente) },
    ]);
  }

  async function confirmarEliminacion(cliente: Cliente) {
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/clientes/${cliente.id_cliente}`, { method: 'DELETE', headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!respuesta.ok) { const datos = await respuesta.json(); throw new Error(datos.detail ?? 'No fue posible eliminar el cliente.'); }
      await cargarClientes();
      Alert.alert('Cliente eliminado', 'El cliente se eliminó correctamente.');
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible eliminar el cliente.');
    }
  }

  return (
    <FadeInView style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList showsVerticalScrollIndicator style={{ flex: 1 }}
        data={clientes}
        keyExtractor={(item) => String(item.id_cliente)}
        renderItem={({ item }) => (
          <Card style={styles.tarjeta}>
            <View style={styles.fila}>
              <View style={styles.clienteInfo}>
                <Text style={styles.nombre}>{item.nombre} {item.apellido ?? ''}</Text>
                {!!item.celular && <Text style={styles.detalle}><Ionicons name="call-outline" size={13} color={colors.textMuted} /> {item.celular}</Text>}
                {!!item.correo && <Text style={styles.detalle}><Ionicons name="mail-outline" size={13} color={colors.textMuted} /> {item.correo}</Text>}
              </View>
            </View>
            <View style={styles.filaAcciones}>
              <Button title="Editar" variant="ghost" size="sm" onPress={() => abrirFormulario(item)} />
              {rol === 'administrador' && <Button title="Eliminar" variant="ghost" size="sm" onPress={() => eliminarCliente(item)} />}
            </View>
          </Card>
        )}
        contentContainerStyle={styles.contenedor}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <>
            <ScreenHeader
              title="Clientes"
              subtitle="Registra y consulta los datos de tus clientes."
              right={<Button title="+ Nuevo" size="sm" onPress={() => abrirFormulario()} />}
            />

            {formularioVisible && (
              <Card style={styles.formulario}>
                <Text style={styles.formularioTitulo}>{editando ? 'Editar cliente' : 'Registrar cliente'}</Text>
                <Input label="Nombre *" value={nombre} onChangeText={setNombre} placeholder="Nombre" />
                <Input label="Apellido" value={apellido} onChangeText={setApellido} placeholder="Apellido" />
                <Input label="Número de celular" value={celular} onChangeText={setCelular} placeholder="Celular" keyboardType="phone-pad" />
                <Input label="Correo electrónico" value={correo} onChangeText={setCorreo} placeholder="correo@ejemplo.com" keyboardType="email-address" autoCapitalize="none" />
                <View style={styles.fila}>
                  <Button title="Guardar" onPress={() => void guardarCliente()} disabled={guardando} fullWidth />
                  <Button title="Cancelar" variant="outline" onPress={() => setFormularioVisible(false)} disabled={guardando} fullWidth />
                </View>
              </Card>
            )}

            <View style={styles.busqueda}>
              <Input value={buscar} onChangeText={setBuscar} placeholder="Buscar nombre, celular o correo" style={styles.entradaBusqueda} wrapperStyle={styles.campoBusqueda} />
              <View style={styles.botonBuscarWrapper}>
                <Button title="Buscar" fullWidth style={styles.botonBuscar} onPress={() => void cargarClientes()} />
              </View>
            </View>

            {!!mensaje && <Text style={styles.mensaje}>{mensaje}</Text>}

            {cargando ? <ActivityIndicator color={colors.primary} style={styles.cargando} /> : null}
          </>
        }
        ListEmptyComponent={
          cargando ? undefined : <EmptyState title="No se encontraron clientes" description="Agrega un cliente o ajusta la búsqueda." icon="people-outline" />
        }
      />
    </FadeInView>
  );
}

function createStyles(colors: any, t: any) {
  return StyleSheet.create({
  contenedor: { flexGrow: 1, backgroundColor: colors.background, padding: spacing.xl, paddingBottom: spacing.xxl },
  formulario: { marginBottom: spacing.lg },
  formularioTitulo: { ...t.subtitle, color: colors.text, marginBottom: spacing.md },
  busqueda: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md, alignItems: 'center' },
  entradaBusqueda: { height: 44, paddingVertical: 0, textAlignVertical: 'center' },
  campoBusqueda: { flex: 1, marginBottom: 0, height: 44 },
  botonBuscarWrapper: { flex: 1, height: 44 },
  botonBuscar: { height: 44, paddingVertical: 0 },
  mensaje: { color: colors.danger, fontSize: 13, marginBottom: spacing.md },
  cargando: { marginTop: spacing.xxl },
  tarjeta: { marginBottom: spacing.md },
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  clienteInfo: { flex: 1, gap: spacing.xs },
  nombre: { color: colors.text, fontSize: 17, fontWeight: '700', marginBottom: spacing.xs },
  detalle: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
  filaAcciones: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, justifyContent: 'flex-end' },
});
}