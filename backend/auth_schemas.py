"""Esquemas de autenticación."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class InicioSesion(BaseModel):
    identificador: str = Field(min_length=1, max_length=150)
    contrasena: str = Field(min_length=1, max_length=200)


class TokenRespuesta(BaseModel):
    access_token: str
    tipo_token: str = "bearer"
    id_usuario: int
    rol: str
    nombre: str


class UsuarioCrear(BaseModel):
    id_rol: int = Field(gt=0)
    nombre_usuario: str = Field(min_length=1, max_length=50)
    nombre: str = Field(min_length=1, max_length=100)
    apellido: str | None = Field(default=None, max_length=100)
    correo: str = Field(min_length=1, max_length=150)
    contrasena: str = Field(min_length=6, max_length=200)
    activo: bool = True


class UsuarioActualizar(BaseModel):
    id_rol: int | None = Field(default=None, gt=0)
    nombre_usuario: str | None = Field(default=None, min_length=1, max_length=50)
    nombre: str | None = Field(default=None, min_length=1, max_length=100)
    apellido: str | None = Field(default=None, max_length=100)
    correo: str | None = Field(default=None, min_length=1, max_length=150)
    contrasena: str | None = Field(default=None, min_length=6, max_length=200)
    activo: bool | None = None


class UsuarioRespuesta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_usuario: int
    id_rol: int
    rol: str
    nombre_usuario: str
    nombre: str
    apellido: str | None
    correo: str
    activo: bool
    fecha_registro: datetime


class RolRespuesta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_rol: int
    nombre: str
    descripcion: str | None
