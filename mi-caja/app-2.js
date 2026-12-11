"use strict";
function vClienteForm(){
  var c = ui.id ? customer(ui.id) : null;
  var key = "cliente-" + (c ? c.id : "nuevo");
  var d = draftOf(key, c ? { nombre:c.name, telefono:c.phone||"", nota:c.note||"" }
                         : { nombre:"", telefono:"", nota:"" });
  return backBtn(c ? "cliente" : "fiado", "Volver", c ? c.id : "") +
    '<div class="narrow"><h2>' + (c ? "Editar cliente" : "Nuevo cliente") + '</h2>' +
    '<form data-form="cliente" data-draft="' + esc(key) + '" data-id="' + esc(c ? c.id : "") + '" novalidate>' +
    field("Nombre","nombre",d.nombre,'maxlength="80" autocomplete="name" placeholder="Ejemplo: María Fernanda"') +
    field("WhatsApp (opcional)","telefono",d.telefono,'type="tel" inputmode="tel" autocomplete="tel" placeholder="099 123 4567"',"Con el número, el recordatorio de deuda sale con un toque.") +
    field("Nota (opcional)","nota",d.nota,'maxlength="160" autocomplete="off" placeholder="Ejemplo: vive frente al parque, paga los viernes"') +
    '<div class="stack"><button type="submit" class="btn huge">' + icon("check") + 'Guardar cliente</button></div>' +
    '</form></div>';
}
function vAbono(){
  var c = customer(ui.id);
  if (!c) return backBtn("fiado","Volver al fiado");
  var saldo = customerBalance(c.id);
  var key = "abono-" + c.id;
  var d = draftOf(key, { monto:"", metodo:"Efectivo", nota:"" });
  return backBtn("cliente","Volver a su cuenta",c.id) +
    '<div class="narrow"><h2>Abono de ' + esc(c.name) + '</h2>' +
    '<section class="sheet"><p style="margin:0"><span class="tag warn">Debe</span> <span class="num-big">' + esc(money(saldo)) + '</span></p>' +
    '<button type="button" class="btn ghost" data-act="abono-todo" data-id="' + esc(c.id) + '">Va a pagar todo (' + esc(money(saldo)) + ')</button></section>' +
    '<form data-form="abono" data-draft="' + esc(key) + '" data-id="' + esc(c.id) + '" novalidate>' +
    field("¿Cuánto abona? En dólares","monto",d.monto,'class="money" inputmode="decimal" autocomplete="off" placeholder="Escribe el monto"') +
    '<fieldset><legend>¿Cómo te paga?</legend><div class="radios">' +
      radio("metodo","Efectivo","Efectivo","cash",d.metodo) + radio("metodo","Transferencia","Transferencia","chat",d.metodo) +
    '</div></fieldset>' +
    field("Nota (opcional)","nota",d.nota,'maxlength="160" autocomplete="off" placeholder="Ejemplo: abono de la quincena"') +
    '<div class="stack"><button type="submit" class="btn huge">' + icon("check") + 'Guardar abono</button></div>' +
    '</form></div>';
}
function receiptText(p){
  var c = customer(p.customerId), negocio = S.settings.negocio || "Mi tienda";
  var saldo = customerBalance(p.customerId);
  return "Comprobante de abono — " + negocio + "\n" +
    "Cliente: " + (c ? c.name : "") + "\n" +
    "Abono: " + money(p.amount) + " en " + (p.method||"Efectivo").toLowerCase() + "\n" +
    "Fecha: " + fechaCorta(p.ts) + ", " + horaTxt(p.ts) + "\n" +
    (saldo > 0 ? "Saldo que queda: " + money(saldo) : "Cuenta al día. ¡Gracias!") +
    "\nGracias por tu pago.";
}
function downloadReceipt(p){
  var c = customer(p.customerId), negocio = S.settings.negocio || "Mi tienda";
  var saldo = customerBalance(p.customerId);
  var cv = document.createElement("canvas"); cv.width = 820; cv.height = 620;
  var x = cv.getContext("2d");
  x.fillStyle = "#ffffff"; x.fillRect(0,0,820,620);
  var g = x.createLinearGradient(0,0,820,140);
  g.addColorStop(0,"#312e81"); g.addColorStop(.6,"#4338ca"); g.addColorStop(1,"#6d28d9");
  x.fillStyle = g; x.fillRect(0,0,820,150);
  x.fillStyle = "#ffffff"; x.font = "800 40px system-ui, sans-serif";
  x.fillText("Comprobante de abono", 48, 70);
  x.font = "400 28px system-ui, sans-serif"; x.fillStyle = "#d6d3f5";
  x.fillText(String(negocio).slice(0,42), 48, 115);
  x.fillStyle = "#475569"; x.font = "700 24px system-ui, sans-serif";
  x.fillText("CLIENTE", 48, 215);
  x.fillStyle = "#172033"; x.font = "800 38px system-ui, sans-serif";
  x.fillText(String(c ? c.name : "").slice(0,34), 48, 262);
  x.fillStyle = "#475569"; x.font = "700 24px system-ui, sans-serif";
  x.fillText("ABONO RECIBIDO", 48, 330);
  x.fillStyle = "#166534"; x.font = "850 64px system-ui, sans-serif";
  x.fillText(money(p.amount), 48, 398);
  x.fillStyle = "#172033"; x.font = "400 28px system-ui, sans-serif";
  x.fillText("En " + (p.method||"Efectivo").toLowerCase() + " · " + fechaCorta(p.ts) + ", " + horaTxt(p.ts), 48, 452);
  x.font = "800 30px system-ui, sans-serif";
  x.fillText(saldo > 0 ? "Saldo que queda: " + money(saldo) : "Cuenta al día. ¡Gracias!", 48, 512);
  x.strokeStyle = "#c7cdd9"; x.setLineDash([8,8]); x.beginPath(); x.moveTo(48,548); x.lineTo(772,548); x.stroke();
  x.fillStyle = "#475569"; x.font = "400 23px system-ui, sans-serif";
  x.fillText("Gracias por tu pago · Mi Caja de PixelAndina", 48, 588);
  cv.toBlob(function(blob){
    if (!blob){ showToast("No se pudo crear la imagen en este navegador."); return; }
    downloadBlob(blob, "comprobante-abono-" + dateKey(new Date(p.ts)) + ".png");
    showToast("Comprobante descargado como imagen.");
  }, "image/png");
}
function downloadBlob(blob, name){
  var a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 800);
}
function copyText(text, okMsg){
  function fallback(){
    var t = document.createElement("textarea");
    t.value = text; t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select();
    try{ document.execCommand("copy"); showToast(okMsg); }
    catch(e){ showToast("No se pudo copiar. Mantén presionado el texto para copiarlo a mano."); }
    t.remove();
  }
  if (navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(function(){ showToast(okMsg); }, fallback);
  } else fallback();
}

function shareText(text, title, okMsg){
  if (navigator.share){
    navigator.share({ title:title, text:text }).catch(function(e){
      if (!e || e.name !== "AbortError") copyText(text, okMsg);
    });
  } else copyText(text, okMsg);
}

/* ---------- Más, gastos y compras ---------- */
function vMas(){
  return '<h2>Más</h2><p class="muted">El resto de tu caja: gastos, reportes, historial y ajustes.</p>' +
    '<div class="menu-grid">' +
      menuCard("gastos","cash","Gastos y compras","Mercadería, arriendo, luz: lo que sale de la caja.") +
      menuCard("reportes","chart","Reportes","Cuánto vendiste, cuánto ganaste y qué se mueve más.") +
      menuCard("cierre","clock","Cerrar el día","El resumen de hoy y si el efectivo cuadra.") +
      menuCard("historial","clock","Historial","Ventas, anulaciones y ajustes. Nada se borra sin rastro.") +
      menuCard("ajustes","gear","Ajustes","Tu negocio, respaldo de datos e instalar la app.") +
      menuCard("ayuda","help","Ayuda","Preguntas frecuentes y soporte por WhatsApp.") +
    '</div>' +
    '<div class="note"><p style="margin:0"><strong>Tus datos viven en este teléfono.</strong> ' +
    'Haz un respaldo de vez en cuando en Ajustes: es un archivo tuyo, que puedes guardar donde quieras.</p></div>';
}
var EXPENSE_CATS = [
  ["Mercadería","cart"],["Arriendo","home2"],["Luz y agua","bulb"],["Transporte","truck"],
  ["Ayudante","user"],["Comida","food"],["Otros","tag"]
];
function catIcon(cat){
  for (var i=0;i<EXPENSE_CATS.length;i++) if (EXPENSE_CATS[i][0] === cat) return EXPENSE_CATS[i][1];
  return "tag";
}
function vGastos(){
  var q = norm(ui.q);
  var lista = S.expenses.filter(function(e){
    if (ui.expFilter === "gasto" && e.kind !== "gasto") return false;
    if (ui.expFilter === "compra" && e.kind !== "compra") return false;
    return !q || norm((e.desc||"") + " " + (e.cat||"") + " " + (e.provider||"")).indexOf(q) >= 0;
  }).slice().sort(function(a,b){ return b.date.localeCompare(a.date) || b.ts-a.ts; });
  var mes = reportData(periodRange("mes"));
  var head = '<h2>Gastos y compras</h2><p class="muted">Este mes ha salido de la caja <strong>' + esc(money(mes.gastosTotal)) + '</strong>.</p>';
  if (!S.expenses.length){
    return head + '<div class="empty"><p class="big">Aún no registras gastos</p>' +
      '<p class="muted">Anota la mercadería, el arriendo y la luz. Así sabrás si la tienda de verdad está dejando.</p>' +
      '<div class="stack"><button type="button" class="btn huge" data-act="go" data-v="gasto-form">' + icon("plus") + 'Registrar mi primer gasto</button></div></div>';
  }
  return head + searchBar("Buscar un gasto…") +
    chips([["todos","Todos"],["gasto","Gastos"],["compra","Compras"]], ui.expFilter, "exp-filter") +
    (lista.length ? '<ul class="list">' + lista.slice(0,80).map(function(e){
        var p = e.productId ? product(e.productId) : null;
        return '<li><div class="item"><span class="iconbox amber">' + icon(catIcon(e.cat)) + '</span>' +
          '<span class="grow"><span class="t">' + esc(e.desc || e.cat) + '</span>' +
          '<span class="d" style="display:block">' + esc(e.cat) + ' · ' + esc(fechaCorta(e.date)) +
          (e.provider ? " · " + esc(e.provider) : "") +
          (p && e.qtyAdded ? " · sumó " + esc(qtyTxt(e.qtyAdded)) + " a " + esc(p.name) : "") + '</span>' +
          (e.voided ? '<span class="tag bad">Anulado' + (e.voidReason ? ": " + esc(e.voidReason) : "") + '</span>'
                    : '<span class="tag info">' + (e.kind==="compra" ? "Compra" : "Gasto") + ' · ' + esc(e.method||"Efectivo") + '</span>') +
          '</span><span class="amt">− ' + esc(money(e.amount)) + '</span></div>' +
          (e.voided ? '' : '<details><summary>Editar o anular</summary><div class="body">' +
            '<div class="stack"><button type="button" class="btn sec" data-act="go" data-v="gasto-form" data-id="' + esc(e.id) + '">Editar</button></div>' +
            '<form data-form="anular-gasto" data-id="' + esc(e.id) + '" novalidate>' +
            field("Motivo para anular","motivo","","maxlength=\"120\" placeholder=\"Ejemplo: lo registré dos veces\"") +
            '<div class="stack"><button type="submit" class="btn danger">Anular con motivo</button></div></form></div></details>') +
          '</li>';
      }).join("") + '</ul>'
      : '<div class="empty"><p class="big">Nada por aquí</p><p class="muted">' +
        (q ? "Ningún gasto coincide con «" + esc(ui.q) + "»." : "Nada en este filtro todavía.") + '</p></div>') +
    '<div class="stack"><button type="button" class="btn huge" data-act="go" data-v="gasto-form">' + icon("plus") + 'Registrar gasto o compra</button></div>';
}
function vGastoForm(){
  var e = ui.id ? byId(S.expenses, ui.id) : null;
  var key = "gasto-" + (e ? e.id : "nuevo");
  var d = draftOf(key, e ? {
      monto:moneyInput(e.amount), tipo:e.kind, categoria:e.cat, fecha:e.date, descripcion:e.desc||"",
      proveedor:e.provider||"", metodo:e.method||"Efectivo", producto:e.productId||"", cantidad:e.qtyAdded?qtyTxt(e.qtyAdded):""
    } : { monto:"", tipo:"gasto", categoria:"", fecha:dateKey(), descripcion:"",
          proveedor:"", metodo:"Efectivo", producto:"", cantidad:"" });
  var activos = S.products.filter(function(p){ return p.active!==false; });
  return backBtn("gastos","Volver a gastos") +
    '<div class="narrow"><h2>' + (e ? "Editar gasto o compra" : "Gasto o compra") + '</h2>' +
    '<form data-form="gasto" data-draft="' + esc(key) + '" data-id="' + esc(e ? e.id : "") + '" novalidate>' +
    field("Monto en dólares","monto",d.monto,'class="money" inputmode="decimal" autocomplete="off" placeholder="25,00"') +
    '<fieldset><legend>¿Qué es?</legend><div class="radios">' +
      radio("tipo","gasto","Gasto","cash",d.tipo) + radio("tipo","compra","Compra","cart",d.tipo) +
    '</div></fieldset>' +
    '<fieldset><legend>Categoría</legend><div class="radios cats">' +
      EXPENSE_CATS.map(function(c){ return radio("categoria", c[0], c[0], c[1], d.categoria); }).join("") +
    '</div>' + fErr("categoria") + '</fieldset>' +
    field("Fecha","fecha",d.fecha,'type="date"') +
    field("Descripción","descripcion",d.descripcion,'maxlength="120" autocomplete="off" placeholder="Ejemplo: compra de arroz y aceite"') +
    '<details' + (e ? " open" : "") + '><summary>Más detalles (proveedor, stock, pago)</summary><div class="body">' +
    field("Proveedor (opcional)","proveedor",d.proveedor,'maxlength="80" autocomplete="off"') +
    '<fieldset><legend>Pagado con</legend><div class="radios">' +
      radio("metodo","Efectivo","Efectivo","cash",d.metodo) + radio("metodo","Transferencia","Transferencia","chat",d.metodo) +
    '</div></fieldset>' +
    (activos.length ?
      '<label for="f-producto">Si es compra, ¿a qué producto le sumo stock? (opcional)</label>' +
      '<select id="f-producto" name="producto"><option value="">A ninguno</option>' +
      activos.map(function(p){ return '<option value="' + esc(p.id) + '"' + (d.producto===p.id?" selected":"") + '>' + esc(p.name) + ' (quedan ' + esc(qtyTxt(p.stock)) + ')</option>'; }).join("") +
      '</select>' + fErr("producto") +
      field("Cantidad que entra","cantidad",d.cantidad,'inputmode="decimal" autocomplete="off" placeholder="20"')
      : '<p class="small muted">Cuando tengas productos cargados, una compra podrá sumarle stock aquí mismo.</p>') +
    '</div></details>' +
    '<div class="stack"><button type="submit" class="btn huge">' + icon("check") + 'Guardar</button></div>' +
    '</form></div>';
}

/* ---------- Reportes y cierre ---------- */
function kpi(label, cents, ctx, cls){
  return '<div class="stat ' + (cls||"") + '"><span class="lbl">' + esc(label) + '</span>' +
    '<div class="num">' + esc(money(cents)) + '</div><div class="ctx">' + esc(ctx) + '</div></div>';
}
function vReportes(){
  var r = periodRange(ui.report), d = reportData(r);
  var vendido = d.contado + d.fiado;
  var maxTop = d.top.length ? d.top[0].total : 0;
  var porCat = {};
  d.gastos.forEach(function(e){ var cat = normalizeExpenseCat(e.cat); porCat[cat] = (porCat[cat]||0) + e.amount; });
  var cats = Object.keys(porCat).sort(function(a,b){ return porCat[b]-porCat[a]; });
  return '<h2>Reportes</h2><p class="muted">' + esc(r.label) + '. Números para decidir, sin adornos.</p>' +
    chips([["hoy","Hoy"],["semana","Esta semana"],["mes","Este mes"],["rango","Fechas"]], ui.report, "report") +
    (ui.report === "rango" ?
      '<form data-form="rango" class="sheet" novalidate><div class="row"><div>' +
      field("Desde","desde",ui.rangeFrom || dateKey(),'type="date"') + '</div><div>' +
      field("Hasta","hasta",ui.rangeTo || dateKey(),'type="date"') + '</div></div>' +
      '<div class="stack"><button type="submit" class="btn sec">Ver este rango</button></div></form>' : '') +
    (!d.ventas.length && !d.gastos.length && !d.abonos.length
      ? '<div class="empty"><p class="big">Todavía no hay movimientos aquí</p>' +
        '<p class="muted">Registra ventas y gastos, y este reporte te dirá cuánto vendiste, cuánto ganaste y qué se mueve más.</p>' +
        '<div class="stack"><button type="button" class="btn huge" data-act="go" data-v="vender">' + icon("plus") + 'Registrar una venta</button></div></div>'
      : '<section class="hero"><p class="kicker">Vendido en el período</p><p class="num">' + esc(money(vendido)) + '</p>' +
        '<p class="ctx">' + d.ventas.length + (d.ventas.length===1?" venta":" ventas") +
        (vendido>0 ? " · " + Math.round(d.contado*100/vendido) + " % al contado" : "") + '</p></section>' +
        '<div class="stats">' +
          kpi("Ventas al contado", d.contado, "plata que entró al vender", "green") +
          kpi("Fiado nuevo", d.fiado, "quedó en la cuenta de clientes", "amber") +
          kpi("Abonos recibidos", d.abonosTotal, "fiados viejos que volvieron", "green") +
        '</div><div class="stats">' +
          kpi("Gastos y compras", d.gastosTotal, "lo que salió de la caja", "red") +
          kpi("Ganancia estimada", d.margen, d.sinCosto ? "solo de productos con costo" : "precio menos costo", "green") +
          kpi("Después de gastos", d.margen - d.gastosTotal, "ganancia estimada menos gastos", d.margen-d.gastosTotal>=0?"green":"red") +
        '</div>' +
        (d.sinCosto ? '<p class="note"><strong>Ojo con la ganancia:</strong> ' + d.sinCosto +
          (d.sinCosto===1?" renglón vendido no tenía":" renglones vendidos no tenían") +
          ' costo registrado, así que no entra en el cálculo. Ponle costo a tus productos en Productos y el número será completo.</p>' : '') +
        '<div class="cols-even"><div>' +
        '<section class="sheet"><h3 style="margin-top:0">Lo que más se vende</h3>' +
        (d.top.length ? d.top.slice(0,8).map(function(t){
            var w = maxTop ? Math.max(4, Math.round(t.total*100/maxTop)) : 0;
            return '<div class="bar-row"><div style="display:flex;justify-content:space-between;gap:12px">' +
              '<strong>' + esc(t.name) + '</strong><span><strong>' + esc(money(t.total)) + '</strong> · ' + esc(qtyTxt(t.qty)) + (t.qty===1 ? ' vendido' : ' vendidos') + '</span></div>' +
              '<div class="bar-track" aria-hidden="true"><div class="bar-fill" style="width:' + w + '%"></div></div></div>';
          }).join("") : '<p class="muted">Sin ventas en el período.</p>') +
        '</section></div><div>' +
        '<section class="sheet"><h3 style="margin-top:0">En qué se va la plata</h3>' +
        (cats.length ? '<table><tbody>' + cats.map(function(c){
            return '<tr><td>' + esc(c) + '</td><td class="r"><strong>' + esc(money(porCat[c])) + '</strong></td></tr>';
          }).join("") + '</tbody></table>' : '<p class="muted">Sin gastos en el período.</p>') +
        '</section>' +
        '<section class="sheet"><h3 style="margin-top:0">Lectura rápida</h3><p>' + esc(lecturaReporte(d)) + '</p></section>' +
        '</div></div>') +
    '<div class="section-head"><h3>Cierres guardados</h3>' +
    '<button type="button" data-act="go" data-v="cierre">Cerrar hoy</button></div>' +
    (S.closures.length ? '<ul class="list">' + S.closures.slice().sort(function(a,b){return b.date.localeCompare(a.date);}).slice(0,14).map(function(c){
        return '<li><div class="item"><span class="iconbox">' + icon("clock") + '</span><span class="grow">' +
          '<span class="t">' + esc(fechaLarga(c.date)) + '</span>' +
          '<span class="d" style="display:block">Contado ' + esc(money(c.contado)) + ' · Fiado ' + esc(money(c.fiado)) +
          ' · Abonos ' + esc(money(c.abonos)) + ' · Gastos ' + esc(money(c.gastos)) +
          (c.efectivoContado==null ? "" : " · " + (c.diferencia===0 ? "el efectivo cuadró exacto"
            : c.diferencia>0 ? "sobraron " + money(c.diferencia) : "faltaron " + money(-c.diferencia))) +
          '</span></span><span class="amt">' + esc(money(c.contado+c.fiado)) + '</span></div></li>';
      }).join("") + '</ul>'
      : '<p class="muted">Aún no guardas ningún cierre. El de hoy toma menos de un minuto.</p>');
}
function lecturaReporte(d){
  var vendido = d.contado + d.fiado;
  if (!vendido) return "Sin ventas en este período todavía. Cuando vendas, aquí te lo resumo en una frase.";
  var s = "Vendiste " + money(vendido) + " y entraron " + money(d.contado + d.abonosTotal) +
    " entre contado y abonos. ";
  s += d.fiado > d.contado ? "Más de la mitad quedó fiado: conviene cobrar abonos esta semana. "
                           : "La mayor parte entró al contado, eso cuida la caja. ";
  if (d.top.length) s += "Lo que más se movió fue " + d.top[0].name + " (" + money(d.top[0].total) + ").";
  return s;
}
function cierreData(key){
  var d = reportData({ from:key, to:key });
  var efVentas = sum(d.ventas.filter(function(v){ return v.type==="contado" && (v.method||"Efectivo")==="Efectivo"; }), function(v){return v.total;});
  var efAbonos = sum(d.abonos.filter(function(p){ return (p.method||"Efectivo")==="Efectivo"; }), function(p){return p.amount;});
  var efGastos = sum(d.gastos.filter(function(e){ return (e.method||"Efectivo")==="Efectivo"; }), function(e){return e.amount;});
  return { d:d, efVentas:efVentas, efAbonos:efAbonos, efGastos:efGastos,
           esperado: efVentas + efAbonos - efGastos };
}
function cierreTexto(key, c, contado, diferencia){
  var negocio = S.settings.negocio || "Mi tienda";
  var t = "Cierre del día — " + negocio + "\n" + fechaLarga(key) + "\n\n" +
    "Ventas al contado: " + money(c.d.contado) + "\n" +
    "Fiado nuevo: " + money(c.d.fiado) + "\n" +
    "Abonos recibidos: " + money(c.d.abonosTotal) + "\n" +
    "Gastos y compras: " + money(c.d.gastosTotal) + "\n" +
    "Efectivo que debería haber: " + money(c.esperado);
  if (contado != null){
    t += "\nEfectivo contado: " + money(contado) + "\n" +
      (diferencia === 0 ? "Cuadró exacto." : diferencia > 0 ? "Sobraron " + money(diferencia) + "." : "Faltaron " + money(-diferencia) + ".");
  }
  return t;
}
function vCierre(){
  var key = dateKey(), c = cierreData(key);
  var previo = null;
  S.closures.forEach(function(x){ if (x.date === key) previo = x; });
  var d = draftOf("cierre-" + key, { contado: previo && previo.efectivoContado!=null ? moneyInput(previo.efectivoContado) : "" });
  var tel = waPhone(S.settings.telefono);
  ui.shareText = cierreTexto(key, c, null, null);
  var link = tel ? "https://wa.me/" + tel + "?text=" + encodeURIComponent(ui.shareText) : "";
  return backBtn("reportes","Volver a reportes") +
    '<div class="cols"><div><h2>Cerrar el día</h2>' +
    '<p class="muted">' + esc(fechaLarga(key)) + '. Si ayer no cerraste, no pasa nada: nadie te bloquea.</p>' +
    (previo ? '<p class="note">Hoy ya guardaste un cierre a las ' + esc(horaTxt(previo.ts)) + '. Si vendiste algo más, guárdalo otra vez y se actualiza.</p>' : '') +
    '<section class="sheet"><table><tbody>' +
    '<tr><td>Ventas al contado</td><td class="r"><strong>' + esc(money(c.d.contado)) + '</strong></td></tr>' +
    '<tr><td>Fiado nuevo de hoy</td><td class="r"><strong>' + esc(money(c.d.fiado)) + '</strong></td></tr>' +
    '<tr><td>Abonos recibidos</td><td class="r"><strong>' + esc(money(c.d.abonosTotal)) + '</strong></td></tr>' +
    '<tr><td>Gastos y compras</td><td class="r"><strong>− ' + esc(money(c.d.gastosTotal)) + '</strong></td></tr>' +
    '</tbody></table>' +
    '<div class="total-line"><span style="font-weight:800">Efectivo que debería haber</span><span class="num">' + esc(money(c.esperado)) + '</span></div>' +
    '<p class="small muted">Es el efectivo de ventas (' + esc(money(c.efVentas)) + ') más abonos en efectivo (' +
    esc(money(c.efAbonos)) + ') menos gastos en efectivo (' + esc(money(c.efGastos)) + '). Las transferencias no están en la caja.</p></section></div>' +
    '<div><section class="sheet"><h3 style="margin-top:0">Cuenta la caja (opcional)</h3>' +
    '<form data-form="cierre" data-draft="cierre-' + key + '" novalidate>' +
    field("Efectivo que contaste","contado",d.contado,'class="money" inputmode="decimal" autocomplete="off" placeholder="0,00"',"Si lo dejas vacío, el cierre se guarda igual.") +
    '<div class="stack"><button type="submit" class="btn huge">' + icon("check") + 'Guardar el cierre de hoy</button></div></form>' +
    '<div class="stack">' + (tel
      ? '<a class="btn wa" target="_blank" rel="noopener" href="' + esc(link) + '">' + icon("chat") + 'Enviar el resumen por WhatsApp</a>'
      : '<button type="button" class="btn wa" data-act="share-cierre">' + icon("chat") + 'Compartir o copiar el resumen</button>' +
        '<button type="button" class="btn sec" data-act="go" data-v="ajustes">Guardar el WhatsApp del negocio</button>') + '</div>' +
    '<p class="small muted">' + (tel ? "Se abre dirigido al WhatsApp del negocio." : "Todavía no guardaste el WhatsApp del negocio: comparte o copia el resumen, o guarda el número en Ajustes para enviarlo directo.") + '</p>' +
    '</section></div></div>';
}

/* ---------- Historial y auditoría ---------- */
function vHistorial(){
  var q = norm(ui.q);
  var cuerpo = "";
  if (ui.hist === "ventas"){
    var lista = S.sales.filter(function(v){
      var c = v.customerId ? customer(v.customerId) : null;
      return !q || norm(v.items.map(function(i){return i.name;}).join(" ") + " " + (c?c.name:"")).indexOf(q) >= 0;
    }).slice().sort(function(a,b){ return b.ts-a.ts; }).slice(0,100);
    cuerpo = lista.length ? '<ul class="list">' + lista.map(saleRow).join("") + '</ul>'
      : '<div class="empty"><p class="big">' + (q ? "Ninguna venta coincide" : "Todavía no hay ventas") + '</p>' +
        '<p class="muted">Cada venta quedará aquí con su detalle, también las anuladas.</p></div>';
  } else {
    var movs = S.audit.filter(function(a){ return !q || norm(a.text + " " + (a.reason||"")).indexOf(q) >= 0; })
      .slice().sort(function(a,b){ return b.ts-a.ts; }).slice(0,150);
    cuerpo = movs.length ? '<ul class="list">' + movs.map(function(a){
        return '<li><div class="item"><span class="iconbox">' + icon("clock") + '</span><span class="grow">' +
          '<span class="t">' + esc(a.text) + '</span><span class="d" style="display:block">' +
          esc(fechaCorta(a.ts)) + ' · ' + esc(horaTxt(a.ts)) + (a.reason ? " · Motivo: " + esc(a.reason) : "") +
          '</span></span></div></li>';
      }).join("") + '</ul>'
      : '<div class="empty"><p class="big">Sin movimientos importantes</p>' +
        '<p class="muted">Ventas, fiados, abonos, gastos, cierres, clientes, anulaciones y ajustes importantes quedarán escritos aquí.</p></div>';
  }
  return '<h2>Historial</h2><p class="muted">Nada de plata desaparece sin rastro.</p>' +
    searchBar(ui.hist === "ventas" ? "Buscar una venta o un cliente…" : "Buscar un movimiento…") +
    chips([["ventas","Ventas"],["movimientos","Movimientos"]], ui.hist, "hist") + cuerpo;
}
function vVenta(){
  var v = byId(S.sales, ui.id);
  if (!v) return backBtn("historial","Volver al historial") + '<div class="empty"><p class="big">Esta venta ya no está</p></div>';
  var c = v.customerId ? customer(v.customerId) : null;
  return backBtn("historial","Volver al historial") +
    '<div class="narrow"><section class="sheet">' +
    '<p style="margin:0">' + (v.voided ? '<span class="tag bad">Anulada</span>'
      : v.type==="fiado" ? '<span class="tag warn">Fiado</span>' : '<span class="tag ok">Contado</span>') + '</p>' +
    '<h2 style="margin-top:8px">Venta de ' + esc(money(v.total)) + '</h2>' +
    '<p class="muted">' + esc(fechaLarga(v.ts)) + ' · ' + esc(horaTxt(v.ts)) +
    (v.type==="fiado" ? " · fiado a " + esc(c ? c.name : "un cliente") : " · " + esc(v.method||"Efectivo")) + '</p>' +
    (v.voided ? '<p class="err">Anulada' + (v.voidReason ? " por: " + esc(v.voidReason) : "") +
      '. El stock volvió y el fiado se revirtió.</p>' : '') +
    '<table><thead><tr><th>Producto</th><th class="r">Cantidad</th><th class="r">Total</th></tr></thead><tbody>' +
    v.items.map(function(it){
      return '<tr><td>' + esc(it.name) + '<br><span class="small muted">' + esc(money(it.price)) + ' cada uno</span></td>' +
        '<td class="r">' + esc(qtyTxt(it.qty)) + '</td><td class="r"><strong>' + esc(money(Math.round(it.price*it.qty))) + '</strong></td></tr>';
    }).join("") + '</tbody></table>' +
    '<div class="total-line"><span style="font-weight:800">Total</span><span class="num">' + esc(money(v.total)) + '</span></div>' +
    (c ? '<div class="stack"><button type="button" class="btn sec" data-act="go" data-v="cliente" data-id="' + esc(c.id) + '">Ver la cuenta de ' + esc(c.name) + '</button></div>' : '') +
    '</section>' +
    (v.voided ? '' :
      '<section class="sheet"><h3 style="margin-top:0">¿Te equivocaste?</h3>' +
      '<p class="muted small">Puedes anular esta venta hoy o después, siempre con motivo. El stock vuelve, el fiado se revierte y queda en el historial.</p>' +
      (ui.errors.anular ? '<p class="err" role="alert">' + esc(ui.errors.anular) + '</p>' : '') +
      '<form data-form="anular-venta" data-id="' + esc(v.id) + '" novalidate>' +
      field("Motivo de la anulación","motivo","","maxlength=\"120\" placeholder=\"Ejemplo: el cliente devolvió la mercadería\"") +
      '<div class="stack"><button type="submit" class="btn danger">Anular esta venta</button></div></form></section>') +
    '</div>';
}

/* ---------- Ajustes, respaldo y ayuda ---------- */
function vAjustes(){
  var d = draftOf("ajustes", { negocio:S.settings.negocio, dueno:S.settings.dueno,
    telefono:S.settings.telefono, minimo:String(S.settings.minStock||5) });
  var instalada = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches;
  return '<h2>Ajustes</h2>' +
    '<div class="cols-even"><div>' +
    '<section class="sheet"><h3 style="margin-top:0">Tu negocio</h3>' +
    '<form data-form="ajustes" data-draft="ajustes" novalidate>' +
    field("Nombre del negocio","negocio",d.negocio,'maxlength="80" autocomplete="organization" placeholder="Ejemplo: Tienda La Esquina"') +
    field("Tu nombre","dueno",d.dueno,'maxlength="80" autocomplete="name"') +
    field("WhatsApp del negocio","telefono",d.telefono,'type="tel" inputmode="tel" autocomplete="tel" placeholder="099 123 4567"',"Para enviarte el cierre del día a ti mismo.") +
    field("Aviso de stock bajo por defecto","minimo",d.minimo,'inputmode="decimal" autocomplete="off"',"Se usa al crear productos nuevos.") +
    '<div class="stack"><button type="submit" class="btn">' + icon("check") + 'Guardar ajustes</button></div></form></section>' +
    '<section class="sheet"><h3 style="margin-top:0">Instalar Mi Caja</h3>' +
    (instalada ? '<p><span class="tag ok">Instalada</span> Ya la estás usando como app en este teléfono.</p>'
      : (deferredInstall ? '<div class="stack"><button type="button" class="btn" data-act="instalar">Instalar la app en este teléfono</button></div>' : '') +
        '<p><strong>En Android:</strong> abre el menú del navegador (los tres puntos) y toca «Instalar aplicación» o «Agregar a pantalla principal».</p>' +
        '<p><strong>En iPhone:</strong> abre esta página en Safari, toca el botón Compartir (el cuadro con la flecha) y luego «Añadir a pantalla de inicio».</p>') +
    '</section></div><div>' +
    '<section class="sheet"><h3 style="margin-top:0">Tus datos y tu respaldo</h3>' +
    '<p><strong>Los datos viven solo en este teléfono.</strong> No hay cuentas ni nube: nadie más los ve. ' +
    'Por eso el respaldo es un archivo que exportas tú, y la sincronización entre varios dispositivos no está incluida en esta versión. ' +
    'Si cambias de teléfono, exporta el respaldo aquí e impórtalo allá.</p>' +
    '<div class="stack">' +
    '<button type="button" class="btn" data-act="export-json">Exportar respaldo completo</button>' +
    '<label class="btn sec" for="import-file" style="margin:0">Importar o restaurar un respaldo</label>' +
    '<input class="sr" type="file" id="import-file" accept=".json,application/json" data-change="import">' +
    '</div>' +
    (ui.errors.importar ? '<p class="err" role="alert">' + esc(ui.errors.importar) + '</p>' : '') +
    '<h3>Exportar para Excel (CSV)</h3><div class="stack">' +
    '<button type="button" class="btn sec" data-act="csv" data-v="ventas">Ventas en CSV</button>' +
    '<button type="button" class="btn sec" data-act="csv" data-v="fiados">Fiados y clientes en CSV</button>' +
    '<button type="button" class="btn sec" data-act="csv" data-v="productos">Productos en CSV</button>' +
    '<button type="button" class="btn sec" data-act="csv" data-v="gastos">Gastos en CSV</button>' +
    '</div><p class="small muted">Tus datos son tuyos: puedes llevártelos cuando quieras, sin pagar nada extra.</p></section>' +
    '<section class="sheet"><h3 style="margin-top:0">Acerca de Mi Caja</h3>' +
    '<p><strong>Mi Caja</strong>, de <strong>PixelAndina</strong> · versión ' + APP_VERSION + '</p>' +
    '<table><tbody>' +
    '<tr><td>Montaje (una sola vez, con tu inventario cargado)</td><td class="r"><strong>$ 49,00</strong></td></tr>' +
    '<tr><td>Mensualidad</td><td class="r"><strong>$ 9,00 al mes</strong></td></tr>' +
    '</tbody></table>' +
    '<p>Precio completo, dicho antes: <strong>sin cobros sorpresa</strong> y sin funciones escondidas. ' +
    'Si un día dejas de pagar, <strong>tus datos nunca se bloquean</strong>: siguen en tu teléfono y puedes exportarlos.</p>' +
    '<div class="stack"><a class="btn wa" target="_blank" rel="noopener" href="' + SUPPORT_WA +
      '?text=' + encodeURIComponent("Hola PixelAndina, uso Mi Caja y necesito ayuda.") + '">' + icon("chat") + 'Soporte por WhatsApp</a></div>' +
    '</section>' +
    '<section class="sheet"><h3 style="margin-top:0">Zona de cuidado</h3>' +
    '<p class="muted small">Eliminar todo borra productos, clientes, ventas y gastos de este teléfono. No hay vuelta atrás si no tienes respaldo.</p>' +
    '<button type="button" class="btn danger" data-act="go" data-v="borrar">Eliminar todos los datos</button></section>' +
    '</div></div>';
}
function vImportar(){
  var d = ui.pendingImport;
  if (!d) return backBtn("ajustes","Volver a ajustes") + '<div class="empty"><p class="big">No hay respaldo esperando</p></div>';
  return backBtn("ajustes","Volver a ajustes") +
    '<div class="narrow"><section class="sheet"><h2 style="margin-top:0">¿Restaurar este respaldo?</h2>' +
    '<p>El archivo trae <strong>' + d.products.length + ' productos, ' + d.customers.length + ' clientes, ' +
    d.sales.length + ' ventas y ' + d.expenses.length + ' gastos</strong>' +
    (d.settings.negocio ? ' de «' + esc(d.settings.negocio) + '»' : '') + '.</p>' +
    '<p class="err">Al restaurar, los datos que hay ahora en este teléfono se reemplazan por los del archivo.</p>' +
    '<p>Antes de reemplazar, descarga el respaldo de lo que tienes hoy. Así nunca pierdes nada.</p>' +
    '<div class="stack">' +
    '<button type="button" class="btn sec" data-act="export-json">1. Descargar respaldo de lo de ahora</button>' +
    '<button type="button" class="btn huge" data-act="confirm-import">2. Sí, restaurar el archivo</button>' +
    '<button type="button" class="btn ghost" data-act="go" data-v="ajustes">Cancelar, no tocar nada</button>' +
    '</div></section></div>';
}
function vBorrar(){
  return backBtn("ajustes","Volver a ajustes") +
    '<div class="narrow"><section class="sheet"><h2 style="margin-top:0">Eliminar todos los datos</h2>' +
    '<p class="err">Esto borra para siempre los productos, clientes, ventas, fiados, gastos y cierres de este teléfono. Sin respaldo, no se puede deshacer.</p>' +
    '<div class="stack">' +
    '<button type="button" class="btn sec" data-act="export-json">Primero descargar mi respaldo</button>' +
    '<button type="button" class="btn danger-solid huge" data-act="confirm-borrar">Sí, eliminar todo</button>' +
    '<button type="button" class="btn ghost" data-act="go" data-v="ajustes">Cancelar</button>' +
    '</div></section></div>';
}
function vAyuda(){
  var preguntas = [
    ["¿Cómo registro una venta?",
     "Toca Vender, abajo. Toca el producto (los de siempre salen primero) y luego el botón grande Contado. Listo: la app te confirma el monto en palabras. Si el producto no está en tu lista, usa la venta rápida por monto: escribes cuánto es y se acabó."],
    ["¿Cómo fío algo?",
     "Igual que una venta, pero al final tocas Fiado en vez de Contado. Eliges al cliente o lo creas ahí mismo con su nombre. La deuda queda en su cuenta, con la fecha, sin cuaderno."],
    ["¿Cómo cobro un abono?",
     "Entra a Fiado, toca al cliente y toca Registrar abono. Escribes cuánto te dio y guardas. Puedes descargar el comprobante como imagen o enviárselo por WhatsApp ya escrito. Para recordarle la deuda, en su cuenta hay un botón de WhatsApp con el saldo incluido."],
    ["¿Qué pasa si no hay internet?",
     "Nada malo: Mi Caja funciona completa sin internet. Ventas, fiados, gastos y reportes se guardan en tu teléfono. Solo necesitas conexión para enviar mensajes de WhatsApp."],
    ["¿Dónde viven mis datos?",
     "Solo en este teléfono. No hay cuentas, no hay nube y nadie más los ve. La otra cara de eso: si pierdes el teléfono sin respaldo, pierdes los datos. Por eso conviene exportar el respaldo de vez en cuando. La sincronización entre varios dispositivos no está incluida en esta versión."],
    ["¿Cómo hago un respaldo?",
     "Ve a Más, luego Ajustes, y toca Exportar respaldo completo. Se descarga un archivo: guárdalo en tu WhatsApp contigo mismo, en tu correo o donde quieras. Para volver a cargarlo, en el mismo lugar toca Importar o restaurar un respaldo."],
    ["¿Cómo la instalo en mi teléfono?",
     "En Android: menú del navegador (tres puntos) y «Instalar aplicación» o «Agregar a pantalla principal». En iPhone: abre la página en Safari, toca Compartir y luego «Añadir a pantalla de inicio». Queda con su ícono, como cualquier app."],
    ["Me equivoqué en una venta, ¿y ahora?",
     "Recién guardada, tienes el botón Deshacer durante 5 segundos. Después, busca la venta en Historial y anúlala con su motivo: el stock vuelve, el fiado se revierte y todo queda escrito. Nada desaparece sin rastro."]
  ];
  return '<div class="narrow"><h2>Ayuda</h2><p class="muted">Lo que más preguntan las tiendas, en español simple.</p>' +
    preguntas.map(function(p){
      return '<details><summary>' + esc(p[0]) + '</summary><div class="body"><p>' + esc(p[1]) + '</p></div></details>';
    }).join("") +
    '<section class="sheet"><h3 style="margin-top:0">¿Sigues con la duda?</h3>' +
    '<p class="muted">Escríbenos y te atendemos personas de verdad, de PixelAndina.</p>' +
    '<a class="btn wa huge" target="_blank" rel="noopener" href="' + SUPPORT_WA +
    '?text=' + encodeURIComponent("Hola PixelAndina, uso Mi Caja y necesito ayuda.") + '">' + icon("chat") + 'Hablar con PixelAndina</a></section></div>';
}

/* ---------- Exportar / importar ---------- */
function exportJson(){
  var blob = new Blob([JSON.stringify(S, null, 2)], { type:"application/json" });
  downloadBlob(blob, "mi-caja-respaldo-" + dateKey() + ".json");
  showToast("Respaldo descargado. Guárdalo en un lugar seguro.");
}
function csvCell(v){
  var s = String(v == null ? "" : v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; /* que Excel no lo tome como fórmula */
  return '"' + s.replace(/"/g, '""') + '"';
}
function csvMoney(cents){ return (Math.round(cents||0)/100).toFixed(2).replace(".", ","); }
function downloadCsv(name, rows){
  var text = "\uFEFF" + rows.map(function(r){ return r.map(csvCell).join(";"); }).join("\r\n") + "\r\n";
  downloadBlob(new Blob([text], { type:"text/csv;charset=utf-8" }), name + "-" + dateKey() + ".csv");
  showToast("Archivo CSV descargado. Se abre directo en Excel.");
}
function exportCsv(kind){
  if (kind === "ventas"){
    var rows = [["Fecha","Hora","Tipo","Cliente","Método","Detalle","Total (USD)","Estado"]];
    S.sales.slice().sort(function(a,b){return a.ts-b.ts;}).forEach(function(v){
      var c = v.customerId ? customer(v.customerId) : null;
      rows.push([dateKey(new Date(v.ts)), horaTxt(v.ts), v.type==="fiado"?"Fiado":"Contado",
        c?c.name:"", v.method||"", v.items.map(function(i){ return qtyTxt(i.qty)+" x "+i.name; }).join(", "),
        csvMoney(v.total), v.voided ? "Anulada: " + (v.voidReason||"") : "Vigente"]);
    });
    downloadCsv("mi-caja-ventas", rows);
  } else if (kind === "fiados"){
    var r2 = [["Cliente","WhatsApp","Nota","Saldo que debe (USD)","Estado","Deuda desde"]];
    S.customers.forEach(function(c){
      var s = customerBalance(c.id), d = oldestDebtTs(c.id);
      r2.push([c.name, c.phone||"", c.note||"", csvMoney(Math.max(0,s)), s>0?"Debe":"Al día",
        d ? dateKey(new Date(d)) : ""]);
    });
    r2.push([]); r2.push(["Abonos"]); r2.push(["Fecha","Cliente","Monto (USD)","Método","Nota","Estado"]);
    S.payments.slice().sort(function(a,b){return a.ts-b.ts;}).forEach(function(p){
      var c = customer(p.customerId);
      r2.push([dateKey(new Date(p.ts)), c?c.name:"", csvMoney(p.amount), p.method||"", p.note||"",
        p.voided ? "Anulado: " + (p.voidReason||"") : "Vigente"]);
    });
    downloadCsv("mi-caja-fiados", r2);
  } else if (kind === "productos"){
    var r3 = [["Producto","Categoría","Código","Precio (USD)","Costo (USD)","Stock","Unidad","Aviso desde","Estado"]];
    S.products.forEach(function(p){
      r3.push([p.name, p.cat||"", p.code||"", csvMoney(p.price), p.cost==null?"":csvMoney(p.cost),
        qtyTxt(p.stock), p.unit||"", qtyTxt(p.min), p.active===false ? "Desactivado" : stockState(p).label]);
    });
    downloadCsv("mi-caja-productos", r3);
  } else {
    var r4 = [["Fecha","Tipo","Categoría","Descripción","Proveedor","Método","Monto (USD)","Estado"]];
    S.expenses.slice().sort(function(a,b){return a.date.localeCompare(b.date);}).forEach(function(e){
      r4.push([e.date, e.kind==="compra"?"Compra":"Gasto", e.cat, e.desc||"", e.provider||"",
        e.method||"", csvMoney(e.amount), e.voided ? "Anulado: " + (e.voidReason||"") : "Vigente"]);
    });
    downloadCsv("mi-caja-gastos", r4);
  }
}

/* ---------- Acciones ---------- */
document.addEventListener("click", function(ev){
  var el = ev.target.closest("[data-act]");
  if (!el) return;
  var act = el.getAttribute("data-act"), v = el.getAttribute("data-v"), id = el.getAttribute("data-id");
  if (act === "go") go(v, id);
  else if (act === "undo") doUndo();
  else if (act === "ejemplo") seedExample();
  else if (act === "borrar-ejemplo") go("borrar-ejemplo");
  else if (act === "confirm-borrar-ejemplo") deleteExample();
  else if (act === "share-catalogo") shareText(catalogText(), "Catálogo de Mi Caja", "Catálogo copiado. Pégalo en WhatsApp.");
  else if (act === "share-cierre") shareText(ui.shareText || cierreTexto(dateKey(), cierreData(dateKey()), null, null), "Cierre del día", "Resumen copiado. Pégalo en WhatsApp.");
  else if (act === "ir-stock-bajo"){ go("productos"); ui.filter = "bajo"; render(); }
  else if (act === "filter"){ ui.filter = v; render(); }
  else if (act === "exp-filter"){ ui.expFilter = v; render(); }
  else if (act === "hist"){ ui.hist = v; ui.q = ""; render(); }
  else if (act === "report"){ ui.report = v; render(); }
  else if (act === "add-product"){ var p = product(id); if (p) addToCart(p); }
  else if (act === "sell-method"){ ui.sellMethod = v; render(); }
  else if (act === "cart-clear"){ drafts.cart = []; ui.sellError = ""; saveDrafts(); render(); }
  else if (act === "cart-plus" || act === "cart-minus"){
    var i = Number(el.getAttribute("data-i")), it = cart()[i];
    if (!it) return;
    ui.sellError = "";
    if (act === "cart-minus"){
      it.qty = round3(it.qty - 1);
      if (it.qty <= 0) cart().splice(i,1);
    } else if (it.pid){
      var pr = product(it.pid);
      if (!pr || it.qty >= pr.stock){
        ui.sellError = "Solo quedan " + (pr ? qtyTxt(pr.stock) : "0") + " de «" + it.name +
          "». Baja la cantidad o repón el stock en Productos.";
        render(); return;
      }
      it.qty = round3(it.qty + Math.min(1, round3(pr.stock - it.qty)));
    } else it.qty = round3(it.qty + 1);
    saveDrafts(); render();
  }
  else if (act === "ir-fiado"){ ui.sellMode = "fiado"; ui.q = ""; render(); window.scrollTo(0,0); }
  else if (act === "pick-customer"){ ui.sellCustomer = id; ui.sellError = ""; render(); }
  else if (act === "save-contado" || act === "save-fiado"){
    if (busy) return;               /* el doble toque no duplica la venta */
    busy = true; el.disabled = true;
    try{
      if (act === "save-contado") saveSale("contado", "");
      else if (ui.sellCustomer) saveSale("fiado", ui.sellCustomer);
      else { ui.sellError = "Elige primero a quién le fías."; render(); }
    } finally { busy = false; }
  }
  else if (act === "desactivar-producto" || act === "activar-producto"){
    var pp = product(id); if (!pp) return;
    var snap = snapshot();
    pp.active = act === "activar-producto";
    audit((pp.active ? "Producto activado: " : "Producto desactivado: ") + pp.name, "", pp.id);
    save(); render();
    showToast(pp.active ? "«" + pp.name + "» volvió a la lista." : "«" + pp.name + "» quedó desactivado. Su historial se conserva.", snap);
  }
  else if (act === "copy-recordatorio"){
    var c = customer(id); if (c) copyText(reminderText(c), "Mensaje copiado. Pégalo donde quieras enviarlo.");
  }
  else if (act === "copy-comprobante"){
    var pg = byId(S.payments, id); if (pg) copyText(receiptText(pg), "Comprobante copiado.");
  }
  else if (act === "comprobante"){
    var pp2 = byId(S.payments, id); if (pp2) downloadReceipt(pp2);
  }
  else if (act === "abono-todo"){
    if (!drafts.forms) drafts.forms = {};
    var k = "abono-" + id;
    drafts.forms[k] = Object.assign({}, drafts.forms[k], { monto: moneyInput(customerBalance(id)) });
    saveDrafts(); ui.errors = {}; render();
  }
  else if (act === "export-json") exportJson();
  else if (act === "csv") exportCsv(v);
  else if (act === "confirm-import"){
    if (!ui.pendingImport || !validState(ui.pendingImport)) return;
    S = ui.pendingImport; ui.pendingImport = null; drafts = {};
    migrateState();
    audit("Se restauró un respaldo importado.");
    save(); saveDrafts(); go("inicio");
    showToast("Respaldo restaurado. Tus datos están de vuelta.");
  }
  else if (act === "confirm-borrar"){
    S = emptyState(); drafts = {}; save(); saveDrafts(); go("inicio");
    showToast("Datos eliminados de este teléfono.");
  }
  else if (act === "ir-carrito"){
    var destino = document.getElementById("venta-curso");
    if (destino) destino.scrollIntoView({ behavior:"smooth", block:"start" });
  }
  else if (act === "instalar"){
    if (deferredInstall){ deferredInstall.prompt(); deferredInstall = null; }
  }
});
function clearFieldError(t){
  if (!t || !t.name || !ui.errors[t.name]) return;
  delete ui.errors[t.name];
  document.querySelectorAll('[data-error-for="' + t.name + '"]').forEach(function(x){ x.remove(); });
}
document.addEventListener("input", function(ev){
  var t = ev.target;
  if (t.getAttribute && t.getAttribute("data-search")){
    ui.q = t.value; render("buscador"); return;
  }
  clearFieldError(t);
  var form = t.closest ? t.closest("form[data-draft]") : null;
  if (form) saveFormDraft(form);
});
document.addEventListener("change", function(ev){
  var t = ev.target;
  clearFieldError(t);
  var form = t.closest ? t.closest("form[data-draft]") : null;
  if (form) saveFormDraft(form);
  if (t.getAttribute && t.getAttribute("data-change") === "cat"){ ui.cat = t.value; render(); }
  if (t.getAttribute && t.getAttribute("data-change") === "import"){
    var file = t.files && t.files[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024){
      ui.errors = { importar:"Ese archivo es demasiado grande para ser un respaldo de Mi Caja." }; render(); return;
    }
    file.text().then(function(text){
      var data = null;
      try{ data = JSON.parse(text); }catch(e){}
      if (!data || !validState(data)){
        ui.errors = { importar:"Ese archivo no es un respaldo válido de Mi Caja. Busca el archivo que empieza con «mi-caja-respaldo» y termina en .json. No se tocó nada." };
        render(); return;
      }
      ui.pendingImport = data; go("importar");
    }, function(){
      ui.errors = { importar:"No se pudo leer el archivo. Inténtalo otra vez." }; render();
    });
  }
});
function formValues(form){
  var out = {};
  Array.prototype.forEach.call(form.elements, function(el){
    if (!el.name || el.type === "file" || el.type === "submit") return;
    if ((el.type === "radio" || el.type === "checkbox") && !el.checked) return;
    out[el.name] = el.value;
  });
  return out;
}
function saveFormDraft(form){
  var key = form.getAttribute("data-draft");
  if (!key) return;
  if (!drafts.forms) drafts.forms = {};
  drafts.forms[key] = formValues(form);
  saveDrafts();
}
function fail(errors){ ui.errors = errors; render(); }
function phoneError(tel){
  return tel && !waPhone(tel)
    ? "Ese número no parece ecuatoriano. Escríbelo como 099 123 4567 o +593 99 123 4567, o déjalo vacío."
    : "";
}

document.addEventListener("submit", function(ev){
  var form = ev.target.closest("form[data-form]");
  if (!form) return;
  ev.preventDefault();
  if (busy) return;
  busy = true;
  var btn = form.querySelector('[type="submit"]');
  if (btn) btn.disabled = true;     /* idempotencia: el doble toque no duplica */
  try{ handleForm(form); } finally { busy = false; }
});
function handleForm(form){
  saveFormDraft(form);
  var kind = form.getAttribute("data-form"), id = form.getAttribute("data-id") || "";
  var f = formValues(form), e = {};
  ui.errors = {};

  if (kind === "rapida"){
    var monto = parseMoney(f.monto);
    if (!monto || monto <= 0) e.monto = "Escribe un monto mayor que cero, por ejemplo 8,00.";
    if (Object.keys(e).length) return fail(e);
    cart().push({ pid:"", name: clampStr(f.descripcion, LIMITS.name) || "Venta rápida",
      price:monto, cost:null, qty:1, unit:"" });
    clearDraft("rapida"); ui.sellError = ""; saveDrafts(); render();
  }
  else if (kind === "cliente-rapido"){
    var nombre = clampStr(f.nombre, LIMITS.name);
    if (!nombre) e.nombre = "Escribe el nombre del cliente para saber a quién le fías.";
    if (phoneError(f.telefono)) e.telefono = phoneError(f.telefono);
    if (Object.keys(e).length) return fail(e);
    var c = { id:uid(), name:nombre, phone:clampStr(f.telefono,30), note:"", created:Date.now() };
    S.customers.push(c); auditOnce("Cliente creado: " + c.name + ".", "", c.id, "cliente-creado", c.created); clearDraft("cliente-rapido"); save();
    saveSale("fiado", c.id);
  }
  else if (kind === "producto"){
    var p = id ? product(id) : null;
    var nom = clampStr(f.nombre, LIMITS.name);
    var precio = parseMoney(f.precio), stock = parseQty(f.stock);
    var costo = String(f.costo||"").trim() ? parseMoney(f.costo) : null;
    var minimo = String(f.minimo||"").trim() ? parseQty(f.minimo) : (S.settings.minStock || 5);
    if (!nom) e.nombre = "Ponle un nombre al producto, como lo pides en la tienda.";
    else if (S.products.some(function(x){ return x.id !== id && x.active !== false && norm(x.name) === norm(nom); }))
      e.nombre = "Ya tienes un producto llamado así. Edita ese, o cambia un poco este nombre para no confundirlos.";
    if (!precio || precio <= 0) e.precio = "Escribe un precio de venta mayor que cero, por ejemplo 1,25.";
    if (stock === null) e.stock = "Escribe cuántos tienes ahora (puede ser 0).";
    if (String(f.costo||"").trim() && costo === null) e.costo = "Ese costo no se entiende. Escríbelo como 0,95 o déjalo vacío.";
    if (minimo === null) e.minimo = "Escribe un número, por ejemplo 5.";
    if (Object.keys(e).length) return fail(e);
    var datos = { name:nom, price:precio, cost:costo, stock:stock, min:minimo,
      unit:clampStr(f.unidad,30) || "unidades", cat:clampStr(f.categoria,40), code:clampStr(f.codigo, LIMITS.code) };
    if (p){
      if (p.price !== precio) audit("Precio de «" + nom + "»: " + money(p.price) + " → " + money(precio), "", p.id);
      if (p.stock !== stock) audit("Stock de «" + nom + "» corregido al editar: " + qtyTxt(p.stock) + " → " + qtyTxt(stock), "", p.id);
      if (p.price === precio && p.stock === stock && JSON.stringify(Object.assign({}, p, datos)) !== JSON.stringify(p))
        audit("Producto editado: " + nom + ".", "", p.id, "producto-editado");
      Object.assign(p, datos);
    } else {
      p = Object.assign({ id:uid(), active:true, created:Date.now() }, datos);
      S.products.push(p);
      audit("Producto creado: " + nom + " con " + qtyTxt(stock) + " " + datos.unit, "", p.id);
    }
    clearDraft(form.getAttribute("data-draft")); save(); go("producto", p.id);
    showToast("Producto guardado: " + nom + " a " + money(precio) + ".");
  }
  else if (kind === "stock"){
    var ps = product(id); if (!ps) return;
    var cant = parseQty(f.cantidad), motivo = clampStr(f.motivo, 120);
    if (!cant || cant <= 0) e.cantidad = "Escribe una cantidad mayor que cero.";
    else if (f.tipo === "salida" && cant > ps.stock)
      e.cantidad = "Solo quedan " + qtyTxt(ps.stock) + ". No pueden salir " + qtyTxt(cant) + "; revisa el conteo.";
    if (!motivo) e.motivo = "Escribe el motivo, aunque sea corto. Así el historial sirve de algo.";
    if (Object.keys(e).length) return fail(e);
    ps.stock = round3(ps.stock + (f.tipo === "salida" ? -cant : cant));
    audit((f.tipo === "salida" ? "Salida" : "Entrada") + " de stock: " + qtyTxt(cant) + " de «" + ps.name +
      "» (quedan " + qtyTxt(ps.stock) + ")", motivo, ps.id);
    clearDraft(form.getAttribute("data-draft")); save(); render();
    showToast("Stock ajustado: quedan " + qtyTxt(ps.stock) + " de «" + ps.name + "».");
  }
  else if (kind === "cliente"){
    var cli = id ? customer(id) : null;
    var n2 = clampStr(f.nombre, LIMITS.name);
    if (!n2) e.nombre = "Escribe el nombre del cliente.";
    if (phoneError(f.telefono)) e.telefono = phoneError(f.telefono);
    if (Object.keys(e).length) return fail(e);
    if (cli){ Object.assign(cli, { name:n2, phone:clampStr(f.telefono,30), note:clampStr(f.nota,160) });
      audit("Cliente editado: " + n2 + ".", "", cli.id, "cliente-editado"); }
    else { cli = { id:uid(), name:n2, phone:clampStr(f.telefono,30), note:clampStr(f.nota,160), created:Date.now() };
           S.customers.push(cli); auditOnce("Cliente creado: " + n2 + ".", "", cli.id, "cliente-creado", cli.created); }
    clearDraft(form.getAttribute("data-draft")); save(); go("cliente", cli.id);
    showToast("Cliente guardado: " + n2 + ".");
  }
  else if (kind === "abono"){
    var ca = customer(id); if (!ca) return;
    var saldo = customerBalance(id), m = parseMoney(f.monto);
    if (!m || m <= 0) e.monto = "Escribe cuánto abonó, un monto mayor que cero.";
    else if (m > saldo) e.monto = ca.name + " debe " + money(saldo) + " y el abono dice " + money(m) +
      ". Corrige el monto: como máximo puede pagar lo que debe.";
    if (Object.keys(e).length) return fail(e);
    var snap = snapshot();
    var pago = { id:uid(), ts:Date.now(), customerId:id, amount:m, method:f.metodo || "Efectivo",
      note:clampStr(f.nota,160), voided:false, voidReason:"" };
    S.payments.push(pago); auditOnce(paymentAuditText(pago), "", pago.id, "abono-creado", pago.ts);
    clearDraft(form.getAttribute("data-draft")); save();
    var queda = customerBalance(id), tel = waPhone(ca.phone);
    var texto = "Abono guardado: " + money(m) + " de " + ca.name + ". " +
      (queda > 0 ? "Le quedan " + money(queda) + " por pagar." : "Quedó al día.");
    showSuccess("Abono guardado", texto,
      '<button type="button" class="btn huge" data-act="comprobante" data-id="' + esc(pago.id) + '">Descargar comprobante (imagen)</button>' +
      (tel ? '<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/' + tel + '?text=' +
              encodeURIComponent(receiptText(pago)) + '">' + icon("chat") + 'Enviar comprobante por WhatsApp</a>'
           : '<button type="button" class="btn sec" data-act="copy-comprobante" data-id="' + esc(pago.id) + '">Copiar el comprobante</button>') +
      '<button type="button" class="btn sec" data-act="go" data-v="cliente" data-id="' + esc(id) + '">Volver a su cuenta</button>');
    showToast(texto, snap);
  }
  else if (kind === "gasto"){
    var ex = id ? byId(S.expenses, id) : null;
    var monto2 = parseMoney(f.monto);
    if (!monto2 || monto2 <= 0) e.monto = "Escribe un monto mayor que cero, por ejemplo 25,00.";
    if (!f.categoria) e.categoria = "Elige una categoría para que el reporte lo sume en el lugar correcto.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.fecha || "") || isNaN(keyToDate(f.fecha)))
      e.fecha = "Elige la fecha con el calendario.";
    var prod = f.producto ? product(f.producto) : null;
    var cant2 = String(f.cantidad||"").trim() ? parseQty(f.cantidad) : 0;
    if (prod && f.tipo !== "compra") e.producto = "Sumar stock es de una compra. Cambia arriba a Compra, o deja el producto en «A ninguno».";
    if (prod && (!cant2 || cant2 <= 0)) e.cantidad = "Escribe cuántos entran de «" + prod.name + "».";
    if (Object.keys(e).length) return fail(e);
    var snap2 = snapshot();
    if (ex && ex.productId && ex.qtyAdded && !ex.voided){
      var viejo = product(ex.productId);
      if (viejo) viejo.stock = round3(viejo.stock - ex.qtyAdded);
    }
    var datos2 = { date:f.fecha, kind:f.tipo === "compra" ? "compra" : "gasto",
      cat:normalizeExpenseCat(f.categoria), amount:monto2, desc:clampStr(f.descripcion,120),
      provider:clampStr(f.proveedor,80), method:f.metodo || "Efectivo",
      productId: prod ? prod.id : "", qtyAdded: prod ? cant2 : 0 };
    var eraNuevo = !ex;
    if (ex) Object.assign(ex, datos2);
    else { ex = Object.assign({ id:uid(), ts:Date.now(), voided:false, voidReason:"" }, datos2); S.expenses.push(ex); }
    if (eraNuevo) auditOnce(expenseAuditText(ex), "", ex.id, "gasto-creado", ex.ts);
    else audit(expenseAuditText(ex, "editado"), "", ex.id, "gasto-editado");
    if (prod){
      prod.stock = round3(prod.stock + cant2);
      audit("Compra sumó stock: " + qtyTxt(cant2) + " de «" + prod.name + "» (quedan " + qtyTxt(prod.stock) + ")",
        datos2.desc, prod.id);
    }
    clearDraft(form.getAttribute("data-draft")); save(); go("gastos");
    showToast((datos2.kind === "compra" ? "Compra" : "Gasto") + " guardado: " + money(monto2) +
      (prod ? ". «" + prod.name + "» quedó en " + qtyTxt(prod.stock) + "." : "."), snap2);
  }
  else if (kind === "rango"){
    ui.rangeFrom = f.desde || dateKey(); ui.rangeTo = f.hasta || dateKey(); render();
  }
  else if (kind === "cierre"){
    var key = dateKey(), c = cierreData(key);
    var contado = String(f.contado||"").trim() ? parseMoney(f.contado) : null;
    if (String(f.contado||"").trim() && contado === null)
      e.contado = "Ese monto no se entiende. Escríbelo como 45,50 o déjalo vacío.";
    if (Object.keys(e).length) return fail(e);
    var diferencia = contado == null ? null : contado - c.esperado;
    var cierrePrevio = null; S.closures.forEach(function(x){ if (x.date === key) cierrePrevio = x; });
    var cierre = { id:cierrePrevio ? cierrePrevio.id : uid(), date:key, ts:Date.now(), contado:c.d.contado, fiado:c.d.fiado,
      abonos:c.d.abonosTotal, gastos:c.d.gastosTotal, esperado:c.esperado,
      efectivoContado:contado, diferencia:diferencia };
    S.closures = S.closures.filter(function(x){ return x.date !== key; });
    S.closures.push(cierre);
    if (cierrePrevio) audit(closureAuditText(cierre, "actualizado"), "", cierre.id, "cierre-actualizado", cierre.ts);
    else auditOnce(closureAuditText(cierre), "", cierre.id, "cierre-guardado", cierre.ts);
    save();
    var tel2 = waPhone(S.settings.telefono);
    var expl = contado == null ? "Se guardó sin contar el efectivo."
      : diferencia === 0 ? "El efectivo cuadró exacto con lo que debía haber."
      : diferencia > 0 ? "Sobraron " + money(diferencia) + " frente a lo esperado: puede ser una venta sin registrar."
      : "Faltaron " + money(-diferencia) + " frente a lo esperado: revisa si salió un gasto sin anotar.";
    ui.shareText = cierreTexto(key, c, contado, diferencia);
    showSuccess("Día cerrado",
      "Vendiste " + money(c.d.contado + c.d.fiado) + " hoy. " + expl,
      (tel2 ? '<a class="btn wa huge" target="_blank" rel="noopener" href="https://wa.me/' + tel2 + '?text=' +
        encodeURIComponent(ui.shareText = cierreTexto(key, c, contado, diferencia)) + '">' + icon("chat") + 'Enviar el resumen por WhatsApp</a>'
        : '<button type="button" class="btn wa huge" data-act="share-cierre">' + icon("chat") + 'Compartir o copiar el resumen</button>') +
      '<button type="button" class="btn sec" data-act="go" data-v="inicio">Volver al inicio</button>');
  }
  else if (kind === "ajustes"){
    var min = parseQty(f.minimo);
    if (phoneError(f.telefono)) e.telefono = phoneError(f.telefono);
    if (min === null) e.minimo = "Escribe un número, por ejemplo 5.";
    if (Object.keys(e).length) return fail(e);
    S.settings = { negocio:clampStr(f.negocio,80), dueno:clampStr(f.dueno,80),
      telefono:clampStr(f.telefono,30), minStock:min };
    audit("Ajustes del negocio actualizados.", "", "", "ajustes");
    clearDraft("ajustes"); save(); render();
    showToast("Ajustes guardados.");
  }
  else if (kind === "anular-venta" || kind === "anular-abono" || kind === "anular-gasto"){
    var mot = clampStr(f.motivo, 120);
    if (!mot) return fail({ motivo:"Escribe el motivo. Sin motivo no se anula nada de plata." });
    var snap3 = snapshot();
    if (kind === "anular-venta"){
      var v = byId(S.sales, id); if (!v || v.voided) return;
      if (v.type === "fiado" && customerBalance(v.customerId) - v.total < 0)
        return fail({ anular:"Esta venta fiada ya tiene abonos encima. Anula primero el abono en la cuenta del cliente, y después la venta." });
      v.voided = true; v.voidReason = mot;
      v.items.forEach(function(it){
        if (it.pid){ var pr = product(it.pid); if (pr) pr.stock = round3(pr.stock + it.qty); }
      });
      audit("Venta anulada de " + money(v.total) + " (" + (v.type==="fiado"?"fiado":"contado") + ")", mot, v.id, "venta-anulada");
      save(); render(); showToast("Venta anulada. El stock volvió y quedó en el historial.", snap3);
    } else if (kind === "anular-abono"){
      var pg = byId(S.payments, id); if (!pg || pg.voided) return;
      pg.voided = true; pg.voidReason = mot;
      var cc = customer(pg.customerId);
      audit("Abono anulado de " + money(pg.amount) + (cc ? " de " + cc.name : ""), mot, pg.id, "abono-anulado");
      save(); render(); showToast("Abono anulado. La deuda volvió a su cuenta.", snap3);
    } else {
      var g = byId(S.expenses, id); if (!g || g.voided) return;
      g.voided = true; g.voidReason = mot;
      if (g.productId && g.qtyAdded){
        var pr2 = product(g.productId);
        if (pr2) pr2.stock = round3(pr2.stock - g.qtyAdded);
      }
      audit((g.kind==="compra"?"Compra":"Gasto") + " anulado de " + money(g.amount) + " en " + g.cat + (g.desc ? ": " + g.desc : ""), mot, g.id, "gasto-anulado");
      save(); render(); showToast("Anulado con motivo. Quedó en el historial.", snap3);
    }
  }
}

/* ---------- Arranque ---------- */
window.addEventListener("beforeinstallprompt", function(ev){
  ev.preventDefault(); deferredInstall = ev;
  if (ui.view === "ajustes") render();
});
window.addEventListener("online", function(){ render(); });
window.addEventListener("offline", function(){ render(); });
migrateState();
render();
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)){
  /* Actualización confiable: el worker se comprueba sin caché HTTP y,
     cuando una versión nueva toma el control de una app ya abierta,
     se recarga una sola vez. Los datos y borradores viven en
     localStorage, por lo que la recarga no los elimina. */
  var teniaControlador = !!navigator.serviceWorker.controller;
  var recargandoPorActualizacion = false;
  navigator.serviceWorker.addEventListener("controllerchange", function(){
    if (!teniaControlador || recargandoPorActualizacion) return;
    recargandoPorActualizacion = true;
    window.location.reload();
  });
  window.addEventListener("load", function(){
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(function(reg){
      function buscarActualizacion(){ reg.update().catch(function(){}); }
      buscarActualizacion();
      window.addEventListener("online", buscarActualizacion);
      document.addEventListener("visibilitychange", function(){
        if (document.visibilityState === "visible") buscarActualizacion();
      });
    }).catch(function(){});
  });
}
