import { Platform } from 'react-native';

export async function guardarCache(clave: string, datos: unknown): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      localStorage.setItem(`cache_${clave}`, JSON.stringify(datos));
      return;
    }
    const { File, Paths } = await import('expo-file-system');
    const archivo = new File(Paths.cache, `${clave}.json`);
    await archivo.write(JSON.stringify(datos));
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
    const { File, Paths } = await import('expo-file-system');
    const archivo = new File(Paths.cache, `${clave}.json`);
    if (!archivo.exists) return null;
    return JSON.parse(await archivo.text()) as T;
  } catch {
    return null;
  }
}
