"""Operaciones de categorías y artículos."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import obtener_sesion
from ..models import Articulo, Categoria, MovimientoInventario, Usuario
from ..schemas import (
    ArticuloActualizar,
    ArticuloCrear,
    ArticuloRespuesta,
    CategoriaActualizar,
    CategoriaCrear,
    CategoriaRespuesta,
)
from ..security import exigir_roles

router = APIRouter(tags=["Inventario"])


@router.get("/api/categorias", response_model=list[CategoriaRespuesta])
def listar_categorias(
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador")),
) -> list[Categoria]:
    return list(sesion.scalars(select(Categoria).order_by(Categoria.nombre)).all())


@router.post("/api/categorias", response_model=CategoriaRespuesta, status_code=status.HTTP_201_CREATED)
def crear_categoria(
    datos: CategoriaCrear,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador")),
) -> Categoria:
    categoria = Categoria(**datos.model_dump())
    sesion.add(categoria)
    try:
        sesion.commit()
    except IntegrityError as error:
        sesion.rollback()
        raise HTTPException(status_code=409, detail="La categoría ya existe o no es válida.") from error
    sesion.refresh(categoria)
    return categoria


@router.patch("/api/categorias/{id_categoria}", response_model=CategoriaRespuesta)
def actualizar_categoria(
    id_categoria: int,
    datos: CategoriaActualizar,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador")),
) -> Categoria:
    categoria = sesion.get(Categoria, id_categoria)
    if categoria is None:
        raise HTTPException(status_code=404, detail="Categoría no encontrada.")
    for campo, valor in datos.model_dump(exclude_unset=True).items():
        setattr(categoria, campo, valor)
    try:
        sesion.commit()
    except IntegrityError as error:
        sesion.rollback()
        raise HTTPException(status_code=409, detail="La categoría ya existe o no es válida.") from error
    sesion.refresh(categoria)
    return categoria


@router.delete("/api/categorias/{id_categoria}", status_code=status.HTTP_204_NO_CONTENT)
def desactivar_categoria(
    id_categoria: int,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador")),
) -> None:
    """Desactiva una categoría sin romper artículos históricos."""

    categoria = sesion.get(Categoria, id_categoria)
    if categoria is None:
        raise HTTPException(status_code=404, detail="Categoría no encontrada.")
    categoria.activa = False
    sesion.commit()


@router.get("/api/articulos", response_model=list[ArticuloRespuesta])
def listar_articulos(
    buscar: str | None = Query(default=None, max_length=150),
    id_categoria: int | None = None,
    solo_activos: bool = True,
    limite: int = Query(default=50, ge=1, le=200),
    desplazamiento: int = Query(default=0, ge=0),
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> list[Articulo]:
    consulta = select(Articulo).order_by(Articulo.nombre)
    if solo_activos:
        consulta = consulta.where(Articulo.activo.is_(True))
    if id_categoria is not None:
        consulta = consulta.where(Articulo.id_categoria == id_categoria)
    if buscar:
        patron = f"%{buscar}%"
        consulta = consulta.where(or_(Articulo.nombre.ilike(patron), Articulo.codigo.ilike(patron)))
    consulta = consulta.limit(limite).offset(desplazamiento)
    return list(sesion.scalars(consulta).all())


@router.post("/api/articulos", response_model=ArticuloRespuesta, status_code=status.HTTP_201_CREATED)
def crear_articulo(
    datos: ArticuloCrear,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador")),
) -> Articulo:
    articulo = Articulo(**datos.model_dump())
    sesion.add(articulo)
    try:
        sesion.commit()
    except IntegrityError as error:
        sesion.rollback()
        detalle = str(error.orig)
        if "articulos_codigo_key" in detalle or 'codigo' in detalle and "duplicate" in detalle.lower():
            mensaje = "Ya existe un artículo con ese código. Usa un código diferente."
        elif "id_categoria" in detalle:
            mensaje = "La categoría indicada no existe. Selecciona una categoría válida."
        else:
            mensaje = "No fue posible registrar el artículo. Revisa los datos enviados."
        raise HTTPException(status_code=409, detail=mensaje) from error
    sesion.refresh(articulo)
    return articulo


@router.patch("/api/articulos/{id_articulo}", response_model=ArticuloRespuesta)
def actualizar_articulo(
    id_articulo: int,
    datos: ArticuloActualizar,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador")),
) -> Articulo:
    articulo = sesion.get(Articulo, id_articulo)
    if articulo is None:
        raise HTTPException(status_code=404, detail="Artículo no encontrado.")
    for campo, valor in datos.model_dump(exclude_unset=True).items():
        setattr(articulo, campo, valor)
    try:
        sesion.commit()
    except IntegrityError as error:
        sesion.rollback()
        detalle = str(error.orig)
        if "articulos_codigo_key" in detalle or 'codigo' in detalle and "duplicate" in detalle.lower():
            mensaje = "Ya existe un artículo con ese código. Usa un código diferente."
        elif "id_categoria" in detalle:
            mensaje = "La categoría indicada no existe. Selecciona una categoría válida."
        else:
            mensaje = "No fue posible actualizar el artículo. Revisa los datos enviados."
        raise HTTPException(status_code=409, detail=mensaje) from error
    sesion.refresh(articulo)
    return articulo


@router.delete("/api/articulos/{id_articulo}", status_code=status.HTTP_204_NO_CONTENT)
def desactivar_articulo(
    id_articulo: int,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador")),
) -> None:
    """Desactiva un artículo para conservar su historial de operaciones."""

    articulo = sesion.get(Articulo, id_articulo)
    if articulo is None:
        raise HTTPException(status_code=404, detail="Artículo no encontrado.")
    articulo.activo = False
    sesion.commit()


@router.get("/api/movimientos-inventario")
def listar_movimientos_inventario(
    id_articulo: int | None = None,
    limite: int = Query(default=100, ge=1, le=500),
    desplazamiento: int = Query(default=0, ge=0),
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador")),
) -> list[dict[str, object]]:
    consulta = (
        select(MovimientoInventario, Articulo.nombre, Usuario.nombre)
        .join(Articulo, MovimientoInventario.id_articulo == Articulo.id_articulo)
        .join(Usuario, MovimientoInventario.id_usuario == Usuario.id_usuario)
        .order_by(MovimientoInventario.fecha_movimiento.desc())
    )
    if id_articulo is not None:
        consulta = consulta.where(MovimientoInventario.id_articulo == id_articulo)
    consulta = consulta.limit(limite).offset(desplazamiento)
    resultado = []
    for movimiento, nombre_articulo, nombre_usuario in sesion.execute(consulta).all():
        resultado.append({
            "id_movimiento": movimiento.id_movimiento,
            "id_articulo": movimiento.id_articulo,
            "nombre_articulo": nombre_articulo,
            "tipo_movimiento": movimiento.tipo_movimiento,
            "cantidad": movimiento.cantidad,
            "descripcion": movimiento.descripcion,
            "fecha_movimiento": movimiento.fecha_movimiento,
            "usuario": nombre_usuario,
        })
    return resultado
