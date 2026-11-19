"""Administración de usuarios por parte del administrador."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..auth_schemas import RolRespuesta, UsuarioActualizar, UsuarioCrear, UsuarioRespuesta
from ..database import obtener_sesion
from ..models import Rol, Usuario
from ..security import exigir_roles, generar_hash

router = APIRouter(prefix="/api/usuarios", tags=["Usuarios"])


def _respuesta_usuario(usuario: Usuario, sesion: Session) -> dict[str, object]:
    rol = sesion.scalar(select(Rol.nombre).where(Rol.id_rol == usuario.id_rol))
    return {
        "id_usuario": usuario.id_usuario,
        "id_rol": usuario.id_rol,
        "rol": rol or "",
        "nombre_usuario": usuario.nombre_usuario,
        "nombre": usuario.nombre,
        "apellido": usuario.apellido,
        "correo": usuario.correo,
        "activo": usuario.activo,
        "fecha_registro": usuario.fecha_registro,
    }


@router.get("/roles", response_model=list[RolRespuesta])
def listar_roles(
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador")),
) -> list[Rol]:
    return list(sesion.scalars(select(Rol).order_by(Rol.nombre)).all())


@router.get("", response_model=list[UsuarioRespuesta])
def listar_usuarios(
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador")),
) -> list[dict[str, object]]:
    usuarios = sesion.scalars(select(Usuario).order_by(Usuario.nombre, Usuario.apellido)).all()
    return [_respuesta_usuario(item, sesion) for item in usuarios]


@router.post("", response_model=UsuarioRespuesta, status_code=status.HTTP_201_CREATED)
def crear_usuario(
    datos: UsuarioCrear,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador")),
) -> dict[str, object]:
    rol = sesion.get(Rol, datos.id_rol)
    if rol is None:
        raise HTTPException(status_code=404, detail="El rol indicado no existe.")
    nuevo = Usuario(
        id_rol=datos.id_rol,
        nombre_usuario=datos.nombre_usuario,
        nombre=datos.nombre,
        apellido=datos.apellido,
        correo=datos.correo,
        contrasena=generar_hash(datos.contrasena),
        activo=datos.activo,
    )
    sesion.add(nuevo)
    try:
        sesion.commit()
    except IntegrityError as error:
        sesion.rollback()
        raise HTTPException(status_code=409, detail="El usuario o correo ya existe.") from error
    sesion.refresh(nuevo)
    return _respuesta_usuario(nuevo, sesion)


@router.patch("/{id_usuario}", response_model=UsuarioRespuesta)
def actualizar_usuario(
    id_usuario: int,
    datos: UsuarioActualizar,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador")),
) -> dict[str, object]:
    actual = sesion.get(Usuario, id_usuario)
    if actual is None:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")
    if datos.id_rol is not None:
        if sesion.get(Rol, datos.id_rol) is None:
            raise HTTPException(status_code=404, detail="El rol indicado no existe.")
        actual.id_rol = datos.id_rol
    if datos.nombre_usuario is not None:
        actual.nombre_usuario = datos.nombre_usuario
    if datos.nombre is not None:
        actual.nombre = datos.nombre
    if datos.apellido is not None:
        actual.apellido = datos.apellido
    if datos.correo is not None:
        actual.correo = datos.correo
    if datos.contrasena is not None:
        actual.contrasena = generar_hash(datos.contrasena)
    if datos.activo is not None:
        actual.activo = datos.activo
    try:
        sesion.commit()
    except IntegrityError as error:
        sesion.rollback()
        raise HTTPException(status_code=409, detail="El usuario o correo ya existe.") from error
    sesion.refresh(actual)
    return _respuesta_usuario(actual, sesion)


@router.delete("/{id_usuario}", status_code=status.HTTP_204_NO_CONTENT)
def desactivar_usuario(
    id_usuario: int,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador")),
) -> None:
    actual = sesion.get(Usuario, id_usuario)
    if actual is None:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")
    actual.activo = False
    sesion.commit()