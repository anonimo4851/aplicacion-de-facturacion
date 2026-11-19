"""Punto de entrada de la API de facturación."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from .config import obtener_configuracion
from .database import comprobar_conexion
from .routes.catalogo import router as catalogo_router
from .routes.clientes import router as clientes_router
from .routes.auth import router as auth_router
from .routes.configuracion import router as configuracion_router
from .routes.facturas import router as facturas_router
from .routes.reservas import router as reservas_router
from .routes.usuarios import router as usuarios_router


configuracion = obtener_configuracion()
origenes = [origen.strip() for origen in configuracion.permitir_origenes.split(",")]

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
app.add_middleware(GZipMiddleware, minimum_size=1000)

app.include_router(clientes_router)
app.include_router(catalogo_router)
app.include_router(auth_router)
app.include_router(configuracion_router)
app.include_router(facturas_router)
app.include_router(reservas_router)
app.include_router(usuarios_router)


@app.get("/api/salud", tags=["Sistema"])
def consultar_salud() -> dict[str, str]:
    """Devuelve el estado de la API y de la conexión a NeonDB."""

    comprobar_conexion()
    return {"estado": "correcto", "base_de_datos": "conectada"}
