"""Inicio y consulta de sesión."""

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..auth_schemas import InicioSesion, TokenRespuesta
from ..database import obtener_sesion
from ..models import Rol, Usuario
from ..rate_limit import limiter
from ..security import autenticar_usuario, crear_token, obtener_usuario_actual

router = APIRouter(prefix="/api/autenticacion", tags=["Autenticación"])


@router.post("/iniciar-sesion", response_model=TokenRespuesta)
@limiter.limit("5/minute")
def iniciar_sesion(request: Request, datos: InicioSesion, sesion: Session = Depends(obtener_sesion)) -> TokenRespuesta:
    usuario = autenticar_usuario(datos.identificador, datos.contrasena, sesion)
    if usuario is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuario o contraseña incorrectos.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    rol = sesion.scalar(select(Rol.nombre).where(Rol.id_rol == usuario.id_rol))
    if rol is None:
        raise HTTPException(status_code=500, detail="El usuario no tiene un rol válido configurado.")
    return TokenRespuesta(
        access_token=crear_token(usuario.id_usuario, rol),
        id_usuario=usuario.id_usuario,
        rol=rol,
        nombre=usuario.nombre,
    )


@router.get("/yo")
def consultar_sesion(
    usuario: Usuario = Depends(obtener_usuario_actual),
    sesion: Session = Depends(obtener_sesion),
) -> dict[str, object]:
    rol = sesion.scalar(select(Rol.nombre).where(Rol.id_rol == usuario.id_rol))
    if rol is None:
        raise HTTPException(status_code=500, detail="El usuario no tiene un rol válido configurado.")
    return {
        "id_usuario": usuario.id_usuario,
        "nombre_usuario": usuario.nombre_usuario,
        "nombre": usuario.nombre,
        "apellido": usuario.apellido,
        "correo": usuario.correo,
        "id_rol": usuario.id_rol,
        "rol": rol,
    }
