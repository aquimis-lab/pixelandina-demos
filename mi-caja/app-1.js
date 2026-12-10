
"use strict";
/* ============================================================
   Mi Caja — PixelAndina
   Ventas, fiado e inventario para tiendas de barrio.
   Local-first: todos los datos viven en este dispositivo
   (localStorage). Sin cuentas, sin servidor, sin nube.
   El dinero se guarda en centavos enteros.
   ============================================================ */
var APP_VERSION = "1.1";
var DB_KEY = "pixelandina-mi-caja-v1";
var DRAFT_KEY = "pixelandina-mi-caja-borradores-v1";
var SUPPORT_WA = "https://wa.me/593939462496";
var MAX_CENTS = 99999999;          /* $ 999.999,99 */
var MAX_QTY = 99999;
var LIMITS = { name: 80, short: 60, note: 240, code: 40 };

/* ---------- Utilidades ---------- */
function esc(s){
  return String(s == null ? "" : s)
    .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}
function uid(){
  return "id" + Date.now().toString(36) + Math.random().toString(36).slice(2,9);
}
function clampStr(s, n){ return String(s == null ? "" : s).trim().slice(0, n); }
function round3(n){ return Math.round(n * 1000) / 1000; }
function qtyTxt(n){
  var s = String(round3(Number(n) || 0));
  return s.replace(".", ",");
}
/* Dinero: centavos enteros -> "$ 1.250,50" */
function money(cents){
  var c = Math.round(Number(cents) || 0);
  var sign = c < 0 ? "-" : "";
  c = Math.abs(c);
  var whole = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  var dec = String(c % 100); if (dec.length < 2) dec = "0" + dec;
  return sign + "$ " + whole + "," + dec;
}
/* Acepta "8", "8,5", "8.50", "1.250,50", "$ 12,00". Devuelve centavos o null. */
function parseMoney(s){
  if (s == null) return null;
  s = String(s).trim().replace(/\$/g,"").replace(/\s/g,"");
  if (!s || !/^[0-9.,]+$/.test(s)) return null;
  var hasDot = s.indexOf(".") >= 0, hasComma = s.indexOf(",") >= 0;
  if (hasDot && hasComma){ s = s.replace(/\./g,"").replace(",", "."); }
  else if (hasComma){ s = s.replace(",", "."); }
  else if (hasDot && /^\d{1,3}(\.\d{3})+$/.test(s)){ s = s.replace(/\./g,""); }
  if ((s.match(/\./g) || []).length > 1) return null;
  var n = Number(s);
  if (!isFinite(n) || n < 0) return null;
  var cents = Math.round(n * 100);
  if (cents > MAX_CENTS) return null;
  return cents;
}
function moneyInput(cents){ /* centavos -> texto editable "12,50" */
  if (cents == null) return "";
  return (Math.round(cents) / 100).toFixed(2).replace(".", ",");
}
function parseQty(s){
  if (s == null) return null;
  s = String(s).trim().replace(/\s/g,"").replace(",", ".");
  if (!/^\d+(\.\d{1,3})?$/.test(s)) return null;
  var n = Number(s);
  if (!isFinite(n) || n < 0 || n > MAX_QTY) return null;
  return round3(n);
}
/* Teléfono ecuatoriano para wa.me: 09xxxxxxxx -> 5939xxxxxxxx; acepta +593 */
function waPhone(raw){
  var d = String(raw || "").replace(/\D/g,"");
  if (/^09\d{8}$/.test(d)) return "593" + d.slice(1);
  if (/^5939\d{8}$/.test(d)) return d;
  if (/^9\d{8}$/.test(d)) return "593" + d;
  if (/^0[2-7]\d{7}$/.test(d)) return "593" + d.slice(1);
  if (/^593[2-7]\d{7}$/.test(d)) return d;
  return null;
}
var DIAS = ["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
var MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
function dateKey(d){
  d = d || new Date();
  var m = String(d.getMonth()+1), day = String(d.getDate());
  return d.getFullYear() + "-" + (m.length<2?"0"+m:m) + "-" + (day.length<2?"0"+day:day);
}
function keyToDate(k){
  var p = String(k||"").split("-");
  return new Date(Number(p[0]), Number(p[1])-1, Number(p[2]));
}
function fechaLarga(d){
  if (typeof d === "string") d = keyToDate(d);
  if (typeof d === "number") d = new Date(d);
  return DIAS[d.getDay()] + " " + d.getDate() + " de " + MESES[d.getMonth()] + " de " + d.getFullYear();
}
function fechaCorta(d){
  if (typeof d === "string") d = keyToDate(d);
  if (typeof d === "number") d = new Date(d);
  return d.getDate() + " de " + MESES[d.getMonth()] + " de " + d.getFullYear();
}
function horaTxt(ts){
  var d = new Date(ts), h = d.getHours(), m = String(d.getMinutes());
  if (m.length < 2) m = "0" + m;
  var ap = h >= 12 ? "p. m." : "a. m.";
  h = h % 12; if (h === 0) h = 12;
  return h + ":" + m + " " + ap;
}
function diasDesde(ts){
  var a = keyToDate(dateKey(new Date(ts))), b = keyToDate(dateKey());
  return Math.round((b - a) / 86400000);
}
function antiguedad(ts){
  var d = diasDesde(ts);
  if (d <= 0) return "de hoy";
  if (d === 1) return "desde ayer";
  return "hace " + d + " días";
}
function norm(s){ /* buscar sin tildes ni mayúsculas */
  return String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
}

/* ---------- Íconos (SVG en línea, siempre con palabra) ---------- */
var ICONS = {
  home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/><path d="M9.5 21v-6h5v6"/>',
  box:'<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5"/><path d="M12 13v8"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  book:'<path d="M5 3h14a1 1 0 0 1 1 1v17H6a1 1 0 0 1-1-1z"/><path d="M5 18a1 1 0 0 1 1-1h14"/><path d="M9 8h7M9 12h5"/>',
  dots:'<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>',
  cash:'<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
  chart:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2A2.6 2.6 0 1 1 12 12.4V14"/><circle cx="12" cy="17.2" r=".6"/>',
  cart:'<path d="M3 4h2.5l2.2 11h10.6l2-8H7"/><circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>',
  truck:'<path d="M2 7h12v10H2zM14 10h4l3 3v4h-7"/><circle cx="6.5" cy="19" r="1.8"/><circle cx="17" cy="19" r="1.8"/>',
  home2:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/>',
  bulb:'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5"/>',
  food:'<path d="M5 3v7a2 2 0 0 0 2 2v9M5 3v4M9 3v4M9 3v7a2 2 0 0 1-2 2"/><path d="M17 3c-1.7 1.5-2.5 4-2.5 6.5 0 2 .8 3 2.5 3V21"/>',
  tag:'<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1.6"/>',
  check:'<path d="M4 12.5 9.5 18 20 6.5"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
  chat:'<path d="M21 12a9 9 0 0 1-13.2 8L3 21l1.1-4.6A9 9 0 1 1 21 12z"/>'
};
function icon(name){
  return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
    (ICONS[name] || ICONS.tag) + '</svg>';
}

/* ---------- Estado ---------- */
function emptyState(){
  return {
    app: "mi-caja", version: 1, example: false,
    settings: { negocio:"", dueno:"", telefono:"", minStock: 5 },
    products: [], customers: [], sales: [], payments: [],
    expenses: [], closures: [], audit: []
  };
}
var S = load();
var drafts = loadDrafts();
function load(){
  try{
    var raw = localStorage.getItem(DB_KEY);
    if (!raw) return emptyState();
    var data = JSON.parse(raw);
    if (!validState(data)) return emptyState();
    return data;
  }catch(e){ return emptyState(); }
}
function loadDrafts(){
  try{
    var d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}");
    return (d && typeof d === "object") ? d : {};
  }catch(e){ return {}; }
}
function save(){
  try{ localStorage.setItem(DB_KEY, JSON.stringify(S)); return true; }
  catch(e){
    showToast("No se pudo guardar en este teléfono (sin espacio). Exporta un respaldo y libera espacio.");
    return false;
  }
}
function saveDrafts(){
  try{ localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts)); }catch(e){}
}
function audit(text, reason, ref, kind, ts){
  S.audit.push({ id: uid(), ts: ts || Date.now(), text: String(text), reason: reason || "",
    ref: ref || "", kind: kind || "" });
  if (S.audit.length > 5000) S.audit = S.audit.slice(-5000);
}
function auditOnce(text, reason, ref, kind, ts){
  if (S.audit.some(function(x){ return x.ref === ref && x.kind === kind; })) return false;
  audit(text, reason, ref, kind, ts); return true;
}
function saleAuditText(v){
  var c = v.customerId ? customer(v.customerId) : null;
  var detalle = v.items.map(function(i){ return qtyTxt(i.qty) + " × " + i.name; }).join(", ");
  return "Venta " + (v.type === "fiado" ? "fiada" : "al contado") + " de " + money(v.total) +
    (v.type === "fiado" ? " a " + (c ? c.name : "un cliente") : " en " + (v.method || "Efectivo").toLowerCase()) +
    (detalle ? ": " + detalle : "") + ".";
}
function paymentAuditText(x){
  var c = customer(x.customerId);
  return "Abono de " + money(x.amount) + (c ? " de " + c.name : "") +
    " en " + (x.method || "Efectivo").toLowerCase() + (x.note ? ": " + x.note : "") + ".";
}
function expenseAuditText(e, verbo){
  return (e.kind === "compra" ? "Compra" : "Gasto") + " " + (verbo || "registrado") + " de " +
    money(e.amount) + " en " + e.cat + (e.desc ? ": " + e.desc : "") +
    (e.provider ? " (" + e.provider + ")" : "") + " · " + fechaCorta(e.date) + ".";
}
function closureAuditText(x, verbo){
  return "Cierre del día " + (verbo || "guardado") + " (" + fechaCorta(x.date) + "): vendido " +
    money((x.contado||0) + (x.fiado||0)) + ", abonos " + money(x.abonos||0) +
    ", gastos " + money(x.gastos||0) + ", efectivo esperado " + money(x.esperado||0) +
    (x.efectivoContado == null ? "." : ", contado " + money(x.efectivoContado) +
      (x.diferencia === 0 ? " (cuadró exacto)." : x.diferencia > 0
        ? " (sobraron " + money(x.diferencia) + ")." : " (faltaron " + money(-x.diferencia) + ")."));
}
var EXPENSE_CAT_NAMES = ["Mercadería","Arriendo","Luz y agua","Transporte","Ayudante","Comida","Otros"];
function normalizeExpenseCat(cat){
  var limpio = clampStr(cat, 40);
  for (var i=0;i<EXPENSE_CAT_NAMES.length;i++)
    if (norm(EXPENSE_CAT_NAMES[i]) === norm(limpio)) return EXPENSE_CAT_NAMES[i];
  return limpio || "Otros";
}
/* Migración segura: normaliza categorías y completa la auditoría de
   movimientos ya existentes sin borrar ni duplicar registros. */
function migrateState(){
  var changed = false;
  S.expenses.forEach(function(e){
    var cat = normalizeExpenseCat(e.cat);
    if (e.cat !== cat){ e.cat = cat; changed = true; }
  });
  S.customers.forEach(function(x){
    if (auditOnce("Cliente creado: " + x.name + ".", "", x.id, "cliente-creado", x.created || Date.now())) changed = true;
  });
  S.sales.forEach(function(v){
    if (auditOnce(saleAuditText(v), "", v.id, "venta-creada", v.ts)) changed = true;
  });
  S.payments.forEach(function(x){
    if (auditOnce(paymentAuditText(x), "", x.id, "abono-creado", x.ts)) changed = true;
  });
  S.expenses.forEach(function(e){
    if (auditOnce(expenseAuditText(e), "", e.id, "gasto-creado", e.ts)) changed = true;
  });
  S.closures.forEach(function(x){
    if (auditOnce(closureAuditText(x), "", x.id, "cierre-guardado", x.ts)) changed = true;
  });
  if (changed) save();
}
/* Validación estricta de estructura (carga e importación) */
function isInt(n){ return typeof n === "number" && isFinite(n) && Math.floor(n) === n; }
function isNum(n){ return typeof n === "number" && isFinite(n); }
function isStr(s){ return typeof s === "string"; }
function validState(d){
  if (!d || typeof d !== "object" || Array.isArray(d)) return false;
  if (d.app !== "mi-caja" || d.version !== 1) return false;
  if (!d.settings || typeof d.settings !== "object") return false;
  if (!isStr(d.settings.negocio) || !isStr(d.settings.dueno) || !isStr(d.settings.telefono)) return false;
  if (!isNum(d.settings.minStock)) return false;
  var arrays = ["products","customers","sales","payments","expenses","closures","audit"];
  for (var i=0;i<arrays.length;i++){
    if (!Array.isArray(d[arrays[i]]) || d[arrays[i]].length > 50000) return false;
  }
  function every(arr, fn){ for (var j=0;j<arr.length;j++){ if (!arr[j] || typeof arr[j] !== "object" || !isStr(arr[j].id) || !fn(arr[j])) return false; } return true; }
  if (!every(d.products, function(p){ return isStr(p.name) && isInt(p.price) && (p.cost===null||isInt(p.cost)) && isNum(p.stock) && isNum(p.min); })) return false;
  if (!every(d.customers, function(c){ return isStr(c.name); })) return false;
  if (!every(d.sales, function(v){
    return isNum(v.ts) && isInt(v.total) && (v.type==="contado"||v.type==="fiado") && Array.isArray(v.items) &&
      v.items.every(function(it){ return it && isStr(it.name) && isInt(it.price) && isNum(it.qty); });
  })) return false;
  if (!every(d.payments, function(p){ return isNum(p.ts) && isInt(p.amount) && isStr(p.customerId); })) return false;
  if (!every(d.expenses, function(e){ return isNum(e.ts) && isInt(e.amount) && isStr(e.date); })) return false;
  if (!every(d.closures, function(c){ return isStr(c.date) && isNum(c.ts); })) return false;
  if (!every(d.audit, function(a){ return isNum(a.ts) && isStr(a.text); })) return false;
  return true;
}

/* ---------- Cálculos del negocio ---------- */
function byId(arr, id){ for (var i=0;i<arr.length;i++) if (arr[i].id === id) return arr[i]; return null; }
function product(id){ return byId(S.products, id); }
function customer(id){ return byId(S.customers, id); }
function liveSales(){ return S.sales.filter(function(v){ return !v.voided; }); }
function livePayments(){ return S.payments.filter(function(p){ return !p.voided; }); }
function liveExpenses(){ return S.expenses.filter(function(e){ return !e.voided; }); }
function sum(arr, fn){ return arr.reduce(function(a,x){ return a + fn(x); }, 0); }
function salesOn(key){ return liveSales().filter(function(v){ return dateKey(new Date(v.ts)) === key; }); }
function customerBalance(id){
  var fiado = sum(liveSales().filter(function(v){ return v.type==="fiado" && v.customerId===id; }), function(v){ return v.total; });
  var abonos = sum(livePayments().filter(function(p){ return p.customerId===id; }), function(p){ return p.amount; });
  return fiado - abonos;
}
/* Fecha de la deuda más vieja aún sin cubrir (los abonos cubren primero lo más viejo) */
function oldestDebtTs(id){
  var ventas = liveSales().filter(function(v){ return v.type==="fiado" && v.customerId===id; })
    .sort(function(a,b){ return a.ts-b.ts; });
  var pagado = sum(livePayments().filter(function(p){ return p.customerId===id; }), function(p){ return p.amount; });
  for (var i=0;i<ventas.length;i++){
    if (pagado >= ventas[i].total){ pagado -= ventas[i].total; }
    else return ventas[i].ts;
  }
  return null;
}
function stockState(p){
  if (p.stock <= 0) return { key:"agotado", label:"Agotado", cls:"bad" };
  if (p.stock <= p.min) return { key:"bajo", label:"Stock bajo", cls:"warn" };
  return { key:"ok", label:"Con stock", cls:"ok" };
}
function hasRealData(){
  return !!(S.products.length || S.customers.length || S.sales.length || S.expenses.length || S.payments.length);
}
function frequentProducts(){
  var score = {};
  liveSales().forEach(function(v){ v.items.forEach(function(it){
    if (!it.pid) return;
    if (!score[it.pid]) score[it.pid] = { qty:0, last:0 };
    score[it.pid].qty += it.qty;
    score[it.pid].last = Math.max(score[it.pid].last, v.ts);
  });});
  return S.products.filter(function(p){ return p.active !== false; }).slice().sort(function(a,b){
    var x = score[a.id]||{qty:0,last:0}, y = score[b.id]||{qty:0,last:0};
    return (y.qty-x.qty) || (y.last-x.last) || a.name.localeCompare(b.name,"es");
  });
}
function inRangeKey(key, from, to){ return key >= from && key <= to; }
function periodRange(kind){
  var now = new Date(), today = dateKey(now);
  if (kind === "hoy") return { from: today, to: today, label: "Hoy, " + fechaLarga(now) };
  if (kind === "semana"){
    var d = new Date(now); var dow = (d.getDay()+6) % 7; d.setDate(d.getDate()-dow);
    return { from: dateKey(d), to: today, label: "Esta semana (desde el " + fechaCorta(d) + ")" };
  }
  if (kind === "mes"){
    var f = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from: dateKey(f), to: today, label: "Este mes (" + MESES[now.getMonth()] + " de " + now.getFullYear() + ")" };
  }
  var from = ui.rangeFrom || today, to = ui.rangeTo || today;
  if (from > to){ var t=from; from=to; to=t; }
  return { from: from, to: to, label: "Del " + fechaCorta(from) + " al " + fechaCorta(to) };
}
function reportData(r){
  var ventas = liveSales().filter(function(v){ return inRangeKey(dateKey(new Date(v.ts)), r.from, r.to); });
  var abonos = livePayments().filter(function(p){ return inRangeKey(dateKey(new Date(p.ts)), r.from, r.to); });
  var gastos = liveExpenses().filter(function(e){ return inRangeKey(e.date, r.from, r.to); });
  var margen = 0, sinCosto = 0, conCosto = 0, porProducto = {};
  ventas.forEach(function(v){ v.items.forEach(function(it){
    if (it.cost == null) sinCosto++; else { conCosto++; margen += Math.round((it.price - it.cost) * it.qty); }
    var k = it.pid || ("libre:" + it.name);
    if (!porProducto[k]) porProducto[k] = { name: it.name, qty: 0, total: 0 };
    porProducto[k].qty += it.qty;
    porProducto[k].total += Math.round(it.price * it.qty);
  });});
  return {
    ventas: ventas, abonos: abonos, gastos: gastos,
    contado: sum(ventas.filter(function(v){return v.type==="contado";}), function(v){return v.total;}),
    fiado: sum(ventas.filter(function(v){return v.type==="fiado";}), function(v){return v.total;}),
    abonosTotal: sum(abonos, function(p){return p.amount;}),
    gastosTotal: sum(gastos, function(e){return e.amount;}),
    margen: margen, sinCosto: sinCosto, conCosto: conCosto,
    top: Object.keys(porProducto).map(function(k){return porProducto[k];})
      .sort(function(a,b){ return b.total-a.total; })
  };
}

/* ---------- Estado de pantalla ---------- */
var ui = {
  view:"inicio", id:null, q:"", filter:"todos", cat:"", errors:{}, notice:"",
  sellMethod:"Efectivo", sellCustomer:"", sellMode:"", quickOpen:false, sellError:"",
  report:"hoy", rangeFrom:"", rangeTo:"", hist:"ventas", success:null,
  expFilter:"todos", pendingImport:null, closureError:""
};
var deferredInstall = null;
var busy = false;
function go(view, id){
  ui.view = view; ui.id = id || null; ui.q = ""; ui.filter = "todos"; ui.cat = "";
  ui.errors = {}; ui.notice = ""; ui.sellError = ""; ui.expFilter = "todos";
  ui.sellMode = ""; ui.sellCustomer = "";
  render(); window.scrollTo(0,0);
}
function fErr(name){
  return ui.errors[name] ? '<p class="err" role="alert" data-error-for="' + esc(name) + '">' + esc(ui.errors[name]) + '</p>' : "";
}
function draftOf(key, defaults){
  var d = drafts.forms && drafts.forms[key];
  var out = {};
  Object.keys(defaults).forEach(function(k){ out[k] = (d && d[k] != null) ? d[k] : defaults[k]; });
  return out;
}
function clearDraft(key){
  if (drafts.forms) delete drafts.forms[key];
  saveDrafts();
}
var fieldSeq = 0;
function field(label, name, value, attrs, hint){
  var fid = "f-" + name + "-" + (++fieldSeq);
  return '<label for="' + esc(fid) + '">' + esc(label) +
    (hint ? '<span class="hint">' + esc(hint) + '</span>' : '') + '</label>' +
    '<input id="' + esc(fid) + '" name="' + esc(name) + '" value="' + esc(value) + '" ' + (attrs||"") + '>' + fErr(name);
}
function searchBar(placeholder){
  return '<div class="searchbar">' + icon("search") +
    '<label class="sr" for="buscador">' + esc(placeholder) + '</label>' +
    '<input id="buscador" type="search" data-search="1" autocomplete="off" placeholder="' + esc(placeholder) +
    '" value="' + esc(ui.q) + '"></div>';
}
function chips(options, current, act){
  return '<div class="chips" role="group">' + options.map(function(o){
    return '<button type="button" class="chip" data-act="' + act + '" data-v="' + esc(o[0]) +
      '" aria-pressed="' + (current===o[0]) + '">' + esc(o[1]) + '</button>';
  }).join("") + '</div>';
}
function initials(name){
  var p = String(name||"?").trim().split(/\s+/);
  return ((p[0]||"?")[0] + (p[1] ? p[1][0] : "")).toUpperCase();
}
function avatar(name){
  var n = 0, s = String(name||"");
  for (var i=0;i<s.length;i++) n += s.charCodeAt(i);
  return '<span class="avatar c' + (n % 5) + '" aria-hidden="true">' + esc(initials(name)) + '</span>';
}
function backBtn(view, label, id){
  return '<button type="button" class="back" data-act="go" data-v="' + esc(view) + '"' +
    (id ? ' data-id="' + esc(id) + '"' : '') + '>← ' + esc(label || "Volver") + '</button>';
}

/* ---------- Avisos y Deshacer (5 segundos) ---------- */
var toastTimer = null, undoSnapshot = null;
function snapshot(){ return JSON.stringify({ s:S, d:drafts }); }
function showToast(text, snap){
  var t = document.getElementById("toast");
  undoSnapshot = snap || null;
  t.innerHTML = '<p>' + esc(text) + '</p>' +
    (snap ? '<button type="button" data-act="undo">Deshacer</button>' : '');
  t.className = "show";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ t.className = ""; undoSnapshot = null; }, snap ? 5000 : 4200);
}
function doUndo(){
  if (!undoSnapshot) return;
  try{
    var data = JSON.parse(undoSnapshot);
    if (validState(data.s)){ S = data.s; drafts = data.d || {}; save(); saveDrafts(); }
  }catch(e){}
  undoSnapshot = null;
  document.getElementById("toast").className = "";
  if (ui.view === "exito") ui.view = "inicio";
  render();
  showToast("Listo: se deshizo la última acción.");
}

/* ---------- Marco de la app ---------- */
function render(keepFocus){
  var views = {
    inicio: vInicio, vender: vVender, productos: vProductos, producto: vProducto,
    "producto-form": vProductoForm, fiado: vFiado, cliente: vCliente,
    "cliente-form": vClienteForm, abono: vAbono, mas: vMas, gastos: vGastos,
    "gasto-form": vGastoForm, reportes: vReportes, cierre: vCierre,
    historial: vHistorial, venta: vVenta, ajustes: vAjustes, ayuda: vAyuda,
    exito: vExito, importar: vImportar, borrar: vBorrar, "borrar-ejemplo": vBorrarEjemplo
  };
  var fn = views[ui.view] || vInicio;
  var negocio = S.settings.negocio || "Mi tienda";
  var active = { inicio:"inicio", vender:"vender", productos:"productos", producto:"productos",
    "producto-form":"productos", fiado:"fiado", cliente:"fiado", "cliente-form":"fiado", abono:"fiado" }[ui.view] || "mas";
  function navBtn(view, ic, label, cls){
    return '<button type="button" class="' + (cls||"") + '" data-act="go" data-v="' + view + '"' +
      (active===view ? ' aria-current="page"' : '') + '>' + icon(ic) + '<span>' + label + '</span></button>';
  }
  document.getElementById("app").innerHTML =
    '<header class="top"><div class="top-in">' +
      '<span class="logo" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none">' +
      '<path d="M3 19 9.5 7l4 6 2.6-3.6L21 19z" fill="#4338ca"/><path d="M9.5 7 12 10.7 7.4 10.7z" fill="#a78bfa"/></svg></span>' +
      '<div><h1>Mi Caja</h1><p class="sub">PixelAndina</p></div>' +
      '<div class="biz"><div class="n">' + esc(negocio) + '</div><div class="d">' + esc(fechaCorta(new Date())) + '</div></div>' +
    '</div></header>' +
    (navigator.onLine ? '' : '<p class="offline" role="status">Sin conexión: puedes seguir trabajando. Todo se guarda en este teléfono.</p>') +
    (S.example ? '<div class="examplebar"><div class="in"><p>Estás viendo datos de <strong>ejemplo</strong>. Tócalos y aprende sin miedo.</p>' +
      '<button type="button" class="btn sec auto" data-act="borrar-ejemplo">Borrar ejemplo</button></div></div>' : '') +
    '<main class="wrap">' + fn() + '</main>' +
    '<nav class="bottom" aria-label="Principal"><div class="in">' +
      navBtn("inicio","home","Inicio") + navBtn("productos","box","Productos") +
      navBtn("vender","plus","Vender","sell") + navBtn("fiado","book","Fiado") +
      navBtn("mas","dots","Más") +
    '</div></nav>';
  if (keepFocus){
    var el = document.getElementById(keepFocus);
    if (el){ el.focus(); var v = el.value; try{ el.setSelectionRange(v.length, v.length); }catch(e){} }
  }
}
function vExito(){
  var x = ui.success || { title:"Listo", text:"", actions:"" };
  return '<div class="narrow"><div class="sheet center" style="margin-top:28px">' +
    '<div class="success-badge">' + icon("check") + '</div>' +
    '<h2>' + esc(x.title) + '</h2><p style="font-size:18px">' + esc(x.text) + '</p>' +
    (x.detail || "") + '</div><div class="stack">' + (x.actions || "") + '</div></div>';
}
function showSuccess(title, text, actions, detail){
  ui.success = { title:title, text:text, actions:actions, detail:detail || "" };
  ui.view = "exito"; render(); window.scrollTo(0,0);
}

/* ---------- Inicio ---------- */
function saleRow(v){
  var c = v.customerId ? customer(v.customerId) : null;
  var detalle = v.items.map(function(it){ return qtyTxt(it.qty) + " × " + it.name; }).join(", ");
  var estado = v.voided ? '<span class="tag bad">Anulada</span>'
    : v.type === "fiado" ? '<span class="tag warn">Fiado' + (c ? " · " + esc(c.name) : "") + '</span>'
    : '<span class="tag ok">Contado · ' + esc(v.method || "Efectivo") + '</span>';
  return '<li><button type="button" class="item" data-act="go" data-v="venta" data-id="' + esc(v.id) + '">' +
    '<span class="iconbox' + (v.type==="fiado" ? " amber" : " green") + '">' + icon(v.type==="fiado" ? "book" : "cash") + '</span>' +
    '<span class="grow"><span class="t">' + esc(detalle) + '</span>' +
    '<span class="d" style="display:block">' + esc(fechaCorta(v.ts)) + ' · ' + esc(horaTxt(v.ts)) + '</span>' + estado + '</span>' +
    '<span class="amt">' + esc(money(v.total)) + '</span></button></li>';
}
function vInicio(){
  if (!hasRealData()){
    return '<section class="hero"><p class="kicker">Mi Caja · PixelAndina</p>' +
      '<p class="num" style="font-size:32px">Tu tienda, ordenada en el teléfono</p>' +
      '<p class="ctx">Ventas, fiado e inventario en segundos. Sin internet, sin cuentas y sin cuaderno.</p></section>' +
      '<div class="empty"><p class="big">Aún no tienes ventas hoy</p>' +
      '<p class="muted">Empieza con tu primera venta: no necesitas cargar productos antes, puedes vender solo por el monto.</p>' +
      '<div class="stack"><button type="button" class="btn huge" data-act="go" data-v="vender">' + icon("plus") + 'Registrar mi primera venta</button>' +
      '<button type="button" class="btn sec" data-act="ejemplo">Ver un ejemplo</button></div>' +
      '<p class="small muted">El ejemplo es una tienda de barrio con datos de prueba. Puedes borrarlo cuando quieras, con confirmación.</p></div>' +
      '<div class="menu-grid">' +
        menuCard("productos","box","Cargar mis productos","Precios y stock, para vender con dos toques.") +
        menuCard("ayuda","help","Cómo funciona","Preguntas frecuentes en español simple.") +
      '</div>';
  }
  var today = dateKey();
  var ayer = new Date(); ayer.setDate(ayer.getDate()-1);
  var hoyVentas = salesOn(today), ayerVentas = salesOn(dateKey(ayer));
  var vendidoHoy = sum(hoyVentas, function(v){return v.total;});
  var vendidoAyer = sum(ayerVentas, function(v){return v.total;});
  var contadoHoy = sum(hoyVentas.filter(function(v){return v.type==="contado";}), function(v){return v.total;});
  var fiadoHoy = vendidoHoy - contadoHoy;
  var deudores = S.customers.map(function(c){ return { c:c, saldo:customerBalance(c.id), desde:oldestDebtTs(c.id) }; })
    .filter(function(x){ return x.saldo > 0; });
  var fiadoTotal = sum(deudores, function(x){return x.saldo;});
  var bajos = S.products.filter(function(p){ return p.active!==false && stockState(p).key!=="ok"; });
  var abonosHoy = sum(livePayments().filter(function(p){ return dateKey(new Date(p.ts))===today; }), function(p){return p.amount;});
  var comparacion = vendidoAyer > 0
    ? (vendidoHoy >= vendidoAyer ? "Vas mejor que ayer (" + money(vendidoAyer) + ")."
                                 : "Ayer vendiste " + money(vendidoAyer) + ".")
    : "Contado " + money(contadoHoy) + " · Fiado " + money(fiadoHoy) + ".";
  var viejos = deudores.filter(function(x){ return x.desde && diasDesde(x.desde) >= 7; })
    .sort(function(a,b){ return a.desde-b.desde; });
  var ultimas = S.sales.slice().sort(function(a,b){return b.ts-a.ts;}).slice(0,5);

  var alertas = "";
  if (bajos.length || viejos.length){
    alertas = '<div class="section-head"><h3>Para revisar hoy</h3></div><ul class="list">' +
      viejos.slice(0,3).map(function(x){
        return '<li><button type="button" class="item" data-act="go" data-v="cliente" data-id="' + esc(x.c.id) + '">' +
          avatar(x.c.name) + '<span class="grow"><span class="t">' + esc(x.c.name) + ' debe ' + esc(money(x.saldo)) + '</span>' +
          '<span class="d" style="display:block">Fiado ' + esc(antiguedad(x.desde)) + ' · toca para cobrar o recordar</span></span>' +
          '<span class="tag bad">Fiado viejo</span></button></li>';
      }).join("") +
      bajos.slice(0,4).map(function(p){
        var e = stockState(p);
        return '<li><button type="button" class="item" data-act="go" data-v="producto" data-id="' + esc(p.id) + '">' +
          '<span class="iconbox ' + (e.key==="agotado"?"red":"amber") + '">' + icon("box") + '</span>' +
          '<span class="grow"><span class="t">' + esc(p.name) + '</span>' +
          '<span class="d" style="display:block">Quedan ' + esc(qtyTxt(p.stock)) + ' ' + esc(p.unit||"unidades") + '</span></span>' +
          '<span class="tag ' + e.cls + '">' + esc(e.label) + '</span></button></li>';
      }).join("") + '</ul>';
  } else {
    alertas = '<div class="okbox alert-card">' + icon("check") +
      '<p style="margin:0"><strong>Todo en orden.</strong> No hay stock bajo ni fiados viejos por revisar.</p></div>';
  }
  return '<section class="hero"><p class="kicker">Vendido hoy · ' + esc(fechaLarga(new Date())) + '</p>' +
    '<p class="num">' + esc(money(vendidoHoy)) + '</p>' +
    '<p class="ctx">' + hoyVentas.length + (hoyVentas.length===1 ? " venta" : " ventas") + ' · ' + esc(comparacion) + '</p></section>' +
    '<div class="stats">' +
      '<button type="button" class="stat ' + (fiadoTotal>0?"amber":"green") + '" data-act="go" data-v="fiado">' +
        '<span class="lbl">Fiado pendiente</span><div class="num">' + esc(money(fiadoTotal)) + '</div>' +
        '<div class="ctx">' + (deudores.length ? deudores.length + (deudores.length===1?" cliente debe":" clientes deben") : "Nadie te debe. Bien.") + '</div></button>' +
      '<button type="button" class="stat ' + (bajos.length?"red":"green") + '" data-act="ir-stock-bajo">' +
        '<span class="lbl">Stock bajo</span><div class="num">' + bajos.length + '</div>' +
        '<div class="ctx">' + (bajos.length ? "productos por reponer" : "inventario tranquilo") + '</div></button>' +
      '<button type="button" class="stat green" data-act="go" data-v="reportes">' +
        '<span class="lbl">Abonos de hoy</span><div class="num">' + esc(money(abonosHoy)) + '</div>' +
        '<div class="ctx">plata de fiados que volvió</div></button>' +
    '</div>' +
    '<div class="cols"><div>' + alertas +
      '<div class="section-head"><h3>Últimas ventas</h3>' +
      '<button type="button" data-act="go" data-v="historial">Ver historial</button></div>' +
      (ultimas.length ? '<ul class="list">' + ultimas.map(saleRow).join("") + '</ul>'
        : '<div class="empty"><p class="big">Aún no tienes ventas hoy</p><p class="muted">Tu primera venta aparecerá aquí.</p></div>') +
    '</div><div>' +
      '<div class="sheet"><h3 style="margin-top:0">Cerrar el día</h3>' +
      '<p class="muted">Mira cuánto entró, cuánto quedó fiado y si el efectivo cuadra. Si ayer no cerraste, no pasa nada.</p>' +
      '<button type="button" class="btn sec" data-act="go" data-v="cierre">' + icon("clock") + 'Cerrar el día de hoy</button></div>' +
      '<div class="sheet"><h3 style="margin-top:0">Atajos</h3><div class="stack">' +
      '<button type="button" class="btn sec" data-act="go" data-v="gastos">' + icon("cash") + 'Registrar un gasto</button>' +
      '<button type="button" class="btn sec" data-act="go" data-v="reportes">' + icon("chart") + 'Ver reportes</button>' +
      '</div></div>' +
    '</div></div>' +
    '<div class="fab-cta"><button type="button" class="btn huge" data-act="go" data-v="vender">' + icon("plus") + 'Venta</button></div>';
}
function menuCard(view, ic, title, desc){
  return '<button type="button" class="menu-card" data-act="go" data-v="' + esc(view) + '">' +
    '<span class="iconbox">' + icon(ic) + '</span><span><span class="t">' + esc(title) + '</span>' +
    '<span class="d">' + esc(desc) + '</span></span><span class="chev" aria-hidden="true">›</span></button>';
}

/* ---------- Datos de ejemplo (solo si la persona los pide) ---------- */
function seedExample(){
  if (hasRealData()){ showToast("Ya tienes datos propios, por eso no se carga el ejemplo."); return; }
  var now = Date.now(), DIA = 86400000;
  S = emptyState(); S.example = true;
  S.settings = { negocio:"Tienda La Esquina (Ejemplo)", dueno:"Doña Rosa", telefono:"", minStock:5 };
  var P = [
    ["Arroz 1 kg",125,95,18,"fundas","Víveres"],["Aceite 1 litro",285,230,4,"botellas","Víveres"],
    ["Huevos cubeta de 30",450,380,6,"cubetas","Víveres"],["Leche 1 litro",115,90,12,"fundas","Lácteos"],
    ["Pan enrollado",25,15,40,"unidades","Panadería"],["Gaseosa 1,35 litros",150,115,9,"botellas","Bebidas"],
    ["Atún en lata",165,135,3,"latas","Víveres"],["Detergente 1 kg",320,260,7,"fundas","Limpieza"],
    ["Queso criollo 500 g",275,220,0,"unidades","Lácteos"]
  ].map(function(x){
    return { id:uid(), name:x[0], price:x[1], cost:x[2], stock:x[3], min:5, unit:x[4], cat:x[5], code:"", active:true, created:now-20*DIA };
  });
  S.products = P;
  var C = ["María Fernanda","Don Carlos","Vecina Lucía"].map(function(n){
    return { id:uid(), name:n, phone:"", note:"Cliente de ejemplo", created:now-20*DIA };
  });
  S.customers = C;
  function item(p, q){ return { pid:p.id, name:p.name, price:p.price, cost:p.cost, qty:q, unit:p.unit }; }
  function venta(ts, items, type, c, method){
    S.sales.push({ id:uid(), ts:ts, items:items, type:type, method:method||"Efectivo",
      customerId: c ? c.id : "", total: sum(items, function(i){return Math.round(i.price*i.qty);}),
      voided:false, voidReason:"" });
  }
  venta(now-9*DIA, [item(P[0],2), item(P[1],1)], "fiado", C[1]);
  venta(now-3*DIA, [item(P[2],1), item(P[4],8)], "fiado", C[0]);
  venta(now-1*DIA, [item(P[5],2), item(P[6],2)], "contado", null);
  venta(now-1*DIA, [item(P[0],1), item(P[3],2)], "contado", null, "Transferencia");
  venta(now-3*3600000, [item(P[4],10), item(P[3],1)], "contado", null);
  venta(now-1*3600000, [item(P[7],1)], "fiado", C[2]);
  S.payments.push({ id:uid(), ts:now-2*3600000, customerId:C[0].id, amount:300, method:"Efectivo",
    note:"Abono de ejemplo", voided:false, voidReason:"" });
  S.expenses.push({ id:uid(), ts:now-1*DIA, date:dateKey(new Date(now-1*DIA)), kind:"compra", cat:"Mercadería",
    amount:3850, desc:"Compra en el mercado (ejemplo)", provider:"Mercado central", method:"Efectivo",
    productId:"", qtyAdded:0, voided:false, voidReason:"" });
  S.exampleIds = S.products.concat(S.customers, S.sales, S.payments, S.expenses, S.closures)
    .map(function(x){ return x.id; });
  audit("Se cargaron los datos de ejemplo.");
  save(); go("inicio");
  showToast("Ejemplo cargado. Puedes borrarlo arriba, con confirmación.");
}
function vBorrarEjemplo(){
  if (!S.example) return backBtn("inicio","Volver al inicio") +
    '<div class="empty"><p class="big">No hay datos de ejemplo</p></div>';
  var todos = S.products.concat(S.customers, S.sales, S.payments, S.expenses, S.closures);
  var conocidos = Array.isArray(S.exampleIds) ? S.exampleIds : null;
  var anadidos = conocidos ? todos.filter(function(x){ return conocidos.indexOf(x.id) < 0; }).length : null;
  var aviso = anadidos === null
    ? "Puede incluir datos que hayas añadido encima del ejemplo."
    : anadidos ? "Incluye " + anadidos + (anadidos === 1 ? " dato añadido" : " datos añadidos") + " encima del ejemplo."
    : "No se detectaron datos añadidos encima del ejemplo.";
  return backBtn("inicio","Volver sin borrar") +
    '<div class="narrow"><section class="sheet"><h2 style="margin-top:0">¿Borrar el ejemplo?</h2>' +
    '<p class="err">Se eliminarán de este teléfono el ejemplo completo y cualquier dato añadido encima de él.</p>' +
    '<p>' + esc(aviso) + ' Ahora hay ' + S.products.length + ' productos, ' + S.customers.length +
    ' clientes, ' + S.sales.length + ' ventas, ' + S.payments.length + ' abonos, ' +
    S.expenses.length + ' gastos y ' + S.closures.length + ' cierres.</p>' +
    '<p class="muted">Al borrar tendrás unos segundos para tocar Deshacer.</p>' +
    '<div class="stack"><button type="button" class="btn danger-solid huge" data-act="confirm-borrar-ejemplo">Sí, borrar el ejemplo</button>' +
    '<button type="button" class="btn sec" data-act="go" data-v="inicio">Cancelar, no borrar nada</button></div></section></div>';
}
function deleteExample(){
  var snap = snapshot();
  S = emptyState();
  audit("Se borraron los datos de ejemplo.");
  drafts = {}; save(); saveDrafts(); go("inicio");
  showToast("Ejemplo borrado. Tu caja quedó limpia para empezar.", snap);
}

/* ---------- Vender ---------- */
function cart(){ if (!Array.isArray(drafts.cart)) drafts.cart = []; return drafts.cart; }
function cartTotal(){ return sum(cart(), function(i){ return Math.round(i.price * i.qty); }); }
function cartSheet(withPay){
  var c = cart();
  if (!c.length) return "";
  return '<section class="sheet" id="venta-curso" aria-label="Venta en curso"><h3 style="margin-top:0">Venta en curso</h3>' +
    '<p class="small muted">Se guarda sola: si cierras la app, al volver seguirá aquí.</p>' +
    (ui.sellError ? '<p class="err" role="alert">' + esc(ui.sellError) + '</p>' : '') +
    '<ul class="list">' + c.map(function(it, i){
      return '<li><div class="item"><span class="grow"><span class="t">' + esc(it.name) + '</span>' +
        '<span class="d" style="display:block">' + esc(money(it.price)) + ' cada uno · ' + esc(money(Math.round(it.price*it.qty))) + '</span></span>' +
        '<span class="qty"><button type="button" data-act="cart-minus" data-i="' + i + '" aria-label="Quitar uno de ' + esc(it.name) + '">−</button>' +
        '<span class="n">' + esc(qtyTxt(it.qty)) + '</span>' +
        '<button type="button" data-act="cart-plus" data-i="' + i + '" aria-label="Agregar uno de ' + esc(it.name) + '">+</button></span></div></li>';
    }).join("") + '</ul>' +
    '<div class="total-line"><span style="font-weight:800;font-size:18px">Total</span><span class="num">' + esc(money(cartTotal())) + '</span></div>' +
    (withPay ?
      '<fieldset><legend>Si es contado, ¿cómo te pagan?</legend><div class="chips">' +
      ["Efectivo","Transferencia"].map(function(m){
        return '<button type="button" class="chip" data-act="sell-method" data-v="' + m + '" aria-pressed="' + (ui.sellMethod===m) + '">' + m + '</button>';
      }).join("") + '</div></fieldset>' +
      '<div class="row"><button type="button" class="btn huge" data-act="save-contado">' + icon("cash") + 'Contado</button>' +
      '<button type="button" class="btn huge sec" data-act="ir-fiado">' + icon("book") + 'Fiado</button></div>' +
      '<button type="button" class="btn ghost" data-act="cart-clear">Vaciar esta venta</button>'
      : '') +
    '</section>';
}
function vVender(){
  if (ui.sellMode === "fiado" && cart().length) return vVenderFiado();
  var q = norm(ui.q);
  var todos = frequentProducts();
  var lista = q ? todos.filter(function(p){ return norm(p.name + " " + (p.code||"") + " " + (p.cat||"")).indexOf(q) >= 0; }).slice(0,30)
                : todos.slice(0,12);
  var d = draftOf("rapida", { monto:"", descripcion:"" });
  var productosHtml;
  if (!todos.length){
    productosHtml = '<div class="note"><p style="margin:0"><strong>Todavía no tienes productos cargados.</strong> ' +
      'No importa: vende ahora solo por el monto, aquí abajo. Cuando quieras, carga tus productos para vender con dos toques.</p></div>';
  } else if (!lista.length){
    productosHtml = '<div class="empty"><p class="big">No encontré «' + esc(ui.q) + '»</p>' +
      '<p class="muted">Revisa cómo está escrito, o vende por el monto con la venta rápida.</p></div>';
  } else {
    productosHtml = '<div class="section-head"><h3>' + (q ? "Resultados" : "Los de siempre") + '</h3></div>' +
      '<div class="grid2">' + lista.map(function(p){
        var e = stockState(p);
        return '<button type="button" class="prod-btn" data-act="add-product" data-id="' + esc(p.id) + '">' +
          '<span class="t">' + esc(p.name) + '</span><span class="p">' + esc(money(p.price)) + '</span>' +
          '<span class="d">' + (e.key==="ok" ? "Quedan " + esc(qtyTxt(p.stock)) : '<span class="tag ' + e.cls + '">' + esc(e.label) + " · " + esc(qtyTxt(p.stock)) + '</span>') +
          '</span></button>';
      }).join("") + '</div>' +
      (!q && todos.length > 12 ? '<p class="small muted">Tienes ' + todos.length + ' productos. Usa el buscador para encontrar los demás.</p>' : '');
  }
  return '<h2>Vender</h2><p class="muted">Toca el producto y luego <strong>Contado</strong> o <strong>Fiado</strong>. Así de rápido.</p>' +
    (ui.sellError && !cart().length ? '<p class="err" role="alert">' + esc(ui.sellError) + '</p>' : '') +
    (todos.length ? searchBar("Buscar un producto…") : '') +
    '<div class="cols"><div>' + productosHtml +
      '<div class="sheet"><h3 style="margin-top:0">Venta rápida por monto</h3>' +
      '<p class="muted small">Para lo que no está en tu lista: escribe el monto y listo.</p>' +
      '<form data-form="rapida" data-draft="rapida" novalidate>' +
      field("Monto en dólares","monto",d.monto,'class="money" inputmode="decimal" autocomplete="off" placeholder="8,00"') +
      field("¿Qué vendiste? (opcional)","descripcion",d.descripcion,'maxlength="80" autocomplete="off" placeholder="Ejemplo: funda de pan y leche"') +
      '<div class="stack"><button type="submit" class="btn sec">' + icon("plus") + 'Agregar a la venta</button></div></form></div>' +
    '</div><div>' +
      (cart().length ? cartSheet(true)
        : '<div class="empty"><p class="big">Tu venta está vacía</p><p class="muted">Toca un producto o escribe un monto para empezar.</p></div>') +
    '</div></div>' +
    (cart().length ? '<div class="fab-cta"><button type="button" class="btn huge" data-act="ir-carrito">' +
      icon("cash") + 'Cobrar ' + esc(money(cartTotal())) + ' · ' + cart().length +
      (cart().length===1 ? " renglón" : " renglones") + '</button></div>' : '');
}
function vVenderFiado(){
  var q = norm(ui.q);
  var clientes = S.customers.filter(function(c){ return !q || norm(c.name).indexOf(q) >= 0; })
    .slice().sort(function(a,b){ return a.name.localeCompare(b.name,"es"); });
  var d = draftOf("cliente-rapido", { nombre:"", telefono:"" });
  var elegido = customer(ui.sellCustomer);
  return backBtn("vender","Volver a la venta") +
    '<h2>¿A quién le fías ' + esc(money(cartTotal())) + '?</h2>' +
    (ui.sellError ? '<p class="err" role="alert">' + esc(ui.sellError) + '</p>' : '') +
    '<div class="cols"><div>' +
    (S.customers.length ? searchBar("Buscar un cliente…") : '') +
    (clientes.length ? '<ul class="list">' + clientes.map(function(c){
        var saldo = customerBalance(c.id);
        return '<li><button type="button" class="item" data-act="pick-customer" data-id="' + esc(c.id) + '" aria-pressed="' + (ui.sellCustomer===c.id) + '">' +
          avatar(c.name) + '<span class="grow"><span class="t">' + esc(c.name) + '</span>' +
          '<span class="d" style="display:block">' + (saldo>0 ? "Ya debe " + esc(money(saldo)) : "Está al día") + '</span></span>' +
          (ui.sellCustomer===c.id ? '<span class="tag info">Elegido</span>' : '') + '</button></li>';
      }).join("") + '</ul>'
      : '<div class="empty"><p class="big">' + (S.customers.length ? "No encontré ese cliente" : "Aún no tienes clientes") + '</p>' +
        '<p class="muted">Créalo aquí mismo, sin salir de la venta.</p></div>') +
    '<div class="sheet"><h3 style="margin-top:0">Cliente nuevo</h3>' +
    '<form data-form="cliente-rapido" data-draft="cliente-rapido" novalidate>' +
    field("Nombre","nombre",d.nombre,'maxlength="80" autocomplete="name" placeholder="Ejemplo: María Fernanda"') +
    field("WhatsApp (opcional)","telefono",d.telefono,'type="tel" inputmode="tel" autocomplete="tel" placeholder="099 123 4567"',"Sirve para recordarle la deuda con un toque.") +
    '<div class="stack"><button type="submit" class="btn sec">' + icon("user") + 'Crear cliente y guardar el fiado</button></div></form></div>' +
    '</div><div>' + cartSheet(false) +
    (elegido ? '<div class="stack"><button type="button" class="btn huge" data-act="save-fiado">' + icon("check") +
        'Guardar fiado de ' + esc(elegido.name) + '</button></div>'
      : '<p class="note">Elige un cliente de la lista o crea uno nuevo para guardar el fiado.</p>') +
    '</div></div>';
}
function addToCart(p){
  ui.sellError = "";
  var c = cart();
  var it = null;
  c.forEach(function(x){ if (x.pid === p.id) it = x; });
  var actual = it ? it.qty : 0;
  if (actual >= p.stock){
    ui.sellError = p.stock <= 0
      ? "«" + p.name + "» está agotado. Repón el stock en Productos o vende por el monto con la venta rápida."
      : "Solo quedan " + qtyTxt(p.stock) + " " + (p.unit||"unidades") + " de «" + p.name + "» y ya están en la venta. Baja la cantidad o repón el stock en Productos.";
    render(); return;
  }
  var paso = Math.min(1, round3(p.stock - actual));
  if (it) it.qty = round3(it.qty + paso);
  else c.push({ pid:p.id, name:p.name, price:p.price, cost:p.cost, qty:paso, unit:p.unit||"" });
  saveDrafts(); render();
}
function saveSale(type, customerId){
  var c = cart();
  if (!c.length){ ui.sellError = "La venta está vacía. Agrega un producto o un monto primero."; render(); return; }
  for (var i=0;i<c.length;i++){
    if (c[i].pid){
      var p = product(c[i].pid);
      if (!p || p.stock < c[i].qty){
        ui.sellError = "No alcanza el stock de «" + c[i].name + "»: quedan " + (p ? qtyTxt(p.stock) : "0") +
          " y la venta pide " + qtyTxt(c[i].qty) + ". Baja la cantidad con el botón − o repón el stock en Productos.";
        ui.sellMode = ""; render(); return;
      }
    }
  }
  var snap = snapshot();
  c.forEach(function(it){ if (it.pid){ var p = product(it.pid); p.stock = round3(p.stock - it.qty); } });
  var venta = { id:uid(), ts:Date.now(), items:JSON.parse(JSON.stringify(c)), total:cartTotal(),
    type:type, method: type==="contado" ? ui.sellMethod : "", customerId: customerId || "",
    voided:false, voidReason:"" };
  S.sales.push(venta);
  auditOnce(saleAuditText(venta), "", venta.id, "venta-creada", venta.ts);
  drafts.cart = []; ui.sellMode = ""; ui.sellCustomer = ""; ui.sellError = "";
  save(); saveDrafts();
  var cli = customer(customerId);
  var texto = "Venta guardada: " + money(venta.total) + " — " +
    (type==="fiado" ? "Fiado de " + (cli ? cli.name : "cliente") + ". Ahora debe " + money(customerBalance(customerId)) + "."
                    : "Contado en " + venta.method.toLowerCase() + ".");
  showSuccess("Venta guardada", texto,
    '<button type="button" class="btn huge" data-act="go" data-v="vender">' + icon("plus") + 'Registrar otra venta</button>' +
    '<button type="button" class="btn sec" data-act="go" data-v="inicio">Volver al inicio</button>');
  showToast(texto, snap);
}

/* ---------- Productos e inventario ---------- */
function vProductos(){
  var q = norm(ui.q);
  var cats = [];
  S.products.forEach(function(p){ if (p.cat && cats.indexOf(p.cat) < 0) cats.push(p.cat); });
  cats.sort(function(a,b){ return a.localeCompare(b,"es"); });
  var lista = S.products.filter(function(p){
    if (ui.filter === "bajo" && !(p.active!==false && stockState(p).key==="bajo")) return false;
    if (ui.filter === "agotados" && !(p.active!==false && stockState(p).key==="agotado")) return false;
    if (ui.filter === "todos" && p.active === false) return false;
    if (ui.filter === "inactivos" && p.active !== false) return false;
    if (ui.cat && p.cat !== ui.cat) return false;
    return !q || norm(p.name + " " + (p.code||"") + " " + (p.cat||"")).indexOf(q) >= 0;
  }).slice().sort(function(a,b){ return a.name.localeCompare(b.name,"es"); });
  var totalLista = lista.length; lista = lista.slice(0, 100);
  var activos = S.products.filter(function(p){return p.active!==false;});
  var valor = sum(activos, function(p){ return Math.round((p.cost==null?p.price:p.cost) * Math.max(0,p.stock)); });
  var head = '<h2>Productos</h2><p class="muted">' + activos.length + ' productos activos · mercadería en bodega por unos <strong>' + esc(money(valor)) + '</strong>.</p>';
  if (!S.products.length){
    return head + '<div class="empty"><p class="big">Aún no tienes productos</p>' +
      '<p class="muted">Carga lo que más vendes, con su precio y cuánto tienes. Después vender será tocar dos botones.</p>' +
      '<div class="stack"><button type="button" class="btn huge" data-act="go" data-v="producto-form">' + icon("plus") + 'Agregar mi primer producto</button></div></div>';
  }
  return head + searchBar("Buscar por nombre o código…") +
    chips([["todos","Todos"],["bajo","Stock bajo"],["agotados","Agotados"],["inactivos","Desactivados"]], ui.filter, "filter") +
    (cats.length ? '<label for="filtro-cat">Categoría</label><select id="filtro-cat" data-change="cat">' +
      '<option value="">Todas las categorías</option>' +
      cats.map(function(c){ return '<option value="' + esc(c) + '"' + (ui.cat===c?" selected":"") + '>' + esc(c) + '</option>'; }).join("") +
      '</select>' : '') +
    (lista.length ? '<ul class="list">' + lista.map(function(p){
        var e = stockState(p);
        return '<li><button type="button" class="item" data-act="go" data-v="producto" data-id="' + esc(p.id) + '">' +
          '<span class="iconbox ' + (e.key==="agotado"?"red":e.key==="bajo"?"amber":"") + '">' + icon("box") + '</span>' +
          '<span class="grow"><span class="t">' + esc(p.name) + '</span>' +
          '<span class="d" style="display:block">' + esc(p.cat||"Sin categoría") + ' · quedan ' + esc(qtyTxt(p.stock)) + ' ' + esc(p.unit||"unidades") + '</span>' +
          (p.active===false ? '<span class="tag info">Desactivado</span>' : '<span class="tag ' + e.cls + '">' + esc(e.label) + '</span>') +
          '</span><span class="amt">' + esc(money(p.price)) + '</span></button></li>';
      }).join("") + '</ul>'
      : '<div class="empty"><p class="big">Nada por aquí</p><p class="muted">' +
        (q ? "Ningún producto coincide con «" + esc(ui.q) + "». Prueba con otra palabra." : "Ningún producto en este filtro. Eso puede ser buena noticia.") +
        '</p></div>') +
    (totalLista > 100 ? '<p class="small muted">Se muestran 100 de ' + totalLista + '. Usa el buscador para llegar directo.</p>' : '') +
    '<div class="stack"><button type="button" class="btn huge" data-act="go" data-v="producto-form">' + icon("plus") + 'Agregar producto</button>' +
    '<button type="button" class="btn wa" data-act="share-catalogo">' + icon("chat") + 'Compartir catálogo</button></div>' +
    '<p class="small muted">Se abre el menú para compartir de tu equipo; si no está disponible, el catálogo queda copiado para pegarlo en WhatsApp.</p>';
}
function catalogText(){
  var negocio = S.settings.negocio || "Mi tienda";
  var lineas = S.products.filter(function(p){ return p.active!==false && p.stock > 0; })
    .slice().sort(function(a,b){ return (a.cat||"").localeCompare(b.cat||"","es") || a.name.localeCompare(b.name,"es"); })
    .slice(0,60).map(function(p){ return "• " + p.name + " — " + money(p.price); });
  var texto = "Hola, este es el catálogo de " + negocio + ":\n\n" +
    (lineas.length ? lineas.join("\n") : "Pregúntanos por lo que necesitas.") +
    "\n\nEscríbenos y te lo dejamos listo. ¡Gracias!";
  return texto;
}
function vProducto(){
  var p = product(ui.id);
  if (!p) return backBtn("productos","Volver a productos") + '<div class="empty"><p class="big">Este producto ya no está</p></div>';
  var e = stockState(p);
  var vendidos = 0, ingresos = 0;
  liveSales().forEach(function(v){ v.items.forEach(function(it){
    if (it.pid === p.id){ vendidos += it.qty; ingresos += Math.round(it.price*it.qty); } });});
  var movs = S.audit.filter(function(a){ return a.ref === p.id; }).slice().reverse().slice(0,8);
  var d = draftOf("stock-" + p.id, { tipo:"entrada", cantidad:"", motivo:"" });
  return backBtn("productos","Volver a productos") +
    '<div class="cols"><div><section class="sheet"><p class="small muted" style="margin:0">' + esc(p.cat||"Sin categoría") +
    (p.code ? " · código " + esc(p.code) : "") + '</p><h2 style="margin-top:4px">' + esc(p.name) + '</h2>' +
    '<p><span class="num-big">' + esc(money(p.price)) + '</span> <span class="muted">precio de venta</span></p>' +
    '<p><span class="tag ' + (p.active===false?"info":e.cls) + '">' + (p.active===false?"Desactivado":esc(e.label)) + '</span> ' +
    '<strong>Quedan ' + esc(qtyTxt(p.stock)) + ' ' + esc(p.unit||"unidades") + '</strong> · aviso cuando bajen de ' + esc(qtyTxt(p.min)) + '</p>' +
    '<table><tbody>' +
    '<tr><td>Costo</td><td class="r">' + (p.cost==null ? "No registrado" : esc(money(p.cost))) + '</td></tr>' +
    (p.cost==null ? '' : '<tr><td>Ganas por unidad</td><td class="r"><strong>' + esc(money(p.price-p.cost)) + '</strong></td></tr>') +
    '<tr><td>Vendido en total</td><td class="r">' + esc(qtyTxt(vendidos)) + ' · ' + esc(money(ingresos)) + '</td></tr>' +
    '</tbody></table>' +
    '<div class="stack"><button type="button" class="btn" data-act="go" data-v="producto-form" data-id="' + esc(p.id) + '">Editar producto</button>' +
    (p.active===false
      ? '<button type="button" class="btn sec" data-act="activar-producto" data-id="' + esc(p.id) + '">Volver a activar</button>'
      : '<button type="button" class="btn danger" data-act="desactivar-producto" data-id="' + esc(p.id) + '">Desactivar producto</button>') +
    '</div><p class="small muted">Desactivar no borra nada: el historial de ventas queda guardado.</p></section>' +
    (movs.length ? '<h3>Movimientos de este producto</h3><ul class="list">' + movs.map(function(a){
        return '<li><div class="item"><span class="iconbox">' + icon("clock") + '</span><span class="grow"><span class="t">' + esc(a.text) + '</span>' +
          '<span class="d" style="display:block">' + esc(fechaCorta(a.ts)) + ' · ' + esc(horaTxt(a.ts)) + (a.reason ? " · " + esc(a.reason) : "") + '</span></span></div></li>';
      }).join("") + '</ul>' : '') +
    '</div><div><section class="sheet"><h3 style="margin-top:0">Ajustar el stock</h3>' +
    '<p class="muted small">Llegó mercadería, se dañó algo o el conteo no cuadra: déjalo registrado con su motivo.</p>' +
    '<form data-form="stock" data-draft="stock-' + esc(p.id) + '" data-id="' + esc(p.id) + '" novalidate>' +
    '<fieldset><legend>¿Entra o sale?</legend><div class="radios">' +
      radio("tipo","entrada","Entrada","cart",d.tipo) + radio("tipo","salida","Salida","box",d.tipo) +
    '</div></fieldset>' +
    field("Cantidad","cantidad",d.cantidad,'inputmode="decimal" autocomplete="off" placeholder="10"') +
    field("Motivo","motivo",d.motivo,'maxlength="120" autocomplete="off" placeholder="Ejemplo: compra del martes"') +
    '<div class="stack"><button type="submit" class="btn sec">Guardar ajuste</button></div></form></section></div></div>';
}
function radio(name, value, label, ic, current){
  return '<label class="radio" style="margin:0"><input type="radio" name="' + esc(name) + '" value="' + esc(value) + '"' +
    (current===value ? " checked" : "") + '><span>' + (ic ? icon(ic) : "") + esc(label) + '</span></label>';
}
function vProductoForm(){
  var p = ui.id ? product(ui.id) : null;
  var key = "producto-" + (p ? p.id : "nuevo");
  var d = draftOf(key, p ? {
      nombre:p.name, precio:moneyInput(p.price), costo:moneyInput(p.cost), stock:qtyTxt(p.stock),
      minimo:qtyTxt(p.min), unidad:p.unit||"unidades", categoria:p.cat||"", codigo:p.code||""
    } : { nombre:"", precio:"", costo:"", stock:"", minimo:String(S.settings.minStock||5),
          unidad:"unidades", categoria:"", codigo:"" });
  return backBtn(p ? "producto" : "productos", "Volver", p ? p.id : "") +
    '<div class="narrow"><h2>' + (p ? "Editar producto" : "Nuevo producto") + '</h2>' +
    '<p class="muted">Lo que escribas se guarda solo como borrador, aunque cierres la app.</p>' +
    '<form data-form="producto" data-draft="' + esc(key) + '" data-id="' + esc(p ? p.id : "") + '" novalidate>' +
    field("Nombre del producto","nombre",d.nombre,'maxlength="80" autocomplete="off" placeholder="Ejemplo: Arroz 1 kg"') +
    field("Precio de venta en dólares","precio",d.precio,'class="money" inputmode="decimal" autocomplete="off" placeholder="1,25"') +
    field("¿Cuántos tienes ahora?","stock",d.stock,'inputmode="decimal" autocomplete="off" placeholder="20"') +
    '<details' + (p ? " open" : "") + '><summary>Más detalles (costo, aviso, categoría)</summary><div class="body">' +
    field("Costo en dólares (opcional)","costo",d.costo,'inputmode="decimal" autocomplete="off" placeholder="0,95"',"Con el costo, los reportes calculan tu ganancia.") +
    field("Avisarme cuando queden","minimo",d.minimo,'inputmode="decimal" autocomplete="off"') +
    field("Unidad","unidad",d.unidad,'maxlength="30" autocomplete="off" placeholder="unidades, fundas, kilos…"') +
    field("Categoría (opcional)","categoria",d.categoria,'maxlength="40" autocomplete="off" placeholder="Víveres, bebidas, limpieza…"') +
    field("Código (opcional)","codigo",d.codigo,'maxlength="40" autocomplete="off"') +
    '</div></details>' +
    '<div class="stack"><button type="submit" class="btn huge">' + icon("check") + (p ? "Guardar cambios" : "Guardar producto") + '</button></div>' +
    '</form></div>';
}

/* ---------- Fiado y clientes ---------- */
function reminderText(c){
  var negocio = S.settings.negocio || "la tienda";
  return "Hola " + c.name + ", te escribo de " + negocio + ". Tu cuenta del fiado va en " +
    money(customerBalance(c.id)) + ". Cuando puedas pasar a abonar, te lo agradezco mucho. ¡Gracias por tu confianza!";
}
function vFiado(){
  var q = norm(ui.q);
  var filas = S.customers.map(function(c){
    return { c:c, saldo:customerBalance(c.id), desde:oldestDebtTs(c.id) };
  }).filter(function(x){
    if (ui.filter === "deuda" && x.saldo <= 0) return false;
    if (ui.filter === "aldia" && x.saldo > 0) return false;
    return !q || norm(x.c.name).indexOf(q) >= 0;
  }).sort(function(a,b){ return b.saldo-a.saldo || a.c.name.localeCompare(b.c.name,"es"); });
  var total = sum(S.customers, function(c){ return Math.max(0, customerBalance(c.id)); });
  var head = '<h2>Fiado</h2><p class="muted">Te deben en total <strong>' + esc(money(total)) + '</strong>. ' +
    'Toca un cliente para ver su cuenta, cobrar un abono o recordarle por WhatsApp.</p>';
  if (!S.customers.length){
    return head + '<div class="empty"><p class="big">Aún no fías a nadie</p>' +
      '<p class="muted">Cuando fíes tu primera venta, el cliente y su deuda aparecerán aquí, sin cuaderno y sin olvidos.</p>' +
      '<div class="stack"><button type="button" class="btn huge" data-act="go" data-v="cliente-form">' + icon("user") + 'Agregar un cliente</button></div></div>';
  }
  return head + searchBar("Buscar un cliente…") +
    chips([["todos","Todos"],["deuda","Con deuda"],["aldia","Al día"]], ui.filter, "filter") +
    (filas.length ? '<ul class="list">' + filas.map(function(x){
        var viejo = x.desde && diasDesde(x.desde) >= 7;
        return '<li><button type="button" class="item" data-act="go" data-v="cliente" data-id="' + esc(x.c.id) + '">' +
          avatar(x.c.name) + '<span class="grow"><span class="t">' + esc(x.c.name) + '</span>' +
          '<span class="d" style="display:block">' +
          (x.saldo>0 ? "Deuda " + esc(antiguedad(x.desde)) + (viejo ? " · conviene recordar" : "") : "Sin deuda pendiente") +
          '</span></span>' +
          (x.saldo>0 ? '<span style="text-align:right"><span class="tag ' + (viejo?"bad":"warn") + '">Debe</span><br><span class="amt">' + esc(money(x.saldo)) + '</span></span>'
                     : '<span class="tag ok">Al día</span>') +
          '</button></li>';
      }).join("") + '</ul>'
      : '<div class="empty"><p class="big">Nada por aquí</p><p class="muted">' +
        (q ? "Ningún cliente coincide con «" + esc(ui.q) + "»." : "Nadie en este filtro.") + '</p></div>') +
    '<div class="stack"><button type="button" class="btn sec" data-act="go" data-v="cliente-form">' + icon("user") + 'Agregar cliente</button></div>';
}
function vCliente(){
  var c = customer(ui.id);
  if (!c) return backBtn("fiado","Volver al fiado") + '<div class="empty"><p class="big">Este cliente ya no está</p></div>';
  var saldo = customerBalance(c.id), desde = oldestDebtTs(c.id), tel = waPhone(c.phone);
  var movs = [];
  S.sales.filter(function(v){ return v.type==="fiado" && v.customerId===c.id; })
    .forEach(function(v){ movs.push({ ts:v.ts, tipo:"venta", v:v }); });
  S.payments.filter(function(p){ return p.customerId===c.id; })
    .forEach(function(p){ movs.push({ ts:p.ts, tipo:"abono", p:p }); });
  movs.sort(function(a,b){ return b.ts-a.ts; });
  var fiadoTotal = sum(liveSales().filter(function(v){return v.type==="fiado"&&v.customerId===c.id;}), function(v){return v.total;});
  var abonado = fiadoTotal - saldo;
  var pct = fiadoTotal > 0 ? Math.max(0, Math.min(100, Math.round(abonado*100/fiadoTotal))) : 100;
  return backBtn("fiado","Volver al fiado") +
    '<div class="cols"><div><section class="sheet">' +
    '<div style="display:flex;gap:14px;align-items:center">' + avatar(c.name) +
    '<div><h2 style="margin:0">' + esc(c.name) + '</h2><p class="muted small" style="margin:0">' +
    esc(c.phone || "Sin WhatsApp registrado") + (c.note ? " · " + esc(c.note) : "") + '</p></div></div>' +
    (saldo > 0
      ? '<p style="margin-top:16px"><span class="tag ' + (desde && diasDesde(desde)>=7 ? "bad" : "warn") + '">Debe</span> ' +
        '<span class="num-big">' + esc(money(saldo)) + '</span></p>' +
        '<p class="muted">Deuda ' + esc(antiguedad(desde)) + ' (desde el ' + esc(fechaCorta(desde)) + ').</p>'
      : '<p style="margin-top:16px"><span class="tag ok">Al día</span> <span class="num-big">' + esc(money(0)) + '</span></p>' +
        '<p class="muted">Este cliente no te debe nada.</p>') +
    (fiadoTotal > 0 ? '<p class="small muted">Ha pagado ' + esc(money(abonado)) + ' de ' + esc(money(fiadoTotal)) + ' fiados (' + pct + ' %).</p>' +
      '<div class="progress" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' : '') +
    '<div class="stack">' +
    (saldo > 0 ? '<button type="button" class="btn huge" data-act="go" data-v="abono" data-id="' + esc(c.id) + '">' + icon("cash") + 'Registrar abono</button>' : '') +
    (saldo > 0 ? (tel
      ? '<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/' + tel + '?text=' + encodeURIComponent(reminderText(c)) + '">' +
        icon("chat") + 'Recordar la deuda por WhatsApp</a>'
      : '<p class="note">Este cliente no tiene WhatsApp registrado. Agrégalo al editar, o copia el mensaje y envíaselo como quieras.</p>' +
        '<button type="button" class="btn sec" data-act="copy-recordatorio" data-id="' + esc(c.id) + '">Copiar el mensaje de recordatorio</button>') : '') +
    '<button type="button" class="btn sec" data-act="go" data-v="cliente-form" data-id="' + esc(c.id) + '">Editar cliente</button>' +
    '</div></section></div>' +
    '<div><div class="section-head"><h3>Su cuenta, completa</h3></div>' +
    (movs.length ? '<ul class="list">' + movs.map(function(m){
        if (m.tipo === "venta") return saleRow(m.v);
        var p = m.p;
        return '<li><div class="item"><span class="iconbox green">' + icon("check") + '</span>' +
          '<span class="grow"><span class="t">Abono en ' + esc((p.method||"Efectivo").toLowerCase()) + '</span>' +
          '<span class="d" style="display:block">' + esc(fechaCorta(p.ts)) + ' · ' + esc(horaTxt(p.ts)) + (p.note ? " · " + esc(p.note) : "") + '</span>' +
          (p.voided ? '<span class="tag bad">Anulado' + (p.voidReason ? ": " + esc(p.voidReason) : "") + '</span>' : '<span class="tag ok">Pagó</span>') +
          '</span><span class="amt">− ' + esc(money(p.amount)) + '</span></div>' +
          (p.voided ? '' : '<details><summary>Comprobante o anular este abono</summary><div class="body">' +
            '<div class="stack"><button type="button" class="btn sec" data-act="comprobante" data-id="' + esc(p.id) + '">Descargar comprobante (imagen)</button></div>' +
            '<form data-form="anular-abono" data-id="' + esc(p.id) + '" novalidate>' +
            field("Motivo para anular","motivo","","maxlength=\"120\" placeholder=\"Ejemplo: me equivoqué de cliente\"") +
            '<div class="stack"><button type="submit" class="btn danger">Anular abono</button></div></form></div></details>') +
          '</li>';
      }).join("") + '</ul>'
      : '<div class="empty"><p class="big">Cuenta en blanco</p><p class="muted">Todavía no le has fiado nada.</p></div>') +
    '</div></div>';
}
