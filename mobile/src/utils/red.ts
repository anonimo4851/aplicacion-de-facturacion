import * as Network from 'expo-network';

export async function estaEnLinea(): Promise<boolean> {
  try {
    const estado = await Network.getNetworkStateAsync();
    return Boolean(estado.isConnected && estado.isInternetReachable);
  } catch {
    return true;
  }
}