"""Configuración del establecimiento."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import obtener_sesion
from ..models import ConfiguracionEstablecimiento, Usuario
from ..schemas import (
    ConfiguracionEstablecimientoActualizar,
    ConfiguracionEstablecimientoRespuesta,
)
from ..security import exigir_roles

router = APIRouter(prefix="/api/configuracion", tags=["Configuración"])


@router.get("", response_model=ConfiguracionEstablecimientoRespuesta)
def obtener_configuracion_establecimiento(
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> ConfiguracionEstablecimiento:
    configuracion = sesion.scalar(select(ConfiguracionEstablecimiento).limit(1))
    if configuracion is None:
        raise HTTPException(status_code=404, detail="La configuración del establecimiento no existe. Debe crearse manualmente en NeonDB.")
    return configuracion


@router.patch("", response_model=ConfiguracionEstablecimientoRespuesta)
def actualizar_configuracion_establecimiento(
    datos: ConfiguracionEstablecimientoActualizar,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador")),
) -> ConfiguracionEstablecimiento:
    configuracion = sesion.scalar(select(ConfiguracionEstablecimiento).limit(1))
    if configuracion is None:
        raise HTTPException(status_code=404, detail="La configuración del establecimiento no existe. Debe crearse manualmente en NeonDB.")
    for campo, valor in datos.model_dump(exclude_unset=True).items():
        setattr(configuracion, campo, valor)
    sesion.commit()
    sesion.refresh(configuracion)
    return configuracion