# Catálogo que vende — PixelAndina

Catálogo con enlace público, pedido estructurado por WhatsApp y stock que se
descuenta una sola vez al confirmar el pago. Para ropa, cosmética y repuestos
en Ecuador. **Montaje $ 69 + $ 19/mes, todo incluido en un plan único.**

## Qué trae

- Panel Hoy operativo con pedidos por confirmar, ventas, por cobrar y stock en alerta.
- Catálogo con categorías, variantes con stock propio (talla/color), ofertas,
  destacados, costo privado, foto local o por enlace https, ajuste de stock con
  motivo e importación CSV con vista previa y errores por fila.
- Enlace público sin servidor: el catálogo viaja dentro del enlace, solo con lo
  público. Jamás costos, clientes, pedidos ni cupones.
- Tienda del cliente con buscador, categorías, carrito limitado al stock
  conocido y pedido ya escrito por WhatsApp (o para copiar).
- Pedidos nuevo → confirmado → entregado, con la regla de stock probada:
  confirmar descuenta una sola vez, cancelar un confirmado revierte una sola
  vez y cancelar uno nuevo no toca el inventario.
- Pagos parciales, comprobante interno (no es factura electrónica del SRI),
  clientes, cupones internos, reportes con margen, historial y respaldo JSON.

## Límites honestos de esta versión

Local-first, sin servidor ni cuentas: los datos viven solo en el dispositivo.
El enlace **no es stock en vivo ni pago en línea**; el negocio confirma precios,
disponibilidad y pago al recibir cada pedido. Las fotos locales no viajan en el
enlace (para foto real en la tienda, foto por enlace https). Nada se manda solo
por WhatsApp.

PWA instalable en Android y iPhone, funciona sin conexión. Versión 1.0 (1.0-r1).
