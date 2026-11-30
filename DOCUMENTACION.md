# DOCUMENTACIÓN DETALLADA DEL PROYECTO

## 1. Estructura general

### Raíz
- `backend/` — API FastAPI.
- `mobile/` — App React Native / Expo.
- `requirements.txt` — dependencias Python.
- `.env` — variables de entorno locales (no versionado).
- `.gitignore` — archivos ignorados por Git.
- `promp.txt` — prompt maestro y documentación.
- `ideas_futuras.txt` — mejoras futuras.
- `iniciar_local.sh` — script para iniciar backend + web en local.
- `publicar.sh` — script para publicar backend + web.
- `comando para iniciar el sistema.txt` — comandos manuales.
- `DOCUMENTACION.md` — este archivo.

---

## 2. Backend (FastAPI)

### 2.1. Archivos principales

#### `backend/main.py`
- **Función**: punto de entrada de la API.
- **Responsabilidad**: crea la app FastAPI, configura CORS, rate limiting, gzip, registra routers y expone `/api/salud`.
- **Routers registrados**: clientes, catálogo, autenticación, configuración, facturas, reservas, usuarios.

#### `backend/config.py`
- **Función**: carga variables de entorno.
- **Clase `Configuracion`**: define `database_url`, `jwt_secret`, `jwt_expiracion_minutos`, `entorno`, `permitir_origenes`, `correo_remitente`, `smtp_host`, `smtp_puerto`, `smtp_usuario`, `smtp_contrasena`, `smtp_usar_tls`.
- **Función `obtener_configuracion()`**: devuelve la configuración cacheada.

#### `backend/database.py`
- **Función**: conexión a PostgreSQL/NeonDB.
- **`obtener_motor()`**: crea el engine SQLAlchemy.
- **`obtener_sesion()`**: entrega una sesión por solicitud.
- **`comprobar_conexion()`**: ejecuta `SELECT 1`.

#### `backend/models.py`
- **Función**: modelos SQLAlchemy de tablas existentes.
- **Clases**: `Rol`, `Usuario`, `Cliente`, `Categoria`, `Articulo`, `Factura`, `DetalleFactura`, `Reserva`, `DetalleReserva`, `Pago`, `MovimientoInventario`, `RegistroNotificacion`, `ConfiguracionEstablecimiento`.
- **Regla**: no usan `Base.metadata.create_all()`.

#### `backend/schemas.py`
- **Función**: validación Pydantic de datos de negocio.
- **Esquemas**: clientes, categorías, artículos, facturas, reservas, abonos, configuración.

#### `backend/auth_schemas.py`
- **Función**: esquemas de autenticación y usuarios.
- **Esquemas**: `InicioSesion`, `TokenRespuesta`, `UsuarioCrear`, `UsuarioActualizar`, `UsuarioRespuesta`, `RolRespuesta`.

#### `backend/security.py`
- **Función**: seguridad y autenticación.
- **`verificar_contrasena()`**: verifica Argon2.
- **`generar_hash()`**: genera hash Argon2.
- **`crear_token()`**: genera JWT.
- **`obtener_usuario_actual()`**: valida token y carga usuario.
- **`exigir_roles()`**: valida roles.
- **`autenticar_usuario()`**: busca usuario por nombre o correo.

#### `backend/generar_hash.py`
- **Función**: utilidad para generar un hash desde consola.

#### `backend/rate_limit.py`
- **Función**: instancia compartida de `Limiter` para rate limiting.

### 2.2. Rutas (endpoints)

#### `backend/routes/auth.py`
- `POST /api/autenticacion/iniciar-sesion`: login, devuelve JWT.
- `GET /api/autenticacion/yo`: devuelve usuario autenticado y rol.

#### `backend/routes/catalogo.py`
- `GET /api/categorias`: listar categorías (admin).
- `POST /api/categorias`: crear categoría (admin).
- `PATCH /api/categorias/{id}`: actualizar (admin).
- `DELETE /api/categorias/{id}`: desactivar (admin).
- `GET /api/articulos`: listar/buscar artículos.
- `POST /api/articulos`: crear (admin).
- `PATCH /api/articulos/{id}`: actualizar (admin).
- `DELETE /api/articulos/{id}`: desactivar (admin).
- `GET /api/movimientos-inventario`: historial de movimientos (admin).

#### `backend/routes/clientes.py`
- `GET /api/clientes`: listar/buscar.
- `POST /api/clientes`: crear.
- `GET /api/clientes/{id}`: consultar.
- `PATCH /api/clientes/{id}`: actualizar.
- `DELETE /api/clientes/{id}`: eliminar (admin).

#### `backend/routes/facturas.py`
- `GET /api/facturas`: listar con filtros.
- `POST /api/facturas`: crear factura.
- `GET /api/facturas/{id}`: detalle.
- `POST /api/facturas/{id}/abonos`: registrar abono.
- `DELETE /api/facturas/{id}`: anular (admin).
- `POST /api/facturas/{id}/correo`: enviar comprobante por correo.

#### `backend/routes/reservas.py`
- `GET /api/reservas`: listar con filtros.
- `POST /api/reservas`: crear reserva.
- `GET /api/reservas/{id}`: detalle.
- `POST /api/reservas/{id}/abonos`: registrar abono.
- `DELETE /api/reservas/{id}`: cancelar.
- `POST /api/reservas/{id}/correo`: enviar comprobante por correo.

#### `backend/routes/usuarios.py`
- `GET /api/usuarios`: listar (admin).
- `POST /api/usuarios`: crear (admin).
- `PATCH /api/usuarios/{id}`: actualizar (admin).
- `DELETE /api/usuarios/{id}`: desactivar (admin).
- `GET /api/usuarios/roles`: listar roles (admin).

#### `backend/routes/configuracion.py`
- `GET /api/configuracion`: consultar establecimiento.
- `PATCH /api/configuracion`: actualizar (admin).

### 2.3. Servicios
- `backend/services/correo.py`: envío SMTP con TLS.

---

## 3. Frontend (React Native / Expo)

### 3.1. Archivos principales

#### `mobile/App.tsx`
- **Función**: entrada de la app.
- **Responsabilidad**: proveedor de tema, restauración de sesión, navegación principal (Shell).

#### `mobile/app.json`
- **Función**: configuración de Expo (nombre, icono, plugins, package Android).

#### `mobile/src/config.ts`
- **Función**: URL base de la API (`EXPO_PUBLIC_API_URL`).

#### `mobile/src/storage.ts`
- **Función**: almacenamiento seguro de sesión (SecureStore en móvil, localStorage en web).

#### `mobile/src/theme.tsx`
- **Función**: tema claro/oscuro, colores, espaciado, radios, tipografía, proveedor de tema.

#### `mobile/src/types.ts`
- **Función**: tipos TypeScript (Sesion, Articulo, Cliente, Factura, Reserva, etc.).

### 3.2. Componentes reutilizables

- `Button.tsx`: botón con variantes y animación de escala.
- `Card.tsx`: contenedor con sombra.
- `Input.tsx`: campo con etiqueta y error.
- `Badge.tsx`: estado visual.
- `EmptyState.tsx`: estado vacío.
- `ScreenHeader.tsx`: encabezado de pantalla.
- `FadeInView.tsx`: animación de entrada.
- `Sidebar.tsx`: menú lateral.
- `Topbar.tsx`: barra superior.

### 3.3. Pantallas

- `LoginScreen.tsx`: inicio de sesión, conteo de intentos y bloqueo temporal.
- `ShellScreen.tsx`: layout principal con sidebar, topbar y contenido.
- `InicioScreen.tsx`: dashboard con saludo, fecha y accesos rápidos.
- `ArticulosScreen.tsx`: gestión de artículos y categorías, stock bajo, exportación CSV, offline básico.
- `ClientesScreen.tsx`: gestión de clientes, exportación CSV, offline básico.
- `NuevaFacturaScreen.tsx`: creación de facturas, banner de éxito.
- `FacturasScreen.tsx`: consulta y filtros, exportación CSV.
- `FacturaDetalleScreen.tsx`: detalle, abonos, anulación, PDF, correo, WhatsApp.
- `ReservasScreen.tsx`: creación de reservas, banner de éxito.
- `ReservaDetalleScreen.tsx`: detalle, abonos, cancelación, PDF, correo, WhatsApp.
- `UsuariosScreen.tsx`: gestión de usuarios.
- `ConfiguracionScreen.tsx`: configuración del establecimiento.
- `MovimientosInventarioScreen.tsx`: historial de movimientos.
- `ModuloScreen.tsx`: placeholder.

### 3.4. Utilidades

- `src/utils/exportar.ts`: exportación CSV (web y móvil).
- `src/utils/red.ts`: detección de conexión.
- `src/utils/cache.ts`: caché local para modo offline.

---

## 4. Base de datos (NeonDB / PostgreSQL)

Tablas:
- `roles`: id_rol, nombre, descripcion.
- `usuarios`: id_usuario, id_rol, nombre_usuario, nombre, apellido, correo, contrasena, activo, fecha_registro.
- `clientes`: id_cliente, nombre, apellido, edad, celular, correo, fecha_registro.
- `categorias`: id_categoria, nombre, descripcion, activa.
- `articulos`: id_articulo, id_categoria, codigo, nombre, descripcion, precio_compra, precio_venta, existencia, activo, fecha_registro.
- `facturas`: id_factura, numero_factura, id_cliente, id_usuario, fecha_emision, subtotal, total, estado, observaciones.
- `detalles_factura`: id_detalle, id_factura, id_articulo, cantidad, precio_unitario, subtotal.
- `reservas`: id_reserva, numero_reserva, id_cliente, id_usuario, fecha_reserva, total, total_abonado, saldo_pendiente, estado, observaciones.
- `detalles_reserva`: id_detalle_reserva, id_reserva, id_articulo, cantidad, precio_unitario, subtotal.
- `pagos`: id_pago, id_factura, id_reserva, id_usuario, monto, metodo_pago, fecha_pago, referencia, observaciones.
- `movimientos_inventario`: id_movimiento, id_articulo, id_usuario, tipo_movimiento, cantidad, descripcion, fecha_movimiento.
- `registros_notificaciones`: id_notificacion, id_cliente, id_factura, id_reserva, tipo, destinatario, mensaje, estado, fecha_registro.
- `configuracion_establecimiento`: id_configuracion, nombre_establecimiento, identificacion, telefono, correo, direccion, ciudad, pais, moneda.

---

## 5. Flujos principales

- **Login**: valida credenciales, devuelve JWT, restaura sesión.
- **Factura**: selecciona/registrar cliente, agrega artículos, calcula total en backend, descuenta inventario, registra pago, permite anular y abonar.
- **Reserva**: selecciona/registrar cliente, agrega artículos, registra abono inicial, calcula saldo, permite abonos y cancelación.
- **Inventario**: se actualiza transaccionalmente en ventas, reservas, anulaciones y cancelaciones.
- **Comprobantes**: WhatsApp con `wa.me`, PDF con expo-print, correo SMTP.

---

## 6. Comandos de ejecución

- Backend: `uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload`
- Web: `cd mobile && npx expo start --web`
- Móvil: `cd mobile && npx expo start`
- Hash de contraseña: `python -m backend.generar_hash`
- Typecheck: `cd mobile && npx tsc --noEmit`

---

## 7. Notas de seguridad

- Contraseñas hasheadas con Argon2.
- JWT con expiración configurable.
- Permisos validados en backend.
- Credenciales de NeonDB en variables de entorno.
- CORS configurado por orígenes.
- Rate limiting global y en login.