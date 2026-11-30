import { Platform } from 'react-native';

export async function guardarCache(clave: string, datos: unknown): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      localStorage.setItem(`cache_${clave}`, JSON.stringify(datos));
      return;
    }
    const FileSystem = await import('expo-file-system');
    const base = FileSystem.Paths.cache.uri;
    await FileSystem.writeAsStringAsync(`${base}/${clave}.json`, JSON.stringify(datos), { encoding: FileSystem.EncodingType.UTF8 });
  } catch {
    // Ignorar errores de caché para no bloquear la app.
  }
}

export async function leerCache<T>(clave: string): Promise<T | null> {
  try {
    if (Platform.OS === 'web') {
      const texto = localStorage.getItem(`cache_${clave}`);
      return texto ? (JSON.parse(texto) as T) : null;
    }
    const FileSystem = await import('expo-file-system');
    const base = FileSystem.Paths.cache.uri;
    const texto = await FileSystem.readAsStringAsync(`${base}/${clave}.json`, { encoding: FileSystem.EncodingType.UTF8 });
    return JSON.parse(texto) as T;
  } catch {
    return null;
  }
}