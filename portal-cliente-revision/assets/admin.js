/* PixelAndina · Panel interno del portal (REVISIÓN).
   La misma pantalla para la demo ficticia (guarda solo en este
   navegador) y para el modo real (escribe solo con sesión de
   administrador comprobada por el servidor). */
(function () {
  "use strict";
  var N = window.PortalNucleo, esc = N.esc;

  function dolares(centavos) {
    return typeof centavos === "number" ? (centavos / 100).toFixed(2).replace(".", ",") : "";
  }
  function opciones(lista, actual) {
    return lista.map(function (x) {
      var valor = Array.isArray(x) ? x[0] : x, texto = Array.isArray(x) ? x[1] : x;
      return '<option value="' + esc(valor) + '"' + (valor === actual ? " selected" : "") +
        ">" + esc(texto) + "</option>";
    }).join("");
  }

  window.PortalAdmin = {
    montar: function (adaptador) {
      var raiz = document.getElementById("admin");
      var proyectos = adaptador.proyectos || [];
      var idActual = proyectos.length ? (proyectos[0].id || proyectos[0].docId) : "";
      var extras = { instruccionesPago: "", avisos: [], solicitudes: [], aviso: "" };
      var mensaje = "", error = "";

      function proyecto() {
        return proyectos.filter(function (p) { return (p.id || p.docId) === idActual; })[0] || null;
      }
      function cargar() {
        return Promise.resolve(adaptador.cargarProyecto(idActual)).then(function (x) {
          extras = x || extras; pintar();
        }).catch(function () { pintar(); });
      }

      function pintar() {
        var p = proyecto();
        if (!p) {
          raiz.innerHTML = '<main class="envoltura"><section class="estado"><h1>Sin proyectos</h1>' +
            "<p>No hay ningún proyecto para actualizar aquí.</p></section></main>";
          return;
        }
        var pg = p.pagos || {}, cuidado = p.cuidado || {}, entrega = p.entrega || {};
        raiz.innerHTML =
        '<header class="cabecera"><div class="dentro"><div class="marca">' +
        '<svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">' +
        '<path d="M4 32 15 10l6 11 4-6 11 17Z" fill="#4338CA"/><path d="M15 10l6 11-4 2-4-6Z" fill="#6D28D9"/></svg>' +
        "<span>PixelAndina<small>Panel del portal · revisión</small></span></div>" +
        (adaptador.salir ? '<button type="button" class="boton secundario chico salir" id="salir">Salir</button>' : "") +
        "</div></header>" +
        '<main class="envoltura">' +
        '<h1 class="titulo">Actualizar un proyecto</h1>' +
        '<p class="intro">' + (adaptador.esDemo
          ? "Demo ficticia: todo se guarda solo en este navegador y se ve enseguida en el portal de ejemplo."
          : "Modo real: lo que guardes aquí es lo que ve ese cliente. Sin datos internos en su ficha.") + "</p>" +
        (mensaje ? '<div class="exito" role="status">' + esc(mensaje) + "</div>" : "") +
        (error ? '<div class="error-general" role="alert">' + esc(error) + "</div>" : "") +
        (extras.aviso ? '<div class="aviso-caja"><b>Ojo</b><p>' + esc(extras.aviso) + "</p></div>" : "") +

        '<section class="tarjeta"><div class="campo" style="margin-top:0">' +
        '<label for="proyecto">Proyecto</label><select id="proyecto">' +
        proyectos.map(function (x) {
          var id = x.id || x.docId;
          return '<option value="' + esc(id) + '"' + (id === idActual ? " selected" : "") + ">" +
            esc(x.negocio || x.proyecto || id) + "</option>";
        }).join("") + "</select></div></section>" +

        '<form id="forma-admin" novalidate>' +
        '<h2 class="seccion">Lo que ve el cliente al entrar</h2><section class="tarjeta" style="margin-top:0">' +
        '<div class="fila-admin">' +
        '<div class="campo"><label for="etapa">Etapa</label><select id="etapa" name="etapa">' +
        opciones(N.ETAPAS, N.etapaDe(p)) + "</select></div>" +
        '<div class="campo"><label for="tipoServicio">Tipo de servicio</label>' +
        '<select id="tipoServicio" name="tipoServicio">' +
        opciones([["", "Sin definir"], ["landing", "Página con WhatsApp"],
                  ["catalogo", "Catálogo"], ["panel", "Panel"]], p.tipoServicio || "") +
        "</select></div></div>" +
        '<div class="campo"><label for="descripcion">Cómo va, en palabras del cliente</label>' +
        '<textarea id="descripcion" name="descripcion">' + esc(p.descripcion || "") + "</textarea></div>" +
        '<div class="campo"><label for="proximoPaso">Qué sigue</label>' +
        '<textarea id="proximoPaso" name="proximoPaso">' + esc(p.proximoPaso || "") + "</textarea></div>" +
        '<div class="campo"><label for="enlacePagina">Enlace de su página publicada' +
        '<span class="ayuda">Completo y con https. Vacío si aún no está publicada.</span></label>' +
        '<input id="enlacePagina" name="enlacePagina" value="' + esc(p.enlacePagina || "") + '"></div></section>' +

        '<h2 class="seccion">Los 8 puntos de la entrega</h2><section class="tarjeta" style="margin-top:0">' +
        '<p class="nota" style="margin-top:0">Estados honestos: listo solo con evidencia y fecha.</p>' +
        N.PUNTOS.map(function (def) {
          var g = entrega[def.clave] || {};
          return '<div class="punto-admin"><h3>' + esc(def.titulo) + "</h3>" +
            '<div class="fila-admin">' +
            '<div class="campo"><label for="e-' + def.clave + '">Estado</label>' +
            '<select id="e-' + def.clave + '" name="punto-' + def.clave + '-estado">' +
            opciones([["falta", "Falta"], ["en_curso", "Estamos en esto"], ["listo", "Listo"]],
                     g.estado || "falta") + "</select></div>" +
            '<div class="campo"><label for="f-' + def.clave + '">Fecha</label>' +
            '<input id="f-' + def.clave + '" type="date" name="punto-' + def.clave + '-fecha" value="' +
            esc((g.fechaISO || "").slice(0, 10)) + '"></div></div>' +
            '<div class="campo"><label for="d-' + def.clave + '">Detalle para el cliente</label>' +
            '<input id="d-' + def.clave + '" name="punto-' + def.clave + '-detalle" value="' +
            esc(g.detalle || "") + '"></div>' +
            '<div class="campo"><label for="v-' + def.clave + '">Evidencia</label>' +
            '<input id="v-' + def.clave + '" name="punto-' + def.clave + '-evidencia" value="' +
            esc(g.evidencia || "") + '"></div></div>';
        }).join("") + "</section>" +

        '<h2 class="seccion">Pagos</h2><section class="tarjeta" style="margin-top:0">' +
        '<p class="nota" style="margin-top:0">Lo pagado es solo lo confirmado en cuenta. Un aviso del ' +
        "cliente no suma hasta que lo confirmes abajo.</p>" +
        '<div class="fila-admin">' +
        '<div class="campo"><label for="total">Precio total (dólares)</label>' +
        '<input id="total" name="total" inputmode="decimal" value="' + dolares(pg.totalCentavos) + '"></div>' +
        '<div class="campo"><label for="pagado">Confirmado en cuenta (dólares)</label>' +
        '<input id="pagado" name="pagado" inputmode="decimal" value="' + dolares(pg.pagadoCentavos) + '"></div></div>' +
        '<label class="casilla"><input type="checkbox" name="instruccionesHabilitadas"' +
        (pg.instruccionesHabilitadas ? " checked" : "") +
        "><span>Mostrarle a este cliente los datos para transferir</span></label>" +
        '<div class="campo"><label for="instrucciones">Datos para transferir' +
        '<span class="ayuda">Se guardan aparte de la ficha del proyecto y solo los ve este cliente, ' +
        "cuando la casilla está encendida. Nunca van en el código.</span></label>" +
        '<textarea id="instrucciones" name="instrucciones">' + esc(extras.instruccionesPago || "") +
        "</textarea></div></section>" +

        '<h2 class="seccion">Cuidado mensual</h2><section class="tarjeta" style="margin-top:0">' +
        '<div class="fila-admin">' +
        '<div class="campo"><label for="plan">Plan</label><select id="plan" name="plan">' +
        opciones([["", "Sin plan"]].concat(N.PLANES.map(function (pl) {
          return [pl.clave, pl.nombre + " · $" + pl.precio + "/mes"];
        })), cuidado.plan || "") + "</select></div>" +
        '<div class="campo"><label for="cambiosUsados">Cambios usados este mes</label>' +
        '<input id="cambiosUsados" name="cambiosUsados" type="number" min="0" max="31" value="' +
        esc(cuidado.cambiosUsadosMes == null ? 0 : cuidado.cambiosUsadosMes) + '"></div></div>' +
        '<div class="campo"><label for="mes">Mes del cupo</label>' +
        '<input id="mes" name="mes" value="' + esc(cuidado.mes || "") + '" placeholder="diciembre de 2026"></div>' +
        "</section>" +

        '<h2 class="seccion">Publicar un avance nuevo</h2><section class="tarjeta" style="margin-top:0">' +
        '<p class="nota" style="margin-top:0">Solo si escribes un título. Los avances anteriores quedan.</p>' +
        '<div class="campo"><label for="av-titulo">Título</label><input id="av-titulo" name="avanceTitulo"></div>' +
        '<div class="campo"><label for="av-detalle">Detalle</label><textarea id="av-detalle" name="avanceDetalle"></textarea></div>' +
        '<div class="fila-admin">' +
        '<div class="campo"><label for="av-enlace">Enlace (https)</label><input id="av-enlace" name="avanceEnlace"></div>' +
        '<div class="campo"><label for="av-fecha">Fecha</label><input id="av-fecha" type="date" name="avanceFecha"></div>' +
        "</div></section>" +
        '<div class="barra-guardar"><button type="submit" class="boton">Guardar lo que ve el cliente</button></div>' +
        "</form>" +

        '<h2 class="seccion">Avisos de pago</h2><section class="tarjeta" style="margin-top:0">' +
        ((extras.avisos || []).length ? extras.avisos.map(function (a) {
          return '<div class="punto-admin"><h3>' + N.dinero(a.montoCentavos) + " · " +
            esc(N.TEXTO_AVISO[a.estado] || a.estado) + "</h3><p>" +
            esc(N.fechaLegible(a.fechaISO)) + " · Comprobante " + esc(a.referencia) +
            (a.nota ? " · " + esc(a.nota) : "") + "</p>" +
            (a.estado === "acreditado" ? '<p class="nota">Ya sumó a lo confirmado.</p>'
              : '<div class="acciones"><button type="button" class="boton" data-confirmar="' + esc(a.id) +
                '">Está en cuenta: confirmar</button>' +
                '<button type="button" class="boton secundario" data-no-encontrado="' + esc(a.id) +
                '">No lo encuentro todavía</button></div>') + "</div>";
        }).join("") : "<p>Ningún aviso de pago de este cliente.</p>") + "</section>" +

        '<h2 class="seccion">Cambios y arreglos pedidos</h2><section class="tarjeta" style="margin-top:0">' +
        ((extras.solicitudes || []).length ? extras.solicitudes.map(function (s) {
          return '<form class="punto-admin forma-solicitud-admin" data-id="' + esc(s.id) + '">' +
            "<h3>" + (s.tipo === "arreglo" ? "Arreglo" : "Cambio") + " · " + esc(s.categoria) + "</h3>" +
            "<p>" + esc(s.detalle) + "</p>" +
            '<p class="nota">' + esc(N.fechaLegible(s.fechaISO)) + " · " + esc(s.urgencia || "") + "</p>" +
            '<div class="fila-admin">' +
            '<div class="campo"><label>Estado</label><select name="estado">' +
            opciones(Object.keys(N.TEXTO_SOLICITUD).map(function (k) { return [k, N.TEXTO_SOLICITUD[k]]; }),
                     s.estado || "recibida") + "</select></div>" +
            '<div class="campo"><label>¿Cómo se cobra?</label><select name="cobro">' +
            opciones([["sin_decidir", "Sin decidir"], ["plan", "Consume un cambio del plan"],
                      ["cotizar", "Requiere cotización"], ["sin_costo", "Sin costo"]],
                     s.consumePlan === true ? "plan" : s.requiereCotizacion === true ? "cotizar" :
                     s.consumePlan === false && s.requiereCotizacion === false ? "sin_costo" : "sin_decidir") +
            "</select></div></div>" +
            '<div class="campo"><label>Respuesta para el cliente</label>' +
            '<textarea name="respuesta">' + esc(s.respuesta || "") + "</textarea></div>" +
            '<button type="submit" class="boton secundario">Guardar esta solicitud</button></form>';
        }).join("") : "<p>Ninguna solicitud de este cliente.</p>") + "</section>" +
        "</main>";
        conectar(p);
      }

      function conectar(p) {
        var selector = document.getElementById("proyecto");
        if (selector) selector.addEventListener("change", function () {
          idActual = selector.value; mensaje = ""; error = ""; cargar();
        });
        var salir = document.getElementById("salir");
        if (salir) salir.addEventListener("click", adaptador.salir);

        document.getElementById("forma-admin").addEventListener("submit", function (e) {
          e.preventDefault();
          var d = Object.fromEntries(new FormData(e.target).entries());
          error = ""; mensaje = "";
          var enlace = (d.enlacePagina || "").trim();
          if (enlace && !N.enlaceSeguro(enlace)) {
            error = "El enlace de la página debe ser completo y con https."; pintar(); return;
          }
          var total = d.total ? N.montoACentavos(d.total) : null;
          var pagado = d.pagado ? N.montoACentavos(d.pagado) : null;
          if ((d.total && total === null) || (d.pagado && pagado === null)) {
            error = "Revisa los montos: dólares con coma, por ejemplo 129,00."; pintar(); return;
          }
          var entrega = {};
          var faltaEvidencia = "";
          N.PUNTOS.forEach(function (def) {
            var estado = d["punto-" + def.clave + "-estado"];
            entrega[def.clave] = {
              estado: estado,
              detalle: (d["punto-" + def.clave + "-detalle"] || "").trim(),
              evidencia: (d["punto-" + def.clave + "-evidencia"] || "").trim(),
              fechaISO: d["punto-" + def.clave + "-fecha"] || ""
            };
            if (estado === "listo" && (!entrega[def.clave].evidencia || !entrega[def.clave].fechaISO)) {
              faltaEvidencia = def.titulo;
            }
          });
          if (faltaEvidencia) {
            error = "«" + faltaEvidencia + "» está en Listo sin evidencia o sin fecha. " +
                    "Un punto listo siempre lleva las dos.";
            pintar(); return;
          }
          var cambios = {
            etapa: d.etapa, tipoServicio: d.tipoServicio,
            descripcion: (d.descripcion || "").trim(),
            proximoPaso: (d.proximoPaso || "").trim(),
            enlacePagina: enlace, entrega: entrega,
            cuidado: {
              plan: d.plan || "",
              cambiosUsadosMes: Math.max(0, Number(d.cambiosUsados) || 0),
              mes: (d.mes || "").trim()
            }
          };
          if (total !== null) {
            cambios.pagos = Object.assign({}, p.pagos || {}, {
              moneda: "USD", totalCentavos: total,
              pagadoCentavos: pagado === null ? 0 : pagado,
              instruccionesHabilitadas: d.instruccionesHabilitadas === "on"
            });
          }
          if ((d.avanceTitulo || "").trim()) {
            var avEnlace = (d.avanceEnlace || "").trim();
            if (avEnlace && !N.enlaceSeguro(avEnlace)) {
              error = "El enlace del avance debe ser completo y con https."; pintar(); return;
            }
            cambios.avances = (p.avances || []).concat([{
              titulo: d.avanceTitulo.trim(), detalle: (d.avanceDetalle || "").trim(),
              enlace: avEnlace, fechaISO: d.avanceFecha || new Date().toISOString().slice(0, 10)
            }]);
          }
          Promise.resolve(adaptador.guardar(idActual, cambios, (d.instrucciones || "").trim()))
            .then(function (nota) {
              Object.assign(p, cambios);
              mensaje = nota || "Guardado. Eso es lo que ve el cliente ahora.";
              return cargar();
            })
            .catch(function (err) {
              error = (err && err.message) || "No se pudo guardar."; pintar();
            });
        });

        raiz.querySelectorAll("[data-confirmar],[data-no-encontrado]").forEach(function (b) {
          b.addEventListener("click", function () {
            var confirmar = b.hasAttribute("data-confirmar");
            var id = b.getAttribute(confirmar ? "data-confirmar" : "data-no-encontrado");
            var aviso = (extras.avisos || []).filter(function (a) { return a.id === id; })[0];
            if (!aviso) return;
            Promise.resolve(adaptador.resolverAviso(idActual, aviso, confirmar))
              .then(function () {
                mensaje = confirmar
                  ? "Pago confirmado y sumado a lo confirmado del cliente."
                  : "Quedó anotado que todavía no se encuentra. El saldo no bajó.";
                return cargar();
              })
              .catch(function (err) { error = (err && err.message) || "No se pudo guardar."; pintar(); });
          });
        });

        raiz.querySelectorAll(".forma-solicitud-admin").forEach(function (f) {
          f.addEventListener("submit", function (e) {
            e.preventDefault();
            var d = Object.fromEntries(new FormData(f).entries());
            var s = (extras.solicitudes || []).filter(function (x) {
              return x.id === f.getAttribute("data-id");
            })[0];
            if (!s) return;
            var cambios = {
              estado: d.estado, respuesta: (d.respuesta || "").trim(),
              consumePlan: d.cobro === "plan" ? true : d.cobro === "sin_decidir" ? null : false,
              requiereCotizacion: d.cobro === "cotizar" ? true : d.cobro === "sin_decidir" ? null : false
            };
            Promise.resolve(adaptador.guardarSolicitud(idActual, s, cambios))
              .then(function () { mensaje = "Solicitud guardada. El cliente ya ve ese estado."; return cargar(); })
              .catch(function (err) { error = (err && err.message) || "No se pudo guardar."; pintar(); });
          });
        });
      }

      cargar();
      return { _prueba: { pintar: pintar, cargar: cargar } };
    }
  };
})();
