"""Conexión de solo aplicación a PostgreSQL/NeonDB.

Este módulo no crea ni modifica la estructura de la base de datos.
"""

from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from .config import obtener_configuracion


def obtener_motor() -> Engine:
    """Construye el motor SQLAlchemy usando DATABASE_URL."""

    configuracion = obtener_configuracion()
    return create_engine(
        configuracion.database_url.get_secret_value(),
        pool_pre_ping=True,
        future=True,
    )


motor = obtener_motor()
SesionLocal = sessionmaker(bind=motor, autoflush=False, autocommit=False)


def obtener_sesion() -> Generator[Session, None, None]:
    """Entrega una sesión y la cierra al finalizar la solicitud."""

    sesion = SesionLocal()
    try:
        yield sesion
    finally:
        sesion.close()


def comprobar_conexion() -> bool:
    """Comprueba la conexión sin consultar ni modificar tablas de negocio."""

    with motor.connect() as conexion:
        conexion.execute(text("SELECT 1"))
    return True
