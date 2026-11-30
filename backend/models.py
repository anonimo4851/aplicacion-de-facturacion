"""Modelos SQLAlchemy que representan tablas ya existentes en NeonDB.

Estos modelos solo describen la estructura. El proyecto no usa
``Base.metadata.create_all()`` ni migraciones automáticas.
"""

from datetime import datetime
from decimal import Decimal

from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Integer, Numeric, String, Text, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    """Clase base descriptiva para los modelos existentes."""


class Rol(Base):
    __tablename__ = "roles"

    id_rol: Mapped[int] = mapped_column(Integer, primary_key=True)
    nombre: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    descripcion: Mapped[str | None] = mapped_column(Text)


class Usuario(Base):
    __tablename__ = "usuarios"

    id_usuario: Mapped[int] = mapped_column(Integer, primary_key=True)
    id_rol: Mapped[int] = mapped_column(ForeignKey("roles.id_rol"), nullable=False)
    nombre_usuario: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    nombre: Mapped[str] = mapped_column(String(100), nullable=False)
    apellido: Mapped[str | None] = mapped_column(String(100))
    correo: Mapped[str] = mapped_column(String(150), unique=True, nullable=False)
    contrasena: Mapped[str] = mapped_column(String(255), nullable=False)
    activo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    fecha_registro: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())


class Cliente(Base):
    __tablename__ = "clientes"

    id_cliente: Mapped[int] = mapped_column(Integer, primary_key=True)
    nombre: Mapped[str] = mapped_column(String(100), nullable=False)
    apellido: Mapped[str | None] = mapped_column(String(100))
    edad: Mapped[int | None] = mapped_column(Integer)
    celular: Mapped[str | None] = mapped_column(String(25))
    correo: Mapped[str | None] = mapped_column(String(150))
    fecha_registro: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())


class Categoria(Base):
    __tablename__ = "categorias"

    id_categoria: Mapped[int] = mapped_column(Integer, primary_key=True)
    nombre: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    descripcion: Mapped[str | None] = mapped_column(Text)
    activa: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class Articulo(Base):
    __tablename__ = "articulos"

    id_articulo: Mapped[int] = mapped_column(Integer, primary_key=True)
    id_categoria: Mapped[int | None] = mapped_column(ForeignKey("categorias.id_categoria"))
    codigo: Mapped[str | None] = mapped_column(String(50), unique=True)
    nombre: Mapped[str] = mapped_column(String(150), nullable=False)
    descripcion: Mapped[str | None] = mapped_column(Text)
    precio_compra: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    precio_venta: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    existencia: Mapped[int] = mapped_column(Integer, nullable=False)
    activo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    fecha_registro: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())


class Factura(Base):
    __tablename__ = "facturas"

    id_factura: Mapped[int] = mapped_column(Integer, primary_key=True)
    numero_factura: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    id_cliente: Mapped[int | None] = mapped_column(ForeignKey("clientes.id_cliente"))
    id_usuario: Mapped[int] = mapped_column(ForeignKey("usuarios.id_usuario"), nullable=False)
    fecha_emision: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    subtotal: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    total: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    estado: Mapped[str] = mapped_column(String(30), nullable=False)
    observaciones: Mapped[str | None] = mapped_column(Text)
    detalles: Mapped[list["DetalleFactura"]] = relationship(
        "DetalleFactura", back_populates="factura", cascade="all, delete-orphan"
    )


class DetalleFactura(Base):
    __tablename__ = "detalles_factura"

    id_detalle: Mapped[int] = mapped_column(Integer, primary_key=True)
    id_factura: Mapped[int] = mapped_column(ForeignKey("facturas.id_factura", ondelete="CASCADE"), nullable=False)
    id_articulo: Mapped[int] = mapped_column(ForeignKey("articulos.id_articulo"), nullable=False)
    cantidad: Mapped[int] = mapped_column(Integer, nullable=False)
    precio_unitario: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    subtotal: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    factura: Mapped[Factura] = relationship("Factura", back_populates="detalles")


class Reserva(Base):
    __tablename__ = "reservas"

    id_reserva: Mapped[int] = mapped_column(Integer, primary_key=True)
    numero_reserva: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    id_cliente: Mapped[int] = mapped_column(ForeignKey("clientes.id_cliente"), nullable=False)
    id_usuario: Mapped[int] = mapped_column(ForeignKey("usuarios.id_usuario"), nullable=False)
    fecha_reserva: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    total: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    total_abonado: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    saldo_pendiente: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    estado: Mapped[str] = mapped_column(String(30), nullable=False)
    observaciones: Mapped[str | None] = mapped_column(Text)


class DetalleReserva(Base):
    __tablename__ = "detalles_reserva"

    id_detalle_reserva: Mapped[int] = mapped_column(Integer, primary_key=True)
    id_reserva: Mapped[int] = mapped_column(ForeignKey("reservas.id_reserva", ondelete="CASCADE"), nullable=False)
    id_articulo: Mapped[int] = mapped_column(ForeignKey("articulos.id_articulo"), nullable=False)
    cantidad: Mapped[int] = mapped_column(Integer, nullable=False)
    precio_unitario: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    subtotal: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)


class Pago(Base):
    __tablename__ = "pagos"
    __table_args__ = (
        CheckConstraint(
            "(id_factura IS NOT NULL AND id_reserva IS NULL) OR "
            "(id_factura IS NULL AND id_reserva IS NOT NULL)",
            name="pago_asociado_a_una_operacion",
        ),
    )

    id_pago: Mapped[int] = mapped_column(Integer, primary_key=True)
    id_factura: Mapped[int | None] = mapped_column(ForeignKey("facturas.id_factura"))
    id_reserva: Mapped[int | None] = mapped_column(ForeignKey("reservas.id_reserva"))
    id_usuario: Mapped[int] = mapped_column(ForeignKey("usuarios.id_usuario"), nullable=False)
    monto: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    metodo_pago: Mapped[str] = mapped_column(String(30), nullable=False)
    fecha_pago: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    referencia: Mapped[str | None] = mapped_column(String(100))
    observaciones: Mapped[str | None] = mapped_column(Text)


class MovimientoInventario(Base):
    __tablename__ = "movimientos_inventario"

    id_movimiento: Mapped[int] = mapped_column(Integer, primary_key=True)
    id_articulo: Mapped[int] = mapped_column(ForeignKey("articulos.id_articulo"), nullable=False)
    id_usuario: Mapped[int] = mapped_column(ForeignKey("usuarios.id_usuario"), nullable=False)
    tipo_movimiento: Mapped[str] = mapped_column(String(30), nullable=False)
    cantidad: Mapped[int] = mapped_column(Integer, nullable=False)
    descripcion: Mapped[str | None] = mapped_column(Text)
    fecha_movimiento: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())


class RegistroNotificacion(Base):
    __tablename__ = "registros_notificaciones"

    id_notificacion: Mapped[int] = mapped_column(Integer, primary_key=True)
    id_cliente: Mapped[int | None] = mapped_column(ForeignKey("clientes.id_cliente"))
    id_factura: Mapped[int | None] = mapped_column(ForeignKey("facturas.id_factura"))
    id_reserva: Mapped[int | None] = mapped_column(ForeignKey("reservas.id_reserva"))
    tipo: Mapped[str] = mapped_column(String(30), nullable=False)
    destinatario: Mapped[str | None] = mapped_column(String(150))
    mensaje: Mapped[str | None] = mapped_column(Text)
    estado: Mapped[str] = mapped_column(String(30), nullable=False)
    fecha_registro: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())


class MensajeChat(Base):
    __tablename__ = "mensajes_chat"

    id_mensaje: Mapped[int] = mapped_column(Integer, primary_key=True)
    id_emisor: Mapped[int] = mapped_column(ForeignKey("usuarios.id_usuario"), nullable=False)
    id_receptor: Mapped[int] = mapped_column(ForeignKey("usuarios.id_usuario"), nullable=False)
    mensaje: Mapped[str] = mapped_column(Text, nullable=False)
    fecha_envio: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    leido: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)


class Sugerencia(Base):
    __tablename__ = "sugerencias"

    id_sugerencia: Mapped[int] = mapped_column(Integer, primary_key=True)
    id_usuario: Mapped[int] = mapped_column(ForeignKey("usuarios.id_usuario"), nullable=False)
    titulo: Mapped[str] = mapped_column(String(150), nullable=False)
    descripcion: Mapped[str] = mapped_column(Text, nullable=False)
    estado: Mapped[str] = mapped_column(String(30), nullable=False, default="pendiente")
    fecha_creacion: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())


class ConfiguracionEstablecimiento(Base):
    __tablename__ = "configuracion_establecimiento"

    id_configuracion: Mapped[int] = mapped_column(Integer, primary_key=True)
    nombre_establecimiento: Mapped[str] = mapped_column(String(150), nullable=False)
    identificacion: Mapped[str | None] = mapped_column(String(50))
    telefono: Mapped[str | None] = mapped_column(String(25))
    correo: Mapped[str | None] = mapped_column(String(150))
    direccion: Mapped[str | None] = mapped_column(Text)
    ciudad: Mapped[str | None] = mapped_column(String(100))
    pais: Mapped[str | None] = mapped_column(String(100), default="Colombia")
    moneda: Mapped[str] = mapped_column(String(10), nullable=False)
