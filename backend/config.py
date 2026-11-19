"""Configuración del backend mediante variables de entorno."""

from functools import lru_cache

from pydantic import SecretStr, ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict


class Configuracion(BaseSettings):
    """Valores necesarios para ejecutar el backend localmente."""

    database_url: SecretStr
    jwt_secret: SecretStr
    jwt_expiracion_minutos: int = 480
    entorno: str = "desarrollo"
    permitir_origenes: str = "http://localhost:8081,http://127.0.0.1:8081,http://localhost:19006,http://127.0.0.1:19006"
    correo_remitente: str | None = None
    smtp_host: str | None = None
    smtp_puerto: int = 587
    smtp_usuario: str | None = None
    smtp_contrasena: SecretStr | None = None
    smtp_usar_tls: bool = True

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )


@lru_cache
def obtener_configuracion() -> Configuracion:
    """Carga la configuración una sola vez por proceso."""

    try:
        return Configuracion()
    except ValidationError as error:
        raise RuntimeError(
            "Falta DATABASE_URL. Copia backend/.env.example como .env y "
            "configura allí la conexión de NeonDB."
        ) from error
