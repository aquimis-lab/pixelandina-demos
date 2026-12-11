"use strict";
/* Agenda sin comisión — PixelAndina
   Citas, personal ilimitado, señas y recordatorios por WhatsApp para
   salones, clínicas y veterinarias. 0% de comisión.
   Local-first honesto: los datos viven solo en este dispositivo
   (localStorage). No hay cuentas, no sincroniza entre dispositivos y
   no confirma reservas automáticas: el enlace público genera una
   SOLICITUD por WhatsApp que el negocio confirma. */
var BUILD="1.0-r2", VERSION="1.0";
var DB_KEY="pixelandina-agenda-sin-comision-v1";
var DRAFT_KEY="pixelandina-agenda-borradores-v1";
var SOPORTE_WA="593939462496";
var ESTADOS={"pendiente":"Pendiente","confirmada":"Confirmada","en-atencion":"En atención",
 "completada":"Completada","cancelada":"Cancelada","no-presentado":"No se presentó"};
var ESTADO_TAG={"pendiente":"warn","confirmada":"teal","en-atencion":"coral",
 "completada":"ok","cancelada":"grey","no-presentado":"bad"};
var DIAS=["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
var DIAS_C=["Dom","Lun","Mar","Mié","Jue","Vie","Sáb"];
var METODOS=["Efectivo","Transferencia","PeiGo","Tarjeta","Otro"];
var RUBROS=["Salón de belleza","Barbería","Clínica dental","Clínica / consultorio","Fisioterapia","Veterinaria","Spa / estética","Taller con cita","Otro negocio con citas"];

/* ---------- utilidades puras ---------- */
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
function fmtDur(m){if(m<60)return m+" min";var h=Math.floor(m/60),r=m%60;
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
function b64urlEncode(str){
 var bytes=new TextEncoder().encode(str),bin="";
 bytes.forEach(function(b){bin+=String.fromCharCode(b);});
 return btoa(bin).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function b64urlDecode(s){
 s=String(s||"").replace(/-/g,"+").replace(/_/g,"/");
 while(s.length%4)s+="=";
 var bin=atob(s),bytes=new Uint8Array(bin.length);
 for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
 return new TextDecoder().decode(bytes);
}
function solapa(a1,a2,b1,b2){return a1<b2&&b1<a2;}
function citaOcupa(c){return c.estado!=="cancelada"&&c.estado!=="no-presentado";}
/* Choque real por persona Y por recurso, incluyendo el margen (buffer)
   de ambas citas. Devuelve la cita en conflicto o null. */
function buscarChoque(citas,nueva,excluirId){
 var n1=mins(nueva.hora),n2=n1+nueva.dur+(nueva.buffer||0);
 for(var i=0;i<citas.length;i++){var c=citas[i];
  if(c.id===excluirId||c.fecha!==nueva.fecha||!citaOcupa(c))continue;
  var mismaPersona=c.personalId===nueva.personalId;
  var mismoRecurso=!!nueva.recursoId&&c.recursoId===nueva.recursoId;
  if(!mismaPersona&&!mismoRecurso)continue;
  var c1=mins(c.hora),c2=c1+c.dur+(c.buffer||0);
  if(solapa(n1,n2,c1,c2))return {cita:c,por:mismaPersona?"persona":"recurso"};
 }
 return null;
}
/* Valida día cerrado, horario del negocio, días/horario/descanso de la persona.
   Devuelve mensaje de error en español o null. */
function errorHorario(neg,persona,fecha,hora,dur){
 if(!esFecha(fecha))return "Elige una fecha válida.";
 if(!esHora(hora))return "Elige una hora válida.";
 var d=diaSemana(fecha),ini=mins(hora),fin=ini+dur;
 if((neg.diasCerrados||[]).indexOf(d)>=0)
  return "El negocio cierra los "+DIAS[d]+"s. Elige otro día.";
 if(ini<mins(neg.abre)||fin>mins(neg.cierra))
  return "Fuera del horario del negocio ("+fmtHora(neg.abre)+" a "+fmtHora(neg.cierra)+"). Elige otra hora o un servicio más corto.";
 if(persona){
  if((persona.dias||[]).indexOf(d)<0)
   return persona.nombre+" no trabaja los "+DIAS[d]+"s. Elige otro día u otra persona.";
  if(ini<mins(persona.inicio)||fin>mins(persona.fin))
   return persona.nombre+" atiende de "+fmtHora(persona.inicio)+" a "+fmtHora(persona.fin)+" Elige una hora dentro de ese horario.";
  if(persona.descansoIni&&persona.descansoFin&&
     solapa(ini,fin,mins(persona.descansoIni),mins(persona.descansoFin)))
   return "Esa hora cae en el descanso de "+persona.nombre+" ("+fmtHora(persona.descansoIni)+" a "+fmtHora(persona.descansoFin)+").";
 }
 return null;
}
function senaSugerida(serv){
 if(!serv||serv.senaTipo==="ninguna")return 0;
 if(serv.senaTipo==="monto")return Math.min(serv.senaValor||0,serv.precio);
 return Math.round(serv.precio*(serv.senaValor||0)/100);
}
function pagadoCita(c){return (c.pagos||[]).reduce(function(a,p){return a+p.monto;},0);}
function saldoCita(c){return c.precio-pagadoCita(c);}

/* ---------- estado ---------- */
function dbVacia(){return {v:1,negocio:null,ejemplo:false,personal:[],servicios:[],
 recursos:[],clientes:[],citas:[],audit:[]};}
var DB=dbVacia();
try{var raw=localStorage.getItem(DB_KEY);
 if(raw){var parsed=JSON.parse(raw);if(validarRespaldo(parsed).ok)DB=parsed;}
}catch(e){}
function guardar(){
 try{localStorage.setItem(DB_KEY,JSON.stringify(DB));return true;}
 catch(e){toast("No se pudo guardar en este dispositivo (sin espacio). Descarga un respaldo desde Más.");return false;}
}
function auditar(tipo,detalle){
 DB.audit.unshift({id:uid(),ts:new Date().toISOString(),tipo:tipo,detalle:detalle});
 if(DB.audit.length>2000)DB.audit.length=2000;
}
function porId(arr,id){for(var i=0;i<arr.length;i++)if(arr[i].id===id)return arr[i];return null;}
function cliente(id){return porId(DB.clientes,id);}
function servicio(id){return porId(DB.servicios,id);}
function persona(id){return porId(DB.personal,id);}
function recurso(id){return id?porId(DB.recursos,id):null;}
function noShows(clienteId){return DB.citas.filter(function(c){
 return c.clienteId===clienteId&&c.estado==="no-presentado";}).length;}
function citasDe(f){return DB.citas.filter(function(c){return c.fecha===f;})
 .sort(function(a,b){return mins(a.hora)-mins(b.hora)||a.hora.localeCompare(b.hora);});}

/* Ocupación: minutos de citas vivas / minutos atendibles del personal activo */
function minutosDisponibles(fecha){
 var neg=DB.negocio;if(!neg)return 0;
 if((neg.diasCerrados||[]).indexOf(diaSemana(fecha))>=0)return 0;
 return DB.personal.filter(function(p){return p.activo&&p.dias.indexOf(diaSemana(fecha))>=0;})
  .reduce(function(a,p){
   var ini=Math.max(mins(p.inicio),mins(neg.abre)),fin=Math.min(mins(p.fin),mins(neg.cierra));
   var m=Math.max(0,fin-ini);
   if(p.descansoIni&&p.descansoFin)
    m-=Math.max(0,Math.min(mins(p.descansoFin),fin)-Math.max(mins(p.descansoIni),ini));
   return a+Math.max(0,m);},0);
}
function reporte(desde,hasta){
 var cs=DB.citas.filter(function(c){return c.fecha>=desde&&c.fecha<=hasta;});
 var vivas=cs.filter(citaOcupa);
 var disp=0,f=desde;
 while(f<=hasta){disp+=minutosDisponibles(f);f=sumaDias(f,1);}
 var ocup=vivas.reduce(function(a,c){return a+c.dur;},0);
 var esperado=vivas.reduce(function(a,c){return a+c.precio;},0);
 var cobrado=cs.reduce(function(a,c){return a+pagadoCita(c);},0);
 var senas=cs.reduce(function(a,c){return a+(c.pagos||[]).filter(function(p){return p.tipo==="sena";})
   .reduce(function(x,p){return x+p.monto;},0);},0);
 function agrupa(clave,nombre){
  var m={};
  vivas.forEach(function(c){var k=clave(c);if(k==null)return;
   m[k]=m[k]||{nombre:nombre(c),n:0,total:0};m[k].n++;m[k].total+=c.precio;});
  return Object.keys(m).map(function(k){return m[k];})
   .sort(function(a,b){return b.total-a.total;});
 }
 var horas={};
 vivas.forEach(function(c){var h=Math.floor(mins(c.hora)/60);horas[h]=(horas[h]||0)+1;});
 return {desde:desde,hasta:hasta,citas:cs.length,vivas:vivas.length,
  completadas:cs.filter(function(c){return c.estado==="completada";}).length,
  canceladas:cs.filter(function(c){return c.estado==="cancelada";}).length,
  noPresentados:cs.filter(function(c){return c.estado==="no-presentado";}).length,
  ocupacion:disp?Math.min(100,Math.round(ocup/disp*100)):0,minutosOcupados:ocup,minutosDisponibles:disp,
  esperado:esperado,cobrado:cobrado,senas:senas,
  saldo:vivas.reduce(function(a,c){return a+Math.max(0,saldoCita(c));},0),
  ticket:vivas.length?Math.round(esperado/vivas.length):0,
  porServicio:agrupa(function(c){return c.servicioId;},
    function(c){var s=servicio(c.servicioId);return s?s.nombre:"Servicio retirado";}),
  porCategoria:agrupa(function(c){var s=servicio(c.servicioId);return s?s.categoria:"Sin categoría";},
    function(c){var s=servicio(c.servicioId);return s?s.categoria:"Sin categoría";}),
  porPersonal:agrupa(function(c){return c.personalId;},
    function(c){var p=persona(c.personalId);return p?p.nombre:"Persona retirada";}),
  horasPico:Object.keys(horas).map(function(h){return {hora:+h,n:horas[h]};})
    .sort(function(a,b){return a.hora-b.hora;})};
}

/* ---------- validación estricta de respaldo ---------- */
function esStr(x,max){return typeof x==="string"&&x.length<=(max||300);}
function esNum(x,a,b){return typeof x==="number"&&isFinite(x)&&x>=a&&x<=b;}
function validarRespaldo(d){
 function mal(m){return {ok:false,error:m};}
 if(!d||typeof d!=="object"||Array.isArray(d))return mal("El archivo no es un respaldo de Agenda sin comisión.");
 if(d.v!==1)return mal("La versión del respaldo no se reconoce.");
 var listas=["personal","servicios","recursos","clientes","citas","audit"];
 for(var i=0;i<listas.length;i++)
  if(!Array.isArray(d[listas[i]])||d[listas[i]].length>20000)
   return mal("La lista «"+listas[i]+"» está dañada.");
 if(d.negocio!==null){
  var n=d.negocio;
  if(!n||typeof n!=="object"||!esStr(n.nombre,120)||!n.nombre.trim()||!esStr(n.rubro,80)||
     !esHora(n.abre)||!esHora(n.cierra)||mins(n.abre)>=mins(n.cierra)||
     !Array.isArray(n.diasCerrados)||!esNum(n.intervalo,5,240))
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
 var j,x;
 for(j=0;j<d.personal.length;j++){x=d.personal[j];
  if(!esStr(x.nombre,120)||!x.nombre.trim()||!esStr(x.rol,120)||!Array.isArray(x.dias)||
     !x.dias.every(function(v){return esNum(v,0,6);})||!esHora(x.inicio)||!esHora(x.fin)||
     typeof x.activo!=="boolean")return mal("Una persona del equipo está dañada.");}
 for(j=0;j<d.servicios.length;j++){x=d.servicios[j];
  if(!esStr(x.nombre,120)||!x.nombre.trim()||!esStr(x.categoria,80)||!x.categoria.trim()||
     !esNum(x.dur,5,720)||!esNum(x.precio,0,100000000)||!esNum(x.buffer||0,0,240)||
     ["ninguna","pct","monto"].indexOf(x.senaTipo)<0||!esNum(x.senaValor||0,0,100000000)||
     typeof x.activo!=="boolean")return mal("Un servicio está dañado.");}
 for(j=0;j<d.recursos.length;j++){x=d.recursos[j];
  if(!esStr(x.nombre,120)||!x.nombre.trim()||!esStr(x.tipo,80)||typeof x.activo!=="boolean")
   return mal("Un espacio está dañado.");}
 for(j=0;j<d.clientes.length;j++){x=d.clientes[j];
  if(!esStr(x.nombre,120)||!x.nombre.trim()||!esStr(x.notas||"",1000)||(x.tel&&!normPhone(x.tel)))
   return mal("Un cliente está dañado.");}
 for(j=0;j<d.citas.length;j++){x=d.citas[j];
  if(!ids.clientes[x.clienteId]||!ids.servicios[x.servicioId]||!ids.personal[x.personalId]||
     (x.recursoId&&!ids.recursos[x.recursoId])||!esFecha(x.fecha)||!esHora(x.hora)||
     !esNum(x.dur,5,720)||!esNum(x.buffer||0,0,240)||!esNum(x.precio,0,100000000)||
     !ESTADOS[x.estado]||!Array.isArray(x.pagos)||!esStr(x.notas||"",1000))
   return mal("Una cita está dañada o apunta a datos que no existen.");
  for(var q=0;q<x.pagos.length;q++){var p=x.pagos[q];
   if(!p||!esNum(p.monto,1,100000000)||["sena","pago"].indexOf(p.tipo)<0||
      !esStr(p.metodo||"",40)||!esStr(p.ref||"",120))return mal("Un pago está dañado.");}}
 for(j=0;j<d.audit.length;j++){x=d.audit[j];
  if(!esStr(x.ts,40)||!esStr(x.tipo,60)||!esStr(x.detalle,600))return mal("El historial está dañado.");}
 return {ok:true};
}
/* Configuración PÚBLICA del enlace de solicitud: jamás clientes, citas ni historial */
function configPublica(){
 var n=DB.negocio;
 return {t:"agenda-solicitud",v:1,
  negocio:{nombre:n.nombre,rubro:n.rubro,wa:n.wa,direccion:n.direccion||"",
   abre:n.abre,cierra:n.cierra,diasCerrados:n.diasCerrados||[],intervalo:n.intervalo,
   politicaSena:n.politicaSena||"",politicaCancel:n.politicaCancel||""},
  servicios:DB.servicios.filter(function(s){return s.activo;}).map(function(s){
   return {id:s.id,nombre:s.nombre,categoria:s.categoria,dur:s.dur,precio:s.precio,
    buffer:s.buffer||0,senaTipo:s.senaTipo,senaValor:s.senaValor||0};}),
  personal:DB.personal.filter(function(p){return p.activo;}).map(function(p){
   return {id:p.id,nombre:p.nombre,rol:p.rol,dias:p.dias,inicio:p.inicio,fin:p.fin,
    descansoIni:p.descansoIni||"",descansoFin:p.descansoFin||""};})};
}
function validarPublica(d){
 if(!d||d.t!=="agenda-solicitud"||d.v!==1||!d.negocio)return false;
 var n=d.negocio;
 if(!esStr(n.nombre,120)||!n.nombre.trim()||!normPhone(n.wa)||!esHora(n.abre)||!esHora(n.cierra)||
    !Array.isArray(n.diasCerrados)||!esNum(n.intervalo,5,240))return false;
 if(!Array.isArray(d.servicios)||!d.servicios.length||d.servicios.length>300||
    !Array.isArray(d.personal)||!d.personal.length||d.personal.length>300)return false;
 return d.servicios.every(function(s){return s&&esStr(s.id,60)&&esStr(s.nombre,120)&&
   esStr(s.categoria,80)&&esNum(s.dur,5,720)&&esNum(s.precio,0,100000000);})&&
  d.personal.every(function(p){return p&&esStr(p.id,60)&&esStr(p.nombre,120)&&
   Array.isArray(p.dias)&&esHora(p.inicio)&&esHora(p.fin);});
}

/* ---------- iconos SVG (sin emojis) ---------- */
var ICONOS={
 hoy:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.2 2"/>',
 agenda:'<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M7.5 14h3M13.5 14h3M7.5 17.5h3"/>',
 clientes:'<circle cx="9" cy="8.5" r="3.5"/><path d="M3 20c.8-3.4 3.1-5 6-5s5.2 1.6 6 5M16 5.6a3.5 3.5 0 0 1 0 5.8M18.5 15.4c1.5.8 2.4 2.3 2.8 4.6"/>',
 reportes:'<path d="M4 20V10M10 20V4.5M16 20v-8M21 20H3"/>',
 mas:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
 mas2:'<path d="M12 5v14M5 12h14"/>',
 wa:'<path d="M12 3.5a8.5 8.5 0 0 0-7.3 12.8L3.5 20.5l4.3-1.1A8.5 8.5 0 1 0 12 3.5Z"/><path d="M8.8 8.2c.3 3.4 3.6 6.7 7 7l1.6-1.7-2.7-1.3-1.2 1a8.6 8.6 0 0 1-2.7-2.7l1-1.2L10.5 6.6 8.8 8.2Z"/>',
 silla:'<path d="M7 3.5v8h10v-8M5.5 11.5h13l-1 4h-11l-1-4ZM7 15.5 6 20.5M17 15.5l1 5M12 15.5v5"/>',
 tijera:'<circle cx="6" cy="6.5" r="2.8"/><circle cx="6" cy="17.5" r="2.8"/><path d="M8.2 8.3 20 19M8.2 15.7 20 5"/>',
 enlace:'<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 1 0-6.4-6.4l-1.5 1.5M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 1 0 6.4 6.4l1.5-1.5"/>',
 dinero:'<rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="3.2"/><path d="M6.5 9.5h.01M17.5 14.5h.01"/>',
 historial:'<path d="M4 5v5h5M4.5 10a8 8 0 1 1-1 6"/><path d="M12 8v4.5l3 1.8"/>',
 ajustes:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
 ayuda:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3A2.7 2.7 0 1 1 12 12.5v1.5M12 17.2h.01"/>',
 respaldo:'<path d="M12 3.5v11M7.5 10.5 12 15l4.5-4.5M4 19.5h16"/>',
 campana:'<path d="M6 16.5v-5a6 6 0 0 1 12 0v5l1.5 3h-15L6 16.5ZM10 20.5a2.2 2.2 0 0 0 4 0"/>',
 check:'<path d="M4.5 12.5 9.5 17.5 19.5 6.5"/>',
 doc:'<path d="M6 3h8l4 4v14H6V3ZM14 3v4h4M9 12h6M9 16h6"/>'
};
function icono(n,t){return '<svg width="'+(t||26)+'" height="'+(t||26)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONOS[n]||"")+"</svg>";}
function logoSVG(){return '<svg width="30" height="30" viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="9" width="38" height="34" rx="7" fill="#0d5c55"/><rect x="5" y="9" width="38" height="10" rx="5" fill="#e06a2c"/><rect x="13" y="4" width="5" height="11" rx="2.5" fill="#083f3a"/><rect x="30" y="4" width="5" height="11" rx="2.5" fill="#083f3a"/><path d="M14 31l6.5 6.5L35 23" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';}
function iniciales(n){return String(n||"?").trim().split(/\s+/).slice(0,2)
 .map(function(x){return x[0]||"";}).join("").toUpperCase();}
function avatar(n){var s=0;String(n).split("").forEach(function(c){s+=c.charCodeAt(0);});
 return '<span class="avatar c'+((s%4)+1)+'" aria-hidden="true">'+esc(iniciales(n))+"</span>";}
function tagEstado(e){return '<span class="tag '+ESTADO_TAG[e]+'">'+esc(ESTADOS[e])+"</span>";}
function vacio(t,d,btn){return '<div class="empty"><p class="big">'+esc(t)+"</p><p class=\"muted\">"+esc(d)+"</p>"+(btn||"")+"</div>";}
function volver(destino,texto){return '<button class="back noprint" data-act="ir" data-v="'+destino+'">‹ '+esc(texto||"Volver")+"</button>";}

/* ---------- navegación, toast, borradores ---------- */
var view="hoy", P={};
var F={fecha:hoyISO(),persona:"",estado:"",qAgenda:"",qClientes:"",qHist:"",
 qPersonal:"",qServicios:"",periodo:"7"};
var clientePublico=null;
function ir(v,p){view=v;P=p||{};render();window.scrollTo(0,0);}
var toastTimer=null,undoSnapshot=null;
function toast(msg,conDeshacer){
 var t=document.getElementById("toast");
 t.innerHTML='<div class="box"><p>'+esc(msg)+"</p>"+
  (conDeshacer?'<button data-act="deshacer">Deshacer</button>':"")+"</div>";
 t.className="show";
 clearTimeout(toastTimer);
 toastTimer=setTimeout(function(){t.className="";undoSnapshot=null;},conDeshacer?5500:3800);
}
function snapshot(){undoSnapshot=JSON.stringify(DB);}
function borradores(){try{return JSON.parse(localStorage.getItem(DRAFT_KEY)||"{}");}catch(e){return {};}}
function guardarBorrador(form){
 var k=form.getAttribute("data-draft");if(!k)return;
 var all=borradores(),d={},fd=new FormData(form);
 fd.forEach(function(v,n){if(d[n]!==undefined){if(!Array.isArray(d[n]))d[n]=[d[n]];d[n].push(v);}else d[n]=v;});
 form.querySelectorAll('input[type="checkbox"]').forEach(function(c){
  if(c.name&&d[c.name]===undefined&&c.name!=="dias"&&c.name!=="diasCerrados")d[c.name]="";});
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

/* ---------- campos de formulario ---------- */
function campo(lbl,nombre,valor,op){
 op=op||{};
 return '<label for="f-'+nombre+'">'+esc(lbl)+(op.hint?'<span class="hint">'+esc(op.hint)+"</span>":"")+"</label>"+
 '<input id="f-'+nombre+'" name="'+nombre+'" type="'+(op.type||"text")+'" value="'+esc(valor==null?"":valor)+'"'+
 (op.cls?' class="'+op.cls+'"':"")+(op.ph?' placeholder="'+esc(op.ph)+'"':"")+
 (op.mode?' inputmode="'+op.mode+'"':"")+(op.min!=null?' min="'+op.min+'"':"")+
 (op.max!=null?' max="'+op.max+'"':"")+(op.step?' step="'+op.step+'"':"")+
 (op.maxlen?' maxlength="'+op.maxlen+'"':"")+(op.auto?' autocomplete="'+op.auto+'"':"")+(op.rerender?' data-rerender="1"':"")+
 ' aria-describedby="err-'+nombre+'"><p class="ferr" id="err-'+nombre+'" hidden></p>';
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
 return '<div class="days" role="group" aria-label="Días">'+[1,2,3,4,5,6,0].map(function(d){
  return '<label class="day"><input type="checkbox" name="'+nombre+'" value="'+d+'"'+
   (sel.indexOf(String(d))>=0?" checked":"")+'><span>'+DIAS_C[d]+"</span></label>";}).join("")+"</div>"+
  '<p class="ferr" id="err-'+nombre+'" hidden></p>';
}
function mostrarErrores(errores){
 var primero=null;
 Object.keys(errores).forEach(function(n){
  var e=document.getElementById("err-"+n);
  if(e){e.textContent=errores[n];e.hidden=false;}
  var f=document.getElementById("f-"+n);
  if(f){f.setAttribute("aria-invalid","true");if(!primero)primero=f;}
 });
 if(primero)primero.focus();
 return Object.keys(errores).length>0;
}
function datosForm(form){
 var d={},fd=new FormData(form);
 fd.forEach(function(v,n){if(d[n]!==undefined){if(!Array.isArray(d[n]))d[n]=[d[n]];d[n].push(v);}else d[n]=v;});
 return d;
}
function comoLista(v){return v==null?[]:(Array.isArray(v)?v:[v]);}

/* ---------- marco ---------- */
var NAV=[["hoy","Hoy","hoy"],["agenda","Agenda","agenda"],["clientes","Clientes","clientes"],
 ["reportes","Reportes","reportes"],["mas","Más","mas"]];
function navActual(){
 if(["personal","servicios","recursos","enlace","historial","ajustes","ayuda","respaldo","persona-form","servicio-form","recurso-form"].indexOf(view)>=0)return "mas";
 if(["cliente","cliente-form"].indexOf(view)>=0)return "clientes";
 if(["cita","cita-form","comprobante","pago-form","reprogramar","recordatorios","senas"].indexOf(view)>=0)return "agenda";
 return view;
}
function render(){
 var app=document.getElementById("app");
 if(clientePublico){app.innerHTML=vistaPublica();return;}
 if(!DB.negocio){app.innerHTML=view==="configurar"?vistaConfigurar():vistaBienvenida();return;}
 var vistas={hoy:vistaHoy,agenda:vistaAgenda,clientes:vistaClientes,cliente:vistaCliente,
  "cliente-form":vistaClienteForm,reportes:vistaReportes,mas:vistaMas,personal:vistaPersonal,
  "persona-form":vistaPersonaForm,servicios:vistaServicios,"servicio-form":vistaServicioForm,
  recursos:vistaRecursos,"recurso-form":vistaRecursoForm,cita:vistaCita,"cita-form":vistaCitaForm,
  "pago-form":vistaPagoForm,reprogramar:vistaReprogramar,comprobante:vistaComprobante,
  enlace:vistaEnlace,historial:vistaHistorial,ajustes:vistaAjustes,ayuda:vistaAyuda,
  respaldo:vistaRespaldo,recordatorios:vistaRecordatorios,senas:vistaSenas,confirmar:vistaConfirmar};
 var fn=vistas[view]||vistaHoy;
 var cta=(view==="hoy"||view==="agenda")?
  '<div class="sticky-cta noprint"><div class="in"><button class="btn coral huge" data-act="nueva-cita">'+
  icono("mas2",24)+' Nueva cita</button></div></div>':"";
 app.innerHTML=
 '<header class="top"><div class="top-in"><span class="logo">'+logoSVG()+'</span>'+
 '<div class="grow"><h1>'+esc(DB.negocio.nombre)+'</h1><p class="sub">Agenda sin comisión · PixelAndina</p></div>'+
 '<span class="pilltop">0% comisión</span></div>'+
 (navigator.onLine?"":'<div class="offline">Sin conexión: tu agenda sigue funcionando en este dispositivo.</div>')+
 "</header>"+
 (DB.ejemplo?'<div class="examplebar"><div class="in"><p>Estás viendo un <strong>ejemplo ficticio</strong>. Nada de esto es real.</p>'+
  '<button class="btn sec auto" data-act="borrar-ejemplo">Borrar ejemplo</button></div></div>':"")+
 '<main class="wrap">'+fn()+"</main>"+cta+
 '<nav class="bottom" aria-label="Principal"><div class="in">'+NAV.map(function(n){
  return '<button data-act="ir" data-v="'+n[0]+'"'+(navActual()===n[0]?' aria-current="page"':"")+
   '><span class="ic">'+icono(n[2])+"</span>"+n[1]+"</button>";}).join("")+"</div></nav>";
}
function renderConFoco(id){
 var el=document.getElementById(id),pos=el&&el.selectionStart;
 render();
 var n=document.getElementById(id);
 if(n){n.focus();try{n.setSelectionRange(pos,pos);}catch(e){}}
}

/* ---------- primera vez ---------- */
function vistaBienvenida(){
 return '<header class="top"><div class="top-in"><span class="logo">'+logoSVG()+
 '</span><div class="grow"><h1>Agenda sin comisión</h1><p class="sub">PixelAndina</p></div></div></header>'+
 '<main class="wrap"><section class="hero-lite"><h2>Tu agenda llena, sin pagar comisión por cada cliente</h2>'+
 '<p>Citas, equipo ilimitado, señas y recordatorios por WhatsApp para salones, clínicas y veterinarias.</p>'+
 '<span class="cero">0% de comisión · personal ilimitado</span></section>'+
 '<div class="feats">'+
  [["agenda","Día claro, sin choques","La app bloquea sola los cruces de persona y de silla o cabina."],
   ["wa","WhatsApp de 1 toque","Confirmación y recordatorio ya escritos, sin créditos ni cobros por mensaje."],
   ["dinero","Seña con comprobante","Anticipo, saldo y comprobante claro para que nadie te deje plantado."],
   ["enlace","Enlace de solicitud","Tus clientes piden cita con tu marca y tú confirmas por WhatsApp."],
   ["reportes","Números para decidir","Ocupación, ingresos, horas pico y quién llena más la agenda."],
   ["check","Sin registro, sin internet","Funciona en este dispositivo. Tus datos no salen de aquí."]]
  .map(function(f){return '<div class="feat">'+icono(f[0])+'<div><span class="t">'+f[1]+
   '</span><br><span class="d">'+f[2]+"</span></div></div>";}).join("")+"</div>"+
 '<div class="stack"><button class="btn coral huge" data-act="ir" data-v="configurar">Configurar mi negocio</button>'+
 '<button class="btn sec huge" data-act="cargar-ejemplo">Ver un ejemplo primero</button></div>'+
 '<p class="note"><strong>Precio claro:</strong> montaje $ 49–69 + $ 19/mes por local, sillas y personal ilimitados, <strong>0% de comisión</strong>. Aquí no hay paywall ni cobros sorpresa.</p>'+
 '<p class="muted small">Versión '+VERSION+' ('+BUILD+') · PixelAndina. Esta versión guarda los datos solo en este dispositivo: no sincroniza entre teléfonos ni confirma reservas automáticamente.</p></main>';
}
function vistaConfigurar(){
 var v=conBorrador("configurar",{nombre:"",rubro:"",wa:"",abre:"09:00",cierra:"18:00",
  persona:"",rol:"",servicio:"",categoria:"",dur:"45",precio:""});
 return '<header class="top"><div class="top-in"><span class="logo">'+logoSVG()+
 '</span><div class="grow"><h1>Agenda sin comisión</h1><p class="sub">PixelAndina</p></div></div></header>'+
 '<main class="wrap"><div class="formwrap">'+volver("hoy","Volver")+
 '<h2>Tu negocio, en menos de un minuto</h2><p class="lead">Sin registro ni contraseña. Después puedes agregar todo tu equipo y servicios.</p>'+
 avisoBorrador(v)+
 '<form data-form="configurar" data-draft="configurar" novalidate>'+
 '<fieldset><legend>El negocio</legend>'+
 campo("Nombre del negocio","nombre",v.nombre,{ph:"Ej.: Salón Brisa",maxlen:120,auto:"organization"})+
 selector("Rubro","rubro",v.rubro,[["","Elige el rubro…"]].concat(RUBROS.map(function(r){return [r,r];})))+
 campo("WhatsApp del negocio","wa",v.wa,{type:"tel",mode:"tel",ph:"099 123 4567",hint:"Celular de Ecuador. Sin él no se puede crear el enlace de solicitud.",auto:"tel"})+
 '<div class="row"><div>'+campo("Abre","abre",v.abre,{type:"time"})+"</div><div>"+
 campo("Cierra","cierra",v.cierra,{type:"time"})+"</div></div></fieldset>"+
 '<fieldset><legend>Primera persona y primer servicio</legend>'+
 campo("Quién atiende","persona",v.persona,{ph:"Ej.: Valeria Torres",maxlen:120})+
 campo("Su rol o especialidad","rol",v.rol,{ph:"Ej.: Colorista",maxlen:120})+
 campo("Servicio","servicio",v.servicio,{ph:"Ej.: Corte y cepillado",maxlen:120})+
 campo("Categoría del servicio","categoria",v.categoria,{ph:"Ej.: Cabello",maxlen:80,hint:"Sirve para agrupar tus reportes. Escríbela tú: no la adivinamos."})+
 '<div class="row"><div>'+campo("Duración (minutos)","dur",v.dur,{type:"number",min:5,max:720,step:5,mode:"numeric"})+"</div><div>"+
 campo("Precio (USD)","precio",v.precio,{mode:"decimal",ph:"15,00"})+"</div></div></fieldset>"+
 '<div class="stack"><button class="btn coral huge" type="submit">Abrir mi agenda</button></div></form></div></main>';
}

/* ---------- panel Hoy ---------- */
function tarjetaCita(c){
 var cl=cliente(c.clienteId),s=servicio(c.servicioId),p=persona(c.personalId),r=recurso(c.recursoId);
 var saldo=saldoCita(c);
 return '<button class="cita '+c.estado+'" data-act="cita" data-id="'+c.id+'">'+
 '<span class="top-r"><span class="t">'+fmtHora(c.hora)+" · "+esc(cl?cl.nombre:"Cliente")+"</span>"+tagEstado(c.estado)+"</span>"+
 '<span class="d">'+esc(s?s.nombre:"Servicio")+" · "+fmtDur(c.dur)+" · con "+esc(p?p.nombre:"—")+
 (r?" · "+esc(r.nombre):"")+"<br>"+fmtMoney(c.precio)+
 (pagadoCita(c)>0?" · pagado "+fmtMoney(pagadoCita(c)):"")+
 (saldo>0&&citaOcupa(c)?' · <strong>saldo '+fmtMoney(saldo)+"</strong>":saldo<=0?" · pagada completa":"")+
 "</span></button>";
}
function huecosHoy(fecha){
 /* Huecos de 45+ minutos por persona activa, para ofrecerlos */
 var neg=DB.negocio,out=[];
 if((neg.diasCerrados||[]).indexOf(diaSemana(fecha))>=0)return out;
 DB.personal.filter(function(p){return p.activo&&p.dias.indexOf(diaSemana(fecha))>=0;}).forEach(function(p){
  var ocupados=DB.citas.filter(function(c){return c.fecha===fecha&&c.personalId===p.id&&citaOcupa(c);})
   .map(function(c){return [mins(c.hora),mins(c.hora)+c.dur+(c.buffer||0)];})
   .sort(function(a,b){return a[0]-b[0];});
  if(p.descansoIni&&p.descansoFin)ocupados.push([mins(p.descansoIni),mins(p.descansoFin)]);
  ocupados.sort(function(a,b){return a[0]-b[0];});
  var cur=Math.max(mins(p.inicio),mins(neg.abre)),fin=Math.min(mins(p.fin),mins(neg.cierra));
  if(fecha===hoyISO()){var ahora=new Date();cur=Math.max(cur,ahora.getHours()*60+ahora.getMinutes());}
  ocupados.forEach(function(o){
   if(o[0]-cur>=45)out.push({persona:p,desde:cur,hasta:Math.min(o[0],fin)});
   cur=Math.max(cur,o[1]);});
  if(fin-cur>=45)out.push({persona:p,desde:cur,hasta:fin});
 });
 return out.sort(function(a,b){return a.desde-b.desde;});
}
function citasSenasPorCobrar(){
 var f=hoyISO();
 return DB.citas.filter(function(c){
   return c.fecha>=f&&citaOcupa(c)&&c.estado!=="completada"&&pagadoCita(c)===0&&
    senaSugerida(servicio(c.servicioId))>0;})
  .sort(function(a,b){return a.fecha.localeCompare(b.fecha)||mins(a.hora)-mins(b.hora);});
}
function vistaHoy(){
 var f=hoyISO(),cs=citasDe(f),vivas=cs.filter(citaOcupa);
 var r=reporte(f,f);
 var ahora=new Date(),mAhora=ahora.getHours()*60+ahora.getMinutes();
 var proxima=vivas.filter(function(c){return mins(c.hora)+c.dur>=mAhora&&c.estado!=="completada";})[0];
 var senasPorCobrar=citasSenasPorCobrar();
 var sinConfirmar=DB.citas.filter(function(c){return c.fecha>=f&&c.fecha<=sumaDias(f,2)&&c.estado==="pendiente";});
 var noRecientes=DB.citas.filter(function(c){return c.estado==="no-presentado"&&c.fecha>=sumaDias(f,-14);});
 var huecos=huecosHoy(f);
 var cerrado=(DB.negocio.diasCerrados||[]).indexOf(diaSemana(f))>=0;
 function kpi(lbl,num,det,cls,act){
  return '<button class="kpi '+(cls||"")+'" data-act="'+act+'"><span class="lbl">'+lbl+
   '</span><div class="num">'+num+'</div><span class="det">'+det+"</span></button>";}
 var alertas=[];
 if(sinConfirmar.length)alertas.push(["",""+sinConfirmar.length,"Citas sin confirmar (hoy a 2 días)","Confírmalas por WhatsApp antes de que se caigan.","recordatorios"]);
 if(senasPorCobrar.length)alertas.push(["red",""+senasPorCobrar.length,"Citas futuras sin seña","Sin anticipo es donde más plantan. Pide la seña hoy.","senas"]);
 if(noRecientes.length)alertas.push(["red",""+noRecientes.length,"No se presentaron (14 días)","Revisa quiénes son antes de volver a agendarlos.","clientes"]);
 if(huecos.length)alertas.push(["teal",""+huecos.length,"Huecos libres hoy de 45 min o más",
   "El primero: "+fmtHora(hm(huecos[0].desde))+" con "+huecos[0].persona.nombre+".","agenda"]);
 return '<h2>Hoy · '+esc(fmtFecha(f))+"</h2>"+
 (cerrado?'<p class="warnbox"><strong>Hoy el negocio está cerrado</strong> según tus ajustes. Igual puedes agendar para otros días.</p>':"")+
 '<section class="kpis k5" aria-label="Resumen de hoy">'+
 kpi("Citas hoy",vivas.length,cs.length-vivas.length?(cs.length-vivas.length)+" canceladas o no presentadas":"todas vivas","","agenda")+
 kpi("Próxima cita",proxima?fmtHora(proxima.hora):"—",
   proxima?esc((cliente(proxima.clienteId)||{}).nombre||"")+" · "+esc((servicio(proxima.servicioId)||{}).nombre||""):"nada más por hoy","coral",proxima?"cita-proxima":"agenda")+
 kpi("Ocupación",r.ocupacion+"%",fmtDur(r.minutosOcupados)+" de "+fmtDur(r.minutosDisponibles)+" atendibles","blue","reportes")+
 kpi("Ingresos esperados",fmtMoney(r.esperado),"cobrado "+fmtMoney(r.cobrado),"","reportes")+
 kpi("Señas por cobrar",senasPorCobrar.length,fmtMoney(senasPorCobrar.reduce(function(a,c){
   return a+senaSugerida(servicio(c.servicioId));},0))+" en anticipos sugeridos","amber","senas")+
 "</section>"+
 '<div class="cols"><div>'+
 '<h3>La agenda de hoy</h3>'+
 (cs.length?cs.map(tarjetaCita).join(""):
  vacio("Hoy no hay citas todavía","Toca Nueva cita o comparte tu enlace de solicitud para empezar a llenar el día."))+
 '</div><aside>'+
 (alertas.length?'<h3>Necesita tu ojo</h3><div class="alerts">'+alertas.map(function(a){
   return '<button class="alert '+a[0]+'" data-act="'+a[4]+'"><span class="n">'+a[1]+
    '</span><span class="grow"><strong>'+esc(a[2])+'</strong><span class="d">'+esc(a[3])+
    '</span></span><span class="chev">›</span></button>';}).join("")+"</div>":
  '<div class="okbox"><strong>Todo en orden.</strong> Sin citas por confirmar ni señas pendientes.</div>')+
 '<h3>Acciones frecuentes</h3><div class="actions" style="grid-template-columns:1fr 1fr">'+
  [["recordatorios","campana","Recordatorios","WhatsApp de 1 toque"],
   ["enlace","enlace","Enlace de solicitud","Para tu perfil y estados"],
   ["nuevo-cliente","clientes","Nuevo cliente","Ficha e historial"],
   ["reportes","reportes","Reportes","Ocupación e ingresos"]]
  .map(function(a){return '<button class="act" data-act="'+a[0]+'">'+icono(a[1])+
   '<span>'+a[2]+'<span class="d">'+a[3]+"</span></span></button>";}).join("")+"</div>"+
 (huecos.length?'<h3>Huecos para ofrecer hoy</h3><div class="list">'+huecos.slice(0,4).map(function(h){
   return '<button class="item" data-act="cita-en" data-fecha="'+f+'" data-hora="'+hm(h.desde)+
    '" data-persona="'+h.persona.id+'">'+avatar(h.persona.nombre)+
    '<span class="grow"><span class="t">'+fmtHora(hm(h.desde))+" – "+fmtHora(hm(h.hasta))+
    '</span><br><span class="d">'+esc(h.persona.nombre)+" libre · "+fmtDur(h.hasta-h.desde)+
    '</span></span><span class="tag teal">Agendar</span></button>';}).join("")+"</div>":"")+
 "</aside></div>";
}

/* ---------- agenda del día ---------- */
function vistaAgenda(){
 var f=F.fecha,neg=DB.negocio;
 var cerrado=(neg.diasCerrados||[]).indexOf(diaSemana(f))>=0;
 var cs=citasDe(f).filter(function(c){
  if(F.persona&&c.personalId!==F.persona)return false;
  if(F.estado&&c.estado!==F.estado)return false;
  if(F.qAgenda){var q=F.qAgenda.toLowerCase();
   var texto=[(cliente(c.clienteId)||{}).nombre,(servicio(c.servicioId)||{}).nombre,
    (persona(c.personalId)||{}).nombre,c.notas].join(" ").toLowerCase();
   if(texto.indexOf(q)<0)return false;}
  return true;});
 var slots=[],ini=mins(neg.abre),fin=mins(neg.cierra),paso=neg.intervalo||30;
 for(var m=ini;m<fin;m+=paso)slots.push(m);
 var enSlot={};
 cs.forEach(function(c){
  var s=slots.filter(function(x){return x<=mins(c.hora);}).pop();
  if(s==null)s=slots[0];
  (enSlot[s]=enSlot[s]||[]).push(c);});
 var pFiltro=F.persona?persona(F.persona):null;
 function estadoSlot(m){
  if(cerrado)return "Cerrado";
  var gente=pFiltro?[pFiltro]:DB.personal.filter(function(p){return p.activo;});
  var trabajan=gente.filter(function(p){return p.dias.indexOf(diaSemana(f))>=0&&
    m>=mins(p.inicio)&&m<mins(p.fin);});
  if(!trabajan.length)return pFiltro?"No trabaja a esta hora":"Nadie atiende a esta hora";
  var libres=trabajan.filter(function(p){
   return !(p.descansoIni&&p.descansoFin&&m>=mins(p.descansoIni)&&m<mins(p.descansoFin));});
  if(!libres.length)return "Descanso";
  return null;
 }
 return '<h2>Agenda</h2>'+
 '<div class="daynav"><button class="navb" data-act="dia" data-n="-1" aria-label="Día anterior">‹</button>'+
 '<div class="dia"><div class="t">'+esc(fmtFecha(f))+'</div><div class="d">'+
 (f===hoyISO()?"Hoy":f===sumaDias(hoyISO(),1)?"Mañana":fmtFechaCorta(f))+" · "+
 cs.length+(cs.length===1?" cita":" citas")+"</div></div>"+
 '<button class="navb" data-act="dia" data-n="1" aria-label="Día siguiente">›</button></div>'+
 '<details class="filtros"'+((F.qAgenda||F.estado)?" open":"")+'><summary>Buscar y filtrar</summary><div class="body">'+
 '<div class="row"><div><label for="f-fecha-agenda">Ir a una fecha</label>'+
 '<input type="date" id="f-fecha-agenda" value="'+f+'" data-change="fecha-agenda"></div>'+
 '<div style="display:flex;align-items:flex-end"><button class="btn sec" data-act="dia-hoy">Hoy</button></div></div>'+
 '<div class="searchbar"><label for="q-agenda">Buscar cliente, servicio o persona</label>'+
 '<input type="search" id="q-agenda" value="'+esc(F.qAgenda)+'" data-buscar="qAgenda" placeholder="Escribe para buscar…"></div>'+
 '<div class="chips" role="group" aria-label="Filtrar por persona">'+
 '<button class="chip" data-act="filtro-persona" data-id="" aria-pressed="'+(!F.persona)+'">Todo el equipo</button>'+
 DB.personal.filter(function(p){return p.activo;}).map(function(p){
  return '<button class="chip" data-act="filtro-persona" data-id="'+p.id+'" aria-pressed="'+(F.persona===p.id)+'">'+esc(p.nombre)+"</button>";}).join("")+"</div>"+
 '<label for="f-estado-agenda">Estado</label><select id="f-estado-agenda" data-change="estado-agenda">'+
 '<option value="">Todos los estados</option>'+
 Object.keys(ESTADOS).map(function(e){return '<option value="'+e+'"'+(F.estado===e?" selected":"")+">"+ESTADOS[e]+"</option>";}).join("")+"</select>"+"</div></details>"+
 (cerrado?'<p class="warnbox"><strong>Este día el negocio cierra.</strong> Se muestra igual por si quedó algo agendado.</p>':"")+
 (F.qAgenda||F.estado?
   (cs.length?'<h3>Resultados</h3>'+cs.map(tarjetaCita).join(""):
    vacio("Sin resultados","Ninguna cita de este día coincide con la búsqueda o el estado elegido."))
  :'<ul class="tl">'+slots.map(function(m){
    var aqui=enSlot[m]||[],off=estadoSlot(m);
    return '<li class="slot '+(aqui.length?"busy":off?"off":"")+'"><span class="hora">'+hm(m)+
     '</span><span class="dot" aria-hidden="true"></span><div>'+
     aqui.map(tarjetaCita).join("")+
     (off?'<div class="offbox">'+esc(off)+"</div>":
      '<button class="free" data-act="cita-en" data-fecha="'+f+'" data-hora="'+hm(m)+'"'+
      (F.persona?' data-persona="'+F.persona+'"':"")+'>+ Libre · agendar a las '+fmtHora(hm(m))+"</button>")+
     "</div></li>";}).join("")+"</ul>");
}

/* ---------- recordatorios ---------- */
function msgCita(c,tipo){
 var neg=DB.negocio,cl=cliente(c.clienteId),s=servicio(c.servicioId),p=persona(c.personalId);
 var saldo=saldoCita(c);
 var base="Hola "+(cl?cl.nombre.split(" ")[0]:"")+", te escribimos de "+neg.nombre+". ";
 var det="Tu cita de "+(s?s.nombre:"servicio")+" es el "+fmtFecha(c.fecha)+" a las "+fmtHora(c.hora)+
  " con "+(p?p.nombre:"nuestro equipo")+(neg.direccion?" en "+neg.direccion:"")+".";
 var plata=pagadoCita(c)>0?
   " Ya tenemos tu anticipo de "+fmtMoney(pagadoCita(c))+"; el saldo es "+fmtMoney(Math.max(0,saldo))+".":
   (senaSugerida(s)>0?" Para apartar tu espacio pedimos una seña de "+fmtMoney(senaSugerida(s))+
    " (total "+fmtMoney(c.precio)+").":" El total es "+fmtMoney(c.precio)+".");
 return tipo==="confirmacion"?
  base+"Tu cita quedó agendada. "+det+plata+" Si necesitas cambiarla, avísanos por aquí.":
  base+"Te recordamos tu cita. "+det+plata+" ¿Nos confirmas que vienes?";
}
function botonWA(tel,msg,texto){
 if(!tel||!normPhone(tel))return "";
 return '<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/'+normPhone(tel)+
  "?text="+encodeURIComponent(msg)+'">'+icono("wa",22)+" "+esc(texto)+"</a>";
}
function vistaRecordatorios(){
 var f=hoyISO();
 var cs=DB.citas.filter(function(c){return c.fecha>=f&&c.fecha<=sumaDias(f,2)&&
   ["pendiente","confirmada"].indexOf(c.estado)>=0;})
  .sort(function(a,b){return a.fecha.localeCompare(b.fecha)||mins(a.hora)-mins(b.hora);});
 return volver("hoy","Hoy")+'<h2>Recordatorios</h2>'+
 '<p class="lead">Citas de hoy a 2 días. Cada botón abre WhatsApp con el mensaje ya escrito: tú lo revisas y lo envías. Nada se manda solo.</p>'+
 (DB.negocio.recordatorioHoras?'<p class="note small">Tu ajuste: recordar '+DB.negocio.recordatorioHoras+
   ' horas antes. Es una guía para ti; esta versión no envía mensajes automáticos.</p>':"")+
 (cs.length?cs.map(function(c){
   var cl=cliente(c.clienteId);
   return '<div class="card"><p style="margin:0"><strong>'+esc(fmtFechaCorta(c.fecha))+" · "+fmtHora(c.hora)+
    "</strong> "+tagEstado(c.estado)+'</p><p>'+esc(cl?cl.nombre:"")+" · "+
    esc((servicio(c.servicioId)||{}).nombre||"")+" con "+esc((persona(c.personalId)||{}).nombre||"")+"</p>"+
    (cl&&cl.tel?'<div class="row">'+botonWA(cl.tel,msgCita(c,"recordatorio"),"Recordar por WhatsApp")+
      '<button class="btn sec" data-act="cita" data-id="'+c.id+'">Ver cita</button></div>':
     '<p class="warnbox">Este cliente no tiene WhatsApp válido guardado.</p><div class="row">'+
      '<button class="btn sec" data-act="editar-cliente" data-id="'+c.clienteId+'">Agregar su WhatsApp</button>'+
      '<button class="btn sec" data-act="cita" data-id="'+c.id+'">Ver cita</button></div>')+
    "</div>";}).join(""):
  vacio("Nada por recordar","No hay citas pendientes ni confirmadas de hoy a 2 días."));
}

function vistaSenas(){
 var cs=citasSenasPorCobrar();
 var total=cs.reduce(function(a,c){return a+senaSugerida(servicio(c.servicioId));},0);
 return volver("hoy","Hoy")+'<h2>Señas por cobrar</h2>'+
 '<p class="lead">Solo citas de hoy en adelante, sin ningún pago y cuyo servicio pide seña. '+
 cs.length+(cs.length===1?" cita":" citas")+" · "+fmtMoney(total)+" en anticipos sugeridos.</p>"+
 (cs.length?cs.map(function(c){
   var cl=cliente(c.clienteId),sv=servicio(c.servicioId);
   return '<div class="card"><p style="margin:0"><strong>'+esc(fmtFechaCorta(c.fecha))+" · "+fmtHora(c.hora)+
    "</strong> "+tagEstado(c.estado)+'</p><p>'+esc(cl?cl.nombre:"Cliente")+" · "+
    esc(sv?sv.nombre:"Servicio")+" con "+esc((persona(c.personalId)||{}).nombre||"")+
    '<br>Seña sugerida <strong>'+fmtMoney(senaSugerida(sv))+"</strong> · total "+fmtMoney(c.precio)+"</p>"+
    '<div class="row">'+(cl&&cl.tel?botonWA(cl.tel,msgCita(c,"recordatorio"),"Pedir seña por WhatsApp"):
     '<p class="warnbox">Este cliente no tiene WhatsApp válido guardado.</p>')+
    '<button class="btn sec" data-act="pago" data-id="'+c.id+'">Registrar seña</button>'+
    '<button class="btn sec" data-act="cita" data-id="'+c.id+'">Ver cita</button></div></div>';
  }).join(""):
  vacio("Ninguna seña pendiente","Todas las citas futuras que piden seña ya tienen un pago registrado."));
}

/* ---------- cita: crear / editar ---------- */
function vistaCitaForm(){
 var c=P.id?porId(DB.citas,P.id):null;
 if(P.id&&!c)return volver("agenda","Agenda")+vacio("Esa cita ya no existe","Pudo haberse borrado. Vuelve a la agenda.");
 var servicios=DB.servicios.filter(function(s){return s.activo||(c&&s.id===c.servicioId);});
 var gente=DB.personal.filter(function(p){return p.activo||(c&&p.id===c.personalId);});
 if(!servicios.length||!gente.length)
  return volver("agenda","Agenda")+'<h2>Nueva cita</h2>'+
   vacio("Falta preparar la agenda","Necesitas al menos una persona activa y un servicio activo.",
   '<div class="stack"><button class="btn" data-act="ir" data-v="personal">Equipo</button>'+
   '<button class="btn sec" data-act="ir" data-v="servicios">Servicios</button></div>');
 var k=c?"cita-"+c.id:"cita-nueva";
 var v=conBorrador(k,c?{clienteId:c.clienteId,servicioId:c.servicioId,personalId:c.personalId,
    recursoId:c.recursoId||"",fecha:c.fecha,hora:c.hora,estado:c.estado,notas:c.notas||"",
    nuevoNombre:"",nuevoTel:"",sena:"",metodo:"",ref:"",confirmoNoShow:""}:
   {clienteId:P.clienteId||"",servicioId:"",personalId:P.persona||"",recursoId:"",
    fecha:P.fecha||F.fecha||hoyISO(),hora:P.hora||"",estado:"pendiente",notas:"",
    nuevoNombre:"",nuevoTel:"",sena:"",metodo:"",ref:"",confirmoNoShow:""});
 var s=v.servicioId?servicio(v.servicioId):null;
 var cl=v.clienteId&&v.clienteId!=="__nuevo"?cliente(v.clienteId):null;
 var ns=cl?noShows(cl.id):0, limite=DB.negocio.limiteNoShow||3;
 var precio=c&&c.servicioId===v.servicioId?c.precio:(s?s.precio:null);
 return volver(c?"agenda":"agenda","Agenda")+'<div class="formwrap">'+
 '<h2>'+(c?"Editar cita":"Nueva cita")+"</h2>"+avisoBorrador(v)+
 '<form data-form="cita" data-draft="'+k+'" data-id="'+(c?c.id:"")+'" novalidate>'+
 selector("Cliente","clienteId",v.clienteId,
  [["","Elige el cliente…"],["__nuevo","+ Cliente nuevo"]].concat(
   DB.clientes.slice().sort(function(a,b){return a.nombre.localeCompare(b.nombre);})
    .map(function(x){return [x.id,x.nombre+(x.tel?" · "+fmtPhone(x.tel):"")];})),{rerender:true})+
 (v.clienteId==="__nuevo"?
   campo("Nombre del cliente nuevo","nuevoNombre",v.nuevoNombre,{maxlen:120,auto:"name"})+
   campo("Su WhatsApp","nuevoTel",v.nuevoTel,{type:"tel",mode:"tel",ph:"099 123 4567",hint:"Celular de Ecuador, para confirmar y recordar."}):"")+
 (cl&&cl.bloqueado?'<p class="err">Este cliente está bloqueado en tu agenda. Desbloquéalo en su ficha si quieres agendarlo.</p>':"")+
 (cl&&ns>=limite?'<p class="warnbox"><strong>Ojo:</strong> '+esc(cl.nombre)+" no se presentó "+ns+
   " veces (tu límite es "+limite+"). "+
   (DB.negocio.antiNoShow==="bloquear"?"Tu ajuste bloquea agendarlo de nuevo.":
    "Pide seña antes de apartarle el espacio.")+"</p>"+
   (DB.negocio.antiNoShow!=="bloquear"?
    '<label class="check"><input type="checkbox" name="confirmoNoShow" value="1"'+
    (v.confirmoNoShow?" checked":"")+'><span>Sí, quiero agendarlo igual</span></label>'+
    '<p class="ferr" id="err-confirmoNoShow" hidden></p>':""):"")+
 selector("Servicio","servicioId",v.servicioId,
  [["","Elige el servicio…"]].concat(servicios.map(function(x){
   return [x.id,x.nombre+" · "+fmtDur(x.dur)+" · "+fmtMoney(x.precio)];})),{rerender:true})+
 (s?'<p class="note">Dura <strong>'+fmtDur(s.dur)+"</strong>"+
   (s.buffer?" + "+s.buffer+" min de margen":"")+" · precio <strong>"+fmtMoney(precio)+"</strong>"+
   (c&&c.servicioId===v.servicioId?" (congelado al agendar)":"")+
   (senaSugerida(s)?" · seña sugerida <strong>"+fmtMoney(senaSugerida(s))+"</strong>":"")+"</p>":"")+
 selector("Quién atiende","personalId",v.personalId,
  [["","Elige la persona…"]].concat(gente.map(function(x){
   return [x.id,x.nombre+(x.rol?" · "+x.rol:"")];})))+
 (DB.recursos.filter(function(r){return r.activo||(c&&r.id===c.recursoId);}).length?
  selector("Espacio (opcional)","recursoId",v.recursoId,
   [["","Sin espacio asignado"]].concat(DB.recursos.filter(function(r){return r.activo||(c&&r.id===c.recursoId);})
    .map(function(r){return [r.id,r.nombre+(r.tipo?" · "+r.tipo:"")];})),
   {hint:"Silla, cabina o consultorio. La app evita que dos citas lo usen a la vez."}):"")+
 '<div class="row"><div>'+campo("Fecha","fecha",v.fecha,{type:"date"})+"</div><div>"+
 campo("Hora","hora",v.hora,{type:"time"})+"</div></div>"+
 selector("Estado","estado",v.estado,Object.keys(ESTADOS).map(function(e){return [e,ESTADOS[e]];}))+
 (!c?'<fieldset><legend>Seña recibida (si ya te la pagaron)</legend>'+
   campo("Monto de la seña (USD)","sena",v.sena,{mode:"decimal",ph:s&&senaSugerida(s)?moneyInput(senaSugerida(s)):"0,00",
    hint:"Déjalo vacío si todavía no hay anticipo. No inventamos pagos."})+
   selector("Método","metodo",v.metodo,[["","Elige el método…"]].concat(METODOS.map(function(m){return [m,m];})))+
   campo("Referencia o comprobante","ref",v.ref,{maxlen:120,ph:"Ej.: transferencia 8841"})+"</fieldset>":"")+
 area("Notas","notas",v.notas,"Alergias, preferencias, lo que pidió…")+
 '<p class="ferr" id="err-general" hidden></p>'+
 '<div class="stack"><button class="btn coral huge" type="submit">'+(c?"Guardar cambios":"Agendar cita")+"</button></div>"+
 "</form></div>";
}
function validarCita(d,existente){
 var e={},s=servicio(d.servicioId),p=persona(d.personalId);
 var cl=d.clienteId&&d.clienteId!=="__nuevo"?cliente(d.clienteId):null;
 if(!d.clienteId)e.clienteId="Elige el cliente o crea uno nuevo.";
 if(d.clienteId==="__nuevo"){
  if(!String(d.nuevoNombre||"").trim())e.nuevoNombre="Escribe el nombre del cliente.";
  if(d.nuevoTel&&!normPhone(d.nuevoTel))e.nuevoTel="Ese WhatsApp no parece un celular de Ecuador (09 y 8 dígitos más).";
 }
 if(d.clienteId&&d.clienteId!=="__nuevo"&&!cl)e.clienteId="Ese cliente ya no existe.";
 if(cl&&cl.bloqueado&&!existente)e.clienteId="Este cliente está bloqueado. Desbloquéalo en su ficha primero.";
 if(cl&&!existente&&noShows(cl.id)>=(DB.negocio.limiteNoShow||3)){
  if(DB.negocio.antiNoShow==="bloquear")e.clienteId="Alcanzó tu límite de inasistencias y tu ajuste lo bloquea.";
  else if(!d.confirmoNoShow)e.confirmoNoShow="Marca que quieres agendarlo igual, o elige otro cliente.";
 }
 if(!s)e.servicioId="Elige el servicio.";
 if(!p)e.personalId="Elige quién atiende.";
 if(!esFecha(d.fecha))e.fecha="Elige una fecha válida.";
 if(!esHora(d.hora))e.hora="Elige una hora válida.";
 if(!ESTADOS[d.estado])e.estado="Elige un estado.";
 var sena=0;
 if(!existente&&String(d.sena||"").trim()){
  sena=parseMoney(d.sena);
  if(sena==null||sena<=0)e.sena="Escribe un monto válido, por ejemplo 10,00.";
  else if(s&&sena>s.precio)e.sena="La seña no puede pasar del precio ("+fmtMoney(s.precio)+").";
  if(!d.metodo)e.metodo="Elige cómo te pagaron la seña.";
 }
 if(s&&p&&esFecha(d.fecha)&&esHora(d.hora)&&citaOcupa({estado:d.estado})){
  var eh=errorHorario(DB.negocio,p,d.fecha,d.hora,s.dur);
  if(eh)e.hora=eh;
  else{
   var ch=buscarChoque(DB.citas,{fecha:d.fecha,hora:d.hora,dur:s.dur,buffer:s.buffer||0,
     personalId:p.id,recursoId:d.recursoId||""},existente?existente.id:null);
   if(ch){var o=ch.cita;
    e.hora="Choca con la cita de "+((cliente(o.clienteId)||{}).nombre||"otro cliente")+
     " a las "+fmtHora(o.hora)+" ("+((servicio(o.servicioId)||{}).nombre||"servicio")+", "+
     fmtDur(o.dur)+(o.buffer?" + "+o.buffer+" min de margen":"")+")"+
     (ch.por==="recurso"?" en el mismo espacio":" con la misma persona")+
     ". Elige otra hora, persona o espacio.";}
  }
 }
 return {errores:e,sena:sena||0,servicio:s,persona:p,cliente:cl};
}

/* ---------- detalle de cita ---------- */
function vistaCita(){
 var c=porId(DB.citas,P.id);
 if(!c)return volver("agenda","Agenda")+vacio("Esa cita ya no existe","Vuelve a la agenda.");
 var cl=cliente(c.clienteId),s=servicio(c.servicioId),p=persona(c.personalId),r=recurso(c.recursoId);
 var saldo=saldoCita(c);
 var siguientes={"pendiente":[["confirmada","Confirmar cita"],["no-presentado","No se presentó"]],
  "confirmada":[["en-atencion","Empezar atención"],["no-presentado","No se presentó"]],
  "en-atencion":[["completada","Completar cita"]],
  "completada":[],"cancelada":[["pendiente","Reactivar como pendiente"]],
  "no-presentado":[["pendiente","Reactivar como pendiente"]]}[c.estado]||[];
 return volver("agenda","Agenda")+
 '<h2>'+esc(cl?cl.nombre:"Cliente")+"</h2>"+
 '<p class="lead">'+esc(fmtFecha(c.fecha))+" · "+fmtHora(c.hora)+" – "+fmtHora(hm(mins(c.hora)+c.dur))+" "+tagEstado(c.estado)+"</p>"+
 '<div class="cols"><div><div class="card">'+
 '<div class="kv"><span class="k">Servicio</span><span class="v">'+esc(s?s.nombre:"—")+" ("+fmtDur(c.dur)+(c.buffer?" + "+c.buffer+" min margen":"")+")</span></div>"+
 '<div class="kv"><span class="k">Atiende</span><span class="v">'+esc(p?p.nombre:"—")+(p&&p.rol?" · "+esc(p.rol):"")+"</span></div>"+
 (r?'<div class="kv"><span class="k">Espacio</span><span class="v">'+esc(r.nombre)+"</span></div>":"")+
 '<div class="kv"><span class="k">Cliente</span><span class="v">'+esc(cl?cl.nombre:"—")+(cl&&cl.tel?" · "+fmtPhone(cl.tel):"")+"</span></div>"+
 (cl&&noShows(cl.id)?'<div class="kv"><span class="k">Inasistencias</span><span class="v">'+noShows(cl.id)+"</span></div>":"")+
 (c.notas?'<div class="kv"><span class="k">Notas</span><span class="v">'+esc(c.notas)+"</span></div>":"")+
 '<div class="kv"><span class="k">Precio (congelado)</span><span class="v">'+fmtMoney(c.precio)+"</span></div>"+
 '<div class="kv"><span class="k">Pagado</span><span class="v">'+fmtMoney(pagadoCita(c))+"</span></div>"+
 '<div class="kv"><span class="k">Saldo</span><span class="v big">'+fmtMoney(Math.max(0,saldo))+"</span></div></div>"+
 '<h3>Pagos</h3>'+
 ((c.pagos||[]).length?'<div class="list">'+c.pagos.map(function(x){
   return '<div class="item"><span class="grow"><span class="t">'+(x.tipo==="sena"?"Seña":"Pago")+" · "+esc(x.metodo)+
    '</span><br><span class="d">'+esc(fmtFechaCorta(x.fecha))+(x.ref?" · Ref. "+esc(x.ref):"")+
    '</span></span><span class="amt">'+fmtMoney(x.monto)+"</span></div>";}).join("")+"</div>":
  '<p class="muted">Todavía no hay pagos registrados.</p>')+
 '</div><aside>'+
 '<div class="stack">'+
 siguientes.map(function(x,i){return '<button class="btn '+(i===0?"coral":"sec")+
   '" data-act="estado-cita" data-id="'+c.id+'" data-estado="'+x[0]+'">'+x[1]+"</button>";}).join("")+
 (saldo>0&&citaOcupa(c)?'<button class="btn" data-act="pago" data-id="'+c.id+'">'+icono("dinero",22)+" Registrar pago o seña</button>":"")+
 (cl&&cl.tel?botonWA(cl.tel,msgCita(c,"confirmacion"),"Confirmar por WhatsApp")+
   botonWA(cl.tel,msgCita(c,"recordatorio"),"Recordatorio por WhatsApp"):
  '<p class="warnbox">Sin WhatsApp válido del cliente no hay botón de WhatsApp. Agrégalo en su ficha.</p>')+
 '<button class="btn sec" data-act="comprobante" data-id="'+c.id+'">'+icono("doc",22)+" Comprobante</button>"+
 '<button class="btn sec" data-act="editar-cita" data-id="'+c.id+'">Editar cita</button>'+
 (citaOcupa(c)?'<button class="btn sec" data-act="reprogramar" data-id="'+c.id+'">Reprogramar</button>':"")+
 '<button class="btn sec" data-act="cliente" data-id="'+c.clienteId+'">Ficha del cliente</button>'+
 (c.estado!=="cancelada"?'<button class="btn danger" data-act="cancelar-cita" data-id="'+c.id+'">Cancelar cita</button>':"")+
 "</div></aside></div>";
}
function vistaPagoForm(){
 var c=porId(DB.citas,P.id);if(!c)return volver("agenda","Agenda")+vacio("Esa cita ya no existe","");
 var k="pago-"+c.id,saldo=saldoCita(c);
 var v=conBorrador(k,{tipo:pagadoCita(c)===0?"sena":"pago",monto:"",metodo:"",ref:""});
 return volver("agenda","Agenda")+'<div class="formwrap"><h2>Registrar pago</h2>'+
 '<p class="lead">'+esc((cliente(c.clienteId)||{}).nombre||"")+" · "+esc((servicio(c.servicioId)||{}).nombre||"")+
 ' · saldo <strong>'+fmtMoney(saldo)+"</strong></p>"+avisoBorrador(v)+
 '<form data-form="pago" data-draft="'+k+'" data-id="'+c.id+'" novalidate>'+
 selector("Qué es","tipo",v.tipo,[["sena","Seña / anticipo"],["pago","Pago (parcial o total)"]])+
 campo("Monto (USD)","monto",v.monto,{mode:"decimal",cls:"money",ph:"Escribe el monto",
  hint:"Saldo completo: "+fmtMoney(saldo)})+
 selector("Método","metodo",v.metodo,[["","Elige el método…"]].concat(METODOS.map(function(m){return [m,m];})))+
 campo("Referencia o comprobante","ref",v.ref,{maxlen:120,ph:"Ej.: transferencia 8841"})+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar pago</button>'+
 '<button class="btn sec" type="button" data-act="pago-total" data-monto="'+moneyInput(saldo)+'">Poner el saldo completo ('+fmtMoney(saldo)+")</button></div></form></div>";
}
function vistaReprogramar(){
 var c=porId(DB.citas,P.id);if(!c)return volver("agenda","Agenda")+vacio("Esa cita ya no existe","");
 var k="repro-"+c.id;
 var v=conBorrador(k,{fecha:c.fecha,hora:c.hora});
 return volver("agenda","Agenda")+'<div class="formwrap"><h2>Reprogramar cita</h2>'+
 '<p class="lead">'+esc((cliente(c.clienteId)||{}).nombre||"")+" · "+esc((servicio(c.servicioId)||{}).nombre||"")+
 " · ahora: "+esc(fmtFechaCorta(c.fecha))+" "+fmtHora(c.hora)+" La seña y los pagos se conservan.</p>"+avisoBorrador(v)+
 '<form data-form="reprogramar" data-draft="'+k+'" data-id="'+c.id+'" novalidate>'+
 '<div class="row"><div>'+campo("Nueva fecha","fecha",v.fecha,{type:"date"})+"</div><div>"+
 campo("Nueva hora","hora",v.hora,{type:"time"})+"</div></div>"+
 '<div class="stack"><button class="btn coral huge" type="submit">Mover la cita</button></div></form></div>';
}
function textoComprobante(c){
 var neg=DB.negocio,cl=cliente(c.clienteId),s=servicio(c.servicioId),p=persona(c.personalId);
 return neg.nombre+"\nComprobante de cita y anticipo\n\n"+
 "Cliente: "+(cl?cl.nombre:"")+"\nServicio: "+(s?s.nombre:"")+"\nAtiende: "+(p?p.nombre:"")+
 "\nFecha: "+fmtFecha(c.fecha)+" a las "+fmtHora(c.hora)+
 (neg.direccion?"\nDirección: "+neg.direccion:"")+
 "\n\nPrecio: "+fmtMoney(c.precio)+"\nPagado: "+fmtMoney(pagadoCita(c))+
 ((c.pagos||[]).map(function(x){return "\n · "+(x.tipo==="sena"?"Seña":"Pago")+" "+fmtMoney(x.monto)+
   " ("+x.metodo+(x.ref?", ref. "+x.ref:"")+", "+fmtFechaCorta(x.fecha)+")";}).join(""))+
 "\nSaldo por pagar: "+fmtMoney(Math.max(0,saldoCita(c)))+
 (neg.politicaCancel?"\n\nCancelaciones: "+neg.politicaCancel:"")+
 "\n\nComprobante interno del negocio, no es factura del SRI. Agenda sin comisión · PixelAndina";
}
function vistaComprobante(){
 var c=porId(DB.citas,P.id);if(!c)return volver("agenda","Agenda")+vacio("Esa cita ya no existe","");
 var neg=DB.negocio,cl=cliente(c.clienteId),s=servicio(c.servicioId),p=persona(c.personalId),r=recurso(c.recursoId);
 return volver("agenda","Agenda")+'<div class="formwrap"><h2 class="noprint">Comprobante</h2>'+
 '<section class="receipt" aria-label="Comprobante de cita"><div class="rhead">'+logoSVG()+
 '<div class="neg">'+esc(neg.nombre)+'</div><p class="muted small">Comprobante de cita y anticipo'+
 (neg.direccion?"<br>"+esc(neg.direccion):"")+"</p></div>"+
 '<div class="kv"><span class="k">Cliente</span><span class="v">'+esc(cl?cl.nombre:"")+"</span></div>"+
 '<div class="kv"><span class="k">Servicio</span><span class="v">'+esc(s?s.nombre:"")+" · "+fmtDur(c.dur)+"</span></div>"+
 '<div class="kv"><span class="k">Atiende</span><span class="v">'+esc(p?p.nombre:"")+(r?" · "+esc(r.nombre):"")+"</span></div>"+
 '<div class="kv"><span class="k">Fecha y hora</span><span class="v">'+esc(fmtFecha(c.fecha))+", "+fmtHora(c.hora)+"</span></div>"+
 '<div class="kv"><span class="k">Estado</span><span class="v">'+ESTADOS[c.estado]+"</span></div>"+
 '<div class="kv"><span class="k">Precio</span><span class="v">'+fmtMoney(c.precio)+"</span></div>"+
 (c.pagos||[]).map(function(x){return '<div class="kv"><span class="k">'+(x.tipo==="sena"?"Seña":"Pago")+
   " · "+esc(x.metodo)+(x.ref?" · ref. "+esc(x.ref):"")+" · "+esc(fmtFechaCorta(x.fecha))+
   '</span><span class="v">'+fmtMoney(x.monto)+"</span></div>";}).join("")+
 '<div class="saldo"><span class="muted">Saldo por pagar</span><div class="num">'+
 fmtMoney(Math.max(0,saldoCita(c)))+"</div></div>"+
 (neg.politicaCancel?'<p class="small muted">Cancelaciones: '+esc(neg.politicaCancel)+"</p>":"")+
 '<p class="small muted">Comprobante interno del negocio; no es factura electrónica del SRI.</p></section>'+
 '<div class="stack noprint">'+
 (cl&&cl.tel?botonWA(cl.tel,textoComprobante(c),"Enviar por WhatsApp al cliente"):"")+
 '<button class="btn" data-act="imprimir">Imprimir o guardar PDF</button>'+
 '<button class="btn sec" data-act="descargar-comprobante" data-id="'+c.id+'">Descargar texto</button>'+
 '<button class="btn sec" data-act="compartir-comprobante" data-id="'+c.id+'">Compartir o copiar</button>'+
 "</div></div>";
}

/* ---------- clientes ---------- */
function vistaClientes(){
 var q=F.qClientes.toLowerCase();
 var cs=DB.clientes.filter(function(c){return !q||
   (c.nombre+" "+(c.tel||"")+" "+(c.notas||"")).toLowerCase().indexOf(q)>=0;})
  .sort(function(a,b){return a.nombre.localeCompare(b.nombre);});
 return '<h2>Clientes</h2><p class="lead">'+DB.clientes.length+
 (DB.clientes.length===1?" cliente":" clientes")+" · historial, preferencias e inasistencias en cada ficha.</p>"+
 '<div class="searchbar"><label for="q-clientes">Buscar por nombre o teléfono</label>'+
 '<input type="search" id="q-clientes" value="'+esc(F.qClientes)+'" data-buscar="qClientes" placeholder="Escribe para buscar…"></div>'+
 '<div class="stack"><button class="btn coral" data-act="nuevo-cliente">'+icono("mas2",22)+" Nuevo cliente</button></div>"+
 (cs.length?'<div class="list">'+cs.slice(0,200).map(function(c){
   var ns=noShows(c.id),n=DB.citas.filter(function(x){return x.clienteId===c.id;}).length;
   return '<button class="item" data-act="cliente" data-id="'+c.id+'">'+avatar(c.nombre)+
    '<span class="grow"><span class="t">'+esc(c.nombre)+'</span> '+
    (c.bloqueado?'<span class="tag bad">Bloqueado</span>':ns>=(DB.negocio.limiteNoShow||3)?'<span class="tag warn">Planta seguido</span>':"")+
    '<br><span class="d">'+(c.tel?fmtPhone(c.tel):"Sin WhatsApp")+" · "+n+(n===1?" cita":" citas")+
    (ns?" · "+ns+" inasistencia"+(ns>1?"s":""):"")+'</span></span><span class="chev">›</span></button>';}).join("")+"</div>"+
   (cs.length>200?'<p class="muted small">Se muestran 200 de '+cs.length+"; busca para afinar.</p>":""):
  vacio(F.qClientes?"Sin resultados":"Todavía no hay clientes",
   F.qClientes?"Ningún cliente coincide con esa búsqueda.":"Crea el primero o agrégalo al momento de agendar una cita."));
}
function vistaCliente(){
 var c=cliente(P.id);if(!c)return volver("clientes","Clientes")+vacio("Ese cliente ya no existe","");
 var cs=DB.citas.filter(function(x){return x.clienteId===c.id;})
  .sort(function(a,b){return b.fecha.localeCompare(a.fecha)||mins(b.hora)-mins(a.hora);});
 var gastado=cs.reduce(function(a,x){return a+pagadoCita(x);},0);
 var ns=noShows(c.id);
 return volver("clientes","Clientes")+
 '<div style="display:flex;gap:14px;align-items:center;margin-top:10px">'+avatar(c.nombre)+
 '<div><h2 style="margin:0">'+esc(c.nombre)+'</h2><p class="lead">'+
 (c.tel?fmtPhone(c.tel):"Sin WhatsApp guardado")+(c.bloqueado?' · <span class="tag bad">Bloqueado</span>':"")+"</p></div></div>"+
 '<section class="kpis"><div class="kpi"><span class="lbl">Citas</span><div class="num">'+cs.length+'</div><span class="det">en total</span></div>'+
 '<div class="kpi blue"><span class="lbl">Pagado</span><div class="num">'+fmtMoney(gastado)+'</div><span class="det">señas y pagos</span></div>'+
 '<div class="kpi '+(ns?"amber":"")+'"><span class="lbl">Inasistencias</span><div class="num">'+ns+'</div><span class="det">tu límite: '+(DB.negocio.limiteNoShow||3)+"</span></div>"+
 '<div class="kpi coral"><span class="lbl">Saldo abierto</span><div class="num">'+
 fmtMoney(cs.filter(citaOcupa).reduce(function(a,x){return a+Math.max(0,saldoCita(x));},0))+'</div><span class="det">en citas vivas</span></div></section>'+
 (c.notas?'<div class="card"><strong>Notas y preferencias</strong><p>'+esc(c.notas)+"</p></div>":"")+
 '<div class="row"><button class="btn coral" data-act="cita-cliente" data-id="'+c.id+'">Agendar cita</button>'+
 '<button class="btn sec" data-act="editar-cliente" data-id="'+c.id+'">Editar ficha</button></div>'+
 '<div class="stack">'+
 (c.tel?botonWA(c.tel,"Hola "+c.nombre.split(" ")[0]+", te escribimos de "+DB.negocio.nombre+". ","Escribir por WhatsApp"):"")+
 '<button class="btn '+(c.bloqueado?"sec":"danger")+'" data-act="bloquear-cliente" data-id="'+c.id+'">'+
 (c.bloqueado?"Desbloquear cliente":"Bloquear cliente (anti-plantón)")+"</button></div>"+
 '<h3>Historial de citas</h3>'+
 (cs.length?cs.map(function(x){return '<p class="small muted" style="margin:14px 0 2px">'+esc(fmtFechaCorta(x.fecha))+"</p>"+tarjetaCita(x);}).join(""):
  vacio("Sin citas todavía","Cuando agendes su primera cita aparecerá aquí con pagos y saldo."));
}
function vistaClienteForm(){
 var c=P.id?cliente(P.id):null,k=c?"cliente-"+c.id:"cliente-nuevo";
 var v=conBorrador(k,{nombre:c?c.nombre:"",tel:c&&c.tel?"0"+c.tel.slice(3):"",notas:c?c.notas||"":""});
 return volver("clientes","Clientes")+'<div class="formwrap"><h2>'+(c?"Editar cliente":"Nuevo cliente")+"</h2>"+
 avisoBorrador(v)+
 '<form data-form="cliente" data-draft="'+k+'" data-id="'+(c?c.id:"")+'" novalidate>'+
 campo("Nombre","nombre",v.nombre,{maxlen:120,auto:"name"})+
 campo("WhatsApp","tel",v.tel,{type:"tel",mode:"tel",ph:"099 123 4567",hint:"Celular de Ecuador. Sin él no habrá confirmación ni recordatorio."})+
 area("Notas y preferencias","notas",v.notas,"Alergias, color de siempre, cómo le gusta que lo atiendan…")+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar cliente</button>'+
 (c?'<button class="btn danger" type="button" data-act="borrar-cliente" data-id="'+c.id+'">Borrar cliente</button>':"")+
 "</div></form></div>";
}

/* ---------- equipo, servicios, espacios ---------- */
function vistaMas(){
 var items=[
  ["personal","clientes","Equipo","Personal ilimitado, horarios y descansos"],
  ["servicios","tijera","Servicios","Duración, precio, margen y seña"],
  ["recursos","silla","Espacios","Sillas, cabinas y consultorios"],
  ["enlace","enlace","Enlace de solicitud","Tus clientes piden cita con tu marca"],
  ["recordatorios","campana","Recordatorios","WhatsApp de 1 toque"],
  ["historial","historial","Historial","Todo movimiento importante, con búsqueda"],
  ["ajustes","ajustes","Ajustes del negocio","Horarios, políticas y WhatsApp"],
  ["respaldo","respaldo","Respaldo y exportaciones","JSON y CSV de citas, clientes y reportes"],
  ["ayuda","ayuda","Ayuda y precio","Preguntas reales y soporte PixelAndina"]];
 return '<h2>Más</h2><p class="lead">'+esc(DB.negocio.nombre)+" · "+esc(DB.negocio.rubro||"")+
 " · 0% de comisión, personal ilimitado.</p>"+
 '<div class="menu">'+items.map(function(i){
  return '<button class="item" data-act="ir" data-v="'+i[0]+'">'+icono(i[1])+
   '<span class="grow"><span class="t">'+i[2]+'</span><br><span class="d">'+i[3]+
   '</span></span><span class="chev">›</span></button>';}).join("")+"</div>"+
 '<p class="muted small">Agenda sin comisión '+VERSION+" ("+BUILD+") · PixelAndina. Datos solo en este dispositivo; no sincroniza entre teléfonos.</p>";
}
function vistaPersonal(){
 var q=F.qPersonal.toLowerCase();
 var ps=DB.personal.filter(function(p){return !q||(p.nombre+" "+p.rol).toLowerCase().indexOf(q)>=0;});
 return volver("mas","Más")+'<h2>Equipo</h2><p class="lead">Personal ilimitado, sin cobro por silla ni por persona.</p>'+
 '<div class="searchbar"><label for="q-personal">Buscar persona</label><input type="search" id="q-personal" value="'+
 esc(F.qPersonal)+'" data-buscar="qPersonal"></div>'+
 '<div class="stack"><button class="btn coral" data-act="nueva-persona">'+icono("mas2",22)+" Agregar persona</button></div>"+
 (ps.length?'<div class="list">'+ps.map(function(p){
  return '<button class="item" data-act="editar-persona" data-id="'+p.id+'">'+avatar(p.nombre)+
   '<span class="grow"><span class="t">'+esc(p.nombre)+'</span> '+
   (p.activo?'<span class="tag ok">Activa</span>':'<span class="tag grey">Inactiva</span>')+
   '<br><span class="d">'+esc(p.rol||"Sin rol")+" · "+p.dias.slice().sort(function(a,b){return ((a+6)%7)-((b+6)%7);})
     .map(function(d){return DIAS_C[d];}).join(" ")+" · "+fmtHora(p.inicio)+"–"+fmtHora(p.fin)+
   (p.descansoIni?" · descanso "+fmtHora(p.descansoIni)+"–"+fmtHora(p.descansoFin):"")+
   '</span></span><span class="chev">›</span></button>';}).join("")+"</div>":
  vacio("Sin personas","Agrega a quien atiende para poder agendar."));
}
function vistaPersonaForm(){
 var p=P.id?persona(P.id):null,k=p?"persona-"+p.id:"persona-nueva";
 var v=conBorrador(k,{nombre:p?p.nombre:"",rol:p?p.rol:"",dias:p?p.dias:[1,2,3,4,5,6],
  inicio:p?p.inicio:DB.negocio.abre,fin:p?p.fin:DB.negocio.cierra,
  descansoIni:p?p.descansoIni||"":"",descansoFin:p?p.descansoFin||"":"",
  activo:p?(p.activo?"1":""):"1"});
 return volver("personal","Equipo")+'<div class="formwrap"><h2>'+(p?"Editar persona":"Nueva persona")+"</h2>"+avisoBorrador(v)+
 '<form data-form="persona" data-draft="'+k+'" data-id="'+(p?p.id:"")+'" novalidate>'+
 campo("Nombre","nombre",v.nombre,{maxlen:120})+
 campo("Rol o especialidad","rol",v.rol,{maxlen:120,ph:"Ej.: Colorista, odontóloga, veterinario"})+
 '<label>Días que trabaja</label>'+diasCheck("dias",comoLista(v.dias))+
 '<div class="row"><div>'+campo("Empieza","inicio",v.inicio,{type:"time"})+"</div><div>"+
 campo("Termina","fin",v.fin,{type:"time"})+"</div></div>"+
 '<fieldset><legend>Descanso (opcional)</legend><div class="row"><div>'+
 campo("Desde","descansoIni",v.descansoIni,{type:"time"})+"</div><div>"+
 campo("Hasta","descansoFin",v.descansoFin,{type:"time"})+"</div></div>"+
 '<p class="small muted">Ninguna cita podrá caer en su descanso.</p></fieldset>'+
 '<label class="check"><input type="checkbox" name="activo" value="1"'+(v.activo?" checked":"")+
 '><span>Activa (se le pueden agendar citas)</span></label>'+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar persona</button>'+
 (p?'<button class="btn danger" type="button" data-act="borrar-persona" data-id="'+p.id+'">Borrar persona</button>':"")+
 "</div></form></div>";
}
function vistaServicios(){
 var q=F.qServicios.toLowerCase();
 var ss=DB.servicios.filter(function(s){return !q||(s.nombre+" "+s.categoria).toLowerCase().indexOf(q)>=0;});
 var cats={};
 ss.forEach(function(s){(cats[s.categoria]=cats[s.categoria]||[]).push(s);});
 return volver("mas","Más")+'<h2>Servicios</h2><p class="lead">Duración, margen entre citas y seña sugerida por servicio.</p>'+
 '<div class="searchbar"><label for="q-servicios">Buscar servicio o categoría</label><input type="search" id="q-servicios" value="'+
 esc(F.qServicios)+'" data-buscar="qServicios"></div>'+
 '<div class="stack"><button class="btn coral" data-act="nuevo-servicio">'+icono("mas2",22)+" Nuevo servicio</button></div>"+
 (ss.length?Object.keys(cats).sort().map(function(cat){
  return "<h3>"+esc(cat)+'</h3><div class="list">'+cats[cat].map(function(s){
   return '<button class="item" data-act="editar-servicio" data-id="'+s.id+'"><span class="grow">'+
    '<span class="t">'+esc(s.nombre)+'</span> '+(s.activo?'<span class="tag ok">Activo</span>':'<span class="tag grey">Inactivo</span>')+
    '<br><span class="d">'+fmtDur(s.dur)+(s.buffer?" + "+s.buffer+" min margen":"")+
    (senaSugerida(s)?" · seña "+fmtMoney(senaSugerida(s)):" · sin seña")+
    '</span></span><span class="amt">'+fmtMoney(s.precio)+"</span></button>";}).join("")+"</div>";}).join(""):
  vacio("Sin servicios","Crea tu primer servicio con duración y precio."));
}
function vistaServicioForm(){
 var s=P.id?servicio(P.id):null,k=s?"servicio-"+s.id:"servicio-nuevo";
 var v=conBorrador(k,{nombre:s?s.nombre:"",categoria:s?s.categoria:"",dur:s?s.dur:45,
  precio:s?moneyInput(s.precio):"",buffer:s?s.buffer||0:0,senaTipo:s?s.senaTipo:"",
  senaValor:s?(s.senaTipo==="monto"?moneyInput(s.senaValor):s.senaValor||""):"",
  activo:s?(s.activo?"1":""):"1"});
 return volver("servicios","Servicios")+'<div class="formwrap"><h2>'+(s?"Editar servicio":"Nuevo servicio")+"</h2>"+avisoBorrador(v)+
 '<form data-form="servicio" data-draft="'+k+'" data-id="'+(s?s.id:"")+'" novalidate>'+
 campo("Nombre del servicio","nombre",v.nombre,{maxlen:120,ph:"Ej.: Balayage, limpieza dental, vacuna"})+
 campo("Categoría","categoria",v.categoria,{maxlen:80,ph:"Ej.: Cabello",
  hint:"Obligatoria y escrita por ti: agrupa tus reportes sin adivinar."})+
 '<div class="row"><div>'+campo("Duración (minutos)","dur",v.dur,{type:"number",min:5,max:720,step:5,mode:"numeric"})+"</div><div>"+
 campo("Precio (USD)","precio",v.precio,{mode:"decimal",ph:"15,00"})+"</div></div>"+
 campo("Margen después de la cita (minutos)","buffer",v.buffer,{type:"number",min:0,max:240,step:5,mode:"numeric",
  hint:"Limpieza o respiro entre clientes. También bloquea choques."})+
 '<fieldset><legend>Seña sugerida</legend>'+
 selector("Cómo se calcula","senaTipo",v.senaTipo,
  [["","Elige…"],["ninguna","Sin seña"],["pct","Porcentaje del precio"],["monto","Monto fijo"]],{rerender:true})+
 (v.senaTipo==="pct"?campo("Porcentaje (%)","senaValor",v.senaValor,{type:"number",min:1,max:100,mode:"numeric",ph:"30"}):
  v.senaTipo==="monto"?campo("Monto de la seña (USD)","senaValor",v.senaValor,{mode:"decimal",ph:"10,00"}):"")+
 "</fieldset>"+
 '<label class="check"><input type="checkbox" name="activo" value="1"'+(v.activo?" checked":"")+
 '><span>Activo (se puede agendar y sale en el enlace)</span></label>'+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar servicio</button>'+
 (s?'<button class="btn danger" type="button" data-act="borrar-servicio" data-id="'+s.id+'">Borrar servicio</button>':"")+
 "</div></form></div>";
}
function vistaRecursos(){
 return volver("mas","Más")+'<h2>Espacios</h2><p class="lead">Sillas, cabinas o consultorios. Opcionales: si los asignas, la app impide usar el mismo espacio en dos citas a la vez.</p>'+
 '<div class="stack"><button class="btn coral" data-act="nuevo-recurso">'+icono("mas2",22)+" Nuevo espacio</button></div>"+
 (DB.recursos.length?'<div class="list">'+DB.recursos.map(function(r){
  return '<button class="item" data-act="editar-recurso" data-id="'+r.id+'">'+icono("silla")+
   '<span class="grow"><span class="t">'+esc(r.nombre)+'</span> '+
   (r.activo?'<span class="tag ok">Activo</span>':'<span class="tag grey">Inactivo</span>')+
   '<br><span class="d">'+esc(r.tipo||"Espacio")+'</span></span><span class="chev">›</span></button>';}).join("")+"</div>":
  vacio("Sin espacios todavía","Si atiendes en una sola silla puedes saltarte esto. Con varias cabinas, te salva de los cruces."));
}
function vistaRecursoForm(){
 var r=P.id?recurso(P.id):null,k=r?"recurso-"+r.id:"recurso-nuevo";
 var v=conBorrador(k,{nombre:r?r.nombre:"",tipo:r?r.tipo:"",activo:r?(r.activo?"1":""):"1"});
 return volver("recursos","Espacios")+'<div class="formwrap"><h2>'+(r?"Editar espacio":"Nuevo espacio")+"</h2>"+avisoBorrador(v)+
 '<form data-form="recurso" data-draft="'+k+'" data-id="'+(r?r.id:"")+'" novalidate>'+
 campo("Nombre","nombre",v.nombre,{maxlen:120,ph:"Ej.: Silla 2, Cabina facial, Consultorio 1"})+
 campo("Tipo","tipo",v.tipo,{maxlen:80,ph:"Silla, cabina, consultorio…"})+
 '<label class="check"><input type="checkbox" name="activo" value="1"'+(v.activo?" checked":"")+
 '><span>Activo</span></label>'+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar espacio</button>'+
 (r?'<button class="btn danger" type="button" data-act="borrar-recurso" data-id="'+r.id+'">Borrar espacio</button>':"")+
 "</div></form></div>";
}

/* ---------- reportes ---------- */
function rangoPeriodo(p){
 var f=hoyISO();
 if(p==="30")return [sumaDias(f,-29),f];
 if(p==="mes"){var d=parseFecha(f);
  return [fechaISO(new Date(d.getFullYear(),d.getMonth(),1)),
          fechaISO(new Date(d.getFullYear(),d.getMonth()+1,0))];}
 if(p==="proximos")return [f,sumaDias(f,13)];
 return [sumaDias(f,-6),f];
}
function barras(filas,valor,fmt,cls){
 if(!filas.length)return '<p class="muted">Sin datos en este periodo.</p>';
 var max=Math.max.apply(null,filas.map(valor).concat([1]));
 return filas.map(function(x){
  return '<div class="bar-row"><span class="lbl">'+esc(x.nombre)+'</span><span class="bar '+(cls||"")+
   '"><i style="width:'+Math.max(3,Math.round(valor(x)/max*100))+'%"></i></span><span class="v">'+
   fmt(x)+"</span></div>";}).join("");
}
function vistaReportes(){
 var rg=rangoPeriodo(F.periodo),r=reporte(rg[0],rg[1]);
 function kpi(l,n,d,cls){return '<div class="kpi '+(cls||"")+'"><span class="lbl">'+l+
  '</span><div class="num">'+n+'</div><span class="det">'+d+"</span></div>";}
 return '<h2>Reportes</h2>'+
 '<div class="chips" role="group" aria-label="Periodo">'+
 [["7","7 días"],["30","30 días"],["mes","Este mes"],["proximos","Próximos 14 días"]].map(function(p){
  return '<button class="chip" data-act="periodo" data-id="'+p[0]+'" aria-pressed="'+(F.periodo===p[0])+'">'+p[1]+"</button>";}).join("")+"</div>"+
 '<p class="lead">'+esc(fmtFechaCorta(rg[0]))+" al "+esc(fmtFechaCorta(rg[1]))+
 ". Ingresos esperados = precio de citas vivas; cobrado = señas y pagos registrados.</p>"+
 '<section class="kpis">'+
 kpi("Citas",r.vivas,r.completadas+" completadas")+
 kpi("Ocupación",r.ocupacion+"%",fmtDur(r.minutosOcupados)+" atendidos","blue")+
 kpi("Esperado",fmtMoney(r.esperado),"ticket promedio "+fmtMoney(r.ticket))+
 kpi("Cobrado",fmtMoney(r.cobrado),"señas "+fmtMoney(r.senas),"coral")+
 kpi("Saldo por cobrar",fmtMoney(r.saldo),"en citas vivas del periodo","amber")+
 kpi("Canceladas",r.canceladas,r.noPresentados+" no se presentaron","amber")+
 "</section>"+
 (r.citas?'<div class="cols-eq"><div>'+
  '<div class="card"><h3 style="margin-top:0">Servicios que más venden</h3>'+
  barras(r.porServicio,function(x){return x.total;},function(x){return fmtMoney(x.total)+" · "+x.n;})+"</div>"+
  '<div class="card"><h3 style="margin-top:0">Por categoría</h3>'+
  barras(r.porCategoria,function(x){return x.total;},function(x){return fmtMoney(x.total)+" · "+x.n;},"coral")+"</div></div>"+
  '<div><div class="card"><h3 style="margin-top:0">Equipo</h3>'+
  barras(r.porPersonal,function(x){return x.total;},function(x){return fmtMoney(x.total)+" · "+x.n;})+"</div>"+
  '<div class="card"><h3 style="margin-top:0">Horas pico</h3>'+
  barras(r.horasPico.map(function(h){return {nombre:fmtHora(hm(h.hora*60)),n:h.n};}),
   function(x){return x.n;},function(x){return x.n+(x.n===1?" cita":" citas");},"coral")+
  '<p class="small muted">Las horas flojas son tu mejor promoción: ofrécelas con seña pequeña.</p></div></div></div>':
  vacio("Sin citas en este periodo","Agenda citas o elige otro periodo para ver números reales."))+
 '<div class="stack"><button class="btn sec" data-act="csv" data-id="reporte">Descargar este reporte (CSV)</button>'+
 '<button class="btn sec" data-act="csv" data-id="citas">Descargar citas (CSV)</button></div>';
}

/* ---------- enlace público de solicitud ---------- */
function enlaceSolicitud(){
 return location.origin+location.pathname+"#solicitud="+b64urlEncode(JSON.stringify(configPublica()));
}
function vistaEnlace(){
 var n=DB.negocio;
 var listo=normPhone(n.wa)&&DB.servicios.some(function(s){return s.activo;})&&
  DB.personal.some(function(p){return p.activo;});
 return volver("mas","Más")+'<div class="formwrap"><h2>Enlace de solicitud</h2>'+
 '<p class="lead">Ponlo en tu perfil de WhatsApp Business, estados e Instagram. El cliente elige servicio, persona y hora preferida, y te llega la solicitud ya escrita por WhatsApp.</p>'+
 '<p class="warnbox"><strong>Con la verdad:</strong> esta versión no tiene servidor, así que el enlace <strong>no muestra disponibilidad en vivo ni confirma reservas solo</strong>. Es una solicitud: tú revisas tu agenda y confirmas. El enlace lleva solo tu negocio, servicios y horarios — nunca tus clientes ni tus citas.</p>'+
 (!normPhone(n.wa)?
  '<p class="err">Primero guarda un WhatsApp válido del negocio en Ajustes. Sin número no se crea ningún enlace ni botón de WhatsApp.</p>'+
  '<div class="stack"><button class="btn coral" data-act="ir" data-v="ajustes">Ir a Ajustes</button></div>':
  !listo?'<p class="err">Necesitas al menos una persona activa y un servicio activo.</p>':
  '<label for="link-publico">Tu enlace (se actualiza solo cuando cambias servicios u horarios: vuelve a copiarlo)</label>'+
  '<textarea class="linkbox" id="link-publico" readonly>'+esc(enlaceSolicitud())+"</textarea>"+
  '<div class="stack"><button class="btn coral huge" data-act="copiar-enlace">Copiar enlace</button>'+
  '<button class="btn sec" data-act="compartir-enlace">Compartir enlace</button>'+
  '<a class="btn sec" href="'+esc(enlaceSolicitud())+'" target="_blank" rel="noopener">Ver cómo lo ve tu cliente</a></div>')+
 "</div>";
}
function horasSolicitud(n,fecha,ahora){
 if(!esFecha(fecha)||fecha<hoyISO()||(n.diasCerrados||[]).indexOf(diaSemana(fecha))>=0)return [];
 var limite=-1;
 if(fecha===hoyISO()){ahora=ahora||new Date();limite=ahora.getHours()*60+ahora.getMinutes();}
 var out=[];
 for(var m=mins(n.abre);m<mins(n.cierra);m+=(n.intervalo||30))if(m>limite)out.push(hm(m));
 return out;
}
function siguienteFechaSolicitud(n,desde){
 for(var i=1;i<=14;i++){var f=sumaDias(desde,i);if(horasSolicitud(n,f).length)return f;}
 return null;
}
function vistaPublica(){
 var d=clientePublico,n=d.negocio;
 var v=conBorrador("solicitud-publica",{servicioId:"",personalId:"",fecha:hoyISO(),hora:"",
  nombre:"",tel:"",notas:""});
 var s=porId(d.servicios,v.servicioId),p=porId(d.personal,v.personalId);
 if(!esFecha(v.fecha)||v.fecha<hoyISO())v.fecha=hoyISO();
 var horas=horasSolicitud(n,v.fecha);
 if(horas.indexOf(v.hora)<0)v.hora="";
 var siguiente=horas.length?null:siguienteFechaSolicitud(n,v.fecha);
 return '<header class="top"><div class="top-in"><span class="logo">'+logoSVG()+
 '</span><div class="grow"><h1>'+esc(n.nombre)+'</h1><p class="sub">'+esc(n.rubro||"Pide tu cita")+
 (n.direccion?" · "+esc(n.direccion):"")+"</p></div></div></header>"+
 '<main class="wrap"><div class="formwrap"><h2>Pide tu cita</h2>'+
 '<p class="warnbox"><strong>Esto es una solicitud, no una reserva confirmada.</strong> La disponibilidad no es en vivo: '+
 esc(n.nombre)+" revisa su agenda y te confirma por WhatsApp.</p>"+avisoBorrador(v)+
 '<form data-form="solicitud" data-draft="solicitud-publica" novalidate>'+
 selector("Servicio","servicioId",v.servicioId,[["","Elige el servicio…"]].concat(
  d.servicios.map(function(x){return [x.id,x.nombre+" · "+fmtDur(x.dur)+" · "+fmtMoney(x.precio)];})),{rerender:true})+
 (s&&senaSugerida(s)?'<p class="note">Seña sugerida para apartar: <strong>'+fmtMoney(senaSugerida(s))+
   "</strong>. El negocio te dice cómo pagarla al confirmar.</p>":"")+
 selector("Con quién","personalId",v.personalId,[["","Elige la persona…"]].concat(
  d.personal.map(function(x){return [x.id,x.nombre+(x.rol?" · "+x.rol:"")];})),{rerender:true})+
 (p?'<p class="note small">'+esc(p.nombre)+" atiende "+
   p.dias.slice().sort(function(a,b){return ((a+6)%7)-((b+6)%7);}).map(function(x){return DIAS_C[x];}).join(" ")+
   ", de "+fmtHora(p.inicio)+" a "+fmtHora(p.fin)+"</p>":"")+
 '<div class="row"><div>'+campo("Fecha preferida","fecha",v.fecha,{type:"date",min:hoyISO(),rerender:true})+"</div><div>"+
 selector("Hora preferida","hora",v.hora,[["","Elige la hora…"]].concat(
  horas.map(function(h){return [h,fmtHora(h)];})))+"</div></div>"+
 (!horas.length?'<p class="warnbox"><strong>Para esta fecha ya no quedan horas para solicitar.</strong> '+
  (siguiente?"Elige "+esc(fmtFecha(siguiente))+" o una fecha posterior.":"Elige otra fecha.")+"</p>":"")+
 campo("Tu nombre","nombre",v.nombre,{maxlen:120,auto:"name"})+
 campo("Tu WhatsApp","tel",v.tel,{type:"tel",mode:"tel",ph:"099 123 4567",hint:"Celular de Ecuador, para que te confirmen.",auto:"tel"})+
 area("Notas (opcional)","notas",v.notas,"Lo que necesitas, alergias, si es tu primera vez…")+
 (n.politicaSena?'<p class="note small"><strong>Señas:</strong> '+esc(n.politicaSena)+"</p>":"")+
 (n.politicaCancel?'<p class="note small"><strong>Cancelaciones:</strong> '+esc(n.politicaCancel)+"</p>":"")+
 '<div class="stack"><button class="btn wa huge" type="submit">'+icono("wa",22)+
 " Enviar solicitud por WhatsApp</button></div>"+
 '<p class="muted small">Al tocar el botón se abre WhatsApp con tu solicitud ya escrita; tú la envías. Tus datos no se guardan en ningún servidor de esta página. Agenda sin comisión · PixelAndina.</p>'+
 "</form></div></main>";
}

/* ---------- historial, ajustes, ayuda, respaldo ---------- */
function vistaHistorial(){
 var q=F.qHist.toLowerCase();
 var hs=DB.audit.filter(function(h){return !q||
   (h.tipo+" "+h.detalle).toLowerCase().indexOf(q)>=0;});
 return volver("mas","Más")+'<h2>Historial</h2><p class="lead">Citas, pagos, cancelaciones, clientes, equipo, servicios, ajustes e importaciones. Lo importante queda escrito.</p>'+
 '<div class="searchbar"><label for="q-hist">Buscar en el historial</label><input type="search" id="q-hist" value="'+
 esc(F.qHist)+'" data-buscar="qHist" placeholder="Cliente, pago, cancelación…"></div>'+
 (hs.length?'<div class="list">'+hs.slice(0,200).map(function(h){
   var d=new Date(h.ts);
   return '<div class="item"><span class="grow"><span class="t">'+esc(h.tipo)+'</span><br>'+
    '<span class="d">'+esc(h.detalle)+'</span></span><span class="d" style="text-align:right">'+
    esc(fmtFechaCorta(fechaISO(d)))+"<br>"+pad(d.getHours())+":"+pad(d.getMinutes())+"</span></div>";}).join("")+"</div>"+
   (hs.length>200?'<p class="muted small">Se muestran 200 de '+hs.length+"; busca para afinar.</p>":""):
  vacio(F.qHist?"Sin resultados":"Todavía no hay movimientos","Cuando agendes, cobres o canceles, quedará registrado aquí."));
}
function vistaAjustes(){
 var n=DB.negocio;
 var v=conBorrador("ajustes",{nombre:n.nombre,rubro:n.rubro||"",
  wa:n.wa?"0"+n.wa.slice(3):"",direccion:n.direccion||"",abre:n.abre,cierra:n.cierra,
  diasCerrados:n.diasCerrados||[],intervalo:n.intervalo||30,
  politicaSena:n.politicaSena||"",politicaCancel:n.politicaCancel||"",
  recordatorioHoras:n.recordatorioHoras||24,limiteNoShow:n.limiteNoShow||3,
  antiNoShow:n.antiNoShow||"avisar"});
 return volver("mas","Más")+'<div class="formwrap"><h2>Ajustes del negocio</h2>'+avisoBorrador(v)+
 '<form data-form="ajustes" data-draft="ajustes" novalidate>'+
 campo("Nombre del negocio","nombre",v.nombre,{maxlen:120})+
 selector("Rubro","rubro",v.rubro,[["","Elige el rubro…"]].concat(RUBROS.map(function(r){return [r,r];})))+
 campo("WhatsApp del negocio","wa",v.wa,{type:"tel",mode:"tel",ph:"099 123 4567",
  hint:"A este número llegan las solicitudes del enlace público."})+
 campo("Dirección","direccion",v.direccion,{maxlen:200})+
 '<div class="row"><div>'+campo("Abre","abre",v.abre,{type:"time"})+"</div><div>"+
 campo("Cierra","cierra",v.cierra,{type:"time"})+"</div></div>"+
 '<label>Días que cierra el negocio</label>'+diasCheck("diasCerrados",comoLista(v.diasCerrados))+
 selector("Intervalo de la agenda","intervalo",String(v.intervalo),
  [["15","Cada 15 minutos"],["30","Cada 30 minutos"],["45","Cada 45 minutos"],["60","Cada hora"]])+
 '<fieldset><legend>Políticas que ve tu cliente</legend>'+
 area("Política de seña","politicaSena",v.politicaSena,"Ej.: La seña se descuenta del total el día de la cita.")+
 area("Política de cancelación","politicaCancel",v.politicaCancel,"Ej.: Cancela con 4 horas de anticipación para conservar tu seña.")+"</fieldset>"+
 '<fieldset><legend>Plantones y recordatorios</legend>'+
 campo("Recordar las citas (horas antes)","recordatorioHoras",v.recordatorioHoras,
  {type:"number",min:1,max:168,mode:"numeric",hint:"Guía para ti: esta versión no envía mensajes automáticos, tú tocas el botón de WhatsApp."})+
 campo("Límite de inasistencias","limiteNoShow",v.limiteNoShow,{type:"number",min:1,max:20,mode:"numeric"})+
 selector("Al llegar al límite","antiNoShow",v.antiNoShow,
  [["avisar","Avisarme y dejarme decidir"],["bloquear","Bloquear nuevas citas"]])+"</fieldset>"+
 '<p class="note small">Moneda: <strong>dólares (USD)</strong>, formato $ 1.250,50. Los datos viven solo en este dispositivo.</p>'+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar ajustes</button></div></form></div>';
}
function vistaAyuda(){
 var qs=[
 ["¿De verdad es 0% de comisión?","Sí. No cobramos por cliente nuevo, por reserva ni por silla. El plan es montaje $ 49–69 + $ 19/mes por local, con personal y espacios ilimitados. Lo que cobras a tus clientes es tuyo completo."],
 ["¿Mis clientes confirman solos desde el enlace?","No, y te lo decimos claro: esta versión no tiene servidor, así que el enlace envía una solicitud ya escrita a tu WhatsApp. Tú revisas la agenda, agendas la cita aquí y confirmas. Nadie te promete disponibilidad en vivo que no existe."],
 ["¿La app evita que dos clientes queden a la misma hora?","Sí. Al guardar revisa choques por persona y por espacio, incluyendo el margen de limpieza, además del horario, descanso y días cerrados. Si choca, te dice con quién y no guarda."],
 ["¿Cómo cobro la seña?","Como ya lo haces: transferencia, PeiGo o efectivo. Registras monto, método y referencia en la cita, y el comprobante muestra pagado y saldo. La app no mueve dinero ni guarda tarjetas."],
 ["¿Los recordatorios se envían solos?","No. Cada recordatorio es un botón que abre WhatsApp con el mensaje ya escrito; tú lo revisas y lo envías. Sin créditos por mensaje y sin riesgo de que un robot escriba mal a tu cliente."],
 ["¿Qué pasa si un cliente planta seguido?","Su ficha cuenta las inasistencias. Al llegar a tu límite la app te avisa o bloquea nuevas citas, según tus ajustes, y también puedes bloquearlo a mano."],
 ["¿Dónde viven mis datos? ¿Y si cambio de teléfono?","Solo en este dispositivo, sin cuentas ni servidor: no sincroniza entre teléfonos. Descarga el respaldo JSON en Más → Respaldo y guárdalo donde no se pierda; en el teléfono nuevo lo importas y sigue todo igual."],
 ["¿Funciona sin internet? ¿Se instala?","Sí. Después de la primera carga funciona sin conexión y se instala desde el navegador en Android e iPhone, como una app más. El comprobante es interno del negocio, no factura del SRI."]];
 return volver("mas","Más")+'<div class="formwrap"><h2>Ayuda</h2>'+
 qs.map(function(q){return "<details><summary>"+esc(q[0])+"</summary><p>"+esc(q[1])+"</p></details>";}).join("")+
 '<div class="card"><h3 style="margin-top:0">Precio claro, sin letra chica</h3>'+
 '<p class="price">$ 19<span class="small muted">/mes por local</span></p>'+
 '<p>Montaje $ 49–69 una sola vez, con tu equipo, servicios y horarios cargados. Personal y sillas ilimitados, <strong>0% de comisión</strong>, sin paywall dentro de la app.</p></div>'+
 '<div class="card"><h3 style="margin-top:0">Privacidad y límites</h3>'+
 '<p>Tus clientes, citas y pagos se guardan solo en este dispositivo; PixelAndina no los ve. El enlace de solicitud lleva únicamente negocio, servicios y horarios. Límites de esta versión: no sincroniza entre dispositivos, no confirma reservas automáticamente, no envía WhatsApp solo y no emite facturas del SRI. Si borras los datos del navegador sin respaldo, se pierde la agenda: descarga tu respaldo seguido.</p></div>'+
 '<div class="stack">'+botonWA(SOPORTE_WA,"Hola PixelAndina, necesito ayuda con Agenda sin comisión.","Soporte PixelAndina por WhatsApp")+"</div>"+
 '<p class="muted small">Agenda sin comisión '+VERSION+" ("+BUILD+") · PixelAndina</p></div>";
}
function vistaRespaldo(){
 return volver("mas","Más")+'<div class="formwrap"><h2>Respaldo y exportaciones</h2>'+
 '<p class="lead">Tu agenda vive solo en este dispositivo. El respaldo JSON es tu seguro: descárgalo seguido y guárdalo fuera del teléfono.</p>'+
 '<div class="card"><h3 style="margin-top:0">Respaldo completo</h3>'+
 '<p>'+DB.citas.length+" citas · "+DB.clientes.length+" clientes · "+DB.personal.length+
 " personas · "+DB.servicios.length+" servicios.</p>"+
 '<div class="stack"><button class="btn coral" data-act="exportar-json">Descargar respaldo (JSON)</button></div>'+
 '<label for="archivo-respaldo">Restaurar desde un respaldo</label>'+
 '<input type="file" id="archivo-respaldo" accept="application/json,.json" data-change="importar" style="min-height:54px;width:100%">'+
 '<p class="small muted">Primero verás qué trae el archivo y confirmas. Si el archivo está dañado, tus datos actuales no se tocan.</p>'+
 '<div id="import-preview"></div></div>'+
 '<div class="card"><h3 style="margin-top:0">CSV para Excel</h3><div class="stack">'+
 '<button class="btn sec" data-act="csv" data-id="citas">Citas (CSV)</button>'+
 '<button class="btn sec" data-act="csv" data-id="clientes">Clientes (CSV)</button>'+
 '<button class="btn sec" data-act="csv" data-id="reporte">Reporte del periodo (CSV)</button></div></div></div>';
}
function vistaConfirmar(){
 return '<div class="formwrap"><h2>'+esc(P.titulo||"¿Seguro?")+"</h2>"+
 '<p class="warnbox">'+esc(P.texto||"")+"</p>"+
 '<div class="stack"><button class="btn danger-solid huge" data-act="confirmar-si">'+esc(P.boton||"Sí, continuar")+"</button>"+
 '<button class="btn sec huge" data-act="confirmar-no">No, volver</button></div></div>';
}

/* ---------- ejemplo ficticio ---------- */
function cargarEjemplo(){
 var f=hoyISO();
 function id(n){return "ej-"+n;}
 DB={v:1,ejemplo:true,
 negocio:{nombre:"Estudio Brisa (ejemplo)",rubro:"Salón de belleza",wa:"",
  direccion:"Av. Ejemplo 123, Guayaquil",abre:"09:00",cierra:"19:00",diasCerrados:[],
  intervalo:30,politicaSena:"La seña se descuenta del total el día de la cita.",
  politicaCancel:"Cancela con 4 horas de anticipación para conservar tu seña.",
  recordatorioHoras:24,limiteNoShow:2,antiNoShow:"avisar"},
 personal:[
  {id:id("p1"),nombre:"Valeria Torres",rol:"Colorista",dias:[0,1,2,3,4,5,6],inicio:"09:00",fin:"18:00",descansoIni:"13:00",descansoFin:"14:00",activo:true},
  {id:id("p2"),nombre:"Diego Salazar",rol:"Barbero",dias:[0,1,2,3,4,5,6],inicio:"10:00",fin:"19:00",descansoIni:"14:00",descansoFin:"15:00",activo:true},
  {id:id("p3"),nombre:"Camila Ríos",rol:"Uñas y facial",dias:[0,1,2,3,4,5,6],inicio:"09:00",fin:"17:00",descansoIni:"12:30",descansoFin:"13:30",activo:true}],
 servicios:[
  {id:id("s1"),nombre:"Corte y cepillado",categoria:"Cabello",dur:60,precio:1800,buffer:10,senaTipo:"pct",senaValor:30,activo:true},
  {id:id("s2"),nombre:"Balayage completo",categoria:"Color",dur:180,precio:8500,buffer:15,senaTipo:"monto",senaValor:2500,activo:true},
  {id:id("s3"),nombre:"Corte de barba y cabello",categoria:"Barbería",dur:45,precio:1200,buffer:5,senaTipo:"ninguna",senaValor:0,activo:true},
  {id:id("s4"),nombre:"Uñas acrílicas",categoria:"Uñas",dur:90,precio:2800,buffer:10,senaTipo:"pct",senaValor:30,activo:true},
  {id:id("s5"),nombre:"Facial profundo",categoria:"Piel",dur:75,precio:3500,buffer:15,senaTipo:"pct",senaValor:40,activo:true}],
 recursos:[
  {id:id("r1"),nombre:"Silla 1",tipo:"Silla",activo:true},
  {id:id("r2"),nombre:"Silla 2",tipo:"Silla",activo:true},
  {id:id("r3"),nombre:"Cabina facial",tipo:"Cabina",activo:true}],
 clientes:[
  {id:id("c1"),nombre:"María Fernanda Loor",tel:"",notas:"Balayage miel, sin amoníaco. Café sin azúcar.",bloqueado:false},
  {id:id("c2"),nombre:"Jorge Paredes",tel:"",notas:"Degradado medio, barba marcada.",bloqueado:false},
  {id:id("c3"),nombre:"Ana Lucía Vera",tel:"",notas:"Piel sensible.",bloqueado:false},
  {id:id("c4"),nombre:"Karina Mendoza",tel:"",notas:"Uñas almendra, tonos nude.",bloqueado:false},
  {id:id("c5"),nombre:"Luis Andrade",tel:"",notas:"",bloqueado:false},
  {id:id("c6"),nombre:"Paola Cedeño",tel:"",notas:"Primera vez, llegó por Instagram.",bloqueado:false}],
 citas:[],audit:[]};
 function cita(n,cl,s,p,r,fecha,hora,estado,pagos,notas){
  var sv=porId(DB.servicios,id(s));
  DB.citas.push({id:id(n),clienteId:id(cl),servicioId:id(s),personalId:id(p),
   recursoId:r?id(r):"",fecha:fecha,hora:hora,dur:sv.dur,buffer:sv.buffer,
   precio:sv.precio,estado:estado,notas:notas||"",pagos:pagos||[],
   creada:new Date().toISOString()});}
 function pago(n,tipo,monto,metodo,ref,fecha){return {id:id(n),tipo:tipo,monto:monto,
  metodo:metodo,ref:ref,fecha:fecha||f};}
 cita("a1","c1","s2","p1","r1",f,"09:00","confirmada",[pago("g1","sena",2500,"Transferencia","8841")],"Retoque de raíz incluido en la charla previa.");
 cita("a2","c2","s3","p2","r2",f,"10:30","confirmada",[]);
 cita("a3","c4","s4","p3","",f,"10:00","pendiente",[],"Quiere diseño de la foto que mandó.");
 cita("a4","c3","s5","p3","r3",f,"14:00","confirmada",[pago("g2","sena",1400,"PeiGo","")]);
 cita("a5","c6","s1","p1","r1",f,"15:30","pendiente",[]);
 cita("a6","c5","s3","p2","r2",f,"17:00","confirmada",[]);
 cita("a7","c1","s1","p1","r1",sumaDias(f,1),"11:00","pendiente",[]);
 cita("a8","c4","s4","p3","",sumaDias(f,2),"09:30","confirmada",[pago("g3","sena",840,"Transferencia","1190")]);
 cita("a9","c2","s3","p2","r2",sumaDias(f,-3),"11:00","completada",[pago("g4","pago",1200,"Efectivo","",sumaDias(f,-3))]);
 cita("a10","c3","s5","p3","r3",sumaDias(f,-5),"15:00","completada",
  [pago("g5","sena",1400,"PeiGo","",sumaDias(f,-7)),pago("g6","pago",2100,"Tarjeta","",sumaDias(f,-5))]);
 cita("a11","c5","s3","p2","r2",sumaDias(f,-6),"12:00","no-presentado",[]);
 cita("a12","c5","s3","p2","r2",sumaDias(f,-12),"12:00","no-presentado",[]);
 cita("a13","c6","s1","p1","r1",sumaDias(f,-2),"16:00","cancelada",[],"Canceló con tiempo.");
 cita("a14","c1","s2","p1","r1",sumaDias(f,-9),"09:00","completada",
  [pago("g7","sena",2500,"Transferencia","7712",sumaDias(f,-11)),pago("g8","pago",6000,"Tarjeta","",sumaDias(f,-9))]);
 auditar("Ejemplo","Se cargó el ejemplo ficticio Estudio Brisa. Sin números reales.");
 guardar();
}

/* ---------- descargas ---------- */
function descargar(nombre,contenido,tipo){
 var a=document.createElement("a");
 a.href=URL.createObjectURL(new Blob([contenido],{type:tipo||"text/plain;charset=utf-8"}));
 a.download=nombre;document.body.appendChild(a);a.click();a.remove();
 setTimeout(function(){URL.revokeObjectURL(a.href);},4000);
}
function copiarTexto(t,msg){
 function listo(){toast(msg||"Copiado.");}
 if(navigator.clipboard&&navigator.clipboard.writeText)
  navigator.clipboard.writeText(t).then(listo,function(){toast("No se pudo copiar; selecciona el texto a mano.");});
 else toast("No se pudo copiar; selecciona el texto a mano.");
}
function compartirTexto(titulo,t){
 if(navigator.share)navigator.share({title:titulo,text:t}).catch(function(){});
 else copiarTexto(t,"Copiado para pegar donde quieras.");
}
function exportarCSV(tipo){
 var filas,nombre;
 if(tipo==="clientes"){
  filas=[["Cliente","WhatsApp","Citas","Inasistencias","Pagado USD","Bloqueado","Notas"]]
   .concat(DB.clientes.map(function(c){
    var cs=DB.citas.filter(function(x){return x.clienteId===c.id;});
    return [c.nombre,c.tel?fmtPhone(c.tel):"",cs.length,noShows(c.id),
     moneyInput(cs.reduce(function(a,x){return a+pagadoCita(x);},0)),
     c.bloqueado?"Sí":"No",c.notas||""];}));
  nombre="clientes.csv";
 }else if(tipo==="reporte"){
  var rg=rangoPeriodo(F.periodo),r=reporte(rg[0],rg[1]);
  filas=[["Agenda sin comisión — reporte",fmtFechaCorta(rg[0])+" al "+fmtFechaCorta(rg[1])],
   ["Citas vivas",r.vivas],["Completadas",r.completadas],["Canceladas",r.canceladas],
   ["No se presentaron",r.noPresentados],["Ocupación %",r.ocupacion],
   ["Ingresos esperados USD",moneyInput(r.esperado)],["Cobrado USD",moneyInput(r.cobrado)],
   ["Señas USD",moneyInput(r.senas)],["Saldo USD",moneyInput(r.saldo)],
   ["Ticket promedio USD",moneyInput(r.ticket)],[],
   ["Servicio","Citas","Total USD"]]
   .concat(r.porServicio.map(function(x){return [x.nombre,x.n,moneyInput(x.total)];}))
   .concat([[],["Categoría","Citas","Total USD"]])
   .concat(r.porCategoria.map(function(x){return [x.nombre,x.n,moneyInput(x.total)];}))
   .concat([[],["Persona","Citas","Total USD"]])
   .concat(r.porPersonal.map(function(x){return [x.nombre,x.n,moneyInput(x.total)];}))
   .concat([[],["Hora","Citas"]])
   .concat(r.horasPico.map(function(h){return [hm(h.hora*60),h.n];}));
  nombre="reporte.csv";
 }else{
  filas=[["Fecha","Hora","Cliente","WhatsApp","Servicio","Categoría","Atiende","Espacio",
    "Estado","Duración min","Precio USD","Pagado USD","Saldo USD","Notas"]]
   .concat(DB.citas.slice().sort(function(a,b){return a.fecha.localeCompare(b.fecha)||mins(a.hora)-mins(b.hora);})
    .map(function(c){var cl=cliente(c.clienteId),s=servicio(c.servicioId);
     return [c.fecha,c.hora,cl?cl.nombre:"",cl&&cl.tel?fmtPhone(cl.tel):"",
      s?s.nombre:"",s?s.categoria:"",(persona(c.personalId)||{}).nombre||"",
      (recurso(c.recursoId)||{}).nombre||"",ESTADOS[c.estado],c.dur,
      moneyInput(c.precio),moneyInput(pagadoCita(c)),moneyInput(Math.max(0,saldoCita(c))),c.notas||""];}));
  nombre="citas.csv";
 }
 descargar(nombre,aCSV(filas),"text/csv;charset=utf-8");
 toast("Descargado: "+nombre);
}

/* ---------- acciones ---------- */
var confirmacionPendiente=null;
function confirmar(titulo,texto,boton,fn,volverA){
 confirmacionPendiente={fn:fn,volverA:volverA||view,params:P};
 ir("confirmar",{titulo:titulo,texto:texto,boton:boton});
}
function descripcionCita(c){
 return ((cliente(c.clienteId)||{}).nombre||"Cliente")+" · "+
  ((servicio(c.servicioId)||{}).nombre||"servicio")+" · "+fmtFechaCorta(c.fecha)+" "+fmtHora(c.hora);
}
function borrarSiLibre(lista,id,refCampo,nombreTipo,destino){
 var x=porId(DB[lista],id);if(!x)return;
 var usos=DB.citas.filter(function(c){return c[refCampo]===id;}).length;
 if(usos){toast("No se borra: tiene "+usos+" cita"+(usos>1?"s":"")+" en el historial. Márcalo inactivo para retirarlo sin perder números.");return;}
 confirmar("Borrar "+nombreTipo,"Se borrará «"+x.nombre+"» de este dispositivo. Puedes deshacerlo por unos segundos.",
  "Sí, borrar",function(){
   snapshot();
   DB[lista]=DB[lista].filter(function(y){return y.id!==id;});
   auditar("Borrado",nombreTipo+" borrado: "+x.nombre);
   guardar();ir(destino);toast("Borrado: "+x.nombre,true);
  });
}
var ACCIONES={
 "ir":function(el){ir(el.getAttribute("data-v"));},
 "deshacer":function(){
   if(!undoSnapshot)return;
   DB=JSON.parse(undoSnapshot);undoSnapshot=null;guardar();render();
   toast("Listo, quedó como estaba.");},
 "confirmar-si":function(){var c=confirmacionPendiente;confirmacionPendiente=null;if(c)c.fn();},
 "confirmar-no":function(){var c=confirmacionPendiente;confirmacionPendiente=null;
   ir(c?c.volverA:"hoy",c?c.params:{});},
 "cargar-ejemplo":function(){cargarEjemplo();ir("hoy");
   toast("Ejemplo cargado. Es ficticio y se borra cuando quieras.");},
 "borrar-ejemplo":function(){
   var extra=DB.citas.some(function(c){return c.id.indexOf("ej-")!==0;})||
     DB.clientes.some(function(c){return c.id.indexOf("ej-")!==0;});
   confirmar("Borrar el ejemplo",
    "Se borrará todo lo de esta agenda en este dispositivo: "+DB.citas.length+" citas, "+
    DB.clientes.length+" clientes, "+DB.personal.length+" personas y "+DB.servicios.length+" servicios."+
    (extra?" OJO: también hay datos que agregaste tú sobre el ejemplo y se irán igual.":"")+
    " Tendrás unos segundos para deshacer.",
    "Sí, borrar el ejemplo",function(){
     snapshot();DB=dbVacia();guardar();ir("hoy");
     toast("Ejemplo borrado. Configura tu negocio real.",true);
    });},
 "agenda":function(){ir("agenda");},
 "reportes":function(){ir("reportes");},
 "clientes":function(){ir("clientes");},
 "recordatorios":function(){ir("recordatorios");},
 "senas":function(){ir("senas");},
 "enlace":function(){ir("enlace");},
 "cita-proxima":function(){
   var f=hoyISO(),ahora=new Date(),m=ahora.getHours()*60+ahora.getMinutes();
   var c=citasDe(f).filter(function(x){return citaOcupa(x)&&mins(x.hora)+x.dur>=m&&x.estado!=="completada";})[0];
   if(c)ir("cita",{id:c.id});else ir("agenda");},
 "nueva-cita":function(){ir("cita-form",{fecha:view==="agenda"?F.fecha:hoyISO()});},
 "cita-en":function(el){borrarBorrador("cita-nueva");
   ir("cita-form",{fecha:el.getAttribute("data-fecha"),hora:el.getAttribute("data-hora"),
    persona:el.getAttribute("data-persona")||""});},
 "cita-cliente":function(el){borrarBorrador("cita-nueva");
   ir("cita-form",{clienteId:el.getAttribute("data-id"),fecha:hoyISO()});},
 "cita":function(el){ir("cita",{id:el.getAttribute("data-id")});},
 "editar-cita":function(el){ir("cita-form",{id:el.getAttribute("data-id")});},
 "pago":function(el){ir("pago-form",{id:el.getAttribute("data-id")});},
 "pago-total":function(el){var f=document.getElementById("f-monto");
   if(f){f.value=el.getAttribute("data-monto");f.dispatchEvent(new Event("input",{bubbles:true}));}},
 "reprogramar":function(el){ir("reprogramar",{id:el.getAttribute("data-id")});},
 "comprobante":function(el){ir("comprobante",{id:el.getAttribute("data-id")});},
 "estado-cita":function(el){
   var c=porId(DB.citas,el.getAttribute("data-id")),e=el.getAttribute("data-estado");
   if(!c||!ESTADOS[e])return;
   if(citaOcupa({estado:e})&&!citaOcupa(c)){
    var ch=buscarChoque(DB.citas,c,c.id);
    if(ch){toast("No se puede reactivar: esa hora ya la ocupa "+descripcionCita(ch.cita)+". Reprográmala primero.");return;}
   }
   snapshot();var antes=ESTADOS[c.estado];c.estado=e;
   auditar("Estado de cita",descripcionCita(c)+": "+antes+" → "+ESTADOS[e]);
   guardar();render();toast("Cita "+ESTADOS[e].toLowerCase()+": "+descripcionCita(c),true);},
 "cancelar-cita":function(el){
   var c=porId(DB.citas,el.getAttribute("data-id"));if(!c)return;
   confirmar("Cancelar cita",
    "Se cancelará la cita de "+descripcionCita(c)+"."+
    (pagadoCita(c)?" Tiene "+fmtMoney(pagadoCita(c))+" pagado: la devolución o crédito lo arreglas tú con el cliente; el registro queda en el historial.":"")+
    " El espacio quedará libre y podrás deshacer por unos segundos.",
    "Sí, cancelar la cita",function(){
     snapshot();c.estado="cancelada";
     auditar("Cita cancelada",descripcionCita(c)+(pagadoCita(c)?" · pagado "+fmtMoney(pagadoCita(c)):""));
     guardar();ir("agenda");toast("Cita cancelada: "+descripcionCita(c),true);
    },"cita");},
 "dia":function(el){F.fecha=sumaDias(F.fecha,+el.getAttribute("data-n"));render();},
 "dia-hoy":function(){F.fecha=hoyISO();render();},
 "filtro-persona":function(el){F.persona=el.getAttribute("data-id");render();},
 "periodo":function(el){F.periodo=el.getAttribute("data-id");render();},
 "cliente":function(el){ir("cliente",{id:el.getAttribute("data-id")});},
 "nuevo-cliente":function(){ir("cliente-form");},
 "editar-cliente":function(el){ir("cliente-form",{id:el.getAttribute("data-id")});},
 "bloquear-cliente":function(el){
   var c=cliente(el.getAttribute("data-id"));if(!c)return;
   snapshot();c.bloqueado=!c.bloqueado;
   auditar(c.bloqueado?"Cliente bloqueado":"Cliente desbloqueado",c.nombre);
   guardar();render();toast((c.bloqueado?"Bloqueado: ":"Desbloqueado: ")+c.nombre,true);},
 "borrar-cliente":function(el){borrarSiLibre("clientes",el.getAttribute("data-id"),"clienteId","cliente","clientes");},
 "nueva-persona":function(){ir("persona-form");},
 "editar-persona":function(el){ir("persona-form",{id:el.getAttribute("data-id")});},
 "borrar-persona":function(el){borrarSiLibre("personal",el.getAttribute("data-id"),"personalId","persona","personal");},
 "nuevo-servicio":function(){ir("servicio-form");},
 "editar-servicio":function(el){ir("servicio-form",{id:el.getAttribute("data-id")});},
 "borrar-servicio":function(el){borrarSiLibre("servicios",el.getAttribute("data-id"),"servicioId","servicio","servicios");},
 "nuevo-recurso":function(){ir("recurso-form");},
 "editar-recurso":function(el){ir("recurso-form",{id:el.getAttribute("data-id")});},
 "borrar-recurso":function(el){borrarSiLibre("recursos",el.getAttribute("data-id"),"recursoId","espacio","recursos");},
 "imprimir":function(){window.print();},
 "descargar-comprobante":function(el){
   var c=porId(DB.citas,el.getAttribute("data-id"));
   if(c){descargar("comprobante-"+c.fecha+".txt",textoComprobante(c));toast("Comprobante descargado.");}},
 "compartir-comprobante":function(el){
   var c=porId(DB.citas,el.getAttribute("data-id"));
   if(c)compartirTexto("Comprobante de cita",textoComprobante(c));},
 "copiar-enlace":function(){copiarTexto(enlaceSolicitud(),"Enlace copiado. Pégalo en tu perfil de WhatsApp Business.");},
 "compartir-enlace":function(){
   if(navigator.share)navigator.share({title:DB.negocio.nombre+" — pide tu cita",url:enlaceSolicitud()}).catch(function(){});
   else copiarTexto(enlaceSolicitud(),"Enlace copiado.");},
 "exportar-json":function(){
   descargar("agenda-sin-comision-respaldo-"+hoyISO()+".json",JSON.stringify(DB,null,2),"application/json");
   auditar("Respaldo","Se descargó el respaldo JSON completo.");guardar();
   toast("Respaldo descargado. Guárdalo fuera del teléfono.");},
 "csv":function(el){exportarCSV(el.getAttribute("data-id"));},
 "importar-confirmar":function(){
   if(!importPendiente)return;
   snapshot();DB=importPendiente;importPendiente=null;
   auditar("Importación","Se restauró un respaldo: "+DB.citas.length+" citas, "+DB.clientes.length+" clientes.");
   guardar();ir("hoy");toast("Respaldo restaurado. Tu agenda quedó como en el archivo.",true);},
 "importar-cancelar":function(){importPendiente=null;render();}
};
var importPendiente=null;

/* ---------- formularios ---------- */
function negocioBase(d){
 return {nombre:String(d.nombre).trim(),rubro:d.rubro,
  wa:d.wa?normPhone(d.wa)||"":"",direccion:String(d.direccion||"").trim(),
  abre:d.abre,cierra:d.cierra,diasCerrados:comoLista(d.diasCerrados).map(Number),
  intervalo:+(d.intervalo||30),politicaSena:String(d.politicaSena||"").trim(),
  politicaCancel:String(d.politicaCancel||"").trim(),
  recordatorioHoras:+(d.recordatorioHoras||24),limiteNoShow:+(d.limiteNoShow||3),
  antiNoShow:d.antiNoShow==="bloquear"?"bloquear":"avisar"};
}
function erroresNegocio(d){
 var e={};
 if(!String(d.nombre||"").trim())e.nombre="Escribe el nombre del negocio.";
 if(!d.rubro)e.rubro="Elige el rubro.";
 if(d.wa&&!normPhone(d.wa))e.wa="Ese WhatsApp no parece un celular de Ecuador (09 y 8 dígitos más).";
 if(!esHora(d.abre))e.abre="Elige la hora de apertura.";
 if(!esHora(d.cierra)||(esHora(d.abre)&&mins(d.cierra)<=mins(d.abre)))
  e.cierra="El cierre debe ser después de la apertura.";
 return e;
}
var FORMULARIOS={
 "configurar":function(d){
  var e=erroresNegocio(d);
  if(!String(d.persona||"").trim())e.persona="Escribe quién atiende.";
  if(!String(d.servicio||"").trim())e.servicio="Escribe el primer servicio.";
  if(!String(d.categoria||"").trim())e.categoria="Escribe la categoría; no la adivinamos por ti.";
  if(!(+d.dur>=5&&+d.dur<=720))e.dur="Duración entre 5 y 720 minutos.";
  var precio=parseMoney(d.precio);
  if(precio==null)e.precio="Escribe el precio, por ejemplo 15,00.";
  if(mostrarErrores(e))return false;
  DB=dbVacia();DB.negocio=negocioBase(d);
  DB.personal.push({id:uid(),nombre:String(d.persona).trim(),rol:String(d.rol||"").trim(),
   dias:[1,2,3,4,5,6],inicio:d.abre,fin:d.cierra,descansoIni:"",descansoFin:"",activo:true});
  DB.servicios.push({id:uid(),nombre:String(d.servicio).trim(),
   categoria:String(d.categoria).trim(),dur:+d.dur,precio:precio,buffer:0,
   senaTipo:"ninguna",senaValor:0,activo:true});
  auditar("Negocio creado",DB.negocio.nombre+" · "+DB.negocio.rubro);
  borrarBorrador("configurar");guardar();ir("hoy");
  toast("Agenda abierta para "+DB.negocio.nombre+". Toca Nueva cita para la primera.");
  return true;},
 "ajustes":function(d){
  var e=erroresNegocio(d);
  if(!(+d.recordatorioHoras>=1&&+d.recordatorioHoras<=168))e.recordatorioHoras="Entre 1 y 168 horas.";
  if(!(+d.limiteNoShow>=1&&+d.limiteNoShow<=20))e.limiteNoShow="Entre 1 y 20 inasistencias.";
  if(mostrarErrores(e))return false;
  snapshot();DB.negocio=negocioBase(d);
  auditar("Ajustes","Se actualizaron los ajustes de "+DB.negocio.nombre);
  borrarBorrador("ajustes");guardar();ir("mas");toast("Ajustes guardados.",true);return true;},
 "cita":function(d,form){
  var existente=form.getAttribute("data-id")?porId(DB.citas,form.getAttribute("data-id")):null;
  var r=validarCita(d,existente);
  if(mostrarErrores(r.errores))return false;
  snapshot();
  var cl=r.cliente;
  if(d.clienteId==="__nuevo"){
   cl={id:uid(),nombre:String(d.nuevoNombre).trim(),
    tel:d.nuevoTel?normPhone(d.nuevoTel):"",notas:"",bloqueado:false};
   DB.clientes.push(cl);auditar("Cliente creado",cl.nombre+(cl.tel?" · "+fmtPhone(cl.tel):""));
  }
  var s=r.servicio;
  if(existente){
   var mismoServicio=existente.servicioId===s.id;
   Object.assign(existente,{clienteId:cl.id,servicioId:s.id,personalId:d.personalId,
    recursoId:d.recursoId||"",fecha:d.fecha,hora:d.hora,dur:s.dur,buffer:s.buffer||0,
    precio:mismoServicio?existente.precio:s.precio,estado:d.estado,
    notas:String(d.notas||"").trim()});
   auditar("Cita editada",descripcionCita(existente)+" · "+ESTADOS[existente.estado]);
   borrarBorrador("cita-"+existente.id);guardar();
   F.fecha=existente.fecha;ir("cita",{id:existente.id});
   toast("Cita guardada: "+descripcionCita(existente),true);
  }else{
   var c={id:uid(),clienteId:cl.id,servicioId:s.id,personalId:d.personalId,
    recursoId:d.recursoId||"",fecha:d.fecha,hora:d.hora,dur:s.dur,buffer:s.buffer||0,
    precio:s.precio,estado:d.estado,notas:String(d.notas||"").trim(),
    pagos:r.sena?[{id:uid(),tipo:"sena",monto:r.sena,metodo:d.metodo,
      ref:String(d.ref||"").trim(),fecha:hoyISO()}]:[],
    creada:new Date().toISOString()};
   DB.citas.push(c);
   auditar("Cita creada",descripcionCita(c)+" · "+fmtMoney(c.precio)+
    (r.sena?" · seña "+fmtMoney(r.sena)+" ("+d.metodo+")":""));
   borrarBorrador("cita-nueva");guardar();
   F.fecha=c.fecha;ir("cita",{id:c.id});
   toast("Cita agendada: "+descripcionCita(c),true);
  }
  return true;},
 "pago":function(d,form){
  var c=porId(DB.citas,form.getAttribute("data-id"));if(!c)return false;
  var e={},monto=parseMoney(d.monto);
  if(monto==null||monto<=0)e.monto="Escribe un monto válido, por ejemplo 10,00.";
  else if(monto>saldoCita(c))e.monto="Eso pasa del saldo ("+fmtMoney(saldoCita(c))+"). Revisa el monto.";
  if(!d.metodo)e.metodo="Elige cómo te pagaron.";
  if(["sena","pago"].indexOf(d.tipo)<0)e.tipo="Elige qué es.";
  if(mostrarErrores(e))return false;
  snapshot();
  c.pagos.push({id:uid(),tipo:d.tipo,monto:monto,metodo:d.metodo,
   ref:String(d.ref||"").trim(),fecha:hoyISO()});
  auditar(d.tipo==="sena"?"Seña registrada":"Pago registrado",
   descripcionCita(c)+" · "+fmtMoney(monto)+" ("+d.metodo+(d.ref?", ref. "+d.ref:"")+
   ") · saldo "+fmtMoney(Math.max(0,saldoCita(c))));
  borrarBorrador("pago-"+c.id);guardar();ir("cita",{id:c.id});
  toast("Guardado: "+fmtMoney(monto)+". Saldo "+fmtMoney(Math.max(0,saldoCita(c)))+".",true);
  return true;},
 "reprogramar":function(d,form){
  var c=porId(DB.citas,form.getAttribute("data-id"));if(!c)return false;
  var e={};
  if(!esFecha(d.fecha))e.fecha="Elige una fecha válida.";
  if(!esHora(d.hora))e.hora="Elige una hora válida.";
  if(!e.fecha&&!e.hora){
   var eh=errorHorario(DB.negocio,persona(c.personalId),d.fecha,d.hora,c.dur);
   if(eh)e.hora=eh;
   else{var ch=buscarChoque(DB.citas,Object.assign({},c,{fecha:d.fecha,hora:d.hora}),c.id);
    if(ch)e.hora="Choca con la cita de "+descripcionCita(ch.cita)+". Elige otra hora.";}
  }
  if(mostrarErrores(e))return false;
  snapshot();var antes=fmtFechaCorta(c.fecha)+" "+fmtHora(c.hora);
  c.fecha=d.fecha;c.hora=d.hora;
  if(c.estado==="cancelada"||c.estado==="no-presentado")c.estado="pendiente";
  auditar("Cita reprogramada",descripcionCita(c)+" (antes "+antes+")");
  borrarBorrador("repro-"+c.id);guardar();F.fecha=c.fecha;ir("cita",{id:c.id});
  toast("Cita movida: "+descripcionCita(c),true);return true;},
 "cliente":function(d,form){
  var c=form.getAttribute("data-id")?cliente(form.getAttribute("data-id")):null,e={};
  if(!String(d.nombre||"").trim())e.nombre="Escribe el nombre.";
  if(d.tel&&!normPhone(d.tel))e.tel="Ese WhatsApp no parece un celular de Ecuador (09 y 8 dígitos más).";
  if(mostrarErrores(e))return false;
  snapshot();
  if(c){Object.assign(c,{nombre:String(d.nombre).trim(),tel:d.tel?normPhone(d.tel):"",
     notas:String(d.notas||"").trim()});
   auditar("Cliente editado",c.nombre);borrarBorrador("cliente-"+c.id);}
  else{c={id:uid(),nombre:String(d.nombre).trim(),tel:d.tel?normPhone(d.tel):"",
     notas:String(d.notas||"").trim(),bloqueado:false};
   DB.clientes.push(c);auditar("Cliente creado",c.nombre);borrarBorrador("cliente-nuevo");}
  guardar();ir("cliente",{id:c.id});toast("Cliente guardado: "+c.nombre,true);return true;},
 "persona":function(d,form){
  var p=form.getAttribute("data-id")?persona(form.getAttribute("data-id")):null,e={};
  var dias=comoLista(d.dias).map(Number);
  if(!String(d.nombre||"").trim())e.nombre="Escribe el nombre.";
  if(!dias.length)e.dias="Elige al menos un día de trabajo.";
  if(!esHora(d.inicio))e.inicio="Elige la hora de inicio.";
  if(!esHora(d.fin)||(esHora(d.inicio)&&mins(d.fin)<=mins(d.inicio)))
   e.fin="La hora de término debe ser después del inicio.";
  if((d.descansoIni&&!d.descansoFin)||(!d.descansoIni&&d.descansoFin))
   e.descansoFin="Pon las dos horas del descanso o ninguna.";
  else if(d.descansoIni&&mins(d.descansoFin)<=mins(d.descansoIni))
   e.descansoFin="El descanso debe terminar después de empezar.";
  if(mostrarErrores(e))return false;
  snapshot();
  var datos={nombre:String(d.nombre).trim(),rol:String(d.rol||"").trim(),dias:dias,
   inicio:d.inicio,fin:d.fin,descansoIni:d.descansoIni||"",descansoFin:d.descansoFin||"",
   activo:!!d.activo};
  if(p){Object.assign(p,datos);auditar("Equipo editado",p.nombre);borrarBorrador("persona-"+p.id);}
  else{p=Object.assign({id:uid()},datos);DB.personal.push(p);
   auditar("Equipo creado",p.nombre);borrarBorrador("persona-nueva");}
  guardar();ir("personal");toast("Persona guardada: "+p.nombre,true);return true;},
 "servicio":function(d,form){
  var s=form.getAttribute("data-id")?servicio(form.getAttribute("data-id")):null,e={};
  var precio=parseMoney(d.precio);
  if(!String(d.nombre||"").trim())e.nombre="Escribe el nombre del servicio.";
  if(!String(d.categoria||"").trim())e.categoria="La categoría es obligatoria: escríbela tú.";
  if(!(+d.dur>=5&&+d.dur<=720))e.dur="Duración entre 5 y 720 minutos.";
  if(precio==null)e.precio="Escribe el precio, por ejemplo 15,00.";
  if(!(+d.buffer>=0&&+d.buffer<=240))e.buffer="Margen entre 0 y 240 minutos.";
  if(["ninguna","pct","monto"].indexOf(d.senaTipo)<0)e.senaTipo="Elige cómo se calcula la seña, o «Sin seña».";
  var senaValor=0;
  if(d.senaTipo==="pct"){senaValor=+d.senaValor;
   if(!(senaValor>=1&&senaValor<=100))e.senaValor="Porcentaje entre 1 y 100.";}
  if(d.senaTipo==="monto"){senaValor=parseMoney(d.senaValor);
   if(senaValor==null||senaValor<=0)e.senaValor="Escribe el monto de la seña.";
   else if(precio!=null&&senaValor>precio)e.senaValor="La seña no puede pasar del precio.";}
  if(mostrarErrores(e))return false;
  snapshot();
  var datos={nombre:String(d.nombre).trim(),
   categoria:String(d.categoria).trim().replace(/\s+/g," "),
   dur:+d.dur,precio:precio,buffer:+d.buffer||0,senaTipo:d.senaTipo,
   senaValor:senaValor||0,activo:!!d.activo};
  if(s){Object.assign(s,datos);auditar("Servicio editado",s.nombre+" · "+fmtMoney(s.precio));
   borrarBorrador("servicio-"+s.id);}
  else{s=Object.assign({id:uid()},datos);DB.servicios.push(s);
   auditar("Servicio creado",s.nombre+" · "+fmtMoney(s.precio));borrarBorrador("servicio-nuevo");}
  guardar();ir("servicios");toast("Servicio guardado: "+s.nombre,true);return true;},
 "recurso":function(d,form){
  var r=form.getAttribute("data-id")?recurso(form.getAttribute("data-id")):null,e={};
  if(!String(d.nombre||"").trim())e.nombre="Escribe el nombre del espacio.";
  if(mostrarErrores(e))return false;
  snapshot();
  var datos={nombre:String(d.nombre).trim(),tipo:String(d.tipo||"").trim(),activo:!!d.activo};
  if(r){Object.assign(r,datos);auditar("Espacio editado",r.nombre);borrarBorrador("recurso-"+r.id);}
  else{r=Object.assign({id:uid()},datos);DB.recursos.push(r);
   auditar("Espacio creado",r.nombre);borrarBorrador("recurso-nuevo");}
  guardar();ir("recursos");toast("Espacio guardado: "+r.nombre,true);return true;},
 "solicitud":function(d){
  var pub=clientePublico,n=pub.negocio,e={};
  var s=porId(pub.servicios,d.servicioId),p=porId(pub.personal,d.personalId);
  if(!s)e.servicioId="Elige el servicio.";
  if(!p)e.personalId="Elige con quién.";
  if(!esFecha(d.fecha))e.fecha="Elige una fecha.";
  else if(d.fecha<hoyISO())e.fecha="Esa fecha ya pasó. Elige de hoy en adelante.";
  if(!esHora(d.hora))e.hora="Elige la hora preferida.";
 else if(esFecha(d.fecha)&&horasSolicitud(n,d.fecha).indexOf(d.hora)<0)
  e.hora="Esa hora ya pasó o no está disponible para solicitar. Elige otra.";
  if(s&&p&&esFecha(d.fecha)&&esHora(d.hora)){
   var eh=errorHorario(n,p,d.fecha,d.hora,s.dur);if(eh)e.hora=eh;}
  if(!String(d.nombre||"").trim())e.nombre="Escribe tu nombre.";
  if(!normPhone(d.tel))e.tel="Escribe un celular de Ecuador válido (09 y 8 dígitos más).";
  if(mostrarErrores(e))return false;
  var msg="Hola "+n.nombre+", quiero solicitar una cita (sé que ustedes confirman).\n\n"+
   "Servicio: "+s.nombre+" ("+fmtDur(s.dur)+", "+fmtMoney(s.precio)+")\n"+
   "Con: "+p.nombre+(p.rol?" ("+p.rol+")":"")+"\n"+
   "Fecha preferida: "+fmtFecha(d.fecha)+"\nHora preferida: "+fmtHora(d.hora)+"\n"+
   "Nombre: "+String(d.nombre).trim()+"\nMi WhatsApp: "+fmtPhone(normPhone(d.tel))+
   (senaSugerida(s)?"\nSeña sugerida: "+fmtMoney(senaSugerida(s)):"")+
   (String(d.notas||"").trim()?"\nNotas: "+String(d.notas).trim():"")+
   "\n\n¿Me confirman si hay espacio?";
  window.open("https://wa.me/"+normPhone(n.wa)+"?text="+encodeURIComponent(msg),"_blank","noopener");
  toast("Se abrió WhatsApp con tu solicitud escrita. Envíala y espera la confirmación del negocio.");
  return true;}
};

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
 if(tipo==="fecha-agenda"&&esFecha(el.value)){F.fecha=el.value;render();}
 if(tipo==="estado-agenda"){F.estado=el.value;render();}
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
    esc(d.negocio.nombre)+" · "+d.citas.length+" citas · "+d.clientes.length+" clientes · "+
    d.personal.length+" personas · "+d.servicios.length+" servicios.<br>"+
    "Reemplazará la agenda actual de este dispositivo ("+DB.citas.length+" citas). Podrás deshacer por unos segundos.</div>"+
    '<div class="stack"><button class="btn coral" data-act="importar-confirmar">Sí, restaurar este respaldo</button>'+
    '<button class="btn sec" data-act="importar-cancelar">No, cancelar</button></div>';
  };
  lector.readAsText(el.files[0]);
 }
});
window.addEventListener("hashchange",function(){if(location.hash.indexOf("#solicitud=")===0)location.reload();});
window.addEventListener("online",render);
window.addEventListener("offline",render);

/* ---------- arranque ---------- */
(function(){
 var m=location.hash.match(/#solicitud=([A-Za-z0-9\-_]+)/);
 if(m){
  try{var d=JSON.parse(b64urlDecode(m[1]));
   if(validarPublica(d))clientePublico=d;
  }catch(e){}
  if(!clientePublico){
   document.getElementById("app").innerHTML='<main class="wrap"><h2>Este enlace no es válido</h2>'+
   '<p class="warnbox">Puede estar cortado o viejo. Pide al negocio que te comparta su enlace de solicitud otra vez.</p>'+
   '<p class="muted small">Agenda sin comisión · PixelAndina</p></main>';
   return;
  }
 }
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
window.__agendaTest={BUILD:BUILD,parseMoney:parseMoney,fmtMoney:fmtMoney,normPhone:normPhone,
 buscarChoque:buscarChoque,errorHorario:errorHorario,validarRespaldo:validarRespaldo,
 validarPublica:validarPublica,configPublica:configPublica,reporte:reporte,csvCell:csvCell,
 senaSugerida:senaSugerida,saldoCita:saldoCita,b64urlEncode:b64urlEncode,b64urlDecode:b64urlDecode,
 horasSolicitud:horasSolicitud,siguienteFechaSolicitud:siguienteFechaSolicitud,citasSenasPorCobrar:citasSenasPorCobrar,esc:esc,getDB:function(){return DB;},validarCita:validarCita};
