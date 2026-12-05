import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { API_BASE_URL } from '../config';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { CategoriaPicker } from '../components/CategoriaPicker';
import { FadeInView } from '../components/FadeInView';
import { Input } from '../components/Input';
import { ScreenHeader } from '../components/ScreenHeader';
import { leerSesion } from '../storage';
import { radius, spacing, typography, useTheme } from '../theme';
import { formatearMiles, soloNumeros } from '../utils/formato';
import { estaEnLinea } from '../utils/red';
import { guardarCache, leerCache } from '../utils/cache';
import { exportarCSV } from '../utils/exportar';
import { useMemo } from 'react';
import type { Articulo, Categoria, Rol } from '../types';

function formatoPesos(valor: string): string {
  return Number(valor).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
}

type Props = { rol: Rol };

export function ArticulosScreen({ rol }: Props) {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = useMemo(() => createStyles(colors, t), [colors, t]);
  const [articulos, setArticulos] = useState<Articulo[]>([]);
  const [buscar, setBuscar] = useState('');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [formularioVisible, setFormularioVisible] = useState(false);
  const scrollRef = useRef<any>(null);
  const [editando, setEditando] = useState<Articulo | null>(null);
  const [nombre, setNombre] = useState('');
  const [codigo, setCodigo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [idCategoria, setIdCategoria] = useState('');
  const [precioCompra, setPrecioCompra] = useState('0');
  const [precioVenta, setPrecioVenta] = useState('0');
  const [existencia, setExistencia] = useState('0');
  const [activo, setActivo] = useState(true);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [categoriaAbierta, setCategoriaAbierta] = useState(false);
  const [categoriaVisible, setCategoriaVisible] = useState(false);
  const [nombreCategoria, setNombreCategoria] = useState('');
  const [descripcionCategoria, setDescripcionCategoria] = useState('');
  const [categoriaEditando, setCategoriaEditando] = useState<Categoria | null>(null);
  const [filtroCategoria, setFiltroCategoria] = useState('');

  async function cargarArticulos(texto = buscar, filtro = filtroCategoria) {
    setCargando(true);
    setMensaje('');
    const enLinea = await estaEnLinea();
    if (!enLinea) {
      const cache = await leerCache<Articulo[]>('articulos');
      if (cache) {
        setArticulos(cache);
        setMensaje('Sin conexión. Mostrando datos guardados.');
      } else {
        setMensaje('Sin conexión y sin datos guardados.');
      }
      setCargando(false);
      return;
    }
    try {
      const token = await leerSesion('token_sesion');
      const params = new URLSearchParams();
      if (texto.trim()) params.set('buscar', texto.trim());
      if (rol === 'administrador') params.set('solo_activos', 'false');
      if (filtro === 'sin') params.set('sin_categoria', 'true');
      else if (filtro) params.set('id_categoria', filtro);
      const parametro = params.toString() ? `?${params.toString()}` : '';
      const respuesta = await fetch(`${API_BASE_URL}/api/articulos${parametro}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible consultar los artículos.');
      setArticulos(datos as Articulo[]);
      void guardarCache('articulos', datos);
    } catch (error) {
      const cache = await leerCache<Articulo[]>('articulos');
      if (cache) {
        setArticulos(cache);
        setMensaje('Error de conexión. Mostrando datos guardados.');
      } else {
        setMensaje(error instanceof Error ? error.message : 'No fue posible consultar los artículos.');
      }
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => { void cargarArticulos(''); }, []);

  useEffect(() => {
    if (rol !== 'administrador') return;
    void cargarCategorias();
  }, [rol]);

  async function cargarCategorias() {
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/categorias`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible consultar las categorías.');
      setCategorias(datos as Categoria[]);
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible consultar las categorías.');
    }
  }

  function abrirCategoria(categoria?: Categoria) {
    setCategoriaEditando(categoria ?? null);
    setNombreCategoria(categoria?.nombre ?? '');
    setDescripcionCategoria(categoria?.descripcion ?? '');
    setCategoriaVisible(true);
  }

  async function guardarCategoria() {
    if (!nombreCategoria.trim()) {
      setMensaje('Escribe el nombre de la categoría.');
      return;
    }
    setGuardando(true);
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/categorias${categoriaEditando ? `/${categoriaEditando.id_categoria}` : ''}`, {
        method: categoriaEditando ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ nombre: nombreCategoria.trim(), descripcion: descripcionCategoria.trim() || null, activa: true }),
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible crear la categoría.');
      setCategorias((actuales) => categoriaEditando
        ? actuales.map((categoria) => categoria.id_categoria === datos.id_categoria ? datos as Categoria : categoria).sort((a, b) => a.nombre.localeCompare(b.nombre))
        : [...actuales, datos as Categoria].sort((a, b) => a.nombre.localeCompare(b.nombre)));
      setIdCategoria(String(datos.id_categoria));
      setNombreCategoria('');
      setDescripcionCategoria('');
      setCategoriaEditando(null);
      setCategoriaVisible(false);
      setMensaje('Categoría creada y seleccionada.');
      Alert.alert('Categoría guardada', 'La categoría se guardó correctamente.');
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible crear la categoría.');
    } finally {
      setGuardando(false);
    }
  }

  function eliminarCategoria(categoria: Categoria) {
    const mensaje = `¿Deseas eliminar la categoría “${categoria.nombre}”? Los artículos quedarán sin categoría y conservarán su historial.`;
    if (Platform.OS === 'web') {
      if (window.confirm(mensaje)) void confirmarEliminacionCategoria(categoria);
      return;
    }
    Alert.alert('Eliminar categoría', mensaje, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => void confirmarEliminacionCategoria(categoria) },
    ]);
  }

  async function confirmarEliminacionCategoria(categoria: Categoria) {
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/categorias/${categoria.id_categoria}`, { method: 'DELETE', headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!respuesta.ok) {
        let detalle = 'No fue posible eliminar la categoría.';
        try { const datos = await respuesta.json(); detalle = datos.detail ?? detalle; } catch { /* sin cuerpo */ }
        throw new Error(detalle);
      }
      setCategorias((actuales) => actuales.filter((actual) => actual.id_categoria !== categoria.id_categoria));
      if (idCategoria === String(categoria.id_categoria)) setIdCategoria('');
      if (Platform.OS === 'web') window.alert('Categoría eliminada correctamente.');
      else Alert.alert('Categoría eliminada', 'La categoría se eliminó correctamente.');
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible eliminar la categoría.');
    }
  }

  function eliminarArticulo(articulo: Articulo) {
    const mensaje = `¿Deseas eliminar el artículo “${articulo.nombre}”? Esta acción no se puede deshacer.`;
    if (Platform.OS === 'web') {
      if (window.confirm(mensaje)) void confirmarEliminacionArticulo(articulo);
      return;
    }
    Alert.alert('Eliminar artículo', mensaje, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => void confirmarEliminacionArticulo(articulo) },
    ]);
  }

  async function confirmarEliminacionArticulo(articulo: Articulo) {
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/articulos/${articulo.id_articulo}`, { method: 'DELETE', headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!respuesta.ok) {
        let detalle = 'No fue posible eliminar el artículo.';
        try { const datos = await respuesta.json(); detalle = datos.detail ?? detalle; } catch { /* sin cuerpo */ }
        throw new Error(detalle);
      }
      await cargarArticulos();
      if (Platform.OS === 'web') window.alert('Artículo eliminado correctamente.');
      else Alert.alert('Artículo eliminado', 'El artículo se eliminó correctamente.');
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible eliminar el artículo.');
    }
  }

  function abrirFormulario(articulo?: Articulo) {
    scrollRef.current?.scrollToOffset?.({ offset: 0, animated: true });
    setEditando(articulo ?? null);
    setNombre(articulo?.nombre ?? '');
    setCodigo(articulo?.codigo ?? '');
    setDescripcion(articulo?.descripcion ?? '');
    setIdCategoria(articulo?.id_categoria ? String(articulo.id_categoria) : '');
    setPrecioCompra(Number(articulo?.precio_compra ?? 0).toLocaleString('es-CO', { maximumFractionDigits: 2 }));
    setPrecioVenta(Number(articulo?.precio_venta ?? 0).toLocaleString('es-CO', { maximumFractionDigits: 2 }));
    setExistencia(String(articulo?.existencia ?? 0));
    setActivo(articulo?.activo ?? true);
    setMensaje('');
    setFormularioVisible(true);
  }

  async function guardarArticulo() {
    if (!nombre.trim() || Number(precioCompra) < 0 || Number(precioVenta) < 0 || Number(existencia) < 0) {
      setMensaje('Completa el nombre y usa valores válidos para precios y existencia.');
      return;
    }
    setGuardando(true);
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/articulos${editando ? `/${editando.id_articulo}` : ''}`, {
        method: editando ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ nombre: nombre.trim(), descripcion: descripcion.trim() || null, id_categoria: idCategoria.trim() ? Number(idCategoria) : null, precio_compra: Number(precioCompra.replace(/\./g, '').replace(',', '.')), precio_venta: Number(precioVenta.replace(/\./g, '').replace(',', '.')), existencia: Number(existencia), activo }),
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.detail ?? 'No fue posible guardar el artículo.');
      setFormularioVisible(false);
      await cargarArticulos();
      Alert.alert('Artículo guardado', 'El artículo se guardó correctamente.');
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible guardar el artículo.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <FlatList showsVerticalScrollIndicator
      ref={scrollRef}
      data={articulos}
      keyExtractor={(item) => String(item.id_articulo)}
      renderItem={({ item }) => (
        <Card style={styles.tarjeta}>
          <View style={styles.fila}>
            <Text style={styles.nombre}>{item.nombre}</Text>
            <Badge label={!item.activo ? 'Inactivo' : item.existencia <= 5 ? 'Stock bajo' : item.existencia > 0 ? 'Disponible' : 'Agotado'} tone={!item.activo ? 'neutral' : item.existencia <= 5 ? 'warning' : item.existencia > 0 ? 'success' : 'danger'} />
          </View>
          {!!item.codigo && <Text style={styles.codigo}>Código: {item.codigo}</Text>}
          <View style={styles.fila}>
            <Text style={styles.precio}>{formatoPesos(item.precio_venta)}</Text>
            <Text style={styles.existencia}>Existencia: {item.existencia}</Text>
          </View>
          {rol === 'administrador' && (
            <View style={styles.filaAccionesArticulo}>
              <Button title="Editar" variant="ghost" size="sm" onPress={() => abrirFormulario(item)} />
              <Button title="Eliminar" variant="ghost" size="sm" onPress={() => eliminarArticulo(item)} />
            </View>
          )}
        </Card>
      )}
      contentContainerStyle={styles.contenedor}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <FadeInView>
      <ScreenHeader
        title="Artículos"
        subtitle="Consulta precios y existencias disponibles."
        right={rol === 'administrador' ? <Button title="+ Nuevo" size="sm" onPress={() => abrirFormulario()} /> : undefined}
      />

      {rol === 'administrador' && formularioVisible && (
        <Card style={styles.formulario}>
          <Text style={styles.formularioTitulo}>{editando ? 'Editar artículo' : 'Registrar artículo'}</Text>
          <Input label="Nombre del artículo *" value={nombre} onChangeText={setNombre} placeholder="Ej.: Camisa blanca" />
          {editando && <Input label="Código" value={codigo} onChangeText={setCodigo} placeholder="Ej.: SOM-0001" helper="Se generó automáticamente al crear el artículo." />}
          {!editando && <Text style={styles.ayuda}>El código se genera automáticamente: sigla de la categoría + número consecutivo (ej.: SOM-0001).</Text>}
          <Input label="Descripción" value={descripcion} onChangeText={setDescripcion} placeholder="Describe el artículo" multiline numberOfLines={3} />
          <Text style={styles.etiqueta}>Categoría</Text>
          <CategoriaPicker
            categorias={categorias.filter((c) => c.activa)}
            seleccionada={categorias.find((c) => String(c.id_categoria) === idCategoria)?.nombre ?? ''}
            placeholder="Sin categoría"
            onSeleccionar={(c) => setIdCategoria(String(c.id_categoria))}
            onSinCategoria={() => setIdCategoria('')}
            onEditar={(c) => { const completa = categorias.find((x) => x.id_categoria === c.id_categoria); if (completa) abrirCategoria(completa); }}
            onEliminar={(c) => { const completa = categorias.find((x) => x.id_categoria === c.id_categoria); if (completa) eliminarCategoria(completa); }}
          />
          <Button title={categoriaVisible ? 'Cancelar categoría' : '+ Crear categoría'} variant="ghost" size="sm" onPress={() => (categoriaVisible ? setCategoriaVisible(false) : abrirCategoria())} />
          {categoriaVisible && (
            <View style={styles.formularioCategoria}>
              <Input label="Nombre de la categoría *" value={nombreCategoria} onChangeText={setNombreCategoria} placeholder="Ej.: Camisas" />
              <Input label="Descripción de la categoría" value={descripcionCategoria} onChangeText={setDescripcionCategoria} placeholder="Ej.: Prendas superiores" />
              <Button title={categoriaEditando ? 'Guardar cambios' : 'Guardar categoría'} onPress={() => void guardarCategoria()} disabled={guardando} />
            </View>
          )}
          <Text style={styles.seccion}>Valores del artículo</Text>
          <View style={styles.filaFormulario}>
            <View style={styles.campoMitad}>
              <Input label="Precio de compra (COP)" value={precioCompra} onChangeText={(t) => setPrecioCompra(formatearMiles(soloNumeros(t, true), true))} keyboardType="decimal-pad" placeholder="0" />
            </View>
            <View style={styles.campoMitad}>
              <Input label="Precio de venta (COP)" value={precioVenta} onChangeText={(t) => setPrecioVenta(formatearMiles(soloNumeros(t, true), true))} keyboardType="decimal-pad" placeholder="0" />
            </View>
          </View>
          <Input label="Existencia disponible" value={existencia} onChangeText={(t) => setExistencia(soloNumeros(t))} keyboardType="number-pad" placeholder="Ej.: 10" helper="Cantidad de unidades disponibles para vender o reservar." />
          <View style={styles.estadoFormulario}>
            <View style={styles.estadoTexto}>
              <Text style={styles.etiqueta}>Artículo activo</Text>
              <Text style={styles.ayuda}>Los artículos inactivos no aparecen para nuevas operaciones.</Text>
            </View>
            <Switch onValueChange={setActivo} value={activo} trackColor={{ true: colors.primaryLight, false: colors.border }} thumbColor={activo ? colors.primary : colors.textMuted} />
          </View>
          <Button title="Guardar" onPress={() => void guardarArticulo()} disabled={guardando} fullWidth />
          <Button title="Cancelar" variant="outline" onPress={() => setFormularioVisible(false)} disabled={guardando} fullWidth style={styles.cancelarBtn} />
        </Card>
      )}

      <View style={styles.busqueda}>
        <Input value={buscar} onChangeText={setBuscar} placeholder="Buscar por nombre o código" style={styles.entradaBusqueda} wrapperStyle={styles.campoBusqueda} />
        <View style={styles.botonBuscarWrapper}>
          <Button title="Buscar" fullWidth style={styles.botonBuscar} onPress={() => void cargarArticulos()} />
        </View>
      </View>
      <CategoriaPicker
        categorias={categorias.filter((c) => c.activa)}
        seleccionada={filtroCategoria === 'sin' ? 'Sin categoría' : categorias.find((c) => String(c.id_categoria) === filtroCategoria)?.nombre ?? ''}
        onSeleccionar={(c) => { setFiltroCategoria(String(c.id_categoria)); void cargarArticulos(buscar, String(c.id_categoria)); }}
        onSinCategoria={() => { setFiltroCategoria('sin'); void cargarArticulos(buscar, 'sin'); }}
        onLimpiar={() => { setFiltroCategoria(''); void cargarArticulos(buscar, ''); }}
      />
      <View style={styles.exportar}>
        <Button title="Exportar CSV" variant="outline" onPress={() => void exportarCSV('articulos.csv', articulos.map((a) => ({ nombre: a.nombre, codigo: a.codigo ?? '', precio_venta: a.precio_venta, existencia: a.existencia, activo: a.activo ? 'Activo' : 'Inactivo' })))} />
      </View>

      {!!mensaje && <Text style={styles.mensaje}>{mensaje}</Text>}

          {cargando ? (
            <ActivityIndicator color={colors.primary} style={styles.cargando} />
          ) : articulos.length ? null : (
            <EmptyState title="No se encontraron artículos" description="Agrega un artículo o ajusta la búsqueda." icon="cube-outline" />
          )}
        </FadeInView>
      }
      ListEmptyComponent={cargando ? undefined : articulos.length ? undefined : <EmptyState title="No se encontraron artículos" description="Agrega un artículo o ajusta la búsqueda." icon="cube-outline" />}
    />
  );
}

function createStyles(colors: any, t: any) {
  return StyleSheet.create({
  contenedor: { flexGrow: 1, backgroundColor: colors.background, padding: spacing.xl, paddingBottom: spacing.xxl },
  formulario: { marginBottom: spacing.lg },
  formularioTitulo: { ...t.subtitle, color: colors.text, marginBottom: spacing.md },
  etiqueta: { ...t.caption, fontWeight: '700', color: colors.textSecondary, marginBottom: spacing.xs, textTransform: 'uppercase', letterSpacing: 0.5 },
  seccion: { ...t.caption, fontWeight: '700', color: colors.textSecondary, marginTop: spacing.md, marginBottom: spacing.xs, textTransform: 'uppercase', letterSpacing: 0.5 },
  ayuda: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginBottom: spacing.sm },
  selector: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm },
  selectorTexto: { color: colors.text, fontSize: 15 },
  listaCategorias: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, marginBottom: spacing.sm, padding: spacing.xs },
  opcionCategoria: { padding: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border, flex: 1 },
  opcionTexto: { color: colors.text, fontSize: 14 },
  filaCategoria: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  accionCategoriaBtn: { paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  accionEliminarBtn: { paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  accionCategoria: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  accionEliminar: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  formularioCategoria: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm },
  campoMitad: { flex: 1 },
  filaFormulario: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  cancelarBtn: { marginTop: spacing.xs },
  estadoFormulario: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.md },
  estadoTexto: { flex: 1 },
  busqueda: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md, alignItems: 'center' },
  entradaBusqueda: { height: 44, paddingVertical: 0, textAlignVertical: 'center' },
  campoBusqueda: { flex: 1, marginBottom: 0, height: 44 },
  botonBuscarWrapper: { flex: 1, height: 44 },
  botonBuscar: { height: 44, paddingVertical: 0 },
  filtroCategoria: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
  filtroChip: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  filtroChipActivo: { backgroundColor: colors.primary, borderColor: colors.primary },
  filtroChipTexto: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  filtroChipTextoActivo: { color: colors.white },
  filaAccionesArticulo: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  exportar: { marginTop: spacing.lg, marginBottom: spacing.md },
  mensaje: { color: colors.danger, fontSize: 13, marginBottom: spacing.md },
  cargando: { marginTop: spacing.xxl },
  tarjeta: { marginBottom: spacing.md },
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nombre: { color: colors.text, flex: 1, fontSize: 17, fontWeight: '700', marginRight: spacing.sm },
  codigo: { color: colors.textMuted, fontSize: 13, marginTop: spacing.xs },
  precio: { color: colors.primary, fontSize: 18, fontWeight: '800', marginTop: spacing.md },
  existencia: { color: colors.textSecondary, fontSize: 13, marginTop: spacing.md },
  editarBtn: { marginTop: spacing.md, alignSelf: 'flex-start' },
});
}