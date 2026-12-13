/* PixelAndina · Portal del cliente (REVISIÓN) — lógica compartida.
   Sin datos reales, sin claves y sin datos de pago. La misma lógica
   usan la demo ficticia, el modo real y las pruebas. */
(function (raiz, fabrica) {
  "use strict";
  var api = fabrica();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  raiz.PortalNucleo = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var ETAPAS = [
    "Conocer su negocio", "Ordenar la página", "Muestra gratis", "Acuerdo",
    "Construcción", "Pruebas", "Su aprobación final", "Publicación",
    "Pago final y propiedad", "Entrega y cuidado"
  ];

  /* Estados del panel actual -> etapa simple nueva. */
  var ETAPA_ANTERIOR = {
    "Recibido": "Conocer su negocio",
    "En diseño": "Ordenar la página",
    "En desarrollo": "Construcción",
    "En revisión": "Pruebas",
    "Entregado": "Entrega y cuidado"
  };

  /* Los 8 puntos exactos del sistema de entrega. En pantalla van en
     el orden en que una persona los vive; las claves no cambian. */
  var PUNTOS = [
    { clave: "datosEsenciales", titulo: "Datos de tu negocio",
      ayuda: "Tu nombre, tus productos o servicios, precios y cómo te escriben tus clientes." },
    { clave: "pruebas", titulo: "Pruebas",
      ayuda: "Probamos tu página en celular y en computadora, botón por botón." },
    { clave: "revisionServicio", titulo: "Revisión de tu servicio",
      ayuda: "Revisamos lo propio de lo que contrataste, para que funcione completo." },
    { clave: "aprobacionFinal", titulo: "Tu aprobación final",
      ayuda: "Tú miras la página terminada y nos dices que está bien." },
    { clave: "pagoCompleto", titulo: "Pago completo",
      ayuda: "El pago acordado queda confirmado en nuestra cuenta." },
    { clave: "direccion", titulo: "Tu dirección en internet",
      ayuda: "Tu página queda en tu propia dirección, o en el espacio que ya tenías si así lo acordamos." },
    { clave: "propiedad", titulo: "La página a tu nombre",
      ayuda: "La propiedad queda a tu nombre. Nosotros solo ayudamos si contratas cuidado." },
    { clave: "copiaSeguridad", titulo: "Copia de seguridad",
      ayuda: "Guardamos una copia para poder recuperar tu página si algo pasa." }
  ];

  var REVISION_POR_SERVICIO = {
    landing: "Que el botón de WhatsApp abra tu número con el mensaje listo.",
    catalogo: "Que el pedido por WhatsApp funcione y que el catálogo esté completo, con todos sus precios.",
    panel: "Que cada persona vea solo lo suyo, y que tus datos se puedan sacar y volver a cargar."
  };

  var ESTADOS_PUNTO = {
    listo: "Listo",
    en_curso: "Estamos en esto",
    falta: "Falta"
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* Solo enlaces https completos llegan a la pantalla del cliente. */
  function enlaceSeguro(url) {
    if (typeof url !== "string") return "";
    var u = url.trim();
    if (!/^https:\/\/[^\s"'<>]+$/i.test(u)) return "";
    try {
      var p = new URL(u);
      return p.protocol === "https:" && p.hostname ? p.href : "";
    } catch (e) { return ""; }
  }

  function dinero(centavos) {
    if (typeof centavos !== "number" || !isFinite(centavos)) return "Por confirmar";
    return (centavos / 100).toLocaleString("es-EC", {
      style: "currency", currency: "USD", minimumFractionDigits: 2
    });
  }

  /* "77,40" / "77.40" / "$ 77" -> 7740. Devuelve null si no es un monto. */
  function montoACentavos(texto) {
    if (typeof texto === "number") texto = String(texto);
    if (typeof texto !== "string") return null;
    var t = texto.trim().replace(/^\$\s*/, "").replace(/\s/g, "");
    if (!/^\d{1,7}([.,]\d{1,2})?$/.test(t)) return null;
    var n = Number(t.replace(",", "."));
    if (!isFinite(n)) return null;
    return Math.round(n * 100);
  }

  function fechaLegible(valor) {
    if (!valor) return "";
    var ms = 0;
    if (typeof valor === "object" && typeof valor.toDate === "function") {
      try { ms = valor.toDate().getTime(); } catch (e) { ms = 0; }
    } else if (typeof valor === "string") {
      /* Una fecha sola (2026-12-12) no debe correrse un día por la zona. */
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor.trim());
      if (m) {
        return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
          .toLocaleDateString("es-EC", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
      }
      ms = Date.parse(valor);
    }
    if (!ms || isNaN(ms)) return typeof valor === "string" ? valor : "";
    return new Date(ms).toLocaleDateString("es-EC", {
      timeZone: "America/Guayaquil", day: "numeric", month: "long", year: "numeric"
    });
  }

  function msDe(d) {
    if (!d) return 0;
    if (d.creadoEn && typeof d.creadoEn.toDate === "function") {
      try { return d.creadoEn.toDate().getTime(); } catch (e) { /* sigue */ }
    }
    var t = Date.parse(d.fechaISO || d.fecha || "");
    return isNaN(t) ? 0 : t;
  }

  function etapaDe(p) {
    if (p && ETAPAS.indexOf(p.etapa) >= 0) return p.etapa;
    return ETAPA_ANTERIOR[p && p.estado] || ETAPAS[0];
  }

  function puntosDe(p) {
    var guardados = (p && p.entrega) || {};
    var servicio = p && p.tipoServicio;
    return PUNTOS.map(function (def) {
      var g = guardados[def.clave] || {};
      var estado = ESTADOS_PUNTO[g.estado] ? g.estado : "falta";
      return {
        clave: def.clave,
        titulo: def.titulo,
        ayuda: def.clave === "revisionServicio" && REVISION_POR_SERVICIO[servicio]
          ? REVISION_POR_SERVICIO[servicio] : def.ayuda,
        estado: estado,
        estadoTexto: ESTADOS_PUNTO[estado],
        /* Honesto: si nadie lo registró, no se inventa un avance. */
        detalle: g.detalle || (guardados[def.clave] ? "" : "Todavía no lo registramos aquí."),
        evidencia: g.evidencia || "",
        fechaISO: g.fechaISO || "",
        enlace: enlaceSeguro(g.enlace)
      };
    });
  }

  /* Pagos: campos nuevos si existen; si el proyecto es del panel
     actual (textos), se muestra tal cual y no se inventa lo pagado. */
  function pagosDe(p) {
    var pg = (p && p.pagos) || {};
    var a = (p && p.acuerdo) || {};
    if (typeof pg.totalCentavos === "number") {
      var pagado = typeof pg.pagadoCentavos === "number" ? pg.pagadoCentavos : 0;
      return {
        estructurado: true,
        totalCentavos: pg.totalCentavos,
        pagadoCentavos: pagado,
        faltaCentavos: Math.max(0, pg.totalCentavos - pagado),
        movimientos: Array.isArray(pg.movimientos) ? pg.movimientos.slice() : [],
        instruccionesHabilitadas: pg.instruccionesHabilitadas === true,
        estadoPago: a.estadoPago || ""
      };
    }
    return {
      estructurado: false,
      totalTexto: a.total || "",
      anticipoTexto: a.anticipo || "",
      saldoTexto: a.saldo || "",
      estadoPago: a.estadoPago || "",
      movimientos: [],
      instruccionesHabilitadas: false
    };
  }

  function documentosDe(p, extras) {
    var lista = [];
    [p && p.documentos, extras].forEach(function (fuente) {
      if (Array.isArray(fuente)) fuente.forEach(function (d) {
        if (d && d.titulo && d.visibleCliente !== false) {
          lista.push({
            titulo: String(d.titulo), tipo: d.tipo || "documento",
            detalle: d.detalle || "", fechaISO: d.fechaISO || "",
            enlace: enlaceSeguro(d.url || d.enlace)
          });
        }
      });
    });
    return lista;
  }

  /* Una sola forma para la pantalla, venga de la demo o del panel real. */
  function normalizar(p, extras) {
    p = p || {};
    extras = extras || {};
    var etapa = etapaDe(p);
    var avances = (Array.isArray(p.avances) ? p.avances.slice() : [])
      .sort(function (a, b) { return msDe(b) - msDe(a); })
      .map(function (a) {
        return { titulo: a.titulo || "Avance", detalle: a.detalle || "",
                 fechaISO: a.fechaISO || a.fecha || "", enlace: enlaceSeguro(a.enlace) };
      });
    return {
      id: p.id || p.docId || "",
      clienteNombre: p.clienteNombre || "",
      negocio: p.negocio || "",
      proyecto: p.proyecto || "Tu página",
      tipoServicio: p.tipoServicio || "",
      etapa: etapa,
      etapaIndice: ETAPAS.indexOf(etapa),
      descripcion: p.descripcion || "",
      proximoPaso: p.proximoPaso || "",
      enlacePagina: enlaceSeguro(p.enlacePagina),
      acuerdo: p.acuerdo || {},
      avances: avances,
      puntos: puntosDe(p),
      pagos: pagosDe(p),
      documentos: documentosDe(p, extras.documentos),
      instruccionesPago: extras.instruccionesPago || "",
      cuidado: cuidadoDe(p),
      entregada: entregada(p)
    };
  }

  /* Aviso de pago: errores por campo, para mostrarlos junto al campo.
     Un aviso NUNCA es un pago confirmado. */
  function validarAviso(datos, hoyISO) {
    datos = datos || {};
    var errores = {};
    var centavos = montoACentavos(datos.monto);
    if (centavos === null || centavos <= 0) errores.monto = "Escribe el monto que transferiste, por ejemplo 77,40.";
    else if (centavos > 10000000) errores.monto = "Ese monto parece demasiado alto. Revísalo, por favor.";

    var fecha = String(datos.fecha || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || isNaN(Date.parse(fecha))) {
      errores.fecha = "Escoge el día en que hiciste la transferencia.";
    } else if (hoyISO && fecha > hoyISO) {
      errores.fecha = "Esa fecha todavía no llega. Escoge el día real de la transferencia.";
    }

    var referencia = String(datos.referencia || "").trim();
    if (referencia.length < 3) errores.referencia = "Escribe el número de comprobante que te dio tu banco.";
    else if (referencia.length > 80) errores.referencia = "Ese número es muy largo. Déjalo en 80 letras o menos.";

    var nota = String(datos.nota || "").trim();
    if (nota.length > 300) errores.nota = "La nota es muy larga. Déjala en 300 letras o menos.";

    return {
      valido: Object.keys(errores).length === 0,
      errores: errores,
      aviso: { montoCentavos: centavos, fechaISO: fecha, referencia: referencia,
               nota: nota, estado: "por_revisar" }
    };
  }

  function validarMensaje(texto) {
    var t = String(texto || "").trim();
    if (!t) return { valido: false, error: "Escribe tu mensaje antes de enviarlo." };
    if (t.length > 2000) return { valido: false, error: "El mensaje es muy largo. Divídelo en dos, por favor." };
    return { valido: true, texto: t };
  }

  /* Planes públicos de cuidado. Ni uno es ilimitado. */
  var PLANES = [
    { clave: "esencial", nombre: "Esencial", precio: 9, cambiosMes: 0,
      resumen: "Cuidamos que tu página siga funcionando.",
      incluye: ["Vigilancia de que tu página esté en pie", "Copia de seguridad cada mes",
                "Seguridad al día", "Ayuda cuando la necesites"],
      nota: "No incluye cambios de textos, fotos o precios." },
    { clave: "emprendedor", nombre: "Emprendedor", precio: 19, cambiosMes: 4,
      resumen: "Tu página cuidada y al día, sin que tú toques nada.",
      incluye: ["Todo lo del plan Esencial", "Hasta 4 cambios menores al mes: textos, fotos o precios",
                "Copia de seguridad cada semana", "Reporte de cómo va tu página"],
      nota: "" },
    { clave: "tienda", nombre: "Tienda", precio: 29, cambiosMes: 4, productosMes: 20,
      resumen: "Para negocios que mueven su catálogo cada mes.",
      incluye: ["Todo lo del plan Emprendedor", "Hasta 20 productos al mes",
                "Reporte de cómo va tu página", "Atención con prioridad"],
      nota: "" }
  ];

  var TEXTO_SOLICITUD = {
    recibida: "Recibida", en_revision: "En revisión",
    en_curso: "Estamos en eso", lista: "Lista"
  };

  function planDe(clave) {
    for (var i = 0; i < PLANES.length; i++) if (PLANES[i].clave === clave) return PLANES[i];
    return null;
  }

  /* Cuántos cambios quedan este mes, según la ficha. Sin ficha de
     cuidado no se inventa un plan ni un cupo. */
  function cuidadoDe(p) {
    var c = (p && p.cuidado) || {};
    var plan = planDe(c.plan);
    if (!plan) return { plan: null, cambiosMes: 0, usados: 0, quedan: 0, mes: c.mes || "" };
    var usados = typeof c.cambiosUsadosMes === "number" ? Math.max(0, c.cambiosUsadosMes) : 0;
    return {
      plan: plan, cambiosMes: plan.cambiosMes, usados: usados,
      quedan: Math.max(0, plan.cambiosMes - usados), mes: c.mes || "",
      productosUsadosMes: typeof c.productosUsadosMes === "number" ? c.productosUsadosMes : null
    };
  }

  function entregada(p) {
    return !!p && (p.etapa === "Entrega y cuidado" || p.estado === "Entregado");
  }

  function validarSolicitud(datos) {
    datos = datos || {};
    var errores = {};
    var tipo = datos.tipo === "arreglo" ? "arreglo" : "cambio";
    var categoria = String(datos.categoria || "").trim();
    if (!categoria) errores.categoria = tipo === "arreglo"
      ? "Escoge qué parte no funciona." : "Escoge qué quieres cambiar.";
    var detalle = String(datos.detalle || "").trim();
    if (detalle.length < 10) errores.detalle = "Cuéntanos un poco más, con tus palabras. Por ejemplo: cambiar el precio del pan de molde a 2,50.";
    else if (detalle.length > 1500) errores.detalle = "Es muy largo. Déjalo en 1.500 letras o menos.";
    var urgencia = ["cuando_puedan", "esta_semana", "urgente"].indexOf(datos.urgencia) >= 0
      ? datos.urgencia : "";
    if (!urgencia) errores.urgencia = "Dinos para cuándo lo necesitas.";
    return {
      valido: Object.keys(errores).length === 0, errores: errores,
      solicitud: { tipo: tipo, categoria: categoria, detalle: detalle,
                   urgencia: urgencia, estado: "recibida" }
    };
  }

  var TEXTO_AVISO = {
    por_revisar: "Recibido, lo estamos revisando",
    acreditado: "Confirmado",
    no_encontrado: "No lo encontramos todavía"
  };

  return {
    ETAPAS: ETAPAS, PUNTOS: PUNTOS, ESTADOS_PUNTO: ESTADOS_PUNTO,
    REVISION_POR_SERVICIO: REVISION_POR_SERVICIO, TEXTO_AVISO: TEXTO_AVISO,
    esc: esc, enlaceSeguro: enlaceSeguro, dinero: dinero,
    montoACentavos: montoACentavos, fechaLegible: fechaLegible, msDe: msDe,
    etapaDe: etapaDe, puntosDe: puntosDe, pagosDe: pagosDe,
    normalizar: normalizar, validarAviso: validarAviso, validarMensaje: validarMensaje,
    PLANES: PLANES, TEXTO_SOLICITUD: TEXTO_SOLICITUD, planDe: planDe,
    cuidadoDe: cuidadoDe, entregada: entregada, validarSolicitud: validarSolicitud
  };
});
