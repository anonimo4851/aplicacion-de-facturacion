import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { API_BASE_URL } from '../config';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { FadeInView } from '../components/FadeInView';
import { Input } from '../components/Input';
import { ScreenHeader } from '../components/ScreenHeader';
import { leerSesion } from '../storage';
import { radius, spacing, typography, useTheme } from '../theme';

type UsuarioChat = { id_usuario: number; nombre: string; rol: string; no_leidos: number };
type Mensaje = { id_mensaje: number; id_emisor: number; nombre_emisor: string; id_receptor: number; nombre_receptor: string; mensaje: string; fecha_envio: string; leido: boolean };

export function ChatScreen() {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = createStyles(colors, t);
  const { width } = useWindowDimensions();
  const compacto = width < 768;
  const [usuarios, setUsuarios] = useState<UsuarioChat[]>([]);
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState<UsuarioChat | null>(null);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const seleccionadoRef = useRef<number | null>(null);
  const listaRef = useRef<FlatList<Mensaje>>(null);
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

  async function cabecera(): Promise<Record<string, string>> {
    const token = await leerSesion('token_sesion');
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  async function cargarUsuarios() {
    setCargando(true);
    setMensajeError('');
    try {
      const respuesta = await fetch(`${API_BASE_URL}/api/chat/usuarios`, { headers: await cabecera() });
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
      const respuesta = await fetch(`${API_BASE_URL}/api/chat/mensajes?con_usuario=${conUsuario}`, { headers: await cabecera() });
      const datos = await respuesta.json();
      if (seleccionadoRef.current !== conUsuario) return;
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible consultar los mensajes.');
      setMensajes((datos as Mensaje[]).reverse());
      void marcarLeidos(conUsuario);
    } catch (error) {
      if (seleccionadoRef.current !== conUsuario) return;
      setMensajeError(error instanceof Error ? error.message : 'No fue posible consultar los mensajes.');
    }
  }

  async function marcarLeidos(conUsuario: number) {
    try {
      await fetch(`${API_BASE_URL}/api/chat/mensajes/leidos?con_usuario=${conUsuario}`, { method: 'PATCH', headers: await cabecera() });
      setUsuarios((actuales) => actuales.map((u) => u.id_usuario === conUsuario ? { ...u, no_leidos: 0 } : u));
    } catch {
      // No bloquea la conversación si falla el marcado.
    }
  }

  async function enviar() {
    if (!nuevoMensaje.trim() || !usuarioSeleccionado) return;
    setEnviando(true);
    try {
      const respuesta = await fetch(`${API_BASE_URL}/api/chat/mensajes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await cabecera()) },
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
    <FadeInView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.contenedor}>
        <ScreenHeader title="Chat interno" subtitle="Comunícate con otros usuarios del sistema." />

        <View style={[styles.layout, compacto && styles.layoutCompacto]}>
          <View style={[styles.usuarios, compacto && styles.usuariosCompacto]}>
            <Text style={styles.seccion}>Usuarios</Text>
            <ScrollView showsVerticalScrollIndicator style={styles.listaUsuarios}>
              {usuarios.length ? usuarios.map((u) => (
                <Pressable key={u.id_usuario} onPress={() => setUsuarioSeleccionado(u)} style={[styles.usuarioItem, usuarioSeleccionado?.id_usuario === u.id_usuario && styles.usuarioActivo]}>
                  <View style={styles.usuarioFila}>
                    <Text style={styles.usuarioNombre} numberOfLines={1}>{u.nombre}</Text>
                    {u.no_leidos > 0 && (
                      <View style={styles.noLeidos}>
                        <Text style={styles.noLeidosTexto}>{u.no_leidos}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.usuarioRol}>{u.rol}</Text>
                </Pressable>
              )) : <EmptyState title="Sin usuarios" description="No hay otros usuarios activos." icon="people-outline" />}
            </ScrollView>
          </View>

          <View style={styles.chat}>
            {usuarioSeleccionado ? (
              <>
                <FlatList
                  ref={listaRef}
                  showsVerticalScrollIndicator
                  data={mensajes}
                  style={styles.mensajes}
                  contentContainerStyle={styles.mensajesContenido}
                  keyExtractor={(item) => String(item.id_mensaje)}
                  onContentSizeChange={() => listaRef.current?.scrollToEnd({ animated: false })}
                  renderItem={({ item }) => {
                    const propio = item.id_emisor !== usuarioSeleccionado.id_usuario;
                    return (
                      <View style={[styles.mensaje, propio ? styles.mensajeEnviado : styles.mensajeRecibido]}>
                        <Text style={[styles.mensajeTexto, !propio && styles.mensajeTextoRecibido]}>{item.mensaje}</Text>
                        <Text style={[styles.mensajeFecha, !propio && styles.mensajeFechaRecibido]}>{new Date(item.fecha_envio).toLocaleString('es-CO')}</Text>
                      </View>
                    );
                  }}
                  ListEmptyComponent={<EmptyState title="Sin mensajes" description="Inicia la conversación." icon="chatbubble-outline" />}
                />
                <View style={styles.envio}>
                  <Input
                    value={nuevoMensaje}
                    onChangeText={setNuevoMensaje}
                    placeholder="Escribe un mensaje..."
                    style={styles.entradaMensaje}
                    wrapperStyle={styles.entradaWrapper}
                    returnKeyType="send"
                    blurOnSubmit={false}
                    onSubmitEditing={() => void enviar()}
                  />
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
    contenedor: { flex: 1, backgroundColor: colors.background, padding: spacing.xl },
    centrado: { alignItems: 'center', backgroundColor: colors.background, flex: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
    seccion: { ...t.caption, fontWeight: '700', color: colors.textSecondary, marginBottom: spacing.sm, textTransform: 'uppercase', letterSpacing: 0.5 },
    layout: { flex: 1, flexDirection: 'row', gap: spacing.md },
    layoutCompacto: { flexDirection: 'column' },
    usuarios: { width: 220, gap: spacing.xs },
    usuariosCompacto: { width: '100%', maxHeight: 170 },
    listaUsuarios: { flexGrow: 0 },
    usuarioItem: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.sm, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.xs },
    usuarioActivo: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
    usuarioFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
    usuarioNombre: { color: colors.text, fontWeight: '700', fontSize: 13, flex: 1 },
    usuarioRol: { color: colors.textMuted, fontSize: 11, textTransform: 'capitalize' },
    noLeidos: { backgroundColor: colors.danger, borderRadius: radius.full, minWidth: 18, height: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
    noLeidosTexto: { color: colors.white, fontSize: 10, fontWeight: '800' },
    chat: { flex: 1, gap: spacing.sm },
    mensajes: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
    mensajesContenido: { padding: spacing.md, gap: spacing.sm },
    mensaje: { maxWidth: '75%', padding: spacing.sm, borderRadius: radius.md },
    mensajeEnviado: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 2 },
    mensajeRecibido: { alignSelf: 'flex-start', backgroundColor: colors.surfaceAlt, borderBottomLeftRadius: 2 },
    mensajeTexto: { color: colors.white, fontSize: 14 },
    mensajeTextoRecibido: { color: colors.text },
    mensajeFecha: { color: colors.primaryLight, fontSize: 10, marginTop: 4 },
    mensajeFechaRecibido: { color: colors.textMuted },
    envio: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
    entradaMensaje: { flex: 1, height: 44, paddingVertical: 0, textAlignVertical: 'center' },
    entradaWrapper: { flex: 1, marginBottom: 0 },
    error: { color: colors.danger, fontSize: 13, marginTop: spacing.sm },
  });
}
