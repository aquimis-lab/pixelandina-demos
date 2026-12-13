/* Panel interno (REVISIÓN) — demo ficticia: solo este navegador. */
(function () {
  "use strict";
  var datos = window.PortalDemo.cargar();
  function proyecto(id) {
    return datos.proyectos.filter(function (p) { return p.id === id; })[0];
  }
  function guardar() { window.PortalDemo.guardar(datos); }

  window.PortalAdmin.montar({
    esDemo: true,
    proyectos: datos.proyectos,
    cargarProyecto: function (id) {
      return {
        instruccionesPago: datos.instrucciones[id] || "",
        avisos: (datos.avisos || []).filter(function (a) { return a.proyectoId === id; }),
        solicitudes: (datos.solicitudes || []).filter(function (s) { return s.proyectoId === id; })
      };
    },
    guardar: function (id, cambios, instrucciones) {
      Object.assign(proyecto(id), cambios);
      datos.instrucciones[id] = instrucciones;
      guardar();
    },
    resolverAviso: function (id, aviso, confirmado) {
      var p = proyecto(id);
      aviso.estado = confirmado ? "acreditado" : "no_encontrado";
      if (confirmado) {
        p.pagos = p.pagos || { totalCentavos: 0, pagadoCentavos: 0, movimientos: [] };
        p.pagos.pagadoCentavos = (p.pagos.pagadoCentavos || 0) + aviso.montoCentavos;
        p.pagos.movimientos = (p.pagos.movimientos || []).concat([{
          id: "m-" + aviso.id, montoCentavos: aviso.montoCentavos,
          fechaISO: aviso.fechaISO, referencia: aviso.referencia,
          estado: "acreditado", concepto: "Pago confirmado"
        }]);
      }
      guardar();
    },
    guardarSolicitud: function (id, solicitud, cambios) {
      var p = proyecto(id);
      /* El cupo baja una sola vez: al marcar que consume el plan. */
      if (cambios.consumePlan === true && solicitud.consumePlan !== true && p.cuidado) {
        p.cuidado.cambiosUsadosMes = (p.cuidado.cambiosUsadosMes || 0) + 1;
      }
      Object.assign(solicitud, cambios);
      guardar();
    }
  });
})();
