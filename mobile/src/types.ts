export type Rol = 'administrador' | 'cajero';

export type Sesion = {
  access_token: string;
  tipo_token: string;
  id_usuario: number;
  rol: Rol;
  nombre: string;
};

export type RootStackParamList = {
  Inicio: undefined;
  Articulos: undefined;
  Clientes: undefined;
  Configuracion: undefined;
  MovimientosInventario: undefined;
  Usuarios: undefined;
  Factura: undefined;
  Facturas: undefined;
  FacturaDetalle: { idFactura: number };
  Reservas: undefined;
  ReservaDetalle: { idReserva: number };
  Modulo: { titulo: string; descripcion: string };
};

export type Articulo = {
  id_articulo: number;
  id_categoria: number | null;
  codigo: string | null;
  nombre: string;
  descripcion: string | null;
  precio_compra: string;
  precio_venta: string;
  existencia: number;
  activo: boolean;
};

export type Categoria = {
  id_categoria: number;
  nombre: string;
  descripcion: string | null;
  activa: boolean;
};

export type Cliente = {
  id_cliente: number;
  nombre: string;
  apellido: string | null;
  celular: string | null;
  correo: string | null;
};

export type Factura = {
  id_factura: number;
  numero_factura: string;
  id_cliente: number | null;
  id_usuario: number;
  subtotal: string;
  total: string;
  total_abonado: string;
  saldo_pendiente: string;
  estado: string;
  detalles: { id_detalle: number; id_articulo: number; cantidad: number; precio_unitario: string; subtotal: string }[];
};

export type FacturaDetalle = Omit<Factura, 'detalles'> & {
  nombre_cliente: string | null;
  celular_cliente: string | null;
  fecha_emision: string;
  observaciones: string | null;
  total_abonado: string;
  saldo_pendiente: string;
  detalles: { id_detalle: number; id_articulo: number; nombre_articulo: string; cantidad: number; precio_unitario: string; subtotal: string }[];
  pagos: { id_pago: number; monto: string; metodo_pago: string; fecha_pago: string; referencia: string | null }[];
};

export type Reserva = {
  id_reserva: number;
  numero_reserva: string;
  id_cliente: number;
  nombre_cliente: string;
  total: string;
  total_abonado: string;
  saldo_pendiente: string;
  estado: string;
  detalles: { id_detalle_reserva: number; nombre_articulo: string; cantidad: number; subtotal: string }[];
};

export type UsuarioAdmin = {
  id_usuario: number;
  id_rol: number;
  rol: string;
  nombre_usuario: string;
  nombre: string;
  apellido: string | null;
  correo: string;
  activo: boolean;
};

export type ConfiguracionEstablecimiento = {
  id_configuracion: number;
  nombre_establecimiento: string;
  identificacion: string | null;
  telefono: string | null;
  correo: string | null;
  direccion: string | null;
  ciudad: string | null;
  pais: string | null;
  moneda: string;
};

export type ReservaDetalle = Omit<Reserva, 'detalles'> & {
  celular_cliente: string | null;
  id_usuario: number;
  fecha_reserva: string;
  observaciones: string | null;
  detalles: { id_detalle_reserva: number; id_articulo: number; nombre_articulo: string; cantidad: number; precio_unitario: string; subtotal: string }[];
  pagos: { id_pago: number; monto: string; metodo_pago: string; fecha_pago: string; referencia: string | null }[];
};
