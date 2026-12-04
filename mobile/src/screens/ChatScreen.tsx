import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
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

type UsuarioChat = { id_usuario: number; nombre: string; rol: string };
type Mensaje = { id_mensaje: number; id_emisor: number; nombre_emisor: string; id_receptor: number; nombre_receptor: string; mensaje: string; fecha_envio: string; leido: boolean };

export function ChatScreen() {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = createStyles(colors, t);
  const [usuarios, setUsuarios] = useState<UsuarioChat[]>([]);
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState<UsuarioChat | null>(null);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const seleccionadoRef = useRef<number | null>(null);
  const [nuevoMensaje, setNuevoMensaje] = useState('');
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [mensajeError, setMensajeError] = useState('');

  useEffect(() => { void cargarUsuarios(); }, []);

  useEffect(() => {
    if (usuarioSeleccionado) {
      seleccionadoRef.current = usuarioSeleccionado.id_usuario;
      void cargarMensajes(usuarioSeleccionado.id_usuario);
    }
  }, [usuarioSeleccionado]);

  async function cargarUsuarios() {
    setCargando(true);
    setMensajeError('');
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/chat/usuarios`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible consultar los usuarios.');
      setUsuarios(datos as UsuarioChat[]);
      if ((datos as UsuarioChat[]).length && !usuarioSeleccionado) setUsuarioSeleccionado((datos as UsuarioChat[])[0]);
    } catch (error) {
      setMensajeError(error instanceof Error ? error.message : 'No fue posible consultar los usuarios.');
    } finally {
      setCargando(false);
    }
  }

  async function cargarMensajes(conUsuario: number) {
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/chat/mensajes?con_usuario=${conUsuario}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const datos = await respuesta.json();
      if (seleccionadoRef.current !== conUsuario) return;
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible consultar los mensajes.');
      setMensajes((datos as Mensaje[]).reverse());
    } catch (error) {
      if (seleccionadoRef.current !== conUsuario) return;
      setMensajeError(error instanceof Error ? error.message : 'No fue posible consultar los mensajes.');
    }
  }

  async function enviar() {
    if (!nuevoMensaje.trim() || !usuarioSeleccionado) return;
    setEnviando(true);
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/chat/mensajes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ id_receptor: usuarioSeleccionado.id_usuario, mensaje: nuevoMensaje.trim() }),
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible enviar el mensaje.');
      setNuevoMensaje('');
      await cargarMensajes(usuarioSeleccionado.id_usuario);
    } catch (error) {
      setMensajeError(error instanceof Error ? error.message : 'No fue posible enviar el mensaje.');
    } finally {
      setEnviando(false);
    }
  }

  if (cargando) return <View style={styles.centrado}><ActivityIndicator color={colors.primary} size="large" /></View>;

  return (
    <FadeInView style={{ flex: 1 }}>
      <View style={styles.contenedor}>
        <ScreenHeader title="Chat interno" subtitle="Comunícate con otros usuarios del sistema." />

        <View style={styles.layout}>
          <View style={styles.usuarios}>
            <Text style={styles.seccion}>Usuarios</Text>
            {usuarios.length ? usuarios.map((u) => (
              <Pressable key={u.id_usuario} onPress={() => setUsuarioSeleccionado(u)} style={[styles.usuarioItem, usuarioSeleccionado?.id_usuario === u.id_usuario && styles.usuarioActivo]}>
                <Text style={styles.usuarioNombre}>{u.nombre}</Text>
                <Text style={styles.usuarioRol}>{u.rol}</Text>
              </Pressable>
            )) : <EmptyState title="Sin usuarios" description="No hay otros usuarios activos." icon="people-outline" />}
          </View>

          <View style={styles.chat}>
            {usuarioSeleccionado ? (
              <>
                <FlatList
                  data={mensajes}
                  style={styles.mensajes}
                  contentContainerStyle={styles.mensajesContenido}
                  keyExtractor={(item) => String(item.id_mensaje)}
                  renderItem={({ item }) => (
                    <View style={[styles.mensaje, item.id_emisor === usuarioSeleccionado.id_usuario ? styles.mensajeRecibido : styles.mensajeEnviado]}>
                      <Text style={[styles.mensajeTexto, item.id_emisor !== usuarioSeleccionado.id_usuario && { color: colors.text }]}>{item.mensaje}</Text>
                      <Text style={styles.mensajeFecha}>{new Date(item.fecha_envio).toLocaleString('es-CO')}</Text>
                    </View>
                  )}
                  ListEmptyComponent={<EmptyState title="Sin mensajes" description="Inicia la conversación." icon="chatbubble-outline" />}
                />
                <View style={styles.envio}>
                  <Input value={nuevoMensaje} onChangeText={setNuevoMensaje} placeholder="Escribe un mensaje..." style={styles.entradaMensaje} />
                  <Button title={enviando ? 'Enviando...' : 'Enviar'} onPress={() => void enviar()} disabled={enviando || !nuevoMensaje.trim()} />
                </View>
              </>
            ) : (
              <EmptyState title="Selecciona un usuario" description="Elige un usuario para chatear." icon="chatbubbles-outline" />
            )}
          </View>
        </View>

        {!!mensajeError && <Text style={styles.error}>{mensajeError}</Text>}
      </View>
    </FadeInView>
  );
}

function createStyles(colors: any, t: any) {
  return StyleSheet.create({
    contenedor: { flex: 1, backgroundColor: colors.background, padding: 20 },
    centrado: { alignItems: 'center', backgroundColor: colors.background, flex: 1, justifyContent: 'center', padding: 20, gap: 12 },
    seccion: { ...t.caption, fontWeight: '700', color: colors.textSecondary, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
    layout: { flex: 1, flexDirection: 'row', gap: 12 },
    usuarios: { width: 200, gap: 4 },
    usuarioItem: { backgroundColor: colors.surface, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: colors.border },
    usuarioActivo: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
    usuarioNombre: { color: colors.text, fontWeight: '700', fontSize: 13 },
    usuarioRol: { color: colors.textMuted, fontSize: 11, textTransform: 'capitalize' },
    chat: { flex: 1, gap: 8 },
    mensajes: { flex: 1, backgroundColor: colors.surface, borderRadius: 10, borderWidth: 1, borderColor: colors.border },
    mensajesContenido: { padding: 12, gap: 8 },
    mensaje: { maxWidth: '75%', padding: 10, borderRadius: 10 },
    mensajeEnviado: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 2 },
    mensajeRecibido: { alignSelf: 'flex-start', backgroundColor: colors.surfaceAlt, borderBottomLeftRadius: 2 },
    mensajeTexto: { color: colors.white, fontSize: 14 },
    mensajeFecha: { color: colors.textMuted, fontSize: 10, marginTop: 4 },
    envio: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    entradaMensaje: { flex: 1 },
    error: { color: colors.danger, fontSize: 13, marginTop: 8 },
  });
}
