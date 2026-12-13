/* PixelAndina · Sofi dentro del portal del cliente (REVISIÓN).
   Respuestas automáticas guiadas, armadas SOLO con los datos del
   proyecto ya cargado en pantalla. No es una persona ni una
   inteligencia en vivo: no llama a ningún servicio, no gasta nada
   y no conoce a otros clientes. Si un dato no consta, lo dice. */
(function (raiz, fabrica) {
  "use strict";
  var nucleo = typeof module !== "undefined" && module.exports
    ? require("./nucleo.js") : raiz.PortalNucleo;
  var api = fabrica(nucleo);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  raiz.PortalSofi = api;
})(typeof window !== "undefined" ? window : globalThis, function (N) {
  "use strict";

  var RAPIDAS = [
    "¿Cómo va mi página?", "¿Qué sigue?", "¿Cuánto me falta pagar?",
    "¿Cómo pido un cambio?", "¿Qué incluye mi plan?", "Algo no funciona"
  ];

  function sinTildes(t) {
    return String(t || "").toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }
  function tiene(t, palabras) {
    return palabras.some(function (p) { return t.indexOf(p) >= 0; });
  }
  function noConsta(que) {
    return {
      texto: "Eso no me consta aquí: " + que + " No te lo quiero inventar. " +
             "Si quieres, dejo tu duda al equipo y te responden en Ayuda.",
      accion: { tipo: "equipo", texto: "Dejar mi duda al equipo" }
    };
  }

  function estado(p) {
    var listos = p.puntos.filter(function (x) { return x.estado === "listo"; }).length;
    var ahora = p.puntos.filter(function (x) { return x.estado === "en_curso"; })[0];
    var texto = "Tu página va en «" + p.etapa + "», el paso " + (p.etapaIndice + 1) +
      " de " + N.ETAPAS.length + ". De los 8 puntos de la entrega, " + listos +
      (listos === 1 ? " ya está listo" : " ya están listos") + ".";
    if (ahora) texto += " Ahora estamos en: " + ahora.titulo.toLowerCase() + ".";
    if (p.descripcion) texto += " " + p.descripcion;
    return { texto: texto, accion: { tipo: "vista", vista: "avances", texto: "Ver mis avances" } };
  }

  function sigue(p) {
    if (!p.proximoPaso) return noConsta("el próximo paso todavía no está escrito en tu proyecto.");
    return {
      texto: "Lo que sigue es esto: " + p.proximoPaso,
      accion: { tipo: "vista", vista: "avances", texto: "Ver mis avances" }
    };
  }

  function pagos(p, avisos) {
    var pg = p.pagos;
    if (!pg.estructurado) {
      if (!pg.totalTexto && !pg.saldoTexto) {
        return noConsta("los montos de tu proyecto todavía no están cargados aquí.");
      }
      return {
        texto: "En tu proyecto consta" +
          (pg.totalTexto ? " un total de " + pg.totalTexto : "") +
          (pg.saldoTexto ? " y un saldo de " + pg.saldoTexto : "") +
          (pg.estadoPago ? ". Estado: " + pg.estadoPago + "." : ".") +
          " Lo pagado al detalle todavía no está cargado aquí, así que no te doy una cifra que no me consta.",
        accion: { tipo: "vista", vista: "pagos", texto: "Ver mis pagos" }
      };
    }
    var texto = pg.faltaCentavos === 0
      ? "No te falta nada: tu página está pagada completa. El total fue " + N.dinero(pg.totalCentavos) + "."
      : "Te falta pagar " + N.dinero(pg.faltaCentavos) + ". El total es " +
        N.dinero(pg.totalCentavos) + " y ya consta confirmado " + N.dinero(pg.pagadoCentavos) + ".";
    var porRevisar = (avisos || []).filter(function (a) { return a.estado === "por_revisar"; });
    if (porRevisar.length) {
      texto += " Ojo: tienes " + porRevisar.length +
        (porRevisar.length === 1 ? " aviso de pago" : " avisos de pago") +
        " en revisión. Hasta que el equipo lo confirme, no cuenta como pagado.";
    }
    return { texto: texto, accion: { tipo: "vista", vista: "pagos", texto: "Ver mis pagos" } };
  }

  function plan(p) {
    var c = p.cuidado;
    if (!c.plan) {
      return {
        texto: "En tu ficha no consta un plan de cuidado activo. El cuidado empieza en $9 al mes " +
               "(vigilancia, copia mensual, seguridad y ayuda, sin cambios) y los cambios mensuales " +
               "desde el plan Emprendedor, $19 al mes. En Ayuda ves los tres planes, sin letra pequeña.",
        accion: { tipo: "vista", vista: "ayuda", texto: "Ver el cuidado" }
      };
    }
    var texto = "Tienes el plan " + c.plan.nombre + ", $" + c.plan.precio + " al mes. Incluye: " +
      c.plan.incluye.join("; ").toLowerCase() + ".";
    if (c.plan.cambiosMes) {
      texto += " Este mes" + (c.mes ? " (" + c.mes + ")" : "") + " te quedan " + c.quedan +
        " de " + c.plan.cambiosMes + " cambios menores.";
    } else {
      texto += " No incluye cambios de textos, fotos o precios: esos se cotizan sueltos, " +
               "o entran desde el plan Emprendedor, $19 al mes.";
    }
    return { texto: texto, accion: { tipo: "vista", vista: "ayuda", texto: "Ver mi cuidado" } };
  }

  function cambio(p) {
    if (!p.entregada) {
      return {
        texto: "Tu página todavía no está entregada, así que los ajustes van dentro del trabajo: " +
               "escríbenos lo que quieres en Ayuda y el equipo lo toma en cuenta antes de tu aprobación final.",
        accion: { tipo: "vista", vista: "ayuda", texto: "Escribir en Ayuda" }
      };
    }
    var c = p.cuidado;
    var texto;
    if (c.plan && c.quedan > 0) {
      texto = "Fácil: toca «Pedir un cambio», escoge qué es y cuéntalo con tus palabras. " +
              "Este mes te quedan " + c.quedan + " de " + c.plan.cambiosMes +
              " cambios menores de tu plan " + c.plan.nombre + ".";
    } else if (c.plan && c.plan.cambiosMes) {
      texto = "Este mes ya usaste los " + c.plan.cambiosMes + " cambios menores de tu plan. " +
              "Igual puedes describir el cambio: te lo cotizamos suelto antes de tocar nada, o espera al mes que viene.";
    } else {
      texto = "Toca «Pedir un cambio» y descríbelo con tus palabras. Tu plan actual no incluye cambios, " +
              "así que te lo cotizamos suelto antes de tocar nada, o puedes activar el cuidado con cambios desde $19 al mes.";
    }
    texto += " Los cambios grandes o funciones nuevas siempre se cotizan antes.";
    return { texto: texto, accion: { tipo: "formulario", formulario: "cambio", texto: "Pedir un cambio" } };
  }

  function arreglo(p) {
    return {
      texto: p.entregada
        ? "Cuéntanos qué parte no funciona en «Algo no funciona» y lo revisamos. " +
          "Si tuviera algún costo, te lo decimos antes de hacer nada."
        : "Tu página sigue en trabajo, así que eso lo vemos en las pruebas. " +
          "Igual déjalo escrito en Ayuda y el equipo lo revisa.",
      accion: p.entregada
        ? { tipo: "formulario", formulario: "arreglo", texto: "Contar qué no funciona" }
        : { tipo: "vista", vista: "ayuda", texto: "Escribir en Ayuda" }
    };
  }

  function solicitudes(p, lista) {
    lista = lista || [];
    if (!lista.length) {
      return {
        texto: "No tienes solicitudes de cambios ni de arreglos aquí todavía.",
        accion: { tipo: "vista", vista: "ayuda", texto: "Ir a Ayuda" }
      };
    }
    var ultima = lista[0];
    return {
      texto: "Tienes " + lista.length + (lista.length === 1 ? " solicitud" : " solicitudes") +
        ". La más reciente, «" + ultima.detalle + "», está: " +
        (N.TEXTO_SOLICITUD[ultima.estado] || ultima.estado) + "." +
        (ultima.respuesta ? " El equipo te escribió: " + ultima.respuesta : ""),
      accion: { tipo: "vista", vista: "ayuda", texto: "Ver mis solicitudes" }
    };
  }

  function fecha(p) {
    var entrega = p.acuerdo && p.acuerdo.entrega;
    if (!entrega) return noConsta("no hay una fecha de entrega escrita en tu proyecto.");
    return {
      texto: "En lo acordado consta esto sobre la entrega: " + entrega +
             ". No te prometo un día distinto a ese.",
      accion: { tipo: "vista", vista: "avances", texto: "Ver lo acordado" }
    };
  }

  function responder(pregunta, p, extras) {
    extras = extras || {};
    if (!p) return noConsta("todavía no hay un proyecto cargado en tu portal.");
    var t = sinTildes(pregunta);
    if (!t.trim()) return { texto: "Escríbeme tu duda, o toca una de las preguntas de arriba.", accion: null };

    if (tiene(t, ["no funciona", "falla", "fallo", "error", "roto", "rota", "no abre", "no carga", "se cayo", "arregl"]))
      return arreglo(p);
    if (tiene(t, ["solicitud", "mi cambio", "mis cambios", "lo que pedi", "ya lo hicieron"]))
      return solicitudes(p, extras.solicitudes);
    if (tiene(t, ["cambio", "cambiar", "modificar", "actualizar", "precio de", "foto nueva", "agregar", "anadir"]))
      return cambio(p);
    if (tiene(t, ["plan", "cuidado", "mensual", "mantenimiento", "incluye mi"]))
      return plan(p);
    if (tiene(t, ["falta pagar", "cuanto debo", "debo", "saldo", "pago", "pagar", "pagado", "transfer", "cuanto es", "costo", "cuesta"]))
      return pagos(p, extras.avisos);
    if (tiene(t, ["cuando", "fecha", "entrega", "demora", "tarda", "listo el", "dia"]))
      return fecha(p);
    if (tiene(t, ["que sigue", "sigue", "proximo", "despues", "ahora que", "siguiente"]))
      return sigue(p);
    if (tiene(t, ["como va", "estado", "avance", "etapa", "mi pagina", "mi proyecto", "va mi", "en que van", "progreso"]))
      return estado(p);
    if (tiene(t, ["hola", "buenas", "buenos"]))
      return { texto: "Hola" + (p.clienteNombre ? ", " + p.clienteNombre : "") +
                      ". Soy Sofi. Te puedo contar cómo va tu página, qué sigue, tus pagos y tu cuidado.",
               accion: null };
    if (tiene(t, ["gracias"]))
      return { texto: "Con gusto. Aquí sigo, en tu portal.", accion: null };

    return {
      texto: "Esa no la entendí, y prefiero decírtelo antes que inventar. Puedo responderte sobre " +
             "cómo va tu página, qué sigue, tus pagos, tu plan y tus cambios. " +
             "Si es otra cosa, dejo tu duda al equipo.",
      accion: { tipo: "equipo", texto: "Dejar mi duda al equipo" },
      noEntendida: true
    };
  }

  return { RAPIDAS: RAPIDAS, responder: responder };
});
