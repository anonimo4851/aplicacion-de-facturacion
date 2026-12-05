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

  const { File, Paths } = await import('expo-file-system');
  const archivo = new File(Paths.cache, nombreArchivo);
  await archivo.write(csv);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(archivo.uri, { mimeType: 'text/csv', dialogTitle: 'Exportar CSV' });
  }
}
