"""Esquemas Pydantic para los endpoints iniciales."""

from decimal import Decimal
from datetime import datetime

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class ClienteBase(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    apellido: str | None = Field(default=None, max_length=100)
    celular: str | None = Field(default=None, max_length=25)
    correo: str | None = Field(default=None, max_length=150)


class ClienteCrear(ClienteBase):
    pass


class ClienteActualizar(BaseModel):
    nombre: str | None = Field(default=None, min_length=1, max_length=100)
    apellido: str | None = Field(default=None, max_length=100)
    celular: str | None = Field(default=None, max_length=25)
    correo: str | None = Field(default=None, max_length=150)


class ClienteRespuesta(ClienteBase):
    model_config = ConfigDict(from_attributes=True)

    id_cliente: int
    fecha_registro: datetime


class CategoriaBase(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    descripcion: str | None = None
    activa: bool = True


class CategoriaCrear(CategoriaBase):
    pass


class CategoriaActualizar(BaseModel):
    nombre: str | None = Field(default=None, min_length=1, max_length=100)
    descripcion: str | None = None
    activa: bool | None = None


class CategoriaRespuesta(CategoriaBase):
    model_config = ConfigDict(from_attributes=True)

    id_categoria: int


class ArticuloBase(BaseModel):
    id_categoria: int | None = None
    codigo: str | None = Field(default=None, max_length=50)
    nombre: str = Field(min_length=1, max_length=150)
    descripcion: str | None = None
    precio_compra: Decimal = Field(ge=0, decimal_places=2, max_digits=14)
    precio_venta: Decimal = Field(ge=0, decimal_places=2, max_digits=14)
    existencia: int = Field(ge=0)
    activo: bool = True


class ArticuloCrear(ArticuloBase):
    pass


class ArticuloActualizar(BaseModel):
    id_categoria: int | None = None
    codigo: str | None = Field(default=None, max_length=50)
    nombre: str | None = Field(default=None, min_length=1, max_length=150)
    descripcion: str | None = None
    precio_compra: Decimal | None = Field(default=None, ge=0, decimal_places=2, max_digits=14)
    precio_venta: Decimal | None = Field(default=None, ge=0, decimal_places=2, max_digits=14)
    existencia: int | None = Field(default=None, ge=0)
    activo: bool | None = None


class ArticuloRespuesta(ArticuloBase):
    model_config = ConfigDict(from_attributes=True)

    id_articulo: int
    fecha_registro: datetime


class ClienteEnCompra(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    apellido: str | None = Field(default=None, max_length=100)
    celular: str | None = Field(default=None, max_length=25)
    correo: str | None = Field(default=None, max_length=150)


class DetalleFacturaCrear(BaseModel):
    id_articulo: int = Field(gt=0)
    cantidad: int = Field(gt=0)


class FacturaCrear(BaseModel):
    id_cliente: int | None = Field(default=None, gt=0)
    datos_cliente: ClienteEnCompra | None = None
    articulos: list[DetalleFacturaCrear] = Field(min_length=1)
    metodo_pago: Literal['efectivo', 'transferencia', 'tarjeta', 'otro']
    monto_pago: Decimal | None = Field(default=None, ge=0, decimal_places=2, max_digits=14)
    observaciones: str | None = None

    @model_validator(mode='after')
    def validar_cliente(self) -> 'FacturaCrear':
        if self.id_cliente is None and self.datos_cliente is None:
            raise ValueError('Selecciona un cliente o proporciona los datos para registrarlo.')
        return self


class DetalleFacturaRespuesta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_detalle: int
    id_articulo: int
    cantidad: int
    precio_unitario: Decimal
    subtotal: Decimal


class FacturaRespuesta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_factura: int
    numero_factura: str
    id_cliente: int | None
    id_usuario: int
    subtotal: Decimal
    total: Decimal
    total_abonado: Decimal
    saldo_pendiente: Decimal
    estado: str
    detalles: list[DetalleFacturaRespuesta]


class DetalleFacturaCompleto(BaseModel):
    id_detalle: int
    id_articulo: int
    nombre_articulo: str
    cantidad: int
    precio_unitario: Decimal
    subtotal: Decimal


class PagoFacturaRespuesta(BaseModel):
    id_pago: int
    monto: Decimal
    metodo_pago: str
    fecha_pago: datetime
    referencia: str | None


class FacturaDetalleRespuesta(BaseModel):
    id_factura: int
    numero_factura: str
    id_cliente: int | None
    nombre_cliente: str | None
    celular_cliente: str | None
    id_usuario: int
    fecha_emision: datetime
    subtotal: Decimal
    total: Decimal
    total_abonado: Decimal
    saldo_pendiente: Decimal
    estado: str
    observaciones: str | None
    detalles: list[DetalleFacturaCompleto]
    pagos: list[PagoFacturaRespuesta]


class ReservaCrear(BaseModel):
    id_cliente: int | None = Field(default=None, gt=0)
    datos_cliente: ClienteEnCompra | None = None
    articulos: list[DetalleFacturaCrear] = Field(min_length=1)
    abono_inicial: Decimal = Field(default=Decimal('0.00'), ge=0, decimal_places=2, max_digits=14)
    metodo_pago: Literal['efectivo', 'transferencia', 'tarjeta', 'otro'] | None = None
    observaciones: str | None = None

    @model_validator(mode='after')
    def validar_datos(self) -> 'ReservaCrear':
        if self.id_cliente is None and self.datos_cliente is None:
            raise ValueError('Selecciona un cliente o proporciona los datos para registrarlo.')
        if self.abono_inicial > 0 and self.metodo_pago is None:
            raise ValueError('Selecciona el método de pago del abono inicial.')
        return self


class AbonoCrear(BaseModel):
    monto: Decimal = Field(gt=0, decimal_places=2, max_digits=14)
    metodo_pago: Literal['efectivo', 'transferencia', 'tarjeta', 'otro']
    referencia: str | None = Field(default=None, max_length=100)
    observaciones: str | None = None


class DetalleReservaRespuesta(BaseModel):
    id_detalle_reserva: int
    id_articulo: int
    nombre_articulo: str
    cantidad: int
    precio_unitario: Decimal
    subtotal: Decimal


class ReservaDetalleRespuesta(BaseModel):
    id_reserva: int
    numero_reserva: str
    id_cliente: int
    nombre_cliente: str
    celular_cliente: str | None
    id_usuario: int
    fecha_reserva: datetime
    total: Decimal
    total_abonado: Decimal
    saldo_pendiente: Decimal
    estado: str
    observaciones: str | None
    detalles: list[DetalleReservaRespuesta]
    pagos: list[PagoFacturaRespuesta]


class ConfiguracionEstablecimientoBase(BaseModel):
    nombre_establecimiento: str = Field(min_length=1, max_length=150)
    identificacion: str | None = Field(default=None, max_length=50)
    telefono: str | None = Field(default=None, max_length=25)
    correo: str | None = Field(default=None, max_length=150)
    direccion: str | None = None
    ciudad: str | None = Field(default=None, max_length=100)
    pais: str | None = Field(default=None, max_length=100)
    moneda: str = Field(default="COP", min_length=1, max_length=10)


class ConfiguracionEstablecimientoActualizar(BaseModel):
    nombre_establecimiento: str | None = Field(default=None, min_length=1, max_length=150)
    identificacion: str | None = Field(default=None, max_length=50)
    telefono: str | None = Field(default=None, max_length=25)
    correo: str | None = Field(default=None, max_length=150)
    direccion: str | None = None
    ciudad: str | None = Field(default=None, max_length=100)
    pais: str | None = Field(default=None, max_length=100)
    moneda: str | None = Field(default=None, min_length=1, max_length=10)


class ConfiguracionEstablecimientoRespuesta(ConfiguracionEstablecimientoBase):
    model_config = ConfigDict(from_attributes=True)

    id_configuracion: int


class MensajeChatCrear(BaseModel):
    id_receptor: int = Field(gt=0)
    mensaje: str = Field(min_length=1, max_length=2000)


class MensajeChatRespuesta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_mensaje: int
    id_emisor: int
    nombre_emisor: str
    id_receptor: int
    nombre_receptor: str
    mensaje: str
    fecha_envio: datetime
    leido: bool


class SugerenciaCrear(BaseModel):
    titulo: str = Field(min_length=1, max_length=150)
    descripcion: str = Field(min_length=1)


class SugerenciaRespuesta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_sugerencia: int
    id_usuario: int
    nombre_usuario: str
    titulo: str
    descripcion: str
    estado: str
    fecha_creacion: datetime
