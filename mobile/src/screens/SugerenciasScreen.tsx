import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { API_BASE_URL } from '../config';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { FadeInView } from '../components/FadeInView';
import { Input } from '../components/Input';
import { ScreenHeader } from '../components/ScreenHeader';
import { leerSesion } from '../storage';
import { spacing, typography, useTheme } from '../theme';

type Sugerencia = { id_sugerencia: number; id_usuario: number; nombre_usuario: string; titulo: string; descripcion: string; estado: string; fecha_creacion: string };

export function SugerenciasScreen({ rol }: { rol: string }) {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = createStyles(colors, t);
  const [sugerencias, setSugerencias] = useState<Sugerencia[]>([]);
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState('');
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [seccion, setSeccion] = useState<'activas' | 'historial'>('activas');

  useEffect(() => { void cargar(); }, []);

  async function cargar() {
    setCargando(true);
    setMensaje('');
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/sugerencias`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible consultar las sugerencias.');
      setSugerencias(datos as Sugerencia[]);
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible consultar las sugerencias.');
    } finally {
      setCargando(false);
    }
  }

  async function crear() {
    if (!titulo.trim() || !descripcion.trim()) {
      setMensaje('Completa el título y la descripción.');
      return;
    }
    setGuardando(true);
    setMensaje('');
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/sugerencias`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ titulo: titulo.trim(), descripcion: descripcion.trim() }),
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible crear la sugerencia.');
      setTitulo('');
      setDescripcion('');
      await cargar();
      Alert.alert('Sugerencia enviada', 'Tu sugerencia se registró correctamente.');
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible crear la sugerencia.');
    } finally {
      setGuardando(false);
    }
  }

  async function cambiarEstado(id: number, estado: string) {
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/sugerencias/${id}/estado?estado=${encodeURIComponent(estado)}`, {
        method: 'PATCH',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => null);
        throw new Error(datos?.detail ?? 'No fue posible actualizar el estado.');
      }
      await cargar();
      if (estado === 'descartada') Alert.alert('Sugerencia descartada', 'Puedes consultarla en el historial.');
      else if (estado === 'implementada') Alert.alert('Sugerencia implementada', 'Se guardó en el historial como implementada.');
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible actualizar el estado.');
    }
  }

  function descartar(item: Sugerencia) {
    Alert.alert('Descartar sugerencia', `¿Deseas descartar “${item.titulo}”? Pasará al historial.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Descartar', style: 'destructive', onPress: () => void cambiarEstado(item.id_sugerencia, 'descartada') },
    ]);
  }

  const sugerenciasMostradas = seccion === 'historial'
    ? sugerencias.filter((s) => s.estado === 'implementada' || s.estado === 'descartada')
    : sugerencias.filter((s) => s.estado === 'pendiente' || s.estado === 'revisada');

  if (cargando) return <View style={styles.centrado}><ActivityIndicator color={colors.primary} size="large" /></View>;

  return (
    <FadeInView style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList showsVerticalScrollIndicator style={{ flex: 1 }}
        data={sugerenciasMostradas}
      keyExtractor={(item) => String(item.id_sugerencia)}
      renderItem={({ item }) => (
        <Card style={styles.tarjeta}>
          <View style={styles.fila}>
            <Text style={styles.titulo}>{item.titulo}</Text>
            <Badge tone={item.estado === 'implementada' ? 'success' : item.estado === 'revisada' ? 'info' : item.estado === 'descartada' ? 'danger' : 'warning'} label={item.estado} />
          </View>
          <Text style={styles.detalle}>{item.descripcion}</Text>
          <Text style={styles.meta}>{item.nombre_usuario} · {new Date(item.fecha_creacion).toLocaleString('es-CO')}</Text>
          {(item.estado === 'pendiente' || item.estado === 'revisada') && (
            <View style={styles.acciones}>
              <Button title="Descartar" size="sm" variant="outline" onPress={() => descartar(item)} />
            </View>
          )}
          {rol === 'administrador' && item.estado !== 'implementada' && item.estado !== 'descartada' && (
            <View style={styles.acciones}>
              {item.estado === 'pendiente' && <Button title="Revisada" size="sm" variant="outline" onPress={() => void cambiarEstado(item.id_sugerencia, 'revisada')} />}
              <Button title="Implementada" size="sm" variant="success" onPress={() => void cambiarEstado(item.id_sugerencia, 'implementada')} />
            </View>
          )}
        </Card>
      )}
      contentContainerStyle={styles.contenedor}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <>
          <ScreenHeader title="Buzón de sugerencias" subtitle="Envía ideas para mejorar la aplicación." />

          <View style={styles.grupoHeader}>
            <Pressable style={styles.seccionToggle} onPress={() => setSeccion(seccion === 'activas' ? 'historial' : 'activas')}>
              <Text style={styles.seccionToggleTexto}>{seccion === 'activas' ? 'Ver historial (implementadas / descartadas)' : 'Ver sugerencias activas'}</Text>
            </Pressable>

            <Card style={styles.seccion}>
              <Text style={styles.seccionTitulo}>Nueva sugerencia</Text>
              <Input label="Título" value={titulo} onChangeText={setTitulo} placeholder="Título de la sugerencia" />
              <Input label="Descripción" value={descripcion} onChangeText={setDescripcion} placeholder="Describe tu idea" multiline numberOfLines={4} />
              <Button title={guardando ? 'Enviando...' : 'Enviar sugerencia'} onPress={() => void crear()} disabled={guardando} fullWidth />
            </Card>
          </View>

          {!!mensaje && <Text style={styles.mensaje}>{mensaje}</Text>}
        </>
      }
      ListEmptyComponent={cargando ? undefined : <EmptyState title="Sin sugerencias" description="Aún no hay sugerencias registradas." icon="bulb-outline" />}
    />
    </FadeInView>
  );
}

function createStyles(colors: any, t: any) {
  return StyleSheet.create({
    contenedor: { flexGrow: 1, backgroundColor: colors.background, padding: 20, paddingBottom: 40 },
    centrado: { alignItems: 'center', backgroundColor: colors.background, flex: 1, justifyContent: 'center', padding: 20, gap: 12 },
    seccion: { marginBottom: 16 },
    seccionToggle: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 10, padding: spacing.md, alignItems: 'center' },
    seccionToggleTexto: { color: colors.text, fontWeight: '700', fontSize: 14 },
    grupoHeader: { gap: spacing.lg },
    seccionTitulo: { ...t.caption, fontWeight: '700', color: colors.textSecondary, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
    mensaje: { color: colors.danger, fontSize: 13, marginBottom: 12 },
    tarjeta: { marginBottom: 12 },
    fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
    titulo: { color: colors.text, fontSize: 16, fontWeight: '700', flex: 1 },
    detalle: { color: colors.textSecondary, fontSize: 14, marginTop: 4 },
    meta: { color: colors.textMuted, fontSize: 11, marginTop: 6 },
    acciones: { flexDirection: 'row', gap: 8, marginTop: 10 },
  });
}