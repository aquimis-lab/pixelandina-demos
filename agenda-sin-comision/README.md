# Agenda sin comisión — PixelAndina

PWA de citas para salones, clínicas y veterinarias: panel del día con KPI y
alertas, agenda por horas sin choques (persona y espacio, con margen),
personal ilimitado, servicios con seña, clientes con historial e
inasistencias, pagos y comprobante, recordatorios por WhatsApp de 1 toque,
enlace público de **solicitud** (no reserva en vivo), reportes, historial,
respaldo JSON y CSV.

- **Versión:** 1.0 (build `1.0-r1`). Activos versionados `?v=1.0-r1`, service
  worker con caché por versión, precaché atómica `no-store`, navegación
  `no-store` con respaldo offline, `updateViaCache:"none"`.
- **Local-first honesto:** sin backend ni cuentas; datos en `localStorage`
  de este dispositivo. No sincroniza entre dispositivos, no confirma
  reservas automáticamente, no envía WhatsApp solo, no emite factura SRI.
  La app lo declara en bienvenida, enlace, ayuda y ajustes.
- **Precio:** montaje $ 49–69 + $ 19/mes por local, 0% de comisión, sin paywall.
- **Ruta prevista:** subruta de GitHub Pages `/pixelandina-demos/agenda-sin-comision/`
  (todo relativo). **No publicada desde esta construcción.**
- **Archivos:** `index.html`, `styles.css`, `app.js`, `sw.js`,
  `manifest.webmanifest` (iconos PNG 192/512/maskable en data URI),
  `icon.svg`, PNG sueltos, `404.html`.
- **Pruebas:** `window.__agendaTest` expone funciones puras (dinero, teléfono,
  choques, horarios, respaldo, config pública, reportes, CSV).
- El ejemplo ficticio no trae números de teléfono reales; sin WhatsApp válido
  no se generan enlaces `wa.me`.
