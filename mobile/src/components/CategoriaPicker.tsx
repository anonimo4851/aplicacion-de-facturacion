import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { radius, spacing, typography, useTheme } from '../theme';

type CategoriaItem = { id_categoria: number; nombre: string };
type Props = {
  categorias: CategoriaItem[];
  seleccionada: string;
  onSeleccionar: (categoria: CategoriaItem) => void;
  placeholder?: string;
  textoLimpiar?: string;
  onSinCategoria?: () => void;
  onLimpiar?: () => void;
  onEditar?: (categoria: CategoriaItem) => void;
  onEliminar?: (categoria: CategoriaItem) => void;
};

export function CategoriaPicker({ categorias, seleccionada, onSeleccionar, placeholder = 'Todas las categorías', textoLimpiar = 'Limpiar', onSinCategoria, onLimpiar, onEditar, onEliminar }: Props) {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = useMemo(() => createStyles(colors, t), [colors, t]);
  const [abierto, setAbierto] = useState(false);
  const [buscar, setBuscar] = useState('');

  const filtradas = useMemo(() => {
    const texto = buscar.trim().toLocaleLowerCase();
    if (!texto) return categorias;
    return categorias.filter((c) => c.nombre.toLocaleLowerCase().includes(texto));
  }, [categorias, buscar]);

  function elegir(categoria: CategoriaItem) {
    onSeleccionar(categoria);
    setBuscar('');
    setAbierto(false);
  }

  function cerrarCon(accion?: () => void) {
    accion?.();
    setBuscar('');
    setAbierto(false);
  }

  return (
    <View style={styles.contenedor}>
      <Pressable onPress={() => setAbierto((actual) => !actual)} style={styles.barra}>
        <Ionicons name="pricetags-outline" size={18} color={colors.textMuted} />
        <Text style={[styles.texto, !seleccionada && styles.textoVacio]} numberOfLines={1}>{seleccionada || placeholder}</Text>
        <Ionicons name={abierto ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
      </Pressable>

      {abierto && (
        <View style={styles.desplegable}>
          <View style={styles.buscador}>
            <Ionicons name="search-outline" size={16} color={colors.textMuted} />
            <TextInput style={styles.input} value={buscar} onChangeText={setBuscar} placeholder="Buscar categoría..." placeholderTextColor={colors.textMuted} />
          </View>
          <View style={styles.contenedorLista}>
            <ScrollView
              style={styles.lista}
              contentContainerStyle={styles.listaContenido}
              nestedScrollEnabled
              showsVerticalScrollIndicator
              keyboardShouldPersistTaps="handled"
            >
              {!!onSinCategoria && (
                <Pressable onPress={() => cerrarCon(onSinCategoria)} style={styles.sinCategoriaFila}>
                  <Text style={[styles.opcionTexto, seleccionada === 'Sin categoría' && styles.opcionTextoActiva]}>Sin categoría</Text>
                </Pressable>
              )}
              {filtradas.map((item) => (
                <View key={item.id_categoria} style={styles.opcionFila}>
                  <Pressable onPress={() => elegir(item)} style={[styles.opcion, seleccionada === item.nombre && styles.opcionActiva]}>
                    <Text style={[styles.opcionTexto, seleccionada === item.nombre && styles.opcionTextoActiva]} numberOfLines={1}>{item.nombre}</Text>
                  </Pressable>
                  {!!onEditar && (
                    <Pressable onPress={() => { setAbierto(false); onEditar(item); }} style={styles.accion}>
                      <Text style={styles.accionEditar}>Editar</Text>
                    </Pressable>
                  )}
                  {!!onEliminar && (
                    <Pressable onPress={() => { setAbierto(false); onEliminar(item); }} style={styles.accion}>
                      <Text style={styles.accionEliminar}>Eliminar</Text>
                    </Pressable>
                  )}
                </View>
              ))}
              {!filtradas.length && <Text style={styles.vacio}>No se encontraron categorías.</Text>}
            </ScrollView>
          </View>
          {!!onLimpiar && (
            <Pressable onPress={() => cerrarCon(onLimpiar)} style={styles.limpiar}>
              <Text style={styles.limpiarTexto}>{textoLimpiar}</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

function createStyles(colors: any, t: any) {
  return StyleSheet.create({
    contenedor: { marginBottom: spacing.md },
    barra: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md },
    texto: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '600' },
    textoVacio: { color: colors.textMuted, fontWeight: '400' },
    desplegable: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, marginTop: spacing.xs },
    buscador: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
    input: { flex: 1, color: colors.text, fontSize: 14, paddingVertical: spacing.sm },
    lista: { height: 180 },
    listaContenido: { paddingRight: 8 },
    contenedorLista: { height: 180 },
    opcionFila: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border },
    sinCategoriaFila: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surfaceAlt },
    opcion: { flex: 1, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
    opcionActiva: { backgroundColor: colors.primaryLight },
    opcionTexto: { color: colors.text, fontSize: 14 },
    opcionTextoActiva: { color: colors.primary, fontWeight: '700' },
    accion: { paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
    accionEditar: { color: colors.primary, fontSize: 12, fontWeight: '700' },
    accionEliminar: { color: colors.danger, fontSize: 12, fontWeight: '700' },
    vacio: { color: colors.textMuted, textAlign: 'center', padding: spacing.md, fontSize: 13 },
    limpiar: { padding: spacing.sm, alignItems: 'center', backgroundColor: colors.surfaceAlt },
    limpiarTexto: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  });
}
