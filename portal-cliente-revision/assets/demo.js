/* Portal del cliente (REVISIÓN) — demo ficticia.
   Todo vive en este navegador: sin ingreso, sin datos reales y
   sin escribir nunca en el panel de verdad. */
(function () {
  "use strict";
  var datos = window.PortalDemo.cargar();
  var parametros = new URLSearchParams(window.location.search);
  var escenarios = {
    "en-curso": "ejemplo-en-curso",
    "listo": "ejemplo-listo",
    "sin-cambios": "ejemplo-sin-cambios"
  };
  var ejemplo = parametros.get("ejemplo") || "en-curso";
  var selector = document.getElementById("selector-ejemplo");
  if (selector) {
    selector.value = ejemplo;
    selector.addEventListener("change", function () {
      var p = new URLSearchParams(window.location.search);
      p.set("ejemplo", selector.value);
      p.delete("vista"); p.delete("formulario"); p.delete("sofi");
      window.location.search = p.toString();
    });
  }
  var reiniciar = document.getElementById("reiniciar-demo");
  if (reiniciar) reiniciar.addEventListener("click", function () {
    datos = window.PortalDemo.reiniciar();
    portal.actualizar(estado());
  });

  function proyectoActual() {
    var id = escenarios[ejemplo];
    return datos.proyectos.filter(function (p) { return p.id === id; })[0] || null;
  }
  function estado() {
    if (ejemplo === "vacio" || ejemplo === "error" || ejemplo === "denegado") {
      return { fase: ejemplo };
    }
    var p = proyectoActual();
    if (!p) return { fase: "vacio" };
    return {
      fase: "listo", proyecto: p,
      instruccionesPago: datos.instrucciones[p.id] || "",
      mensajes: datos.mensajes[p.id] || [],
      avisos: (datos.avisos || []).filter(function (a) { return a.proyectoId === p.id; }),
      solicitudes: (datos.solicitudes || []).filter(function (s) { return s.proyectoId === p.id; })
    };
  }
  function guardarYpintar() {
    window.PortalDemo.guardar(datos);
    portal.actualizar(estado());
  }
  function nuevoId(prefijo) { return prefijo + "-" + Date.now().toString(36); }

  var portal = window.PortalPA.montar({
    estado: estado(),
    reintentar: function () {
      var p = new URLSearchParams(window.location.search);
      p.set("ejemplo", "en-curso"); p.delete("vista");
      window.location.search = p.toString();
    },
    avisarPago: function (aviso) {
      aviso.id = nuevoId("aviso");
      aviso.proyectoId = proyectoActual().id;
      datos.avisos.push(aviso);
      guardarYpintar();
    },
    crearSolicitud: function (solicitud) {
      solicitud.id = nuevoId("solicitud");
      solicitud.proyectoId = proyectoActual().id;
      solicitud.fechaISO = new Date().toISOString();
      solicitud.consumePlan = null;
      solicitud.requiereCotizacion = null;
      solicitud.respuesta = "";
      datos.solicitudes.push(solicitud);
      guardarYpintar();
    },
    enviarMensaje: function (texto) {
      var p = proyectoActual();
      if (!datos.mensajes[p.id]) datos.mensajes[p.id] = [];
      datos.mensajes[p.id].push({ de: "cliente", mensaje: texto, fechaISO: new Date().toISOString() });
      guardarYpintar();
    }
  });
  window._portalRevision = portal;
})();
