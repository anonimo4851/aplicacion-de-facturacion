#!/usr/bin/env bash
# Inicia el backend y la web de facturación en local.
# Uso:
#   chmod +x iniciar_local.sh
#   ./iniciar_local.sh

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

# Activar entorno virtual
if [ -f ".venv/bin/activate" ]; then
  source .venv/bin/activate
else
  echo "No se encontró .venv. Crea el entorno virtual primero."
  exit 1
fi

# Iniciar backend en segundo plano
echo "Iniciando backend en http://127.0.0.1:8000 ..."
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!

# Función para detener procesos al salir
cleanup() {
  echo ""
  echo "Deteniendo servicios..."
  kill "$BACKEND_PID" 2>/dev/null || true
  kill "$WEB_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

# Esperar a que el backend inicie
sleep 4

# Iniciar web
echo "Iniciando web en http://localhost:8081 ..."
cd "$ROOT_DIR/mobile"
npm run web &
WEB_PID=$!

# Esperar
wait "$WEB_PID"