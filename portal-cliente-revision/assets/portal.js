/* PixelAndina · Portal del cliente (REVISIÓN) — pantalla del cliente.
   La misma pantalla sirve a la demo ficticia y al modo real; lo que
   cambia es de dónde salen los datos. Sin palabras técnicas. */
(function () {
  "use strict";
  var N = window.PortalNucleo, esc = N.esc;

  function svg(cuerpo, tam) {
    return '<svg width="' + (tam || 24) + '" height="' + (tam || 24) + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      cuerpo + "</svg>";
  }
  var ICONOS = {
    inicio: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>'),
    avances: svg('<path d="M4 19V5"/><path d="M4 19h16"/><path d="m7 15 4-5 3 3 5-7"/>'),
    pagos: svg('<rect x="2.5" y="6" width="19" height="13" rx="3"/><path d="M2.5 10h19"/><path d="M6 15h4"/>'),
    ayuda: svg('<path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z"/><path d="M9.5 10a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.7-.9 1.4"/><path d="M12 17h.01"/>'),
    check: svg('<path d="m4.5 12.5 5 5 10-11"/>', 21),
    ahora: svg('<circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none"/>', 21),
    falta: svg('<circle cx="12" cy="12" r="3" />', 21),
    flecha: svg('<path d="m9 5 7 7-7 7"/>', 22),
    cerrar: svg('<path d="M6 6l12 12M18 6 6 18"/>', 22),
    enviar: svg('<path d="M4 12h15"/><path d="m13 6 6 6-6 6"/>', 22)
  };
  var VISTAS = [
    ["inicio", "Inicio"], ["avances", "Avances"], ["pagos", "Pagos"], ["ayuda", "Ayuda"]
  ];
  var URGENCIAS = [
    ["cuando_puedan", "Cuando puedan"], ["esta_semana", "Esta semana"], ["urgente", "Es urgente"]
  ];
  var CATEGORIAS = {
    cambio: ["Textos", "Fotos", "Precios", "Productos", "Horarios o datos de contacto", "Otra cosa"],
    arreglo: ["La página no abre", "Un botón no funciona", "No llegan los pedidos",
              "Se ve mal en el celular", "Otra cosa"]
  };

  function hoyISO() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil" }).format(new Date());
  }
  function textoUrgencia(clave) {
    var f = URGENCIAS.filter(function (u) { return u[0] === clave; })[0];
    return f ? f[1] : "";
  }

  window.PortalPA = {
    montar: function (adaptador) {
      var raiz = document.getElementById("portal");
      var parametros = new URLSearchParams(window.location.search);
      var vista = VISTAS.some(function (v) { return v[0] === parametros.get("vista"); })
        ? parametros.get("vista") : "inicio";
      var estado = adaptador.estado || { fase: "cargando" };
      var formulario = ["pago", "cambio", "arreglo"].indexOf(parametros.get("formulario")) >= 0
        ? parametros.get("formulario") : null;
      var valores = {}, errores = {}, avisoOk = "", solicitudOk = "", errorGeneral = "";
      var puntosAbiertos = {};
      var sofiAbierta = parametros.get("sofi") === "1";
      var hiloSofi = [], ultimaPregunta = "";

      function proyecto() {
        return estado.proyecto
          ? N.normalizar(estado.proyecto, {
              documentos: estado.documentos, instruccionesPago: estado.instruccionesPago })
          : null;
      }
      function solicitudes() {
        return (estado.solicitudes || []).slice().sort(function (a, b) { return N.msDe(b) - N.msDe(a); });
      }
      function avisos() {
        return (estado.avisos || []).slice().sort(function (a, b) { return N.msDe(b) - N.msDe(a); });
      }

      /* ---------- Piezas ---------- */
      function cabecera(p) {
        return '<header class="cabecera"><div class="dentro">' +
          '<div class="marca"><svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">' +
          '<path d="M4 32 15 10l6 11 4-6 11 17Z" fill="#4338CA"/><path d="M15 10l6 11-4 2-4-6Z" fill="#6D28D9"/></svg>' +
          "<span>PixelAndina<small>Tu portal</small></span></div>" +
          (p ? '<button type="button" class="boton-sofi" data-accion="abrir-sofi">' +
               '<span class="cara-sofi" aria-hidden="true">S</span>Preguntarle a Sofi</button>' : "") +
          "</div></header>";
      }
      function navegacion() {
        return '<nav class="navegacion" aria-label="Tu portal"><div class="dentro">' +
          VISTAS.map(function (v) {
            return '<button type="button" data-vista="' + v[0] + '"' +
              (vista === v[0] ? ' aria-current="page"' : "") + ">" + ICONOS[v[0]] + v[1] + "</button>";
          }).join("") + "</div></nav>";
      }
      function tarjetaSofi() {
        return '<section class="tarjeta tarjeta-sofi"><span class="cara-sofi" aria-hidden="true">S</span>' +
          '<div class="texto"><h3>¿Tienes una duda?</h3>' +
          "<p>Sofi te cuenta cómo va tu página, qué sigue y tus pagos, con los datos de tu proyecto.</p></div>" +
          '<button type="button" class="boton secundario" data-accion="abrir-sofi">Preguntarle a Sofi</button></section>';
      }
      function rieles(p) {
        return '<div class="rieles" aria-hidden="true">' + N.ETAPAS.map(function (_, i) {
          return "<i" + (i < p.etapaIndice || (p.entregada && i === p.etapaIndice)
            ? ' class="hecho"' : i === p.etapaIndice ? ' class="ahora"' : "") + "></i>";
        }).join("") + "</div>";
      }
      function campoError(nombre) {
        return errores[nombre]
          ? '<p class="error-campo" id="err-' + nombre + '">' + esc(errores[nombre]) + "</p>" : "";
      }
      function atributosError(nombre) {
        return errores[nombre] ? ' aria-invalid="true" aria-describedby="err-' + nombre + '"' : "";
      }

      /* ---------- Inicio ---------- */
      function hero(p) {
        var listos = p.puntos.filter(function (x) { return x.estado === "listo"; }).length;
        return '<section class="tarjeta">' +
          '<span class="etiqueta' + (p.entregada ? " verde" : "") + '">' +
          (p.entregada ? "Tu página está entregada" : "Estamos en esto") + "</span>" +
          '<p class="etapa-grande">' + esc(p.etapa) + "</p>" +
          (p.descripcion ? "<p>" + esc(p.descripcion) + "</p>" : "") +
          rieles(p) +
          '<p class="paso-de">Paso ' + (p.etapaIndice + 1) + " de " + N.ETAPAS.length +
          " · " + listos + " de 8 puntos de la entrega listos</p>" +
          (p.proximoPaso
            ? '<div class="sigue"><b>Qué sigue</b><p>' + esc(p.proximoPaso) + "</p></div>"
            : '<div class="sigue"><b>Qué sigue</b><p>Todavía no lo escribimos aquí. ' +
              "Apenas lo tengamos claro, lo verás en este lugar.</p></div>") +
          accionPrincipal(p) + "</section>";
      }
      function accionPrincipal(p) {
        if (p.entregada) {
          return '<div class="acciones">' +
            '<button type="button" class="boton" data-formulario="cambio">Pedir un cambio</button>' +
            '<button type="button" class="boton secundario" data-formulario="arreglo">Algo no funciona</button></div>' +
            (p.enlacePagina
              ? '<p class="nota"><a href="' + esc(p.enlacePagina) + '" target="_blank" rel="noopener">Ver mi página publicada</a></p>'
              : "");
        }
        var conEnlace = p.avances.filter(function (a) { return a.enlace; })[0];
        return conEnlace
          ? '<a class="boton" href="' + esc(conEnlace.enlace) + '" target="_blank" rel="noopener">Ver cómo va mi página</a>'
          : '<button type="button" class="boton" data-vista="avances">Ver mis avances</button>';
      }
      function resumenPago(p) {
        var pg = p.pagos;
        if (!pg.estructurado) {
          if (!pg.totalTexto && !pg.saldoTexto) return "";
          return '<section class="tarjeta"><h3>Tus pagos</h3><p>' +
            esc(pg.estadoPago || "Lo acordado está en Pagos.") + "</p>" +
            '<button type="button" class="enlace-fila" data-vista="pagos"><span>Ver mis pagos</span>' +
            ICONOS.flecha + "</button></section>";
        }
        return '<section class="tarjeta"><h3>' +
          (pg.faltaCentavos ? "Te falta pagar" : "Tus pagos") + "</h3>" +
          '<div class="resumen-pago"><span class="cifra">' +
          (pg.faltaCentavos ? N.dinero(pg.faltaCentavos) : "Pagado completo") + "</span>" +
          "<p>" + (pg.faltaCentavos
            ? "De " + N.dinero(pg.totalCentavos) + ", ya consta confirmado " + N.dinero(pg.pagadoCentavos) + "."
            : "El total fue " + N.dinero(pg.totalCentavos) + ". No debes nada de tu página.") + "</p></div>" +
          '<button type="button" class="enlace-fila" data-vista="pagos"><span>Ver mis pagos' +
          (pg.faltaCentavos ? "<small>Y avisar una transferencia</small>" : "") + "</span>" +
          ICONOS.flecha + "</button></section>";
      }
      function resumenCuidado(p) {
        if (!p.entregada) return "";
        var c = p.cuidado;
        if (c.plan && c.plan.cambiosMes) {
          return '<section class="tarjeta"><h3>Tu cuidado ' + esc(c.plan.nombre) + "</h3>" +
            '<div class="cupo"><span class="numero">' + c.quedan + "</span><p><b>cambios menores te quedan</b><br>" +
            "De " + c.plan.cambiosMes + " este mes" + (c.mes ? " (" + esc(c.mes) + ")" : "") +
            ": textos, fotos o precios.</p></div></section>";
        }
        return '<section class="tarjeta"><h3>Que tu página no se quede sola</h3>' +
          "<p>" + (c.plan
            ? "Tu cuidado Esencial la vigila y guarda tu copia cada mes, pero no incluye cambios. "
            : "El cuidado empieza en <b>$9 al mes</b>. ") +
          "Los cambios mensuales entran desde el plan Emprendedor, <b>$19 al mes</b>: hasta 4 cambios " +
          "menores de textos, fotos o precios.</p>" +
          '<button type="button" class="enlace-fila" data-vista="ayuda"><span>Ver los tres planes' +
          "<small>Sin presión y sin letra pequeña</small></span>" + ICONOS.flecha + "</button></section>";
      }
      function vistaInicio(p) {
        return '<p class="saludo">Hola' + (p.clienteNombre ? ", " + esc(p.clienteNombre) : "") + "</p>" +
          '<h1 class="titulo">Tu página va así</h1>' +
          '<p class="negocio">' + esc(p.negocio || p.proyecto) + "</p>" +
          '<div class="columnas"><div>' + hero(p) + "</div><div>" +
          resumenCuidado(p) + resumenPago(p) + tarjetaSofi() + "</div></div>";
      }

      /* ---------- Avances ---------- */
      function camino(p) {
        return '<section class="tarjeta"><h3>El camino hasta tu entrega</h3>' +
          '<p class="nota" style="margin-top:0">Toca un punto para ver de qué se trata.</p>' +
          '<ol class="camino">' + p.puntos.map(function (x) {
            var clase = x.estado === "listo" ? "hecho" : x.estado === "en_curso" ? "ahora" : "";
            var icono = x.estado === "listo" ? ICONOS.check : x.estado === "en_curso" ? ICONOS.ahora : ICONOS.falta;
            var abierto = !!puntosAbiertos[x.clave];
            return '<li class="punto ' + clase + '">' +
              '<button type="button" class="punto-boton" data-punto="' + x.clave +
              '" aria-expanded="' + abierto + '"><span class="disco">' + icono + "</span>" +
              '<span class="punto-texto"><b>' + esc(x.titulo) + '</b><span class="punto-estado">' +
              esc(x.estadoTexto) + "</span></span>" + ICONOS.flecha + "</button>" +
              (abierto
                ? '<div class="punto-detalle"><p>' + esc(x.ayuda) + "</p>" +
                  (x.detalle ? "<p>" + esc(x.detalle) + "</p>" : "") +
                  (x.evidencia ? "<p>" + esc(x.evidencia) + "</p>" : "") +
                  (x.fechaISO ? '<span class="fecha">' + esc(N.fechaLegible(x.fechaISO)) + "</span>" : "") +
                  (x.enlace ? '<p><a href="' + esc(x.enlace) + '" target="_blank" rel="noopener">Verlo</a></p>' : "") +
                  "</div>"
                : "") + "</li>";
          }).join("") + "</ol></section>";
      }
      function vistaAvances(p) {
        var a = p.acuerdo || {};
        var filas = [["Precio total", a.total], ["Anticipo", a.anticipo], ["Saldo", a.saldo],
                     ["Estado de pago", a.estadoPago], ["Entrega", a.entrega]]
          .filter(function (f) { return f[1]; });
        return '<h1 class="titulo">Avances</h1>' +
          '<p class="intro">En qué va tu página, lo que acordamos y tus documentos, en un solo lugar.</p>' +
          camino(p) +
          '<h2 class="seccion">Lo último que hicimos</h2><section class="tarjeta" style="margin-top:0">' +
          (p.avances.length ? p.avances.map(function (x) {
            return '<article class="avance">' +
              (x.fechaISO ? "<time>" + esc(N.fechaLegible(x.fechaISO)) + "</time>" : "") +
              "<h3>" + esc(x.titulo) + "</h3>" +
              (x.detalle ? "<p>" + esc(x.detalle) + "</p>" : "") +
              (x.enlace ? '<a class="boton secundario" href="' + esc(x.enlace) +
                '" target="_blank" rel="noopener">Ver este avance</a>' : "") + "</article>";
          }).join("")
            : "<p>Todavía no hay avances para mirar. El primero aparecerá aquí, con su fecha.</p>") +
          "</section>" +
          (filas.length || a.incluye
            ? '<h2 class="seccion">Lo que acordamos</h2><section class="tarjeta" style="margin-top:0">' +
              (a.incluye ? "<p>" + esc(a.incluye) + "</p>" : "") +
              (filas.length ? '<dl class="datos">' + filas.map(function (f) {
                return "<div><dt>" + esc(f[0]) + "</dt><dd>" + esc(f[1]) + "</dd></div>";
              }).join("") + "</dl>" : "") + "</section>"
            : "") +
          '<h2 class="seccion">Tus documentos</h2><section class="tarjeta" style="margin-top:0">' +
          (p.documentos.length ? p.documentos.map(function (d) {
            return '<article class="avance">' +
              (d.fechaISO ? "<time>" + esc(N.fechaLegible(d.fechaISO)) + "</time>" : "") +
              "<h3>" + esc(d.titulo) + "</h3>" +
              (d.detalle ? "<p>" + esc(d.detalle) + "</p>" : "") +
              (d.enlace ? '<a class="boton secundario" href="' + esc(d.enlace) +
                '" target="_blank" rel="noopener">Abrir</a>'
                        : '<p class="nota">Todavía no está listo para abrir desde aquí.</p>') +
              "</article>";
          }).join("")
            : "<p>Aquí quedarán lo que acordamos, tu acta de entrega y tu kit de cliente. " +
              "Todavía no hay ninguno cargado.</p>") +
          "</section>";
      }

      /* ---------- Pagos ---------- */
      function formularioPago(p) {
        if (formulario !== "pago") return "";
        return '<section class="tarjeta" id="formulario-pago"><h3>Avisar un pago</h3>' +
          "<p>Cuéntanos de tu transferencia y la buscamos. El aviso no cuenta como pagado " +
          "hasta que la confirmemos en nuestra cuenta; te lo dejamos claro aquí mismo.</p>" +
          '<form id="forma-pago" novalidate>' +
          '<div class="dos">' +
          '<div class="campo"><label for="pago-monto">¿Cuánto transferiste?' +
          '<span class="ayuda">En dólares, por ejemplo 77,40</span></label>' +
          '<input id="pago-monto" name="monto" inputmode="decimal" autocomplete="off" value="' +
          esc(valores.monto || "") + '"' + atributosError("monto") + ">" + campoError("monto") + "</div>" +
          '<div class="campo"><label for="pago-fecha">¿Qué día la hiciste?</label>' +
          '<input id="pago-fecha" name="fecha" type="date" max="' + hoyISO() + '" value="' +
          esc(valores.fecha || hoyISO()) + '"' + atributosError("fecha") + ">" + campoError("fecha") + "</div></div>" +
          '<div class="campo"><label for="pago-referencia">Número de comprobante' +
          '<span class="ayuda">El que te dio tu banco al transferir</span></label>' +
          '<input id="pago-referencia" name="referencia" autocomplete="off" value="' +
          esc(valores.referencia || "") + '"' + atributosError("referencia") + ">" +
          campoError("referencia") + "</div>" +
          '<div class="campo"><label for="pago-nota">Algo más que debamos saber <span class="ayuda">Solo si quieres</span></label>' +
          '<textarea id="pago-nota" name="nota"' + atributosError("nota") + ">" +
          esc(valores.nota || "") + "</textarea>" + campoError("nota") + "</div>" +
          '<button type="submit" class="boton">Enviar el aviso</button>' +
          '<button type="button" class="boton secundario" data-accion="cerrar-formulario">Ahora no</button>' +
          "</form></section>";
      }
      function vistaPagos(p) {
        var pg = p.pagos, html = '<h1 class="titulo">Pagos</h1>';
        if (!pg.estructurado) {
          html += '<p class="intro">Esto es lo que consta en lo que acordamos.</p>' +
            '<section class="tarjeta">' +
            (pg.totalTexto || pg.saldoTexto || pg.anticipoTexto
              ? '<dl class="datos">' +
                [["Precio total", pg.totalTexto], ["Anticipo", pg.anticipoTexto],
                 ["Saldo", pg.saldoTexto], ["Estado", pg.estadoPago]]
                  .filter(function (f) { return f[1]; })
                  .map(function (f) { return "<div><dt>" + esc(f[0]) + "</dt><dd>" + esc(f[1]) + "</dd></div>"; })
                  .join("") + "</dl>" +
                '<p class="nota">El detalle de cada pago confirmado todavía no está cargado aquí. ' +
                "Si algo no te cuadra, escríbenos en Ayuda y lo revisamos contigo.</p>"
              : "<p>Todavía no cargamos los montos de tu proyecto aquí. No te mostramos cifras " +
                "que no consten: escríbenos en Ayuda y te los confirmamos.</p>") + "</section>";
        } else {
          html += '<p class="intro">' + (pg.faltaCentavos
              ? "Claro y sin vueltas: cuánto es, cuánto consta confirmado y cuánto falta."
              : "Tu página está pagada completa. Aquí queda el detalle.") + "</p>" +
            '<div class="cifras">' +
            '<div class="cifra-caja principal"><small>' +
            (pg.faltaCentavos ? "Te falta pagar" : "No debes nada") + "</small><strong>" +
            N.dinero(pg.faltaCentavos) + "</strong></div>" +
            '<div class="cifra-caja"><small>Precio total</small><strong>' + N.dinero(pg.totalCentavos) + "</strong></div>" +
            '<div class="cifra-caja"><small>Ya confirmado</small><strong>' + N.dinero(pg.pagadoCentavos) + "</strong></div></div>";
          if (pg.faltaCentavos) {
            html += '<section class="tarjeta"><h3>Cómo pagar el saldo</h3>' +
              (pg.instruccionesHabilitadas && p.instruccionesPago
                ? "<p>" + esc(p.instruccionesPago) + "</p>"
                : "<p>Los datos para transferir aparecen aquí cuando PixelAndina los activa para tu " +
                  "proyecto. Si ya los tienes y transferiste, avísanos con el botón de abajo.</p>") +
              (formulario === "pago" ? "" :
                '<button type="button" class="boton" data-formulario="pago">Avisar un pago</button>') +
              "</section>";
          }
          html += formularioPago(p);
          if (avisoOk) html += '<div class="exito" role="status"><b>Aviso recibido.</b> ' + esc(avisoOk) + "</div>";
          var listaAvisos = avisos();
          if (listaAvisos.length) {
            html += '<h2 class="seccion">Tus avisos</h2><section class="tarjeta" style="margin-top:0">' +
              listaAvisos.map(function (x) {
                return '<div class="movimiento"><div><b>' +
                  esc(N.TEXTO_AVISO[x.estado] || "Recibido") + "</b><small>" +
                  esc(N.fechaLegible(x.fechaISO)) + " · Comprobante " + esc(x.referencia) + "</small></div>" +
                  '<span class="monto">' + N.dinero(x.montoCentavos) + "</span></div>";
              }).join("") +
              '<p class="nota">Un aviso en revisión todavía no baja tu saldo. Baja cuando lo confirmamos.</p></section>';
          }
          html += '<h2 class="seccion">Pagos confirmados</h2><section class="tarjeta" style="margin-top:0">' +
            (pg.movimientos.length ? pg.movimientos.map(function (m) {
              return '<div class="movimiento"><div><b>' + esc(m.concepto || "Pago") + "</b><small>" +
                esc(N.fechaLegible(m.fechaISO)) +
                (m.referencia ? " · Comprobante " + esc(m.referencia) : "") + "</small></div>" +
                '<span class="monto">' + N.dinero(m.montoCentavos) + "</span></div>";
            }).join("")
              : "<p>Todavía no consta ningún pago confirmado aquí.</p>") + "</section>";
        }
        return html + tarjetaSofi();
      }

      /* ---------- Ayuda: cambios, arreglos, cuidado y mensajes ---------- */
      function formularioSolicitud(p) {
        if (formulario !== "cambio" && formulario !== "arreglo") return "";
        var tipo = formulario, c = p.cuidado;
        var contexto = tipo === "arreglo"
          ? "Cuéntanos qué pasa y lo revisamos. Si tuviera algún costo, te lo decimos antes de hacer nada."
          : c.plan && c.quedan > 0
            ? "Este mes te quedan " + c.quedan + " de " + c.plan.cambiosMes +
              " cambios menores de tu plan " + c.plan.nombre + ". Si es algo grande o una función " +
              "nueva, te lo cotizamos antes."
            : "Descríbelo igual, sin compromiso: te lo cotizamos suelto antes de tocar nada, " +
              "o puedes activar el cuidado con cambios desde $19 al mes.";
        return '<section class="tarjeta" id="formulario-solicitud"><h3>' +
          (tipo === "cambio" ? "Pedir un cambio" : "Algo no funciona") + "</h3><p>" + esc(contexto) + "</p>" +
          '<form id="forma-solicitud" data-tipo="' + tipo + '" novalidate>' +
          '<div class="campo"><label for="sol-categoria">' +
          (tipo === "cambio" ? "¿Qué quieres cambiar?" : "¿Qué parte no funciona?") + "</label>" +
          '<select id="sol-categoria" name="categoria"' + atributosError("categoria") + ">" +
          '<option value="">Escoge una opción</option>' +
          CATEGORIAS[tipo].map(function (x) {
            return '<option value="' + esc(x) + '"' + (valores.categoria === x ? " selected" : "") +
              ">" + esc(x) + "</option>";
          }).join("") + "</select>" + campoError("categoria") + "</div>" +
          '<div class="campo"><label for="sol-detalle">Cuéntalo con tus palabras' +
          '<span class="ayuda">' + (tipo === "cambio"
            ? "Por ejemplo: cambiar el precio del pan de molde a 2,50 y poner la foto nueva."
            : "Por ejemplo: desde ayer el botón de pedidos no abre WhatsApp en mi celular.") +
          "</span></label>" +
          '<textarea id="sol-detalle" name="detalle"' + atributosError("detalle") + ">" +
          esc(valores.detalle || "") + "</textarea>" + campoError("detalle") + "</div>" +
          '<fieldset class="campo" style="border:0;padding:0;margin-left:0;margin-right:0">' +
          '<legend style="font-weight:730">¿Para cuándo lo necesitas?</legend><div class="opciones">' +
          URGENCIAS.map(function (u) {
            return '<label class="opcion"><input type="radio" name="urgencia" value="' + u[0] + '"' +
              (valores.urgencia === u[0] ? " checked" : "") + ">" + esc(u[1]) + "</label>";
          }).join("") + "</div>" + campoError("urgencia") + "</fieldset>" +
          '<button type="submit" class="boton">' +
          (tipo === "cambio" ? "Enviar mi cambio" : "Enviar y que lo revisen") + "</button>" +
          '<button type="button" class="boton secundario" data-accion="cerrar-formulario">Ahora no</button>' +
          "</form></section>";
      }
      function listaSolicitudes() {
        var lista = solicitudes();
        if (!lista.length) return "";
        return '<h2 class="seccion">Tus solicitudes</h2><section class="tarjeta" style="margin-top:0">' +
          lista.map(function (s) {
            return '<article class="solicitud"><span class="etiqueta' +
              (s.estado === "lista" ? " verde" : s.estado === "recibida" ? " gris" : "") + '">' +
              esc(N.TEXTO_SOLICITUD[s.estado] || "Recibida") + "</span>" +
              "<h3>" + (s.tipo === "arreglo" ? "Arreglo" : "Cambio") + " · " + esc(s.categoria) + "</h3>" +
              "<p>" + esc(s.detalle) + "</p>" +
              '<p class="nota">' + esc(N.fechaLegible(s.fechaISO)) +
              (s.urgencia ? " · " + esc(textoUrgencia(s.urgencia)) : "") +
              (s.consumePlan === true ? " · Entra en tu plan" :
               s.requiereCotizacion === true ? " · Se cotiza antes de hacerlo" : "") + "</p>" +
              (s.respuesta ? '<div class="respuesta"><b>PixelAndina</b>' + esc(s.respuesta) + "</div>" : "") +
              "</article>";
          }).join("") + "</section>";
      }
      function planes(p) {
        var c = p.cuidado;
        /* Con cambios incluidos no se le vende nada otra vez. */
        if (c.plan && c.plan.cambiosMes && c.quedan > 0) {
          return '<h2 class="seccion">Tu cuidado</h2><section class="tarjeta" style="margin-top:0">' +
            "<h3>Plan " + esc(c.plan.nombre) + " · $" + c.plan.precio + " al mes</h3>" +
            "<p>" + esc(c.plan.resumen) + "</p>" +
            '<div class="cupo" style="margin-top:16px"><span class="numero">' + c.quedan + "</span>" +
            "<p><b>cambios menores te quedan</b><br>De " + c.plan.cambiosMes + " este mes" +
            (c.mes ? " (" + esc(c.mes) + ")" : "") + ".</p></div>" +
            '<p class="nota">Los cambios grandes o funciones nuevas se cotizan antes, siempre.</p></section>';
        }
        return '<h2 class="seccion">Cuidado mensual</h2>' +
          '<p class="intro">Desde <b>$9 al mes</b> tu página no se queda sola. Los cambios mensuales ' +
          "entran desde el plan Emprendedor, <b>$19 al mes</b>. Ningún plan es ilimitado y los cambios " +
          "grandes o funciones nuevas se cotizan antes.</p>" +
          '<div class="planes">' + N.PLANES.map(function (pl) {
            var actual = c.plan && c.plan.clave === pl.clave;
            return '<article class="plan' + (pl.clave === "emprendedor" ? " destacado" : "") + '">' +
              (actual ? '<span class="etiqueta verde">Tu plan de ahora</span>'
                      : pl.clave === "emprendedor" ? '<span class="etiqueta">Con cambios cada mes</span>' : "") +
              "<h3 style=\"margin-top:10px\">" + esc(pl.nombre) + "</h3>" +
              '<p class="precio">$' + pl.precio + " <small>al mes</small></p>" +
              "<p>" + esc(pl.resumen) + "</p><ul>" +
              pl.incluye.map(function (i) {
                return "<li>" + svg('<path d="m4.5 12.5 5 5 10-11"/>', 19) + "<span>" + esc(i) + "</span></li>";
              }).join("") + "</ul>" +
              (pl.nota ? '<p class="nota-plan">' + esc(pl.nota) + "</p>" : "") +
              (actual ? "" : '<button type="button" class="boton' +
                (pl.clave === "emprendedor" ? "" : " secundario") +
                '" data-plan="' + pl.clave + '">Quiero el plan ' + esc(pl.nombre) + "</button>") +
              "</article>";
          }).join("") + "</div>" +
          '<p class="nota">Al tocar un plan no se te cobra nada: queda tu pedido y el equipo te lo confirma.</p>';
      }
      function vistaAyuda(p) {
        var mensajes = (estado.mensajes || []).slice()
          .sort(function (a, b) { return N.msDe(a) - N.msDe(b); });
        return '<h1 class="titulo">Ayuda</h1>' +
          '<p class="intro">' + (p.entregada
            ? "Pide un cambio, cuéntanos si algo no funciona o escríbele al equipo."
            : "Escríbele al equipo. Tu página sigue en trabajo, así que los ajustes van dentro de lo que estamos haciendo.") +
          "</p>" + tarjetaSofi() +
          (p.entregada && !formulario
            ? '<div class="acciones"><button type="button" class="boton" data-formulario="cambio">Pedir un cambio</button>' +
              '<button type="button" class="boton secundario" data-formulario="arreglo">Algo no funciona</button></div>'
            : "") +
          formularioSolicitud(p) +
          (solicitudOk ? '<div class="exito" role="status"><b>Listo, quedó registrado.</b> ' +
            esc(solicitudOk) + "</div>" : "") +
          listaSolicitudes() +
          (p.entregada ? planes(p) : "") +
          '<h2 class="seccion">Escríbele al equipo</h2>' +
          (mensajes.length
            ? '<div class="hilo">' + mensajes.map(function (m) {
                return '<div class="mensaje' + (m.de === "cliente" ? " mio" : "") + '"><b>' +
                  (m.de === "cliente" ? "Tú" : "PixelAndina") + "</b><p>" + esc(m.mensaje) + "</p>" +
                  (m.fechaISO ? "<time>" + esc(N.fechaLegible(m.fechaISO)) + "</time>" : "") + "</div>";
              }).join("") + "</div>"
            : '<p class="intro">Aún no hay mensajes. Escribe el primero aquí abajo.</p>') +
          '<section class="tarjeta"><form id="forma-mensaje" novalidate>' +
          '<div class="campo" style="margin-top:0"><label for="mensaje">Tu mensaje</label>' +
          '<textarea id="mensaje" name="mensaje"' + atributosError("mensaje") + ">" +
          esc(valores.mensaje || "") + "</textarea>" + campoError("mensaje") + "</div>" +
          '<button type="submit" class="boton">Enviar mensaje</button></form></section>';
      }

      /* ---------- Sofi ---------- */
      function hojaSofi(p) {
        if (!sofiAbierta || !p) return "";
        return '<div class="velo" data-accion="velo"><section class="hoja-sofi" role="dialog" aria-modal="true" ' +
          'aria-label="Sofi, de PixelAndina"><header><span class="cara-sofi" aria-hidden="true">S</span>' +
          "<div><h2>Sofi · PixelAndina</h2><p>Respuestas automáticas con los datos de tu proyecto</p></div>" +
          '<button type="button" class="cerrar" data-accion="cerrar-sofi" aria-label="Cerrar">' +
          ICONOS.cerrar + "</button></header>" +
          '<div class="cuerpo-sofi" id="cuerpo-sofi">' +
          "<p>Hola" + (p.clienteNombre ? ", " + esc(p.clienteNombre) : "") +
          ". Toca una pregunta o escríbeme la tuya.</p>" +
          '<div class="rapidas">' + window.PortalSofi.RAPIDAS.map(function (q) {
            return '<button type="button" data-pregunta="' + esc(q) + '">' + esc(q) + "</button>";
          }).join("") + "</div>" +
          '<div class="hilo-sofi" aria-live="polite">' + hiloSofi.map(function (m, i) {
            return '<div class="burbuja' + (m.mia ? " mia" : "") + '"><p>' + esc(m.texto) + "</p>" +
              (m.accion ? '<button type="button" class="boton secundario" data-sofi-accion="' + i + '">' +
                esc(m.accion.texto) + "</button>" : "") + "</div>";
          }).join("") + "</div>" +
          '<p class="honesto">Soy una ayuda automática guiada: respondo solo con lo que consta en tu ' +
          "proyecto, no soy una persona. Si algo no me consta, te lo digo y dejo tu duda al equipo.</p></div>" +
          '<div class="pie-sofi"><form id="forma-sofi">' +
          '<label class="oculto" for="pregunta-sofi">Escríbele a Sofi</label>' +
          '<input id="pregunta-sofi" name="pregunta" autocomplete="off" placeholder="Escríbele a Sofi…">' +
          '<button type="submit" class="boton" aria-label="Enviar">' + ICONOS.enviar + "</button>" +
          "</form></div></section></div>";
      }
      function preguntarSofi(texto) {
        var p = proyecto();
        ultimaPregunta = texto;
        hiloSofi.push({ mia: true, texto: texto });
        var r = window.PortalSofi.responder(texto, p,
          { solicitudes: solicitudes(), avisos: avisos() });
        hiloSofi.push({ mia: false, texto: r.texto, accion: r.accion, pregunta: texto });
        pintar();
        var cuerpo = document.getElementById("cuerpo-sofi");
        if (cuerpo) cuerpo.scrollTop = cuerpo.scrollHeight;
      }

      /* ---------- Estados amables ---------- */
      function pantallaEstado() {
        var pantallas = {
          cargando: ['<div class="cargando" aria-hidden="true"></div>', "Abriendo tu portal",
                     "Un momento: estamos trayendo tu proyecto.", ""],
          vacio: ['<div class="icono">' + ICONOS.inicio + "</div>", "Tu proyecto se está preparando",
                  "Ya tienes tu acceso. Apenas tu proyecto esté creado, aquí verás cómo va tu página, " +
                  "qué sigue y tus pagos. No te mostramos cifras que todavía no existan.",
                  '<button type="button" class="boton" data-accion="reintentar">Mirar de nuevo</button>'],
          error: ['<div class="icono">' + ICONOS.ayuda + "</div>", "No pudimos abrir tu proyecto",
                  "Puede ser la conexión. Tu página y tus pagos no se pierden por esto: " +
                  "inténtalo otra vez en un momento.",
                  '<button type="button" class="boton" data-accion="reintentar">Intentarlo de nuevo</button>'],
          denegado: ['<div class="icono">' + ICONOS.ayuda + "</div>", "Este acceso no abre ese proyecto",
                     "Cada cliente ve solo lo suyo. Si crees que es un error, escríbele a PixelAndina " +
                     "y lo revisamos contigo; no hace falta que compartas tu clave con nadie.",
                     '<button type="button" class="boton" data-accion="reintentar">Volver</button>']
        };
        var x = pantallas[estado.fase] || pantallas.error;
        return '<section class="estado" role="status">' + x[0] + "<h1>" + x[1] + "</h1><p>" +
          x[2] + "</p>" + x[3] + "</section>";
      }

      function pintar() {
        var p = estado.fase === "listo" ? proyecto() : null;
        var cuerpo;
        if (!p) cuerpo = pantallaEstado();
        else if (vista === "avances") cuerpo = vistaAvances(p);
        else if (vista === "pagos") cuerpo = vistaPagos(p);
        else if (vista === "ayuda") cuerpo = vistaAyuda(p);
        else cuerpo = vistaInicio(p);
        raiz.innerHTML = cabecera(p) +
          '<main class="envoltura">' + cuerpo +
          (errorGeneral ? '<div class="error-general" role="alert">' + esc(errorGeneral) + "</div>" : "") +
          "</main>" + (p ? navegacion() : "") + hojaSofi(p);
        conectar();
      }

      function irA(nueva, form) {
        vista = nueva;
        formulario = form || null;
        errores = {}; errorGeneral = "";
        pintar();
        window.scrollTo(0, 0);
        if (formulario) {
          var destino = document.getElementById(formulario === "pago" ? "formulario-pago" : "formulario-solicitud");
          if (destino) destino.scrollIntoView({ block: "start" });
        }
      }
      function fallar(mensaje) {
        errorGeneral = mensaje || "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo; lo que escribiste sigue aquí.";
        pintar();
      }

      function conectar() {
        raiz.querySelectorAll("[data-vista]").forEach(function (b) {
          b.addEventListener("click", function () { irA(b.getAttribute("data-vista")); });
        });
        raiz.querySelectorAll("[data-formulario]").forEach(function (b) {
          b.addEventListener("click", function () {
            var f = b.getAttribute("data-formulario");
            irA(f === "pago" ? "pagos" : "ayuda", f);
          });
        });
        raiz.querySelectorAll("[data-punto]").forEach(function (b) {
          b.addEventListener("click", function () {
            var c = b.getAttribute("data-punto");
            puntosAbiertos[c] = !puntosAbiertos[c];
            pintar();
            var mismo = raiz.querySelector('[data-punto="' + c + '"]');
            if (mismo) mismo.focus();
          });
        });
        raiz.querySelectorAll("[data-plan]").forEach(function (b) {
          b.addEventListener("click", function () {
            var pl = N.planDe(b.getAttribute("data-plan"));
            if (!pl) return;
            Promise.resolve(adaptador.enviarMensaje(
              "Quiero activar el plan de cuidado " + pl.nombre + " ($" + pl.precio +
              " al mes). Confírmenme, por favor."))
              .then(function () {
                solicitudOk = "Quedó tu pedido del plan " + pl.nombre +
                  ". No se te cobró nada: el equipo te lo confirma en Ayuda.";
                pintar();
              }).catch(function () { fallar(); });
          });
        });
        raiz.querySelectorAll("[data-accion]").forEach(function (b) {
          b.addEventListener("click", function (e) {
            var a = b.getAttribute("data-accion");
            if (a === "abrir-sofi") { sofiAbierta = true; pintar();
              var i = document.getElementById("pregunta-sofi"); if (i) i.focus(); }
            else if (a === "cerrar-sofi") { sofiAbierta = false; pintar(); }
            else if (a === "velo" && e.target === b) { sofiAbierta = false; pintar(); }
            else if (a === "cerrar-formulario") { formulario = null; errores = {}; pintar(); }
            else if (a === "reintentar" && adaptador.reintentar) adaptador.reintentar();
          });
        });
        raiz.querySelectorAll("[data-pregunta]").forEach(function (b) {
          b.addEventListener("click", function () { preguntarSofi(b.getAttribute("data-pregunta")); });
        });
        raiz.querySelectorAll("[data-sofi-accion]").forEach(function (b) {
          b.addEventListener("click", function () {
            var m = hiloSofi[Number(b.getAttribute("data-sofi-accion"))];
            if (!m || !m.accion) return;
            if (m.accion.tipo === "vista") { sofiAbierta = false; irA(m.accion.vista); }
            else if (m.accion.tipo === "formulario") {
              sofiAbierta = false; irA("ayuda", m.accion.formulario);
            } else if (m.accion.tipo === "equipo") {
              Promise.resolve(adaptador.enviarMensaje(m.pregunta || ultimaPregunta))
                .then(function () {
                  hiloSofi.push({ mia: false, texto: "Listo: tu duda quedó para el equipo en Ayuda. " +
                    "Ahí mismo te responden." });
                  pintar();
                  var c = document.getElementById("cuerpo-sofi");
                  if (c) c.scrollTop = c.scrollHeight;
                }).catch(function () {
                  hiloSofi.push({ mia: false, texto: "No pude dejar la duda ahora. " +
                    "Escríbela en Ayuda, por favor." });
                  pintar();
                });
            }
          });
        });

        var formaSofi = document.getElementById("forma-sofi");
        if (formaSofi) formaSofi.addEventListener("submit", function (e) {
          e.preventDefault();
          var texto = (new FormData(formaSofi).get("pregunta") || "").toString().trim();
          if (texto) preguntarSofi(texto);
        });

        var formaPago = document.getElementById("forma-pago");
        if (formaPago) formaPago.addEventListener("submit", function (e) {
          e.preventDefault();
          var d = Object.fromEntries(new FormData(formaPago).entries());
          valores = d;
          var r = N.validarAviso(d, hoyISO());
          errores = r.errores;
          if (!r.valido) { pintar(); enfocarPrimerError(); return; }
          Promise.resolve(adaptador.avisarPago(r.aviso)).then(function () {
            formulario = null; valores = {}; errores = {};
            avisoOk = "Lo estamos revisando. Tu saldo baja cuando confirmemos la transferencia, no antes.";
            pintar();
          }).catch(function (err) { fallar(err && err.message); });
        });

        var formaSol = document.getElementById("forma-solicitud");
        if (formaSol) formaSol.addEventListener("submit", function (e) {
          e.preventDefault();
          var d = Object.fromEntries(new FormData(formaSol).entries());
          d.tipo = formaSol.getAttribute("data-tipo");
          valores = d;
          var r = N.validarSolicitud(d);
          errores = r.errores;
          if (!r.valido) { pintar(); enfocarPrimerError(); return; }
          Promise.resolve(adaptador.crearSolicitud(r.solicitud)).then(function () {
            var era = r.solicitud.tipo;
            formulario = null; valores = {}; errores = {};
            solicitudOk = era === "arreglo"
              ? "Tu arreglo quedó como «Recibida». Aquí mismo ves en qué va."
              : "Tu cambio quedó como «Recibida». Aquí mismo ves en qué va y si entra en tu plan o se cotiza.";
            pintar();
          }).catch(function (err) { fallar(err && err.message); });
        });

        var formaMsg = document.getElementById("forma-mensaje");
        if (formaMsg) formaMsg.addEventListener("submit", function (e) {
          e.preventDefault();
          var texto = (new FormData(formaMsg).get("mensaje") || "").toString();
          var r = N.validarMensaje(texto);
          if (!r.valido) { valores = { mensaje: texto }; errores = { mensaje: r.error }; pintar(); return; }
          Promise.resolve(adaptador.enviarMensaje(r.texto)).then(function () {
            valores = {}; errores = {}; pintar();
          }).catch(function (err) { valores = { mensaje: texto }; fallar(err && err.message); });
        });
      }
      function enfocarPrimerError() {
        var malo = raiz.querySelector('[aria-invalid="true"]') || raiz.querySelector(".error-campo");
        if (malo && malo.focus) malo.focus();
        if (malo) malo.scrollIntoView({ block: "center" });
      }

      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && sofiAbierta) { sofiAbierta = false; pintar(); }
      });

      pintar();
      return {
        actualizar: function (nuevo) { estado = nuevo; pintar(); },
        /* Solo para las pruebas locales de la revisión. */
        _prueba: { preguntarSofi: preguntarSofi, irA: irA,
                   hilo: function () { return hiloSofi; } }
      };
    }
  };
})();
