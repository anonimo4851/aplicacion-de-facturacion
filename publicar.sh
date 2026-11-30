#!/usr/bin/env bash
# Script para publicar el backend y la web de facturación.
# Ejecutar desde la carpeta raíz del proyecto:
#   chmod +x publicar.sh
#   ./publicar.sh

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

echo "=== 1. Verificando repositorio Git ==="
if [ ! -d .git ]; then
  echo "No existe un repositorio Git en la raíz. Inicialízalo antes de publicar."
  exit 1
fi

echo "=== 2. Publicando backend (push a origin/main) ==="
git add backend requirements.txt .gitignore promp.txt 2>/dev/null || true
git commit -m "Actualización para despliegue" || echo "Sin cambios nuevos para commitear."
git push origin main

echo "=== 3. Compilando aplicación web ==="
cd "$ROOT_DIR/mobile"
npm install
npx expo export --platform web

echo "=== 4. Web compilada en mobile/dist ==="
echo "Sube la carpeta mobile/dist a Vercel, Netlify o tu hosting estático."
echo "Recuerda configurar EXPO_PUBLIC_API_URL con la URL pública del backend."

echo "=== Publicación preparada ==="
echo "Backend: desplegado por Render/Railway al hacer push."
echo "Web: archivos listos en mobile/dist."