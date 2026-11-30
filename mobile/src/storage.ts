import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/** Usa almacenamiento seguro en móvil y almacenamiento del navegador en Expo Web. */
export async function guardarSesion(clave: string, valor: string): Promise<void> {
  if (Platform.OS === 'web') {
    localStorage.setItem(clave, valor);
    return;
  }
  await SecureStore.setItemAsync(clave, valor);
}

export async function leerSesion(clave: string): Promise<string | null> {
  if (Platform.OS === 'web') return localStorage.getItem(clave);
  return SecureStore.getItemAsync(clave);
}

export async function eliminarSesion(clave: string): Promise<void> {
  if (Platform.OS === 'web') {
    localStorage.removeItem(clave);
    return;
  }
  await SecureStore.deleteItemAsync(clave);
}
