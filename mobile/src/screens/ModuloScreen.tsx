import { StyleSheet, Text, View } from 'react-native';

type Props = { titulo: string; descripcion: string };

export function ModuloScreen({ titulo, descripcion }: Props) {
  return <View style={styles.contenedor}><Text style={styles.titulo}>{titulo}</Text><Text style={styles.descripcion}>{descripcion}</Text><Text style={styles.nota}>Este módulo se conectará a la API en su fase funcional.</Text></View>;
}

const styles = StyleSheet.create({
  contenedor: { backgroundColor: '#F2F5F9', flex: 1, padding: 24 },
  titulo: { color: '#172033', fontSize: 28, fontWeight: '800', marginTop: 24 },
  descripcion: { color: '#657085', fontSize: 16, lineHeight: 23, marginTop: 12 },
  nota: { color: '#246BFD', fontSize: 14, marginTop: 28 },
});
