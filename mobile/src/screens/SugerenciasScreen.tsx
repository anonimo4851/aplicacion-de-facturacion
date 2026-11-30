import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { API_BASE_URL } from '../config';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { Input } from '../components/Input';
import { ScreenHeader } from '../components/ScreenHeader';
import { leerSesion } from '../storage';
import { radius, spacing, typography, useTheme } from '../theme';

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
      if (!respuesta.ok) throw new Error('No fue posible actualizar el estado.');
      await cargar();
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible actualizar el estado.');
    }
  }

  if (cargando) return <View style={styles.centrado}><ActivityIndicator color={colors.primary} size="large" /></View>;

  return (
    <ScrollView contentContainerStyle={styles.contenedor}>
      <ScreenHeader title="Buzón de sugerencias" subtitle="Envía ideas para mejorar la aplicación." />

      <Card style={styles.seccion}>
        <Text style={styles.seccionTitulo}>Nueva sugerencia</Text>
        <Input label="Título" value={titulo} onChangeText={setTitulo} placeholder="Título de la sugerencia" />
        <Input label="Descripción" value={descripcion} onChangeText={setDescripcion} placeholder="Describe tu idea" multiline numberOfLines={4} />
        <Button title={guardando ? 'Enviando...' : 'Enviar sugerencia'} onPress={() => void crear()} disabled={guardando} fullWidth />
      </Card>

      {!!mensaje && <Text style={styles.mensaje}>{mensaje}</Text>}

      {sugerencias.length ? sugerencias.map((s) => (
        <Card key={s.id_sugerencia} style={styles.tarjeta}>
          <View style={styles.fila}>
            <Text style={styles.titulo}>{s.titulo}</Text>
            <Badge tone={s.estado === 'implementada' ? 'success' : s.estado === 'revisada' ? 'info' : 'warning'} label={s.estado} />
          </View>
          <Text style={styles.detalle}>{s.descripcion}</Text>
          <Text style={styles.meta}>{s.nombre_usuario} · {new Date(s.fecha_creacion).toLocaleString('es-CO')}</Text>
          {rol === 'administrador' && (
            <View style={styles.acciones}>
              <Button title="Revisada" size="sm" variant="outline" onPress={() => void cambiarEstado(s.id_sugerencia, 'revisada')} />
              <Button title="Implementada" size="sm" variant="success" onPress={() => void cambiarEstado(s.id_sugerencia, 'implementada')} />
            </View>
          )}
        </Card>
      )) : (
        <EmptyState title="Sin sugerencias" description="Aún no hay sugerencias registradas." icon="bulb-outline" />
      )}
    </ScrollView>
  );
}

function Badge({ label, tone }: { label: string; tone: 'success' | 'info' | 'warning' | 'neutral' }) {
  const { colors } = useTheme();
  const bg = tone === 'success' ? colors.successLight : tone === 'info' ? colors.primaryLight : tone === 'warning' ? colors.warningLight : colors.surfaceAlt;
  const color = tone === 'success' ? colors.success : tone === 'info' ? colors.primary : tone === 'warning' ? colors.warning : colors.textSecondary;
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
    seccion: { marginBottom: 16 },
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