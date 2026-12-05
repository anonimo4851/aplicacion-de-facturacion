import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { API_BASE_URL } from '../config';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { FadeInView } from '../components/FadeInView';
import { Input } from '../components/Input';
import { ScreenHeader } from '../components/ScreenHeader';
import { leerSesion } from '../storage';
import { radius, spacing, typography, useTheme } from '../theme';
import { formatearMiles, soloNumeros } from '../utils/formato';
import { useMemo } from 'react';
import type { FacturaDetalle } from '../types';

type Props = { idFactura: number; rol: 'administrador' | 'cajero'; onAnulada: () => void };
type MetodoPago = 'efectivo' | 'transferencia' | 'tarjeta' | 'otro';
const dinero = (valor: string) => Number(valor).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

export function FacturaDetalleScreen({ idFactura, rol, onAnulada }: Props) {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = useMemo(() => createStyles(colors, t), [colors, t]);
  const [factura, setFactura] = useState<FacturaDetalle | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [mostrarAbono, setMostrarAbono] = useState(false);
  const [montoAbono, setMontoAbono] = useState('');
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('efectivo');
  const [guardandoAbono, setGuardandoAbono] = useState(false);
  const [avisoCorreo, setAvisoCorreo] = useState('');
  const scrollRef = useRef<any>(null);

  useEffect(() => { void cargarDetalle(); }, [idFactura]);
  useEffect(() => { scrollRef.current?.scrollTo({ y: 0, animated: true }); }, [idFactura]);

  async function cargarDetalle() {
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/facturas/${idFactura}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible consultar el detalle.');
      setFactura(datos as FacturaDetalle);
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible consultar el detalle.');
    }
  }

  function pedirAnulacion() {
    const mensaje = `¿Deseas anular la factura ${factura?.numero_factura ?? ''}? Se devolverá el inventario y se conservará el historial.`;
    if (Platform.OS === 'web') {
      if (window.confirm(mensaje)) void anular();
      return;
    }
    Alert.alert('Anular factura', mensaje, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Anular', style: 'destructive', onPress: () => void anular() },
    ]);
  }

  async function anular() {
    const token = await leerSesion('token_sesion');
    const respuesta = await fetch(`${API_BASE_URL}/api/facturas/${idFactura}`, { method: 'DELETE', headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!respuesta.ok) { const datos = await respuesta.json(); setMensaje(datos.detail ?? 'No fue posible anular la factura.'); return; }
    if (Platform.OS === 'web') {
      window.alert('Factura anulada correctamente.');
      onAnulada();
      return;
    }
    Alert.alert('Factura anulada', 'La factura se anuló correctamente.', [{ text: 'OK', onPress: onAnulada }]);
  }

  async function abrirWhatsApp() {
    const celular = factura?.celular_cliente?.replace(/\D/g, '') ?? '';
    const destinatario = celular.length === 10 ? `57${celular}` : celular;
    if (!destinatario) {
      setMensaje('El cliente no tiene un número de celular registrado para WhatsApp.');
      return;
    }
    const articulos = factura?.detalles.map((detalle) => `• ${detalle.nombre_articulo} x${detalle.cantidad}: ${dinero(detalle.subtotal)}`).join('\n') ?? '';
    const deuda = factura && Number(factura.saldo_pendiente) > 0 ? `\nAbonado: ${dinero(factura.total_abonado)}\nSaldo pendiente: ${dinero(factura.saldo_pendiente)}` : '';
    const texto = `Hola ${factura?.nombre_cliente ?? ''}.\n\nComprobante de factura ${factura?.numero_factura}:\n${articulos}\n\nTotal: ${factura ? dinero(factura.total) : ''}${deuda}\nEstado: ${factura?.estado ?? ''}`;
    await Linking.openURL(`https://wa.me/${destinatario}?text=${encodeURIComponent(texto)}`);
  }

  async function generarPdf() {
    if (!factura) return;
    const articulos = factura.detalles.map((detalle) => `<tr><td>${detalle.nombre_articulo}</td><td>${detalle.cantidad}</td><td>${dinero(detalle.precio_unitario)}</td><td>${dinero(detalle.subtotal)}</td></tr>`).join('');
    const html = `<html><head><meta charset="utf-8"/><style>body{font-family:sans-serif}h2{color:#1D4ED8}table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:6px;text-align:left}</style></head><body><h2>Comprobante de venta</h2><p><strong>Número:</strong> ${factura.numero_factura}</p><p><strong>Cliente:</strong> ${factura.nombre_cliente ?? 'Venta sin cliente'}</p><p><strong>Fecha:</strong> ${new Date(factura.fecha_emision).toLocaleString('es-CO')}</p><table><thead><tr><th>Artículo</th><th>Cantidad</th><th>Precio unitario</th><th>Subtotal</th></tr></thead><tbody>${articulos}</tbody></table><p><strong>Total:</strong> ${dinero(factura.total)}</p><p><strong>Estado:</strong> ${factura.estado}</p></body></html>`;
    try {
      if (Platform.OS === 'web') {
        const ventana = window.open('', '_blank');
        if (ventana) {
          ventana.document.write(html);
          ventana.document.close();
          ventana.focus();
          ventana.print();
        }
        return;
      }
      const archivo = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(archivo.uri);
      Alert.alert('PDF generado', 'Se abrió la opción para compartir o guardar el PDF.');
    } catch (error) {
      Alert.alert('No fue posible generar el PDF', error instanceof Error ? error.message : 'Inténtalo nuevamente.');
    }
  }

  async function enviarCorreo() {
    setAvisoCorreo('');
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/facturas/${idFactura}/correo`, { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible enviar el correo.');
      const texto = `Correo enviado correctamente a ${datos.destinatario}.`;
      setAvisoCorreo(texto);
      if (Platform.OS === 'web') window.alert(texto);
      else Alert.alert('Correo enviado', texto);
    } catch (error) {
      const texto = error instanceof Error ? error.message : 'No fue posible enviar el correo.';
      setAvisoCorreo(texto);
      if (Platform.OS === 'web') window.alert(texto);
      else Alert.alert('No fue posible enviar el correo', texto);
    }
  }

  async function registrarAbono() {
    const monto = Number(montoAbono.replace(/\./g, '').replace(',', '.'));
    if (!Number.isFinite(monto) || monto <= 0) {
      Alert.alert('Valor no válido', 'Ingresa un abono mayor que cero.');
      return;
    }
    if (factura && monto > Number(factura.saldo_pendiente)) {
      Alert.alert('Valor no válido', 'El abono no puede superar el saldo pendiente.');
      return;
    }
    setGuardandoAbono(true);
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/facturas/${idFactura}/abonos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ monto, metodo_pago: metodoPago }),
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible registrar el abono.');
      setFactura(datos as FacturaDetalle);
      setMontoAbono('');
      setMostrarAbono(false);
      Alert.alert('Abono registrado', `Nuevo saldo pendiente: ${dinero(datos.saldo_pendiente)}`);
    } catch (error) {
      Alert.alert('No fue posible registrar el abono', error instanceof Error ? error.message : 'Inténtalo nuevamente.');
    } finally {
      setGuardandoAbono(false);
    }
  }

  if (mensaje) return (
    <View style={styles.centrado}>
      <Ionicons name="alert-circle-outline" size={48} color={colors.danger} />
      <Text style={styles.error}>{mensaje}</Text>
    </View>
  );
  if (!factura) return (
    <View style={styles.centrado}>
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );

  return (
    <FadeInView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView showsVerticalScrollIndicator ref={scrollRef} contentContainerStyle={styles.contenedor}>
      <ScreenHeader title={factura.numero_factura} subtitle="Comprobante de venta" />

      <Card style={styles.encabezadoCard}>
        <View style={styles.encabezadoRow}>
          <Text style={styles.numero}>{factura.numero_factura}</Text>
          <Badge tone={factura.estado === 'pagada' ? 'success' : factura.estado === 'pendiente' ? 'warning' : 'danger'} label={factura.estado} />
        </View>
      </Card>

      <Card style={styles.seccion}>
        <Text style={styles.seccionTitulo}>Cliente</Text>
        <Text style={styles.valor}>{factura.nombre_cliente ?? 'Venta sin cliente'}</Text>
        <Text style={styles.seccionTitulo}>Fecha de emisión</Text>
        <Text style={styles.valor}>{new Date(factura.fecha_emision).toLocaleString('es-CO')}</Text>
      </Card>

      <Card style={styles.seccion}>
        <Text style={styles.seccionTitulo}>Artículos</Text>
        {factura.detalles.map((detalle) => (
          <View key={detalle.id_detalle} style={styles.linea}>
            <View style={styles.flex}>
              <Text style={styles.nombre}>{detalle.nombre_articulo}</Text>
              <Text style={styles.detalle}>{detalle.cantidad} × {dinero(detalle.precio_unitario)}</Text>
            </View>
            <Text style={styles.subtotal}>{dinero(detalle.subtotal)}</Text>
          </View>
        ))}
        <View style={styles.totales}>
          <View style={styles.totalFila}><Text style={styles.totalEtiqueta}>Subtotal</Text><Text style={styles.totalValor}>{dinero(factura.subtotal)}</Text></View>
          <View style={styles.totalFila}><Text style={styles.totalEtiqueta}>Total</Text><Text style={styles.total}>{dinero(factura.total)}</Text></View>
          <View style={styles.totalFila}><Text style={styles.totalEtiqueta}>Total abonado</Text><Text style={styles.totalValor}>{dinero(factura.total_abonado)}</Text></View>
          <View style={styles.totalFila}><Text style={styles.saldoEtiqueta}>Saldo fiado</Text><Text style={styles.saldo}>{dinero(factura.saldo_pendiente)}</Text></View>
        </View>
      </Card>

      <Card style={styles.seccion}>
        <Text style={styles.seccionTitulo}>Pagos</Text>
        {factura.pagos.length ? factura.pagos.map((pago) => (
          <View key={pago.id_pago} style={styles.pago}>
            <Text style={styles.nombre}>{dinero(pago.monto)}</Text>
            <Text style={styles.detalle}>{pago.metodo_pago} · {new Date(pago.fecha_pago).toLocaleString('es-CO')}</Text>
          </View>
        )) : <Text style={styles.detalle}>No hay pagos registrados.</Text>}
      </Card>

      {factura.estado !== 'anulada' && Number(factura.saldo_pendiente) > 0 && (
        <Card style={styles.seccion}>
          <Button title={mostrarAbono ? 'Cerrar registro de abono' : 'Registrar abono de fiado'} variant="outline" onPress={() => setMostrarAbono((actual) => !actual)} />
          {mostrarAbono && (
            <View style={styles.formularioAbono}>
              <Input label="Valor a abonar" value={montoAbono} onChangeText={(t) => setMontoAbono(formatearMiles(soloNumeros(t, true), true))} keyboardType="decimal-pad" placeholder="Ejemplo: 50000" />
              <Text style={styles.etiqueta}>Método de pago</Text>
              <View style={styles.metodos}>
                {(['efectivo', 'transferencia', 'tarjeta', 'otro'] as MetodoPago[]).map((opcion) => (
                  <Pressable key={opcion} onPress={() => setMetodoPago(opcion)} style={[styles.metodo, metodoPago === opcion && styles.metodoActivo]}>
                    <Text style={[styles.metodoTexto, metodoPago === opcion && styles.metodoTextoActivo]}>{opcion}</Text>
                  </Pressable>
                ))}
              </View>
              <Button title={guardandoAbono ? 'Guardando...' : 'Confirmar abono'} onPress={() => void registrarAbono()} disabled={guardandoAbono} />
            </View>
          )}
        </Card>
      )}

      {!!factura.observaciones && (
        <Card style={styles.seccion}>
          <Text style={styles.seccionTitulo}>Observaciones</Text>
          <Text style={styles.valor}>{factura.observaciones}</Text>
        </Card>
      )}

      {!!avisoCorreo && <Text style={styles.avisoCorreo}>{avisoCorreo}</Text>}

      <View style={styles.acciones}>
        <Button title="Generar PDF" variant="secondary" onPress={() => void generarPdf()} icon={<Ionicons name="document-outline" size={18} color={colors.text} />} />
        <Button title="Enviar por correo" onPress={() => void enviarCorreo()} icon={<Ionicons name="mail-outline" size={18} color={colors.white} />} />
        <Button title="Enviar por WhatsApp" variant="success" onPress={() => void abrirWhatsApp()} icon={<Ionicons name="logo-whatsapp" size={18} color={colors.white} />} />
        {rol === 'administrador' && factura.estado !== 'anulada' && (
          <Button title="Anular factura" variant="danger" onPress={pedirAnulacion} />
        )}
      </View>
    </ScrollView>
    </FadeInView>
  );
}

function createStyles(colors: any, t: any) {
  return StyleSheet.create({
  contenedor: { flexGrow: 1, backgroundColor: colors.background, padding: spacing.xl, paddingBottom: spacing.xxl },
  centrado: { alignItems: 'center', backgroundColor: colors.background, flex: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
  error: { color: colors.danger, textAlign: 'center' },
  encabezadoCard: { marginBottom: spacing.md },
  encabezadoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  numero: { color: colors.text, fontSize: 22, fontWeight: '800' },
  seccion: { marginBottom: spacing.md },
  seccionTitulo: { ...t.caption, fontWeight: '700', color: colors.textSecondary, marginBottom: spacing.xs, textTransform: 'uppercase', letterSpacing: 0.5 },
  valor: { color: colors.text, fontSize: 15, marginBottom: spacing.sm },
  linea: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm },
  flex: { flex: 1 },
  nombre: { color: colors.text, fontWeight: '700' },
  detalle: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
  subtotal: { color: colors.primary, fontWeight: '800' },
  totales: { marginTop: spacing.md, gap: spacing.xs },
  totalFila: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalEtiqueta: { color: colors.textSecondary, fontSize: 14 },
  totalValor: { color: colors.text, fontSize: 14, fontWeight: '600' },
  total: { color: colors.primary, fontSize: 20, fontWeight: '800' },
  saldoEtiqueta: { color: colors.warning, fontSize: 14, fontWeight: '700' },
  saldo: { color: colors.warning, fontSize: 20, fontWeight: '800' },
  pago: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm },
  formularioAbono: { marginTop: spacing.md, gap: spacing.sm },
  etiqueta: { ...t.caption, fontWeight: '700', color: colors.textSecondary, marginBottom: spacing.xs, textTransform: 'uppercase', letterSpacing: 0.5 },
  metodos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  metodo: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  metodoActivo: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  metodoTexto: { color: colors.text, textTransform: 'capitalize', fontSize: 13 },
  metodoTextoActivo: { color: colors.primary, fontWeight: '700' },
  avisoCorreo: { color: colors.success, fontWeight: '700', marginBottom: spacing.md },
  acciones: { gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap', justifyContent: 'center' },
});
}