/**
 * Dirección del backend.
 * En web usa el mismo host del navegador. En móvil usa la IP LAN configurada.
 */
const urlWeb =
  typeof window !== 'undefined'
    ? `${window.location.protocol}//${window.location.hostname}:8000`
    : null;

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? urlWeb ?? 'http://192.168.20.10:8000';
