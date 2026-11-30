import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export async function exportarCSV(nombreArchivo: string, filas: Array<Record<string, unknown>>) {
  if (!filas.length) return;
  const encabezados = Object.keys(filas[0]);
  const csv = [
    encabezados.join(','),
    ...filas.map((fila) => encabezados.map((h) => `"${String(fila[h] ?? '').replace(/"/g, '""')}"`).join(',')),
  ].join('\n');

  if (Platform.OS === 'web') {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', nombreArchivo);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return;
  }

  const uri = `${FileSystem.Paths.cache.uri}/${nombreArchivo}`;
  await FileSystem.writeAsStringAsync(uri, csv, { encoding: FileSystem.EncodingType.UTF8 });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'text/csv', dialogTitle: 'Exportar CSV' });
  }
}