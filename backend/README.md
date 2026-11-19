# Backend

## Configuración local

1. Copia `.env.example` como `.env`.
2. Reemplaza `DATABASE_URL` con la cadena de conexión de NeonDB.
3. Ejecuta desde la raíz del proyecto:

```bash
source .venv/bin/activate
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

La documentación estará disponible en <http://127.0.0.1:8000/docs>.

## Primer usuario

La aplicación no crea usuarios automáticamente. Genera un hash sin mostrar la
contraseña en pantalla:

```bash
python -m backend.generar_hash
```

Después inserta manualmente el usuario en NeonDB usando el hash obtenido y el
`id_rol` correspondiente. Para el rol administrador, consulta primero:

```sql
SELECT id_rol FROM roles WHERE nombre = 'administrador';
```

No guardes contraseñas en texto plano.

El inicio de sesión acepta `nombre_usuario` o `correo` en
`/api/autenticacion/iniciar-sesion` y devuelve un token JWT. Las rutas de datos
exigen ese token y validan el rol en el backend.

## Regla de estructura

El backend no ejecuta `Base.metadata.create_all()`, migraciones ni instrucciones
de creación o modificación de tablas. Las tablas y columnas deben existir
previamente en NeonDB.
