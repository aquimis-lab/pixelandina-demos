"use strict";
/* CasaLimpia — PixelAndina
   Propiedades con semáforo por zona, ruta del día, equipo, checklist con
   fotos y cobros para limpieza, Airbnb y condominios en Ecuador.
   Local-first honesto: los datos y las fotos viven solo en este dispositivo
   (localStorage). No hay cuentas, no sincroniza entre teléfonos y no envía
   WhatsApp automático: cada mensaje se abre ya escrito para revisarlo. */
var BUILD="1.0-r3", VERSION="1.0";
var DB_KEY="pixelandina-casa-limpia-v1";
var DRAFT_KEY="pixelandina-casa-limpia-borradores-v1";
var SOPORTE_WA="593939462496";
var PRECIO="montaje $ 29–49 + $ 9–19/mes por propiedad/equipo";
var MAX_FOTOS=6, MAX_FOTO_BYTES=260000;
var ESTADOS={"programado":"Programado","confirmado":"Confirmado","en-curso":"En curso",
 "pausado":"Pausado","terminado":"Terminado","cancelado":"Cancelado","no-se-pudo":"No se pudo"};
var ESTADO_TAG={"programado":"warn","confirmado":"info","en-curso":"coral","pausado":"warn",
 "terminado":"ok","cancelado":"grey","no-se-pudo":"bad"};
var DIAS=["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
var DIAS_C=["Dom","Lun","Mar","Mié","Jue","Vie","Sáb"];
var METODOS=["Efectivo","Transferencia","PeiGo","Tarjeta","Otro"];
var TIPOS_NEGOCIO=["Empresa de limpieza","Equipo independiente","Anfitrión Airbnb","Administración de condominio","Otro"];
var TIPOS_PROP=["Airbnb / alquiler temporal","Casa","Departamento","Oficina","Condominio / áreas comunes","Local comercial","Otro"];
var ZONAS_COMUNES=["Cocina","Baños","Dormitorios","Sala y comedor","Lavandería","Patio / terraza","Vidrios","Entrada y gradas"];
var TAREAS_CATALOGO=["Barrer y trapear pisos","Aspirar alfombras y muebles","Limpiar cocina y mesones",
 "Desinfectar baños","Cambiar sábanas y toallas","Limpiar vidrios y espejos","Sacar basura y cambiar fundas",
 "Quitar polvo de superficies","Limpiar electrodomésticos por fuera","Revisar insumos (papel, jabón, café)",
 "Dejar la cama tendida","Foto final de cada ambiente"];

/* ---------- utilidades puras (misma base probada de Agenda) ---------- */
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){
 return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function uid(){return "i"+Date.now().toString(36)+Math.random().toString(36).slice(2,9);}
function pad(n){return (n<10?"0":"")+n;}
function fechaISO(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());}
function hoyISO(){return fechaISO(new Date());}
function parseFecha(f){var p=String(f||"").split("-");if(p.length!==3)return null;
 var d=new Date(+p[0],+p[1]-1,+p[2]);
 return (d.getFullYear()===+p[0]&&d.getMonth()===+p[1]-1&&d.getDate()===+p[2])?d:null;}
function esFecha(f){return /^\d{4}-\d{2}-\d{2}$/.test(f||"")&&!!parseFecha(f);}
function sumaDias(f,n){var d=parseFecha(f);d.setDate(d.getDate()+n);return fechaISO(d);}
function diaSemana(f){return parseFecha(f).getDay();}
function diasEntre(a,b){return Math.round((parseFecha(b)-parseFecha(a))/86400000);}
function mins(h){var p=String(h||"").split(":");if(p.length!==2)return NaN;
 var a=+p[0],b=+p[1];if(!(a>=0&&a<=23&&b>=0&&b<=59))return NaN;return a*60+b;}
function hm(m){m=((m%1440)+1440)%1440;return pad(Math.floor(m/60))+":"+pad(m%60);}
function esHora(h){return /^\d{2}:\d{2}$/.test(h||"")&&isFinite(mins(h));}
function fmtFecha(f){var d=parseFecha(f);if(!d)return f||"";
 return DIAS[d.getDay()]+" "+d.getDate()+" de "+["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"][d.getMonth()]+" de "+d.getFullYear();}
function fmtFechaCorta(f){var d=parseFecha(f);if(!d)return f||"";
 return DIAS_C[d.getDay()]+" "+pad(d.getDate())+"/"+pad(d.getMonth()+1)+"/"+d.getFullYear();}
function fmtHora(h){var m=mins(h);if(!isFinite(m))return h||"";
 var H=Math.floor(m/60),suf=H<12?"a. m.":"p. m.",h12=H%12||12;
 return h12+":"+pad(m%60)+" "+suf;}
function fmtDur(m){m=Math.round(m);if(m<60)return m+" min";var h=Math.floor(m/60),r=m%60;
 return h+" h"+(r?" "+r+" min":"");}
/* Dinero siempre en centavos enteros. Acepta 1.250,50 · 1250,50 · 12.50 · 12 */
function parseMoney(s){
 s=String(s==null?"":s).trim().replace(/\$/g,"").replace(/\s/g,"");
 if(!s||!/^[\d.,]+$/.test(s))return null;
 var entero,dec="00";
 if(s.indexOf(",")>=0){
   var p=s.split(",");if(p.length!==2)return null;
   entero=p[0].replace(/\./g,"");dec=p[1];
 }else if((s.match(/\./g)||[]).length===1&&/\.\d{1,2}$/.test(s)){
   var q=s.split(".");entero=q[0];dec=q[1];
 }else{entero=s.replace(/\./g,"");}
 if(!/^\d+$/.test(entero)||!/^\d{1,2}$/.test(dec))return null;
 var c=parseInt(entero,10)*100+parseInt((dec+"0").slice(0,2),10);
 return isFinite(c)&&c<=100000000?c:null;
}
function fmtMoney(c){var neg=c<0;c=Math.abs(Math.round(c||0));
 var e=String(Math.floor(c/100)).replace(/\B(?=(\d{3})+(?!\d))/g,".");
 return (neg?"−":"")+"$ "+e+","+pad(c%100);}
function moneyInput(c){return c==null?"":fmtMoney(c).replace("$ ","");}
/* Celular de Ecuador: 09XXXXXXXX o +593 9XXXXXXXX. Devuelve 5939XXXXXXXX o null */
function normPhone(s){
 var d=String(s==null?"":s).replace(/[^\d]/g,"");
 if(/^09\d{8}$/.test(d))return "593"+d.slice(1);
 if(/^5939\d{8}$/.test(d))return d;
 return null;
}
function fmtPhone(n){return n?"+593 "+n.slice(3,5)+" "+n.slice(5,8)+" "+n.slice(8):"";}
function csvCell(v){
 var s=String(v==null?"":v);
 if(/^[=+\-@\t\r]/.test(s))s="'"+s; /* anti-fórmula */
 return '"'+s.replace(/"/g,'""')+'"';
}
function aCSV(filas){return "﻿"+filas.map(function(f){return f.map(csvCell).join(";");}).join("\r\n");}

/* ---------- lógica del dominio ---------- */
/* Semáforo de zona: nunca solo color. Devuelve estado, palabra y días. */
function estadoZona(z,hoy){
 hoy=hoy||hoyISO();
 if(!z.ultima||!esFecha(z.ultima))
  return {clave:"sin-dato",palabra:"Sin registro",dias:null,
   detalle:"nunca registrada · toca cada "+z.frec+" días"};
 var d=diasEntre(z.ultima,hoy);
 var hace=d===0?"hoy mismo":d===1?"hace 1 día":"hace "+d+" días";
 if(d>z.frec)return {clave:"vencida",palabra:"Vencida",dias:d,
  detalle:hace+" · era cada "+z.frec+" días ("+(d-z.frec)+" de atraso)"};
 if(d>=z.frec)return {clave:"hoy",palabra:"Toca hoy",dias:d,
  detalle:hace+" · cada "+z.frec+" días"};
 return {clave:"bien",palabra:"Al día",dias:d,
  detalle:hace+" · toca en "+(z.frec-d)+((z.frec-d)===1?" día":" días")};
}
function trabajoVivo(t){return t.estado!=="cancelado"&&t.estado!=="no-se-pudo";}
function trabajoOcupa(t){return ["programado","confirmado","en-curso","pausado","terminado"].indexOf(t.estado)>=0;}
/* Choque por persona incluyendo el tiempo de traslado a ambos lados:
   entre un trabajo y el siguiente de la misma persona debe caber el traslado. */
function buscarChoque(trabajos,nuevo,traslado,excluirId){
 var n1=mins(nuevo.hora),n2=n1+nuevo.dur,tr=traslado||0;
 for(var i=0;i<trabajos.length;i++){var t=trabajos[i];
  if(t.id===excluirId||t.fecha!==nuevo.fecha||!trabajoOcupa(t))continue;
  var comunes=(nuevo.personas||[]).filter(function(p){return (t.personas||[]).indexOf(p)>=0;});
  if(!comunes.length)continue;
  var c1=mins(t.hora),c2=c1+t.dur;
  if(n1<c2+tr&&c1<n2+tr)return {trabajo:t,personaId:comunes[0]};
 }
 return null;
}
/* Recurrencia: fechas de las ocurrencias. paso en días (7 semanal, 14 quincenal, N). */
function fechasSerie(inicio,paso,veces){
 var out=[];for(var i=0;i<veces;i++)out.push(sumaDias(inicio,paso*i));return out;
}
function pagado(t){return (t.pagos||[]).reduce(function(a,p){return a+p.monto;},0);}
function saldo(t){return t.precio-pagado(t);}
/* Tiempo real trabajado en minutos, descontando pausas cerradas y la abierta. */
function minutosReales(t,ahora){
 var x=t.tiempos||{};if(!x.inicio)return null;
 var fin=x.fin?new Date(x.fin):(ahora||new Date());
 var ms=fin-new Date(x.inicio)-(x.pausaMs||0);
 if(x.pausaIni&&!x.fin)ms-=( (ahora||new Date())-new Date(x.pausaIni) );
 return Math.max(0,Math.round(ms/60000));
}
function tareasHechas(t){return (t.checklist||[]).filter(function(c){return c.hecha;}).length;}
/* Puntos claros: 10 por trabajo terminado + 1 por tarea marcada de ese trabajo,
   para cada persona asignada. Nada escondido. */
function puntosPersona(id,trabajos){
 var pts=0,n=0,tareas=0;
 (trabajos||DB.trabajos).forEach(function(t){
  if(t.estado==="terminado"&&(t.personas||[]).indexOf(id)>=0){
   n++;tareas+=tareasHechas(t);pts+=10+tareasHechas(t);}});
 return {puntos:pts,trabajos:n,tareas:tareas};
}

/* ---------- estado ---------- */
function dbVacia(){return {v:1,negocio:null,ejemplo:false,clientes:[],propiedades:[],
 servicios:[],equipo:[],trabajos:[],audit:[]};}
var DB=dbVacia();
try{var raw=localStorage.getItem(DB_KEY);
 if(raw){var parsed=JSON.parse(raw);if(validarRespaldo(parsed).ok)DB=parsed;}
}catch(e){}
function guardar(){
 try{localStorage.setItem(DB_KEY,JSON.stringify(DB));return true;}
 catch(e){toast("No se pudo guardar en este dispositivo (sin espacio). Descarga un respaldo desde Más y borra fotos viejas.");return false;}
}
function auditar(tipo,detalle){
 DB.audit.unshift({id:uid(),ts:new Date().toISOString(),tipo:tipo,detalle:String(detalle).slice(0,600)});
 if(DB.audit.length>2000)DB.audit.length=2000;
}
function porId(arr,id){for(var i=0;i<arr.length;i++)if(arr[i].id===id)return arr[i];return null;}
function cliente(id){return porId(DB.clientes,id);}
function propiedad(id){return porId(DB.propiedades,id);}
function servicio(id){return porId(DB.servicios,id);}
function persona(id){return porId(DB.equipo,id);}
function trabajosDe(f){return DB.trabajos.filter(function(t){return t.fecha===f;})
 .sort(function(a,b){return mins(a.hora)-mins(b.hora);} );}
function ordenTrabajos(a,b){return a.fecha.localeCompare(b.fecha)||mins(a.hora)-mins(b.hora);}
function zonasEnRiesgo(p,hoy){return (p.zonas||[]).filter(function(z){
 var e=estadoZona(z,hoy);return e.clave==="vencida"||e.clave==="hoy"||e.clave==="sin-dato";});}
function propiedadesQueTocan(hoy){hoy=hoy||hoyISO();
 return DB.propiedades.filter(function(p){return p.activo&&zonasEnRiesgo(p,hoy).length;});}
function tieneProgramado(propId,desde){return DB.trabajos.some(function(t){
 return t.propId===propId&&t.fecha>=desde&&["programado","confirmado","en-curso","pausado"].indexOf(t.estado)>=0;});}
function novedadesAbiertas(){var out=[];
 DB.trabajos.forEach(function(t){(t.novedades||[]).forEach(function(n){
  if(n.estado==="abierta")out.push({t:t,n:n});});});return out;}
function insumosFaltantes(){var out=[];
 DB.trabajos.forEach(function(t){(t.insumos||[]).forEach(function(n){
  if(n.estado==="falta")out.push({t:t,n:n});});});return out;}
function trabajosPorCobrar(){return DB.trabajos.filter(function(t){
 return t.estado==="terminado"&&saldo(t)>0;}).sort(ordenTrabajos);}
function sinAsignar(){var f=hoyISO();return DB.trabajos.filter(function(t){
 return t.fecha>=f&&["programado","confirmado"].indexOf(t.estado)>=0&&!(t.personas||[]).length;}).sort(ordenTrabajos);}
/* Rotación sugerida: persona activa que trabaja ese día, sin choque, con menos
   trabajos esa semana; a igualdad, la que hace más tiempo no va a esa propiedad.
   Solo sugiere: decide el usuario. */
function sugerirPersona(fecha,hora,dur,propId){
 var ini=sumaDias(fecha,-diaSemana(fecha)),fin=sumaDias(ini,6);
 var cand=DB.equipo.filter(function(p){return p.activo&&p.dias.indexOf(diaSemana(fecha))>=0;});
 if(hora&&esHora(hora))cand=cand.filter(function(p){
  return !buscarChoque(DB.trabajos,{fecha:fecha,hora:hora,dur:dur||120,personas:[p.id]},
   DB.negocio?DB.negocio.traslado:30,null);});
 if(!cand.length)return null;
 function carga(p){return DB.trabajos.filter(function(t){return t.fecha>=ini&&t.fecha<=fin&&
  trabajoVivo(t)&&(t.personas||[]).indexOf(p.id)>=0;}).length;}
 function ultimaVez(p){var fs=DB.trabajos.filter(function(t){return t.propId===propId&&
  (t.personas||[]).indexOf(p.id)>=0&&t.fecha<fecha;}).map(function(t){return t.fecha;}).sort();
  return fs.length?fs[fs.length-1]:"0000-00-00";}
 cand.sort(function(a,b){return carga(a)-carga(b)||ultimaVez(a).localeCompare(ultimaVez(b))||
  a.nombre.localeCompare(b.nombre);});
 return {persona:cand[0],carga:carga(cand[0])};
}
function reporte(desde,hasta){
 var ts=DB.trabajos.filter(function(t){return t.fecha>=desde&&t.fecha<=hasta;});
 var vivos=ts.filter(trabajoVivo),term=ts.filter(function(t){return t.estado==="terminado";});
 var esperado=vivos.reduce(function(a,t){return a+t.precio;},0);
 var cobrado=ts.reduce(function(a,t){return a+pagado(t);},0);
 var conTiempo=term.filter(function(t){return minutosReales(t)!=null&&(t.tiempos||{}).fin;});
 var puntuales=0,conInicio=0;
 ts.forEach(function(t){var x=t.tiempos||{};if(!x.inicio)return;conInicio++;
  var d=new Date(x.inicio),prog=parseFecha(t.fecha);prog.setHours(0,mins(t.hora));
  if(d-prog<=10*60000)puntuales++;});
 function agrupa(clave,nombre){var m={};
  vivos.forEach(function(t){var k=clave(t);if(k==null)return;
   m[k]=m[k]||{nombre:nombre(t),n:0,total:0};m[k].n++;m[k].total+=t.precio;});
  return Object.keys(m).map(function(k){return m[k];}).sort(function(a,b){return b.total-a.total;});}
 var hoy=hoyISO(),vencidas=0;
 DB.propiedades.filter(function(p){return p.activo;}).forEach(function(p){
  (p.zonas||[]).forEach(function(z){if(estadoZona(z,hoy).clave==="vencida")vencidas++;});});
 return {desde:desde,hasta:hasta,total:ts.length,
  porEstado:Object.keys(ESTADOS).map(function(e){return {estado:e,
   n:ts.filter(function(t){return t.estado===e;}).length};}),
  terminados:term.length,esperado:esperado,cobrado:cobrado,
  pendiente:vivos.reduce(function(a,t){return a+Math.max(0,saldo(t));},0),
  ticket:vivos.length?Math.round(esperado/vivos.length):0,
  conInicio:conInicio,puntuales:puntuales,
  durReal:conTiempo.length?Math.round(conTiempo.reduce(function(a,t){return a+minutosReales(t);},0)/conTiempo.length):null,
  durEst:conTiempo.length?Math.round(conTiempo.reduce(function(a,t){return a+t.dur;},0)/conTiempo.length):null,
  nTiempos:conTiempo.length,zonasVencidas:vencidas,
  novedades:ts.reduce(function(a,t){return a+(t.novedades||[]).length;},0),
  novedadesAbiertas:ts.reduce(function(a,t){return a+(t.novedades||[]).filter(function(n){return n.estado==="abierta";}).length;},0),
  porPropiedad:agrupa(function(t){return t.propId;},function(t){
   var p=propiedad(t.propId);return p?p.nombre:"Propiedad retirada";}),
  porServicio:agrupa(function(t){return t.servId;},function(t){
   var s=servicio(t.servId);return s?s.nombre:"Servicio retirado";}),
  equipo:DB.equipo.map(function(p){var x=puntosPersona(p.id,ts);
   return {nombre:p.nombre,puntos:x.puntos,trabajos:x.trabajos,tareas:x.tareas};})
   .filter(function(x){return x.trabajos||x.puntos;})
   .sort(function(a,b){return b.puntos-a.puntos;})};
}

/* ---------- validación estricta de respaldo ---------- */
function esStr(x,max){return typeof x==="string"&&x.length<=(max||300);}
function esNum(x,a,b){return typeof x==="number"&&isFinite(x)&&x>=a&&x<=b;}
function validarRespaldo(d){
 function mal(m){return {ok:false,error:m};}
 if(!d||typeof d!=="object"||Array.isArray(d))return mal("El archivo no es un respaldo de CasaLimpia.");
 if(d.v!==1)return mal("La versión del respaldo no se reconoce.");
 var listas=["clientes","propiedades","servicios","equipo","trabajos","audit"];
 for(var i=0;i<listas.length;i++)
  if(!Array.isArray(d[listas[i]])||d[listas[i]].length>20000)
   return mal("La lista «"+listas[i]+"» está dañada.");
 if(d.negocio!==null){
  var n=d.negocio;
  if(!n||typeof n!=="object"||!esStr(n.nombre,120)||!n.nombre.trim()||!esStr(n.tipo,80)||
     !esStr(n.ciudad||"",80)||!esNum(n.traslado,0,240))
   return mal("Los datos del negocio están dañados.");
  if(n.wa&&!normPhone(n.wa))return mal("El WhatsApp del negocio no es válido.");
 }
 var ids={};
 function idsUnicos(arr,nombre){
  var s={};
  for(var j=0;j<arr.length;j++){
   if(!arr[j]||typeof arr[j]!=="object"||!esStr(arr[j].id,60)||!arr[j].id||s[arr[j].id])
    return "Hay registros repetidos o sin código en "+nombre+".";
   s[arr[j].id]=1;}
  ids[nombre]=s;return null;
 }
 for(var k=0;k<listas.length;k++){var e=idsUnicos(d[listas[k]],listas[k]);if(e)return mal(e);}
 var j,x,q;
 for(j=0;j<d.clientes.length;j++){x=d.clientes[j];
  if(!esStr(x.nombre,120)||!x.nombre.trim()||!esStr(x.notas||"",1000)||(x.tel&&!normPhone(x.tel)))
   return mal("Un cliente está dañado.");}
 for(j=0;j<d.propiedades.length;j++){x=d.propiedades[j];
  if(!ids.clientes[x.clienteId]||!esStr(x.nombre,120)||!x.nombre.trim()||!esStr(x.tipo,80)||
     !esStr(x.direccion||"",300)||!esStr(x.zona||"",120)||!esStr(x.acceso||"",1000)||
     !esNum(x.precio,0,100000000)||typeof x.activo!=="boolean"||!Array.isArray(x.zonas)||x.zonas.length>60)
   return mal("Una propiedad está dañada o apunta a un cliente que no existe.");
  for(q=0;q<x.zonas.length;q++){var z=x.zonas[q];
   if(!z||!esStr(z.id,60)||!esStr(z.nombre,80)||!z.nombre.trim()||!esNum(z.frec,1,365)||
      (z.ultima&&!esFecha(z.ultima)))return mal("Una zona de una propiedad está dañada.");}}
 for(j=0;j<d.servicios.length;j++){x=d.servicios[j];
  if(!esStr(x.nombre,120)||!x.nombre.trim()||!esNum(x.dur,10,1440)||!esNum(x.precio,0,100000000)||
     typeof x.activo!=="boolean"||!Array.isArray(x.tareas)||x.tareas.length>60||
     !x.tareas.every(function(t){return esStr(t,160);}))
   return mal("Un servicio está dañado.");}
 for(j=0;j<d.equipo.length;j++){x=d.equipo[j];
  if(!esStr(x.nombre,120)||!x.nombre.trim()||!esStr(x.rol||"",120)||!Array.isArray(x.dias)||
     !x.dias.every(function(v){return esNum(v,0,6);})||typeof x.activo!=="boolean"||
     (x.tel&&!normPhone(x.tel)))return mal("Una persona del equipo está dañada.");}
 for(j=0;j<d.trabajos.length;j++){x=d.trabajos[j];
  if(!ids.propiedades[x.propId]||!ids.servicios[x.servId]||!esFecha(x.fecha)||!esHora(x.hora)||
     !esNum(x.dur,10,1440)||!esNum(x.precio,0,100000000)||!ESTADOS[x.estado]||
     !Array.isArray(x.personas)||!x.personas.every(function(p){return !!ids.equipo[p];})||
     !Array.isArray(x.checklist)||!Array.isArray(x.pagos)||!Array.isArray(x.fotos||[])||
     (x.fotos||[]).length>MAX_FOTOS||!Array.isArray(x.novedades||[])||!Array.isArray(x.insumos||[])||
     !esStr(x.notas||"",1000)||!esStr(x.serieId||"",60)||!esNum(x.paso||0,0,365))
   return mal("Un trabajo está dañado o apunta a datos que no existen.");
  for(q=0;q<x.checklist.length;q++){var c=x.checklist[q];
   if(!c||!esStr(c.id,60)||!esStr(c.texto,200)||typeof c.hecha!=="boolean"||!esStr(c.zonaId||"",60))
    return mal("Una tarea de un trabajo está dañada.");}
  for(q=0;q<x.pagos.length;q++){var p=x.pagos[q];
   if(!p||!esNum(p.monto,1,100000000)||!esStr(p.metodo||"",40)||!esStr(p.ref||"",120))
    return mal("Un cobro está dañado.");}
  for(q=0;q<(x.fotos||[]).length;q++){var fo=x.fotos[q];
   if(!fo||typeof fo.data!=="string"||fo.data.indexOf("data:image/jpeg;base64,")!==0||
      fo.data.length>MAX_FOTO_BYTES*1.5)return mal("Una foto de evidencia está dañada o es demasiado grande.");}
  for(q=0;q<(x.novedades||[]).length;q++)
   if(!x.novedades[q]||!esStr(x.novedades[q].texto,500)||["abierta","resuelta"].indexOf(x.novedades[q].estado)<0)
    return mal("Una novedad está dañada.");
  for(q=0;q<(x.insumos||[]).length;q++)
   if(!x.insumos[q]||!esStr(x.insumos[q].texto,300)||["falta","listo"].indexOf(x.insumos[q].estado)<0)
    return mal("Un insumo está dañado.");}
 for(j=0;j<d.audit.length;j++){x=d.audit[j];
  if(!esStr(x.ts,40)||!esStr(x.tipo,60)||!esStr(x.detalle,600))return mal("El historial está dañado.");}
 return {ok:true};
}

/* ---------- iconos SVG (sin emojis) ---------- */
var ICONOS={
 hoy:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.2 2"/>',
 ruta:'<circle cx="6" cy="19" r="2.6"/><path d="M6 16.4V13a3 3 0 0 1 3-3h6a3 3 0 0 0 3-3V5.5"/><path d="M18 2.8a3.4 3.4 0 0 1 3.4 3.4c0 2.5-3.4 5.3-3.4 5.3S14.6 8.7 14.6 6.2A3.4 3.4 0 0 1 18 2.8Z"/><circle cx="18" cy="6.2" r="1.2"/>',
 casa:'<path d="M4 11 12 4l8 7M6.5 9.5V20h11V9.5"/><path d="M9.5 15.5l2 2 3.5-4"/>',
 clientes:'<circle cx="9" cy="8.5" r="3.5"/><path d="M3 20c.8-3.4 3.1-5 6-5s5.2 1.6 6 5M16 5.6a3.5 3.5 0 0 1 0 5.8M18.5 15.4c1.5.8 2.4 2.3 2.8 4.6"/>',
 reportes:'<path d="M4 20V10M10 20V4.5M16 20v-8M21 20H3"/>',
 mas:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
 mas2:'<path d="M12 5v14M5 12h14"/>',
 wa:'<path d="M12 3.5a8.5 8.5 0 0 0-7.3 12.8L3.5 20.5l4.3-1.1A8.5 8.5 0 1 0 12 3.5Z"/><path d="M8.8 8.2c.3 3.4 3.6 6.7 7 7l1.6-1.7-2.7-1.3-1.2 1a8.6 8.6 0 0 1-2.7-2.7l1-1.2L10.5 6.6 8.8 8.2Z"/>',
 spray:'<path d="M9 21h6l1-9a3 3 0 0 0-3-3h-2a3 3 0 0 0-3 3l1 9ZM10 9V5h4v4M14 5h4l2-2M14 8l5-1"/>',
 escoba:'<path d="M14.5 3.5 10 12M10 12l-4.5 1.5L4 20.5l7-1.5 2.5-4.5L10 12ZM7 15l3.5 3.5"/>',
 dinero:'<rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="3.2"/><path d="M6.5 9.5h.01M17.5 14.5h.01"/>',
 historial:'<path d="M4 5v5h5M4.5 10a8 8 0 1 1-1 6"/><path d="M12 8v4.5l3 1.8"/>',
 ajustes:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
 ayuda:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3A2.7 2.7 0 1 1 12 12.5v1.5M12 17.2h.01"/>',
 respaldo:'<path d="M12 3.5v11M7.5 10.5 12 15l4.5-4.5M4 19.5h16"/>',
 campana:'<path d="M6 16.5v-5a6 6 0 0 1 12 0v5l1.5 3h-15L6 16.5ZM10 20.5a2.2 2.2 0 0 0 4 0"/>',
 check:'<path d="M4.5 12.5 9.5 17.5 19.5 6.5"/>',
 foto:'<rect x="3" y="7" width="18" height="13" rx="2.5"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8.5 7 10 4h4l1.5 3"/>',
 doc:'<path d="M6 3h8l4 4v14H6V3ZM14 3v4h4M9 12h6M9 16h6"/>'
};
function icono(n,t){return '<svg width="'+(t||26)+'" height="'+(t||26)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONOS[n]||"")+"</svg>";}
function logoSVG(){return '<svg width="32" height="32" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="10" fill="#063a4a"/><path d="M8 23 24 9l16 14" fill="none" stroke="#b7e26b" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 21v17a2 2 0 0 0 2 2h20a2 2 0 0 0 2-2V21" fill="#fff"/><path d="M18 31l4.5 4.5L31 26" fill="none" stroke="#066a7d" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';}
function iniciales(n){return String(n||"?").trim().split(/\s+/).slice(0,2)
 .map(function(x){return x[0]||"";}).join("").toUpperCase();}
function avatar(n){var s=0;String(n).split("").forEach(function(c){s+=c.charCodeAt(0);});
 return '<span class="avatar c'+((s%4)+1)+'" aria-hidden="true">'+esc(iniciales(n))+"</span>";}
function tagEstado(e){return '<span class="tag '+ESTADO_TAG[e]+'">'+esc(ESTADOS[e])+"</span>";}
function vacio(t,d,btn){return '<div class="empty"><p class="big">'+esc(t)+'</p><p class="muted">'+esc(d)+"</p>"+(btn||"")+"</div>";}
function volver(destino,texto){
 var origen=historialNav[historialNav.length-1];
 if(origen)return '<button class="back noprint" data-act="regresar">‹ '+esc(etiquetaVista(origen.view,origen.P))+"</button>";
 return '<button class="back noprint" data-act="ir" data-v="'+destino+'">‹ '+esc(texto||"Volver")+"</button>";}
function botonRegreso(fallback){
 var origen=historialNav[historialNav.length-1];
 return origen?'<button class="back noprint" data-act="regresar">‹ '+esc(etiquetaVista(origen.view,origen.P))+"</button>":fallback;}
function buscador(clave,ph){
 return '<div class="searchbar"><label for="q-'+clave+'" class="small">Buscar</label>'+
 '<input id="q-'+clave+'" type="search" data-buscar="'+clave+'" value="'+esc(F[clave]||"")+'" placeholder="'+esc(ph)+'"></div>';}
function coincide(q,texto){return !q||String(texto).toLowerCase().indexOf(q.toLowerCase())>=0;}

/* ---------- navegación, toast, borradores ---------- */
var view="hoy", P={};
var F={fecha:hoyISO(),qProp:"",qClientes:"",qEquipo:"",qServicios:"",qHist:"",qRuta:"",
 filtroProp:"todas",periodo:"7"};
var historialNav=[],navOrigen=null;
var VISTAS_RAIZ=["hoy","ruta","propiedades","reportes","mas"];
function copiaParams(p){return Object.assign({},p||{});}
function etiquetaVista(v,p){
 p=p||{};
 if(v==="lista")return {hoy:"Trabajos de hoy","en-curso":"En curso",tocan:"Lugares que tocan",
  "sin-programar":"Sin programar","sin-asignar":"Sin asignar","por-cobrar":"Por cobrar",
  novedades:"Novedades",insumos:"Insumos"}[p.tipo]||"Lista";
 if(v==="propiedad"){var pr=propiedad(p.id);return pr?pr.nombre:"Propiedad";}
 if(v==="cliente"){var cl=cliente(p.id);return cl?cl.nombre:"Cliente";}
 return {hoy:"Hoy",ruta:"Ruta",propiedades:"Propiedades",reportes:"Reportes",mas:"Más",
  clientes:"Clientes",equipo:"Equipo",servicios:"Servicios",ranking:"Ranking",trabajo:"Trabajo",
  "trabajo-form":"Trabajo","cobro-form":"Cobro",comprobante:"Comprobante",
  "propiedad-form":"Propiedad","zona-form":"Zona","cliente-form":"Cliente",
  "persona-form":"Equipo","servicio-form":"Servicio",historial:"Historial",ajustes:"Ajustes",
  ayuda:"Ayuda",respaldo:"Respaldo",confirmar:"Confirmación",configurar:"Configuración"}[v]||"Volver";}
function entradaActual(){return {view:view,P:copiaParams(P),nav:navOrigen};}
function mismaEntrada(a,v,p){
 if(!a||a.view!==v)return false;
 p=p||{};
 if(p.id||a.P.id)return String(p.id||"")===String(a.P.id||"");
 if(p.tipo||a.P.tipo)return String(p.tipo||"")===String(a.P.tipo||"");
 return true;}
function ir(v,p,modo){
 p=p||{};
 if(modo==="raiz"||VISTAS_RAIZ.indexOf(v)>=0){historialNav=[];navOrigen=v;}
 else if(modo!=="reemplazar"){
  if(!mismaEntrada(entradaActual(),v,p)){
   historialNav.push(entradaActual());
   if(historialNav.length>30)historialNav.shift();
  }
  if(!navOrigen)navOrigen=navCanonica(view);
 }
 view=v;P=p;render();window.scrollTo(0,0);}
/* Tras guardar/borrar: si el destino ya estaba en el camino, se vuelve a ese
   punto sin dejar formularios ni confirmaciones como "origen"; si es nuevo,
   reemplaza el formulario y conserva el origen real anterior. */
function irTrasGuardar(v,p){
 p=p||{};
 if(VISTAS_RAIZ.indexOf(v)>=0){ir(v,p,"raiz");return;}
 if(mismaEntrada(entradaActual(),v,p)){view=v;P=p;render();window.scrollTo(0,0);return;}
 for(var i=historialNav.length-1;i>=0;i--){
  if(mismaEntrada(historialNav[i],v,p)){
   navOrigen=historialNav[i].nav;historialNav=historialNav.slice(0,i);
   view=v;P=p;render();window.scrollTo(0,0);return;
  }
 }
 ir(v,p,"reemplazar");}
function regresar(){
 var e=historialNav.pop();
 if(!e){ir("hoy",{},"raiz");return;}
 view=e.view;P=copiaParams(e.P);navOrigen=e.nav;render();window.scrollTo(0,0);}
var toastTimer=null,undoSnapshot=null;
/* Aviso EN FLUJO, al inicio de la vista: reserva su propio espacio y empuja
   el contenido, así nunca puede tapar el CTA fijo, la navegación, una
   acción ni la última tarjeta, en ninguna vista ni posición de scroll.
   render() reemplaza el main, por eso el nodo se recrea si ya no existe. */
function nodoToast(){
 var t=document.getElementById("toast");
 if(!t){t=document.createElement("div");t.id="toast";
  t.setAttribute("role","status");t.setAttribute("aria-live","polite");}
 var main=document.querySelector("main.wrap");
 if(main&&t.parentNode!==main)main.insertBefore(t,main.firstChild);
 else if(!main&&!t.parentNode)document.body.appendChild(t);
 return t;
}
function toast(msg,conDeshacer){
 var t=nodoToast();
 t.innerHTML='<div class="box"><p>'+esc(msg)+"</p>"+
  (conDeshacer?'<button data-act="deshacer">Deshacer</button>':"")+"</div>";
 t.className="show";clearTimeout(toastTimer);
 document.documentElement.style.setProperty("--toast-alto","0px");
 /* Si la acción ocurrió más abajo, se muestra el aviso (y Deshacer, tocable)
    en vez de dejarlo fuera de pantalla. */
 var r=t.getBoundingClientRect();
 if(r.top<72||r.top>=window.innerHeight)t.scrollIntoView({block:"start"});
 toastTimer=setTimeout(function(){t.className="";t.innerHTML="";undoSnapshot=null;},
  conDeshacer?5500:3800);
}
function snapshot(){undoSnapshot=JSON.stringify(DB);}
function borradores(){try{return JSON.parse(localStorage.getItem(DRAFT_KEY)||"{}");}catch(e){return {};}}
function guardarBorrador(form){
 var k=form.getAttribute("data-draft");if(!k)return;
 var all=borradores(),d={},fd=new FormData(form);
 fd.forEach(function(v,n){if(typeof v!=="string")return;
  if(d[n]!==undefined){if(!Array.isArray(d[n]))d[n]=[d[n]];d[n].push(v);}else d[n]=v;});
 all[k]=d;
 try{localStorage.setItem(DRAFT_KEY,JSON.stringify(all));}catch(e){}
}
function conBorrador(k,base){
 var d=borradores()[k];if(!d)return base;
 var out=Object.assign({},base);
 Object.keys(d).forEach(function(n){out[n]=d[n];});
 out._borrador=true;return out;
}
function borrarBorrador(k){var a=borradores();delete a[k];
 try{localStorage.setItem(DRAFT_KEY,JSON.stringify(a));}catch(e){}}
function avisoBorrador(v){return v._borrador?
 '<p class="note small">Recuperamos lo que estabas escribiendo. Revisa y guarda cuando esté listo.</p>':"";}

/* ---------- campos ---------- */
function campo(lbl,nombre,valor,op){
 op=op||{};
 var control='<input id="f-'+nombre+'" name="'+nombre+'" type="'+(op.type||"text")+'" value="'+esc(valor==null?"":valor)+'"'+
 (op.cls?' class="'+op.cls+'"':"")+(op.ph?' placeholder="'+esc(op.ph)+'"':"")+
 (op.mode?' inputmode="'+op.mode+'"':"")+(op.min!=null?' min="'+op.min+'"':"")+
 (op.max!=null?' max="'+op.max+'"':"")+(op.step?' step="'+op.step+'"':"")+
 (op.maxlen?' maxlength="'+op.maxlen+'"':"")+(op.auto?' autocomplete="'+op.auto+'"':"")+(op.rerender?' data-rerender="1"':"")+
 ' aria-describedby="err-'+nombre+'">';
 /* Fecha/Hora: la caja visible la pone el contenedor (ver .control-nativo);
    el control nativo de iOS/WebKit no puede estirarla fuera del margen. */
 if(op.type==="date"||op.type==="time")control='<span class="control-nativo">'+control+"</span>";
 return '<label for="f-'+nombre+'">'+esc(lbl)+(op.hint?'<span class="hint">'+esc(op.hint)+"</span>":"")+"</label>"+
 control+'<p class="ferr" id="err-'+nombre+'" hidden></p>';
}
function area(lbl,nombre,valor,hint){
 return '<label for="f-'+nombre+'">'+esc(lbl)+(hint?'<span class="hint">'+esc(hint)+"</span>":"")+"</label>"+
 '<textarea id="f-'+nombre+'" name="'+nombre+'" maxlength="1000">'+esc(valor||"")+"</textarea>"+
 '<p class="ferr" id="err-'+nombre+'" hidden></p>';
}
function selector(lbl,nombre,valor,opciones,op){
 op=op||{};
 return '<label for="f-'+nombre+'">'+esc(lbl)+(op.hint?'<span class="hint">'+esc(op.hint)+"</span>":"")+"</label>"+
 '<select id="f-'+nombre+'" name="'+nombre+'"'+(op.rerender?' data-rerender="1"':"")+' aria-describedby="err-'+nombre+'">'+
 opciones.map(function(o){return '<option value="'+esc(o[0])+'"'+(String(o[0])===String(valor==null?"":valor)?" selected":"")+">"+esc(o[1])+"</option>";}).join("")+
 '</select><p class="ferr" id="err-'+nombre+'" hidden></p>';
}
function diasCheck(nombre,sel){
 sel=(sel||[]).map(String);
 return '<div class="days" role="group" aria-label="Días que trabaja">'+[1,2,3,4,5,6,0].map(function(d){
  return '<label class="day"><input type="checkbox" name="'+nombre+'" value="'+d+'"'+
   (sel.indexOf(String(d))>=0?" checked":"")+'><span>'+DIAS_C[d]+"</span></label>";}).join("")+"</div>"+
  '<p class="ferr" id="err-'+nombre+'" hidden></p>';
}
function checks(nombre,opciones,sel){
 sel=(sel||[]).map(String);
 return opciones.map(function(o){
  return '<label class="check"><input type="checkbox" name="'+nombre+'" value="'+esc(o[0])+'"'+
   (sel.indexOf(String(o[0]))>=0?" checked":"")+"><span>"+esc(o[1])+"</span></label>";}).join("")+
  '<p class="ferr" id="err-'+nombre+'" hidden></p>';
}
function mostrarErrores(errores){
 var t=document.getElementById("toast");
 if(t){t.className="";t.innerHTML="";clearTimeout(toastTimer);document.documentElement.style.setProperty("--toast-alto","0px");}
 var candidatos=[];
 Object.keys(errores).forEach(function(n){
  var e=document.getElementById("err-"+n);
  if(e){e.textContent=errores[n];e.hidden=false;}
  var f=document.getElementById("f-"+n)||document.querySelector('[name="'+n+'"]');
  if(f){f.setAttribute("aria-invalid","true");candidatos.push({campo:f,error:e});}
  else if(e)candidatos.push({campo:e,error:e});
 });
 candidatos.sort(function(a,b){
  return a.campo.compareDocumentPosition(b.campo)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1;});
 if(candidatos.length){
  var primero=candidatos[0].campo;
  requestAnimationFrame(function(){
   /* El centro del viewport deja campo y error por encima de CTA, toast y barra. */
   primero.scrollIntoView({block:"center",inline:"nearest"});
   if(primero.focus)primero.focus({preventScroll:true});
  });
 }
 return Object.keys(errores).length>0;
}
function datosForm(form){
 var d={},fd=new FormData(form);
 fd.forEach(function(v,n){if(typeof v!=="string")return;
  if(d[n]!==undefined){if(!Array.isArray(d[n]))d[n]=[d[n]];d[n].push(v);}else d[n]=v;});
 return d;
}
function comoLista(v){return v==null?[]:(Array.isArray(v)?v:[v]);}
function botonWA(tel,msg,texto){
 if(!tel||!normPhone(tel))return "";
 return '<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/'+normPhone(tel)+
  "?text="+encodeURIComponent(msg)+'">'+icono("wa",22)+" "+esc(texto)+"</a>";
}

/* ---------- marco ---------- */
var NAV=[["hoy","Hoy","hoy"],["ruta","Ruta","ruta"],["propiedades","Lugares","casa"],
 ["reportes","Reportes","reportes"],["mas","Más","mas"]];
function navCanonica(v){
 if(["clientes","cliente","cliente-form","equipo","persona-form","servicios","servicio-form",
  "historial","ajustes","ayuda","respaldo","ranking"].indexOf(v)>=0)return "mas";
 if(["propiedad","propiedad-form","zona-form"].indexOf(v)>=0)return "propiedades";
 if(["trabajo","trabajo-form","cobro-form","comprobante"].indexOf(v)>=0)return "ruta";
 if(v==="lista")return "hoy";
 return VISTAS_RAIZ.indexOf(v)>=0?v:"hoy";
}
function navActual(){
 return VISTAS_RAIZ.indexOf(view)>=0?view:(navOrigen||navCanonica(view));
}
function render(){
 var app=document.getElementById("app");
 if(!DB.negocio){app.innerHTML=view==="configurar"?vistaConfigurar():vistaBienvenida();return;}
 var vistas={hoy:vistaHoy,ruta:vistaRuta,propiedades:vistaPropiedades,propiedad:vistaPropiedad,
  "propiedad-form":vistaPropiedadForm,"zona-form":vistaZonaForm,clientes:vistaClientes,
  cliente:vistaCliente,"cliente-form":vistaClienteForm,equipo:vistaEquipo,
  "persona-form":vistaPersonaForm,servicios:vistaServicios,"servicio-form":vistaServicioForm,
  trabajo:vistaTrabajo,"trabajo-form":vistaTrabajoForm,"cobro-form":vistaCobroForm,
  comprobante:vistaComprobante,lista:vistaLista,reportes:vistaReportes,mas:vistaMas,
  ranking:vistaRanking,historial:vistaHistorial,ajustes:vistaAjustes,ayuda:vistaAyuda,
  respaldo:vistaRespaldo,confirmar:vistaConfirmar};
 var fn=vistas[view]||vistaHoy;
 var cta=(view==="hoy"||view==="ruta")?
  '<div class="sticky-cta noprint"><div class="in"><button class="btn coral huge" data-act="nuevo-trabajo">'+
  icono("mas2",24)+' Nuevo trabajo</button></div></div>':"";
 app.innerHTML=
 '<header class="top"><div class="top-in"><span class="logo">'+logoSVG()+'</span>'+
 '<div class="grow"><h1>'+esc(DB.negocio.nombre)+'</h1><p class="sub">CasaLimpia · PixelAndina</p></div>'+
 '<span class="pilltop">Ruta en orden</span></div>'+
 (navigator.onLine?"":'<div class="offline">Sin conexión: CasaLimpia sigue funcionando en este dispositivo.</div>')+
 "</header>"+
 (DB.ejemplo?'<div class="examplebar"><div class="in"><p>Estás viendo un <strong>ejemplo ficticio</strong>. Nada de esto es real.</p>'+
  '<button class="btn sec auto" data-act="borrar-ejemplo">Borrar ejemplo</button></div></div>':"")+
 '<main class="wrap">'+fn()+"</main>"+cta+
 '<nav class="bottom" aria-label="Principal"><div class="in">'+NAV.map(function(n){
  return '<button data-act="ir" data-nav="1" data-v="'+n[0]+'"'+(navActual()===n[0]?' aria-current="page"':"")+
   '><span class="ic">'+icono(n[2])+"</span>"+n[1]+"</button>";}).join("")+"</div></nav>";
}
function renderConFoco(id){
 var el=document.getElementById(id),pos=el&&el.selectionStart;
 render();
 var n=document.getElementById(id);
 if(n){n.focus();try{n.setSelectionRange(pos,pos);}catch(e){}}
}
function cabeceraSola(){
 return '<header class="top"><div class="top-in"><span class="logo">'+logoSVG()+
 '</span><div class="grow"><h1>CasaLimpia</h1><p class="sub">PixelAndina</p></div></div></header>';
}
function avisoLocal(){
 return "Esta versión guarda los datos y las fotos solo en este dispositivo (fotos comprimidas, máximo "+
  MAX_FOTOS+" por trabajo): no sincroniza entre teléfonos y no envía WhatsApp automático.";
}

/* ---------- primera vez ---------- */
function vistaBienvenida(){
 return cabeceraSola()+
 '<main class="wrap"><section class="hero-lite"><h2>Qué toca limpiar hoy, quién va y cuánto falta cobrar</h2>'+
 '<p>Para empresas de limpieza, anfitriones Airbnb y condominios. Sin hojas sueltas y sin perseguir a nadie por chat.</p>'+
 '<span class="cero">Semáforo por zona · ruta · fotos · cobros</span></section>'+
 '<div class="feats">'+
  [["casa","Semáforo con palabra","Cocina — Toca hoy — hace 6 días. Cada zona con su frecuencia, sin adivinar."],
   ["ruta","Ruta sin choques","La app bloquea cruces por persona, contando el tiempo de traslado."],
   ["check","Checklist y tiempos reales","Inicio, pausa y fin con tareas marcadas y fotos de evidencia."],
   ["clientes","Equipo con puntos","Rotación sugerida según carga; tú decides quién va."],
   ["dinero","Cobros con saldo","Pagos parciales, por cobrar claro y comprobante interno."],
   ["wa","WhatsApp de 1 toque","Confirmación, terminado y cobro ya escritos. Nada se manda solo."]]
  .map(function(f){return '<div class="feat">'+icono(f[0])+'<div><span class="t">'+f[1]+
   '</span><br><span class="d">'+f[2]+"</span></div></div>";}).join("")+"</div>"+
 '<div class="stack"><button class="btn coral huge" data-act="ir" data-v="configurar">Empezar con mi negocio</button>'+
 '<button class="btn sec huge" data-act="cargar-ejemplo">Ver un ejemplo primero</button></div>'+
 '<p class="note"><strong>Precio claro:</strong> '+PRECIO+'. Aquí no hay paywall ni cobros sorpresa.</p>'+
 '<p class="muted small">Versión '+VERSION+' ('+BUILD+') · PixelAndina. '+avisoLocal()+'</p></main>';
}
function vistaConfigurar(){
 var v=conBorrador("configurar",{nombre:"",tipo:"",ciudad:"",wa:"",traslado:"30"});
 return cabeceraSola()+
 '<main class="wrap"><div class="formwrap">'+volver("hoy","Volver")+
 '<h2>Tu negocio, en menos de un minuto</h2><p class="lead">Sin registro ni contraseña. Después agregas clientes, propiedades, servicios y equipo a tu ritmo.</p>'+
 avisoBorrador(v)+
 '<form data-form="configurar" data-draft="configurar" novalidate>'+
 campo("Nombre del negocio","nombre",v.nombre,{ph:"Ej.: Limpieza Brisa",maxlen:120,auto:"organization"})+
 selector("¿Qué eres?","tipo",v.tipo,[["","Elige una opción…"]].concat(TIPOS_NEGOCIO.map(function(r){return [r,r];})))+
 campo("Ciudad","ciudad",v.ciudad,{ph:"Ej.: Guayaquil",maxlen:80})+
 campo("WhatsApp del negocio (opcional)","wa",v.wa,{type:"tel",mode:"tel",ph:"099 123 4567",hint:"Celular de Ecuador, si quieres que salga en los comprobantes.",auto:"tel"})+
 campo("Tiempo de traslado entre trabajos (minutos)","traslado",v.traslado,{type:"number",min:0,max:240,step:5,mode:"numeric",hint:"La app deja este colchón entre dos trabajos de la misma persona."})+
 '<div class="stack"><button class="btn coral huge" type="submit">Abrir CasaLimpia</button></div></form></div></main>';
}

/* ---------- tarjetas ---------- */
function nombresPersonas(t){
 var ns=(t.personas||[]).map(function(id){var p=persona(id);return p?p.nombre:null;}).filter(Boolean);
 return ns.length?ns.join(", "):"Sin asignar";
}
function tarjetaTrabajo(t,conFecha){
 var p=propiedad(t.propId),s=servicio(t.servId),sal=saldo(t);
 return '<button class="cita '+t.estado+'" data-act="trabajo" data-id="'+t.id+'">'+
 '<span class="top-r"><span class="t">'+(conFecha?esc(fmtFechaCorta(t.fecha))+" · ":"")+fmtHora(t.hora)+
 " · "+esc(p?p.nombre:"Propiedad")+"</span>"+tagEstado(t.estado)+"</span>"+
 '<span class="d">'+esc(s?s.nombre:"Servicio")+" · "+fmtDur(t.dur)+" · "+esc(nombresPersonas(t))+
 (p&&(p.zona||p.direccion)?"<br>"+esc([p.zona,p.direccion].filter(Boolean).join(" · ")):"")+
 "<br>"+fmtMoney(t.precio)+
 (pagado(t)>0?" · cobrado "+fmtMoney(pagado(t)):"")+
 (sal>0&&trabajoVivo(t)?' · <strong>saldo '+fmtMoney(sal)+"</strong>":sal<=0&&trabajoVivo(t)?" · pagado completo":"")+
 (t.serieId?" · recurrente":"")+"</span></button>";
}
function filaZona(p,z,editable){
 var e=estadoZona(z);
 return '<div class="zona '+e.clave+'"><span class="dotst '+e.clave+'" aria-hidden="true"></span>'+
 '<span class="grow"><span class="t">'+esc(z.nombre)+" — "+esc(e.palabra)+"</span><br>"+
 '<span class="d">'+esc(e.detalle)+(z.ultima?" · última: "+esc(fmtFechaCorta(z.ultima)):"")+"</span></span>"+
 (editable?'<button class="btn sec auto" data-act="editar-zona" data-id="'+p.id+'" data-z="'+z.id+'">Editar</button>':"")+
 "</div>";
}

/* ---------- Hoy operativo ---------- */
function vistaHoy(){
 var f=hoyISO(),ts=trabajosDe(f).filter(trabajoVivo);
 var enCurso=DB.trabajos.filter(function(t){return t.estado==="en-curso"||t.estado==="pausado";});
 var tocan=propiedadesQueTocan(f);
 var cobrar=trabajosPorCobrar();
 var totalCobrar=cobrar.reduce(function(a,t){return a+saldo(t);},0);
 var vencSin=tocan.filter(function(p){return !tieneProgramado(p.id,f);});
 var sa=sinAsignar(),nov=novedadesAbiertas(),ins=insumosFaltantes();
 function kpi(lbl,num,det,cls,tipo){
  return '<button class="kpi '+cls+'" data-act="lista" data-id="'+tipo+'"><span class="lbl">'+lbl+
   '</span><div class="num">'+num+'</div><span class="det">'+det+"</span></button>";}
 var alertas=[];
 if(vencSin.length)alertas.push(["red",vencSin.length,"Lugares que tocan y no tienen trabajo programado","Programa hoy para que no se acumule el atraso.","sin-programar"]);
 if(sa.length)alertas.push(["",sa.length,"Trabajos sin asignar","Nadie sabe que le toca hasta que lo asignes.","sin-asignar"]);
 if(nov.length)alertas.push(["red",nov.length,"Novedades abiertas","Daños o problemas esperando respuesta.","novedades"]);
 if(ins.length)alertas.push(["",ins.length,"Insumos faltantes","Cómpralos antes de la próxima visita.","insumos"]);
 var vacioTotal=!DB.propiedades.length&&!DB.trabajos.length;
 return '<h2>Hoy · '+esc(fmtFecha(f))+"</h2>"+
 (vacioTotal?
  '<p class="lead">Empieza en orden: un cliente, su propiedad con zonas, un servicio y tu equipo. En menos de un minuto ya programas el primer trabajo.</p>'+
  '<div class="actions">'+
  [["clientes","1. Cliente","Quién te paga","nuevo-cliente"],["casa","2. Propiedad","Zonas y frecuencia","nueva-propiedad"],
   ["spray","3. Servicio","Precio y checklist","nuevo-servicio"],["escoba","4. Equipo","Quién limpia","nueva-persona"]]
  .map(function(a){return '<button class="act" data-act="'+a[3]+'">'+icono(a[0])+"<span>"+a[1]+
   '<span class="d">'+a[2]+"</span></span></button>";}).join("")+"</div>":"")+
 '<div class="kpis">'+
 kpi("Trabajos de hoy",ts.length,ts.length?"Primero "+fmtHora(ts[0].hora):"Nada programado","","hoy")+
 kpi("En curso",enCurso.length,enCurso.length?esc((propiedad(enCurso[0].propId)||{}).nombre||""):"Nadie limpiando ahora","coral","en-curso")+
 kpi("Lugares que tocan",tocan.length,tocan.length?"Zonas vencidas, de hoy o sin registro":"Todo al día","amber","tocan")+
 kpi("Por cobrar",fmtMoney(totalCobrar),cobrar.length+" trabajo"+(cobrar.length===1?"":"s")+" terminado"+(cobrar.length===1?"":"s")+" con saldo","blue","por-cobrar")+
 "</div>"+
 '<div class="cols"><section><h3>Ruta de hoy</h3>'+
 (ts.length?ts.map(function(t){return tarjetaTrabajo(t);}).join(""):
  vacio("Hoy no hay trabajos","Programa uno con el botón de abajo o revisa qué lugares tocan.",
   '<button class="btn sec" data-act="lista" data-id="tocan">Ver lugares que tocan</button>'))+
 '</section><section>'+
 (alertas.length?'<h3>Necesita tu ojo</h3><div class="alerts">'+alertas.map(function(a){
   return '<button class="alert '+a[0]+'" data-act="lista" data-id="'+a[4]+'"><span class="n">'+a[1]+
    '</span><span class="grow"><strong>'+a[2]+'</strong><span class="d">'+a[3]+"</span></span>"+
    '<span class="chev">›</span></button>';}).join("")+"</div>":
  '<h3>Necesita tu ojo</h3><p class="okbox">Sin alertas: nada vencido sin programar, todo asignado y sin novedades abiertas.</p>')+
 '<h3>Acciones frecuentes</h3><div class="actions" style="grid-template-columns:1fr 1fr">'+
 [["ruta","Ruta del día","Por hora y zona","ruta"],["casa","Propiedades","Semáforo por zona","propiedades"],
  ["clientes","Equipo","Puntos y rotación","equipo"],["reportes","Reportes","Ingresos y tiempos","reportes"]]
 .map(function(a){return '<button class="act" data-act="ir" data-v="'+a[3]+'">'+icono(a[0])+"<span>"+a[1]+
  '<span class="d">'+a[2]+"</span></span></button>";}).join("")+"</div>"+
 "</section></div>";
}
/* Listas filtradas: cada KPI y alerta abre exactamente lo que contó */
function vistaLista(){
 var f=hoyISO(),tipo=P.tipo,titulo="",lead="",cuerpo="";
 function listaTrabajos(ts,v){return ts.length?ts.map(function(t){return tarjetaTrabajo(t,true);}).join(""):v;}
 function listaProps(ps,v){return ps.length?ps.map(function(p){
   var r=zonasEnRiesgo(p,f);
   return '<div class="card"><p style="margin:0 0 6px"><strong>'+esc(p.nombre)+"</strong> "+
    '<span class="tag teal">'+esc(p.tipo)+'</span></p><p class="muted small" style="margin:0">'+
    esc([p.zona,p.direccion].filter(Boolean).join(" · "))+"</p>"+
    '<div class="zonas">'+r.map(function(z){return filaZona(p,z);}).join("")+"</div>"+
    '<div class="row"><button class="btn coral" data-act="nuevo-trabajo-prop" data-id="'+p.id+'">Programar limpieza</button>'+
    '<button class="btn sec" data-act="propiedad" data-id="'+p.id+'">Ver propiedad</button></div></div>';}).join(""):v;}
 if(tipo==="hoy"){titulo="Trabajos de hoy";lead=fmtFecha(f);
  cuerpo=listaTrabajos(trabajosDe(f).filter(trabajoVivo),vacio("Hoy no hay trabajos","Programa el primero cuando quieras."));}
 else if(tipo==="en-curso"){titulo="En curso ahora";lead="Trabajos empezados o en pausa, con su tiempo real.";
  cuerpo=listaTrabajos(DB.trabajos.filter(function(t){return t.estado==="en-curso"||t.estado==="pausado";}).sort(ordenTrabajos),
   vacio("Nadie está limpiando ahora","Cuando alguien toque «Iniciar» en un trabajo, aparecerá aquí."));}
 else if(tipo==="tocan"){titulo="Lugares que tocan";lead="Zonas vencidas, que tocan hoy o sin registro.";
  cuerpo=listaProps(propiedadesQueTocan(f),vacio("Todo al día","Ninguna zona vencida ni por tocar hoy."));}
 else if(tipo==="sin-programar"){titulo="Tocan y no están programados";lead="Estos lugares no tienen ningún trabajo futuro en la ruta.";
  cuerpo=listaProps(propiedadesQueTocan(f).filter(function(p){return !tieneProgramado(p.id,f);}),
   vacio("Todo programado","Lo que toca ya tiene fecha en la ruta."));}
 else if(tipo==="sin-asignar"){titulo="Trabajos sin asignar";lead="Futuros y sin persona. Abre uno y asígnalo.";
  cuerpo=listaTrabajos(sinAsignar(),vacio("Todo asignado","Cada trabajo futuro tiene responsable."));}
 else if(tipo==="por-cobrar"){var cs=trabajosPorCobrar();titulo="Por cobrar";
  lead="Terminados con saldo: "+fmtMoney(cs.reduce(function(a,t){return a+saldo(t);},0))+" en total.";
  cuerpo=cs.length?cs.map(function(t){
   var p=propiedad(t.propId),cl=p?cliente(p.clienteId):null;
   return '<div class="card">'+tarjetaTrabajo(t,true)+'<div class="row">'+
    '<button class="btn coral" data-act="cobrar" data-id="'+t.id+'">Registrar cobro</button>'+
    (cl&&cl.tel?botonWA(cl.tel,msgTrabajo(t,"cobro"),"Cobrar por WhatsApp"):"")+"</div></div>";}).join(""):
   vacio("Nada por cobrar","Todo lo terminado está pagado. Así da gusto.");}
 else if(tipo==="novedades"){titulo="Novedades abiertas";lead="Daños o problemas reportados en trabajos.";
  var ns=novedadesAbiertas();
  cuerpo=ns.length?ns.map(function(x){
   return '<div class="card"><p style="margin:0"><strong>'+esc((propiedad(x.t.propId)||{}).nombre||"")+
    "</strong> · "+esc(fmtFechaCorta(x.t.fecha))+'</p><p>'+esc(x.n.texto)+"</p>"+
    '<div class="row"><button class="btn coral" data-act="novedad-resolver" data-id="'+x.t.id+'" data-z="'+x.n.id+'">Marcar resuelta</button>'+
    '<button class="btn sec" data-act="trabajo" data-id="'+x.t.id+'">Ver trabajo</button></div></div>';}).join(""):
   vacio("Sin novedades abiertas","Ningún daño esperando respuesta.");}
 else if(tipo==="insumos"){titulo="Insumos faltantes";lead="Lo que falta comprar o llevar.";
  var is=insumosFaltantes();
  cuerpo=is.length?is.map(function(x){
   return '<div class="card"><p style="margin:0"><strong>'+esc(x.n.texto)+"</strong></p>"+
    '<p class="muted small">'+esc((propiedad(x.t.propId)||{}).nombre||"")+" · "+esc(fmtFechaCorta(x.t.fecha))+"</p>"+
    '<div class="row"><button class="btn coral" data-act="insumo-listo" data-id="'+x.t.id+'" data-z="'+x.n.id+'">Ya está listo</button>'+
    '<button class="btn sec" data-act="trabajo" data-id="'+x.t.id+'">Ver trabajo</button></div></div>';}).join(""):
   vacio("Insumos completos","Nada faltante reportado.");}
 else {titulo="Lista";cuerpo=vacio("Nada aquí","Vuelve a Hoy.");}
 return volver("hoy","Hoy")+"<h2>"+esc(titulo)+'</h2><p class="lead">'+esc(lead)+"</p>"+cuerpo;
}
function vistaRuta(){
 var f=F.fecha,ts=trabajosDe(f);
 if(F.qRuta)ts=ts.filter(function(t){var p=propiedad(t.propId);
  return coincide(F.qRuta,(p?p.nombre+" "+p.zona+" "+p.direccion:"")+" "+nombresPersonas(t)+" "+ESTADOS[t.estado]);});
 var vivos=ts.filter(trabajoVivo);
 return '<h2>Ruta del día</h2><p class="lead">En orden de hora, con zona y responsable. Toca un trabajo para iniciarlo, marcar tareas o cobrar.</p>'+
 '<div class="daynav"><button class="navb" data-act="dia" data-id="-1" aria-label="Día anterior">‹</button>'+
 '<div class="dia"><div class="t">'+esc(fmtFecha(f))+'</div><div class="d">'+vivos.length+" trabajo"+
 (vivos.length===1?"":"s")+" · "+fmtMoney(vivos.reduce(function(a,t){return a+t.precio;},0))+" esperado</div></div>"+
 '<button class="navb" data-act="dia" data-id="1" aria-label="Día siguiente">›</button></div>'+
 '<div class="ruta-controles"><button class="btn sec" data-act="dia-hoy">Ir a hoy</button>'+
 '<div class="campo-fecha"><label for="ruta-fecha" class="small">Saltar a una fecha</label>'+
 '<span class="control-nativo"><input id="ruta-fecha" type="date" value="'+f+'" data-change="fecha-ruta"></span></div></div>'+
 buscador("qRuta","Propiedad, zona o persona…")+
 (ts.length?'<ol class="tl">'+ts.map(function(t){
   return '<li class="slot busy"><span class="hora">'+esc(t.hora)+'</span><span class="dot" aria-hidden="true"></span>'+
    "<span>"+tarjetaTrabajo(t)+"</span></li>";}).join("")+"</ol>":
  vacio("Sin trabajos este día","Programa uno con el botón de abajo o cambia de día con las flechas."));
}

/* ---------- propiedades ---------- */
function resumenProp(p){
 var r=zonasEnRiesgo(p);
 if(!(p.zonas||[]).length)return "Sin zonas todavía";
 if(!r.length)return "Todas las zonas al día";
 var peor=r.map(function(z){return estadoZona(z);}).some(function(e){return e.clave==="vencida";});
 return r.length+" zona"+(r.length===1?"":"s")+(peor?" vencida"+(r.length===1?"":"s")+" o por tocar":" por tocar");
}
function vistaPropiedades(){
 var ps=DB.propiedades.filter(function(p){
  var cl=cliente(p.clienteId);
  if(!coincide(F.qProp,p.nombre+" "+p.zona+" "+p.direccion+" "+p.tipo+" "+(cl?cl.nombre:"")))return false;
  if(F.filtroProp==="tocan")return p.activo&&zonasEnRiesgo(p).length>0;
  if(F.filtroProp==="activas")return p.activo;
  if(F.filtroProp==="inactivas")return !p.activo;
  return true;});
 return '<h2>Propiedades</h2><p class="lead">Cada lugar con sus zonas y su semáforo: color, palabra y días.</p>'+
 buscador("qProp","Nombre, zona, dirección o cliente…")+
 '<div class="chips" role="group" aria-label="Filtro">'+
 [["todas","Todas"],["tocan","Que tocan"],["activas","Activas"],["inactivas","Inactivas"]].map(function(c){
  return '<button class="chip" data-act="filtro-prop" data-id="'+c[0]+'" aria-pressed="'+(F.filtroProp===c[0])+'">'+c[1]+"</button>";}).join("")+"</div>"+
 (ps.length?'<div class="list">'+ps.map(function(p){
   var cl=cliente(p.clienteId),r=zonasEnRiesgo(p);
   return '<button class="item" data-act="propiedad" data-id="'+p.id+'">'+icono("casa")+
    '<span class="grow"><span class="t">'+esc(p.nombre)+'</span><br><span class="d">'+
    esc(p.tipo)+" · "+esc(cl?cl.nombre:"")+(p.zona?" · "+esc(p.zona):"")+"<br>"+
    (p.activo?esc(resumenProp(p)):"Inactiva")+"</span></span>"+
    (p.activo&&r.length?'<span class="tag warn">'+r.length+" por tocar</span>":
     p.activo?'<span class="tag ok">Al día</span>':'<span class="tag grey">Inactiva</span>')+
    '<span class="chev">›</span></button>';}).join("")+"</div>":
  vacio(DB.propiedades.length?"Nada con ese filtro":"Todavía no hay propiedades",
   DB.propiedades.length?"Prueba con otra palabra o quita el filtro.":"Agrega la primera con sus zonas: cocina, baños, dormitorios… cada una con su frecuencia."))+
 '<div class="stack"><button class="btn coral huge" data-act="nueva-propiedad">'+icono("mas2",22)+' Nueva propiedad</button></div>';
}
function vistaPropiedad(){
 var p=propiedad(P.id);if(!p)return vistaPropiedades();
 var cl=cliente(p.clienteId);
 var ts=DB.trabajos.filter(function(t){return t.propId===p.id;}).sort(ordenTrabajos).reverse();
 var futuros=ts.filter(function(t){return t.fecha>=hoyISO()&&trabajoVivo(t)&&t.estado!=="terminado";}).reverse();
 return volver("propiedades","Propiedades")+"<h2>"+esc(p.nombre)+"</h2>"+
 '<p class="lead">'+esc(p.tipo)+(p.activo?"":" · inactiva")+"</p>"+
 '<div class="cols"><section><h3>Semáforo de zonas</h3>'+
 ((p.zonas||[]).length?'<div class="zonas">'+p.zonas.map(function(z){return filaZona(p,z,true);}).join("")+"</div>":
  vacio("Sin zonas","Agrega cocina, baños y demás, cada una con cada cuántos días toca."))+
 '<div class="row"><button class="btn sec" data-act="nueva-zona" data-id="'+p.id+'">Agregar zona</button>'+
 '<button class="btn coral" data-act="nuevo-trabajo-prop" data-id="'+p.id+'">Programar limpieza</button></div>'+
 "<h3>Próximos trabajos</h3>"+
 (futuros.length?futuros.slice(0,6).map(function(t){return tarjetaTrabajo(t,true);}).join(""):
  '<p class="muted">Ninguno programado.</p>')+
 "</section><section><h3>Datos</h3><div class=\"card\">"+
 '<div class="kv"><span class="k">Cliente</span><span class="v">'+esc(cl?cl.nombre:"—")+"</span></div>"+
 '<div class="kv"><span class="k">Dirección</span><span class="v">'+esc(p.direccion||"—")+"</span></div>"+
 '<div class="kv"><span class="k">Zona / sector</span><span class="v">'+esc(p.zona||"—")+"</span></div>"+
 '<div class="kv"><span class="k">Precio base</span><span class="v">'+fmtMoney(p.precio)+"</span></div>"+
 (p.acceso?'<p><strong>Acceso y notas:</strong><br>'+esc(p.acceso)+"</p>":"")+"</div>"+
 '<div class="stack"><button class="btn sec" data-act="editar-propiedad" data-id="'+p.id+'">Editar propiedad</button>'+
 '<button class="btn sec" data-act="toggle-propiedad" data-id="'+p.id+'">'+(p.activo?"Marcar inactiva":"Volver a activar")+"</button>"+
 '<button class="btn danger" data-act="borrar-propiedad" data-id="'+p.id+'">Borrar propiedad</button></div>'+
 "<h3>Historial</h3>"+
 (ts.length?ts.slice(0,8).map(function(t){return tarjetaTrabajo(t,true);}).join(""):'<p class="muted">Sin trabajos todavía.</p>')+
 "</section></div>";
}
function vistaPropiedadForm(){
 var p=P.id?propiedad(P.id):null;
 if(!DB.clientes.length)
  return volver("propiedades","Propiedades")+"<h2>Primero un cliente</h2>"+
   vacio("Cada propiedad es de alguien","Crea el cliente (30 segundos) y luego su propiedad con zonas.",
    '<button class="btn coral" data-act="nuevo-cliente">Crear cliente</button>');
 var clave="propiedad-"+(p?p.id:"nueva");
 var v=conBorrador(clave,p?{clienteId:p.clienteId,nombre:p.nombre,tipo:p.tipo,direccion:p.direccion,
   zona:p.zona,acceso:p.acceso,precio:moneyInput(p.precio)}:
  {clienteId:"",nombre:"",tipo:"",direccion:"",zona:"",acceso:"",precio:"",frec:"",zonasExtra:""});
 return '<div class="formwrap">'+volver("propiedades","Propiedades")+
 "<h2>"+(p?"Editar propiedad":"Nueva propiedad")+"</h2>"+avisoBorrador(v)+
 '<form data-form="propiedad" data-draft="'+clave+'" data-id="'+(p?p.id:"")+'" novalidate>'+
 selector("Cliente","clienteId",v.clienteId,[["","Elige el cliente…"]].concat(
  DB.clientes.map(function(c){return [c.id,c.nombre];})))+
 campo("Nombre de la propiedad","nombre",v.nombre,{ph:"Ej.: Depar Vista al Río 4B",maxlen:120})+
 selector("Tipo","tipo",v.tipo,[["","Elige el tipo…"]].concat(TIPOS_PROP.map(function(r){return [r,r];})))+
 campo("Dirección","direccion",v.direccion,{ph:"Ej.: Av. 9 de Octubre 1234",maxlen:300})+
 campo("Zona / sector","zona",v.zona,{ph:"Ej.: Urdesa, La Carolina, Centro",maxlen:120,hint:"Sirve para armar la ruta por sector."})+
 area("Acceso y notas","acceso",v.acceso,"Portería, clave de caja de llaves, mascotas, parqueo… Ojo: esto vive solo en este dispositivo.")+
 campo("Precio base por limpieza (USD)","precio",v.precio,{mode:"decimal",ph:"25,00",cls:"money"})+
 (p?'<p class="note small">Las zonas se editan en la ficha de la propiedad, cada una con su frecuencia.</p>':
  '<fieldset><legend>Zonas que se limpian</legend><p class="muted small">Marca las que tiene. Nada viene marcado por ti.</p>'+
  checks("zonas",ZONAS_COMUNES.map(function(z){return [z,z];}),comoLista(v.zonas))+
  campo("Otras zonas (separadas por coma)","zonasExtra",v.zonasExtra,{ph:"Ej.: Gimnasio, Piscina",maxlen:300})+
  campo("Cada cuántos días tocan (para empezar)","frec",v.frec,{type:"number",min:1,max:365,mode:"numeric",
   hint:"Después ajustas cada zona por separado: la cocina no toca igual que los vidrios."})+"</fieldset>")+
 '<div class="stack"><button class="btn coral huge" type="submit">'+(p?"Guardar cambios":"Crear propiedad")+"</button></div></form></div>";
}
function vistaZonaForm(){
 var p=propiedad(P.id);if(!p)return vistaPropiedades();
 var z=P.z?porId(p.zonas,P.z):null;
 var clave="zona-"+p.id+"-"+(z?z.id:"nueva");
 var v=conBorrador(clave,z?{nombre:z.nombre,frec:z.frec,ultima:z.ultima||""}:{nombre:"",frec:"",ultima:""});
 return '<div class="formwrap">'+botonRegreso('<button class="back" data-act="propiedad" data-id="'+p.id+'">‹ '+esc(p.nombre)+"</button>")+
 "<h2>"+(z?"Editar zona":"Nueva zona")+"</h2>"+avisoBorrador(v)+
 '<form data-form="zona" data-draft="'+clave+'" data-id="'+p.id+'" data-z="'+(z?z.id:"")+'" novalidate>'+
 campo("Nombre de la zona","nombre",v.nombre,{ph:"Ej.: Cocina",maxlen:80})+
 campo("Cada cuántos días toca","frec",v.frec,{type:"number",min:1,max:365,mode:"numeric",hint:"Ej.: baños cada 3, vidrios cada 30."})+
 campo("Última limpieza (si la sabes)","ultima",v.ultima,{type:"date",hint:"Si la dejas vacía, el semáforo dirá «Sin registro». No inventamos fechas."})+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar zona</button>'+
 (z?'<button class="btn danger" type="button" data-act="borrar-zona" data-id="'+p.id+'" data-z="'+z.id+'">Borrar esta zona</button>':"")+
 "</div></form></div>";
}

/* ---------- clientes, equipo, servicios ---------- */
function saldoCliente(id){
 var props=DB.propiedades.filter(function(p){return p.clienteId===id;}).map(function(p){return p.id;});
 return DB.trabajos.filter(function(t){return props.indexOf(t.propId)>=0&&t.estado==="terminado";})
  .reduce(function(a,t){return a+Math.max(0,saldo(t));},0);
}
function vistaClientes(){
 var cs=DB.clientes.filter(function(c){return coincide(F.qClientes,c.nombre+" "+(c.tel||""));});
 return volver("mas","Más")+'<h2>Clientes</h2><p class="lead">Quién te paga, su WhatsApp y cuánto te debe.</p>'+
 buscador("qClientes","Nombre…")+
 (cs.length?'<div class="list">'+cs.map(function(c){
   var s=saldoCliente(c.id),n=DB.propiedades.filter(function(p){return p.clienteId===c.id;}).length;
   return '<button class="item" data-act="cliente" data-id="'+c.id+'">'+avatar(c.nombre)+
    '<span class="grow"><span class="t">'+esc(c.nombre)+'</span><br><span class="d">'+n+" propiedad"+
    (n===1?"":"es")+(c.tel?" · "+fmtPhone(c.tel):" · sin WhatsApp")+"</span></span>"+
    (s>0?'<span class="amt">'+fmtMoney(s)+'<br><span class="tag warn">debe</span></span>':'<span class="tag ok">Al día</span>')+
    '<span class="chev">›</span></button>';}).join("")+"</div>":
  vacio(DB.clientes.length?"Nadie con ese nombre":"Todavía no hay clientes",
   DB.clientes.length?"Prueba con otra palabra.":"El anfitrión, la familia o la administración que te contrata."))+
 '<div class="stack"><button class="btn coral huge" data-act="nuevo-cliente">'+icono("mas2",22)+' Nuevo cliente</button></div>';
}
function vistaCliente(){
 var c=cliente(P.id);if(!c)return vistaClientes();
 var ps=DB.propiedades.filter(function(p){return p.clienteId===c.id;});
 var ids=ps.map(function(p){return p.id;});
 var ts=DB.trabajos.filter(function(t){return ids.indexOf(t.propId)>=0;}).sort(ordenTrabajos).reverse();
 return volver("clientes","Clientes")+"<h2>"+esc(c.nombre)+"</h2>"+
 '<p class="lead">'+(c.tel?fmtPhone(c.tel):"Sin WhatsApp guardado")+"</p>"+
 '<div class="kpis"><div class="kpi"><span class="lbl">Saldo por cobrar</span><div class="num">'+
 fmtMoney(saldoCliente(c.id))+'</div><span class="det">Trabajos terminados</span></div>'+
 '<div class="kpi blue"><span class="lbl">Cobrado histórico</span><div class="num">'+
 fmtMoney(ts.reduce(function(a,t){return a+pagado(t);},0))+'</div><span class="det">'+ts.length+" trabajos</span></div></div>"+
 (c.notas?'<p class="note">'+esc(c.notas)+"</p>":"")+
 "<h3>Propiedades</h3>"+
 (ps.length?'<div class="list">'+ps.map(function(p){
   return '<button class="item" data-act="propiedad" data-id="'+p.id+'">'+icono("casa")+
    '<span class="grow"><span class="t">'+esc(p.nombre)+'</span><br><span class="d">'+esc(resumenProp(p))+
    '</span></span><span class="chev">›</span></button>';}).join("")+"</div>":
  '<p class="muted">Sin propiedades todavía.</p>')+
 '<div class="stack">'+
 (c.tel?botonWA(c.tel,"Hola "+c.nombre.split(" ")[0]+", te escribimos de "+DB.negocio.nombre+". ","Escribir por WhatsApp"):"")+
 '<button class="btn sec" data-act="editar-cliente" data-id="'+c.id+'">Editar cliente</button>'+
 '<button class="btn danger" data-act="borrar-cliente" data-id="'+c.id+'">Borrar cliente</button></div>'+
 "<h3>Historial de trabajos</h3>"+
 (ts.length?ts.slice(0,10).map(function(t){return tarjetaTrabajo(t,true);}).join(""):'<p class="muted">Sin trabajos.</p>');
}
function vistaClienteForm(){
 var c=P.id?cliente(P.id):null,clave="cliente-"+(c?c.id:"nuevo");
 var v=conBorrador(clave,c?{nombre:c.nombre,tel:c.tel?fmtPhone(c.tel):"",notas:c.notas}:{nombre:"",tel:"",notas:""});
 return '<div class="formwrap">'+volver("clientes","Clientes")+"<h2>"+(c?"Editar cliente":"Nuevo cliente")+"</h2>"+
 avisoBorrador(v)+
 '<form data-form="cliente" data-draft="'+clave+'" data-id="'+(c?c.id:"")+'" novalidate>'+
 campo("Nombre","nombre",v.nombre,{ph:"Ej.: María Fernanda López",maxlen:120,auto:"name"})+
 campo("WhatsApp (opcional)","tel",v.tel,{type:"tel",mode:"tel",ph:"099 123 4567",hint:"Celular de Ecuador. Sin número válido no aparecen botones de WhatsApp."})+
 area("Notas","notas",v.notas,"Cómo paga, qué exige, a qué hora prefiere…")+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar cliente</button></div></form></div>';
}
function vistaEquipo(){
 var ps=DB.equipo.filter(function(p){return coincide(F.qEquipo,p.nombre+" "+p.rol);});
 return volver("mas","Más")+'<h2>Equipo</h2><p class="lead">Puntos claros: 10 por trabajo terminado + 1 por tarea marcada. La rotación se sugiere al asignar; decides tú.</p>'+
 buscador("qEquipo","Nombre o rol…")+
 (ps.length?'<div class="list">'+ps.map(function(p){
   var x=puntosPersona(p.id);
   return '<button class="item" data-act="editar-persona" data-id="'+p.id+'">'+avatar(p.nombre)+
    '<span class="grow"><span class="t">'+esc(p.nombre)+'</span><br><span class="d">'+esc(p.rol||"Limpieza")+
    " · "+p.dias.map(function(d){return DIAS_C[d];}).join(" ")+(p.activo?"":" · inactiva")+"<br>"+
    x.trabajos+" trabajos · "+x.tareas+' tareas</span></span><span class="amt">'+x.puntos+
    '<br><span class="tag teal">puntos</span></span><span class="chev">›</span></button>';}).join("")+"</div>":
  vacio(DB.equipo.length?"Nadie con ese nombre":"Todavía no hay equipo",
   DB.equipo.length?"Prueba con otra palabra.":"Agrega a quienes limpian, con los días que trabajan."))+
 '<div class="stack"><button class="btn coral huge" data-act="nueva-persona">'+icono("mas2",22)+' Agregar persona</button>'+
 '<button class="btn sec" data-act="ir" data-v="ranking">Ver ranking del equipo</button></div>';
}
function vistaRanking(){
 var filas=DB.equipo.map(function(p){var x=puntosPersona(p.id);
  return {p:p,puntos:x.puntos,trabajos:x.trabajos,tareas:x.tareas};})
  .sort(function(a,b){return b.puntos-a.puntos;});
 return volver("equipo","Equipo")+'<h2>Ranking del equipo</h2>'+
 '<p class="lead">10 puntos por trabajo terminado + 1 por tarea marcada, para cada persona asignada. Sin letra pequeña.</p>'+
 (filas.length?'<div class="list">'+filas.map(function(x,i){
   return '<div class="item rank"><span class="n">'+(i+1)+"</span>"+avatar(x.p.nombre)+
    '<span class="grow"><span class="t">'+esc(x.p.nombre)+'</span><br><span class="d">'+x.trabajos+
    " trabajos terminados · "+x.tareas+' tareas marcadas</span></span><span class="amt">'+x.puntos+" pts</span></div>";}).join("")+"</div>":
  vacio("Sin equipo","Agrega personas y termina trabajos para ver puntos."));
}
function vistaPersonaForm(){
 var p=P.id?persona(P.id):null,clave="persona-"+(p?p.id:"nueva");
 var v=conBorrador(clave,p?{nombre:p.nombre,rol:p.rol,tel:p.tel?fmtPhone(p.tel):"",dias:p.dias,activo:p.activo?"si":"no"}:
  {nombre:"",rol:"",tel:"",dias:[],activo:"si"});
 return '<div class="formwrap">'+volver("equipo","Equipo")+"<h2>"+(p?"Editar persona":"Nueva persona")+"</h2>"+
 avisoBorrador(v)+
 '<form data-form="persona" data-draft="'+clave+'" data-id="'+(p?p.id:"")+'" novalidate>'+
 campo("Nombre","nombre",v.nombre,{ph:"Ej.: Rosa Chicaiza",maxlen:120})+
 campo("Rol","rol",v.rol,{ph:"Ej.: Líder de equipo, Limpieza, Vidrios",maxlen:120})+
 campo("WhatsApp (opcional)","tel",v.tel,{type:"tel",mode:"tel",ph:"099 123 4567",hint:"Para mandarle su trabajo ya escrito. Nada se envía solo."})+
 '<label>Días que trabaja</label>'+diasCheck("dias",comoLista(v.dias))+
 selector("Estado","activo",v.activo,[["si","Activa"],["no","Inactiva (no se le asigna)"]])+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar persona</button>'+
 (p?'<button class="btn danger" type="button" data-act="borrar-persona" data-id="'+p.id+'">Borrar persona</button>':"")+
 "</div></form></div>";
}
function vistaServicios(){
 var ss=DB.servicios.filter(function(s){return coincide(F.qServicios,s.nombre);});
 return volver("mas","Más")+'<h2>Servicios</h2><p class="lead">Regular, profunda, salida Airbnb, post-obra… cada uno con su checklist plantilla.</p>'+
 buscador("qServicios","Nombre del servicio…")+
 (ss.length?'<div class="list">'+ss.map(function(s){
   return '<button class="item" data-act="editar-servicio" data-id="'+s.id+'">'+icono("spray")+
    '<span class="grow"><span class="t">'+esc(s.nombre)+'</span><br><span class="d">'+fmtDur(s.dur)+
    " estimadas · "+s.tareas.length+" tareas"+(s.activo?"":" · inactivo")+'</span></span><span class="amt">'+
    fmtMoney(s.precio)+'</span><span class="chev">›</span></button>';}).join("")+"</div>":
  vacio(DB.servicios.length?"Nada con ese nombre":"Todavía no hay servicios",
   DB.servicios.length?"Prueba con otra palabra.":"Crea «Limpieza regular» con su lista de verificación y reutilízala en cada trabajo."))+
 '<div class="stack"><button class="btn coral huge" data-act="nuevo-servicio">'+icono("mas2",22)+' Nuevo servicio</button></div>';
}
function vistaServicioForm(){
 var s=P.id?servicio(P.id):null,clave="servicio-"+(s?s.id:"nuevo");
 var propias=s?s.tareas.filter(function(t){return TAREAS_CATALOGO.indexOf(t)<0;}).join("\n"):"";
 var v=conBorrador(clave,s?{nombre:s.nombre,dur:s.dur,precio:moneyInput(s.precio),
   tareas:s.tareas.filter(function(t){return TAREAS_CATALOGO.indexOf(t)>=0;}),propias:propias,activo:s.activo?"si":"no"}:
  {nombre:"",dur:"",precio:"",tareas:[],propias:"",activo:"si"});
 return '<div class="formwrap">'+volver("servicios","Servicios")+"<h2>"+(s?"Editar servicio":"Nuevo servicio")+"</h2>"+
 avisoBorrador(v)+
 '<form data-form="servicio" data-draft="'+clave+'" data-id="'+(s?s.id:"")+'" novalidate>'+
 campo("Nombre","nombre",v.nombre,{ph:"Ej.: Salida Airbnb completa",maxlen:120})+
 '<div class="campos-2"><div>'+campo("Duración estimada (minutos)","dur",v.dur,{type:"number",min:10,max:1440,step:5,mode:"numeric"})+"</div><div>"+
 campo("Precio sugerido (USD)","precio",v.precio,{mode:"decimal",ph:"30,00"})+"</div></div>"+
 '<fieldset><legend>Lista de verificación</legend><p class="muted small">Marca las tareas que incluye. En cada trabajo se marcan una por una.</p>'+
 checks("tareas",TAREAS_CATALOGO.map(function(t){return [t,t];}),comoLista(v.tareas))+
 area("Tareas propias (una por línea)","propias",v.propias,"Ej.: Revisar caja de llaves")+"</fieldset>"+
 selector("Estado","activo",v.activo,[["si","Activo"],["no","Inactivo"]])+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar servicio</button>'+
 (s?'<button class="btn danger" type="button" data-act="borrar-servicio" data-id="'+s.id+'">Borrar servicio</button>':"")+
 "</div></form></div>";
}

/* ---------- trabajos ---------- */
function msgTrabajo(t,tipo){
 var p=propiedad(t.propId),cl=p?cliente(p.clienteId):null,s=servicio(t.servId);
 var base="Hola "+(cl?cl.nombre.split(" ")[0]:"")+", te escribimos de "+DB.negocio.nombre+". ";
 var det=(s?s.nombre:"Limpieza")+" en "+(p?p.nombre:"")+" el "+fmtFecha(t.fecha)+" a las "+fmtHora(t.hora)+".";
 if(tipo==="confirmacion")return base+"Quedó programada: "+det+" Total "+fmtMoney(t.precio)+
  ". Si necesitas cambiarla, avísanos por aquí.";
 if(tipo==="terminado")return base+"Ya terminamos: "+det+" Tareas hechas: "+tareasHechas(t)+"/"+
  (t.checklist||[]).length+(minutosReales(t)!=null?". Tiempo real: "+fmtDur(minutosReales(t)):"")+
  (saldo(t)>0?". Saldo pendiente: "+fmtMoney(saldo(t))+".":". Quedó pagado completo. ¡Gracias!");
 return base+"Sobre "+det+" El total fue "+fmtMoney(t.precio)+
  (pagado(t)?", ya recibimos "+fmtMoney(pagado(t)):"")+" y el saldo es "+fmtMoney(Math.max(0,saldo(t)))+
  ". ¿Nos ayudas con el pago? ¡Gracias!";
}
function vistaTrabajoForm(){
 var t=P.id?porId(DB.trabajos,P.id):null;
 if(!t&&(!DB.propiedades.filter(function(p){return p.activo;}).length||
        !DB.servicios.filter(function(s){return s.activo;}).length))
  return volver("hoy","Hoy")+"<h2>Antes del primer trabajo</h2>"+
   vacio("Falta una propiedad activa o un servicio activo",
    "Con eso la app arma el checklist, el precio y el semáforo sola.",
    '<div class="stack"><button class="btn coral" data-act="nueva-propiedad">Crear propiedad</button>'+
    '<button class="btn sec" data-act="nuevo-servicio">Crear servicio</button></div>');
 var clave="trabajo-"+(t?t.id:"nuevo");
 var v=conBorrador(clave,t?{propId:t.propId,servId:t.servId,fecha:t.fecha,hora:t.hora,dur:t.dur,
   precio:moneyInput(t.precio),personas:t.personas,notas:t.notas,registro:"programar"}:
  {propId:P.propId||"",servId:"",fecha:P.fecha||hoyISO(),hora:"",dur:"",precio:"",personas:[],
   notas:"",registro:"",recurrencia:"unica",cadaDias:"",veces:"8",zonas:[]});
 var p=v.propId?propiedad(v.propId):null,s=v.servId?servicio(v.servId):null;
 var dur=v.dur||(s?s.dur:"");
 var precio=v.precio||(p&&p.precio?moneyInput(p.precio):s?moneyInput(s.precio):"");
 var sug=(!t&&p&&esFecha(v.fecha))?sugerirPersona(v.fecha,v.hora,+dur||120,p.id):null;
 var props=DB.propiedades.filter(function(x){return x.activo||(t&&x.id===t.propId);});
 var servs=DB.servicios.filter(function(x){return x.activo||(t&&x.id===t.servId);});
 return '<div class="formwrap">'+volver(t?"ruta":"hoy",t?"Ruta":"Hoy")+
 "<h2>"+(t?"Editar trabajo":"Nuevo trabajo")+"</h2>"+
 (t&&t.serieId?'<p class="note small">Este trabajo es una ocurrencia de una serie recurrente. Lo que cambies aquí afecta <strong>solo esta fecha</strong>; la serie sigue igual.</p>':"")+
 avisoBorrador(v)+
 '<form data-form="trabajo" data-draft="'+clave+'" data-id="'+(t?t.id:"")+'" novalidate>'+
 (t?"":selector("¿Qué registras?","registro",v.registro,
   [["","Elige…"],["programar","Programar un trabajo que viene"],["ya-hecho","Registrar un trabajo que ya se hizo"]],
   {hint:"Al programar no aceptamos horas que ya pasaron. Lo ya hecho se guarda como terminado, sin inventar tiempos.",rerender:true}))+
 selector("Propiedad","propId",v.propId,[["","Elige la propiedad…"]].concat(
  props.map(function(x){return [x.id,x.nombre+(x.zona?" · "+x.zona:"")];})),{rerender:true})+
 selector("Servicio","servId",v.servId,[["","Elige el servicio…"]].concat(
  servs.map(function(x){return [x.id,x.nombre+" · "+fmtDur(x.dur)+" · "+fmtMoney(x.precio)];})),{rerender:true})+
 '<div class="campos-2 fecha-hora"><div>'+campo("Fecha","fecha",v.fecha,{type:"date",rerender:true})+"</div><div>"+
 campo("Hora","hora",v.hora,{type:"time"})+"</div></div>"+
 '<div class="campos-2"><div>'+campo("Duración (minutos)","dur",dur,{type:"number",min:10,max:1440,step:5,mode:"numeric"})+"</div><div>"+
 campo("Precio de este trabajo (USD)","precio",precio,{mode:"decimal",ph:"25,00",cls:"money",
  hint:"Sugerido de la propiedad o el servicio; queda congelado al guardar."})+"</div></div>"+
 (!t&&p?'<fieldset><legend>Zonas de esta limpieza</legend>'+
   ((p.zonas||[]).length?checks("zonas",p.zonas.map(function(z){var e=estadoZona(z);
      return [z.id,z.nombre+" — "+e.palabra+" ("+e.detalle+")"];}),comoLista(v.zonas)):
    '<p class="warnbox">Esta propiedad no tiene zonas. El trabajo se puede crear, pero el semáforo no se actualizará.</p>')+
   "</fieldset>":"")+
 '<fieldset><legend>Quién va</legend>'+
 (sug?'<p class="note small"><strong>Rotación sugerida: '+esc(sug.persona.nombre)+"</strong> — trabaja ese día, sin choque y con menos carga esta semana ("+
   sug.carga+" trabajo"+(sug.carga===1?"":"s")+'). Tú decides: nada se asigna solo. '+
   '<button class="btn sec auto" type="button" data-act="usar-sugerencia" data-id="'+sug.persona.id+'">Usar sugerencia</button></p>':"")+
 (DB.equipo.filter(function(x){return x.activo;}).length?
  checks("personas",DB.equipo.filter(function(x){return x.activo||comoLista(v.personas).indexOf(x.id)>=0;})
   .map(function(x){return [x.id,x.nombre+(x.rol?" · "+x.rol:"")+
    (esFecha(v.fecha)&&x.dias.indexOf(diaSemana(v.fecha))<0?" (no trabaja ese día)":"")];}),comoLista(v.personas))+
  '<p class="muted small">Si no marcas a nadie, queda «Sin asignar» y Hoy te lo recuerda.</p>':
  '<p class="warnbox">Todavía no hay equipo activo. El trabajo quedará sin asignar.</p>')+
 "</fieldset>"+
 (!t&&v.registro!=="ya-hecho"?'<fieldset><legend>¿Se repite?</legend>'+
  selector("Repetición","recurrencia",v.recurrencia,
   [["unica","Una sola vez"],["semanal","Cada semana"],["quincenal","Cada 15 días"],["cada","Cada N días…"]],{rerender:true})+
  (v.recurrencia==="cada"?campo("Cada cuántos días","cadaDias",v.cadaDias,{type:"number",min:1,max:365,mode:"numeric"}):"")+
  (v.recurrencia&&v.recurrencia!=="unica"?
   campo("Cuántas veces en total","veces",v.veces,{type:"number",min:2,max:52,mode:"numeric",
    hint:"Se generan todas las ocurrencias ahora. Cancelar o editar una no rompe la serie."}):"")+
  "</fieldset>":"")+
 area("Notas","notas",v.notas,"Llaves, prioridad, qué cuidar…")+
 '<div class="stack"><button class="btn coral huge" type="submit">'+
 (t?"Guardar cambios":v.registro==="ya-hecho"?"Guardar trabajo ya hecho":"Programar trabajo")+"</button></div></form></div>";
}
function vistaTrabajo(){
 var t=porId(DB.trabajos,P.id);if(!t)return vistaRuta();
 var p=propiedad(t.propId),cl=p?cliente(p.clienteId):null,s=servicio(t.servId);
 var x=t.tiempos||{},real=minutosReales(t);
 var acciones=[];
 if(t.estado==="programado")acciones.push(["confirmar-trabajo","Marcar confirmado","sec"]);
 if(t.estado==="programado"||t.estado==="confirmado")acciones.push(["iniciar","Iniciar limpieza","coral"]);
 if(t.estado==="en-curso"){acciones.push(["pausar","Pausar","sec"],["terminar","Terminar limpieza","coral"]);}
 if(t.estado==="pausado"){acciones.push(["reanudar","Reanudar","coral"],["terminar","Terminar limpieza","sec"]);}
 return volver("ruta","Ruta")+"<h2>"+esc(p?p.nombre:"Trabajo")+"</h2>"+
 '<p class="lead">'+esc(fmtFecha(t.fecha))+" · "+fmtHora(t.hora)+" · "+esc(s?s.nombre:"")+" "+tagEstado(t.estado)+"</p>"+
 (t.serieId?'<p class="note small">Parte de una serie recurrente (cada '+t.paso+' días). Editar o cancelar esta fecha no rompe las demás.</p>':"")+
 '<div class="cols"><section>'+
 '<div class="card"><div class="kv"><span class="k">Responsable</span><span class="v">'+esc(nombresPersonas(t))+"</span></div>"+
 '<div class="kv"><span class="k">Dirección</span><span class="v">'+esc(p?[p.zona,p.direccion].filter(Boolean).join(" · ")||"—":"—")+"</span></div>"+
 '<div class="kv"><span class="k">Duración estimada</span><span class="v">'+fmtDur(t.dur)+"</span></div>"+
 '<div class="kv"><span class="k">Tiempo real</span><span class="v'+(real!=null?" big":"")+'">'+
 (real!=null?fmtDur(real)+(t.estado==="en-curso"?" y contando":t.estado==="pausado"?" (en pausa)":""):
  t.estado==="terminado"?"No registrado":"Todavía no empieza")+"</span></div>"+
 (x.inicio?'<div class="kv"><span class="k">Inicio real</span><span class="v">'+
   esc(new Date(x.inicio).toLocaleString("es-EC"))+"</span></div>":"")+
 (x.fin?'<div class="kv"><span class="k">Fin real</span><span class="v">'+
   esc(new Date(x.fin).toLocaleString("es-EC"))+"</span></div>":"")+
 '<div class="kv"><span class="k">Precio (congelado)</span><span class="v">'+fmtMoney(t.precio)+"</span></div>"+
 '<div class="kv"><span class="k">Cobrado</span><span class="v">'+fmtMoney(pagado(t))+"</span></div>"+
 '<div class="kv"><span class="k">Saldo</span><span class="v big">'+fmtMoney(Math.max(0,saldo(t)))+"</span></div>"+
 (p&&p.acceso?'<p><strong>Acceso:</strong><br>'+esc(p.acceso)+"</p>":"")+
 (t.notas?'<p><strong>Notas:</strong><br>'+esc(t.notas)+"</p>":"")+"</div>"+
 (acciones.length?'<div class="stack">'+acciones.map(function(a){
   return '<button class="btn '+a[2]+' huge" data-act="'+a[0]+'" data-id="'+t.id+'">'+a[1]+"</button>";}).join("")+"</div>":"")+
 "<h3>Lista de verificación ("+tareasHechas(t)+"/"+(t.checklist||[]).length+")</h3>"+
 (["programado","confirmado"].indexOf(t.estado)>=0?
  '<p class="note small" id="checklist-ayuda">La lista se marca cuando inicies la limpieza.'+
  (tareasHechas(t)?" Las marcas que ya tenía se conservan, sin perder trabajo.":"")+"</p>":
  ["cancelado","no-se-pudo"].indexOf(t.estado)>=0?
  '<p class="note small" id="checklist-ayuda">Este trabajo no se hizo; la lista queda solo como registro.</p>':"")+
 ((t.checklist||[]).length?'<div class="checklist">'+t.checklist.map(function(c){
   var bloqueada=["en-curso","pausado","terminado"].indexOf(t.estado)<0;
   return '<button class="task'+(c.hecha?" hecha":"")+'" data-act="toggle-tarea" data-id="'+t.id+'" data-z="'+c.id+
    '" aria-pressed="'+!!c.hecha+'"'+(bloqueada?' disabled aria-describedby="checklist-ayuda"':"")+
    '><span class="box" aria-hidden="true">'+(c.hecha?"✓":"")+
    '</span><span class="tx">'+esc(c.texto)+"</span>"+
    (c.zonaId?'<span class="tag teal">zona</span>':"")+"</button>";}).join("")+"</div>"+
  '<p class="muted small">Al terminar, solo las zonas marcadas actualizan el semáforo. Lo no marcado no se da por hecho.</p>':
  '<p class="muted">Este trabajo no tiene tareas.</p>')+
 "<h3>Fotos de evidencia</h3>"+
 '<p class="muted small">Se guardan solo en este dispositivo, comprimidas. Máximo '+MAX_FOTOS+" por trabajo.</p>"+
 ((t.fotos||[]).length?'<div class="fotos">'+t.fotos.map(function(fo){
   return '<div class="foto"><img src="'+fo.data+'" alt="Foto de evidencia"><p class="d">'+
    esc(new Date(fo.ts).toLocaleString("es-EC"))+'</p><button class="btn danger" data-act="borrar-foto" data-id="'+
    t.id+'" data-z="'+fo.id+'">Borrar</button></div>';}).join("")+"</div>":"")+
 ((t.fotos||[]).length<MAX_FOTOS?
  '<label for="foto-input">Agregar foto (cámara o galería)</label>'+
  '<input id="foto-input" type="file" accept="image/*" capture="environment" data-change="foto" data-id="'+t.id+'">'+
  '<p class="ferr" id="err-foto" hidden></p>':
  '<p class="warnbox">Llegaste al máximo de '+MAX_FOTOS+' fotos en este trabajo. Borra una si necesitas otra.</p>')+
 "</section><section>"+
 "<h3>Novedades y daños</h3>"+
 ((t.novedades||[]).length?t.novedades.map(function(n){
   return '<div class="card"><p style="margin:0">'+esc(n.texto)+' <span class="tag '+
    (n.estado==="abierta"?"bad":"ok")+'">'+(n.estado==="abierta"?"Abierta":"Resuelta")+"</span></p>"+
    (n.estado==="abierta"?'<button class="btn sec" data-act="novedad-resolver" data-id="'+t.id+'" data-z="'+n.id+'">Marcar resuelta</button>':"")+
    "</div>";}).join(""):'<p class="muted">Sin novedades.</p>')+
 '<form data-form="novedad" data-id="'+t.id+'" novalidate>'+
 campo("Reportar novedad o daño","novedad","",{ph:"Ej.: Mancha en el sofá, foco quemado",maxlen:500})+
 '<button class="btn sec" type="submit">Agregar novedad</button></form>'+
 "<h3>Insumos faltantes</h3>"+
 ((t.insumos||[]).length?t.insumos.map(function(n){
   return '<div class="card"><p style="margin:0">'+esc(n.texto)+' <span class="tag '+
    (n.estado==="falta"?"warn":"ok")+'">'+(n.estado==="falta"?"Falta":"Listo")+"</span></p>"+
    (n.estado==="falta"?'<button class="btn sec" data-act="insumo-listo" data-id="'+t.id+'" data-z="'+n.id+'">Ya está listo</button>':"")+
    "</div>";}).join(""):'<p class="muted">Nada faltante.</p>')+
 '<form data-form="insumo" data-id="'+t.id+'" novalidate>'+
 campo("Anotar insumo que falta","insumo","",{ph:"Ej.: Papel higiénico, cloro",maxlen:300})+
 '<button class="btn sec" type="submit">Agregar insumo</button></form>'+
 "<h3>Cobros</h3>"+
 ((t.pagos||[]).length?'<div class="card">'+t.pagos.map(function(pg){
   return '<div class="kv"><span class="k">'+esc(fmtFechaCorta(pg.fecha||t.fecha))+" · "+esc(pg.metodo)+
    (pg.ref?" · "+esc(pg.ref):"")+'</span><span class="v">'+fmtMoney(pg.monto)+"</span></div>";}).join("")+"</div>":
  '<p class="muted">Sin cobros todavía.</p>')+
 '<div class="stack">'+
 (saldo(t)>0&&trabajoVivo(t)?'<button class="btn coral" data-act="cobrar" data-id="'+t.id+'">Registrar cobro</button>':"")+
 '<button class="btn sec" data-act="comprobante" data-id="'+t.id+'">Comprobante interno</button></div>'+
 "<h3>WhatsApp</h3>"+
 (cl&&cl.tel?'<div class="stack">'+botonWA(cl.tel,msgTrabajo(t,"confirmacion"),"Confirmación al cliente")+
   botonWA(cl.tel,msgTrabajo(t,"terminado"),"Avisar terminado")+
   (saldo(t)>0?botonWA(cl.tel,msgTrabajo(t,"cobro"),"Pedir el saldo"):"")+"</div>":
  '<p class="warnbox">El cliente no tiene WhatsApp válido guardado; por eso no hay botones.</p>')+
 (t.personas||[]).map(function(id){var per=persona(id);
   return per&&per.tel?'<div class="stack">'+botonWA(per.tel,
    "Hola "+per.nombre.split(" ")[0]+", tu trabajo de "+DB.negocio.nombre+": "+(s?s.nombre:"limpieza")+
    " en "+(p?p.nombre:"")+" ("+(p?[p.zona,p.direccion].filter(Boolean).join(", "):"")+") el "+
    fmtFecha(t.fecha)+" a las "+fmtHora(t.hora)+". Duración estimada "+fmtDur(t.dur)+".",
    "Mandar trabajo a "+per.nombre.split(" ")[0])+"</div>":"";}).join("")+
 '<div class="stack"><button class="btn sec" data-act="editar-trabajo" data-id="'+t.id+'">Editar este trabajo</button>'+
 (t.serieId?'<button class="btn sec" data-act="extender-serie" data-id="'+t.id+'">Generar 4 ocurrencias más</button>':"")+
 (["programado","confirmado"].indexOf(t.estado)>=0?
  '<button class="btn danger" data-act="no-se-pudo" data-id="'+t.id+'">No se pudo hacer</button>'+
  '<button class="btn danger" data-act="cancelar-trabajo" data-id="'+t.id+'">Cancelar '+(t.serieId?"solo esta fecha":"trabajo")+"</button>":"")+
 "</div></section></div>";
}
function vistaCobroForm(){
 var t=porId(DB.trabajos,P.id);if(!t)return vistaRuta();
 var clave="cobro-"+t.id;
 var v=conBorrador(clave,{monto:"",metodo:"",ref:""});
 return '<div class="formwrap">'+botonRegreso('<button class="back" data-act="trabajo" data-id="'+t.id+'">‹ Trabajo</button>')+
 '<h2>Registrar cobro</h2><p class="lead">'+esc((propiedad(t.propId)||{}).nombre||"")+" · saldo "+
 fmtMoney(Math.max(0,saldo(t)))+" de "+fmtMoney(t.precio)+"</p>"+avisoBorrador(v)+
 '<form data-form="cobro" data-draft="'+clave+'" data-id="'+t.id+'" novalidate>'+
 campo("Monto que recibiste (USD)","monto",v.monto,{mode:"decimal",ph:"10,00",cls:"money",
  hint:"Parcial o total. No puede pasar del saldo; la app no inventa vueltos."})+
 selector("¿Cómo te pagaron?","metodo",v.metodo,[["","Elige el método…"]].concat(METODOS.map(function(m){return [m,m];})))+
 campo("Referencia (opcional)","ref",v.ref,{ph:"Ej.: transferencia 8841",maxlen:120})+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar cobro</button></div></form></div>';
}
function textoComprobante(t){
 var p=propiedad(t.propId),cl=p?cliente(p.clienteId):null,s=servicio(t.servId);
 return DB.negocio.nombre+" — Comprobante interno (no es factura del SRI)\n"+
  "Cliente: "+(cl?cl.nombre:"")+"\nPropiedad: "+(p?p.nombre:"")+"\nServicio: "+(s?s.nombre:"")+
  "\nFecha: "+fmtFecha(t.fecha)+" "+fmtHora(t.hora)+"\nTotal: "+fmtMoney(t.precio)+
  "\nPagado: "+fmtMoney(pagado(t))+"\nSaldo: "+fmtMoney(Math.max(0,saldo(t)));
}
function vistaComprobante(){
 var t=porId(DB.trabajos,P.id);if(!t)return vistaRuta();
 var p=propiedad(t.propId),cl=p?cliente(p.clienteId):null,s=servicio(t.servId);
 return '<div class="formwrap">'+botonRegreso('<button class="back noprint" data-act="trabajo" data-id="'+t.id+'">‹ Trabajo</button>')+
 '<div class="receipt"><div class="rhead">'+logoSVG()+'<div class="neg">'+esc(DB.negocio.nombre)+"</div>"+
 '<p class="muted small">Comprobante interno de limpieza · CasaLimpia, PixelAndina'+
 (DB.negocio.wa?" · "+fmtPhone(DB.negocio.wa):"")+"</p></div>"+
 '<div class="kv"><span class="k">Cliente</span><span class="v">'+esc(cl?cl.nombre:"—")+"</span></div>"+
 '<div class="kv"><span class="k">Propiedad</span><span class="v">'+esc(p?p.nombre:"—")+"</span></div>"+
 '<div class="kv"><span class="k">Servicio</span><span class="v">'+esc(s?s.nombre:"—")+"</span></div>"+
 '<div class="kv"><span class="k">Fecha</span><span class="v">'+esc(fmtFecha(t.fecha))+" · "+fmtHora(t.hora)+"</span></div>"+
 '<div class="kv"><span class="k">Estado</span><span class="v">'+esc(ESTADOS[t.estado])+"</span></div>"+
 '<div class="kv"><span class="k">Tareas hechas</span><span class="v">'+tareasHechas(t)+"/"+(t.checklist||[]).length+"</span></div>"+
 (minutosReales(t)!=null?'<div class="kv"><span class="k">Tiempo real</span><span class="v">'+fmtDur(minutosReales(t))+"</span></div>":"")+
 '<div class="kv"><span class="k">Total</span><span class="v">'+fmtMoney(t.precio)+"</span></div>"+
 (t.pagos||[]).map(function(pg){return '<div class="kv"><span class="k">Cobro '+esc(fmtFechaCorta(pg.fecha||t.fecha))+
   " · "+esc(pg.metodo)+'</span><span class="v">'+fmtMoney(pg.monto)+"</span></div>";}).join("")+
 '<div class="kv"><span class="k">Pagado</span><span class="v">'+fmtMoney(pagado(t))+"</span></div>"+
 '<div class="saldo"><span class="muted">'+(saldo(t)>0?"Saldo pendiente":"Saldo · pagado completo")+
 '</span><div class="num">'+fmtMoney(Math.max(0,saldo(t)))+"</div></div>"+
 '<p class="warnbox">Este comprobante es interno, para tu control y el de tu cliente. <strong>No es factura del SRI</strong> ni la reemplaza.</p></div>'+
 '<div class="stack noprint"><button class="btn coral" data-act="imprimir">Imprimir o guardar PDF</button>'+
 (cl&&cl.tel?botonWA(cl.tel,textoComprobante(t),"Enviar por WhatsApp al cliente"):"")+
 "</div></div>";
}

/* ---------- reportes y más ---------- */
function rangoPeriodo(){
 var f=hoyISO();
 if(F.periodo==="30")return [sumaDias(f,-29),f,"Últimos 30 días"];
 if(F.periodo==="mes"){var d=parseFecha(f);
  return [fechaISO(new Date(d.getFullYear(),d.getMonth(),1)),
   fechaISO(new Date(d.getFullYear(),d.getMonth()+1,0)),"Este mes"];}
 if(F.periodo==="prox")return [f,sumaDias(f,13),"Próximos 14 días"];
 return [sumaDias(f,-6),f,"Últimos 7 días"];
}
function barras(filas,valor,etiqueta,cls){
 if(!filas.length)return '<p class="muted">Sin datos en el periodo.</p>';
 var max=Math.max.apply(null,filas.map(valor).concat([1]));
 return filas.map(function(x){
  return '<div class="bar-row"><span class="lbl">'+esc(x.nombre)+'</span><span class="bar '+(cls||"")+
   '"><i style="width:'+Math.max(2,Math.round(valor(x)/max*100))+'%"></i></span><span class="v">'+
   esc(etiqueta(x))+"</span></div>";}).join("");
}
function vistaReportes(){
 var r0=rangoPeriodo(),r=reporte(r0[0],r0[1]);
 return '<h2>Reportes</h2><p class="lead">'+r0[2]+" · "+esc(fmtFechaCorta(r0[0]))+" a "+esc(fmtFechaCorta(r0[1]))+
 ". Cada barra lleva su cifra al lado.</p>"+
 '<div class="chips" role="group" aria-label="Periodo">'+
 [["7","7 días"],["30","30 días"],["mes","Este mes"],["prox","Próximos 14"]].map(function(c){
  return '<button class="chip" data-act="periodo" data-id="'+c[0]+'" aria-pressed="'+(F.periodo===c[0])+'">'+c[1]+"</button>";}).join("")+"</div>"+
 '<div class="kpis">'+
 '<div class="kpi"><span class="lbl">Trabajos</span><div class="num">'+r.total+'</div><span class="det">'+r.terminados+" terminados</span></div>"+
 '<div class="kpi coral"><span class="lbl">Esperado</span><div class="num">'+fmtMoney(r.esperado)+'</div><span class="det">Ticket promedio '+fmtMoney(r.ticket)+"</span></div>"+
 '<div class="kpi blue"><span class="lbl">Cobrado</span><div class="num">'+fmtMoney(r.cobrado)+'</div><span class="det">Pendiente '+fmtMoney(r.pendiente)+"</span></div>"+
 '<div class="kpi amber"><span class="lbl">Zonas vencidas hoy</span><div class="num">'+r.zonasVencidas+'</div><span class="det">'+r.novedadesAbiertas+" novedades abiertas en el periodo</span></div></div>"+
 '<div class="cols-eq"><section><h3>Trabajos por estado</h3><div class="card">'+
 barras(r.porEstado.filter(function(x){return x.n;}).map(function(x){
   return {nombre:ESTADOS[x.estado],n:x.n};}),function(x){return x.n;},function(x){return x.n+(x.n===1?" trabajo":" trabajos");})+"</div>"+
 "<h3>Puntualidad y tiempos</h3><div class=\"card\">"+
 (r.conInicio?'<div class="kv"><span class="k">Empezaron a tiempo (10 min de gracia)</span><span class="v">'+
   r.puntuales+" de "+r.conInicio+" ("+Math.round(r.puntuales/r.conInicio*100)+"%)</span></div>":
  '<p class="muted">Todavía no hay inicios reales registrados en el periodo.</p>')+
 (r.durReal!=null?'<div class="kv"><span class="k">Duración real promedio</span><span class="v">'+fmtDur(r.durReal)+"</span></div>"+
   '<div class="kv"><span class="k">Duración estimada promedio</span><span class="v">'+fmtDur(r.durEst)+"</span></div>"+
   '<p class="muted small">Sobre '+r.nTiempos+" trabajos con inicio y fin reales. Lo registrado como «ya hecho» no inventa tiempos y no entra aquí.</p>":"")+
 '<div class="kv"><span class="k">Novedades reportadas</span><span class="v">'+r.novedades+" ("+r.novedadesAbiertas+" abiertas)</span></div></div>"+
 "</section><section><h3>Ingresos por propiedad</h3><div class=\"card\">"+
 barras(r.porPropiedad,function(x){return x.total;},function(x){return fmtMoney(x.total)+" · "+x.n;})+"</div>"+
 "<h3>Por servicio</h3><div class=\"card\">"+
 barras(r.porServicio,function(x){return x.total;},function(x){return fmtMoney(x.total)+" · "+x.n;},"coral")+"</div>"+
 "<h3>Equipo con puntos</h3><div class=\"card\">"+
 barras(r.equipo,function(x){return x.puntos;},function(x){return x.puntos+" pts · "+x.trabajos+" trab.";})+"</div>"+
 "</section></div>"+
 '<div class="stack"><button class="btn sec" data-act="csv" data-id="reporte">Descargar este reporte (CSV)</button>'+
 '<button class="btn sec" data-act="csv" data-id="trabajos">Descargar trabajos (CSV)</button></div>';
}
function vistaMas(){
 var items=[
  ["clientes","Clientes",DB.clientes.length+" clientes y sus saldos","clientes"],
  ["escoba","Equipo y puntos",DB.equipo.length+" personas · ranking y rotación","equipo"],
  ["spray","Servicios",DB.servicios.length+" servicios con checklist plantilla","servicios"],
  ["historial","Historial de movimientos","Quién cambió qué en este dispositivo","historial"],
  ["respaldo","Respaldo y exportaciones","JSON validado y CSV para Excel","respaldo"],
  ["ajustes","Ajustes del negocio","Traslado, WhatsApp y precio","ajustes"],
  ["ayuda","Ayuda","Preguntas reales y soporte PixelAndina","ayuda"]];
 return '<h2>Más</h2><p class="lead">'+esc(DB.negocio.nombre)+" · "+esc(DB.negocio.tipo)+"</p>"+
 '<div class="menu">'+items.map(function(i){
  return '<button class="item" data-act="ir" data-v="'+i[3]+'">'+icono(i[0])+
   '<span class="grow"><span class="t">'+i[1]+'</span><br><span class="d">'+esc(i[2])+
   '</span></span><span class="chev">›</span></button>';}).join("")+"</div>"+
 '<p class="note"><strong>Precio:</strong> '+PRECIO+'. Sin paywall en esta versión.</p>'+
 '<p class="muted small">CasaLimpia '+VERSION+" ("+BUILD+") · PixelAndina. "+avisoLocal()+"</p>";
}
function vistaHistorial(){
 var filas=DB.audit.filter(function(a){return coincide(F.qHist,a.tipo+" "+a.detalle);});
 return volver("mas","Más")+'<h2>Historial de movimientos</h2>'+
 '<p class="lead">Trabajos, cobros, cancelaciones y cambios importantes de este dispositivo.</p>'+
 buscador("qHist","Buscar en el historial…")+
 (filas.length?'<div class="list">'+filas.slice(0,200).map(function(a){
   return '<div class="item"><span class="grow"><span class="t">'+esc(a.tipo)+'</span><br><span class="d">'+
    esc(a.detalle)+"<br>"+esc(new Date(a.ts).toLocaleString("es-EC"))+"</span></span></div>";}).join("")+"</div>":
  vacio("Sin movimientos con esa búsqueda","Cuando programes, cobres o canceles, quedará anotado aquí."));
}
function vistaAjustes(){
 var n=DB.negocio;
 var v=conBorrador("ajustes",{nombre:n.nombre,tipo:n.tipo,ciudad:n.ciudad||"",
  wa:n.wa?fmtPhone(n.wa):"",traslado:n.traslado});
 return '<div class="formwrap">'+volver("mas","Más")+'<h2>Ajustes del negocio</h2>'+avisoBorrador(v)+
 '<form data-form="ajustes" data-draft="ajustes" novalidate>'+
 campo("Nombre del negocio","nombre",v.nombre,{maxlen:120})+
 selector("¿Qué eres?","tipo",v.tipo,[["","Elige una opción…"]].concat(TIPOS_NEGOCIO.map(function(r){return [r,r];})))+
 campo("Ciudad","ciudad",v.ciudad,{maxlen:80})+
 campo("WhatsApp del negocio (opcional)","wa",v.wa,{type:"tel",mode:"tel",ph:"099 123 4567"})+
 campo("Tiempo de traslado entre trabajos (minutos)","traslado",v.traslado,
  {type:"number",min:0,max:240,step:5,mode:"numeric",hint:"Colchón que la app exige entre dos trabajos de la misma persona."})+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar ajustes</button></div></form>'+
 '<div class="card"><h3 style="margin-top:0">Precio y límites, claros</h3>'+
 '<p class="price" style="font-size:24px">'+PRECIO+"</p>"+
 "<p>"+avisoLocal()+" Si cambias de teléfono, lleva tus datos con el respaldo JSON de Más → Respaldo. "+
 "El comprobante es interno: no es factura del SRI.</p>"+
 '<p class="muted small">Versión '+VERSION+" ("+BUILD+") · CasaLimpia, PixelAndina.</p></div></div>";
}
function vistaAyuda(){
 var qs=[
  ["¿Cómo funciona el semáforo de zonas?","Cada zona tiene cada cuántos días toca y cuándo fue su última limpieza. El semáforo siempre dice la palabra y los días: «Cocina — Toca hoy — hace 6 días». Al terminar un trabajo solo se actualizan las zonas que marcaste en el checklist; lo no marcado no se da por hecho."],
  ["¿La app manda WhatsApp sola?","No. Cada botón abre WhatsApp con el mensaje ya escrito para que lo revises y lo envíes tú. Sin un número ecuatoriano válido guardado, el botón ni aparece."],
  ["¿Sirve para dos teléfonos a la vez?","Esta versión guarda todo solo en este dispositivo: no sincroniza entre teléfonos. Úsala en el teléfono que manda la ruta, y manda a cada persona su trabajo por WhatsApp. Para cambiar de equipo usa el respaldo JSON."],
  ["¿Dónde quedan las fotos de evidencia?","Solo aquí, comprimidas para no llenar el teléfono, máximo "+MAX_FOTOS+" por trabajo. No se suben a ningún servidor. Si borras los datos del navegador sin respaldo, se van: descarga tu respaldo seguido."],
  ["¿Qué pasa si cancelo una fecha de un trabajo recurrente?","Solo se cancela esa fecha. La serie sigue viva, y desde cualquier ocurrencia puedes generar 4 fechas más cuando se acerque el final."],
  ["¿Por qué no me deja programar una hora que ya pasó?","Porque sería un dato falso. Si el trabajo ya se hizo, elige «Registrar un trabajo que ya se hizo»: queda terminado, sin inventar hora de inicio ni duración real."],
  ["¿Cómo se calculan los puntos del equipo?","10 puntos por trabajo terminado + 1 por tarea marcada, para cada persona asignada. La rotación sugerida mira quién trabaja ese día, no tiene choque y lleva menos carga en la semana; la decisión final es tuya."],
  ["¿El comprobante reemplaza la factura?","No. Es un comprobante interno de control y lo dice en el papel: no es factura del SRI. Tu facturación sigue por tu canal de siempre."],
  ["¿Cuánto cuesta CasaLimpia?","Precio claro: "+PRECIO+". Esta versión no tiene paywall ni cobros sorpresa."]];
 return '<div class="formwrap">'+volver("mas","Más")+'<h2>Ayuda</h2>'+
 '<p class="lead">'+avisoLocal()+"</p>"+
 '<p class="note"><strong>Precio claro:</strong> '+PRECIO+'.</p>'+
 qs.map(function(q){return "<details><summary>"+esc(q[0])+"</summary><p>"+esc(q[1])+"</p></details>";}).join("")+
 '<div class="stack">'+botonWA(SOPORTE_WA,"Hola PixelAndina, necesito ayuda con CasaLimpia.","Soporte PixelAndina por WhatsApp")+"</div>"+
 '<p class="muted small">CasaLimpia '+VERSION+" ("+BUILD+") · PixelAndina.</p></div>";
}
function vistaRespaldo(){
 return '<div class="formwrap">'+volver("mas","Más")+'<h2>Respaldo y exportaciones</h2>'+
 '<p class="lead">Tus datos viven en este dispositivo. El respaldo JSON es tu copia para cambiar de teléfono o recuperarte; guárdalo donde no se pierda.</p>'+
 '<div class="card"><h3 style="margin-top:0">Respaldo completo (JSON)</h3>'+
 '<p class="muted small">Incluye clientes, propiedades, zonas, equipo, trabajos, fotos, cobros e historial.</p>'+
 '<div class="stack"><button class="btn coral" data-act="exportar-json">Descargar respaldo</button></div>'+
 '<label for="import-file">Restaurar un respaldo</label>'+
 '<input id="import-file" type="file" accept="application/json,.json" data-change="importar">'+
 '<div id="import-preview"></div></div>'+
 '<div class="card"><h3 style="margin-top:0">Hojas para Excel (CSV)</h3>'+
 '<div class="stack"><button class="btn sec" data-act="csv" data-id="trabajos">Trabajos (CSV)</button>'+
 '<button class="btn sec" data-act="csv" data-id="propiedades">Propiedades y zonas (CSV)</button>'+
 '<button class="btn sec" data-act="csv" data-id="clientes">Clientes (CSV)</button>'+
 '<button class="btn sec" data-act="csv" data-id="reporte">Reporte del periodo (CSV)</button></div></div></div>';
}
function vistaConfirmar(){
 return '<div class="formwrap"><h2>'+esc(P.titulo||"¿Seguro?")+"</h2>"+
 '<p class="warnbox">'+esc(P.texto||"")+"</p>"+
 '<div class="stack"><button class="btn danger-solid huge" data-act="confirmar-si">'+esc(P.boton||"Sí, continuar")+"</button>"+
 '<button class="btn sec huge" data-act="confirmar-no">No, volver</button></div></div>';
}

/* ---------- ejemplo ficticio (sin teléfonos) ---------- */
function crearChecklist(p,s,zonaIds){
 var out=(zonaIds||[]).map(function(id){var z=porId(p.zonas,id);
  return z?{id:uid(),zonaId:z.id,texto:"Zona limpia: "+z.nombre,hecha:false}:null;}).filter(Boolean);
 (s?s.tareas:[]).forEach(function(t){out.push({id:uid(),zonaId:"",texto:t,hecha:false});});
 return out;
}
function cargarEjemplo(){
 var f=hoyISO();
 function id(n){return "ej-"+n;}
 function zona(n,nombre,frec,hace){return {id:id(n),nombre:nombre,frec:frec,
  ultima:hace==null?"":sumaDias(f,-hace)};}
 DB={v:1,ejemplo:true,
 negocio:{nombre:"Limpieza Brisa (ejemplo)",tipo:"Empresa de limpieza",ciudad:"Guayaquil",
  wa:"",traslado:30},
 clientes:[
  {id:id("c1"),nombre:"María Fernanda López",tel:"",notas:"Anfitriona Airbnb. Paga por transferencia el mismo día."},
  {id:id("c2"),nombre:"Familia Andrade",tel:"",notas:"Dos perros tranquilos. Llaves en portería."},
  {id:id("c3"),nombre:"Administración Condominio Alborada",tel:"",notas:"Áreas comunes 3 veces por semana."},
  {id:id("c4"),nombre:"Estudio Contable Ríos",tel:"",notas:"Oficina: entrar después de las 18:00."}],
 propiedades:[
  {id:id("p1"),clienteId:id("c1"),nombre:"Depar Vista al Río 4B",tipo:"Airbnb / alquiler temporal",
   direccion:"Malecón 2000, torre B",zona:"Centro",acceso:"Caja de llaves junto a la puerta. Portería pide cédula.",
   precio:2500,activo:true,zonas:[zona("z1","Cocina",3,3),zona("z2","Baños",3,3),
    zona("z3","Dormitorios",3,2),zona("z4","Sala y comedor",3,2),zona("z5","Vidrios",30,38)]},
  {id:id("p2"),clienteId:id("c1"),nombre:"Suite Urdesa Norte",tipo:"Airbnb / alquiler temporal",
   direccion:"Víctor Emilio Estrada y Las Monjas",zona:"Urdesa",acceso:"Timbre 2. Dejar aire apagado.",
   precio:2000,activo:true,zonas:[zona("z6","Cocina",2,1),zona("z7","Baños",2,1),
    zona("z8","Dormitorios",2,4),zona("z9","Sala y comedor",2,1)]},
  {id:id("p3"),clienteId:id("c2"),nombre:"Casa Andrade",tipo:"Casa",
   direccion:"Ciudadela Los Ceibos, mz. 12",zona:"Ceibos",acceso:"Portería con lista. Perros en el patio.",
   precio:4500,activo:true,zonas:[zona("z10","Cocina",7,6),zona("z11","Baños",7,9),
    zona("z12","Dormitorios",7,6),zona("z13","Patio / terraza",14,null),zona("z14","Lavandería",7,6)]},
  {id:id("p4"),clienteId:id("c3"),nombre:"Condominio Alborada — áreas comunes",tipo:"Condominio / áreas comunes",
   direccion:"Alborada 6ta etapa",zona:"Alborada",acceso:"Garita principal. Cuarto de insumos junto a bombas.",
   precio:6000,activo:true,zonas:[zona("z15","Entrada y gradas",2,1),zona("z16","Baños",2,1),
    zona("z17","Patio / terraza",7,5)]},
  {id:id("p5"),clienteId:id("c4"),nombre:"Oficina Ríos",tipo:"Oficina",
   direccion:"Av. Francisco de Orellana, piso 7",zona:"Kennedy",acceso:"Tarjeta en recepción. No tocar escritorios con papeles.",
   precio:3500,activo:true,zonas:[zona("z18","Baños",3,2),zona("z19","Sala y comedor",3,2),
    zona("z20","Vidrios",30,12)]}],
 servicios:[
  {id:id("s1"),nombre:"Salida Airbnb completa",dur:120,precio:2500,activo:true,
   tareas:["Cambiar sábanas y toallas","Desinfectar baños","Limpiar cocina y mesones","Dejar la cama tendida","Revisar insumos (papel, jabón, café)","Foto final de cada ambiente"]},
  {id:id("s2"),nombre:"Limpieza regular",dur:180,precio:4000,activo:true,
   tareas:["Barrer y trapear pisos","Desinfectar baños","Limpiar cocina y mesones","Quitar polvo de superficies","Sacar basura y cambiar fundas"]},
  {id:id("s3"),nombre:"Limpieza profunda",dur:360,precio:9000,activo:true,
   tareas:["Limpiar vidrios y espejos","Desinfectar baños","Limpiar cocina y mesones","Aspirar alfombras y muebles","Limpiar electrodomésticos por fuera","Barrer y trapear pisos"]},
  {id:id("s4"),nombre:"Áreas comunes de condominio",dur:150,precio:6000,activo:true,
   tareas:["Barrer y trapear pisos","Desinfectar baños","Sacar basura y cambiar fundas","Limpiar vidrios y espejos"]}],
 equipo:[
  {id:id("e1"),nombre:"Rosa Chicaiza",rol:"Líder de equipo",tel:"",dias:[1,2,3,4,5,6],activo:true},
  {id:id("e2"),nombre:"Johanna Paredes",rol:"Limpieza",tel:"",dias:[1,2,3,4,5],activo:true},
  {id:id("e3"),nombre:"Luis Zambrano",rol:"Vidrios y profunda",tel:"",dias:[1,2,3,4,5,6],activo:true},
  {id:id("e4"),nombre:"Carmen Vega",rol:"Limpieza",tel:"",dias:[0,1,2,3,4,5,6],activo:true}],
 trabajos:[],audit:[]};
 function trab(n,prop,serv,fecha,hora,estado,personas,op){
  op=op||{};var p=propiedad(id(prop)),s=servicio(id(serv));
  var zonas=op.zonas||p.zonas.map(function(z){return z.id;});
  var cl=crearChecklist(p,s,zonas);
  if(op.hechas!=null)cl.forEach(function(c,i){c.hecha=i<op.hechas;});
  if(op.todas)cl.forEach(function(c){c.hecha=true;});
  var t={id:id(n),propId:p.id,servId:s.id,fecha:fecha,hora:hora,dur:op.dur||s.dur,
   precio:op.precio!=null?op.precio:p.precio,estado:estado,personas:personas.map(id),
   checklist:cl,tiempos:op.tiempos||{},fotos:[],novedades:op.novedades||[],
   insumos:op.insumos||[],pagos:op.pagos||[],notas:op.notas||"",
   serieId:op.serieId||"",paso:op.paso||0};
  DB.trabajos.push(t);return t;
 }
 var ahora=new Date();
 var iniCurso=new Date(ahora.getTime()-52*60000).toISOString();
 trab("t1","p1","s1",f,"10:00","en-curso",["e1","e2"],{hechas:5,
  tiempos:{inicio:iniCurso,pausaMs:0},notas:"Huésped entra a las 15:00.",
  novedades:[{id:id("n1"),texto:"Mancha en el sofá de la sala; foto pendiente para la anfitriona.",estado:"abierta",ts:iniCurso}],
  insumos:[{id:id("i1"),texto:"Papel higiénico (quedan 2 rollos)",estado:"falta"}]});
 trab("t2","p2","s1",f,"13:30","confirmado",["e4"],{notas:"Salida tardía confirmada."});
 trab("t3","p4","s4",f,"07:00","terminado",["e3","e4"],{todas:true,
  tiempos:{inicio:sumaDias(f,0)+"T07:05:00",fin:sumaDias(f,0)+"T09:20:00",pausaMs:0},
  pagos:[{id:id("g1"),monto:6000,metodo:"Transferencia",ref:"Ejemplo",fecha:f}]});
 trab("t4","p3","s2",sumaDias(f,1),"09:00","programado",[],{notas:"Baños vencidos: prioridad."});
 trab("t5","p5","s2",sumaDias(f,-1),"18:00","terminado",["e2"],{todas:true,
  tiempos:{inicio:sumaDias(f,-1)+"T18:02:00",fin:sumaDias(f,-1)+"T20:40:00",pausaMs:10*60000},
  pagos:[{id:id("g2"),monto:1500,metodo:"Transferencia",ref:"Abono ejemplo",fecha:sumaDias(f,-1)}]});
 trab("t6","p1","s1",sumaDias(f,-3),"11:00","terminado",["e1"],{todas:true,
  tiempos:{inicio:sumaDias(f,-3)+"T11:20:00",fin:sumaDias(f,-3)+"T13:05:00",pausaMs:0}});
 trab("t7","p3","s3",sumaDias(f,-8),"08:30","terminado",["e1","e3"],{todas:true,precio:9000,
  tiempos:{inicio:sumaDias(f,-8)+"T08:30:00",fin:sumaDias(f,-8)+"T14:10:00",pausaMs:30*60000},
  pagos:[{id:id("g3"),monto:9000,metodo:"Efectivo",ref:"",fecha:sumaDias(f,-8)}],
  novedades:[{id:id("n2"),texto:"Foco quemado en lavandería, ya cambiado.",estado:"resuelta",ts:sumaDias(f,-8)+"T10:00:00"}]});
 /* Serie semanal real: condominio cada 7 días, 6 ocurrencias futuras */
 fechasSerie(sumaDias(f,2),7,6).forEach(function(fecha,i){
  trab("ts"+i,"p4","s4",fecha,"07:00","programado",["e3","e4"],
   {serieId:id("serie1"),paso:7,notas:"Áreas comunes, visita semanal."});});
 auditar("Ejemplo","Se cargó el ejemplo ficticio Limpieza Brisa. Sin números reales.");
 guardar();
}

/* ---------- descargas y CSV ---------- */
function descargar(nombre,contenido,tipo){
 var a=document.createElement("a");
 a.href=URL.createObjectURL(new Blob([contenido],{type:tipo||"text/plain;charset=utf-8"}));
 a.download=nombre;document.body.appendChild(a);a.click();a.remove();
 setTimeout(function(){URL.revokeObjectURL(a.href);},4000);
}
function exportarCSV(tipo){
 var filas,nombre;
 if(tipo==="clientes"){
  filas=[["Cliente","WhatsApp","Propiedades","Saldo USD","Cobrado USD","Notas"]]
   .concat(DB.clientes.map(function(c){
    var ids=DB.propiedades.filter(function(p){return p.clienteId===c.id;}).map(function(p){return p.id;});
    return [c.nombre,c.tel?fmtPhone(c.tel):"",ids.length,moneyInput(saldoCliente(c.id)),
     moneyInput(DB.trabajos.filter(function(t){return ids.indexOf(t.propId)>=0;})
      .reduce(function(a,t){return a+pagado(t);},0)),c.notas||""];}));
  nombre="casalimpia-clientes.csv";
 }else if(tipo==="propiedades"){
  filas=[["Propiedad","Cliente","Tipo","Zona","Dirección","Precio base USD","Zona de limpieza","Cada días","Última limpieza","Semáforo"]];
  DB.propiedades.forEach(function(p){
   var cl=cliente(p.clienteId);
   if(!(p.zonas||[]).length)filas.push([p.nombre,cl?cl.nombre:"",p.tipo,p.zona,p.direccion,moneyInput(p.precio),"","","","Sin zonas"]);
   (p.zonas||[]).forEach(function(z){var e=estadoZona(z);
    filas.push([p.nombre,cl?cl.nombre:"",p.tipo,p.zona,p.direccion,moneyInput(p.precio),
     z.nombre,z.frec,z.ultima||"",e.palabra+" ("+e.detalle+")"]);});});
  nombre="casalimpia-propiedades.csv";
 }else if(tipo==="reporte"){
  var r0=rangoPeriodo(),r=reporte(r0[0],r0[1]);
  filas=[["Reporte CasaLimpia",r0[2],r0[0],r0[1]],
   ["Trabajos",r.total],["Terminados",r.terminados],
   ["Esperado USD",moneyInput(r.esperado)],["Cobrado USD",moneyInput(r.cobrado)],
   ["Pendiente USD",moneyInput(r.pendiente)],["Ticket promedio USD",moneyInput(r.ticket)],
   ["Puntuales",r.puntuales+" de "+r.conInicio],
   ["Duración real promedio (min)",r.durReal==null?"":r.durReal],
   ["Duración estimada promedio (min)",r.durEst==null?"":r.durEst],
   ["Zonas vencidas hoy",r.zonasVencidas],["Novedades abiertas",r.novedadesAbiertas],[],
   ["Propiedad","Trabajos","Total USD"]]
   .concat(r.porPropiedad.map(function(x){return [x.nombre,x.n,moneyInput(x.total)];}))
   .concat([[],["Persona","Puntos","Trabajos","Tareas"]])
   .concat(r.equipo.map(function(x){return [x.nombre,x.puntos,x.trabajos,x.tareas];}));
  nombre="casalimpia-reporte.csv";
 }else{
  filas=[["Fecha","Hora","Propiedad","Cliente","Servicio","Estado","Responsable","Duración estimada (min)","Tiempo real (min)","Tareas","Precio USD","Cobrado USD","Saldo USD","Recurrente","Notas"]]
   .concat(DB.trabajos.slice().sort(ordenTrabajos).map(function(t){
    var p=propiedad(t.propId),cl=p?cliente(p.clienteId):null,s=servicio(t.servId);
    return [t.fecha,t.hora,p?p.nombre:"",cl?cl.nombre:"",s?s.nombre:"",ESTADOS[t.estado],
     nombresPersonas(t),t.dur,minutosReales(t)==null?"":minutosReales(t),
     tareasHechas(t)+"/"+(t.checklist||[]).length,moneyInput(t.precio),moneyInput(pagado(t)),
     moneyInput(Math.max(0,saldo(t))),t.serieId?"Cada "+t.paso+" días":"No",t.notas||""];}));
  nombre="casalimpia-trabajos.csv";
 }
 descargar(nombre,aCSV(filas),"text/csv;charset=utf-8");
 toast("Descargado: "+nombre);
}

/* ---------- acciones ---------- */
var confirmacionPendiente=null, importPendiente=null;
function confirmar(titulo,texto,boton,fn,volverA){
 confirmacionPendiente={fn:fn,volverA:volverA||view,params:P};
 ir("confirmar",{titulo:titulo,texto:texto,boton:boton});
}
function descTrabajo(t){
 return ((propiedad(t.propId)||{}).nombre||"Propiedad")+" · "+
  ((servicio(t.servId)||{}).nombre||"limpieza")+" · "+fmtFechaCorta(t.fecha)+" "+fmtHora(t.hora);
}
function aplicarZonasMarcadas(t){
 var p=propiedad(t.propId);if(!p)return 0;var n=0;
 (t.checklist||[]).forEach(function(c){
  if(c.zonaId&&c.hecha){var z=porId(p.zonas,c.zonaId);
   var fz=t.fecha<=hoyISO()?t.fecha:hoyISO();
   if(z&&(!z.ultima||fz>=z.ultima)){z.ultima=fz;n++;}}});
 return n;
}
function terminarTrabajo(t){
 snapshot();
 var x=t.tiempos||(t.tiempos={});
 if(x.inicio&&!x.fin){
  if(x.pausaIni){x.pausaMs=(x.pausaMs||0)+(Date.now()-new Date(x.pausaIni));x.pausaIni="";}
  x.fin=new Date().toISOString();
 }
 t.estado="terminado";
 var n=aplicarZonasMarcadas(t);
 auditar("Trabajo terminado",descTrabajo(t)+" · "+tareasHechas(t)+"/"+t.checklist.length+
  " tareas · "+n+" zonas actualizadas"+(minutosReales(t)!=null?" · tiempo real "+fmtDur(minutosReales(t)):""));
 guardar();irTrasGuardar("trabajo",{id:t.id});
 toast("Terminado. "+n+" zona"+(n===1?"":"s")+" al día en el semáforo"+
  (saldo(t)>0?"; saldo "+fmtMoney(saldo(t)):"")+".",true);
}
var ACCIONES={
 "ir":function(el){ir(el.getAttribute("data-v"),{},el.getAttribute("data-nav")?"raiz":undefined);},
 "regresar":function(){regresar();},
 "deshacer":function(){
   if(!undoSnapshot)return;
   DB=JSON.parse(undoSnapshot);undoSnapshot=null;guardar();render();
   toast("Listo, quedó como estaba.");},
 "confirmar-si":function(){var c=confirmacionPendiente;confirmacionPendiente=null;if(!c)return;
   var e=historialNav.pop();
   if(e){view=e.view;P=copiaParams(e.P);navOrigen=e.nav;}
   c.fn();},
 "confirmar-no":function(){confirmacionPendiente=null;regresar();},
 "cargar-ejemplo":function(){cargarEjemplo();ir("hoy",{},"raiz");
   toast("Ejemplo cargado. Es ficticio y se borra cuando quieras.");},
 "borrar-ejemplo":function(){
   var extra=DB.trabajos.some(function(t){return t.id.indexOf("ej-")!==0;})||
     DB.clientes.some(function(c){return c.id.indexOf("ej-")!==0;});
   confirmar("Borrar el ejemplo",
    "Se borrará todo lo de CasaLimpia en este dispositivo: "+DB.trabajos.length+" trabajos, "+
    DB.propiedades.length+" propiedades, "+DB.clientes.length+" clientes y "+DB.equipo.length+" personas."+
    (extra?" OJO: también hay datos que agregaste tú sobre el ejemplo y se irán igual.":"")+
    " Tendrás unos segundos para deshacer.",
    "Sí, borrar el ejemplo",function(){
     snapshot();DB=dbVacia();guardar();ir("hoy",{},"raiz");
     toast("Ejemplo borrado. Empieza con tu negocio cuando quieras.",true);});},
 "lista":function(el){ir("lista",{tipo:el.getAttribute("data-id")});},
 "dia":function(el){F.fecha=sumaDias(F.fecha,+el.getAttribute("data-id"));render();},
 "dia-hoy":function(){F.fecha=hoyISO();render();},
 "filtro-prop":function(el){F.filtroProp=el.getAttribute("data-id");render();},
 "periodo":function(el){F.periodo=el.getAttribute("data-id");render();},
 "nuevo-trabajo":function(){ir("trabajo-form",{fecha:view==="ruta"?F.fecha:hoyISO()});},
 "nuevo-trabajo-prop":function(el){borrarBorrador("trabajo-nuevo");
   ir("trabajo-form",{propId:el.getAttribute("data-id")});},
 "trabajo":function(el){ir("trabajo",{id:el.getAttribute("data-id")});},
 "editar-trabajo":function(el){ir("trabajo-form",{id:el.getAttribute("data-id")});},
 "cobrar":function(el){ir("cobro-form",{id:el.getAttribute("data-id")});},
 "comprobante":function(el){ir("comprobante",{id:el.getAttribute("data-id")});},
 "imprimir":function(){window.print();},
 "propiedad":function(el){ir("propiedad",{id:el.getAttribute("data-id")});},
 "nueva-propiedad":function(){ir("propiedad-form");},
 "editar-propiedad":function(el){ir("propiedad-form",{id:el.getAttribute("data-id")});},
 "nueva-zona":function(el){ir("zona-form",{id:el.getAttribute("data-id")});},
 "editar-zona":function(el){ir("zona-form",{id:el.getAttribute("data-id"),z:el.getAttribute("data-z")});},
 "cliente":function(el){ir("cliente",{id:el.getAttribute("data-id")});},
 "nuevo-cliente":function(){ir("cliente-form");},
 "editar-cliente":function(el){ir("cliente-form",{id:el.getAttribute("data-id")});},
 "nueva-persona":function(){ir("persona-form");},
 "editar-persona":function(el){ir("persona-form",{id:el.getAttribute("data-id")});},
 "nuevo-servicio":function(){ir("servicio-form");},
 "editar-servicio":function(el){ir("servicio-form",{id:el.getAttribute("data-id")});},
 "usar-sugerencia":function(el){
   var c=document.querySelector('input[name="personas"][value="'+el.getAttribute("data-id")+'"]');
   if(c){c.checked=true;var form=c.closest("form[data-draft]");if(form)guardarBorrador(form);
    toast("Marcada la persona sugerida. Puedes cambiarla antes de guardar.");}},
 "toggle-propiedad":function(el){var p=propiedad(el.getAttribute("data-id"));if(!p)return;
   snapshot();p.activo=!p.activo;
   auditar("Propiedad",p.nombre+(p.activo?" activada":" marcada inactiva"));
   guardar();render();toast(p.nombre+(p.activo?" activa otra vez.":" inactiva; su historial se conserva."),true);},
 "borrar-zona":function(el){var p=propiedad(el.getAttribute("data-id"));if(!p)return;
   var z=porId(p.zonas,el.getAttribute("data-z"));if(!z)return;
   confirmar("Borrar zona","Se borrará «"+z.nombre+"» del semáforo de "+p.nombre+". Puedes deshacerlo por unos segundos.",
    "Sí, borrar",function(){snapshot();
     p.zonas=p.zonas.filter(function(x){return x.id!==z.id;});
     auditar("Zona borrada",p.nombre+" · "+z.nombre);guardar();irTrasGuardar("propiedad",{id:p.id});
     toast("Zona borrada: "+z.nombre,true);});},
 "borrar-propiedad":function(el){var p=propiedad(el.getAttribute("data-id"));if(!p)return;
   var usos=DB.trabajos.filter(function(t){return t.propId===p.id;}).length;
   if(usos){toast("No se borra: tiene "+usos+" trabajos en el historial. Márcala inactiva para retirarla sin perder números.");return;}
   confirmar("Borrar propiedad","Se borrará «"+p.nombre+"» de este dispositivo. Puedes deshacerlo por unos segundos.",
    "Sí, borrar",function(){snapshot();
     DB.propiedades=DB.propiedades.filter(function(x){return x.id!==p.id;});
     auditar("Propiedad borrada",p.nombre);guardar();irTrasGuardar("propiedades");toast("Borrada: "+p.nombre,true);});},
 "borrar-cliente":function(el){var c=cliente(el.getAttribute("data-id"));if(!c)return;
   if(DB.propiedades.some(function(p){return p.clienteId===c.id;})){
    toast("No se borra: tiene propiedades. Borra o reasigna primero sus propiedades.");return;}
   confirmar("Borrar cliente","Se borrará «"+c.nombre+"». Puedes deshacerlo por unos segundos.","Sí, borrar",
    function(){snapshot();DB.clientes=DB.clientes.filter(function(x){return x.id!==c.id;});
     auditar("Cliente borrado",c.nombre);guardar();irTrasGuardar("clientes");toast("Borrado: "+c.nombre,true);});},
 "borrar-persona":function(el){var p=persona(el.getAttribute("data-id"));if(!p)return;
   if(DB.trabajos.some(function(t){return (t.personas||[]).indexOf(p.id)>=0;})){
    toast("No se borra: tiene trabajos en el historial. Márcala inactiva.");return;}
   confirmar("Borrar persona","Se borrará «"+p.nombre+"». Puedes deshacerlo por unos segundos.","Sí, borrar",
    function(){snapshot();DB.equipo=DB.equipo.filter(function(x){return x.id!==p.id;});
     auditar("Persona borrada",p.nombre);guardar();irTrasGuardar("equipo");toast("Borrada: "+p.nombre,true);});},
 "borrar-servicio":function(el){var s=servicio(el.getAttribute("data-id"));if(!s)return;
   if(DB.trabajos.some(function(t){return t.servId===s.id;})){
    toast("No se borra: tiene trabajos en el historial. Márcalo inactivo.");return;}
   confirmar("Borrar servicio","Se borrará «"+s.nombre+"». Puedes deshacerlo por unos segundos.","Sí, borrar",
    function(){snapshot();DB.servicios=DB.servicios.filter(function(x){return x.id!==s.id;});
     auditar("Servicio borrado",s.nombre);guardar();irTrasGuardar("servicios");toast("Borrado: "+s.nombre,true);});},
 "confirmar-trabajo":function(el){var t=porId(DB.trabajos,el.getAttribute("data-id"));if(!t)return;
   snapshot();t.estado="confirmado";auditar("Trabajo confirmado",descTrabajo(t));
   guardar();render();toast("Confirmado: "+descTrabajo(t),true);},
 "iniciar":function(el){var t=porId(DB.trabajos,el.getAttribute("data-id"));if(!t)return;
   if(t.fecha>hoyISO()){toast("Este trabajo es del "+fmtFechaCorta(t.fecha)+". Se inicia ese día; si se adelantó, edita primero la fecha.");return;}
   t.tiempos=t.tiempos||{};t.tiempos.inicio=new Date().toISOString();t.tiempos.pausaMs=0;t.tiempos.pausaIni="";
   t.estado="en-curso";auditar("Trabajo iniciado",descTrabajo(t));
   guardar();render();toast("En curso. El tiempo real ya está contando.");},
 "pausar":function(el){var t=porId(DB.trabajos,el.getAttribute("data-id"));if(!t)return;
   t.tiempos.pausaIni=new Date().toISOString();t.estado="pausado";
   auditar("Trabajo pausado",descTrabajo(t));guardar();render();
   toast("En pausa. La pausa no cuenta como tiempo trabajado.");},
 "reanudar":function(el){var t=porId(DB.trabajos,el.getAttribute("data-id"));if(!t)return;
   if(t.tiempos.pausaIni)t.tiempos.pausaMs=(t.tiempos.pausaMs||0)+(Date.now()-new Date(t.tiempos.pausaIni));
   t.tiempos.pausaIni="";t.estado="en-curso";
   auditar("Trabajo reanudado",descTrabajo(t));guardar();render();toast("De vuelta al trabajo.");},
 "terminar":function(el){var t=porId(DB.trabajos,el.getAttribute("data-id"));if(!t)return;
   var faltan=t.checklist.filter(function(c){return !c.hecha;});
   if(faltan.length)
    confirmar("Terminar con tareas sin marcar",
     "Quedan "+faltan.length+" tareas sin marcar ("+faltan.slice(0,3).map(function(c){return c.texto;}).join("; ")+
     (faltan.length>3?"…":"")+"). Las zonas sin marcar NO se pondrán al día en el semáforo.",
     "Sí, terminar así",function(){terminarTrabajo(t);});
   else terminarTrabajo(t);},
 "toggle-tarea":function(el){var t=porId(DB.trabajos,el.getAttribute("data-id"));if(!t)return;
   var c=porId(t.checklist,el.getAttribute("data-z"));if(!c)return;
   if(["en-curso","pausado","terminado"].indexOf(t.estado)<0){
    toast("Inicia la limpieza para marcar la lista. Las marcas guardadas se conservan.");return;}
   c.hecha=!c.hecha;
   if(t.estado==="terminado"&&c.hecha&&c.zonaId)aplicarZonasMarcadas(t);
   guardar();render();},
 "novedad-resolver":function(el){var t=porId(DB.trabajos,el.getAttribute("data-id"));if(!t)return;
   var n=porId(t.novedades,el.getAttribute("data-z"));if(!n)return;
   snapshot();n.estado="resuelta";auditar("Novedad resuelta",descTrabajo(t)+" · "+n.texto);
   guardar();render();toast("Novedad resuelta.",true);},
 "insumo-listo":function(el){var t=porId(DB.trabajos,el.getAttribute("data-id"));if(!t)return;
   var n=porId(t.insumos,el.getAttribute("data-z"));if(!n)return;
   snapshot();n.estado="listo";auditar("Insumo listo",descTrabajo(t)+" · "+n.texto);
   guardar();render();toast("Insumo listo: "+n.texto,true);},
 "borrar-foto":function(el){var t=porId(DB.trabajos,el.getAttribute("data-id"));if(!t)return;
   snapshot();t.fotos=t.fotos.filter(function(x){return x.id!==el.getAttribute("data-z");});
   auditar("Foto borrada",descTrabajo(t));guardar();render();toast("Foto borrada de este dispositivo.",true);},
 "cancelar-trabajo":function(el){var t=porId(DB.trabajos,el.getAttribute("data-id"));if(!t)return;
   confirmar(t.serieId?"Cancelar solo esta fecha":"Cancelar trabajo",
    descTrabajo(t)+(t.serieId?". Las demás fechas de la serie quedan intactas.":". Quedará en el historial como cancelado."),
    "Sí, cancelar",function(){snapshot();t.estado="cancelado";
     auditar("Trabajo cancelado",descTrabajo(t)+(t.serieId?" (solo esta ocurrencia)":""));
     guardar();irTrasGuardar("trabajo",{id:t.id});toast("Cancelado"+(t.serieId?" solo esta fecha; la serie sigue.":"."),true);});},
 "no-se-pudo":function(el){var t=porId(DB.trabajos,el.getAttribute("data-id"));if(!t)return;
   confirmar("No se pudo hacer",descTrabajo(t)+". Quedará registrado así (sin acceso, cliente ausente…) y no contará como ingreso.",
    "Sí, no se pudo",function(){snapshot();t.estado="no-se-pudo";
     auditar("No se pudo",descTrabajo(t));guardar();irTrasGuardar("trabajo",{id:t.id});
     toast("Registrado: no se pudo hacer.",true);});},
 "extender-serie":function(el){var t=porId(DB.trabajos,el.getAttribute("data-id"));
   if(!t||!t.serieId)return;
   var serie=DB.trabajos.filter(function(x){return x.serieId===t.serieId;}).sort(ordenTrabajos);
   var ultima=serie[serie.length-1];
   var nuevas=fechasSerie(sumaDias(ultima.fecha,t.paso),t.paso,4);
   var choque=null;
   nuevas.forEach(function(f){if(!choque)choque=buscarChoque(DB.trabajos,
    {fecha:f,hora:t.hora,dur:t.dur,personas:t.personas},DB.negocio.traslado,null);});
   if(choque){toast("No se generaron: hay un choque el "+fmtFechaCorta(choque.trabajo.fecha)+
    " con "+descTrabajo(choque.trabajo)+". Resuélvelo y vuelve a intentar.");return;}
   snapshot();
   nuevas.forEach(function(f){
    var copia=JSON.parse(JSON.stringify(t));
    copia.id=uid();copia.fecha=f;copia.estado="programado";copia.tiempos={};
    copia.fotos=[];copia.novedades=[];copia.insumos=[];copia.pagos=[];
    copia.checklist=copia.checklist.map(function(c){c.id=uid();c.hecha=false;return c;});
    DB.trabajos.push(copia);});
   auditar("Serie extendida",descTrabajo(t)+" · 4 ocurrencias más hasta "+fmtFechaCorta(nuevas[3]));
   guardar();render();toast("4 ocurrencias más, hasta el "+fmtFechaCorta(nuevas[3])+".",true);},
 "exportar-json":function(){
   descargar("casalimpia-respaldo-"+hoyISO()+".json",JSON.stringify(DB,null,1),"application/json");
   auditar("Respaldo","Se descargó el respaldo JSON.");guardar();
   toast("Respaldo descargado. Guárdalo donde no se pierda.");},
 "csv":function(el){exportarCSV(el.getAttribute("data-id"));},
 "importar-confirmar":function(){
   if(!importPendiente)return;
   snapshot();DB=importPendiente;importPendiente=null;
   auditar("Respaldo restaurado","Se restauró un respaldo JSON en este dispositivo.");
   guardar();ir("hoy",{},"raiz");toast("Respaldo restaurado.",true);},
 "importar-cancelar":function(){importPendiente=null;render();}
};

/* ---------- formularios ---------- */
function validarNegocio(d){
 var e={};
 if(!String(d.nombre||"").trim())e.nombre="Escribe el nombre de tu negocio.";
 if(TIPOS_NEGOCIO.indexOf(d.tipo)<0)e.tipo="Elige qué eres; no lo adivinamos.";
 if(d.wa&&!normPhone(d.wa))e.wa="Escribe un celular de Ecuador válido (09 y 8 dígitos más) o déjalo vacío.";
 var tr=+d.traslado;
 if(!(tr>=0&&tr<=240))e.traslado="El traslado va de 0 a 240 minutos.";
 return e;
}
function pasoDe(d){
 if(d.recurrencia==="semanal")return 7;
 if(d.recurrencia==="quincenal")return 15;
 if(d.recurrencia==="cada")return +d.cadaDias||0;
 return 0;
}
function validarTrabajo(d,existente){
 var e={},f=hoyISO();
 var p=d.propId?propiedad(d.propId):null,s=d.servId?servicio(d.servId):null;
 if(!existente&&["programar","ya-hecho"].indexOf(d.registro)<0)
  e.registro="Elige si programas o si ya se hizo. No preseleccionamos por ti.";
 if(!p)e.propId="Elige la propiedad.";
 if(!s)e.servId="Elige el servicio.";
 if(!esFecha(d.fecha))e.fecha="Elige una fecha válida.";
 if(!esHora(d.hora))e.hora="Elige una hora válida.";
 var dur=+d.dur;
 if(!(dur>=10&&dur<=1440))e.dur="La duración va de 10 minutos a 24 horas.";
 var precio=parseMoney(d.precio);
 if(precio==null)e.precio="Escribe el precio, por ejemplo 25,00.";
 if(!existente&&p&&(p.zonas||[]).length&&!comoLista(d.zonas).length)
  e.zonas="Marca al menos una zona: así el semáforo sabe qué se limpió.";
 var ahora=new Date();
 if(!existente&&d.registro==="programar"&&esFecha(d.fecha)&&esHora(d.hora)){
  if(d.fecha<f||(d.fecha===f&&mins(d.hora)<ahora.getHours()*60+ahora.getMinutes()))
   e.hora="Esa hora ya pasó. Programa a futuro, o cambia arriba a «Registrar un trabajo que ya se hizo».";
 }
 if(!existente&&d.registro==="ya-hecho"&&esFecha(d.fecha)&&d.fecha>f)
  e.fecha="Un trabajo ya hecho no puede ser de mañana. Revisa la fecha.";
 var paso=existente?0:pasoDe(d),veces=1;
 if(!existente&&d.recurrencia&&d.recurrencia!=="unica"&&d.registro!=="ya-hecho"){
  if(d.recurrencia==="cada"&&!(paso>=1&&paso<=365))e.cadaDias="Escribe cada cuántos días (1 a 365).";
  veces=+d.veces;
  if(!(veces>=2&&veces<=52))e.veces="Las repeticiones van de 2 a 52.";
 }
 var personas=comoLista(d.personas).filter(function(id){return !!persona(id);});
 var fechas=(esFecha(d.fecha)&&paso&&veces>=2)?fechasSerie(d.fecha,paso,veces):[d.fecha];
 if(!Object.keys(e).length&&d.registro!=="ya-hecho"){
  for(var i=0;i<fechas.length&&!e.hora&&!e.personas;i++){
   var noTrabaja=personas.map(persona).filter(function(x){
    return x.dias.indexOf(diaSemana(fechas[i]))<0;})[0];
   if(noTrabaja)e.personas=noTrabaja.nombre+" no trabaja los "+DIAS[diaSemana(fechas[i])]+
    "s ("+fmtFechaCorta(fechas[i])+"). Cambia la fecha, la persona o sus días en Equipo.";
   else{
    var ch=buscarChoque(DB.trabajos,{fecha:fechas[i],hora:d.hora,dur:dur,personas:personas},
     DB.negocio.traslado,existente?existente.id:null);
    if(ch)e.hora="Choque: "+((persona(ch.personaId)||{}).nombre||"esa persona")+
     " ya tiene «"+descTrabajo(ch.trabajo)+"» y con "+DB.negocio.traslado+
     " min de traslado no cabe. Elige otra hora u otra persona.";
   }
  }
 }
 return {errores:e,p:p,s:s,dur:dur,precio:precio,personas:personas,paso:paso,fechas:fechas};
}
var FORMULARIOS={
 "configurar":function(d){
  if(mostrarErrores(validarNegocio(d)))return;
  DB.negocio={nombre:String(d.nombre).trim(),tipo:d.tipo,ciudad:String(d.ciudad||"").trim(),
   wa:d.wa?normPhone(d.wa):"",traslado:+d.traslado};
  auditar("Negocio creado",DB.negocio.nombre+" · "+d.tipo);
  borrarBorrador("configurar");guardar();ir("hoy",{},"raiz");
  toast("Listo. Ahora tu primer cliente y su propiedad.");},
 "ajustes":function(d){
  if(mostrarErrores(validarNegocio(d)))return;
  snapshot();
  DB.negocio={nombre:String(d.nombre).trim(),tipo:d.tipo,ciudad:String(d.ciudad||"").trim(),
   wa:d.wa?normPhone(d.wa):"",traslado:+d.traslado};
  auditar("Ajustes","Datos del negocio actualizados.");
  borrarBorrador("ajustes");guardar();irTrasGuardar("mas");toast("Ajustes guardados.",true);},
 "cliente":function(d,form){
  var e={};
  if(!String(d.nombre||"").trim())e.nombre="Escribe el nombre del cliente.";
  if(d.tel&&!normPhone(d.tel))e.tel="Celular de Ecuador válido (09 y 8 dígitos más) o vacío.";
  if(mostrarErrores(e))return;
  var id=form.getAttribute("data-id"),c=id?cliente(id):null;
  snapshot();
  if(c){c.nombre=String(d.nombre).trim();c.tel=d.tel?normPhone(d.tel):"";c.notas=String(d.notas||"").trim();}
  else{c={id:uid(),nombre:String(d.nombre).trim(),tel:d.tel?normPhone(d.tel):"",
   notas:String(d.notas||"").trim()};DB.clientes.push(c);}
  auditar(id?"Cliente editado":"Cliente creado",c.nombre);
  borrarBorrador(form.getAttribute("data-draft"));guardar();irTrasGuardar("cliente",{id:c.id});
  toast("Cliente guardado: "+c.nombre,true);},
 "propiedad":function(d,form){
  var e={},id=form.getAttribute("data-id"),p=id?propiedad(id):null;
  if(!cliente(d.clienteId))e.clienteId="Elige el cliente dueño de la propiedad.";
  if(!String(d.nombre||"").trim())e.nombre="Escribe el nombre de la propiedad.";
  if(TIPOS_PROP.indexOf(d.tipo)<0)e.tipo="Elige el tipo; no lo adivinamos.";
  var precio=parseMoney(d.precio);
  if(precio==null)e.precio="Escribe el precio base, por ejemplo 25,00.";
  var nombres=[];
  if(!p){
   nombres=comoLista(d.zonas).concat(String(d.zonasExtra||"").split(",")
    .map(function(x){return x.trim();}).filter(Boolean));
   if(nombres.length&&!(+d.frec>=1&&+d.frec<=365))
    e.frec="Escribe cada cuántos días tocan esas zonas (1 a 365).";
  }
  if(mostrarErrores(e))return;
  snapshot();
  if(p){p.clienteId=d.clienteId;p.nombre=String(d.nombre).trim();p.tipo=d.tipo;
   p.direccion=String(d.direccion||"").trim();p.zona=String(d.zona||"").trim();
   p.acceso=String(d.acceso||"").trim();p.precio=precio;}
  else{p={id:uid(),clienteId:d.clienteId,nombre:String(d.nombre).trim(),tipo:d.tipo,
   direccion:String(d.direccion||"").trim(),zona:String(d.zona||"").trim(),
   acceso:String(d.acceso||"").trim(),precio:precio,activo:true,
   zonas:nombres.slice(0,60).map(function(n){return {id:uid(),nombre:n.slice(0,80),frec:+d.frec,ultima:""};})};
   DB.propiedades.push(p);}
  auditar(id?"Propiedad editada":"Propiedad creada",p.nombre+" · "+p.zonas.length+" zonas");
  borrarBorrador(form.getAttribute("data-draft"));guardar();irTrasGuardar("propiedad",{id:p.id});
  toast("Propiedad guardada: "+p.nombre,true);},
 "zona":function(d,form){
  var p=propiedad(form.getAttribute("data-id"));if(!p)return;
  var e={};
  if(!String(d.nombre||"").trim())e.nombre="Escribe el nombre de la zona.";
  if(!(+d.frec>=1&&+d.frec<=365))e.frec="Cada cuántos días toca: de 1 a 365.";
  if(d.ultima&&(!esFecha(d.ultima)||d.ultima>hoyISO()))e.ultima="La última limpieza no puede ser futura.";
  if(mostrarErrores(e))return;
  snapshot();
  var z=form.getAttribute("data-z")?porId(p.zonas,form.getAttribute("data-z")):null;
  if(z){z.nombre=String(d.nombre).trim();z.frec=+d.frec;z.ultima=d.ultima||"";}
  else{z={id:uid(),nombre:String(d.nombre).trim(),frec:+d.frec,ultima:d.ultima||""};p.zonas.push(z);}
  auditar("Zona",p.nombre+" · "+z.nombre+" cada "+z.frec+" días");
  borrarBorrador(form.getAttribute("data-draft"));guardar();irTrasGuardar("propiedad",{id:p.id});
  toast("Zona guardada: "+z.nombre,true);},
 "persona":function(d,form){
  var e={};
  if(!String(d.nombre||"").trim())e.nombre="Escribe el nombre.";
  if(d.tel&&!normPhone(d.tel))e.tel="Celular de Ecuador válido (09 y 8 dígitos más) o vacío.";
  var dias=comoLista(d.dias).map(Number);
  if(!dias.length)e.dias="Marca al menos un día que trabaja.";
  if(mostrarErrores(e))return;
  var id=form.getAttribute("data-id"),p=id?persona(id):null;
  snapshot();
  if(p){p.nombre=String(d.nombre).trim();p.rol=String(d.rol||"").trim();
   p.tel=d.tel?normPhone(d.tel):"";p.dias=dias;p.activo=d.activo==="si";}
  else{p={id:uid(),nombre:String(d.nombre).trim(),rol:String(d.rol||"").trim(),
   tel:d.tel?normPhone(d.tel):"",dias:dias,activo:d.activo==="si"};DB.equipo.push(p);}
  auditar(id?"Persona editada":"Persona creada",p.nombre);
  borrarBorrador(form.getAttribute("data-draft"));guardar();irTrasGuardar("equipo");
  toast("Persona guardada: "+p.nombre,true);},
 "servicio":function(d,form){
  var e={};
  if(!String(d.nombre||"").trim())e.nombre="Escribe el nombre del servicio.";
  if(!(+d.dur>=10&&+d.dur<=1440))e.dur="La duración va de 10 minutos a 24 horas.";
  var precio=parseMoney(d.precio);
  if(precio==null)e.precio="Escribe el precio sugerido, por ejemplo 30,00.";
  if(mostrarErrores(e))return;
  var tareas=comoLista(d.tareas).concat(String(d.propias||"").split("\n")
   .map(function(x){return x.trim().slice(0,160);}).filter(Boolean)).slice(0,60);
  var id=form.getAttribute("data-id"),s=id?servicio(id):null;
  snapshot();
  if(s){s.nombre=String(d.nombre).trim();s.dur=+d.dur;s.precio=precio;s.tareas=tareas;s.activo=d.activo==="si";}
  else{s={id:uid(),nombre:String(d.nombre).trim(),dur:+d.dur,precio:precio,tareas:tareas,
   activo:d.activo==="si"};DB.servicios.push(s);}
  auditar(id?"Servicio editado":"Servicio creado",s.nombre+" · "+tareas.length+" tareas");
  borrarBorrador(form.getAttribute("data-draft"));guardar();irTrasGuardar("servicios");
  toast("Servicio guardado: "+s.nombre,true);},
 "trabajo":function(d,form){
  var id=form.getAttribute("data-id"),t=id?porId(DB.trabajos,id):null;
  var v=validarTrabajo(d,t);
  if(mostrarErrores(v.errores))return;
  snapshot();
  if(t){
   t.propId=v.p.id;t.servId=v.s.id;t.fecha=d.fecha;t.hora=d.hora;t.dur=v.dur;
   t.precio=v.precio;t.personas=v.personas;t.notas=String(d.notas||"").trim();
   auditar("Trabajo editado",descTrabajo(t)+(t.serieId?" (solo esta ocurrencia)":""));
   borrarBorrador(form.getAttribute("data-draft"));guardar();irTrasGuardar("trabajo",{id:t.id});
   toast("Trabajo guardado."+(t.serieId?" Solo cambió esta fecha.":""),true);return;
  }
  var serieId=v.fechas.length>1?uid():"",creados=[];
  v.fechas.forEach(function(fecha){
   var nuevo={id:uid(),propId:v.p.id,servId:v.s.id,fecha:fecha,hora:d.hora,dur:v.dur,
    precio:v.precio,estado:d.registro==="ya-hecho"?"terminado":"programado",
    personas:v.personas,checklist:crearChecklist(v.p,v.s,comoLista(d.zonas)),
    tiempos:{},fotos:[],novedades:[],insumos:[],pagos:[],
    notas:String(d.notas||"").trim(),serieId:serieId,paso:serieId?v.paso:0};
   DB.trabajos.push(nuevo);creados.push(nuevo);});
  auditar(d.registro==="ya-hecho"?"Trabajo ya hecho":serieId?"Serie creada":"Trabajo programado",
   descTrabajo(creados[0])+(serieId?" · "+creados.length+" ocurrencias cada "+v.paso+" días":""));
  borrarBorrador(form.getAttribute("data-draft"));guardar();
  irTrasGuardar("trabajo",{id:creados[0].id});
  toast(serieId?"Serie creada: "+creados.length+" trabajos cada "+v.paso+" días.":
   d.registro==="ya-hecho"?"Guardado como terminado. Marca las zonas que sí se limpiaron.":
   "Trabajo programado: "+descTrabajo(creados[0]),true);},
 "cobro":function(d,form){
  var t=porId(DB.trabajos,form.getAttribute("data-id"));if(!t)return;
  var e={},monto=parseMoney(d.monto);
  if(monto==null||monto<=0)e.monto="Escribe cuánto recibiste, por ejemplo 10,00.";
  else if(monto>saldo(t))e.monto="Eso pasa del saldo ("+fmtMoney(Math.max(0,saldo(t)))+
   "). Revisa el monto: la app no registra cobros de más.";
  if(METODOS.indexOf(d.metodo)<0)e.metodo="Elige cómo te pagaron.";
  if(mostrarErrores(e))return;
  snapshot();
  t.pagos.push({id:uid(),monto:monto,metodo:d.metodo,ref:String(d.ref||"").trim(),fecha:hoyISO()});
  auditar("Cobro",descTrabajo(t)+" · "+fmtMoney(monto)+" ("+d.metodo+") · saldo "+fmtMoney(Math.max(0,saldo(t))));
  borrarBorrador(form.getAttribute("data-draft"));guardar();irTrasGuardar("trabajo",{id:t.id});
  toast(saldo(t)>0?"Cobro guardado. Quedan "+fmtMoney(saldo(t))+".":"Pagado completo. ¡Bien!",true);},
 "novedad":function(d,form){
  var t=porId(DB.trabajos,form.getAttribute("data-id"));if(!t)return;
  if(!String(d.novedad||"").trim()){mostrarErrores({novedad:"Escribe qué pasó."});return;}
  t.novedades.push({id:uid(),texto:String(d.novedad).trim(),estado:"abierta",ts:new Date().toISOString()});
  auditar("Novedad abierta",descTrabajo(t)+" · "+String(d.novedad).trim());
  guardar();render();toast("Novedad anotada y visible en Hoy hasta resolverla.");},
 "insumo":function(d,form){
  var t=porId(DB.trabajos,form.getAttribute("data-id"));if(!t)return;
  if(!String(d.insumo||"").trim()){mostrarErrores({insumo:"Escribe qué falta."});return;}
  t.insumos.push({id:uid(),texto:String(d.insumo).trim(),estado:"falta"});
  auditar("Insumo faltante",descTrabajo(t)+" · "+String(d.insumo).trim());
  guardar();render();toast("Insumo anotado en la lista de faltantes.");}
};

/* ---------- fotos: compresión local con límite claro ---------- */
function comprimirFoto(file,cb,err){
 if(!file||!/^image\//.test(file.type)){err("Ese archivo no es una foto. Elige una imagen.");return;}
 if(file.size>20*1024*1024){err("La foto pasa de 20 MB. Elige otra o tómala de nuevo.");return;}
 var url=URL.createObjectURL(file),img=new Image();
 img.onload=function(){
  URL.revokeObjectURL(url);
  var max=900,esc2=Math.min(1,max/Math.max(img.width,img.height));
  var c=document.createElement("canvas");
  c.width=Math.max(1,Math.round(img.width*esc2));c.height=Math.max(1,Math.round(img.height*esc2));
  c.getContext("2d").drawImage(img,0,0,c.width,c.height);
  var data=c.toDataURL("image/jpeg",0.72);
  if(data.length>MAX_FOTO_BYTES)data=c.toDataURL("image/jpeg",0.52);
  if(data.length>MAX_FOTO_BYTES*1.4){err("La foto quedó demasiado pesada aun comprimida. Prueba con otra.");return;}
  cb(data);
 };
 img.onerror=function(){URL.revokeObjectURL(url);err("No se pudo leer esa foto.");};
 img.src=url;
}

/* ---------- eventos ---------- */
document.addEventListener("click",function(ev){
 var el=ev.target.closest("[data-act]");
 if(!el)return;
 var fn=ACCIONES[el.getAttribute("data-act")];
 if(fn)fn(el);
});
var enviando=false;
document.addEventListener("submit",function(ev){
 var form=ev.target.closest("form[data-form]");
 if(!form)return;
 ev.preventDefault();
 if(enviando)return; /* doble toque no duplica */
 enviando=true;
 var btn=form.querySelector('button[type="submit"]');
 if(btn)btn.disabled=true;
 try{FORMULARIOS[form.getAttribute("data-form")](datosForm(form),form);}
 finally{setTimeout(function(){enviando=false;
   if(btn&&document.body.contains(btn))btn.disabled=false;},350);}
});
document.addEventListener("input",function(ev){
 var el=ev.target;
 if(el.name){var err=document.getElementById("err-"+el.name);
  if(err){err.hidden=true;el.removeAttribute("aria-invalid");}}
 var form=el.closest&&el.closest("form[data-draft]");
 if(form)guardarBorrador(form);
 if(el.getAttribute&&el.getAttribute("data-buscar")){
  F[el.getAttribute("data-buscar")]=el.value;
  renderConFoco(el.id);
 }
});
document.addEventListener("change",function(ev){
 var el=ev.target;
 var form=el.closest&&el.closest("form[data-draft]");
 if(form)guardarBorrador(form);
 if(el.getAttribute&&el.getAttribute("data-rerender")){render();return;}
 var tipo=el.getAttribute&&el.getAttribute("data-change");
 if(tipo==="fecha-ruta"&&esFecha(el.value)){F.fecha=el.value;render();}
 if(tipo==="foto"&&el.files&&el.files[0]){
  var t=porId(DB.trabajos,el.getAttribute("data-id"));if(!t)return;
  comprimirFoto(el.files[0],function(data){
   if((t.fotos||[]).length>=MAX_FOTOS){toast("Máximo "+MAX_FOTOS+" fotos por trabajo.");return;}
   t.fotos.push({id:uid(),data:data,ts:new Date().toISOString()});
   auditar("Foto de evidencia",descTrabajo(t));
   if(guardar()){render();toast("Foto guardada solo en este dispositivo.");}
   else{t.fotos.pop();render();}
  },function(m){var e=document.getElementById("err-foto");
   if(e){e.textContent=m;e.hidden=false;}else toast(m);});
 }
 if(tipo==="importar"&&el.files&&el.files[0]){
  var lector=new FileReader();
  lector.onload=function(){
   var caja=document.getElementById("import-preview"),d=null;
   try{d=JSON.parse(lector.result);}catch(e){}
   var v=d?validarRespaldo(d):{ok:false,error:"El archivo no es un JSON válido."};
   if(!v.ok||!d.negocio){
    importPendiente=null;
    if(caja)caja.innerHTML='<p class="err">No se importó nada: '+esc(v.ok?"el respaldo no trae negocio.":v.error)+
     " Tus datos actuales siguen intactos.</p>";
    return;
   }
   importPendiente=d;
   if(caja)caja.innerHTML='<div class="warnbox"><strong>El archivo trae:</strong> '+
    esc(d.negocio.nombre)+" · "+d.trabajos.length+" trabajos · "+d.propiedades.length+" propiedades · "+
    d.clientes.length+" clientes · "+d.equipo.length+" personas.<br>"+
    "Reemplazará los datos actuales de este dispositivo ("+DB.trabajos.length+" trabajos). Podrás deshacer por unos segundos.</div>"+
    '<div class="stack"><button class="btn coral" data-act="importar-confirmar">Sí, restaurar este respaldo</button>'+
    '<button class="btn sec" data-act="importar-cancelar">No, cancelar</button></div>';
  };
  lector.readAsText(el.files[0]);
 }
});
window.addEventListener("online",render);
window.addEventListener("offline",render);

/* ---------- arranque ---------- */
(function(){
 render();
 if("serviceWorker" in navigator&&location.protocol.indexOf("http")===0){
  var yaControlado=!!navigator.serviceWorker.controller,recargado=false;
  navigator.serviceWorker.addEventListener("controllerchange",function(){
   if(yaControlado&&!recargado){recargado=true;location.reload();}
  });
  navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).then(function(reg){
   function buscar(){reg.update().catch(function(){});}
   buscar();
   window.addEventListener("online",buscar);
   document.addEventListener("visibilitychange",function(){
    if(document.visibilityState==="visible")buscar();});
  }).catch(function(){});
 }
})();
/* Funciones puras expuestas solo para pruebas; no afectan producción */
window.__casaTest={BUILD:BUILD,parseMoney:parseMoney,fmtMoney:fmtMoney,normPhone:normPhone,
 buscarChoque:buscarChoque,estadoZona:estadoZona,fechasSerie:fechasSerie,
 validarRespaldo:validarRespaldo,reporte:reporte,csvCell:csvCell,saldo:saldo,pagado:pagado,
 minutosReales:minutosReales,puntosPersona:puntosPersona,sugerirPersona:sugerirPersona,
 validarTrabajo:validarTrabajo,trabajosPorCobrar:trabajosPorCobrar,esc:esc,
 toast:toast,getDB:function(){return DB;},hoyISO:hoyISO,sumaDias:sumaDias};
