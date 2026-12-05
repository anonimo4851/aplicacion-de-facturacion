import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { API_BASE_URL } from '../config';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { FadeInView } from '../components/FadeInView';
import { Input } from '../components/Input';
import { radius, spacing, typography, useTheme } from '../theme';
import { guardarSesion } from '../storage';
import type { Sesion } from '../types';

type Props = { onSesionIniciada: (sesion: Sesion) => void };

export function LoginScreen({ onSesionIniciada }: Props) {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = useMemo(() => createStyles(colors, t), [colors, t]);
  const [identificador, setIdentificador] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [cargando, setCargando] = useState(false);
  const [intentosFallidos, setIntentosFallidos] = useState(0);
  const [bloqueadoHasta, setBloqueadoHasta] = useState<number | null>(null);
  const [segundosRestantes, setSegundosRestantes] = useState(0);

  useEffect(() => {
    if (!bloqueadoHasta) {
      setSegundosRestantes(0);
      return;
    }
    const intervalo = setInterval(() => {
      const restante = Math.ceil((bloqueadoHasta - Date.now()) / 1000);
      if (restante <= 0) {
        setBloqueadoHasta(null);
        setIntentosFallidos(0);
        setSegundosRestantes(0);
        clearInterval(intervalo);
      } else {
        setSegundosRestantes(restante);
      }
    }, 1000);
    return () => clearInterval(intervalo);
  }, [bloqueadoHasta]);

  async function iniciarSesion() {
    if (bloqueadoHasta && Date.now() < bloqueadoHasta) {
      setMensaje(`Demasiados intentos. Vuelve a intentar en ${segundosRestantes} segundos.`);
      return;
    }
    if (!identificador.trim() || !contrasena) {
      setMensaje('Escribe tu usuario o correo y la contraseña.');
      return;
    }
    setMensaje('');
    setCargando(true);
    try {
      const respuesta = await fetch(`${API_BASE_URL}/api/autenticacion/iniciar-sesion`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identificador: identificador.trim(), contrasena }),
      });
      const datos = await respuesta.json();
      if (respuesta.status === 429) {
        setBloqueadoHasta(Date.now() + 60000);
        throw new Error('Demasiados intentos. Vuelve a intentar en 60 segundos.');
      }
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible iniciar sesión.');
      await guardarSesion('token_sesion', datos.access_token);
      setIntentosFallidos(0);
      setBloqueadoHasta(null);
      Alert.alert('Sesión iniciada', `Bienvenido, ${datos.nombre}.`);
      onSesionIniciada(datos as Sesion);
    } catch (error) {
      const nuevosIntentos = intentosFallidos + 1;
      setIntentosFallidos(nuevosIntentos);
      if (nuevosIntentos >= 5) {
        setBloqueadoHasta(Date.now() + 60000);
        setMensaje('Demasiados intentos fallidos. Vuelve a intentar en 60 segundos.');
      } else if (error instanceof TypeError && error.message.toLowerCase().includes('fetch')) {
        setMensaje('No se pudo conectar con el backend. Inicia FastAPI en el puerto 8000 y vuelve a intentarlo.');
      } else {
        setMensaje(`${error instanceof Error ? error.message : 'No fue posible conectar con el servidor.'} Intentos restantes: ${5 - nuevosIntentos}.`);
      }
    } finally {
      setCargando(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.contenedor}>
      <ScrollView showsVerticalScrollIndicator contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <FadeInView>
        <View style={styles.hero}>
          <View style={styles.logo}>
            <Ionicons name="receipt-outline" size={34} color={colors.white} />
          </View>
          <Text style={styles.marca}>FACTURACIÓN</Text>
          <Text style={styles.titulo}>Bienvenido de nuevo</Text>
          <Text style={styles.subtitulo}>Administra ventas, inventario y reservas desde un solo lugar.</Text>
        </View>

        <Card style={styles.card}>
          <Input
            label="Usuario o correo"
            autoCapitalize="none"
            autoCorrect={false}
            value={identificador}
            onChangeText={setIdentificador}
            placeholder="usuario@correo.com"
          />
          <Input
            label="Contraseña"
            value={contrasena}
            onChangeText={setContrasena}
            placeholder="Tu contraseña"
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={iniciarSesion}
          />
          {!!mensaje && <Text style={styles.error}>{mensaje}</Text>}
          <Button
            title={bloqueadoHasta ? `Espera ${segundosRestantes}s` : cargando ? 'Ingresando...' : 'Iniciar sesión'}
            onPress={iniciarSesion}
            disabled={cargando || Boolean(bloqueadoHasta)}
            fullWidth
            size="lg"
          />
          {!bloqueadoHasta && intentosFallidos > 0 && (
            <Text style={styles.intentos}>Intentos restantes: {Math.max(0, 5 - intentosFallidos)}</Text>
          )}
          {cargando && <ActivityIndicator color={colors.primary} style={styles.loader} />}
        </Card>
        </FadeInView>
        <Text style={styles.copyright}>© 2026 assasing485. Todos los derechos reservados.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(colors: any, t: any) {
  return StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl },
  hero: { alignItems: 'center', marginBottom: spacing.xxl },
  logo: {
    width: 64,
    height: 64,
    borderRadius: radius.xl,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  marca: { ...t.caption, color: colors.primary, fontWeight: '800', letterSpacing: 2 },
  titulo: { ...t.title, marginTop: spacing.xs },
  subtitulo: { ...t.subtitle, textAlign: 'center', marginTop: spacing.xs },
  card: { gap: spacing.sm },
  error: { color: colors.danger, fontSize: 13, marginBottom: spacing.sm },
  intentos: { color: colors.warning, fontSize: 13, textAlign: 'center', marginTop: spacing.sm, fontWeight: '600' },
  loader: { marginTop: spacing.sm },
  copyright: { textAlign: 'center', color: colors.textMuted, fontSize: 11, marginTop: spacing.lg },
});
}