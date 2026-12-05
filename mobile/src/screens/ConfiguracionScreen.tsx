import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { soloNumeros } from '../utils/formato';
import { useMemo } from 'react';
import type { ConfiguracionEstablecimiento, Rol } from '../types';

export function ConfiguracionScreen({ rol }: { rol: Rol }) {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = useMemo(() => createStyles(colors, t), [colors, t]);
  const [config, setConfig] = useState<ConfiguracionEstablecimiento | null>(null);
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [nombre, setNombre] = useState('');
  const [identificacion, setIdentificacion] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');
  const [direccion, setDireccion] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [pais, setPais] = useState('');
  const [moneda, setMoneda] = useState('');

  async function cargar() {
    setCargando(true);
    setMensaje('');
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/configuracion`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible consultar la configuración.');
      const c = datos as ConfiguracionEstablecimiento;
      setConfig(c);
      setNombre(c.nombre_establecimiento);
      setIdentificacion(c.identificacion ?? '');
      setTelefono(c.telefono ?? '');
      setCorreo(c.correo ?? '');
      setDireccion(c.direccion ?? '');
      setCiudad(c.ciudad ?? '');
      setPais(c.pais ?? '');
      setMoneda(c.moneda);
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible consultar la configuración.');
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => { void cargar(); }, []);

  async function guardar() {
    setGuardando(true);
    setMensaje('');
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/configuracion`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          nombre_establecimiento: nombre.trim(),
          identificacion: identificacion.trim() || null,
          telefono: telefono.trim() || null,
          correo: correo.trim() || null,
          direccion: direccion.trim() || null,
          ciudad: ciudad.trim() || null,
          pais: pais.trim() || null,
          moneda: moneda.trim() || 'COP',
        }),
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible guardar la configuración.');
      setConfig(datos as ConfiguracionEstablecimiento);
      setMensaje('Configuración guardada correctamente.');
      Alert.alert('Configuración guardada', 'Los datos del establecimiento se guardaron correctamente.');
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible guardar la configuración.');
    } finally {
      setGuardando(false);
    }
  }

  if (rol !== 'administrador') return (
    <View style={styles.centrado}>
      <Ionicons name="lock-closed-outline" size={48} color={colors.textMuted} />
      <Text style={styles.bloqueado}>Solo el administrador puede modificar la configuración.</Text>
    </View>
  );
  if (cargando) return <View style={styles.centrado}><ActivityIndicator color={colors.primary} size="large" /></View>;

  return (
    <FadeInView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView showsVerticalScrollIndicator contentContainerStyle={styles.contenedor}>
      <ScreenHeader title="Configuración" subtitle="Modifica la información del establecimiento." />

      <Card style={styles.seccion}>
        <Input label="Nombre del establecimiento *" value={nombre} onChangeText={setNombre} placeholder="Nombre" />
        <Input label="Identificación" value={identificacion} onChangeText={setIdentificacion} placeholder="NIT o identificación" />
        <Input label="Teléfono" value={telefono} onChangeText={(t) => setTelefono(soloNumeros(t))} placeholder="Teléfono" keyboardType="phone-pad" />
        <Input label="Correo" value={correo} onChangeText={setCorreo} placeholder="correo@ejemplo.com" keyboardType="email-address" autoCapitalize="none" />
        <Input label="Dirección" value={direccion} onChangeText={setDireccion} placeholder="Dirección" />
        <Input label="Ciudad" value={ciudad} onChangeText={setCiudad} placeholder="Ciudad" />
        <Input label="País" value={pais} onChangeText={setPais} placeholder="País" />
        <Input label="Moneda" value={moneda} onChangeText={setMoneda} placeholder="COP" />
        <Button title={guardando ? 'Guardando...' : 'Guardar configuración'} onPress={() => void guardar()} disabled={guardando} fullWidth size="lg" />
      </Card>

      {!!mensaje && <Text style={styles.mensaje}>{mensaje}</Text>}
      {!config && <Text style={styles.ayuda}>Si no existe configuración, debe insertarse manualmente en NeonDB.</Text>}
    </ScrollView>
    </FadeInView>
  );
}

function createStyles(colors: any, t: any) {
  return StyleSheet.create({
  contenedor: { flexGrow: 1, backgroundColor: colors.background, padding: spacing.xl },
  centrado: { alignItems: 'center', backgroundColor: colors.background, flex: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
  bloqueado: { color: colors.textSecondary, fontSize: 15, textAlign: 'center', marginTop: spacing.sm },
  seccion: { marginBottom: spacing.lg },
  mensaje: { color: colors.success, fontSize: 13, marginBottom: spacing.md, fontWeight: '600' },
  ayuda: { color: colors.textMuted, fontSize: 12, marginTop: spacing.md, textAlign: 'center' },
});
}