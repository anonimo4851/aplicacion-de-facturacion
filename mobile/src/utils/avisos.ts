import { Alert, Platform } from 'react-native';

type BotonAlerta = { text?: string; onPress?: () => void; style?: 'default' | 'cancel' | 'destructive' };

/**
 * En Expo Web, Alert.alert no muestra nada. Lo emulamos con los diálogos del navegador
 * para que los mensajes y confirmaciones funcionen igual que en el celular.
 */
export function instalarAvisosWeb() {
  if (Platform.OS !== 'web') return;
  Alert.alert = (titulo: string, mensaje?: string, botones?: BotonAlerta[]) => {
    const texto = [titulo, mensaje].filter(Boolean).join('\n\n');
    if (botones && botones.length > 1) {
      const accion = botones.find((b) => b.style === 'destructive') ?? botones.find((b) => b.style !== 'cancel');
      if (window.confirm(texto)) accion?.onPress?.();
      return;
    }
    window.alert(texto);
    botones?.[0]?.onPress?.();
  };
}
