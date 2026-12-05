Esta aplicacion fue hecha por gusto y satisfaccion personal, si sienten que le falta algo a la aplicacion diganmelo por issues, puede que tarde un poco en responder pero es porque solo respondo de noche o madrugada :)
# Documentación: aplicación de facturación, inventario y reservas

Aplicación de punto de venta (POS) para una mueblería o comercio: facturas, fiados, reservas, abonos, inventario, clientes, comprobantes y administración de usuarios.

> Esta documentación está pensada para que **cualquier persona o empresa** pueda instalar, personalizar y operar la aplicación sin depender del autor original.

---

## 1. Qué hace la aplicación

- Registra **facturas** de contado o fiadas, con uno o varios artículos, y descuenta el inventario de forma transaccional.
- Permite **anular facturas** devolviendo el inventario.
- Registra **abonos** sobre facturas fiadas, con historial de pagos y saldo pendiente.
- Crea **reservas** con abono inicial, saldo pendiente, abonos posteriores y cancelación (con devolución de inventario).
- Genera **comprobantes**: PDF para imprimir/compartir, mensaje preparado para **WhatsApp personal** (`wa.me`) y **correo por SMTP** enviado desde el backend.
- Administra **inventario**: artículos, categorías, existencias, alertas de stock bajo e historial de movimientos.
- Administra **clientes** y **usuarios con roles** (administrador / cajero).
- Incluye **chat interno** entre usuarios y un **buzón de sugerencias**.
- Funciona en **web** (Expo Web) y en **Android/iOS** (Expo Go o APK).
- Tiene **tema claro/oscuro**, animaciones, diseño adaptable a celular/tablet/escritorio, **modo offline básico** (caché de artículos y clientes), exportación **CSV** y barras de búsqueda.

---

## 2. Arquitectura

```
┌─────────────────────┐        HTTPS/JSON        ┌──────────────────────┐        SQL        ┌──────────────────┐
│ App (React Native / │ ───────────────────────► │ Backend (FastAPI +   │ ────────────────► │ Base de datos     │
│ Expo, web o móvil)  │ ◄─────────────────────── │ SQLAlchemy + JWT)    │ ◄──────────────── │ PostgreSQL/NeonDB │
└─────────────────────┘                          └──────────────────────┘                   └──────────────────┘
```

- La app **nunca** se conecta directamente a la base de datos ni guarda sus credenciales.
- El backend valida roles, cálculos y transacciones.
- La estructura de la base de datos la crea el administrador manualmente con SQL (ver sección 4); la aplicación solo opera sobre tablas existentes.

---

## 3. Funcionalidades por módulo

### Autenticación y roles
- Inicio de sesión con **nombre de usuario o correo** y contraseña (hash Argon2).
- Sesión con **JWT** (expiración configurable, 8 horas por defecto), guardada con SecureStore (móvil) o localStorage (web).
- Roles:
  - **administrador**: todo.
  - **cajero**: facturas, reservas, abonos, clientes, consulta de artículos, chat y sugerencias; sin administración de usuarios ni configuración.

### Artículos e inventario
- Crear, editar, buscar y **eliminar** artículos (solo si no tienen facturas/reservas asociadas).
- Activar/desactivar artículos.
- Categorías: crear, editar y eliminar (los artículos quedan sin categoría).
- **Código automático con sentido**: sigla de la categoría + consecutivo (ej. `SOM-0001`, `COL-0003`).
- Filtros por nombre, código y categoría; opción **Sin categoría** y **Limpiar**.
- Alertas de **stock bajo** (existencia ≤ 5) y agotado.
- Historial de movimientos de inventario.

### Clientes
- Registro, consulta, edición y eliminación (administrador).
- Búsqueda por nombre, apellido, celular o correo.

### Facturación
- Selección de cliente existente o registro de uno nuevo en el mismo formulario.
- Carrito con cantidades controladas contra la existencia.
- Ventas de **contado** o **fiadas** (con abono inicial y método de pago).
- Cálculos en el backend; descuento de inventario transaccional.
- Filtros: número, cliente, estado, rango de montos, rango de fechas, método de pago y categoría.
- Anulación con devolución de inventario.
- Registro de abonos y saldo pendiente.

### Reservas
- Cliente existente o nuevo, artículos, cantidades, abono inicial y saldo calculado.
- Abonos posteriores y cancelación con devolución de inventario.
- Estados: pendiente, abonada, pagada, cancelada.
- Filtros por cliente, estado y categoría.

### Comprobantes y notificaciones
- **PDF**: en web abre la ventana de impresión; en móvil genera el archivo y lo comparte.
- **WhatsApp personal**: abre `https://wa.me/...` con el mensaje preparado; el envío lo confirma el usuario.
- **Correo**: el backend envía el comprobante vía SMTP (requiere configuración).

### Administración
- Usuarios: crear, editar, desactivar y asignar rol.
- Configuración del establecimiento: nombre, identificación, teléfono, correo, dirección, ciudad, país y moneda.
- Chat interno entre usuarios (con contador de no leídos y marcado de leídos).
- Buzón de sugerencias con estados (pendiente, revisada, implementada, descartada) e historial.

### Extras técnicos
- Tema claro/oscuro persistido.
- Diseño adaptable (menú lateral deslizable en celular).
- Rate limiting (120 peticiones/min por IP; login 5/min).
- Endpoints de salud: `/`, `/health`, `/api/salud`, `/v1/models`.
- Compresión GZip y CORS configurable.

---

## 4. Base de datos

### 4.1. Crear la estructura
Ejecuta **`sql_completo.sql`** en el editor SQL de Neon (o cualquier PostgreSQL). Ese archivo contiene:

1. Todas las tablas, relaciones y restricciones.
2. Inserción inicial de `configuracion_establecimiento` (ajústala a tu empresa).
3. Roles básicos (`administrador`, `cajero`).
4. Tablas de chat y sugerencias.
5. Una consulta final de verificación.

> La aplicación **no** crea ni modifica tablas. Si falta una tabla o columna, la app mostrará un error de base de datos: significa que hay que corregir el esquema manualmente.

### 4.2. Crear el primer usuario administrador
1. Genera el hash de la contraseña:
   ```bash
   source .venv/bin/activate
   python -m backend.generar_hash
   ```
2. Inserta el usuario en Neon:
   ```sql
   INSERT INTO usuarios (id_rol, nombre_usuario, nombre, apellido, correo, contrasena, activo)
   SELECT id_rol, 'admin', 'Administrador', 'Principal', 'admin@miempresa.com',
          'PEGA_AQUI_EL_HASH', TRUE
   FROM roles WHERE nombre = 'administrador';
   ```

### 4.3. Configuración del establecimiento
La app espera **una fila** en `configuracion_establecimiento`. Si no existe, `/api/configuracion` responde 404 y la interfaz usa el nombre por defecto:

```sql
INSERT INTO configuracion_establecimiento
  (nombre_establecimiento, identificacion, telefono, correo, direccion, ciudad, pais, moneda)
VALUES
  ('Mi Empresa', 'NIT 123456789', '3001234567', 'correo@miempresa.com',
   'Calle 1 # 2-3', 'Mi Ciudad', 'Colombia', 'COP');
```

Después se puede editar desde **Configuración** dentro de la app (administrador).

### 4.4. Tablas
`roles`, `usuarios`, `clientes`, `categorias`, `articulos`, `facturas`, `detalles_factura`, `reservas`, `detalles_reserva`, `pagos`, `movimientos_inventario`, `registros_notificaciones`, `configuracion_establecimiento`, `mensajes_chat`, `sugerencias`.

---

## 5. Requisitos previos

| Herramienta | Versión / nota |
|---|---|
| Python | 3.11 o superior (probado con 3.14) |
| PostgreSQL | NeonDB o cualquier PostgreSQL |
| Node.js | 20 o superior (probado con 24) |
| Expo | SDK 58 (`mobile/package.json`) |
| Dispositivo | Celular con Expo Go o navegador moderno |

---

## 6. Puesta en marcha paso a paso

### 6.1. Backend
```bash
cd "aplicacion de facturacion"

python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Variables de entorno
cp backend/.env.example .env
# Edita .env con DATABASE_URL, JWT_SECRET, orígenes permitidos y (opcional) SMTP

uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```
Comprueba `http://localhost:8000/api/salud` y la documentación interactiva en `http://localhost:8000/docs`.

> El backend lee `.env` desde la carpeta donde se ejecuta (raíz del proyecto). También funciona con `backend/.env` si se inicia desde `backend/`; usa una sola ubicación para evitar confusiones.

### 6.2. Aplicación móvil / web
```bash
cd mobile
npm install
# Crea mobile/.env con la URL del backend:
# EXPO_PUBLIC_API_URL=http://192.168.1.50:8000
npx expo start
```
- Web: pulsa `w` o abre `http://localhost:8081`.
- Celular: escanea el QR con Expo Go (mismo Wi-Fi que el computador).

> Si no defines `EXPO_PUBLIC_API_URL`, en web se usa el mismo host del navegador en el puerto 8000, y en móvil `http://192.168.20.10:8000` (cámbialo en `mobile/src/config.ts`).

### 6.3. Iniciar sesión
Usa el usuario administrador creado en la sección 4.2.

---

## 7. Variables de entorno

Archivo `.env` en la raíz (o `backend/.env`):

| Variable | Obligatoria | Descripción |
|---|---|---|
| `DATABASE_URL` | Sí | `postgresql+psycopg://usuario:clave@host/base?sslmode=require` |
| `JWT_SECRET` | Sí | Secreto largo y aleatorio. **Cámbialo en producción.** |
| `JWT_EXPIRACION_MINUTOS` | No | Duración del token (por defecto 480). |
| `ENTORNO` | No | `desarrollo` o `produccion`. |
| `PERMITIR_ORIGENES` | No | Orígenes CORS separados por coma (incluye la URL de la web desplegada). |
| `CORREO_REMITENTE` | No | Correo que aparecerá como remitente. |
| `SMTP_HOST` | No | Servidor SMTP (ej. `smtp.gmail.com`). |
| `SMTP_PUERTO` | No | 587 normalmente. |
| `SMTP_USUARIO` | No | Usuario SMTP. |
| `SMTP_CONTRASENA` | No | Contraseña o contraseña de aplicación. |
| `SMTP_USAR_TLS` | No | `true`/`false`. |

Para la app: `EXPO_PUBLIC_API_URL` en `mobile/.env`.

> **Nunca** subas `.env` a Git.

---

## 8. Usar la aplicación en otra empresa o sitio

Guía para reutilizarla **sin contacto con el autor original**:

### 8.1. Decisión clave: una base de datos por empresa
El modelo no maneja varias empresas en la misma base (no hay `id_empresa` en las tablas). Para otra empresa o sede:
- Crea **otra base de datos** (o al menos otro esquema) y ejecuta `sql_completo.sql` allí.
- Usa una `DATABASE_URL` distinta por instalación.
- Si quieres una sola base para varias sedes, sería una modificación de estructura (requiere columnas nuevas y no está soportado de fábrica).

### 8.2. Personalización recomendada (checklist)
| Qué | Dónde |
|---|---|
| Nombre y datos del establecimiento | Fila de `configuracion_establecimiento` o pantalla **Configuración**. |
| Nombre visible de la app | `mobile/app.json` → `expo.name`. |
| Identificador del APK | `mobile/app.json` → `expo.android.package` (ej. `com.miempresa.facturacion`). |
| Iconos y favicon | `mobile/assets/`. |
| Colores y tema | `mobile/src/theme.tsx` (`lightColors`, `darkColors`). |
| Copyright visible | `mobile/src/screens/LoginScreen.tsx` y `InicioScreen.tsx`. |
| Cuenta de Expo/EAS | `mobile/app.json` → `expo.owner` y `extra.eas.projectId` (deben ser tuyos). |
| URL del backend | `mobile/.env` → `EXPO_PUBLIC_API_URL`. |
| SMTP propio | `.env` del backend. |
| Usuarios de la empresa | Pantalla **Usuarios** (o SQL). |
| Datos de prueba | Elimínalos de la base antes de operar en producción. |

### 8.3. Datos de prueba
Si la base contiene artículos, clientes o facturas de prueba, bórralos con SQL respetando el orden de dependencias (detalles → pagos → facturas/reservas → movimientos → artículos → clientes → categorías) o crea una base nueva limpia ejecutando `sql_completo.sql`.

### 8.4. Moneda y formatos
La interfaz usa formato colombiano (`es-CO`, pesos COP) en varios lugares. Si la empresa usa otra moneda o país, busca `es-CO` y `COP` en `mobile/src` y en `backend` y ajusta los formatos. La fila de configuración también tiene el campo `moneda`.

---

## 9. Uso diario

### Administrador
1. **Artículos**: crea categorías y artículos con precios y existencia.
2. **Usuarios**: crea cajeros.
3. **Configuración**: datos del establecimiento.
4. **Facturación / Reservas**: supervisa, anula o cancela si hace falta.
5. **Sugerencias / Chat**: comunicación interna.

### Cajero
1. **Nueva factura**: elige o registra cliente, agrega artículos, elige contado/fiado y confirma.
2. **Reservas**: crea la reserva y registra el abono inicial.
3. **Facturas**: consulta, filtra, registra abonos, envía comprobantes.
4. **Clientes**: registra y consulta.

---

## 10. Despliegue

### 10.1. Backend (Render, Railway, etc.)
- Comando: `uvicorn backend.main:app --host 0.0.0.0 --port $PORT`
- Variables de entorno: las mismas de la sección 7.
- Añade la URL pública de la web a `PERMITIR_ORIGENES`.
- Verifica `/api/salud`.

### 10.2. Web
```bash
cd mobile
npx expo export --platform web
```
Sube `dist/` a Vercel, Netlify o cualquier hosting estático y define `EXPO_PUBLIC_API_URL` con la URL pública del backend **antes** de exportar.

### 10.3. APK (Android)
```bash
cd mobile
npx eas-cli@latest login
npx eas-cli@latest build --platform android
```
Requiere una cuenta Expo propia y ajustar `owner`/`projectId` en `app.json`. Para desarrollo local también puedes usar `npx expo run:android` (necesita Android Studio).

---

## 11. Respaldos y recuperación

- **NeonDB**: usa los respaldos/PITR del proveedor o exporta con `pg_dump`:
  ```bash
  pg_dump "$DATABASE_URL" > respaldo.sql
  ```
- Los datos viven solo en PostgreSQL; reinstalar la app no borra nada.
- Para restaurar: `psql "$DATABASE_URL" < respaldo.sql`.
- Los movimientos de inventario y los pagos conservan el historial de las operaciones.

---

## 12. Problemas frecuentes

| Síntoma | Causa / solución |
|---|---|
| `Falta DATABASE_URL` | No existe `.env` o está mal ubicado. |
| 401 al iniciar sesión | Usuario inexistente o hash incorrecto: regenera con `python -m backend.generar_hash`. |
| 404 en `/api/configuracion` | Falta la fila de configuración (sección 4.3). |
| Error de CORS en la web | Agrega el origen exacto a `PERMITIR_ORIGENES`. |
| El celular no conecta | Misma red Wi-Fi, `EXPO_PUBLIC_API_URL` con la IP LAN y firewall abierto en el puerto 8000. |
| Metro falla por versiones de Expo | `rm -rf node_modules package-lock.json && npm install` y `npx expo install --fix`. |
| No se envían correos | SMTP mal configurado (Gmail exige contraseña de aplicación). |
| WhatsApp no abre | Solo funciona en un dispositivo real con WhatsApp instalado. |
| El PDF no sale en web | En web abre la ventana de impresión del navegador (permite guardar como PDF). |
| La app no muestra datos sin internet | El modo offline solo cachea artículos y clientes ya consultados. |

---

## 13. Seguridad

- Contraseñas con **Argon2**; nunca en texto plano.
- **JWT** firmado con `JWT_SECRET` (cámbialo y mantenlo privado).
- Permisos verificados en el backend, no solo en la interfaz.
- Credenciales de la base de datos y SMTP solo en variables de entorno.
- CORS restringido a orígenes conocidos.
- Rate limiting por IP y límite adicional en el login.
- En producción usa HTTPS para el backend y no compartas el archivo `.env`.

---

## 14. Limitaciones conocidas

- Es un **comprobante comercial interno**: no genera factura electrónica validada por la DIAN. Integrarla requeriría un módulo externo.
- Una sola empresa/establecimiento por base de datos.
- El envío por WhatsApp es manual (el usuario pulsa enviar en WhatsApp).
- El modo offline es de solo lectura sobre lo cacheado; no hay cola de sincronización.
- La exportación es CSV (Excel se puede obtener abriendo el CSV).

---

## 15. Comandos de referencia

```bash
# Backend
source .venv/bin/activate
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload

# App
cd mobile
npx expo start           # web + móvil
npx expo start --web     # solo web

# Calidad
cd mobile && npx tsc --noEmit
cd mobile && npx expo lint

# Utilidades
python -m backend.generar_hash
npx expo install --fix
npx expo export --platform web
```
