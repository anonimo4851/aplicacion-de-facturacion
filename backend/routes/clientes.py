"""Operaciones de clientes."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import obtener_sesion
from ..models import Cliente
from ..schemas import ClienteActualizar, ClienteCrear, ClienteRespuesta
from ..security import exigir_roles
from ..models import Usuario

router = APIRouter(prefix="/api/clientes", tags=["Clientes"])


@router.get("", response_model=list[ClienteRespuesta])
def listar_clientes(
    buscar: str | None = Query(default=None, max_length=150),
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> list[Cliente]:
    consulta = select(Cliente).order_by(Cliente.nombre, Cliente.apellido)
    if buscar:
        patron = f"%{buscar}%"
        consulta = consulta.where(
            or_(
                Cliente.nombre.ilike(patron),
                Cliente.apellido.ilike(patron),
                Cliente.celular.ilike(patron),
                Cliente.correo.ilike(patron),
            )
        )
    return list(sesion.scalars(consulta).all())


@router.post("", response_model=ClienteRespuesta, status_code=status.HTTP_201_CREATED)
def crear_cliente(
    datos: ClienteCrear,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> Cliente:
    cliente = Cliente(**datos.model_dump())
    sesion.add(cliente)
    try:
        sesion.commit()
    except IntegrityError as error:
        sesion.rollback()
        raise HTTPException(status_code=409, detail="No fue posible registrar el cliente.") from error
    sesion.refresh(cliente)
    return cliente


@router.get("/{id_cliente}", response_model=ClienteRespuesta)
def obtener_cliente(
    id_cliente: int,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> Cliente:
    cliente = sesion.get(Cliente, id_cliente)
    if cliente is None:
        raise HTTPException(status_code=404, detail="Cliente no encontrado.")
    return cliente


@router.patch("/{id_cliente}", response_model=ClienteRespuesta)
def actualizar_cliente(
    id_cliente: int,
    datos: ClienteActualizar,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> Cliente:
    cliente = sesion.get(Cliente, id_cliente)
    if cliente is None:
        raise HTTPException(status_code=404, detail="Cliente no encontrado.")
    for campo, valor in datos.model_dump(exclude_unset=True).items():
        setattr(cliente, campo, valor)
    sesion.commit()
    sesion.refresh(cliente)
    return cliente


@router.delete("/{id_cliente}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar_cliente(
    id_cliente: int,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador")),
) -> None:
    cliente = sesion.get(Cliente, id_cliente)
    if cliente is None:
        raise HTTPException(status_code=404, detail="Cliente no encontrado.")
    try:
        sesion.delete(cliente)
        sesion.commit()
    except IntegrityError as error:
        sesion.rollback()
        raise HTTPException(
            status_code=409,
            detail="No se puede eliminar el cliente porque tiene operaciones relacionadas.",
        ) from error
