"""Reservas y abonos con control transaccional de inventario."""

from datetime import UTC, datetime
from decimal import Decimal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import exists, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import obtener_sesion
from ..models import Articulo, Categoria, Cliente, DetalleReserva, MovimientoInventario, Pago, Reserva, Usuario
from ..schemas import AbonoCrear, ReservaCrear, ReservaDetalleRespuesta
from ..security import exigir_roles
from ..services.correo import correo_configurado, enviar_correo

router = APIRouter(prefix="/api/reservas", tags=["Reservas"])


def _detalle_reserva(
    reserva: Reserva,
    sesion: Session,
    cliente: Cliente | None = None,
    detalles: list[tuple[DetalleReserva, str]] | None = None,
    pagos: list[Pago] | None = None,
) -> dict[str, object]:
    if cliente is None:
        cliente = sesion.get(Cliente, reserva.id_cliente)
    if detalles is None:
        detalles = sesion.execute(
            select(DetalleReserva, Articulo.nombre)
            .join(Articulo, DetalleReserva.id_articulo == Articulo.id_articulo)
            .where(DetalleReserva.id_reserva == reserva.id_reserva)
            .order_by(DetalleReserva.id_detalle_reserva)
        ).all()
    if pagos is None:
        pagos = list(sesion.scalars(select(Pago).where(Pago.id_reserva == reserva.id_reserva).order_by(Pago.fecha_pago)).all())
    else:
        pagos = sorted(pagos, key=lambda pago: pago.fecha_pago)
    return {
        "id_reserva": reserva.id_reserva, "numero_reserva": reserva.numero_reserva, "id_cliente": reserva.id_cliente,
        "nombre_cliente": f"{cliente.nombre} {cliente.apellido or ''}".strip(), "celular_cliente": cliente.celular, "id_usuario": reserva.id_usuario,
        "fecha_reserva": reserva.fecha_reserva, "total": reserva.total, "total_abonado": reserva.total_abonado,
        "saldo_pendiente": reserva.saldo_pendiente, "estado": reserva.estado, "observaciones": reserva.observaciones,
        "detalles": [{"id_detalle_reserva": detalle.id_detalle_reserva, "id_articulo": detalle.id_articulo, "nombre_articulo": nombre, "cantidad": detalle.cantidad, "precio_unitario": detalle.precio_unitario, "subtotal": detalle.subtotal} for detalle, nombre in detalles],
        "pagos": [{"id_pago": pago.id_pago, "monto": pago.monto, "metodo_pago": pago.metodo_pago, "fecha_pago": pago.fecha_pago, "referencia": pago.referencia} for pago in pagos],
    }


@router.get("", response_model=list[ReservaDetalleRespuesta])
def listar_reservas(
    estado: str | None = Query(default=None, max_length=30),
    cliente: str | None = Query(default=None, max_length=150),
    categoria: str | None = Query(default=None, max_length=100),
    sin_categoria: bool = False,
    limite: int = Query(default=50, ge=1, le=200),
    desplazamiento: int = Query(default=0, ge=0),
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> list[dict[str, object]]:
    consulta = select(Reserva).order_by(Reserva.fecha_reserva.desc())
    if estado:
        consulta = consulta.where(Reserva.estado == estado)
    if cliente:
        patron = f"%{cliente}%"
        consulta = consulta.join(Cliente, Reserva.id_cliente == Cliente.id_cliente).where(or_(Cliente.nombre.ilike(patron), Cliente.apellido.ilike(patron), Cliente.correo.ilike(patron), Cliente.celular.ilike(patron)))
    if sin_categoria:
        consulta = consulta.where(
            exists(
                select(DetalleReserva.id_detalle_reserva)
                .join(Articulo, DetalleReserva.id_articulo == Articulo.id_articulo)
                .where(DetalleReserva.id_reserva == Reserva.id_reserva, Articulo.id_categoria.is_(None))
            )
        )
    elif categoria:
        consulta = consulta.where(
            exists(
                select(DetalleReserva.id_detalle_reserva)
                .join(Articulo, DetalleReserva.id_articulo == Articulo.id_articulo)
                .join(Categoria, Articulo.id_categoria == Categoria.id_categoria)
                .where(DetalleReserva.id_reserva == Reserva.id_reserva, Categoria.nombre.ilike(f"%{categoria}%"))
            )
        )
    consulta = consulta.limit(limite).offset(desplazamiento)
    reservas = list(sesion.scalars(consulta).unique().all())
    if not reservas:
        return []
    ids = [reserva.id_reserva for reserva in reservas]
    clientes_por_id = {reserva.id_cliente: sesion.get(Cliente, reserva.id_cliente) for reserva in reservas}
    detalles_por_reserva: dict[int, list[tuple[DetalleReserva, str]]] = {reserva_id: [] for reserva_id in ids}
    for detalle, nombre in sesion.execute(
        select(DetalleReserva, Articulo.nombre)
        .join(Articulo, DetalleReserva.id_articulo == Articulo.id_articulo)
        .where(DetalleReserva.id_reserva.in_(ids))
        .order_by(DetalleReserva.id_detalle_reserva)
    ).all():
        detalles_por_reserva.setdefault(detalle.id_reserva, []).append((detalle, nombre))
    pagos_por_reserva: dict[int, list[Pago]] = {reserva_id: [] for reserva_id in ids}
    for pago in sesion.scalars(select(Pago).where(Pago.id_reserva.in_(ids))).all():
        pagos_por_reserva.setdefault(pago.id_reserva, []).append(pago)
    return [
        _detalle_reserva(
            reserva,
            sesion,
            cliente=clientes_por_id.get(reserva.id_cliente),
            detalles=detalles_por_reserva.get(reserva.id_reserva, []),
            pagos=pagos_por_reserva.get(reserva.id_reserva, []),
        )
        for reserva in reservas
    ]


@router.get("/{id_reserva}", response_model=ReservaDetalleRespuesta)
def obtener_reserva(id_reserva: int, sesion: Session = Depends(obtener_sesion), usuario: Usuario = Depends(exigir_roles("administrador", "cajero"))) -> dict[str, object]:
    reserva = sesion.get(Reserva, id_reserva)
    if reserva is None:
        raise HTTPException(status_code=404, detail="Reserva no encontrada.")
    return _detalle_reserva(reserva, sesion)


@router.post("", response_model=ReservaDetalleRespuesta, status_code=status.HTTP_201_CREATED)
def crear_reserva(datos: ReservaCrear, sesion: Session = Depends(obtener_sesion), usuario: Usuario = Depends(exigir_roles("administrador", "cajero"))) -> dict[str, object]:
    if len({item.id_articulo for item in datos.articulos}) != len(datos.articulos):
        raise HTTPException(status_code=422, detail="No repitas artículos en la reserva.")
    try:
        cliente = None
        if datos.id_cliente:
            cliente = sesion.get(Cliente, datos.id_cliente)
            if cliente is None: raise HTTPException(status_code=404, detail="El cliente seleccionado no existe.")
        else:
            dc = datos.datos_cliente
            filtros = []
            if dc and dc.correo: filtros.append(Cliente.correo == dc.correo)
            if dc and dc.celular: filtros.append(Cliente.celular == dc.celular)
            cliente = sesion.scalar(select(Cliente).where(or_(*filtros)).limit(1)) if filtros else None
            if cliente is None:
                cliente = Cliente(**dc.model_dump())
                sesion.add(cliente); sesion.flush()
        total = Decimal('0.00'); detalles = []
        for item in datos.articulos:
            articulo = sesion.scalar(select(Articulo).where(Articulo.id_articulo == item.id_articulo).with_for_update())
            if articulo is None or not articulo.activo: raise HTTPException(status_code=404, detail=f"El artículo {item.id_articulo} no existe o está inactivo.")
            if articulo.existencia < item.cantidad: raise HTTPException(status_code=409, detail=f"Existencia insuficiente para {articulo.nombre}.")
            subtotal = articulo.precio_venta * item.cantidad; total += subtotal; detalles.append((articulo, item.cantidad, articulo.precio_venta, subtotal))
        if datos.abono_inicial > total: raise HTTPException(status_code=422, detail="El abono no puede superar el total de la reserva.")
        saldo = total - datos.abono_inicial
        estado = 'pagada' if saldo == 0 else ('abonada' if datos.abono_inicial > 0 else 'pendiente')
        reserva = Reserva(numero_reserva=f"R-{datetime.now(UTC):%Y%m%d%H%M%S}-{uuid4().hex[:6].upper()}", id_cliente=cliente.id_cliente, id_usuario=usuario.id_usuario, total=total, total_abonado=datos.abono_inicial, saldo_pendiente=saldo, estado=estado, observaciones=datos.observaciones)
        sesion.add(reserva); sesion.flush()
        for articulo, cantidad, precio, subtotal in detalles:
            sesion.add(DetalleReserva(id_reserva=reserva.id_reserva, id_articulo=articulo.id_articulo, cantidad=cantidad, precio_unitario=precio, subtotal=subtotal))
            articulo.existencia -= cantidad
            sesion.add(MovimientoInventario(id_articulo=articulo.id_articulo, id_usuario=usuario.id_usuario, tipo_movimiento='salida', cantidad=cantidad, descripcion=f"Reserva {reserva.numero_reserva}"))
        if datos.abono_inicial > 0:
            sesion.add(Pago(id_reserva=reserva.id_reserva, id_usuario=usuario.id_usuario, monto=datos.abono_inicial, metodo_pago=datos.metodo_pago))
        sesion.commit(); sesion.refresh(reserva)
        return _detalle_reserva(reserva, sesion)
    except HTTPException:
        sesion.rollback(); raise
    except IntegrityError as error:
        sesion.rollback(); raise HTTPException(status_code=409, detail="No fue posible guardar la reserva.") from error


@router.post("/{id_reserva}/abonos", response_model=ReservaDetalleRespuesta)
def registrar_abono(id_reserva: int, datos: AbonoCrear, sesion: Session = Depends(obtener_sesion), usuario: Usuario = Depends(exigir_roles("administrador", "cajero"))) -> dict[str, object]:
    reserva = sesion.scalar(select(Reserva).where(Reserva.id_reserva == id_reserva).with_for_update())
    if reserva is None: raise HTTPException(status_code=404, detail="Reserva no encontrada.")
    if reserva.estado == 'cancelada': raise HTTPException(status_code=409, detail="No se pueden registrar abonos en una reserva cancelada.")
    if datos.monto > reserva.saldo_pendiente: raise HTTPException(status_code=422, detail="El abono no puede superar el saldo pendiente.")
    reserva.total_abonado += datos.monto; reserva.saldo_pendiente -= datos.monto; reserva.estado = 'pagada' if reserva.saldo_pendiente == 0 else 'abonada'
    sesion.add(Pago(id_reserva=id_reserva, id_usuario=usuario.id_usuario, monto=datos.monto, metodo_pago=datos.metodo_pago, referencia=datos.referencia, observaciones=datos.observaciones))
    sesion.commit(); sesion.refresh(reserva)
    return _detalle_reserva(reserva, sesion)


@router.delete("/{id_reserva}", status_code=status.HTTP_204_NO_CONTENT)
def cancelar_reserva(
    id_reserva: int,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> None:
    """Cancela una reserva, devuelve inventario y conserva el historial."""

    reserva = sesion.scalar(select(Reserva).where(Reserva.id_reserva == id_reserva).with_for_update())
    if reserva is None:
        raise HTTPException(status_code=404, detail="Reserva no encontrada.")
    if reserva.estado == "cancelada":
        raise HTTPException(status_code=409, detail="La reserva ya está cancelada.")
    detalles = sesion.scalars(select(DetalleReserva).where(DetalleReserva.id_reserva == id_reserva)).all()
    for detalle in detalles:
        articulo = sesion.scalar(select(Articulo).where(Articulo.id_articulo == detalle.id_articulo).with_for_update())
        if articulo is not None:
            articulo.existencia += detalle.cantidad
            sesion.add(MovimientoInventario(id_articulo=articulo.id_articulo, id_usuario=usuario.id_usuario, tipo_movimiento="devolucion", cantidad=detalle.cantidad, descripcion=f"Cancelación {reserva.numero_reserva}"))
    reserva.estado = "cancelada"
    sesion.commit()


@router.post("/{id_reserva}/correo", status_code=status.HTTP_200_OK)
def enviar_reserva_por_correo(
    id_reserva: int,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> dict[str, str]:
    """Envía el comprobante de una reserva al correo del cliente."""

    reserva = sesion.get(Reserva, id_reserva)
    if reserva is None:
        raise HTTPException(status_code=404, detail="Reserva no encontrada.")
    detalle = _detalle_reserva(reserva, sesion)
    cliente = sesion.get(Cliente, reserva.id_cliente)
    if cliente is None or not cliente.correo:
        raise HTTPException(status_code=422, detail="El cliente no tiene un correo electrónico registrado.")
    if not correo_configurado():
        raise HTTPException(status_code=503, detail="El correo no está configurado en el backend.")

    lineas_html = "".join(
        f"<tr><td>{item['nombre_articulo']}</td><td>{item['cantidad']}</td>"
        f"<td>${item['precio_unitario']:,.0f}</td><td>${item['subtotal']:,.0f}</td></tr>"
        for item in detalle["detalles"]
    )
    html = f"""
    <h2>Comprobante de reserva</h2>
    <p><strong>Número:</strong> {detalle['numero_reserva']}</p>
    <p><strong>Cliente:</strong> {detalle['nombre_cliente']}</p>
    <p><strong>Fecha:</strong> {detalle['fecha_reserva']}</p>
    <table border="1" cellpadding="6" cellspacing="0">
      <thead><tr><th>Artículo</th><th>Cantidad</th><th>Precio unitario</th><th>Subtotal</th></tr></thead>
      <tbody>{lineas_html}</tbody>
    </table>
    <p><strong>Total:</strong> ${detalle['total']:,.0f}</p>
    <p><strong>Abonado:</strong> ${detalle['total_abonado']:,.0f}</p>
    <p><strong>Saldo pendiente:</strong> ${detalle['saldo_pendiente']:,.0f}</p>
    <p><strong>Estado:</strong> {detalle['estado']}</p>
    """
    texto = (
        f"Comprobante de reserva {detalle['numero_reserva']}\n"
        f"Cliente: {detalle['nombre_cliente']}\n"
        f"Total: ${detalle['total']:,.0f}\n"
        f"Saldo pendiente: ${detalle['saldo_pendiente']:,.0f}\n"
        f"Estado: {detalle['estado']}\n"
    )
    try:
        enviar_correo(cliente.correo, f"Comprobante {detalle['numero_reserva']}", html, texto)
    except Exception as error:
        raise HTTPException(status_code=502, detail=f"No fue posible enviar el correo: {error}") from error
    return {"estado": "enviado", "destinatario": cliente.correo}
