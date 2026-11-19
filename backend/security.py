"""Hashing de contraseñas y autenticación JWT."""

from datetime import UTC, datetime, timedelta

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .config import obtener_configuracion
from .database import obtener_sesion
from .models import Rol, Usuario

ALGORITMO = "HS256"
hash_contrasena = PasswordHash.recommended()
esquema_bearer = HTTPBearer(auto_error=False)


def verificar_contrasena(contrasena_plana: str, contrasena_hash: str) -> bool:
    """Comprueba una contraseña contra un hash Argon2."""

    return hash_contrasena.verify(contrasena_plana, contrasena_hash)


def generar_hash(contrasena: str) -> str:
    """Genera un hash Argon2 para almacenar en usuarios.contrasena."""

    return hash_contrasena.hash(contrasena)


def crear_token(id_usuario: int, rol: str) -> str:
    configuracion = obtener_configuracion()
    ahora = datetime.now(UTC)
    expiracion = ahora + timedelta(minutes=configuracion.jwt_expiracion_minutos)
    datos = {"sub": str(id_usuario), "rol": rol, "iat": ahora, "exp": expiracion}
    return jwt.encode(datos, configuracion.jwt_secret.get_secret_value(), algorithm=ALGORITMO)


def obtener_usuario_actual(
    credenciales: HTTPAuthorizationCredentials | None = Depends(esquema_bearer),
    sesion: Session = Depends(obtener_sesion),
) -> Usuario:
    """Valida el token y carga el usuario activo."""

    error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="La sesión no es válida o ha expirado.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credenciales is None:
        raise error
    try:
        configuracion = obtener_configuracion()
        datos = jwt.decode(
            credenciales.credentials,
            configuracion.jwt_secret.get_secret_value(),
            algorithms=[ALGORITMO],
        )
        id_usuario = int(datos["sub"])
    except (jwt.InvalidTokenError, KeyError, TypeError, ValueError) as exc:
        raise error from exc
    usuario = sesion.get(Usuario, id_usuario)
    if usuario is None or not usuario.activo:
        raise error
    return usuario


def exigir_roles(*roles_permitidos: str):
    """Crea una dependencia que exige uno de los roles indicados."""

    def dependencia(
        usuario: Usuario = Depends(obtener_usuario_actual),
        sesion: Session = Depends(obtener_sesion),
    ) -> Usuario:
        rol = sesion.scalar(select(Rol.nombre).where(Rol.id_rol == usuario.id_rol))
        if rol not in roles_permitidos:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No tiene permisos para esta operación.")
        return usuario

    return dependencia


def autenticar_usuario(identificador: str, contrasena: str, sesion: Session) -> Usuario | None:
    consulta = select(Usuario).where(
        Usuario.activo.is_(True),
        or_(Usuario.nombre_usuario == identificador, Usuario.correo == identificador),
    )
    usuario = sesion.scalar(consulta)
    if usuario is None or not verificar_contrasena(contrasena, usuario.contrasena):
        return None
    return usuario
