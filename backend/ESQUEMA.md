# Esquema recibido de NeonDB

El backend debe trabajar con estas tablas existentes, sin intentar crearlas ni
alterarlas:

| Módulo | Tablas |
|---|---|
| Seguridad | `roles`, `usuarios` |
| Clientes | `clientes` |
| Inventario | `categorias`, `articulos`, `movimientos_inventario` |
| Facturación | `facturas`, `detalles_factura` |
| Reservas | `reservas`, `detalles_reserva`, `pagos` |
| Notificaciones | `registros_notificaciones` |
| Establecimiento | `configuracion_establecimiento` |

Relaciones importantes:

- `usuarios.id_rol` referencia `roles.id_rol`.
- `articulos.id_categoria` referencia `categorias.id_categoria`.
- `facturas.id_cliente` y `reservas.id_cliente` referencian `clientes.id_cliente`.
- `facturas.id_usuario` y `reservas.id_usuario` referencian `usuarios.id_usuario`.
- Los detalles referencian su factura o reserva y se eliminan en cascada.
- `pagos` pertenece exactamente a una factura o a una reserva.
- `registros_notificaciones` puede relacionarse con cliente, factura o reserva.

Reglas de negocio ya protegidas por el esquema:

- Las cantidades y los valores monetarios no pueden ser negativos.
- Las cantidades de detalles deben ser mayores que cero.
- Los estados y métodos de pago están limitados por `CHECK`.
- El saldo de una reserva debe cumplir `total_abonado + saldo_pendiente = total`.

El código no agregará columnas para cubrir funcionalidades futuras. Si alguna
función necesita un dato que no está aquí, se informará por separado antes de
solicitar cualquier cambio SQL.
