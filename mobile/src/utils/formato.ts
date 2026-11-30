export function soloNumeros(texto: string, permitirDecimales = false): string {
  if (permitirDecimales) return texto.replace(/[^0-9.,]/g, '');
  return texto.replace(/[^0-9]/g, '');
}

export function formatearMiles(texto: string, decimales = false): string {
  const limpio = texto.replace(/\./g, '').replace(',', '.');
  if (!limpio) return '';
  const numero = Number(limpio);
  if (Number.isNaN(numero)) return texto;
  return numero.toLocaleString('es-CO', {
    maximumFractionDigits: decimales ? 2 : 0,
    minimumFractionDigits: 0,
  });
}