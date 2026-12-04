import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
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
import { useMemo } from 'react';
import type { Rol, UsuarioAdmin } from '../types';

type RolApi = { id_rol: number; nombre: string; descripcion: string | null };

export function UsuariosScreen({ rol }: { rol: Rol }) {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = useMemo(() => createStyles(colors, t), [colors, t]);
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [roles, setRoles] = useState<RolApi[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [formularioVisible, setFormularioVisible] = useState(false);
  const [editando, setEditando] = useState<UsuarioAdmin | null>(null);
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [idRol, setIdRol] = useState<number | null>(null);
  const [activo, setActivo] = useState(true);

  async function cargar() {
    setCargando(true);
    setMensaje('');
    try {
      const token = await leerSesion('token_sesion');
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const [rUsuarios, rRoles] = await Promise.all([
        fetch(`${API_BASE_URL}/api/usuarios`, { headers }),
        fetch(`${API_BASE_URL}/api/usuarios/roles`, { headers }),
      ]);
      const dUsuarios = await rUsuarios.json();
      const dRoles = await rRoles.json();
      if (!rUsuarios.ok || !rRoles.ok) throw new Error('No fue posible consultar usuarios y roles.');
      setUsuarios(dUsuarios as UsuarioAdmin[]);
      setRoles(dRoles as RolApi[]);
      if (dRoles.length && idRol == null) setIdRol((dRoles as RolApi[])[0].id_rol);
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible consultar los usuarios.');
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => { void cargar(); }, []);

  function abrirFormulario(usuario?: UsuarioAdmin) {
    setEditando(usuario ?? null);
    setNombreUsuario(usuario?.nombre_usuario ?? '');
    setNombre(usuario?.nombre ?? '');
    setApellido(usuario?.apellido ?? '');
    setCorreo(usuario?.correo ?? '');
    setContrasena('');
    setIdRol(usuario?.id_rol ?? (roles[0]?.id_rol ?? null));
    setActivo(usuario?.activo ?? true);
    setMensaje('');
    setFormularioVisible(true);
  }

  async function guardar() {
    if (!nombreUsuario.trim() || !nombre.trim() || !correo.trim() || idRol == null) {
      setMensaje('Completa usuario, nombre, correo y rol.');
      return;
    }
    if (!editando && !contrasena.trim()) {
      setMensaje('La contraseña es obligatoria para un usuario nuevo.');
      return;
    }
    setGuardando(true);
    try {
      const token = await leerSesion('token_sesion');
      const cuerpo: Record<string, unknown> = {
        id_rol: idRol,
        nombre_usuario: nombreUsuario.trim(),
        nombre: nombre.trim(),
        apellido: apellido.trim() || null,
        correo: correo.trim(),
        activo,
      };
      if (contrasena.trim()) cuerpo.contrasena = contrasena.trim();
      const respuesta = await fetch(`${API_BASE_URL}/api/usuarios${editando ? `/${editando.id_usuario}` : ''}`, {
        method: editando ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(editando ? cuerpo : { ...cuerpo, contrasena: contrasena.trim() }),
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible guardar el usuario.');
      setFormularioVisible(false);
      await cargar();
      Alert.alert('Usuario guardado', 'El usuario se guardó correctamente.');
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible guardar el usuario.');
    } finally {
      setGuardando(false);
    }
  }

  function desactivar(usuario: UsuarioAdmin) {
    Alert.alert('Desactivar usuario', `¿Deseas desactivar a ${usuario.nombre_usuario}?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Desactivar', style: 'destructive', onPress: () => void confirmarDesactivacion(usuario) },
    ]);
  }

  async function confirmarDesactivacion(usuario: UsuarioAdmin) {
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/usuarios/${usuario.id_usuario}`, { method: 'DELETE', headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!respuesta.ok) { const datos = await respuesta.json(); throw new Error(datos.detail ?? 'No fue posible desactivar el usuario.'); }
      await cargar();
      Alert.alert('Usuario desactivado', 'El usuario se desactivó correctamente.');
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible desactivar el usuario.');
    }
  }

  if (rol !== 'administrador') return (
    <View style={styles.centrado}>
      <Ionicons name="lock-closed-outline" size={48} color={colors.textMuted} />
      <Text style={styles.bloqueado}>Solo el administrador puede gestionar usuarios.</Text>
    </View>
  );
  if (cargando) return <View style={styles.centrado}><ActivityIndicator color={colors.primary} size="large" /></View>;

  return (
    <FadeInView style={{ flex: 1 }}>
      <FlatList
      data={usuarios}
      keyExtractor={(item) => String(item.id_usuario)}
      renderItem={({ item }) => (
        <Card style={styles.tarjeta}>
          <View style={styles.tarjetaHeader}>
            <Text style={styles.nombre}>{item.nombre} {item.apellido ?? ''}</Text>
            <Badge tone={item.activo ? 'success' : 'danger'} label={item.activo ? 'Activo' : 'Inactivo'} />
          </View>
          <Text style={styles.detalle}>Usuario: {item.nombre_usuario}</Text>
          <Text style={styles.detalle}>Correo: {item.correo}</Text>
          <Text style={styles.detalle}>Rol: {item.rol}</Text>
          <View style={styles.filaAcciones}>
            <Button title="Editar" variant="ghost" size="sm" onPress={() => abrirFormulario(item)} />
            {item.activo && <Button title="Desactivar" variant="ghost" size="sm" onPress={() => desactivar(item)} />}
          </View>
        </Card>
      )}
      contentContainerStyle={styles.contenedor}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <>
          <ScreenHeader title="Usuarios" subtitle="Gestiona los usuarios y sus roles." right={<Button title="+ Nuevo" size="sm" onPress={() => abrirFormulario()} />} />

          {formularioVisible && (
        <Card style={styles.formulario}>
          <Text style={styles.formularioTitulo}>{editando ? 'Editar usuario' : 'Registrar usuario'}</Text>
          <Input label="Usuario *" value={nombreUsuario} onChangeText={setNombreUsuario} placeholder="nombre.usuario" autoCapitalize="none" />
          <Input label="Nombre *" value={nombre} onChangeText={setNombre} placeholder="Nombre" />
          <Input label="Apellido" value={apellido} onChangeText={setApellido} placeholder="Apellido" />
          <Input label="Correo *" value={correo} onChangeText={setCorreo} placeholder="correo@ejemplo.com" keyboardType="email-address" autoCapitalize="none" />
          <Input label={editando ? 'Contraseña (vacío para no cambiar)' : 'Contraseña *'} value={contrasena} onChangeText={setContrasena} placeholder="Contraseña" secureTextEntry />
          <Text style={styles.etiqueta}>Rol</Text>
          {roles.length ? (
            <View style={styles.roles}>
              {roles.map((rolItem) => (
                <Pressable key={rolItem.id_rol} onPress={() => setIdRol(rolItem.id_rol)} style={[styles.rolOpcion, idRol === rolItem.id_rol && styles.rolSeleccionado]}>
                  <Text style={[styles.rolTexto, idRol === rolItem.id_rol && styles.rolTextoSeleccionado]}>{rolItem.nombre}</Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <Text style={styles.ayudaRoles}>Cargando roles...</Text>
          )}
          <View style={styles.estadoFila}>
            <Text style={styles.etiqueta}>Usuario activo</Text>
            <Switch onValueChange={setActivo} value={activo} trackColor={{ true: colors.primaryLight, false: colors.border }} thumbColor={activo ? colors.primary : colors.textMuted} />
          </View>
          <Button title="Guardar" onPress={() => void guardar()} disabled={guardando} fullWidth />
          <Button title="Cancelar" variant="outline" onPress={() => setFormularioVisible(false)} disabled={guardando} fullWidth style={styles.cancelarBtn} />
        </Card>
      )}

          {!!mensaje && <Text style={styles.mensaje}>{mensaje}</Text>}

          {cargando ? <ActivityIndicator color={colors.primary} style={styles.cargando} /> : null}
        </>
      }
      ListEmptyComponent={
        usuarios.length ? undefined : <EmptyState title="No hay usuarios" description="Crea el primer usuario para comenzar." icon="person-circle-outline" />
      }
    />
    </FadeInView>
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
  contenedor: { flexGrow: 1, backgroundColor: colors.background, padding: spacing.xl, paddingBottom: spacing.xxl },
  centrado: { alignItems: 'center', backgroundColor: colors.background, flex: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
  bloqueado: { color: colors.textSecondary, fontSize: 15, textAlign: 'center', marginTop: spacing.sm },
  formulario: { marginBottom: spacing.lg },
  formularioTitulo: { ...t.subtitle, color: colors.text, marginBottom: spacing.md },
  etiqueta: { ...t.caption, fontWeight: '700', color: colors.textSecondary, marginBottom: spacing.xs, textTransform: 'uppercase', letterSpacing: 0.5 },
  roles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
  rolOpcion: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  rolSeleccionado: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  rolTexto: { color: colors.textSecondary, textTransform: 'capitalize', fontSize: 13 },
  rolTextoSeleccionado: { color: colors.primary, fontWeight: '700' },
  estadoFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  fila: { flexDirection: 'row', gap: spacing.sm },
  cancelarBtn: { marginTop: spacing.xs },
  ayudaRoles: { color: colors.textMuted, fontSize: 13, marginBottom: spacing.md },
  mensaje: { color: colors.danger, fontSize: 13, marginBottom: spacing.md },
  cargando: { marginTop: spacing.xxl },
  tarjeta: { marginBottom: spacing.md },
  tarjetaHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  nombre: { color: colors.text, fontSize: 17, fontWeight: '700', flex: 1 },
  detalle: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
  filaAcciones: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, justifyContent: 'flex-end' },
  badge: { paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.full },
  badgeText: { fontSize: 12, fontWeight: '700', textTransform: 'capitalize' },
});
}