"""Creación de facturas con descuento transaccional de inventario."""

from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import exists, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import obtener_sesion
from ..models import Articulo, Categoria, Cliente, DetalleFactura, Factura, MovimientoInventario, Pago, Usuario
from ..schemas import AbonoCrear, FacturaCrear, FacturaDetalleRespuesta, FacturaRespuesta
from ..security import exigir_roles
from ..services.correo import correo_configurado, enviar_correo

router = APIRouter(prefix="/api/facturas", tags=["Facturación"])


def _resumen_factura(
    factura: Factura,
    sesion: Session,
    pagos: list[Pago] | None = None,
    detalles: list[DetalleFactura] | None = None,
) -> dict[str, object]:
    if pagos is None:
        pagos = list(sesion.scalars(select(Pago).where(Pago.id_factura == factura.id_factura)).all())
    if detalles is None:
        detalles = list(sesion.scalars(select(DetalleFactura).where(DetalleFactura.id_factura == factura.id_factura)).all())
    total_abonado = sum((pago.monto for pago in pagos), Decimal("0.00"))
    return {
        "id_factura": factura.id_factura,
        "numero_factura": factura.numero_factura,
        "id_cliente": factura.id_cliente,
        "id_usuario": factura.id_usuario,
        "subtotal": factura.subtotal,
        "total": factura.total,
        "total_abonado": total_abonado,
        "saldo_pendiente": factura.total - total_abonado,
        "estado": factura.estado,
        "detalles": [
            {"id_detalle": detalle.id_detalle, "id_articulo": detalle.id_articulo, "cantidad": detalle.cantidad, "precio_unitario": detalle.precio_unitario, "subtotal": detalle.subtotal}
            for detalle in detalles
        ],
    }


def _detalle_factura(factura: Factura, sesion: Session) -> dict[str, object]:
    """Construye el comprobante y calcula el saldo sin columnas adicionales."""

    cliente = sesion.get(Cliente, factura.id_cliente) if factura.id_cliente else None
    detalles = sesion.execute(
        select(DetalleFactura, Articulo.nombre)
        .join(Articulo, DetalleFactura.id_articulo == Articulo.id_articulo)
        .where(DetalleFactura.id_factura == factura.id_factura)
        .order_by(DetalleFactura.id_detalle)
    ).all()
    pagos = sesion.scalars(select(Pago).where(Pago.id_factura == factura.id_factura).order_by(Pago.fecha_pago)).all()
    total_abonado = sum((pago.monto for pago in pagos), Decimal("0.00"))
    return {
        "id_factura": factura.id_factura,
        "numero_factura": factura.numero_factura,
        "id_cliente": factura.id_cliente,
        "nombre_cliente": f"{cliente.nombre} {cliente.apellido or ''}".strip() if cliente else None,
        "celular_cliente": cliente.celular if cliente else None,
        "id_usuario": factura.id_usuario,
        "fecha_emision": factura.fecha_emision,
        "subtotal": factura.subtotal,
        "total": factura.total,
        "total_abonado": total_abonado,
        "saldo_pendiente": factura.total - total_abonado,
        "estado": factura.estado,
        "observaciones": factura.observaciones,
        "detalles": [
            {"id_detalle": detalle.id_detalle, "id_articulo": detalle.id_articulo, "nombre_articulo": nombre, "cantidad": detalle.cantidad, "precio_unitario": detalle.precio_unitario, "subtotal": detalle.subtotal}
            for detalle, nombre in detalles
        ],
        "pagos": [{"id_pago": pago.id_pago, "monto": pago.monto, "metodo_pago": pago.metodo_pago, "fecha_pago": pago.fecha_pago, "referencia": pago.referencia} for pago in pagos],
    }


@router.get("/{id_factura}", response_model=FacturaDetalleRespuesta)
def obtener_detalle_factura(
    id_factura: int,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> dict[str, object]:
    factura = sesion.get(Factura, id_factura)
    if factura is None:
        raise HTTPException(status_code=404, detail="Factura no encontrada.")
    return _detalle_factura(factura, sesion)


@router.post("/{id_factura}/abonos", response_model=FacturaDetalleRespuesta)
def registrar_abono_factura(
    id_factura: int,
    datos: AbonoCrear,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> dict[str, object]:
    """Registra un abono sobre una venta fiada y actualiza su estado."""

    factura = sesion.scalar(select(Factura).where(Factura.id_factura == id_factura).with_for_update())
    if factura is None:
        raise HTTPException(status_code=404, detail="Factura no encontrada.")
    if factura.estado == "anulada":
        raise HTTPException(status_code=409, detail="No se pueden registrar abonos en una factura anulada.")
    pagos = sesion.scalars(select(Pago).where(Pago.id_factura == id_factura)).all()
    total_abonado = sum((pago.monto for pago in pagos), Decimal("0.00"))
    saldo_pendiente = factura.total - total_abonado
    if saldo_pendiente <= 0:
        raise HTTPException(status_code=409, detail="La factura ya está completamente pagada.")
    if datos.monto > saldo_pendiente:
        raise HTTPException(status_code=422, detail="El abono no puede superar el saldo pendiente.")
    sesion.add(Pago(
        id_factura=id_factura,
        id_usuario=usuario.id_usuario,
        monto=datos.monto,
        metodo_pago=datos.metodo_pago,
        referencia=datos.referencia,
        observaciones=datos.observaciones,
    ))
    factura.estado = "pagada" if datos.monto == saldo_pendiente else "pendiente"
    sesion.commit()
    sesion.refresh(factura)
    return _detalle_factura(factura, sesion)


@router.delete("/{id_factura}", status_code=status.HTTP_204_NO_CONTENT)
def anular_factura(
    id_factura: int,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador")),
) -> None:
    """Anula una factura y revierte su salida de inventario.

    No se borra físicamente porque la factura puede tener pagos y notificaciones
    relacionadas. El estado ``anulada`` conserva la trazabilidad de la operación.
    """

    factura = sesion.scalar(select(Factura).where(Factura.id_factura == id_factura).with_for_update())
    if factura is None:
        raise HTTPException(status_code=404, detail="Factura no encontrada.")
    if factura.estado == "anulada":
        raise HTTPException(status_code=409, detail="La factura ya está anulada.")
    detalles = sesion.scalars(select(DetalleFactura).where(DetalleFactura.id_factura == id_factura)).all()
    for detalle in detalles:
        articulo = sesion.scalar(select(Articulo).where(Articulo.id_articulo == detalle.id_articulo).with_for_update())
        if articulo is not None:
            articulo.existencia += detalle.cantidad
            sesion.add(MovimientoInventario(id_articulo=articulo.id_articulo, id_usuario=usuario.id_usuario, tipo_movimiento="devolucion", cantidad=detalle.cantidad, descripcion=f"Anulación {factura.numero_factura}"))
    factura.estado = "anulada"
    sesion.commit()


@router.get("", response_model=list[FacturaRespuesta])
def listar_facturas(
    numero_factura: str | None = Query(default=None, max_length=50),
    cliente: str | None = Query(default=None, max_length=150),
    fecha_desde: date | None = None,
    fecha_hasta: date | None = None,
    monto_minimo: Decimal | None = Query(default=None, ge=0),
    monto_maximo: Decimal | None = Query(default=None, ge=0),
    metodo_pago: str | None = Query(default=None, max_length=30),
    estado: str | None = Query(default=None, max_length=30),
    id_usuario: int | None = Query(default=None, gt=0),
    categoria: str | None = Query(default=None, max_length=100),
    sin_categoria: bool = False,
    limite: int = Query(default=50, ge=1, le=200),
    desplazamiento: int = Query(default=0, ge=0),
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> list[dict[str, object]]:
    consulta = select(Factura).order_by(Factura.fecha_emision.desc())
    if numero_factura:
        consulta = consulta.where(Factura.numero_factura.ilike(f"%{numero_factura}%"))
    if cliente:
        patron = f"%{cliente}%"
        consulta = consulta.join(Cliente, Factura.id_cliente == Cliente.id_cliente).where(
            or_(Cliente.nombre.ilike(patron), Cliente.apellido.ilike(patron), Cliente.correo.ilike(patron), Cliente.celular.ilike(patron))
        )
    if fecha_desde:
        consulta = consulta.where(Factura.fecha_emision >= datetime.combine(fecha_desde, time.min))
    if fecha_hasta:
        consulta = consulta.where(Factura.fecha_emision < datetime.combine(fecha_hasta + timedelta(days=1), time.min))
    if monto_minimo is not None:
        consulta = consulta.where(Factura.total >= monto_minimo)
    if monto_maximo is not None:
        consulta = consulta.where(Factura.total <= monto_maximo)
    if estado:
        consulta = consulta.where(Factura.estado == estado)
    if id_usuario is not None:
        consulta = consulta.where(Factura.id_usuario == id_usuario)
    if metodo_pago:
        consulta = consulta.where(exists(select(Pago.id_pago).where(Pago.id_factura == Factura.id_factura, Pago.metodo_pago == metodo_pago)))
    if sin_categoria:
        consulta = consulta.where(
            exists(
                select(DetalleFactura.id_detalle)
                .join(Articulo, DetalleFactura.id_articulo == Articulo.id_articulo)
                .where(DetalleFactura.id_factura == Factura.id_factura, Articulo.id_categoria.is_(None))
            )
        )
    elif categoria:
        consulta = consulta.where(
            exists(
                select(DetalleFactura.id_detalle)
                .join(Articulo, DetalleFactura.id_articulo == Articulo.id_articulo)
                .join(Categoria, Articulo.id_categoria == Categoria.id_categoria)
                .where(DetalleFactura.id_factura == Factura.id_factura, Categoria.nombre.ilike(f"%{categoria}%"))
            )
        )
    consulta = consulta.limit(limite).offset(desplazamiento)
    facturas = list(sesion.scalars(consulta).unique().all())
    if not facturas:
        return []
    ids = [factura.id_factura for factura in facturas]
    pagos_por_factura: dict[int, list[Pago]] = {factura_id: [] for factura_id in ids}
    for pago in sesion.scalars(select(Pago).where(Pago.id_factura.in_(ids))).all():
        pagos_por_factura.setdefault(pago.id_factura, []).append(pago)
    detalles_por_factura: dict[int, list[DetalleFactura]] = {factura_id: [] for factura_id in ids}
    for detalle in sesion.scalars(select(DetalleFactura).where(DetalleFactura.id_factura.in_(ids))).all():
        detalles_por_factura.setdefault(detalle.id_factura, []).append(detalle)
    return [
        _resumen_factura(
            factura,
            sesion,
            pagos=pagos_por_factura.get(factura.id_factura, []),
            detalles=detalles_por_factura.get(factura.id_factura, []),
        )
        for factura in facturas
    ]


@router.post("", response_model=FacturaRespuesta, status_code=status.HTTP_201_CREATED)
def crear_factura(
    datos: FacturaCrear,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> dict[str, object]:
    if len({item.id_articulo for item in datos.articulos}) != len(datos.articulos):
        raise HTTPException(status_code=422, detail="No repitas artículos; ajusta la cantidad en una sola línea.")

    try:
        cliente = None
        if datos.id_cliente is not None:
            cliente = sesion.get(Cliente, datos.id_cliente)
            if cliente is None:
                raise HTTPException(status_code=404, detail="El cliente seleccionado no existe.")
        elif datos.datos_cliente is not None:
            datos_cliente = datos.datos_cliente
            filtros = []
            if datos_cliente.correo:
                filtros.append(Cliente.correo == datos_cliente.correo)
            if datos_cliente.celular:
                filtros.append(Cliente.celular == datos_cliente.celular)
            if filtros:
                cliente = sesion.scalar(select(Cliente).where(or_(*filtros)).limit(1))
            if cliente is None:
                cliente = Cliente(**datos_cliente.model_dump())
                sesion.add(cliente)
                sesion.flush()

        subtotal = Decimal("0.00")
        detalles: list[tuple[Articulo, int, Decimal, Decimal]] = []
        for item in datos.articulos:
            articulo = sesion.scalar(select(Articulo).where(Articulo.id_articulo == item.id_articulo).with_for_update())
            if articulo is None or not articulo.activo:
                raise HTTPException(status_code=404, detail=f"El artículo {item.id_articulo} no existe o está inactivo.")
            if articulo.existencia < item.cantidad:
                raise HTTPException(status_code=409, detail=f"Existencia insuficiente para {articulo.nombre}.")
            valor = articulo.precio_venta * item.cantidad
            subtotal += valor
            detalles.append((articulo, item.cantidad, articulo.precio_venta, valor))

        monto_pago = datos.monto_pago if datos.monto_pago is not None else subtotal
        if monto_pago > subtotal:
            raise HTTPException(status_code=422, detail="El pago no puede superar el total de la factura.")
        estado = "pagada" if monto_pago == subtotal else "pendiente"
        factura = Factura(
            numero_factura=f"F-{datetime.now(UTC):%Y%m%d%H%M%S}-{uuid4().hex[:6].upper()}",
            id_cliente=cliente.id_cliente if cliente else None,
            id_usuario=usuario.id_usuario,
            subtotal=subtotal,
            total=subtotal,
            estado=estado,
            observaciones=datos.observaciones,
        )
        sesion.add(factura)
        sesion.flush()
        for articulo, cantidad, precio, valor in detalles:
            sesion.add(DetalleFactura(id_factura=factura.id_factura, id_articulo=articulo.id_articulo, cantidad=cantidad, precio_unitario=precio, subtotal=valor))
            articulo.existencia -= cantidad
            sesion.add(MovimientoInventario(id_articulo=articulo.id_articulo, id_usuario=usuario.id_usuario, tipo_movimiento="venta", cantidad=cantidad, descripcion=f"Venta {factura.numero_factura}"))
        if monto_pago > 0:
            sesion.add(Pago(id_factura=factura.id_factura, id_usuario=usuario.id_usuario, monto=monto_pago, metodo_pago=datos.metodo_pago))
        sesion.commit()
        sesion.refresh(factura)
        return _resumen_factura(factura, sesion)
    except HTTPException:
        sesion.rollback()
        raise
    except IntegrityError as error:
        sesion.rollback()
        raise HTTPException(status_code=409, detail="No fue posible guardar la factura por una restricción de la base de datos.") from error


@router.post("/{id_factura}/correo", status_code=status.HTTP_200_OK)
def enviar_factura_por_correo(
    id_factura: int,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> dict[str, str]:
    """Envía el comprobante de una factura al correo del cliente."""

    factura = sesion.get(Factura, id_factura)
    if factura is None:
        raise HTTPException(status_code=404, detail="Factura no encontrada.")
    detalle = _detalle_factura(factura, sesion)
    cliente = sesion.get(Cliente, factura.id_cliente) if factura.id_cliente else None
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
    <h2>Comprobante de venta</h2>
    <p><strong>Número:</strong> {detalle['numero_factura']}</p>
    <p><strong>Cliente:</strong> {detalle['nombre_cliente'] or 'Venta sin cliente'}</p>
    <p><strong>Fecha:</strong> {detalle['fecha_emision']}</p>
    <table border="1" cellpadding="6" cellspacing="0">
      <thead><tr><th>Artículo</th><th>Cantidad</th><th>Precio unitario</th><th>Subtotal</th></tr></thead>
      <tbody>{lineas_html}</tbody>
    </table>
    <p><strong>Total:</strong> ${detalle['total']:,.0f}</p>
    <p><strong>Estado:</strong> {detalle['estado']}</p>
    """
    texto = (
        f"Comprobante de venta {detalle['numero_factura']}\n"
        f"Cliente: {detalle['nombre_cliente'] or 'Venta sin cliente'}\n"
        f"Total: ${detalle['total']:,.0f}\n"
        f"Estado: {detalle['estado']}\n"
    )
    try:
        enviar_correo(cliente.correo, f"Comprobante {detalle['numero_factura']}", html, texto)
    except Exception as error:
        raise HTTPException(status_code=502, detail=f"No fue posible enviar el correo: {error}") from error
    return {"estado": "enviado", "destinatario": cliente.correo}
