import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { API_BASE_URL } from '../config';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { FadeInView } from '../components/FadeInView';
import { EmptyState } from '../components/EmptyState';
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

  async function cargarArticulos(texto = buscar) {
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
    Alert.alert('Desactivar categoría', `¿Deseas desactivar “${categoria.nombre}”? Los artículos existentes conservarán su historial.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Desactivar', style: 'destructive', onPress: () => void confirmarEliminacionCategoria(categoria) },
    ]);
  }

  async function confirmarEliminacionCategoria(categoria: Categoria) {
    try {
      const token = await leerSesion('token_sesion');
      const respuesta = await fetch(`${API_BASE_URL}/api/categorias/${categoria.id_categoria}`, { method: 'DELETE', headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!respuesta.ok) {
        const datos = await respuesta.json();
        throw new Error(datos.detail ?? 'No fue posible desactivar la categoría.');
      }
      setCategorias((actuales) => actuales.filter((actual) => actual.id_categoria !== categoria.id_categoria));
      if (idCategoria === String(categoria.id_categoria)) setIdCategoria('');
      Alert.alert('Categoría desactivada', 'La categoría se desactivó correctamente.');
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No fue posible desactivar la categoría.');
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
        body: JSON.stringify({ nombre: nombre.trim(), codigo: codigo.trim() || null, descripcion: descripcion.trim() || null, id_categoria: idCategoria.trim() ? Number(idCategoria) : null, precio_compra: Number(precioCompra.replace(/\./g, '').replace(',', '.')), precio_venta: Number(precioVenta.replace(/\./g, '').replace(',', '.')), existencia: Number(existencia), activo }),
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
    <FlatList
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
            <Button title="Editar artículo" variant="ghost" size="sm" onPress={() => abrirFormulario(item)} style={styles.editarBtn} />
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
          <Input label="Código" value={codigo} onChangeText={setCodigo} placeholder="Ej.: CAM-001" helper="Código interno o referencia única. Es opcional." />
          <Input label="Descripción" value={descripcion} onChangeText={setDescripcion} placeholder="Describe el artículo" multiline numberOfLines={3} />
          <Text style={styles.etiqueta}>Categoría</Text>
          <Pressable onPress={() => setCategoriaAbierta((abierta) => !abierta)} style={styles.selector}>
            <Text style={styles.selectorTexto}>{categorias.find((categoria) => String(categoria.id_categoria) === idCategoria)?.nombre ?? 'Sin categoría'}</Text>
            <Ionicons name={categoriaAbierta ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textMuted} />
          </Pressable>
          {categoriaAbierta && (
            <View style={styles.listaCategorias}>
              <Pressable onPress={() => { setIdCategoria(''); setCategoriaAbierta(false); }} style={styles.opcionCategoria}>
                <Text style={styles.opcionTexto}>Sin categoría</Text>
              </Pressable>
              {categorias.filter((categoria) => categoria.activa).map((categoria) => (
                <View key={categoria.id_categoria} style={styles.filaCategoria}>
                  <Pressable onPress={() => { setIdCategoria(String(categoria.id_categoria)); setCategoriaAbierta(false); }} style={styles.opcionCategoria}>
                    <Text style={styles.opcionTexto}>{categoria.nombre}</Text>
                  </Pressable>
                  <Pressable onPress={() => abrirCategoria(categoria)}><Text style={styles.accionCategoria}>Editar</Text></Pressable>
                  <Pressable onPress={() => eliminarCategoria(categoria)}><Text style={styles.accionEliminar}>Eliminar</Text></Pressable>
                </View>
              ))}
              {!categorias.length && <Text style={styles.ayuda}>Todavía no hay categorías creadas.</Text>}
            </View>
          )}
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
            <View>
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
  opcionCategoria: { padding: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  opcionTexto: { color: colors.text, fontSize: 14 },
  filaCategoria: { flexDirection: 'row', alignItems: 'center' },
  accionCategoria: { color: colors.primary, fontSize: 12, fontWeight: '700', marginHorizontal: spacing.xs },
  accionEliminar: { color: colors.danger, fontSize: 12, fontWeight: '700', marginHorizontal: spacing.xs },
  formularioCategoria: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm },
  campoMitad: { flex: 1 },
  filaFormulario: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  cancelarBtn: { marginTop: spacing.xs },
  estadoFormulario: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  busqueda: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md, alignItems: 'center' },
  entradaBusqueda: { height: 44, paddingVertical: 0, textAlignVertical: 'center' },
  campoBusqueda: { flex: 1, marginBottom: 0, height: 44 },
  botonBuscarWrapper: { flex: 1, height: 44 },
  botonBuscar: { height: 44, paddingVertical: 0 },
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