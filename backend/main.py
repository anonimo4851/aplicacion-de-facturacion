"""Punto de entrada de la API de facturación."""

import time
from collections import defaultdict
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from .rate_limit import limiter

from .config import obtener_configuracion
from .database import comprobar_conexion
from .routes.catalogo import router as catalogo_router
from .routes.chat import router as chat_router
from .routes.clientes import router as clientes_router
from .routes.auth import router as auth_router
from .routes.configuracion import router as configuracion_router
from .routes.facturas import router as facturas_router
from .routes.reservas import router as reservas_router
from .routes.sugerencias import router as sugerencias_router
from .routes.usuarios import router as usuarios_router


configuracion = obtener_configuracion()
origenes = [origen.strip() for origen in configuracion.permitir_origenes.split(",")]


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Limita solicitudes por IP para proteger la API."""

    def __init__(self, app, max_requests: int = 120, window_seconds: int = 60):
        super().__init__(app)
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._requests: dict[str, list[float]] = defaultdict(list)

    async def dispatch(self, request: Request, call_next):
        ip = request.client.host if request.client else "desconocido"
        ahora = time.time()
        inicio_ventana = ahora - self.window_seconds
        solicitudes = [t for t in self._requests[ip] if t > inicio_ventana]
        if len(solicitudes) >= self.max_requests:
            return JSONResponse(
                status_code=429,
                content={"detail": "Demasiadas solicitudes. Intente de nuevo en unos segundos."},
            )
        solicitudes.append(ahora)
        self._requests[ip] = solicitudes
        # Evita que el diccionario crezca sin límite en servidores de larga duración.
        if len(self._requests) > 1024:
            for clave, marcas in list(self._requests.items()):
                if not marcas or marcas[-1] <= inicio_ventana:
                    self._requests.pop(clave, None)
        return await call_next(request)

app = FastAPI(
    title="API de facturación e inventario",
    description="API en español para operar sobre tablas existentes en NeonDB.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origenes,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.state.limiter = limiter
app.add_middleware(RateLimitMiddleware, max_requests=120, window_seconds=60)
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.include_router(clientes_router)
app.include_router(catalogo_router)
app.include_router(auth_router)
app.include_router(chat_router)
app.include_router(configuracion_router)
app.include_router(facturas_router)
app.include_router(reservas_router)
app.include_router(sugerencias_router)
app.include_router(usuarios_router)


@app.get("/", tags=["Sistema"])
def raiz() -> dict[str, str]:
    """Endpoint raíz para health checks básicos."""

    return {"estado": "correcto"}


@app.get("/health", tags=["Sistema"])
def health() -> dict[str, str]:
    """Endpoint de salud para Render/Railway y monitores externos."""

    return {"estado": "correcto"}


@app.get("/v1/models", tags=["Sistema"])
def modelos_compatibilidad() -> dict[str, object]:
    """Endpoint de compatibilidad para sondas que esperan formato OpenAI."""

    return {"object": "list", "data": []}


@app.get("/api/salud", tags=["Sistema"])
def consultar_salud() -> dict[str, str]:
    """Devuelve el estado de la API y de la conexión a NeonDB."""

    comprobar_conexion()
    return {"estado": "correcto", "base_de_datos": "conectada"}
