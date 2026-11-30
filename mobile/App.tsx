import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

import { LoginScreen } from './src/screens/LoginScreen';
import { ShellScreen } from './src/screens/ShellScreen';
import { eliminarSesion, leerSesion } from './src/storage';
import { ThemeProvider, useTheme } from './src/theme';
import type { Sesion } from './src/types';
import { API_BASE_URL } from './src/config';

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

function AppContent() {
  const { colors, isDark } = useTheme();
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    async function restaurarSesion() {
      try {
        const token = await leerSesion('token_sesion');
        if (!token) return;

        const respuesta = await fetch(`${API_BASE_URL}/api/autenticacion/yo`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!respuesta.ok) {
          await eliminarSesion('token_sesion');
          return;
        }

        const datos = await respuesta.json();
        if (datos.rol !== 'administrador' && datos.rol !== 'cajero') {
          await eliminarSesion('token_sesion');
          return;
        }
        setSesion({
          access_token: token,
          tipo_token: 'bearer',
          id_usuario: datos.id_usuario,
          rol: datos.rol,
          nombre: datos.nombre,
        });
      } catch {
      } finally {
        setCargando(false);
      }
    }
    void restaurarSesion();
  }, []);

  async function cerrarSesion() {
    await eliminarSesion('token_sesion');
    setSesion(null);
  }

  if (cargando) return <View style={[styles.cargando, { backgroundColor: colors.background }]}><Text style={{ color: colors.textSecondary }}>Cargando...</Text></View>;

  if (!sesion) return <LoginScreen onSesionIniciada={setSesion} />;

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ShellScreen sesion={sesion} onSalir={cerrarSesion} />
    </>
  );
}

const styles = StyleSheet.create({
  cargando: { alignItems: 'center', flex: 1, justifyContent: 'center' },
});