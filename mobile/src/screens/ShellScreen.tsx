import { Suspense, lazy, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { API_BASE_URL } from '../config';
import { Sidebar } from '../components/Sidebar';
import { Topbar } from '../components/Topbar';
import { leerSesion } from '../storage';
import { useTheme } from '../theme';
import type { Sesion } from '../types';

const ArticulosScreen = lazy(() => import('./ArticulosScreen').then((m) => ({ default: m.ArticulosScreen })));
const ChatScreen = lazy(() => import('./ChatScreen').then((m) => ({ default: m.ChatScreen })));
const ClientesScreen = lazy(() => import('./ClientesScreen').then((m) => ({ default: m.ClientesScreen })));
const ConfiguracionScreen = lazy(() => import('./ConfiguracionScreen').then((m) => ({ default: m.ConfiguracionScreen })));
const FacturaDetalleScreen = lazy(() => import('./FacturaDetalleScreen').then((m) => ({ default: m.FacturaDetalleScreen })));
const FacturasScreen = lazy(() => import('./FacturasScreen').then((m) => ({ default: m.FacturasScreen })));
const MovimientosInventarioScreen = lazy(() => import('./MovimientosInventarioScreen').then((m) => ({ default: m.MovimientosInventarioScreen })));
const NuevaFacturaScreen = lazy(() => import('./NuevaFacturaScreen').then((m) => ({ default: m.NuevaFacturaScreen })));
const ReservaDetalleScreen = lazy(() => import('./ReservaDetalleScreen').then((m) => ({ default: m.ReservaDetalleScreen })));
const ReservasScreen = lazy(() => import('./ReservasScreen').then((m) => ({ default: m.ReservasScreen })));
const SugerenciasScreen = lazy(() => import('./SugerenciasScreen').then((m) => ({ default: m.SugerenciasScreen })));
const UsuariosScreen = lazy(() => import('./UsuariosScreen').then((m) => ({ default: m.UsuariosScreen })));

type Props = { sesion: Sesion; onSalir: () => void };

export function ShellScreen({ sesion, onSalir }: Props) {
  const { colors, isDark, toggle } = useTheme();
  const { width } = useWindowDimensions();
  const esMovil = width < 768;
  const columns = width >= 1024 ? 3 : width >= 768 ? 2 : 1;
  const [pantalla, setPantalla] = useState('inicio');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(esMovil);
  const [detalleFactura, setDetalleFactura] = useState<number | null>(null);
  const [detalleReserva, setDetalleReserva] = useState<number | null>(null);
  const [establecimiento, setEstablecimiento] = useState('Facturación');
  const [conectado, setConectado] = useState(true);

  useEffect(() => {
    void verificarConexion();
    void cargarEstablecimiento();
  }, []);

  async function verificarConexion() {
    try {
      const token = await leerSesion('token_sesion');
      const r = await fetch(`${API_BASE_URL}/api/salud`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      setConectado(r.ok);
    } catch {
      setConectado(false);
    }
  }

  async function cargarEstablecimiento() {
    try {
      const token = await leerSesion('token_sesion');
      const r = await fetch(`${API_BASE_URL}/api/configuracion`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (r.ok) {
        const d = await r.json();
        if (d?.nombre_establecimiento) setEstablecimiento(d.nombre_establecimiento);
      }
    } catch {
      // mantener nombre por defecto
    }
  }

  function saludo() {
    const h = new Date().getHours();
    if (h < 12) return 'Buenos días';
    if (h < 18) return 'Buenas tardes';
    return 'Buenas noches';
  }

  function renderContenido() {
    if (detalleFactura) {
      return <FacturaDetalleScreen rol={sesion.rol} idFactura={detalleFactura} onAnulada={() => { setDetalleFactura(null); setPantalla('facturas'); }} />;
    }
    if (detalleReserva) {
      return <ReservaDetalleScreen rol={sesion.rol} idReserva={detalleReserva} onCancelada={() => { setDetalleReserva(null); setPantalla('reservas'); }} />;
    }
    switch (pantalla) {
      case 'articulos': return <ArticulosScreen rol={sesion.rol} />;
      case 'clientes': return <ClientesScreen rol={sesion.rol} />;
      case 'usuarios': return <UsuariosScreen rol={sesion.rol} />;
      case 'configuracion': return <ConfiguracionScreen rol={sesion.rol} />;
      case 'movimientos': return <MovimientosInventarioScreen />;
      case 'chat': return <ChatScreen />;
      case 'sugerencias': return <SugerenciasScreen rol={sesion.rol} />;
      case 'nuevaFactura': return <NuevaFacturaScreen onCreada={(id) => { setDetalleFactura(id); }} />;
      case 'facturas': return <FacturasScreen rol={sesion.rol} onDetalle={setDetalleFactura} onDetalleReserva={setDetalleReserva} />;
      case 'reservas': return <ReservasScreen onCreada={setDetalleReserva} />;
      default: return (
        <ScrollView showsVerticalScrollIndicator contentContainerStyle={styles.inicio}>
          <View style={styles.hero}>
            <View>
              <Text style={[styles.saludo, { color: colors.text }]}>{saludo()}, {sesion.nombre}</Text>
              <Text style={[styles.fecha, { color: colors.textSecondary }]}>{new Date().toLocaleDateString('es-CO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</Text>
            </View>
            <Pressable onPress={() => setPantalla('nuevaFactura')} style={[styles.quickBtn, { backgroundColor: colors.primary }]}>
              <Ionicons name="add-circle-outline" size={18} color={colors.white} />
              <Text style={styles.quickText}>Nueva factura</Text>
            </Pressable>
          </View>
          <View style={styles.grid}>
            {[
              { key: 'articulos', label: 'Artículos', icon: 'cube-outline', color: colors.primary },
              { key: 'clientes', label: 'Clientes', icon: 'people-outline', color: colors.success },
              { key: 'facturas', label: 'Facturas', icon: 'document-text-outline', color: colors.warning },
              { key: 'reservas', label: 'Reservas', icon: 'calendar-outline', color: colors.danger },
            ].map((m) => (
              <Pressable key={m.key} onPress={() => setPantalla(m.key)} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, width: columns === 3 ? '31%' : columns === 2 ? '48%' : '100%' }]}>
                <Ionicons name={m.icon as any} size={28} color={m.color} />
                <Text style={[styles.cardLabel, { color: colors.text }]}>{m.label}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      );
    }
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {esMovil && !sidebarCollapsed && <Pressable style={styles.backdrop} onPress={() => setSidebarCollapsed(true)} />}
      {(!esMovil || !sidebarCollapsed) && (
        <View style={esMovil ? styles.sidebarOverlay : undefined}>
          <Sidebar rol={sesion.rol} actual={detalleFactura ? 'facturas' : detalleReserva ? 'reservas' : pantalla} collapsed={esMovil ? false : sidebarCollapsed} onToggle={() => setSidebarCollapsed((v) => !v)} onSelect={(k) => { setDetalleFactura(null); setDetalleReserva(null); setPantalla(k); if (esMovil) setSidebarCollapsed(true); }} />
        </View>
      )}
      <View style={styles.main}>
        <Topbar establecimiento={establecimiento} conectado={conectado} nombre={sesion.nombre} rol={sesion.rol} isDark={isDark} onToggleTheme={toggle} onToggleSidebar={() => setSidebarCollapsed((v) => !v)} onSalir={onSalir} />
        <View style={styles.content}>
          <Suspense fallback={<View style={styles.suspense}><ActivityIndicator color={colors.primary} size="large" /></View>}>
            {renderContenido()}
          </Suspense>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  main: { flex: 1 },
  content: { flex: 1 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.45)', zIndex: 10 },
  sidebarOverlay: { position: 'absolute', top: 0, left: 0, bottom: 0, zIndex: 11 },
  inicio: { padding: 24, gap: 20 },
  suspense: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  hero: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 },
  saludo: { fontSize: 24, fontWeight: '800' },
  fecha: { fontSize: 13, marginTop: 4, textTransform: 'capitalize' },
  quickBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  quickText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { width: 150, padding: 20, borderRadius: 14, borderWidth: 1, alignItems: 'center', gap: 8 },
  cardLabel: { fontSize: 14, fontWeight: '700' },
});