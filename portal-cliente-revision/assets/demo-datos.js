/* PixelAndina · Portal del cliente (REVISIÓN) — ejemplos inventados.
   Ningún negocio, persona, monto ni enlace de aquí es real.
   No hay datos bancarios ni tarjetas, ni siquiera de ejemplo. */
(function (raiz, fabrica) {
  "use strict";
  var api = fabrica();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  raiz.PortalDemo = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function datos() {
    return {
      proyectos: [
        {
          id: "ejemplo-en-curso",
          clienteNombre: "María",
          negocio: "Panadería La Espiga (ejemplo)",
          proyecto: "Catálogo con pedidos por WhatsApp",
          tipoServicio: "catalogo",
          etapa: "Pruebas",
          estado: "En revisión",
          descripcion: "Tu catálogo ya está armado con tus 24 panes y sus precios. Ahora probamos que el pedido te llegue bien por WhatsApp.",
          proximoPaso: "Terminamos las pruebas y te pedimos que mires la página y nos des tu aprobación final.",
          enlacePagina: "",
          acuerdo: {
            total: "$129,00", anticipo: "$51,60", saldo: "$77,40",
            estadoPago: "Anticipo confirmado", entrega: "Al terminar las pruebas y tu aprobación",
            incluye: "Catálogo completo con fotos y precios, pedido por WhatsApp y tu página en tu propia dirección."
          },
          pagos: {
            moneda: "USD", totalCentavos: 12900, pagadoCentavos: 5160,
            instruccionesHabilitadas: true,
            movimientos: [
              { id: "m1", montoCentavos: 5160, fechaISO: "2026-12-05",
                referencia: "Ejemplo 1042", estado: "acreditado", concepto: "Anticipo" }
            ]
          },
          entrega: {
            datosEsenciales: { estado: "listo", fechaISO: "2026-12-04",
              detalle: "Recibimos tus panes, precios, horario y tu número de WhatsApp.",
              evidencia: "Lista de 24 productos revisada contigo." },
            pruebas: { estado: "en_curso", fechaISO: "2026-12-12",
              detalle: "Estamos probando la página en celular y en computadora.",
              evidencia: "" },
            revisionServicio: { estado: "falta", detalle: "Va junto con las pruebas." },
            aprobacionFinal: { estado: "falta", detalle: "Te la pedimos cuando las pruebas estén listas." },
            pagoCompleto: { estado: "falta", detalle: "Falta el saldo acordado, después de tu aprobación." },
            direccion: { estado: "falta", detalle: "La dejamos en tu dirección al publicar." },
            propiedad: { estado: "falta", detalle: "Queda a tu nombre al entregarte la página." },
            copiaSeguridad: { estado: "falta", detalle: "La guardamos el día de la entrega." }
          },
          avances: [
            { titulo: "Tu catálogo ya se puede mirar", fechaISO: "2026-12-11",
              detalle: "Están tus 24 panes con foto y precio, y el botón para pedir por WhatsApp.",
              enlace: "https://example.com/" },
            { titulo: "Ordenamos tu página", fechaISO: "2026-12-07",
              detalle: "Primero lo que más vendes, después el resto del catálogo y tu horario.",
              enlace: "" },
            { titulo: "Recibimos los datos de tu negocio", fechaISO: "2026-12-04",
              detalle: "Productos, precios, horario y tu número de pedidos.", enlace: "" }
          ],
          documentos: [
            { titulo: "Lo que acordamos", tipo: "acuerdo", fechaISO: "2026-12-05",
              detalle: "Qué incluye tu catálogo y cuánto cuesta, en una hoja.",
              url: "https://example.com/" }
          ]
        },
        {
          id: "ejemplo-listo",
          clienteNombre: "Carlos",
          negocio: "Dental Sonrisa (ejemplo)",
          proyecto: "Página para pedir citas por WhatsApp",
          tipoServicio: "landing",
          etapa: "Entrega y cuidado",
          estado: "Entregado",
          descripcion: "Tu página está publicada, pagada y a tu nombre. Aquí queda todo lo tuyo, por si lo necesitas.",
          proximoPaso: "Nada pendiente. Si quieres cambiar un horario o un precio, escríbenos en Ayuda.",
          enlacePagina: "https://example.com/",
          cuidado: { plan: "emprendedor", cambiosUsadosMes: 1, mes: "diciembre de 2026" },
          acuerdo: {
            total: "$69,00", anticipo: "$27,60", saldo: "$0,00",
            estadoPago: "Pagado completo", entrega: "Entregada",
            incluye: "Página de servicios con botón de WhatsApp, en tu propia dirección y a tu nombre."
          },
          pagos: {
            moneda: "USD", totalCentavos: 6900, pagadoCentavos: 6900,
            instruccionesHabilitadas: false,
            movimientos: [
              { id: "m1", montoCentavos: 2760, fechaISO: "2026-11-20",
                referencia: "Ejemplo 778", estado: "acreditado", concepto: "Anticipo" },
              { id: "m2", montoCentavos: 4140, fechaISO: "2026-12-02",
                referencia: "Ejemplo 913", estado: "acreditado", concepto: "Pago final" }
            ]
          },
          entrega: {
            datosEsenciales: { estado: "listo", fechaISO: "2026-11-19",
              detalle: "Servicios, horarios y tu número de citas.", evidencia: "Lista revisada contigo." },
            pruebas: { estado: "listo", fechaISO: "2026-11-30",
              detalle: "Probada en celular y en computadora.", evidencia: "Prueba completa guardada." },
            revisionServicio: { estado: "listo", fechaISO: "2026-11-30",
              detalle: "El botón de WhatsApp abre tu número con el mensaje listo.",
              evidencia: "Probado el 30 de noviembre." },
            aprobacionFinal: { estado: "listo", fechaISO: "2026-12-01",
              detalle: "Nos dijiste que estaba bien.", evidencia: "Tu aprobación guardada." },
            pagoCompleto: { estado: "listo", fechaISO: "2026-12-02",
              detalle: "Pago completo confirmado.", evidencia: "Confirmado en nuestra cuenta." },
            direccion: { estado: "listo", fechaISO: "2026-12-02",
              detalle: "Publicada en tu propia dirección.", evidencia: "Dirección comprobada." },
            propiedad: { estado: "listo", fechaISO: "2026-12-03",
              detalle: "La página quedó a tu nombre.", evidencia: "Invitación aceptada por ti." },
            copiaSeguridad: { estado: "listo", fechaISO: "2026-12-03",
              detalle: "Copia guardada el día de la entrega.", evidencia: "Copia comprobada." }
          },
          avances: [
            { titulo: "Tu página quedó a tu nombre", fechaISO: "2026-12-03",
              detalle: "Aceptaste la invitación y guardamos tu copia de seguridad.", enlace: "" },
            { titulo: "Página publicada", fechaISO: "2026-12-02",
              detalle: "Ya se puede abrir desde tu propia dirección.", enlace: "https://example.com/" }
          ],
          documentos: [
            { titulo: "Tu kit de cliente", tipo: "kit", fechaISO: "2026-12-03",
              detalle: "Tu dirección, qué es tuyo y cómo pedir cambios.", url: "https://example.com/" },
            { titulo: "Acta de entrega", tipo: "documento", fechaISO: "2026-12-03",
              detalle: "Lo que te entregamos, con su fecha.", url: "https://example.com/" },
            { titulo: "Lo que acordamos", tipo: "acuerdo", fechaISO: "2026-11-20",
              detalle: "Qué incluía tu página y cuánto costaba.", url: "https://example.com/" }
          ]
        },
        {
          id: "ejemplo-sin-cambios",
          clienteNombre: "Lucía",
          negocio: "Taller Andina (ejemplo)",
          proyecto: "Página de servicios del taller",
          tipoServicio: "landing",
          etapa: "Entrega y cuidado", estado: "Entregado",
          descripcion: "Tu página está publicada, pagada y a tu nombre. Tienes el cuidado Esencial: vigilamos que siga en pie y guardamos tu copia cada mes.",
          proximoPaso: "Nada pendiente. Si quieres cambiar algo, pídelo desde aquí y te decimos el precio antes de tocar nada.",
          enlacePagina: "https://example.com/",
          cuidado: { plan: "esencial", cambiosUsadosMes: 0, mes: "diciembre de 2026" },
          acuerdo: { total: "$69,00", anticipo: "$27,60", saldo: "$0,00",
            estadoPago: "Pagado completo", entrega: "Entregada",
            incluye: "Página de servicios con botón de WhatsApp, en tu propia dirección y a tu nombre." },
          pagos: { moneda: "USD", totalCentavos: 6900, pagadoCentavos: 6900,
            instruccionesHabilitadas: false,
            movimientos: [{ id: "m1", montoCentavos: 6900, fechaISO: "2026-11-28",
              referencia: "Ejemplo 521", estado: "acreditado", concepto: "Pago completo" }] },
          entrega: {
            datosEsenciales: { estado: "listo", fechaISO: "2026-11-20", detalle: "Servicios, horarios y tu número.", evidencia: "Lista revisada contigo." },
            pruebas: { estado: "listo", fechaISO: "2026-11-26", detalle: "Probada en celular y en computadora.", evidencia: "Prueba completa guardada." },
            revisionServicio: { estado: "listo", fechaISO: "2026-11-26", detalle: "El botón de WhatsApp abre tu número con el mensaje listo.", evidencia: "Probado el 26 de noviembre." },
            aprobacionFinal: { estado: "listo", fechaISO: "2026-11-27", detalle: "Nos dijiste que estaba bien.", evidencia: "Tu aprobación guardada." },
            pagoCompleto: { estado: "listo", fechaISO: "2026-11-28", detalle: "Pago completo confirmado.", evidencia: "Confirmado en nuestra cuenta." },
            direccion: { estado: "listo", fechaISO: "2026-11-28", detalle: "Publicada en tu propia dirección.", evidencia: "Dirección comprobada." },
            propiedad: { estado: "listo", fechaISO: "2026-11-29", detalle: "La página quedó a tu nombre.", evidencia: "Invitación aceptada por ti." },
            copiaSeguridad: { estado: "listo", fechaISO: "2026-11-29", detalle: "Copia guardada el día de la entrega.", evidencia: "Copia comprobada." }
          },
          avances: [{ titulo: "Tu página quedó a tu nombre", fechaISO: "2026-11-29",
            detalle: "Publicada, pagada y con tu copia de seguridad.", enlace: "" }],
          documentos: [{ titulo: "Tu kit de cliente", tipo: "kit", fechaISO: "2026-11-29",
            detalle: "Tu dirección, qué es tuyo y cómo pedir cambios.", url: "https://example.com/" }]
        }
      ],
      instrucciones: {
        "ejemplo-en-curso":
          "Ejemplo, sin datos reales: en el portal de verdad, aquí aparecen los datos para transferir solo cuando PixelAndina los activa para tu proyecto. Después de transferir, avísanos con el botón de abajo.",
        "ejemplo-listo": "", "ejemplo-sin-cambios": ""
      },
      avisos: [],
      solicitudes: [
        { id: "s-ejemplo-1", proyectoId: "ejemplo-listo", tipo: "cambio",
          categoria: "Precios", detalle: "Cambiar el precio de la limpieza dental.",
          urgencia: "esta_semana", estado: "lista", fechaISO: "2026-12-08",
          consumePlan: true, requiereCotizacion: false,
          respuesta: "Listo, Carlos. El precio nuevo ya se ve en tu página." }
      ],
      mensajes: {
        "ejemplo-en-curso": [
          { de: "pixelandina", fechaISO: "2026-12-11T15:20:00-05:00",
            mensaje: "Hola, María. Tu catálogo ya se puede mirar en Avances. Estamos terminando las pruebas." }
        ],
        "ejemplo-listo": [
          { de: "pixelandina", fechaISO: "2026-12-03T10:00:00-05:00",
            mensaje: "Carlos, tu página ya está a tu nombre. Cualquier cambio, escríbenos por aquí." }
        ],
        "ejemplo-sin-cambios": [
          { de: "pixelandina", fechaISO: "2026-11-29T10:00:00-05:00",
            mensaje: "Lucía, tu página ya está a tu nombre. La vigilamos cada mes con tu cuidado Esencial." }
        ]
      }
    };
  }

  var LLAVE = "pixelandina-portal-revision-demo-v1";

  /* La demo guarda solo en este navegador. Nunca escribe en el panel real. */
  function cargar() {
    try {
      var crudo = window.localStorage.getItem(LLAVE);
      if (crudo) {
        var d = JSON.parse(crudo);
        if (d && Array.isArray(d.proyectos) && d.proyectos.length) return d;
      }
    } catch (e) { /* sin guardado: se usa el ejemplo de fábrica */ }
    return datos();
  }
  function guardar(d) {
    try { window.localStorage.setItem(LLAVE, JSON.stringify(d)); } catch (e) { /* sigue en memoria */ }
  }
  function reiniciar() {
    try { window.localStorage.removeItem(LLAVE); } catch (e) { /* nada */ }
    return datos();
  }

  return { datos: datos, cargar: cargar, guardar: guardar, reiniciar: reiniciar, LLAVE: LLAVE };
});
