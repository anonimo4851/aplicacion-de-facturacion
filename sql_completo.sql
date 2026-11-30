-- ============================================================
-- 0. CREACIÓN DE LA ESTRUCTURA DE LA BASE DE DATOS (NEONDB)
-- Ejecutar UNA SOLA VEZ. La aplicación NO crea ni modifica estas tablas.
-- ============================================================

CREATE TABLE IF NOT EXISTS roles (
    id_rol SERIAL PRIMARY KEY,
    nombre VARCHAR(30) UNIQUE NOT NULL,
    descripcion TEXT
);

CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario SERIAL PRIMARY KEY,
    id_rol INTEGER NOT NULL REFERENCES roles(id_rol),
    nombre_usuario VARCHAR(50) UNIQUE NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100),
    correo VARCHAR(150) UNIQUE NOT NULL,
    contrasena VARCHAR(255) NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_registro TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS clientes (
    id_cliente SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100),
    edad INTEGER,
    celular VARCHAR(25),
    correo VARCHAR(150),
    fecha_registro TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categorias (
    id_categoria SERIAL PRIMARY KEY,
    nombre VARCHAR(100) UNIQUE NOT NULL,
    descripcion TEXT,
    activa BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS articulos (
    id_articulo SERIAL PRIMARY KEY,
    id_categoria INTEGER REFERENCES categorias(id_categoria),
    codigo VARCHAR(50) UNIQUE,
    nombre VARCHAR(150) NOT NULL,
    descripcion TEXT,
    precio_compra NUMERIC(14,2) NOT NULL CHECK (precio_compra >= 0),
    precio_venta NUMERIC(14,2) NOT NULL CHECK (precio_venta >= 0),
    existencia INTEGER NOT NULL CHECK (existencia >= 0),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_registro TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS facturas (
    id_factura SERIAL PRIMARY KEY,
    numero_factura VARCHAR(50) UNIQUE NOT NULL,
    id_cliente INTEGER REFERENCES clientes(id_cliente),
    id_usuario INTEGER NOT NULL REFERENCES usuarios(id_usuario),
    fecha_emision TIMESTAMP NOT NULL DEFAULT NOW(),
    subtotal NUMERIC(14,2) NOT NULL,
    total NUMERIC(14,2) NOT NULL,
    estado VARCHAR(30) NOT NULL,
    observaciones TEXT
);

CREATE TABLE IF NOT EXISTS detalles_factura (
    id_detalle SERIAL PRIMARY KEY,
    id_factura INTEGER NOT NULL REFERENCES facturas(id_factura) ON DELETE CASCADE,
    id_articulo INTEGER NOT NULL REFERENCES articulos(id_articulo),
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(14,2) NOT NULL,
    subtotal NUMERIC(14,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS reservas (
    id_reserva SERIAL PRIMARY KEY,
    numero_reserva VARCHAR(50) UNIQUE NOT NULL,
    id_cliente INTEGER NOT NULL REFERENCES clientes(id_cliente),
    id_usuario INTEGER NOT NULL REFERENCES usuarios(id_usuario),
    fecha_reserva TIMESTAMP NOT NULL DEFAULT NOW(),
    total NUMERIC(14,2) NOT NULL,
    total_abonado NUMERIC(14,2) NOT NULL,
    saldo_pendiente NUMERIC(14,2) NOT NULL,
    estado VARCHAR(30) NOT NULL,
    observaciones TEXT,
    CONSTRAINT reserva_saldo_valido CHECK (total_abonado + saldo_pendiente = total)
);

CREATE TABLE IF NOT EXISTS detalles_reserva (
    id_detalle_reserva SERIAL PRIMARY KEY,
    id_reserva INTEGER NOT NULL REFERENCES reservas(id_reserva) ON DELETE CASCADE,
    id_articulo INTEGER NOT NULL REFERENCES articulos(id_articulo),
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(14,2) NOT NULL,
    subtotal NUMERIC(14,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS pagos (
    id_pago SERIAL PRIMARY KEY,
    id_factura INTEGER REFERENCES facturas(id_factura),
    id_reserva INTEGER REFERENCES reservas(id_reserva),
    id_usuario INTEGER NOT NULL REFERENCES usuarios(id_usuario),
    monto NUMERIC(14,2) NOT NULL,
    metodo_pago VARCHAR(30) NOT NULL,
    fecha_pago TIMESTAMP NOT NULL DEFAULT NOW(),
    referencia VARCHAR(100),
    observaciones TEXT,
    CONSTRAINT pago_asociado_a_una_operacion CHECK (
        (id_factura IS NOT NULL AND id_reserva IS NULL) OR
        (id_factura IS NULL AND id_reserva IS NOT NULL)
    )
);

CREATE TABLE IF NOT EXISTS movimientos_inventario (
    id_movimiento SERIAL PRIMARY KEY,
    id_articulo INTEGER NOT NULL REFERENCES articulos(id_articulo),
    id_usuario INTEGER NOT NULL REFERENCES usuarios(id_usuario),
    tipo_movimiento VARCHAR(30) NOT NULL,
    cantidad INTEGER NOT NULL,
    descripcion TEXT,
    fecha_movimiento TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS registros_notificaciones (
    id_notificacion SERIAL PRIMARY KEY,
    id_cliente INTEGER REFERENCES clientes(id_cliente),
    id_factura INTEGER REFERENCES facturas(id_factura),
    id_reserva INTEGER REFERENCES reservas(id_reserva),
    tipo VARCHAR(30) NOT NULL,
    destinatario VARCHAR(150),
    mensaje TEXT,
    estado VARCHAR(30) NOT NULL,
    fecha_registro TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS configuracion_establecimiento (
    id_configuracion SERIAL PRIMARY KEY,
    nombre_establecimiento VARCHAR(150) NOT NULL,
    identificacion VARCHAR(50),
    telefono VARCHAR(25),
    correo VARCHAR(150),
    direccion TEXT,
    ciudad VARCHAR(100),
    pais VARCHAR(100) DEFAULT 'Colombia',
    moneda VARCHAR(10) NOT NULL
);

CREATE TABLE IF NOT EXISTS mensajes_chat (
    id_mensaje SERIAL PRIMARY KEY,
    id_emisor INTEGER NOT NULL REFERENCES usuarios(id_usuario),
    id_receptor INTEGER NOT NULL REFERENCES usuarios(id_usuario),
    mensaje TEXT NOT NULL,
    fecha_envio TIMESTAMP NOT NULL DEFAULT NOW(),
    leido BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS sugerencias (
    id_sugerencia SERIAL PRIMARY KEY,
    id_usuario INTEGER NOT NULL REFERENCES usuarios(id_usuario),
    titulo VARCHAR(150) NOT NULL,
    descripcion TEXT NOT NULL,
    estado VARCHAR(30) NOT NULL DEFAULT 'pendiente',
    fecha_creacion TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ============================================================
-- SQL COMPLETO DE CONSULTAS ENTREGADAS PARA LA APLICACIÓN
-- Ejecutar en NeonDB (PostgreSQL)
-- ============================================================

-- ------------------------------------------------------------
-- 1. Configuración del establecimiento (si no existe)
-- ------------------------------------------------------------
INSERT INTO configuracion_establecimiento (
    nombre_establecimiento,
    identificacion,
    telefono,
    correo,
    direccion,
    ciudad,
    pais,
    moneda
)
SELECT
    'KayKar Muebles',
    'NIT 123456789',
    '3000000000',
    'kaykar.muebles@gmail.com',
    'Dirección del establecimiento',
    'Ciudad',
    'Colombia',
    'COP'
WHERE NOT EXISTS (
    SELECT 1 FROM configuracion_establecimiento
);

-- ------------------------------------------------------------
-- 2. Tablas para chat interno y buzón de sugerencias
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS mensajes_chat (
    id_mensaje SERIAL PRIMARY KEY,
    id_emisor INTEGER NOT NULL REFERENCES usuarios(id_usuario),
    id_receptor INTEGER NOT NULL REFERENCES usuarios(id_usuario),
    mensaje TEXT NOT NULL,
    fecha_envio TIMESTAMP NOT NULL DEFAULT NOW(),
    leido BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS sugerencias (
    id_sugerencia SERIAL PRIMARY KEY,
    id_usuario INTEGER NOT NULL REFERENCES usuarios(id_usuario),
    titulo VARCHAR(150) NOT NULL,
    descripcion TEXT NOT NULL,
    estado VARCHAR(30) NOT NULL DEFAULT 'pendiente',
    fecha_creacion TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Índices recomendados (opcionales)
CREATE INDEX IF NOT EXISTS idx_mensajes_emisor ON mensajes_chat(id_emisor);
CREATE INDEX IF NOT EXISTS idx_mensajes_receptor ON mensajes_chat(id_receptor);
CREATE INDEX IF NOT EXISTS idx_sugerencias_usuario ON sugerencias(id_usuario);

-- ------------------------------------------------------------
-- 3. Roles básicos (opcional, solo si no existen)
-- ------------------------------------------------------------
INSERT INTO roles (nombre, descripcion)
SELECT 'administrador', 'Control total del sistema'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE nombre = 'administrador');

INSERT INTO roles (nombre, descripcion)
SELECT 'cajero', 'Facturacion, ventas y reservas'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE nombre = 'cajero');

-- ------------------------------------------------------------
-- 4. Ejemplo de usuario administrador (opcional)
-- Reemplaza el hash por uno generado con: python -m backend.generar_hash
-- ------------------------------------------------------------
-- INSERT INTO usuarios (id_rol, nombre_usuario, nombre, apellido, correo, contrasena, activo)
-- SELECT r.id_rol, 'admin', 'Administrador', 'Principal', 'admin@ejemplo.com',
--        '$argon2id$...HASH...', TRUE
-- FROM roles r
-- WHERE r.nombre = 'administrador'
--   AND NOT EXISTS (SELECT 1 FROM usuarios WHERE nombre_usuario = 'admin');

-- ------------------------------------------------------------
-- 5. Verificación rápida
-- ------------------------------------------------------------
SELECT 'configuracion_establecimiento' AS tabla, COUNT(*) AS registros FROM configuracion_establecimiento
UNION ALL
SELECT 'mensajes_chat', COUNT(*) FROM mensajes_chat
UNION ALL
SELECT 'sugerencias', COUNT(*) FROM sugerencias
UNION ALL
SELECT 'roles', COUNT(*) FROM roles
UNION ALL
SELECT 'usuarios', COUNT(*) FROM usuarios;