"""Buzón de sugerencias."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import obtener_sesion
from ..models import Rol, Sugerencia, Usuario
from ..schemas import SugerenciaCrear, SugerenciaRespuesta
from ..security import exigir_roles

router = APIRouter(prefix="/api/sugerencias", tags=["Sugerencias"])

ESTADOS_VALIDOS = {"pendiente", "revisada", "implementada", "descartada"}


def _respuesta(sugerencia: Sugerencia, sesion: Session) -> dict[str, object]:
    usuario = sesion.get(Usuario, sugerencia.id_usuario)
    return {
        "id_sugerencia": sugerencia.id_sugerencia,
        "id_usuario": sugerencia.id_usuario,
        "nombre_usuario": f"{usuario.nombre} {usuario.apellido or ''}".strip() if usuario else "",
        "titulo": sugerencia.titulo,
        "descripcion": sugerencia.descripcion,
        "estado": sugerencia.estado,
        "fecha_creacion": sugerencia.fecha_creacion,
    }


@router.get("", response_model=list[SugerenciaRespuesta])
def listar_sugerencias(
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> list[dict[str, object]]:
    consulta = select(Sugerencia).order_by(Sugerencia.fecha_creacion.desc())
    # Los cajeros solo ven las suyas; el administrador ve todas.
    nombre_rol = sesion.scalar(select(Rol.nombre).where(Rol.id_rol == usuario.id_rol))
    if nombre_rol != "administrador":
        consulta = consulta.where(Sugerencia.id_usuario == usuario.id_usuario)
    sugerencias = sesion.scalars(consulta).all()
    return [_respuesta(s, sesion) for s in sugerencias]


@router.post("", response_model=SugerenciaRespuesta, status_code=status.HTTP_201_CREATED)
def crear_sugerencia(
    datos: SugerenciaCrear,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> dict[str, object]:
    sugerencia = Sugerencia(id_usuario=usuario.id_usuario, titulo=datos.titulo, descripcion=datos.descripcion)
    sesion.add(sugerencia)
    sesion.commit()
    sesion.refresh(sugerencia)
    return _respuesta(sugerencia, sesion)


@router.patch("/{id_sugerencia}/estado", response_model=SugerenciaRespuesta)
def actualizar_estado_sugerencia(
    id_sugerencia: int,
    estado: str,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> dict[str, object]:
    if estado not in ESTADOS_VALIDOS:
        raise HTTPException(status_code=422, detail=f"Estado no válido. Usa: {', '.join(sorted(ESTADOS_VALIDOS))}.")
    sugerencia = sesion.get(Sugerencia, id_sugerencia)
    if sugerencia is None:
        raise HTTPException(status_code=404, detail="Sugerencia no encontrada.")
    nombre_rol = sesion.scalar(select(Rol.nombre).where(Rol.id_rol == usuario.id_rol))
    propio = sugerencia.id_usuario == usuario.id_usuario
    # El administrador gestiona cualquier sugerencia; el autor solo puede descartar la suya.
    if nombre_rol != "administrador" and not (propio and estado == "descartada"):
        raise HTTPException(status_code=403, detail="Solo puede descartar sus propias sugerencias.")
    if sugerencia.estado in {"implementada", "descartada"} and estado != sugerencia.estado:
        raise HTTPException(status_code=409, detail="La sugerencia ya está cerrada y no puede cambiar de estado.")
    sugerencia.estado = estado
    sesion.commit()
    sesion.refresh(sugerencia)
    return _respuesta(sugerencia, sesion)
