"use strict";
/* Catálogo que vende — PixelAndina
   Catálogo con enlace público, pedido estructurado por WhatsApp, stock que
   se descuenta una sola vez al confirmar, clientes, cupones y reportes para
   ropa, cosmética y repuestos en Ecuador.
   Local-first honesto: sin servidor ni cuentas. Los datos del negocio viven
   solo en este dispositivo (localStorage); el enlace público lleva en el
   propio enlace únicamente lo público del catálogo (jamás costos, clientes,
   pedidos ni cupones), así que NO es stock en vivo ni pago en línea: el
   negocio confirma precios y disponibilidad al recibir el pedido. */
var BUILD="1.0-r2", VERSION="1.0";
var DB_KEY="pixelandina-catalogo-que-vende-v1";
var DRAFT_KEY="pixelandina-catalogo-que-vende-borradores-v1";
var CART_KEY="pixelandina-catalogo-carritos-v1";
var PED_KEY="pixelandina-catalogo-pedido-en-curso-v1";
var SOPORTE_WA="593939462496";
var SOPORTE_CORREO="ventas@pixelandina.online";
var PRECIO="montaje $ 69 + $ 19/mes, todo incluido en un plan único";
var MAX_FOTO_BYTES=260000;
var ESTADOS={"nuevo":"Nuevo","confirmado":"Confirmado","entregado":"Entregado","cancelado":"Cancelado"};
var ESTADO_TAG={"nuevo":"warn","confirmado":"info","entregado":"ok","cancelado":"grey"};
var DIAS=["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
var DIAS_C=["Dom","Lun","Mar","Mié","Jue","Vie","Sáb"];
var METODOS=["Efectivo","Transferencia","PeiGo","Tarjeta","Otro"];
var RUBROS=["Ropa y moda","Cosmética y belleza","Repuestos","Calzado","Hogar","Alimentos","Otro negocio"];
/* Colores de marca: todos con contraste AA verificado sobre blanco */
var COLORES={"esmeralda":["#065f46","Verde esmeralda"],"violeta":["#5b21b6","Violeta"],
 "azul":["#1e40af","Azul"],"vino":["#881337","Vino"]};

/* ---------- utilidades puras (misma base probada de Agenda y CasaLimpia) ---------- */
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
function diasEntre(a,b){return Math.round((parseFecha(b)-parseFecha(a))/86400000);}
function fmtFecha(f){var d=parseFecha(f);if(!d)return f||"";
 return DIAS[d.getDay()]+" "+d.getDate()+" de "+["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"][d.getMonth()]+" de "+d.getFullYear();}
function fmtFechaCorta(f){var d=parseFecha(f);if(!d)return f||"";
 return DIAS_C[d.getDay()]+" "+pad(d.getDate())+"/"+pad(d.getMonth()+1)+"/"+d.getFullYear();}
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
/* Huella corta y estable (FNV-1a) para saber si el catálogo cambió */
function huella(str){
 var h=0x811c9dc5;
 for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}
 return h.toString(36);
}
function esHttps(u){
 try{var x=new URL(String(u||""));return x.protocol==="https:"&&!!x.hostname;}catch(e){return false;}
}
/* CSV con comillas: separador ; (Excel de Ecuador) o , si no hay ; */
function parseCSV(texto){
 texto=String(texto||"").replace(/^﻿/,"");
 var sep=texto.indexOf(";")>=0?";":",",filas=[],fila=[],celda="",enComillas=false;
 for(var i=0;i<texto.length;i++){
  var c=texto[i];
  if(enComillas){
   if(c==='"'){if(texto[i+1]==='"'){celda+='"';i++;}else enComillas=false;}
   else celda+=c;
  }else if(c==='"'&&celda==="")enComillas=true;
  else if(c===sep){fila.push(celda);celda="";}
  else if(c==="\n"||c==="\r"){
   if(c==="\r"&&texto[i+1]==="\n")i++;
   fila.push(celda);celda="";
   if(fila.some(function(x){return String(x).trim()!=="";}))filas.push(fila);
   fila=[];
  }else celda+=c;
 }
 fila.push(celda);
 if(fila.some(function(x){return String(x).trim()!=="";}))filas.push(fila);
 return filas;
}

/* ---------- lógica del dominio ---------- */
function precioVenta(p){return p.oferta!=null&&p.oferta<p.precio?p.oferta:p.precio;}
function stockDe(p){
 return (p.variantes||[]).length?p.variantes.reduce(function(a,v){return a+v.stock;},0):p.stock;
}
function estadoStock(p){
 var s=stockDe(p);
 if(s<=0)return {clave:"agotado",palabra:"Agotado",cls:"stockno"};
 if(p.stockMinimo>0&&s<=p.stockMinimo)return {clave:"bajo",palabra:"Stock bajo · quedan "+s,cls:"stockbajo"};
 return {clave:"bien",palabra:"Disponible · "+s,cls:"stockok"};
}
function subtotalLineas(lineas){return lineas.reduce(function(a,l){return a+l.precio*l.cant;},0);}
function costoLineas(lineas){return lineas.reduce(function(a,l){return a+(l.costo||0)*l.cant;},0);}
/* Envío: null = el negocio no puso costo (por acordar, no se inventa $ 0).
   Retiro siempre 0. Gratis desde X si está configurado y el subtotal llega. */
function calcEnvio(n,entrega,subtotal){
 if(entrega!=="entrega")return 0;
 if(n.envioGratisDesde!=null&&n.envioGratisDesde>0&&subtotal>=n.envioGratisDesde)return 0;
 return n.envioCosto==null?null:n.envioCosto;
}
function totalPedido(o){return subtotalLineas(o.lineas)-(o.descuento||0)+(o.envio||0);}
function pagado(o){return (o.pagos||[]).reduce(function(a,p){return a+p.monto;},0);}
function saldo(o){return totalPedido(o)-pagado(o);}
/* Un cancelado no debe nada: lo pagado es devolución pendiente al cliente. */
function saldoPorCobrar(o){return o.estado==="cancelado"?0:saldo(o);}
function devolucionPendiente(o){return o.estado==="cancelado"?pagado(o):0;}
function esVenta(o){return o.estado==="confirmado"||o.estado==="entregado";}
/* Cupón interno: devuelve {descuento} o {error} con la razón exacta */
function aplicarCupon(c,subtotal,fecha){
 if(!c)return {error:"Ese cupón no existe en este negocio."};
 if(!c.activo)return {error:"El cupón "+c.codigo+" está inactivo."};
 if(c.vence&&fecha>c.vence)return {error:"El cupón "+c.codigo+" venció el "+fmtFechaCorta(c.vence)+"."};
 if(c.minima&&subtotal<c.minima)
  return {error:"El cupón "+c.codigo+" pide una compra mínima de "+fmtMoney(c.minima)+" y este pedido va en "+fmtMoney(subtotal)+"."};
 var d=c.tipo==="porcentaje"?Math.round(subtotal*c.valor/100):c.valor;
 return {descuento:Math.min(d,subtotal)};
}
/* REGLA DE STOCK: confirmar descuenta UNA sola vez (bandera stockDescontado),
   bloquea nombrando lo que falta y no toca nada si falta algo; cancelar un
   pedido descontado revierte exactamente una vez; uno nuevo no toca stock. */
function faltantes(productos,lineas){
 var pedido={},out=[];
 lineas.forEach(function(l){
  var k=l.pid+"|"+(l.vid||"");
  pedido[k]=(pedido[k]||0)+l.cant;
 });
 Object.keys(pedido).forEach(function(k){
  var partes=k.split("|"),p=porId(productos,partes[0]);
  var linea=lineas.filter(function(l){return l.pid===partes[0]&&(l.vid||"")===partes[1];})[0];
  if(!p){out.push(linea.nombre+" ya no está en el catálogo");return;}
  var v=partes[1]?porId(p.variantes||[],partes[1]):null;
  if(partes[1]&&!v){out.push(linea.nombre+" ("+linea.variante+") ya no tiene esa variante");return;}
  var hay=v?v.stock:p.stock;
  if(pedido[k]>hay)
   out.push(linea.nombre+(linea.variante?" ("+linea.variante+")":"")+": piden "+pedido[k]+" y hay "+hay);
 });
 return out;
}
function moverStock(productos,lineas,signo){
 lineas.forEach(function(l){
  var p=porId(productos,l.pid);if(!p)return;
  var v=l.vid?porId(p.variantes||[],l.vid):null;
  if(v)v.stock+=signo*l.cant;else if(!l.vid)p.stock+=signo*l.cant;
 });
}
function confirmarPedidoStock(productos,o){
 if(o.stockDescontado)return {ok:true,ya:true};
 var falta=faltantes(productos,o.lineas);
 if(falta.length)return {ok:false,falta:falta};
 moverStock(productos,o.lineas,-1);
 o.stockDescontado=true;
 return {ok:true};
}
function revertirStock(productos,o){
 if(!o.stockDescontado)return false;
 moverStock(productos,o.lineas,1);
 o.stockDescontado=false;
 return true;
}

/* ---------- estado ---------- */
function dbVacia(){return {v:1,negocio:null,ejemplo:false,productos:[],clientes:[],
 pedidos:[],cupones:[],audit:[],enlaceHuella:"",enlaceFecha:"",seq:0};}
var DB=dbVacia();
try{var raw=localStorage.getItem(DB_KEY);
 if(raw){var parsed=JSON.parse(raw);if(validarRespaldo(parsed).ok)DB=parsed;}
}catch(e){}
function guardar(){
 /* Con variantes, el stock base guardado es siempre su suma: ningún
    enlace, CSV ni respaldo puede llevar un total viejo contradictorio. */
 (DB.productos||[]).forEach(function(p){if((p.variantes||[]).length)p.stock=stockDe(p);});
 try{localStorage.setItem(DB_KEY,JSON.stringify(DB));return true;}
 catch(e){toast("No se pudo guardar en este dispositivo (sin espacio). Descarga un respaldo desde Más y quita fotos pesadas.");return false;}
}
function auditar(tipo,detalle){
 DB.audit.unshift({id:uid(),ts:new Date().toISOString(),tipo:tipo,detalle:String(detalle).slice(0,600)});
 if(DB.audit.length>2000)DB.audit.length=2000;
}
function porId(arr,id){arr=arr||[];for(var i=0;i<arr.length;i++)if(arr[i].id===id)return arr[i];return null;}
function producto(id){return porId(DB.productos,id);}
function cliente(id){return porId(DB.clientes,id);}
function pedido(id){return porId(DB.pedidos,id);}
function categorias(){
 var out=[];
 DB.productos.forEach(function(p){if(p.categoria&&out.indexOf(p.categoria)<0)out.push(p.categoria);});
 return out.sort(function(a,b){return a.localeCompare(b,"es");});
}
function vendidosPorProducto(){
 var m={};
 DB.pedidos.filter(esVenta).forEach(function(o){o.lineas.forEach(function(l){
  m[l.pid]=(m[l.pid]||0)+l.cant;});});
 return m;
}
function pedidosPorCobrar(){
 return DB.pedidos.filter(function(o){return esVenta(o)&&saldo(o)>0;});
}
function productosEnAlerta(){
 return DB.productos.filter(function(p){return p.activo&&estadoStock(p).clave!=="bien";});
}
/* Reporte conciliado. Ventas = confirmados + entregados por fecha del pedido
   (nuevos y cancelados fuera). Cobrado = pagos con fecha en el periodo de
   pedidos no cancelados. Margen sin envío: (subtotal − descuento) − costo. */
function reporte(desde,hasta){
 var ventas=DB.pedidos.filter(function(o){return esVenta(o)&&o.fecha>=desde&&o.fecha<=hasta;});
 var total=0,mercaderia=0,costo=0,pendiente=0,unidades=0,porProd={},porCat={};
 ventas.forEach(function(o){
  total+=totalPedido(o);
  mercaderia+=subtotalLineas(o.lineas)-(o.descuento||0);
  costo+=costoLineas(o.lineas);
  pendiente+=Math.max(0,saldo(o));
  o.lineas.forEach(function(l){
   unidades+=l.cant;
   var a=porProd[l.nombre]||(porProd[l.nombre]={nombre:l.nombre,cant:0,total:0});
   a.cant+=l.cant;a.total+=l.precio*l.cant;
   var c=porCat[l.categoria||"Sin categoría"]||(porCat[l.categoria||"Sin categoría"]={nombre:l.categoria||"Sin categoría",cant:0,total:0});
   c.cant+=l.cant;c.total+=l.precio*l.cant;
  });
 });
 var devoluciones=DB.pedidos.filter(function(o){
  return o.estado==="cancelado"&&o.fecha>=desde&&o.fecha<=hasta&&pagado(o)>0;});
 var cobrado=0;
 DB.pedidos.filter(function(o){return o.estado!=="cancelado";}).forEach(function(o){
  (o.pagos||[]).forEach(function(p){if(p.fecha>=desde&&p.fecha<=hasta)cobrado+=p.monto;});
 });
 var lista=function(m){return Object.keys(m).map(function(k){return m[k];})
  .sort(function(a,b){return b.total-a.total;});};
 var invCosto=0,invPrecio=0;
 DB.productos.forEach(function(p){var s=stockDe(p);invCosto+=s*(p.costo||0);invPrecio+=s*precioVenta(p);});
 return {pedidos:ventas.length,total:total,mercaderia:mercaderia,costo:costo,
  margen:mercaderia-costo,cobrado:cobrado,pendiente:pendiente,unidades:unidades,
  ticket:ventas.length?Math.round(total/ventas.length):0,
  top:lista(porProd),categorias:lista(porCat),
  subtotalLineas:ventas.reduce(function(a,o){return a+subtotalLineas(o.lineas);},0),
  invCosto:invCosto,invPrecio:invPrecio,
  devoluciones:devoluciones,
  devolucionPendiente:devoluciones.reduce(function(a,o){return a+pagado(o);},0),
  bajos:DB.productos.filter(function(p){return p.activo&&estadoStock(p).clave==="bajo";}),
  agotados:DB.productos.filter(function(p){return p.activo&&estadoStock(p).clave==="agotado";})};
}

/* ---------- validación estricta de respaldo ---------- */
function esStr(x,max){return typeof x==="string"&&x.length<=(max||300);}
function esNum(x,a,b){return typeof x==="number"&&isFinite(x)&&x>=a&&x<=b;}
function esCent(x){return x==null||(Number.isInteger(x)&&x>=0&&x<=100000000);}
function idsUnicos(arr){
 var vistos={};
 return arr.every(function(x){if(!x||!esStr(x.id,80)||!x.id||vistos[x.id])return false;vistos[x.id]=1;return true;});
}
function validarRespaldo(d){
 function mal(m){return {ok:false,error:m};}
 if(!d||typeof d!=="object")return mal("el archivo no es un respaldo de Catálogo que vende.");
 if(d.v!==1)return mal("la versión del respaldo no es la 1.");
 if(typeof d.ejemplo!=="boolean"||!Array.isArray(d.productos)||!Array.isArray(d.clientes)||
    !Array.isArray(d.pedidos)||!Array.isArray(d.cupones)||!Array.isArray(d.audit))
  return mal("faltan secciones del respaldo.");
 if(d.productos.length>20000||d.pedidos.length>50000||d.clientes.length>20000||
    d.cupones.length>2000||d.audit.length>5000)return mal("el respaldo trae más datos de los que esta app maneja.");
 if(d.negocio!=null){
  var n=d.negocio;
  if(!esStr(n.nombre,120)||!n.nombre.trim()||!esStr(n.rubro,80)||!esStr(n.wa||"",20)||
     (n.wa&&!normPhone(n.wa))||!esStr(n.direccion||"",240)||!esStr(n.ciudad||"",80)||
     !esStr(n.horarios||"",200)||!esCent(n.envioCosto)||!esCent(n.envioGratisDesde)||
     !esCent(n.pedidoMinimo)||!Array.isArray(n.metodos)||
     !n.metodos.every(function(m){return METODOS.indexOf(m)>=0;})||
     !COLORES[n.color||"esmeralda"])return mal("los datos del negocio no son válidos.");
 }
 if(!idsUnicos(d.productos)||!idsUnicos(d.clientes)||!idsUnicos(d.pedidos)||!idsUnicos(d.cupones))
  return mal("hay registros repetidos o sin identificación.");
 for(var i=0;i<d.productos.length;i++){var p=d.productos[i];
  if(!esStr(p.nombre,160)||!p.nombre.trim()||!esStr(p.codigo||"",60)||!esStr(p.categoria,80)||
     !esStr(p.descripcion||"",1000)||!Number.isInteger(p.precio)||p.precio<0||p.precio>100000000||
     !esCent(p.costo)||!esCent(p.oferta)||(p.oferta!=null&&p.oferta>=p.precio)||
     !Number.isInteger(p.stock)||p.stock<0||p.stock>1000000||
     !Number.isInteger(p.stockMinimo)||p.stockMinimo<0||p.stockMinimo>100000||
     typeof p.destacado!=="boolean"||typeof p.activo!=="boolean"||
     !esStr(p.fotoUrl||"",600)||(p.fotoUrl&&!esHttps(p.fotoUrl))||
     !esStr(p.fotoLocal||"",600000)||(p.fotoLocal&&p.fotoLocal.indexOf("data:image/")!==0)||
     !Array.isArray(p.variantes)||p.variantes.length>200||!idsUnicos(p.variantes)||
     !p.variantes.every(function(v){return esStr(v.nombre,100)&&!!v.nombre.trim()&&
       esStr(v.codigo||"",60)&&Number.isInteger(v.stock)&&v.stock>=0&&v.stock<=1000000;}))
   return mal("un producto trae datos no válidos ("+(p.nombre||"sin nombre")+").");
 }
 for(var j=0;j<d.clientes.length;j++){var c=d.clientes[j];
  if(!esStr(c.nombre,140)||!c.nombre.trim()||!esStr(c.wa||"",20)||(c.wa&&!normPhone(c.wa))||
     !esStr(c.direccion||"",240)||!esStr(c.nota||"",600))
   return mal("un cliente trae datos no válidos.");
 }
 for(var k=0;k<d.cupones.length;k++){var u=d.cupones[k];
  if(!esStr(u.codigo,40)||!u.codigo.trim()||["porcentaje","monto"].indexOf(u.tipo)<0||
     !Number.isInteger(u.valor)||u.valor<=0||(u.tipo==="porcentaje"&&u.valor>100)||
     u.valor>100000000||!esCent(u.minima)||(u.vence&&!esFecha(u.vence))||typeof u.activo!=="boolean")
   return mal("un cupón trae datos no válidos.");
 }
 for(var q=0;q<d.pedidos.length;q++){var o=d.pedidos[q];
  if(!Number.isInteger(o.numero)||o.numero<1||!esFecha(o.fecha)||!ESTADOS[o.estado]||
     typeof o.stockDescontado!=="boolean"||!esStr(o.clienteId||"",80)||
     !esStr(o.clienteNombre,140)||!esStr(o.clienteWa||"",20)||(o.clienteWa&&!normPhone(o.clienteWa))||
     ["entrega","retiro"].indexOf(o.entrega)<0||!esStr(o.direccion||"",240)||
     !esStr(o.metodo||"",40)||!esStr(o.nota||"",1000)||!esStr(o.cuponCodigo||"",40)||
     !Number.isInteger(o.descuento)||o.descuento<0||!Number.isInteger(o.envio)||o.envio<0||
     !Array.isArray(o.lineas)||!o.lineas.length||o.lineas.length>500||
     !o.lineas.every(function(l){return l&&esStr(l.pid,80)&&esStr(l.vid||"",80)&&esStr(l.nombre,160)&&
       esStr(l.variante||"",100)&&esStr(l.categoria||"",80)&&Number.isInteger(l.precio)&&l.precio>=0&&
       Number.isInteger(l.costo)&&l.costo>=0&&Number.isInteger(l.cant)&&l.cant>=1&&l.cant<=100000;})||
     !Array.isArray(o.pagos)||o.pagos.length>500||
     !o.pagos.every(function(pg){return pg&&esStr(pg.id,80)&&esFecha(pg.fecha)&&
       Number.isInteger(pg.monto)&&pg.monto>0&&esStr(pg.metodo,40)&&esStr(pg.referencia||"",160);}))
   return mal("un pedido trae datos no válidos (n.º "+(o.numero||"?")+").");
  if(o.descuento>subtotalLineas(o.lineas))return mal("un pedido trae un descuento mayor que su subtotal.");
 }
 if(!d.audit.every(function(a){return a&&esStr(a.id,80)&&esStr(a.ts,60)&&esStr(a.tipo,120)&&esStr(a.detalle,700);}))
  return mal("el historial no es válido.");
 if(!esStr(d.enlaceHuella||"",60)||!esStr(d.enlaceFecha||"",30)||
    !esStr(d.enlaceGeneradoHuella||"",60)||!esStr(d.enlaceGeneradoFecha||"",30)||
    !(d.seq==null||(Number.isInteger(d.seq)&&d.seq>=0)))return mal("el control del enlace no es válido.");
 return {ok:true};
}

/* ---------- enlace público: SOLO lo público, jamás costos ni clientes ---------- */
function configPublica(fecha){
 var n=DB.negocio;
 return {t:"catalogo-publico",v:1,generado:fecha||hoyISO(),
  negocio:{nombre:n.nombre,rubro:n.rubro,wa:n.wa||"",direccion:n.direccion||"",
   ciudad:n.ciudad||"",horarios:n.horarios||"",envioCosto:n.envioCosto,
   envioGratisDesde:n.envioGratisDesde,pedidoMinimo:n.pedidoMinimo,
   metodos:n.metodos||[],color:n.color||"esmeralda"},
  productos:DB.productos.filter(function(p){return p.activo;}).map(function(p){
   return {id:p.id,nombre:p.nombre,codigo:p.codigo||"",categoria:p.categoria,
    descripcion:p.descripcion||"",precio:p.precio,oferta:p.oferta,
    stock:stockDe(p),destacado:p.destacado,
    fotoUrl:p.fotoUrl&&esHttps(p.fotoUrl)?p.fotoUrl:"",
    variantes:(p.variantes||[]).map(function(v){
     return {id:v.id,nombre:v.nombre,stock:v.stock};})};})};
}
/* La huella ignora la fecha: cambia solo si cambia lo que ve el cliente */
function huellaCatalogo(){
 var c=configPublica("");delete c.generado;
 return huella(JSON.stringify(c));
}
function validarPublica(d){
 if(!d||d.t!=="catalogo-publico"||d.v!==1||!d.negocio||!esFecha(d.generado))return false;
 var n=d.negocio;
 if(!esStr(n.nombre,120)||!n.nombre.trim()||!esStr(n.rubro||"",80)||
    (n.wa&&!normPhone(n.wa))||!esStr(n.direccion||"",240)||!esStr(n.ciudad||"",80)||
    !esStr(n.horarios||"",200)||!esCent(n.envioCosto)||!esCent(n.envioGratisDesde)||
    !esCent(n.pedidoMinimo)||!Array.isArray(n.metodos)||
    !n.metodos.every(function(m){return METODOS.indexOf(m)>=0;})||
    !COLORES[n.color||"esmeralda"])return false;
 if(!Array.isArray(d.productos)||d.productos.length>5000||!idsUnicos(d.productos))return false;
 return d.productos.every(function(p){
  return p&&esStr(p.nombre,160)&&!!p.nombre.trim()&&esStr(p.codigo||"",60)&&
   esStr(p.categoria,80)&&esStr(p.descripcion||"",1000)&&
   Number.isInteger(p.precio)&&p.precio>=0&&p.precio<=100000000&&esCent(p.oferta)&&
   (p.oferta==null||p.oferta<p.precio)&&Number.isInteger(p.stock)&&p.stock>=0&&
   typeof p.destacado==="boolean"&&esStr(p.fotoUrl||"",600)&&(!p.fotoUrl||esHttps(p.fotoUrl))&&
   Array.isArray(p.variantes)&&p.variantes.length<=200&&idsUnicos(p.variantes)&&
   p.variantes.every(function(v){return esStr(v.nombre,100)&&Number.isInteger(v.stock)&&v.stock>=0;});
 });
}


/* ---------- iconos SVG (sin emojis) ---------- */
var ICONOS={
 hoy:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.2 2"/>',
 pedidos:'<path d="M5 4h14l-1.2 12a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 4Z"/><path d="M8.5 4a3.5 3.5 0 0 1 7 0M9 12.5l2 2 4-4.5"/>',
 catalogo:'<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="2"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="2"/><rect x="13" y="13" width="7.5" height="7.5" rx="2"/>',
 clientes:'<circle cx="9" cy="8.5" r="3.5"/><path d="M3 20c.8-3.4 3.1-5 6-5s5.2 1.6 6 5M16 5.6a3.5 3.5 0 0 1 0 5.8M18.5 15.4c1.5.8 2.4 2.3 2.8 4.6"/>',
 reportes:'<path d="M4 20V10M10 20V4.5M16 20v-8M21 20H3"/>',
 mas:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
 mas2:'<path d="M12 5v14M5 12h14"/>',
 wa:'<path d="M12 3.5a8.5 8.5 0 0 0-7.3 12.8L3.5 20.5l4.3-1.1A8.5 8.5 0 1 0 12 3.5Z"/><path d="M8.8 8.2c.3 3.4 3.6 6.7 7 7l1.6-1.7-2.7-1.3-1.2 1a8.6 8.6 0 0 1-2.7-2.7l1-1.2L10.5 6.6 8.8 8.2Z"/>',
 enlace:'<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 1 0-6.4-6.4l-1.5 1.5M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 1 0 6.4 6.4l1.5-1.5"/>',
 dinero:'<rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="3.2"/><path d="M6.5 9.5h.01M17.5 14.5h.01"/>',
 historial:'<path d="M4 5v5h5M4.5 10a8 8 0 1 1-1 6"/><path d="M12 8v4.5l3 1.8"/>',
 ajustes:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
 ayuda:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3A2.7 2.7 0 1 1 12 12.5v1.5M12 17.2h.01"/>',
 respaldo:'<path d="M12 3.5v11M7.5 10.5 12 15l4.5-4.5M4 19.5h16"/>',
 campana:'<path d="M6 16.5v-5a6 6 0 0 1 12 0v5l1.5 3h-15L6 16.5ZM10 20.5a2.2 2.2 0 0 0 4 0"/>',
 check:'<path d="M4.5 12.5 9.5 17.5 19.5 6.5"/>',
 foto:'<rect x="3" y="7" width="18" height="13" rx="2.5"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8.5 7 10 4h4l1.5 3"/>',
 doc:'<path d="M6 3h8l4 4v14H6V3ZM14 3v4h4M9 12h6M9 16h6"/>',
 cupon:'<path d="M3.5 8a2.5 2.5 0 0 1 2.5-2.5h12A2.5 2.5 0 0 1 20.5 8v1.5a2.5 2.5 0 0 0 0 5V16a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 16v-1.5a2.5 2.5 0 0 0 0-5V8Z"/><path d="M14 5.5v13" stroke-dasharray="2.5 2.5"/><path d="M7 15.5 11 9M7.2 9.2h.01M10.8 15.8h.01"/>',
 caja:'<path d="M3.5 8 12 3.5 20.5 8v8L12 20.5 3.5 16V8Z"/><path d="M3.5 8 12 12.5 20.5 8M12 12.5v8"/>',
 carrito:'<path d="M3 4h2.5l2.2 11a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.6L21 8H6"/><circle cx="10" cy="20.5" r="1.4"/><circle cx="18" cy="20.5" r="1.4"/>',
 etiqueta:'<path d="M3.5 12.5v-9h9l8 8-9 9-8-8Z"/><circle cx="8" cy="8" r="1.6"/>'
};
function icono(n,t){return '<svg width="'+(t||26)+'" height="'+(t||26)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONOS[n]||"")+"</svg>";}
function logoSVG(){return '<svg width="34" height="34" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="11" fill="#052e22"/><path d="M13 17h22l-1.8 20a3 3 0 0 1-3 2.7H17.8a3 3 0 0 1-3-2.7L13 17Z" fill="#fff"/><path d="M18.5 17a5.5 5.5 0 0 1 11 0" fill="none" stroke="#ea580c" stroke-width="4" stroke-linecap="round"/><path d="M19 28.5l3.6 3.6L30 24.5" fill="none" stroke="#065f46" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';}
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
function buscador(clave,ph){
 return '<div class="searchbar"><label for="q-'+clave+'" class="small">Buscar</label>'+
 '<input id="q-'+clave+'" type="search" data-buscar="'+clave+'" value="'+esc(F[clave]||"")+'" placeholder="'+esc(ph)+'"></div>';}
function coincide(q,texto){
 function sin(s){return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");}
 return !q||sin(texto).indexOf(sin(q))>=0;}

/* Foto o ilustración SVG diseñada por categoría (nada de emojis ni huecos).
   La paleta sale de la categoría, así cada rubro se reconoce de un vistazo. */
var PALETAS=[["#dcefe0","#065f46","#ea580c"],["#fbe3d3","#9a3412","#065f46"],
 ["#e6e0f5","#5b21b6","#ea580c"],["#f7e3e8","#881337","#065f46"],
 ["#dfe9f7","#1e40af","#ea580c"],["#f5ecd2","#7c4a03","#065f46"]];
function ilustracion(p){
 var cat=String(p.categoria||"").toLowerCase(),s=0;
 String((p.categoria||"")+"|"+(p.nombre||"")).split("").forEach(function(c){s+=c.charCodeAt(0);});
 var pal=PALETAS[s%PALETAS.length],forma;
 if(/vestid|falda/.test(String(p.nombre).toLowerCase()))
  forma='<path d="M176 46h48l6 52 26 118a8 8 0 0 1-8 10h-96a8 8 0 0 1-8-10l26-118 6-52Z" fill="'+pal[1]+'"/><rect x="168" y="94" width="64" height="12" rx="6" fill="'+pal[2]+'"/><path d="M182 46c3 9 9 13 18 13s15-4 18-13l-7-4c-2 6-6 8-11 8s-9-2-11-8l-7 4Z" fill="'+pal[2]+'"/>';
 else if(/ropa|moda|camis|blusa|pantal|jean/.test(cat+" "+String(p.nombre).toLowerCase()))
  forma='<path d="M150 62l26-12c4 10 12 15 24 15s20-5 24-15l26 12 18 40-30 12v96H162v-96l-30-12 18-40Z" fill="'+pal[1]+'"/><path d="M176 50c4 10 12 15 24 15s20-5 24-15l-8-4c-3 7-8 10-16 10s-13-3-16-10l-8 4Z" fill="'+pal[2]+'"/>';
 else if(/cosm|belleza|piel|maquill|labial|crema|perfum|serum|sérum|cabello/.test(cat+" "+String(p.nombre).toLowerCase()))
  forma='<rect x="172" y="96" width="56" height="116" rx="14" fill="'+pal[1]+'"/><rect x="186" y="66" width="28" height="32" rx="6" fill="'+pal[2]+'"/><rect x="196" y="44" width="8" height="24" rx="4" fill="'+pal[1]+'"/><rect x="184" y="132" width="32" height="42" rx="6" fill="#fff" opacity=".92"/><circle cx="200" cy="153" r="9" fill="'+pal[2]+'"/>';
 else if(/calzado|zapato|zapatilla|sandalia/.test(cat+" "+String(p.nombre).toLowerCase()))
  forma='<path d="M110 196c40 6 92 4 128-6 30-8 52-4 52 10v14H110v-18Z" fill="'+pal[1]+'"/><path d="M110 196c6-44 22-70 52-78l14 22c26 8 46 22 62 46-36 10-88 16-128 10Z" fill="'+pal[2]+'"/>';
 else if(/repuesto|ferret|herramient|motor|filtro|freno/.test(cat+" "+String(p.nombre).toLowerCase()))
  forma='<circle cx="200" cy="138" r="58" fill="none" stroke="'+pal[1]+'" stroke-width="26"/><circle cx="200" cy="138" r="20" fill="'+pal[2]+'"/>'+
   [0,45,90,135,180,225,270,315].map(function(a){
    return '<rect x="190" y="52" width="20" height="30" rx="6" fill="'+pal[1]+'" transform="rotate('+a+' 200 138)"/>';}).join("");
 else
  forma='<path d="M148 92h104l-9 122a10 10 0 0 1-10 9h-66a10 10 0 0 1-10-9l-9-122Z" fill="'+pal[1]+'"/><path d="M176 92a24 24 0 0 1 48 0" fill="none" stroke="'+pal[2]+'" stroke-width="11" stroke-linecap="round"/><path d="M180 158l14 14 28-30" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>';
 return '<svg viewBox="0 0 400 300" role="img" aria-label="'+esc(p.nombre)+'" preserveAspectRatio="xMidYMid slice">'+
  '<rect width="400" height="300" fill="'+pal[0]+'"/>'+
  '<path d="M96 300V150a104 104 0 0 1 208 0v150Z" fill="#ffffff" opacity=".55"/>'+
  '<circle cx="338" cy="52" r="26" fill="'+pal[2]+'" opacity=".28"/>'+
  '<circle cx="58" cy="238" r="34" fill="'+pal[1]+'" opacity=".14"/>'+forma+"</svg>";
}
function fotoProducto(p,publica){
 if(!publica&&p.fotoLocal)return '<img src="'+esc(p.fotoLocal)+'" alt="'+esc(p.nombre)+'">';
 if(p.fotoUrl&&esHttps(p.fotoUrl))
  return '<img src="'+esc(p.fotoUrl)+'" alt="'+esc(p.nombre)+'" loading="lazy" referrerpolicy="no-referrer">';
 return ilustracion(p);
}
function insignias(p){
 var out="";
 if(p.oferta!=null&&p.oferta<p.precio)
  out+='<span class="badge">Oferta −'+Math.round((1-p.oferta/p.precio)*100)+'%</span>';
 if(p.destacado)out+='<span class="badge green">Destacado</span>';
 if(stockDe(p)<=0)out+='<span class="badge grey">Agotado</span>';
 return out?'<span class="badges">'+out+"</span>":"";
}
function precioHTML(p){
 var oferta=p.oferta!=null&&p.oferta<p.precio;
 return '<span class="precio'+(oferta?" oferta":"")+'">'+fmtMoney(precioVenta(p))+
  (oferta?'<span class="antes">'+fmtMoney(p.precio)+"</span>":"")+"</span>";
}

/* ---------- navegación (historial por origen real, base CasaLimpia) ---------- */
var view="hoy", P={};
var F={qProd:"",qPedidos:"",qClientes:"",qHist:"",qPedidoProd:"",qTienda:"",
 filtroProd:"todos",catProd:"",ordenProd:"destacados",filtroPedidos:"todos",
 periodo:"30",catTienda:"",soloOfertas:false};
var historialNav=[],navOrigen=null;
var VISTAS_RAIZ=["hoy","pedidos","catalogo","reportes","mas"];
function etiquetaVista(v,p){
 p=p||{};
 if(v==="producto"){var pr=producto(p.id);return pr?pr.nombre:"Producto";}
 if(v==="cliente"){var cl=cliente(p.id);return cl?cl.nombre:"Cliente";}
 if(v==="pedido"){var o=pedido(p.id);return o?"Pedido n.º "+o.numero:"Pedido";}
 return {hoy:"Hoy",pedidos:"Pedidos",catalogo:"Catálogo",reportes:"Reportes",mas:"Más",
  "pedido-form":"Pedido","producto-form":"Producto","variante-form":"Variante",
  "stock-form":"Stock","cobro-form":"Cobro",comprobante:"Comprobante",enlace:"Enlace público",
  "importar-csv":"Importar productos",clientes:"Clientes","cliente-form":"Cliente",
  cupones:"Cupones","cupon-form":"Cupón",historial:"Historial",ajustes:"Ajustes",
  ayuda:"Ayuda",respaldo:"Respaldo",confirmar:"Confirmación",configurar:"Configuración"}[v]||"Volver";}

function copiaParams(p){return Object.assign({},p||{});}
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


function campo(lbl,nombre,valor,op){
 op=op||{};
 var control='<input id="f-'+nombre+'" name="'+nombre+'" type="'+(op.type||"text")+'" value="'+esc(valor==null?"":valor)+'"'+
 (op.cls?' class="'+op.cls+'"':"")+(op.ph?' placeholder="'+esc(op.ph)+'"':"")+
 (op.mode?' inputmode="'+op.mode+'"':"")+(op.min!=null?' min="'+op.min+'"':"")+
 (op.max!=null?' max="'+op.max+'"':"")+(op.step?' step="'+op.step+'"':"")+
 (op.maxlen?' maxlength="'+op.maxlen+'"':"")+(op.auto?' autocomplete="'+op.auto+'"':"")+(op.list?' list="'+op.list+'"':"")+(op.rerender?' data-rerender="1"':"")+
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
var NAV=[["hoy","Hoy","hoy"],["pedidos","Pedidos","pedidos"],["catalogo","Catálogo","catalogo"],
 ["reportes","Reportes","reportes"],["mas","Más","mas"]];
function navCanonica(v){
 if(["clientes","cliente","cliente-form","cupones","cupon-form","historial","ajustes",
  "ayuda","respaldo"].indexOf(v)>=0)return "mas";
 if(["producto","producto-form","variante-form","stock-form","enlace","importar-csv"].indexOf(v)>=0)return "catalogo";
 if(["pedido","pedido-form","cobro-form","comprobante"].indexOf(v)>=0)return "pedidos";
 return VISTAS_RAIZ.indexOf(v)>=0?v:"hoy";
}
function navActual(){
 return VISTAS_RAIZ.indexOf(view)>=0?view:(navOrigen||navCanonica(view));
}
var tienda=null; /* catálogo público abierto desde el enlace, si lo hay */
function aplicarColor(color){
 var c=(COLORES[color]||COLORES.esmeralda)[0];
 document.documentElement.style.setProperty("--teal",c);
}
function render(){
 var app=document.getElementById("app");
 if(tienda){aplicarColor(tienda.negocio.color);app.innerHTML=vistaTiendaMarco();return;}
 if(!DB.negocio){app.innerHTML=view==="configurar"?vistaConfigurar():vistaBienvenida();return;}
 aplicarColor(DB.negocio.color);
 var vistas={hoy:vistaHoy,pedidos:vistaPedidos,pedido:vistaPedido,"pedido-form":vistaPedidoForm,
  "cobro-form":vistaCobroForm,comprobante:vistaComprobante,catalogo:vistaCatalogo,
  producto:vistaProducto,"producto-form":vistaProductoForm,"variante-form":vistaVarianteForm,
  "stock-form":vistaStockForm,"importar-csv":vistaImportarCSV,enlace:vistaEnlace,
  reportes:vistaReportes,mas:vistaMas,clientes:vistaClientes,cliente:vistaCliente,
  "cliente-form":vistaClienteForm,cupones:vistaCupones,"cupon-form":vistaCuponForm,
  historial:vistaHistorial,ajustes:vistaAjustes,ayuda:vistaAyuda,respaldo:vistaRespaldo,
  confirmar:vistaConfirmar};
 var fn=vistas[view]||vistaHoy;
 var cta=(view==="hoy"||view==="pedidos")?
  '<div class="sticky-cta noprint"><div class="in"><button class="btn coral huge" data-act="nuevo-pedido">'+
  icono("mas2",24)+' Nuevo pedido</button></div></div>':
  view==="catalogo"?
  '<div class="sticky-cta noprint"><div class="in"><button class="btn coral huge" data-act="nuevo-producto">'+
  icono("mas2",24)+' Nuevo producto</button></div></div>':"";
 app.innerHTML=
 '<header class="top"><div class="top-in"><span class="logo">'+logoSVG()+'</span>'+
 '<div class="grow"><h1>'+esc(DB.negocio.nombre)+'</h1><p class="sub">Catálogo que vende · PixelAndina</p></div>'+
 '<span class="pilltop">Vende por WhatsApp</span></div>'+
 (navigator.onLine?"":'<div class="offline">Sin conexión: tu catálogo y tus pedidos siguen funcionando en este dispositivo.</div>')+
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
 '</span><div class="grow"><h1>Catálogo que vende</h1><p class="sub">PixelAndina</p></div></div></header>';
}
function avisoLocal(){
 return "Esta versión no tiene servidor ni cuentas: tus productos, pedidos y clientes viven solo en este dispositivo. "+
  "El enlace público lleva el catálogo dentro del propio enlace, así que no es stock en vivo ni pago en línea: "+
  "tú confirmas precios, disponibilidad y pago al recibir cada pedido. Nada se manda solo por WhatsApp.";
}

/* ---------- primera vez ---------- */
function vistaBienvenida(){
 return cabeceraSola()+
 '<main class="wrap"><section class="hero-lite"><h2>Tu catálogo en un enlace, el pedido te llega escrito por WhatsApp</h2>'+
 '<p>Para ropa, cosmética y repuestos. El cliente elige con calma, arma su carrito y tú confirmas el pago: ahí recién se descuenta el stock, una sola vez.</p>'+
 '<span class="cero">Catálogo · pedidos · stock · cupones · reportes</span></section>'+
 '<div class="feats">'+
  [["enlace","Enlace con tu marca","Para tu perfil, tus estados e Instagram. Solo lleva lo público: jamás costos, clientes ni pedidos."],
   ["wa","Pedido estructurado","Productos, tallas, cantidades, envío y total ya escritos. Se acabó el «¿precio?» suelto."],
   ["caja","Stock que no miente","Se descuenta al confirmar el pago, una sola vez. Si no alcanza, la app te dice qué falta."],
   ["etiqueta","Ofertas y cupones","Precio de oferta en la tienda y cupones internos que solo aplicas tú."],
   ["dinero","Cobros con saldo","Transferencia, PeiGo o efectivo, pagos parciales y comprobante interno."],
   ["reportes","Reportes para decidir","Qué se vende, cuánto queda por cobrar y tu margen con costos reales."]]
  .map(function(f){return '<div class="feat">'+icono(f[0])+'<div><span class="t">'+f[1]+
   '</span><br><span class="d">'+f[2]+"</span></div></div>";}).join("")+"</div>"+
 '<div class="stack"><button class="btn coral huge" data-act="ir" data-v="configurar">Empezar con mi negocio</button>'+
 '<button class="btn sec huge" data-act="cargar-ejemplo">Ver un ejemplo primero</button></div>'+
 '<p class="note"><strong>Precio claro:</strong> '+PRECIO+'. Aquí no hay paywall ni cobros sorpresa.</p>'+
 '<p class="muted small">Versión '+VERSION+' ('+BUILD+') · PixelAndina. '+avisoLocal()+'</p></main>';
}
function vistaConfigurar(){
 var v=conBorrador("configurar",{nombre:"",rubro:"",ciudad:"",wa:"",envio:""});
 return cabeceraSola()+
 '<main class="wrap"><div class="formwrap">'+volver("hoy","Volver")+
 '<h2>Tu negocio, en menos de un minuto</h2><p class="lead">Sin registro ni contraseña. Después cargas tus productos y generas tu enlace.</p>'+
 avisoBorrador(v)+
 '<form data-form="configurar" data-draft="configurar" novalidate>'+
 campo("Nombre del negocio","nombre",v.nombre,{ph:"Ej.: Boutique Palma",maxlen:120,auto:"organization"})+
 selector("¿Qué vendes?","rubro",v.rubro,[["","Elige una opción…"]].concat(RUBROS.map(function(r){return [r,r];})))+
 campo("Ciudad","ciudad",v.ciudad,{ph:"Ej.: Guayaquil",maxlen:80})+
 campo("WhatsApp del negocio (opcional)","wa",v.wa,{type:"tel",mode:"tel",ph:"099 123 4567",hint:"Celular de Ecuador. A este número llegan los pedidos del enlace público.",auto:"tel"})+
 campo("Costo de envío (opcional)","envio",v.envio,{mode:"decimal",ph:"3,50",hint:"Si lo dejas vacío, el envío queda «por acordar» y no se inventa un $ 0."})+
 '<div class="stack"><button class="btn coral huge" type="submit">Abrir mi catálogo</button></div></form></div></main>';
}

/* ---------- tarjetas ---------- */
function tarjetaProducto(p){
 var e=estadoStock(p),vendidos=vendidosPorProducto()[p.id]||0;
 return '<button class="prod" data-act="producto" data-id="'+p.id+'">'+
  '<span class="ph">'+fotoProducto(p)+insignias(p)+"</span>"+
  '<span class="body"><span class="cat">'+esc(p.categoria)+"</span>"+
  '<span class="t">'+esc(p.nombre)+"</span>"+
  ((p.variantes||[]).length?'<span class="d">'+p.variantes.length+" variantes</span>":"")+
  (p.activo?"":'<span class="d"><strong>Oculto</strong> · no sale en el enlace</span>')+
  precioHTML(p)+
  '<span class="'+e.cls+'">'+esc(e.palabra)+"</span>"+
  (vendidos?'<span class="d">'+vendidos+" vendidos</span>":"")+
  "</span></button>";
}
function tarjetaPedido(o){
 var sal=saldo(o);
 return '<button class="item" data-act="pedido" data-id="'+o.id+'">'+avatar(o.clienteNombre)+
  '<span class="grow"><span class="t">N.º '+o.numero+" · "+esc(o.clienteNombre)+"</span> "+tagEstado(o.estado)+
  '<br><span class="d">'+esc(fmtFechaCorta(o.fecha))+" · "+
  o.lineas.reduce(function(a,l){return a+l.cant;},0)+(o.lineas.reduce(function(a,l){return a+l.cant;},0)===1?" producto · ":" productos · ")+
  (o.entrega==="entrega"?"entrega":"retiro")+
  (o.estado==="cancelado"?(pagado(o)>0?' · <strong>devolución pendiente '+fmtMoney(pagado(o))+"</strong>":" · sin saldo por cobrar"):
   sal>0&&esVenta(o)?' · <strong>saldo '+fmtMoney(sal)+"</strong>":
   sal<=0&&esVenta(o)?" · pagado completo":"")+
  '</span></span><span class="amt">'+fmtMoney(totalPedido(o))+"</span></button>";
}

/* ---------- Hoy operativo ---------- */
function vistaHoy(){
 var hoy=hoyISO();
 var nuevos=DB.pedidos.filter(function(o){return o.estado==="nuevo";});
 var ventasHoy=DB.pedidos.filter(function(o){return esVenta(o)&&o.fecha===hoy;});
 var totalHoy=ventasHoy.reduce(function(a,o){return a+totalPedido(o);},0);
 var cobrar=pedidosPorCobrar();
 var montoCobrar=cobrar.reduce(function(a,o){return a+saldo(o);},0);
 var alertas=productosEnAlerta();
 var agotados=alertas.filter(function(p){return estadoStock(p).clave==="agotado";});
 var viejos=nuevos.filter(function(o){return diasEntre(o.fecha,hoy)>=2;});
 var cambio=DB.enlaceHuella&&DB.enlaceHuella!==huellaCatalogo();
 var recientes=DB.pedidos.slice().sort(function(a,b){
  return b.fecha.localeCompare(a.fecha)||b.numero-a.numero;}).slice(0,5);
 function kpi(cls,lbl,num,det,act,id){
  return '<button class="kpi '+cls+'" data-act="'+act+'" data-id="'+id+'"><span class="lbl">'+lbl+
   '</span><div class="num">'+num+'</div><span class="det">'+det+"</span></button>";}
 var avisos=[];
 if(cambio)avisos.push('<button class="alert" data-act="ir" data-v="enlace">'+icono("enlace")+
  '<span class="grow"><strong>El catálogo cambió desde el último enlace que generaste</strong>'+
  '<span class="d">Generado el '+esc(fmtFechaCorta(DB.enlaceFecha))+'. Copia el enlace nuevo para que tus clientes vean precios y stock de hoy.</span></span><span class="chev">›</span></button>');
 if(!DB.negocio.wa)avisos.push('<button class="alert" data-act="ir" data-v="ajustes">'+icono("wa")+
  '<span class="grow"><strong>Falta el WhatsApp del negocio</strong>'+
  '<span class="d">Sin número, el enlace público no puede enviarte el pedido: el cliente solo podrá copiarlo.</span></span><span class="chev">›</span></button>');
 if(viejos.length)avisos.push('<button class="alert red" data-act="kpi-pedidos" data-id="nuevo"><span class="n">'+viejos.length+"</span>"+
  '<span class="grow"><strong>Pedidos nuevos esperando hace 2 días o más</strong>'+
  '<span class="d">Confírmalos o cancélalos: un pedido sin respuesta se enfría.</span></span><span class="chev">›</span></button>');
 if(agotados.length)avisos.push('<button class="alert red" data-act="kpi-catalogo" data-id="agotados"><span class="n">'+agotados.length+"</span>"+
  '<span class="grow"><strong>Productos agotados en tu catálogo</strong>'+
  '<span class="d">'+esc(agotados.slice(0,3).map(function(p){return p.nombre;}).join(", "))+
  (agotados.length>3?" y más":"")+'.</span></span><span class="chev">›</span></button>');
 var devoluciones=DB.pedidos.filter(function(o){return devolucionPendiente(o)>0;});
 if(devoluciones.length)avisos.push('<button class="alert red" data-act="kpi-pedidos" data-id="cancelado"><span class="n">'+devoluciones.length+"</span>"+
  '<span class="grow"><strong>Devoluciones pendientes por pedidos cancelados</strong>'+
  '<span class="d">'+fmtMoney(devoluciones.reduce(function(a,o){return a+pagado(o);},0))+' pagados en pedidos cancelados. No son saldo por cobrar.</span></span><span class="chev">›</span></button>');
 if(!DB.productos.length)avisos.push('<button class="alert teal" data-act="nuevo-producto">'+icono("catalogo")+
  '<span class="grow"><strong>Empieza por tu primer producto</strong>'+
  '<span class="d">Nombre, precio y stock. En menos de un minuto ya tienes catálogo para compartir.</span></span><span class="chev">›</span></button>');
 return '<h2>Hoy</h2><p class="lead">'+esc(fmtFecha(hoy))+" · "+esc(DB.negocio.nombre)+"</p>"+
 '<div class="kpis">'+
  kpi("amber","Por confirmar",nuevos.length,nuevos.length?"pedidos nuevos esperando":"nada esperando","kpi-pedidos","nuevo")+
  kpi("","Ventas de hoy",fmtMoney(totalHoy),ventasHoy.length+(ventasHoy.length===1?" pedido confirmado o entregado":" pedidos confirmados o entregados"),"kpi-pedidos","ventas-hoy")+
  kpi("coral","Por cobrar",fmtMoney(montoCobrar),cobrar.length+(cobrar.length===1?" pedido con saldo":" pedidos con saldo"),"kpi-pedidos","por-cobrar")+
  kpi("blue","Stock en alerta",alertas.length,agotados.length+(agotados.length===1?" agotado":" agotados")+" · "+(alertas.length-agotados.length)+((alertas.length-agotados.length)===1?" bajo":" bajos"),"kpi-catalogo","alertas")+
 "</div>"+
 (avisos.length?'<div class="alerts">'+avisos.join("")+"</div>":"")+
 '<div class="actions">'+
  [["enlace","Compartir catálogo","Tu enlace público","enlace"],
   ["catalogo","Nuevo producto","Con foto y variantes","nuevo-producto"],
   ["cupon","Cupones","Promociones internas","cupones"],
   ["clientes","Clientes","Historial y saldos","clientes"]]
  .map(function(a){
   return a[3]==="nuevo-producto"?
    '<button class="act" data-act="nuevo-producto">'+icono(a[0])+'<span>'+a[1]+'<span class="d">'+a[2]+"</span></span></button>":
    '<button class="act" data-act="ir" data-v="'+a[3]+'">'+icono(a[0])+'<span>'+a[1]+'<span class="d">'+a[2]+"</span></span></button>";
  }).join("")+"</div>"+
 "<h3>Pedidos recientes</h3>"+
 (recientes.length?'<div class="list">'+recientes.map(tarjetaPedido).join("")+"</div>":
  vacio("Todavía no hay pedidos","Comparte tu enlace o registra el primer pedido con el botón de abajo."));
}

/* ---------- catálogo del negocio ---------- */
function productosFiltrados(){
 var vendidos=vendidosPorProducto();
 var out=DB.productos.filter(function(p){
  if(!coincide(F.qProd,p.nombre+" "+p.categoria+" "+(p.codigo||"")+" "+(p.descripcion||"")))return false;
  if(F.catProd&&p.categoria!==F.catProd)return false;
  var e=estadoStock(p).clave;
  if(F.filtroProd==="bajo"&&e!=="bajo")return false;
  if(F.filtroProd==="agotados"&&e!=="agotado")return false;
  if(F.filtroProd==="alertas"&&!(p.activo&&e!=="bien"))return false;
  if(F.filtroProd==="ofertas"&&!(p.oferta!=null&&p.oferta<p.precio))return false;
  if(F.filtroProd==="destacados"&&!p.destacado)return false;
  if(F.filtroProd==="ocultos"&&p.activo)return false;
  return true;
 });
 var porNombre=function(a,b){return a.nombre.localeCompare(b.nombre,"es");};
 if(F.ordenProd==="nombre")out.sort(porNombre);
 else if(F.ordenProd==="precio")out.sort(function(a,b){return precioVenta(a)-precioVenta(b)||porNombre(a,b);});
 else if(F.ordenProd==="stock")out.sort(function(a,b){return stockDe(a)-stockDe(b)||porNombre(a,b);});
 else if(F.ordenProd==="vendidos")out.sort(function(a,b){
  return (vendidos[b.id]||0)-(vendidos[a.id]||0)||porNombre(a,b);});
 else out.sort(function(a,b){return (b.destacado-a.destacado)||porNombre(a,b);});
 return out;
}
function chips(clave,actual,opciones,act){
 return '<div class="chips" role="group" aria-label="'+esc(clave)+'">'+opciones.map(function(o){
  return '<button class="chip" data-act="'+act+'" data-id="'+esc(o[0])+'" aria-pressed="'+
   (String(actual)===String(o[0]))+'">'+esc(o[1])+"</button>";}).join("")+"</div>";
}
function vistaCatalogo(){
 var lista=productosFiltrados(),cats=categorias();
 return '<h2>Catálogo</h2><p class="lead">'+DB.productos.length+" productos · "+
  DB.productos.filter(function(p){return p.activo;}).length+" visibles en el enlace público. "+
  "El costo es privado: nunca sale de este dispositivo.</p>"+
 buscador("qProd","Nombre, categoría o código…")+
 chips("Filtro de productos",F.filtroProd,[["todos","Todos"],["alertas","Stock en alerta"],
  ["bajo","Stock bajo"],["agotados","Agotados"],["ofertas","Ofertas"],
  ["destacados","Destacados"],["ocultos","Ocultos"]],"filtro-prod")+
 (cats.length>1?chips("Categoría",F.catProd,[["","Todas las categorías"]].concat(
   cats.map(function(c){return [c,c];})),"cat-prod"):"")+
 '<label for="orden-prod">Ordenar por</label><select id="orden-prod" data-change="orden-prod">'+
  [["destacados","Destacados primero"],["nombre","Nombre"],["precio","Precio, de menor a mayor"],
   ["stock","Stock, de menor a mayor"],["vendidos","Más vendidos"]].map(function(o){
   return '<option value="'+o[0]+'"'+(F.ordenProd===o[0]?" selected":"")+">"+o[1]+"</option>";}).join("")+
 "</select>"+
 (lista.length?'<p class="muted small">'+lista.length+" en esta lista"+
   (lista.length>120?" · se muestran los primeros 120, busca para afinar":"")+"</p>"+
  '<div class="grid-prod">'+lista.slice(0,120).map(tarjetaProducto).join("")+"</div>":
  vacio(DB.productos.length?"Nada con ese filtro":"Tu catálogo está vacío",
   DB.productos.length?"Prueba otra búsqueda o quita el filtro.":
   "Agrega tu primer producto o importa tu lista desde un CSV."))+
 '<div class="stack"><button class="btn sec" data-act="ir" data-v="enlace">'+icono("enlace",22)+' Enlace público del catálogo</button>'+
 '<button class="btn sec" data-act="ir" data-v="importar-csv">Importar productos desde CSV</button>'+
 '<button class="btn sec" data-act="csv" data-id="productos">Descargar catálogo en CSV</button></div>';
}
function vistaProducto(){
 var p=producto(P.id);
 if(!p)return volver("catalogo","Catálogo")+vacio("Ese producto ya no existe","Puede que lo hayas borrado.");
 var e=estadoStock(p),vendidos=vendidosPorProducto()[p.id]||0;
 var margen=p.costo!=null?precioVenta(p)-p.costo:null;
 return volver("catalogo","Catálogo")+
 '<p class="muted small" style="margin:12px 0 0"><strong>'+esc(p.categoria)+"</strong>"+
 (p.codigo?" · código "+esc(p.codigo):"")+(p.activo?"":" · oculto")+"</p>"+
 "<h2 style=\"margin-top:2px\">"+esc(p.nombre)+"</h2>"+
 (p.descripcion?"<p>"+esc(p.descripcion)+"</p>":"")+
 "<p>"+precioHTML(p)+'</p><p class="'+e.cls+'">'+esc(e.palabra)+
 (p.stockMinimo>0?" · alerta desde "+p.stockMinimo:" · alerta de stock bajo: 0 (sin alerta)")+"</p>"+
 '<div class="prod-cols"><div><div class="foto-grande">'+fotoProducto(p)+"</div></div><div>"+
 '<div class="card flat">'+
  '<div class="kv"><span class="k">Costo (privado)</span><span class="v">'+
   (p.costo!=null?fmtMoney(p.costo):"sin registrar")+"</span></div>"+
  '<div class="kv"><span class="k">Te deja por unidad</span><span class="v">'+
   (margen!=null?fmtMoney(margen):"registra el costo")+"</span></div>"+
  '<div class="kv"><span class="k">Vendidos</span><span class="v">'+vendidos+"</span></div>"+
  '<div class="kv"><span class="k">En el enlace público</span><span class="v">'+
   (p.activo?"Sí, visible":"No, oculto")+"</span></div></div>"+
 "<h3>Variantes (talla, color…)</h3>"+
 ((p.variantes||[]).length?
  '<p class="muted small">Con variantes, el stock del producto es la suma de sus variantes ('+stockDe(p)+").</p>"+
  '<div class="list">'+p.variantes.map(function(v){
   return '<div class="item"><span class="grow"><span class="t">'+esc(v.nombre)+'</span><br><span class="d">'+
    (v.codigo?"código "+esc(v.codigo)+" · ":"")+(v.stock>0?"quedan "+v.stock:"<strong>Agotada</strong>")+
    '</span></span><button class="btn sec auto" data-act="editar-variante" data-id="'+p.id+'" data-z="'+v.id+'">Editar</button></div>';
  }).join("")+"</div>":
  '<p class="muted">Sin variantes: se vende con el stock general. Agrega tallas o colores si los necesitas.</p>')+
 '<div class="stack">'+
 '<button class="btn sec" data-act="nueva-variante" data-id="'+p.id+'">Agregar variante</button>'+
 '<button class="btn sec" data-act="ajustar-stock" data-id="'+p.id+'">Ajustar stock (entrada, salida o merma)</button>'+
 '<button class="btn coral huge" data-act="editar-producto" data-id="'+p.id+'">Editar producto</button>'+
 '<button class="btn sec" data-act="duplicar-producto" data-id="'+p.id+'">Duplicar producto</button>'+
 '<button class="btn sec" data-act="alternar-activo" data-id="'+p.id+'">'+
  (p.activo?"Ocultar del enlace público":"Mostrar en el enlace público")+"</button>"+
 '<button class="btn danger" data-act="borrar-producto" data-id="'+p.id+'">Borrar producto</button>'+
 '<label for="f-foto">Foto desde este dispositivo<span class="hint">Se comprime y queda solo aquí: las fotos locales NO viajan en el enlace público. Para que el cliente la vea, usa una foto por enlace https.</span></label>'+
 '<input id="f-foto" type="file" accept="image/*" data-change="foto" data-id="'+p.id+'">'+
 '<p class="ferr" id="err-foto" hidden></p>'+
 (p.fotoLocal?'<div class="stack"><button class="btn danger" data-act="quitar-foto" data-id="'+p.id+'">Quitar la foto local</button></div>':"")
 "</div></div></div>";
}
function vistaProductoForm(){
 var p=P.id?producto(P.id):null;
 var clave="producto-"+(P.id||"nuevo");
 var v=conBorrador(clave,p?{nombre:p.nombre,codigo:p.codigo||"",categoria:p.categoria,
   descripcion:p.descripcion||"",precio:moneyInput(p.precio),costo:moneyInput(p.costo),
   oferta:moneyInput(p.oferta),stock:p.stock,stockMinimo:String(p.stockMinimo),
   fotoUrl:p.fotoUrl||"",destacado:p.destacado?"1":"",activo:p.activo?"1":""}:
  {nombre:"",codigo:"",categoria:"",descripcion:"",precio:"",costo:"",oferta:"",
   stock:"",stockMinimo:"",fotoUrl:"",destacado:"",activo:"1"});
 var conVariantes=p&&(p.variantes||[]).length;
 return '<div class="formwrap">'+volver("catalogo","Catálogo")+
 "<h2>"+(p?"Editar producto":"Nuevo producto")+"</h2>"+avisoBorrador(v)+
 '<form data-form="producto" data-draft="'+clave+'" data-id="'+(P.id||"")+'" novalidate>'+
 campo("Nombre","nombre",v.nombre,{ph:"Ej.: Vestido midi floral",maxlen:160})+
 campo("Categoría","categoria",v.categoria,{ph:"Ej.: Ropa de mujer",maxlen:80,
  hint:"Escríbela tú: la app no inventa categorías.",list:"cats"})+
 '<datalist id="cats">'+categorias().map(function(c){return '<option value="'+esc(c)+'">';}).join("")+"</datalist>"+
 campo("Código o SKU (opcional)","codigo",v.codigo,{maxlen:60})+
 area("Descripción (opcional)","descripcion",v.descripcion,"Lo que el cliente necesita saber antes de pedir.")+
 '<div class="campos-2"><div>'+
 campo("Precio","precio",v.precio,{mode:"decimal",cls:"money",ph:"24,99"})+"</div><div>"+
 campo("Costo privado (opcional)","costo",v.costo,{mode:"decimal",ph:"12,00",
  hint:"Solo para tu margen. Jamás sale en el enlace."})+"</div></div>"+
 campo("Precio de oferta (opcional)","oferta",v.oferta,{mode:"decimal",ph:"19,99",
  hint:"Debe ser menor que el precio. En la tienda sale tachado el precio normal."})+
 (conVariantes?
  '<p class="note">Este producto tiene '+p.variantes.length+" variantes: su stock es la suma ("+stockDe(p)+
  "). Cambia el stock en cada variante o con Ajustar stock.</p>"+
  '<input type="hidden" name="stock" value="'+p.stock+'">':
  '<div class="campos-2"><div>'+
  campo("Stock que tienes","stock",v.stock,{type:"number",min:0,max:1000000,mode:"numeric"})+"</div><div>"+
  campo("Alerta de stock bajo desde (opcional)","stockMinimo",v.stockMinimo,
   {type:"number",min:0,max:100000,mode:"numeric"})+"</div></div>")+
 (conVariantes?campo("Alerta de stock bajo desde (opcional)","stockMinimo",v.stockMinimo,
   {type:"number",min:0,max:100000,mode:"numeric"}):"")+
 campo("Foto por enlace https (opcional)","fotoUrl",v.fotoUrl,{ph:"https://…/foto.jpg",maxlen:600,
  hint:"Esta sí la ve el cliente en el enlace público. La foto local se sube desde el detalle del producto y no viaja."})+
 '<label class="check"><input type="checkbox" name="destacado" value="1"'+(v.destacado?" checked":"")+'><span>Destacado (sale primero en la tienda)</span></label>'+
 '<label class="check"><input type="checkbox" name="activo" value="1"'+(v.activo?" checked":"")+'><span>Visible en el enlace público</span></label>'+
 '<div class="stack"><button class="btn coral huge" type="submit">'+(p?"Guardar cambios":"Agregar al catálogo")+"</button></div>"+
 "</form></div>";
}
function vistaVarianteForm(){
 var p=producto(P.id);if(!p)return volver("catalogo","Catálogo")+vacio("Ese producto ya no existe","");
 var v0=P.z?porId(p.variantes,P.z):null;
 var clave="variante-"+p.id+"-"+(P.z||"nueva");
 var v=conBorrador(clave,v0?{nombre:v0.nombre,codigo:v0.codigo||"",stock:v0.stock}:
  {nombre:"",codigo:"",stock:""});
 return '<div class="formwrap">'+volver("catalogo","Catálogo")+
 "<h2>"+(v0?"Editar variante":"Nueva variante")+"</h2>"+
 '<p class="lead">'+esc(p.nombre)+". Cada variante lleva su propio stock.</p>"+avisoBorrador(v)+
 '<form data-form="variante" data-draft="'+clave+'" data-id="'+p.id+'" data-z="'+(P.z||"")+'" novalidate>'+
 campo("Variante","nombre",v.nombre,{ph:"Ej.: M · Negro",maxlen:100})+
 campo("Código (opcional)","codigo",v.codigo,{maxlen:60})+
 campo("Stock de esta variante","stock",v.stock,{type:"number",min:0,max:1000000,mode:"numeric"})+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar variante</button></div></form>'+
 (v0?'<div class="stack"><button class="btn danger" data-act="borrar-variante" data-id="'+p.id+
   '" data-z="'+v0.id+'">Borrar esta variante</button></div>':"")+"</div>";
}
function vistaStockForm(){
 var p=producto(P.id);if(!p)return volver("catalogo","Catálogo")+vacio("Ese producto ya no existe","");
 var v=conBorrador("stock-"+p.id,{variante:"",tipo:"",cantidad:"",motivo:""});
 return '<div class="formwrap">'+volver("catalogo","Catálogo")+
 "<h2>Ajustar stock</h2>"+
 '<p class="lead">'+esc(p.nombre)+" · ahora "+stockDe(p)+". Queda anotado en el historial con su motivo.</p>"+
 avisoBorrador(v)+
 '<form data-form="stock" data-draft="stock-'+p.id+'" data-id="'+p.id+'" novalidate>'+
 ((p.variantes||[]).length?
  selector("¿Qué variante?","variante",v.variante,[["","Elige una variante…"]].concat(
   p.variantes.map(function(x){return [x.id,x.nombre+" · quedan "+x.stock];}))):"")+
 selector("¿Qué pasó?","tipo",v.tipo,[["","Elige una opción…"],
  ["entrada","Entrada (llegó mercadería)"],["salida","Salida (se fue sin pedido)"],
  ["merma","Merma (dañado o perdido)"]])+
 campo("Cantidad","cantidad",v.cantidad,{type:"number",min:1,max:100000,mode:"numeric"})+
 campo("Motivo","motivo",v.motivo,{ph:"Ej.: compra al proveedor, factura 114",maxlen:200})+
 '<div class="stack"><button class="btn coral huge" type="submit">Registrar ajuste</button></div></form></div>';
}

/* ---------- importación CSV de productos ---------- */
var CSV_CABECERA=["nombre","codigo","categoria","descripcion","precio","costo","oferta","stock","stockMinimo","destacado","activo","fotoUrl"];
var csvPendiente=null;
function filaCSVProducto(f,idx){
 function mal(m){return {fila:idx,error:m,nombre:(f[0]||"").trim()};}
 var nombre=String(f[0]||"").trim(),categoria=String(f[2]||"").trim();
 if(!nombre)return mal("falta el nombre");
 if(!categoria)return mal("falta la categoría (la app no la inventa)");
 var precio=parseMoney(f[4]);
 if(precio==null)return mal("el precio «"+String(f[4]||"")+"» no es un monto válido");
 var costo=String(f[5]||"").trim()?parseMoney(f[5]):null;
 if(String(f[5]||"").trim()&&costo==null)return mal("el costo no es un monto válido");
 var oferta=String(f[6]||"").trim()?parseMoney(f[6]):null;
 if(String(f[6]||"").trim()&&oferta==null)return mal("la oferta no es un monto válido");
 if(oferta!=null&&oferta>=precio)return mal("la oferta debe ser menor que el precio");
 var stock=String(f[7]||"").trim()===""?0:Number(f[7]);
 if(!Number.isInteger(stock)||stock<0||stock>1000000)return mal("el stock debe ser un número entero desde 0");
 var minimo=String(f[8]||"").trim()===""?0:Number(f[8]);
 if(!Number.isInteger(minimo)||minimo<0)return mal("el stock mínimo no es válido");
 var foto=String(f[11]||"").trim();
 if(foto&&!esHttps(foto))return mal("la foto debe ser un enlace https");
 function si(x,def){x=String(x==null?"":x).trim().toLowerCase();
  return x===""?def:["si","sí","1","true","x"].indexOf(x)>=0;}
 return {fila:idx,producto:{id:uid(),nombre:nombre.slice(0,160),
  codigo:String(f[1]||"").trim().slice(0,60),categoria:categoria.slice(0,80),
  descripcion:String(f[3]||"").trim().slice(0,1000),precio:precio,costo:costo,
  oferta:oferta,stock:stock,stockMinimo:minimo,destacado:si(f[9],false),
  activo:si(f[10],true),fotoUrl:foto,fotoLocal:"",variantes:[]}};
}
function procesarCSVProductos(texto){
 var filas=parseCSV(texto);
 if(!filas.length)return {error:"El archivo está vacío."};
 var cab=filas[0].map(function(x){return String(x).trim().toLowerCase();});
 if(cab[0]!=="nombre"||cab.indexOf("precio")<0)
  return {error:"La primera fila debe ser la cabecera de la plantilla (nombre;codigo;categoria;…). Descarga la plantilla y úsala tal cual."};
 var datos=filas.slice(1,5001);
 var resultados=datos.map(function(f,i){return filaCSVProducto(f,i+2);});
 return {buenos:resultados.filter(function(r){return r.producto;}),
  malos:resultados.filter(function(r){return r.error;})};
}
function vistaImportarCSV(){
 var previo="";
 if(csvPendiente&&csvPendiente.error)previo='<p class="err">No se importó nada: '+esc(csvPendiente.error)+"</p>";
 else if(csvPendiente){
  previo='<div class="warnbox"><strong>Vista previa:</strong> '+csvPendiente.buenos.length+
   " productos listos para importar"+
   (csvPendiente.malos.length?" y "+csvPendiente.malos.length+" filas con problema (no se importan)":"")+
   ". Nada se guardó todavía.</div>"+
   (csvPendiente.malos.length?'<div class="list">'+csvPendiente.malos.slice(0,30).map(function(m){
     return '<div class="item"><span class="grow"><span class="t">Fila '+m.fila+
      (m.nombre?" · "+esc(m.nombre):"")+'</span><br><span class="d">'+esc(m.error)+"</span></span></div>";
    }).join("")+"</div>":"")+
   (csvPendiente.buenos.length?'<div class="list">'+csvPendiente.buenos.slice(0,15).map(function(b){
     return '<div class="item"><span class="grow"><span class="t">'+esc(b.producto.nombre)+
      '</span><br><span class="d">'+esc(b.producto.categoria)+" · stock "+b.producto.stock+
      '</span></span><span class="amt">'+fmtMoney(precioVenta(b.producto))+"</span></div>";
    }).join("")+"</div>"+
    (csvPendiente.buenos.length>15?'<p class="muted small">…y '+(csvPendiente.buenos.length-15)+" más.</p>":"")+
    '<div class="stack"><button class="btn coral huge" data-act="csv-confirmar">Sí, importar '+
    csvPendiente.buenos.length+" productos</button>"+
    '<button class="btn sec" data-act="csv-cancelar">No, cancelar</button></div>':"");
 }
 return '<div class="formwrap">'+volver("catalogo","Catálogo")+
 "<h2>Importar productos</h2>"+
 '<p class="lead">Desde Excel o Google Sheets: descarga la plantilla, llena una fila por producto y sube el CSV. Verás la vista previa con los errores por fila antes de guardar nada. Las variantes se agregan después, en cada producto.</p>'+
 '<div class="stack"><button class="btn sec" data-act="csv-plantilla">Descargar plantilla CSV</button></div>'+
 '<label for="f-csv">Archivo CSV</label>'+
 '<input id="f-csv" type="file" accept=".csv,text/csv,text/plain" data-change="csv-productos">'+
 '<p class="ferr" id="err-csv" hidden></p>'+previo+"</div>";
}

/* ---------- enlace público ---------- */
function enlacePublico(){
 return location.origin+location.pathname+"#catalogo="+b64urlEncode(JSON.stringify(configPublica()));
}
function registrarGeneracionEnlace(){
 var activos=DB.productos.filter(function(p){return p.activo;});
 if(!activos.length)return;
 var h=huellaCatalogo(),f=hoyISO();
 if(DB.enlaceGeneradoHuella===h&&DB.enlaceGeneradoFecha===f)return;
 var primera=!DB.enlaceGeneradoHuella;
 DB.enlaceGeneradoHuella=h;DB.enlaceGeneradoFecha=f;
 /* Solo el hecho y el conteo: jamás el payload ni datos privados. */
 auditar("Enlace público generado",(primera?"generado":"regenerado")+" · "+
  activos.length+" productos visibles · "+fmtFechaCorta(f));
 guardar();
}
function vistaEnlace(){
 var n=DB.negocio,activos=DB.productos.filter(function(p){return p.activo;});
 if(activos.length)registrarGeneracionEnlace();
 var locales=activos.filter(function(p){return p.fotoLocal&&!p.fotoUrl;}).length;
 var enlace=activos.length?enlacePublico():"";
 return '<div class="formwrap">'+volver("catalogo","Catálogo")+
 "<h2>Enlace público del catálogo</h2>"+
 '<p class="lead">Ponlo en tu perfil de WhatsApp Business, tus estados e Instagram. El cliente arma su carrito y te llega el pedido ya escrito.</p>'+
 '<p class="warnbox"><strong>Con la verdad:</strong> esta versión no tiene servidor, así que el catálogo viaja dentro del propio enlace y <strong>no es stock en vivo ni pago en línea</strong>. El cliente lo ve con la fecha en que lo generaste y tú confirmas precios, disponibilidad y pago al recibir el pedido. El enlace lleva solo tu negocio y los productos visibles — <strong>jamás costos, clientes, pedidos ni cupones</strong>.</p>'+
 (!activos.length?
  '<p class="err">Primero necesitas al menos un producto visible en el catálogo.</p>'+
  '<div class="stack"><button class="btn coral" data-act="nuevo-producto">Agregar un producto</button></div>':
  (!n.wa?'<p class="warnbox">Tu negocio no tiene WhatsApp guardado: el cliente podrá ver el catálogo y copiar su pedido, pero no habrá botón para enviártelo. Guárdalo en Ajustes.</p>':"")+
  (locales?'<p class="warnbox">'+locales+" producto"+(locales===1?" tiene":"s tienen")+
    " foto solo en este dispositivo: <strong>esas fotos no viajan en el enlace</strong> y el cliente verá una ilustración de su categoría. Para foto real en la tienda, pon una foto por enlace https en el producto.</p>":"")+
  (enlace.length>10000?'<p class="warnbox">El enlace quedó largo ('+enlace.length.toLocaleString("es-EC")+
    " caracteres con "+activos.length+" productos). Algunos chats y perfiles cortan enlaces muy largos: si a un cliente no le abre, acorta descripciones o deja visibles los productos que más vendes.</p>":"")+
  '<label for="link-publico">Tu enlace de hoy ('+activos.length+" productos visibles"+
   (DB.enlaceFecha?" · último que copiaste: "+esc(fmtFechaCorta(DB.enlaceFecha)):"")+')</label>'+
  '<textarea class="linkbox" id="link-publico" readonly>'+esc(enlace)+"</textarea>"+
  '<div class="stack"><button class="btn coral huge" data-act="copiar-enlace">Copiar enlace</button>'+
  '<button class="btn sec" data-act="compartir-enlace">Compartir enlace</button>'+
  '<a class="btn sec" href="'+esc(enlace)+'" target="_blank" rel="noopener">Ver cómo lo ve tu cliente</a></div>'+
  '<p class="muted small">Cuando cambies precios o stock, la app te avisará en Hoy para que copies el enlace nuevo. El enlace viejo seguirá mostrando el catálogo de su fecha, con esa fecha a la vista.</p>')+
 "</div>";
}
function registrarEnlace(como){
 registrarGeneracionEnlace();
 DB.enlaceHuella=huellaCatalogo();DB.enlaceFecha=hoyISO();
 auditar("Enlace público "+como,DB.productos.filter(function(p){return p.activo;}).length+
  " productos visibles");
 guardar();
}
function copiarTexto(texto,ok){
 function respaldo(){
  var t=document.createElement("textarea");t.value=texto;
  t.style.position="fixed";t.style.opacity="0";document.body.appendChild(t);
  t.select();var hecho=false;
  try{hecho=document.execCommand("copy");}catch(e){}
  t.remove();
  toast(hecho?ok:"No se pudo copiar solo: mantén presionado el texto y cópialo tú.");
 }
 if(navigator.clipboard&&navigator.clipboard.writeText)
  navigator.clipboard.writeText(texto).then(function(){toast(ok);},respaldo);
 else respaldo();
}

/* ---------- tienda del cliente (desde el enlace) ---------- */
var T={vista:"tienda",pid:"",vid:"",cant:1,mensaje:"",datos:null};
function claveTienda(){
 return huella(tienda.negocio.nombre+"|"+(tienda.negocio.wa||"")+"|"+(tienda.negocio.ciudad||""));
}
function carritos(){try{return JSON.parse(localStorage.getItem(CART_KEY)||"{}");}catch(e){return {};}}
function carrito(){
 var items=carritos()[claveTienda()]||[];
 /* El enlace puede ser de otra fecha: se descarta lo que ya no existe y
    cada cantidad se limita al stock conocido de ESTE enlace. */
 return items.map(function(i){
  var p=porId(tienda.productos,i.pid);if(!p)return null;
  var v=i.vid?porId(p.variantes,i.vid):null;
  if(i.vid&&!v)return null;
  if((p.variantes||[]).length&&!v)return null;
  var max=v?v.stock:p.stock;
  if(max<=0)return null;
  return {pid:i.pid,vid:i.vid||"",cant:Math.max(1,Math.min(i.cant||1,max))};
 }).filter(Boolean);
}
function guardarCarrito(items){
 var all=carritos();all[claveTienda()]=items;
 try{localStorage.setItem(CART_KEY,JSON.stringify(all));}catch(e){}
}
function lineasCarrito(){
 return carrito().map(function(i){
  var p=porId(tienda.productos,i.pid),v=i.vid?porId(p.variantes,i.vid):null;
  return {pid:p.id,vid:i.vid,nombre:p.nombre,variante:v?v.nombre:"",
   categoria:p.categoria,precio:precioVenta(p),cant:i.cant,max:v?v.stock:p.stock,prod:p};
 });
}
function agregarAlCarrito(pid,vid,cant){
 var p=porId(tienda.productos,pid);if(!p)return null;
 var v=vid?porId(p.variantes,vid):null;
 var max=v?v.stock:p.stock;
 if(max<=0)return {error:"Ese producto está agotado en este catálogo."};
 var items=carrito(),i=items.filter(function(x){return x.pid===pid&&(x.vid||"")===(vid||"");})[0];
 var antes=i?i.cant:0,despues=Math.min(max,antes+cant);
 if(i)i.cant=despues;else items.push({pid:pid,vid:vid||"",cant:despues});
 guardarCarrito(items);
 return {cant:despues,max:max,limite:despues>=max&&antes+cant>=max,nombre:p.nombre};
}
function vistaTiendaMarco(){
 var n=tienda.negocio;
 var cuerpo=T.vista==="producto"?vistaTiendaProducto():
  T.vista==="carrito"?vistaCarrito():
  T.vista==="listo"?vistaPedidoListo():vistaTienda();
 var lineas=lineasCarrito();
 var barra=(T.vista==="tienda"||T.vista==="producto")&&lineas.length?
  '<div class="cartbar"><div class="in"><button class="btn coral huge" data-act="ver-carrito"><span>'+
  icono("carrito",22)+" Ver carrito ("+lineas.reduce(function(a,l){return a+l.cant;},0)+
  ')</span><span>'+fmtMoney(subtotalLineas(lineas))+"</span></button></div></div>":"";
 return '<header class="top"><div class="top-in"><span class="logo">'+logoSVG()+'</span>'+
 '<div class="grow"><h1>'+esc(n.nombre)+'</h1><p class="sub">Catálogo · PixelAndina</p></div></div>'+
 (navigator.onLine?"":'<div class="offline">Sin conexión: este catálogo ya estaba en tu teléfono y sigue abierto.</div>')+
 "</header>"+'<main class="wrap">'+cuerpo+"</main>"+barra;
}
function avisoTienda(){
 return '<p class="warnbox">Catálogo generado el <strong>'+esc(fmtFecha(tienda.generado))+
  "</strong>. No es stock en vivo: el negocio confirma precios y disponibilidad al recibir tu pedido. Aquí no pagas en línea.</p>";
}
function vistaTienda(){
 var n=tienda.negocio;
 var cats=[];
 tienda.productos.forEach(function(p){if(cats.indexOf(p.categoria)<0)cats.push(p.categoria);});
 cats.sort(function(a,b){return a.localeCompare(b,"es");});
 var lista=tienda.productos.filter(function(p){
  if(F.catTienda&&p.categoria!==F.catTienda)return false;
  if(F.soloOfertas&&!(p.oferta!=null&&p.oferta<p.precio))return false;
  return coincide(F.qTienda,p.nombre+" "+p.categoria+" "+(p.codigo||"")+" "+(p.descripcion||""));
 }).sort(function(a,b){
  return (b.destacado-a.destacado)||((stockDe(a)<=0)-(stockDe(b)<=0))||
   a.nombre.localeCompare(b.nombre,"es");});
 var ofertas=tienda.productos.filter(function(p){return p.oferta!=null&&p.oferta<p.precio;}).length;
 return '<section class="shophead"><h2>'+esc(n.nombre)+"</h2>"+
  "<p>"+esc([n.rubro,n.ciudad].filter(Boolean).join(" · "))+"</p>"+
  (n.direccion?"<p>"+esc(n.direccion)+"</p>":"")+
  (n.horarios?"<p>Horario: "+esc(n.horarios)+"</p>":"")+
  "<p>"+(n.envioCosto==null?"Envío por acordar con el negocio":
    "Envío "+fmtMoney(n.envioCosto)+
    (n.envioGratisDesde?" · gratis desde "+fmtMoney(n.envioGratisDesde):""))+
  (n.pedidoMinimo?" · pedido mínimo "+fmtMoney(n.pedidoMinimo):"")+"</p></section>"+
 avisoTienda()+
 buscador("qTienda","¿Qué estás buscando?")+
 chips("Categoría",F.soloOfertas?"__ofertas":F.catTienda,
  [["","Todo"]].concat(ofertas?[["__ofertas","Ofertas ("+ofertas+")"]]:[])
   .concat(cats.map(function(c){return [c,c];})),"cat-tienda")+
 (lista.length?'<div class="grid-prod">'+lista.slice(0,240).map(function(p){
   var s=stockDe(p);
   return '<div class="prod"><button class="abrir" data-act="tienda-producto" data-id="'+p.id+'">'+
    '<span class="ph">'+fotoProducto(p,true)+insignias(p)+"</span>"+
    '<span class="body"><span class="cat">'+esc(p.categoria)+"</span>"+
    '<span class="t">'+esc(p.nombre)+"</span>"+precioHTML(p)+
    (s<=0?'<span class="stockno">Agotado</span>':
     '<span class="stockok">Disponible'+((p.variantes||[]).length?" · "+p.variantes.length+" variantes":"")+"</span>")+
    "</span></button>"+
    '<div class="addwrap">'+(s<=0?
      '<button class="add" disabled>Agotado</button>':
      (p.variantes||[]).length?
      '<button class="add" data-act="tienda-producto" data-id="'+p.id+'">Elegir variante</button>':
      '<button class="add" data-act="agregar-carrito" data-id="'+p.id+'">Agregar al carrito</button>')+
    "</div></div>";
  }).join("")+"</div>":
  vacio("Nada con esa búsqueda","Prueba otra palabra o mira todo el catálogo."))+
 '<p class="muted small">Catálogo de '+esc(n.nombre)+" · generado el "+esc(fmtFechaCorta(tienda.generado))+
 ". Hecho con Catálogo que vende, PixelAndina.</p>";
}
function vistaTiendaProducto(){
 var p=porId(tienda.productos,T.pid);
 if(!p){T.vista="tienda";return vistaTienda();}
 var v=T.vid?porId(p.variantes,T.vid):null;
 var max=(p.variantes||[]).length?(v?v.stock:0):p.stock;
 var cant=Math.max(1,Math.min(T.cant||1,Math.max(1,max)));
 return '<button class="back" data-act="tienda-inicio">‹ Catálogo</button>'+
 '<p class="muted small" style="margin:4px 0 0"><strong>'+esc(p.categoria)+"</strong>"+
 (p.codigo?" · código "+esc(p.codigo):"")+"</p>"+
 '<h2 style="margin-top:2px">'+esc(p.nombre)+"</h2>"+
 "<p>"+precioHTML(p)+"</p>"+
 '<div class="prod-cols"><div class="foto-grande">'+fotoProducto(p,true)+"</div><div>"+
 (p.descripcion?"<p>"+esc(p.descripcion)+"</p>":"")+
 (stockDe(p)<=0?'<p class="err"><strong>Agotado</strong> en este catálogo del '+
   esc(fmtFechaCorta(tienda.generado))+". Pregúntale al negocio cuándo vuelve.</p>":
  ((p.variantes||[]).length?
   '<label>Elige tu variante</label><div class="chips">'+p.variantes.map(function(x){
     return '<button class="varbtn" data-act="tienda-variante" data-id="'+x.id+
      '" aria-pressed="'+(T.vid===x.id)+'"'+(x.stock<=0?" disabled":"")+">"+esc(x.nombre)+
      (x.stock<=0?" · agotada":"")+"</button>";}).join("")+"</div>"+
   (v?"":'<p class="muted small">Toca una variante para poder agregarla.</p>'):"")+
  (max>0?
   '<label>Cantidad</label><div class="qty">'+
   '<button data-act="tienda-cant" data-id="-1" aria-label="Quitar uno">−</button>'+
   '<span class="n" id="cant-tienda">'+cant+"</span>"+
   '<button data-act="tienda-cant" data-id="1" aria-label="Agregar uno">+</button>'+
   '<span class="muted small">de '+max+" en este catálogo</span></div>"+
   (cant>=max?'<p class="warnbox">Llegaste al máximo de este catálogo ('+max+"). El negocio confirma si hay más.</p>":"")+
   '<div class="stack"><button class="btn coral huge" data-act="agregar-detalle" data-id="'+p.id+'">'+
   icono("carrito",22)+" Agregar · "+fmtMoney(precioVenta(p)*cant)+"</button></div>":""))+
 avisoTienda()+"</div></div>";
}
function mensajePedidoPublico(n,lineas,d,envio,fecha){
 var sub=subtotalLineas(lineas);
 var txt="Hola, "+n.nombre+". Quiero hacer un pedido de su catálogo (por confirmar):\n\n"+
  lineas.map(function(l){
   return "• "+l.cant+" × "+l.nombre+(l.variante?" ("+l.variante+")":"")+
    " — "+fmtMoney(l.precio)+" c/u = "+fmtMoney(l.precio*l.cant);}).join("\n")+
  "\n\nSubtotal: "+fmtMoney(sub)+
  "\n"+(d.entrega==="entrega"?
    "Envío: "+(envio==null?"por acordar":envio===0?"gratis":fmtMoney(envio)):
    "Retiro en el local: sin costo de envío")+
  "\nTotal"+(envio==null?" sin envío":"")+": "+fmtMoney(sub+(envio||0))+" (por confirmar)"+
  "\n\nNombre: "+d.nombre+
  (d.telefono?"\nTeléfono: "+fmtPhone(normPhone(d.telefono)||d.telefono):"")+
  "\n"+(d.entrega==="entrega"?"Entrega a: "+d.direccion:"Retiro en el local")+
  "\nPago preferido: "+d.metodo+
  (d.cupon?"\nCupón: "+d.cupon+" (para que lo apliquen si corresponde)":"")+
  (d.nota?"\nNota: "+d.nota:"")+
  "\n\nCatálogo del "+fmtFechaCorta(fecha)+". Espero su confirmación de precios, disponibilidad y pago. Gracias.";
 return txt;
}
function vistaCarrito(){
 var n=tienda.negocio,lineas=lineasCarrito();
 if(!lineas.length)
  return '<button class="back" data-act="tienda-inicio">‹ Catálogo</button>'+
   vacio("Tu carrito está vacío","Vuelve al catálogo y agrega lo que te guste.",
    '<div class="stack"><button class="btn coral huge" data-act="tienda-inicio">Ver el catálogo</button></div>');
 var sub=subtotalLineas(lineas);
 var v=conBorrador("checkout-"+claveTienda(),{nombre:"",telefono:"",entrega:"",
  direccion:"",metodo:"",cupon:"",nota:""});
 var envio=v.entrega?calcEnvio(n,v.entrega,sub):null;
 var metodos=(n.metodos&&n.metodos.length)?n.metodos:METODOS;
 return '<button class="back" data-act="tienda-inicio">‹ Catálogo</button>'+
 "<h2>Tu pedido</h2>"+
 '<div class="list">'+lineas.map(function(l){
   return '<div class="linea"><span class="grow"><span class="t">'+esc(l.nombre)+"</span>"+
    (l.variante?'<br><span class="d">'+esc(l.variante)+"</span>":"")+
    '<br><span class="d">'+fmtMoney(l.precio)+" c/u"+
    (l.cant>=l.max?" · <strong>máximo de este catálogo</strong>":"")+"</span></span>"+
    '<span class="qty"><button data-act="carrito-cant" data-id="'+l.pid+'" data-z="'+l.vid+
    '" data-n="-1" aria-label="Quitar uno">−</button><span class="n">'+l.cant+"</span>"+
    '<button data-act="carrito-cant" data-id="'+l.pid+'" data-z="'+l.vid+
    '" data-n="1" aria-label="Agregar uno">+</button></span>'+
    '<span class="amt">'+fmtMoney(l.precio*l.cant)+"</span>"+
    '<button class="btn danger auto" data-act="carrito-quitar" data-id="'+l.pid+'" data-z="'+l.vid+'">Quitar</button></div>';
  }).join("")+"</div>"+
 '<div class="totales"><div class="kv"><span class="k">Subtotal</span><span class="v big">'+fmtMoney(sub)+"</span></div>"+
 (v.entrega?
  '<div class="kv"><span class="k">'+(v.entrega==="entrega"?"Envío":"Retiro")+'</span><span class="v">'+
  (v.entrega==="retiro"?"sin costo":envio==null?"por acordar":envio===0?"gratis":fmtMoney(envio))+"</span></div>"+
  '<div class="gran"><span><strong>Total</strong>'+(envio==null&&v.entrega==="entrega"?" sin envío":"")+
  '<br><span class="muted small">por confirmar por el negocio</span></span><span class="v">'+
  fmtMoney(sub+(envio||0))+"</span></div>":
  '<p class="muted small">Elige entrega o retiro abajo y verás el total.</p>')+"</div>"+
 (n.pedidoMinimo&&sub<n.pedidoMinimo?
  '<p class="warnbox">El pedido mínimo de '+esc(n.nombre)+" es "+fmtMoney(n.pedidoMinimo)+
  " y vas en "+fmtMoney(sub)+": te faltan "+fmtMoney(n.pedidoMinimo-sub)+".</p>":"")+
 avisoBorrador(v)+
 '<form data-form="checkout" data-draft="checkout-'+claveTienda()+'" novalidate>'+
 '<p class="ferr" id="err-general" hidden></p>'+
 campo("Tu nombre","nombre",v.nombre,{maxlen:140,auto:"name"})+
 campo("Tu teléfono (opcional)","telefono",v.telefono,{type:"tel",mode:"tel",ph:"099 123 4567",
  hint:"Celular de Ecuador, solo si quieres que te llamen.",auto:"tel"})+
 selector("¿Entrega o retiro?","entrega",v.entrega,[["","Elige una opción…"],
  ["entrega","Entrega a domicilio"],["retiro","Retiro en el local"]],{rerender:true})+
 (v.entrega==="entrega"?
  campo("Dirección de entrega","direccion",v.direccion,{maxlen:240,
   ph:"Calle, número, referencia y sector"}):"")+
 selector("¿Cómo prefieres pagar?","metodo",v.metodo,[["","Elige una opción…"]].concat(
  metodos.map(function(m){return [m,m];})),
  {hint:"El pago se acuerda con el negocio; aquí no pagas en línea."})+
 campo("Cupón (opcional)","cupon",v.cupon,{maxlen:40,
  hint:"Va escrito en el mensaje: el negocio lo revisa y lo aplica al confirmar. Aquí no se descuenta nada."})+
 area("Nota (opcional)","nota",v.nota)+
 '<p class="muted small">Privacidad: pedimos solo lo necesario para tu pedido y va directo al negocio por WhatsApp. Esta página no guarda tus datos en ningún servidor; el carrito queda en tu teléfono.</p>'+
 '<div class="stack"><button class="btn coral huge" type="submit">Revisar y enviar el pedido</button></div></form>';
}
function vistaPedidoListo(){
 var n=tienda.negocio;
 return '<button class="back" data-act="ver-carrito">‹ Tu pedido</button>'+
 "<h2>Pedido listo para enviar</h2>"+
 '<p class="warnbox">Todavía <strong>no está confirmado</strong>: envíalo y espera que '+
 esc(n.nombre)+" te confirme precios, disponibilidad y cómo pagar.</p>"+
 '<label for="msg-pedido">Tu pedido, ya escrito</label>'+
 '<textarea class="linkbox" id="msg-pedido" readonly style="min-height:260px">'+esc(T.mensaje)+"</textarea>"+
 '<div class="stack">'+
 (n.wa&&normPhone(n.wa)?
  '<a class="btn wa huge" target="_blank" rel="noopener" href="https://wa.me/'+normPhone(n.wa)+
  "?text="+encodeURIComponent(T.mensaje)+'">'+icono("wa",24)+" Enviar por WhatsApp al negocio</a>":
  '<p class="err">Este catálogo no trae el WhatsApp del negocio, así que no hay botón de envío: copia el pedido y mándalo por donde ya conversan.</p>')+
 '<button class="btn sec huge" data-act="copiar-pedido">Copiar el pedido</button>'+
 '<button class="btn ghost" data-act="vaciar-carrito">Ya lo envié: vaciar mi carrito</button></div>'+
 '<p class="muted small">Catálogo que vende · PixelAndina. Ningún mensaje se manda solo: tú lo revisas y lo envías.</p>';
}

/* ---------- pedidos del negocio ---------- */
var PED={pedidoId:"",items:[]};
try{var pedRaw=JSON.parse(localStorage.getItem(PED_KEY)||"null");
 if(pedRaw&&Array.isArray(pedRaw.items))PED=pedRaw;}catch(e){}
function guardarPED(){try{localStorage.setItem(PED_KEY,JSON.stringify(PED));}catch(e){}}
var errorPedido=null;
function lineasDesdeItems(items){
 return items.map(function(i){
  var p=producto(i.pid);if(!p)return null;
  var v=i.vid?porId(p.variantes,i.vid):null;
  if(i.vid&&!v)return null;
  return {pid:p.id,vid:i.vid||"",nombre:p.nombre,variante:v?v.nombre:"",
   categoria:p.categoria,precio:precioVenta(p),costo:p.costo||0,cant:i.cant,
   hay:v?v.stock:stockDe(p)};
 }).filter(Boolean);
}
function pedidosFiltrados(){
 var hoy=hoyISO();
 return DB.pedidos.filter(function(o){
  if(F.filtroPedidos==="por-cobrar"&&!(esVenta(o)&&saldo(o)>0))return false;
  if(F.filtroPedidos==="ventas-hoy"&&!(esVenta(o)&&o.fecha===hoy))return false;
  if(ESTADOS[F.filtroPedidos]&&o.estado!==F.filtroPedidos)return false;
  return coincide(F.qPedidos,o.numero+" "+o.clienteNombre+" "+
   o.lineas.map(function(l){return l.nombre;}).join(" ")+" "+(o.nota||""));
 }).sort(function(a,b){return b.fecha.localeCompare(a.fecha)||b.numero-a.numero;});
}
function vistaPedidos(){
 var lista=pedidosFiltrados();
 var titulos={"por-cobrar":"Pedidos por cobrar","ventas-hoy":"Ventas de hoy",nuevo:"Pedidos por confirmar"};
 return "<h2>"+(titulos[F.filtroPedidos]||"Pedidos")+"</h2>"+
 '<p class="lead">Nuevo → confirmado (ahí se descuenta el stock, una sola vez) → entregado. '+
 "Los pedidos del enlace te llegan por WhatsApp: regístralos aquí al confirmarlos con el cliente.</p>"+
 buscador("qPedidos","Número, cliente o producto…")+
 chips("Estado",F.filtroPedidos,[["todos","Todos"],["nuevo","Nuevos"],["confirmado","Confirmados"],
  ["entregado","Entregados"],["cancelado","Cancelados"],["por-cobrar","Por cobrar"],
  ["ventas-hoy","Ventas de hoy"]],"filtro-pedidos")+
 (lista.length?'<p class="muted small">'+lista.length+" en esta lista · "+
   fmtMoney(lista.filter(function(o){return o.estado!=="cancelado";})
    .reduce(function(a,o){return a+totalPedido(o);},0))+" sin cancelados</p>"+
  '<div class="list">'+lista.slice(0,150).map(tarjetaPedido).join("")+"</div>":
  vacio("Ningún pedido en esta lista","Cuando registres pedidos, aparecerán aquí con su estado y su saldo."));
}
function totalesHTML(lineas,descuento,envio,entrega,cuponCodigo){
 var sub=subtotalLineas(lineas);
 return '<div class="totales"><div class="kv"><span class="k">Subtotal</span><span class="v">'+fmtMoney(sub)+"</span></div>"+
 (descuento?'<div class="kv"><span class="k">Cupón '+esc(cuponCodigo||"")+'</span><span class="v">−'+fmtMoney(descuento)+"</span></div>":"")+
 '<div class="kv"><span class="k">'+(entrega==="entrega"?"Envío":"Retiro")+'</span><span class="v">'+
 (entrega!=="entrega"?"sin costo":envio==null?"por acordar":envio===0?"gratis":fmtMoney(envio))+"</span></div>"+
 '<div class="gran"><span><strong>Total</strong>'+(envio==null&&entrega==="entrega"?" sin envío":"")+
 '</span><span class="v">'+fmtMoney(sub-(descuento||0)+(envio||0))+"</span></div></div>";
}
function vistaPedidoForm(){
 var o=P.id?pedido(P.id):null;
 if(o&&o.estado!=="nuevo")
  return volver("pedidos","Pedidos")+'<p class="warnbox">Los productos solo se editan en un pedido nuevo: '+
   "este ya está "+esc(ESTADOS[o.estado].toLowerCase())+" y su stock quedó movido. La nota y la dirección sí se pueden corregir en el pedido.</p>";
 var clave="pedido-"+(P.id||"nuevo");
 var v=conBorrador(clave,o?{fecha:o.fecha,clienteId:o.clienteId||"__nuevo",
   clienteNombre:o.clienteNombre,clienteWa:o.clienteWa?fmtPhone(o.clienteWa):"",
   entrega:o.entrega,direccion:o.direccion||"",cupon:o.cuponCodigo||"",nota:o.nota||""}:
  {fecha:hoyISO(),clienteId:"",clienteNombre:"",clienteWa:"",entrega:"",
   direccion:"",cupon:"",nota:""});
 var lineas=lineasDesdeItems(PED.items),sub=subtotalLineas(lineas);
 var sinStock=lineas.filter(function(l){return l.cant>l.hay;});
 var cupon=v.cupon?DB.cupones.filter(function(c){
   return c.codigo.toLowerCase()===String(v.cupon).toLowerCase();})[0]:null;
 var resCupon=cupon?aplicarCupon(cupon,sub,esFecha(v.fecha)?v.fecha:hoyISO()):null;
 var envio=v.entrega?calcEnvio(DB.negocio,v.entrega,sub):null;
 var disponibles=DB.productos.filter(function(p){
  return coincide(F.qPedidoProd,p.nombre+" "+p.categoria+" "+(p.codigo||""));
 }).sort(function(a,b){return (b.destacado-a.destacado)||a.nombre.localeCompare(b.nombre,"es");});
 return volver("pedidos","Pedidos")+
 "<h2>"+(o?"Editar pedido n.º "+o.numero:"Nuevo pedido")+"</h2>"+
 '<p class="lead">Arma el pedido, elige el cliente y guárdalo como nuevo. El stock se descuenta recién al confirmarlo'+
 (o?"; al editar productos se toman los precios de hoy":"")+".</p>"+avisoBorrador(v)+
 "<h3>1. Productos</h3>"+
 (lineas.length?'<div class="list">'+lineas.map(function(l){
   return '<div class="linea"><span class="grow"><span class="t">'+esc(l.nombre)+"</span>"+
    (l.variante?'<br><span class="d">'+esc(l.variante)+"</span>":"")+
    '<br><span class="d">'+fmtMoney(l.precio)+" c/u · hay "+l.hay+
    (l.cant>l.hay?' · <strong>supera el stock: no se podrá confirmar así</strong>':"")+"</span></span>"+
    '<span class="qty"><button data-act="ped-cant" data-id="'+l.pid+'" data-z="'+l.vid+
    '" data-n="-1" aria-label="Quitar uno">−</button><span class="n">'+l.cant+"</span>"+
    '<button data-act="ped-cant" data-id="'+l.pid+'" data-z="'+l.vid+
    '" data-n="1" aria-label="Agregar uno">+</button></span>'+
    '<span class="amt">'+fmtMoney(l.precio*l.cant)+"</span>"+
    '<button class="btn danger auto" data-act="ped-quitar" data-id="'+l.pid+'" data-z="'+l.vid+'">Quitar</button></div>';
  }).join("")+"</div>"+
  (sinStock.length?'<p class="warnbox" role="alert"><strong>Ojo con el stock:</strong> '+
   sinStock.map(function(l){return esc(l.nombre+(l.variante?" ("+l.variante+")":""))+
    (l.hay<=0?" está agotado":" pide "+l.cant+" y hay "+l.hay);}).join(" · ")+
   ". Puedes guardarlo como pedido nuevo si esperas mercadería, pero <strong>no se podrá confirmar</strong> hasta que alcance el stock o corrijas la cantidad.</p>":""):
  '<p class="muted">Todavía no agregas productos. Búscalos abajo.</p>')+
 buscador("qPedidoProd","Buscar en tu catálogo…")+
 (disponibles.length?'<div class="list">'+disponibles.slice(0,15).map(function(p){
   return '<div class="item"><span class="grow"><span class="t">'+esc(p.nombre)+'</span><br><span class="d">'+
    esc(p.categoria)+" · "+fmtMoney(precioVenta(p))+" · "+esc(estadoStock(p).palabra)+
    (p.activo?"":" · oculto en el enlace")+"</span>"+
    ((p.variantes||[]).length?'<span class="chips">'+p.variantes.map(function(x){
       return '<button class="chip" data-act="ped-agregar" data-id="'+p.id+'" data-z="'+x.id+'">+ '+
        esc(x.nombre)+(x.stock>0?" ("+x.stock+")":" (agotada)")+"</button>";}).join("")+"</span>":"")+
    "</span>"+
    ((p.variantes||[]).length?"":'<button class="btn sec auto" data-act="ped-agregar" data-id="'+p.id+'">'+(stockDe(p)>0?"Agregar":"Agregar agotado")+'</button>')+
    "</div>";
  }).join("")+"</div>"+
  (disponibles.length>15?'<p class="muted small">Se muestran 15 de '+disponibles.length+": busca para afinar.</p>":""):
  vacio(DB.productos.length?"Nada con esa búsqueda":"Primero carga productos",
   DB.productos.length?"Prueba otra palabra.":"Sin catálogo no hay pedido que armar.",
   DB.productos.length?"":'<div class="stack"><button class="btn coral" data-act="nuevo-producto">Agregar un producto</button></div>'))+
 "<h3>2. Cliente y entrega</h3>"+
 '<form data-form="pedido" data-draft="'+clave+'" data-id="'+(P.id||"")+'" novalidate>'+
 '<p class="ferr" id="err-general" hidden></p>'+
 campo("Fecha del pedido","fecha",v.fecha,{type:"date"})+
 selector("Cliente","clienteId",v.clienteId,[["","Elige una opción…"],["__nuevo","Cliente nuevo…"]].concat(
  DB.clientes.slice().sort(function(a,b){return a.nombre.localeCompare(b.nombre,"es");})
   .map(function(c){return [c.id,c.nombre];})),{rerender:true})+
 (v.clienteId==="__nuevo"?
  campo("Nombre del cliente","clienteNombre",v.clienteNombre,{maxlen:140})+
  campo("WhatsApp del cliente (opcional)","clienteWa",v.clienteWa,
   {type:"tel",mode:"tel",ph:"099 123 4567",hint:"Celular de Ecuador. Con él podrás mandarle el comprobante."}):"")+
 selector("¿Entrega o retiro?","entrega",v.entrega,[["","Elige una opción…"],
  ["entrega","Entrega a domicilio"],["retiro","Retiro en el local"]],{rerender:true})+
 (v.entrega==="entrega"?
  campo("Dirección de entrega","direccion",v.direccion,{maxlen:240,ph:"Calle, número, referencia y sector"}):"")+
 (DB.cupones.length?
  selector("Cupón interno (opcional)","cupon",v.cupon,[["","Sin cupón"]].concat(
   DB.cupones.map(function(c){return [c.codigo,c.codigo+" · "+
    (c.tipo==="porcentaje"?c.valor+" %":fmtMoney(c.valor))+(c.activo?"":" · inactivo")];})),
   {rerender:true,hint:"Los cupones no viajan en el enlace: los aplicas tú."}):"")+
 (resCupon&&resCupon.error?'<p class="warnbox">'+esc(resCupon.error)+"</p>":"")+
 area("Nota (opcional)","nota",v.nota,"Ej.: llegó por WhatsApp, paga por transferencia.")+
 (lineas.length&&v.entrega?
  totalesHTML(lineas,resCupon&&!resCupon.error?resCupon.descuento:0,envio,v.entrega,v.cupon):
  lineas.length?'<p class="note">Subtotal: <strong>'+fmtMoney(sub)+"</strong>. Elige entrega o retiro para ver el total.</p>":"")+
 '<div class="stack"><button class="btn coral huge" type="submit">'+
 (o?"Guardar el pedido":"Guardar como pedido nuevo")+"</button></div></form>";
}
function textoPedidoCliente(o){
 var n=DB.negocio;
 return "Hola, "+o.clienteNombre+". Soy de "+n.nombre+". Su pedido n.º "+o.numero+
  " ("+ESTADOS[o.estado].toLowerCase()+"):\n\n"+
  o.lineas.map(function(l){return "• "+l.cant+" × "+l.nombre+(l.variante?" ("+l.variante+")":"")+
   " = "+fmtMoney(l.precio*l.cant);}).join("\n")+
  "\n\nSubtotal: "+fmtMoney(subtotalLineas(o.lineas))+
  (o.descuento?"\nCupón "+o.cuponCodigo+": −"+fmtMoney(o.descuento):"")+
  "\n"+(o.entrega==="entrega"?"Envío: "+(o.envio?fmtMoney(o.envio):"gratis o por acordar"):"Retiro en el local")+
  "\nTotal: "+fmtMoney(totalPedido(o))+
  "\nPagado: "+fmtMoney(pagado(o))+
  (o.estado==="cancelado"?"\nPedido cancelado: sin saldo por cobrar."+
   (pagado(o)>0?"\nDevolución pendiente: "+fmtMoney(pagado(o)):""):
   "\nSaldo: "+fmtMoney(saldo(o)))+
  (o.estado==="cancelado"?"":"\n\nGracias por su compra.");
}
function vistaPedido(){
 var o=pedido(P.id);
 if(!o)return volver("pedidos","Pedidos")+vacio("Ese pedido ya no existe","");
 var sal=saldo(o);
 return volver("pedidos","Pedidos")+
 (errorPedido&&errorPedido.id===o.id?'<p class="err">'+esc(errorPedido.msg)+"</p>":"")+
 "<h2>Pedido n.º "+o.numero+" "+tagEstado(o.estado)+"</h2>"+
 '<p class="lead">'+esc(fmtFecha(o.fecha))+" · "+(o.entrega==="entrega"?"entrega a domicilio":"retiro en el local")+
 (o.stockDescontado?" · stock ya descontado":" · stock sin descontar")+"</p>"+
 '<div class="card flat"><div class="kv"><span class="k">Cliente</span><span class="v">'+esc(o.clienteNombre)+"</span></div>"+
 (o.clienteWa?'<div class="kv"><span class="k">WhatsApp</span><span class="v">'+esc(fmtPhone(o.clienteWa))+"</span></div>":"")+
 (o.direccion?'<div class="kv"><span class="k">Dirección</span><span class="v">'+esc(o.direccion)+"</span></div>":"")+
 (o.nota?'<div class="kv"><span class="k">Nota</span><span class="v">'+esc(o.nota)+"</span></div>":"")+"</div>"+
 "<h3>Productos</h3>"+
 '<div class="list">'+o.lineas.map(function(l){
   return '<div class="linea"><span class="grow"><span class="t">'+l.cant+" × "+esc(l.nombre)+"</span>"+
    (l.variante?'<br><span class="d">'+esc(l.variante)+"</span>":"")+
    '<br><span class="d">'+fmtMoney(l.precio)+" c/u · precio congelado al registrar</span></span>"+
    '<span class="amt">'+fmtMoney(l.precio*l.cant)+"</span></div>";
  }).join("")+"</div>"+
 totalesHTML(o.lineas,o.descuento,o.envio,o.entrega,o.cuponCodigo)+
 '<div class="card flat"><div class="kv"><span class="k">Total</span><span class="v big">'+fmtMoney(totalPedido(o))+"</span></div>"+
 '<div class="kv"><span class="k">Pagado</span><span class="v">'+fmtMoney(pagado(o))+"</span></div>"+
 (o.estado==="cancelado"?
  '<div class="kv"><span class="k">Estado</span><span class="v big">Cancelado</span></div>'+
  '<div class="kv"><span class="k">Por cobrar</span><span class="v">Nada · sin saldo por cobrar</span></div>'+
  (pagado(o)>0?'<div class="kv"><span class="k">Devolución pendiente</span><span class="v big">'+fmtMoney(pagado(o))+"</span></div>":""):
  '<div class="kv"><span class="k">Saldo</span><span class="v big">'+fmtMoney(sal)+"</span></div>")+"</div>"+
 (o.estado==="cancelado"&&pagado(o)>0?'<p class="warnbox"><strong>Devolución pendiente de '+fmtMoney(pagado(o))+'.</strong> El pedido está cancelado y no tiene saldo por cobrar; acuerda la devolución con el cliente.</p>':"")+
 ((o.pagos||[]).length?"<h3>Pagos</h3>"+'<div class="list">'+o.pagos.map(function(p){
    return '<div class="item"><span class="grow"><span class="t">'+fmtMoney(p.monto)+" · "+esc(p.metodo)+
     '</span><br><span class="d">'+esc(fmtFechaCorta(p.fecha))+
     (p.referencia?" · comprobante "+esc(p.referencia):"")+"</span></span></div>";
   }).join("")+"</div>":"")+
 (o.estado==="nuevo"&&!o.descuento&&DB.cupones.length?
  '<form data-form="cupon-pedido" data-id="'+o.id+'" novalidate>'+
  campo("¿El cliente trajo un cupón? Escríbelo","codigo","",{maxlen:40,ph:"Ej.: BIENVENIDA10",
   hint:"Se valida aquí: vencimiento, compra mínima y que esté activo."})+
  '<div class="stack"><button class="btn sec" type="submit">Aplicar cupón</button></div></form>':"")+
 '<div class="stack">'+
 (o.estado==="nuevo"?
  '<button class="btn coral huge" data-act="confirmar-pedido" data-id="'+o.id+'">Confirmar pedido y descontar stock</button>'+
  '<button class="btn sec" data-act="editar-pedido" data-id="'+o.id+'">Editar productos y datos</button>':"")+
 (o.estado==="confirmado"?
  '<button class="btn coral huge" data-act="entregar-pedido" data-id="'+o.id+'">Marcar como entregado</button>':"")+
 (o.estado!=="cancelado"&&sal>0?
  '<button class="btn sec huge" data-act="nuevo-cobro" data-id="'+o.id+'">Registrar pago</button>':"")+
 '<button class="btn sec" data-act="comprobante" data-id="'+o.id+'">Ver comprobante interno</button>'+
 botonWA(o.clienteWa,textoPedidoCliente(o),"Mandar el detalle al cliente")+
 (o.clienteId&&cliente(o.clienteId)?
  '<button class="btn sec" data-act="cliente" data-id="'+o.clienteId+'">Ver ficha del cliente</button>':"")+
 "</div>"+
 (o.estado!=="cancelado"?
  '<details><summary>Corregir nota o dirección</summary>'+
  '<form data-form="pedido-nota" data-id="'+o.id+'" novalidate>'+
  (o.entrega==="entrega"?campo("Dirección de entrega","direccion",o.direccion||"",{maxlen:240}):"")+
  area("Nota","nota",o.nota||"")+
  '<div class="stack"><button class="btn sec" type="submit">Guardar corrección</button></div></form></details>':"")+
 '<p class="muted small">Regla de la casa: los productos se editan solo en un pedido nuevo. '+
 "Al confirmar se descuenta el stock una sola vez; cancelar un pedido confirmado lo devuelve exactamente una vez, y cancelar uno nuevo no toca el stock.</p>"+
 (o.estado==="nuevo"||o.estado==="confirmado"?
  '<div class="stack"><button class="btn danger" data-act="cancelar-pedido" data-id="'+o.id+'">Cancelar pedido</button></div>':
  o.estado==="entregado"?'<p class="muted small">Un pedido entregado no se cancela desde aquí: si hubo una devolución, registra la entrada en Ajustar stock con su motivo.</p>':"");
}
function vistaCobroForm(){
 var o=pedido(P.id);if(!o)return volver("pedidos","Pedidos")+vacio("Ese pedido ya no existe","");
 if(o.estado==="cancelado")return volver("pedidos","Pedidos")+'<p class="warnbox"><strong>Pedido cancelado, sin saldo por cobrar.</strong>'+(pagado(o)>0?" Devolución pendiente de "+fmtMoney(pagado(o))+".":"")+"</p>";
 var v=conBorrador("cobro-"+o.id,{monto:"",metodo:"",fecha:hoyISO(),referencia:""});
 return '<div class="formwrap">'+volver("pedidos","Pedidos")+
 "<h2>Registrar pago</h2>"+
 '<p class="lead">Pedido n.º '+o.numero+" · "+esc(o.clienteNombre)+". Total "+fmtMoney(totalPedido(o))+
 ", pagado "+fmtMoney(pagado(o))+", <strong>saldo "+fmtMoney(saldo(o))+"</strong>.</p>"+avisoBorrador(v)+
 '<form data-form="cobro" data-draft="cobro-'+o.id+'" data-id="'+o.id+'" novalidate>'+
 campo("Monto que recibiste","monto",v.monto,{mode:"decimal",cls:"money",ph:"20,00",
  hint:"No puede pasar del saldo. Verifica el comprobante contra tu cuenta antes de registrarlo."})+
 selector("¿Cómo te pagó?","metodo",v.metodo,[["","Elige una opción…"]].concat(
  METODOS.map(function(m){return [m,m];})))+
 campo("Fecha del pago","fecha",v.fecha,{type:"date"})+
 campo("Referencia del comprobante (opcional)","referencia",v.referencia,{maxlen:160,
  ph:"Ej.: transferencia 8841, PeiGo 12:40"})+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar pago</button></div></form></div>';
}
function vistaComprobante(){
 var o=pedido(P.id);if(!o)return volver("pedidos","Pedidos")+vacio("Ese pedido ya no existe","");
 var n=DB.negocio;
 return volver("pedidos","Pedidos")+
 '<div class="formwrap"><div class="receipt"><div class="rhead">'+logoSVG()+
 '<p class="neg">'+esc(n.nombre)+"</p>"+
 '<p class="muted small">'+esc([n.direccion,n.ciudad].filter(Boolean).join(" · "))+
 (n.wa?"<br>WhatsApp "+esc(fmtPhone(n.wa)):"")+"</p>"+
 "<p><strong>Comprobante interno · pedido n.º "+o.numero+"</strong><br>"+
 esc(fmtFecha(o.fecha))+" · "+esc(ESTADOS[o.estado])+"</p></div>"+
 '<div class="kv"><span class="k">Cliente</span><span class="v">'+esc(o.clienteNombre)+"</span></div>"+
 '<div class="kv"><span class="k">Entrega</span><span class="v">'+
 (o.entrega==="entrega"?esc(o.direccion||"a domicilio"):"Retiro en el local")+"</span></div>"+
 o.lineas.map(function(l){
  return '<div class="kv"><span class="k">'+l.cant+" × "+esc(l.nombre)+
   (l.variante?" ("+esc(l.variante)+")":"")+"<br>"+fmtMoney(l.precio)+' c/u</span><span class="v">'+
   fmtMoney(l.precio*l.cant)+"</span></div>";}).join("")+
 '<div class="kv"><span class="k">Subtotal</span><span class="v">'+fmtMoney(subtotalLineas(o.lineas))+"</span></div>"+
 (o.descuento?'<div class="kv"><span class="k">Cupón '+esc(o.cuponCodigo)+'</span><span class="v">−'+fmtMoney(o.descuento)+"</span></div>":"")+
 '<div class="kv"><span class="k">'+(o.entrega==="entrega"?"Envío":"Retiro")+'</span><span class="v">'+
 (o.entrega==="entrega"?(o.envio?fmtMoney(o.envio):"gratis o por acordar"):"sin costo")+"</span></div>"+
 '<div class="kv"><span class="k"><strong>Total</strong></span><span class="v big">'+fmtMoney(totalPedido(o))+"</span></div>"+
 '<div class="kv"><span class="k">Pagado</span><span class="v">'+fmtMoney(pagado(o))+"</span></div>"+
 (o.estado==="cancelado"?
  '<div class="saldo"><p class="muted small" style="margin:0">Cancelado · sin saldo por cobrar</p>'+
  (pagado(o)>0?'<p class="num" style="margin:0">Devolución pendiente '+fmtMoney(pagado(o))+"</p>":'<p class="num" style="margin:0">'+fmtMoney(0)+"</p>")+"</div>":
  '<div class="saldo"><p class="muted small" style="margin:0">Saldo</p><p class="num" style="margin:0">'+
  fmtMoney(saldo(o))+"</p></div>")+
 ((o.pagos||[]).length?'<p class="muted small">Pagos: '+o.pagos.map(function(p){
    return esc(fmtFechaCorta(p.fecha))+" "+fmtMoney(p.monto)+" "+esc(p.metodo)+
     (p.referencia?" ("+esc(p.referencia)+")":"");}).join(" · ")+"</p>":"")+
 '<p class="muted small">Comprobante interno de control. <strong>No es factura electrónica del SRI.</strong></p></div>'+
 '<div class="stack noprint">'+
 botonWA(o.clienteWa,textoPedidoCliente(o),"Mandar al cliente por WhatsApp")+
 '<button class="btn sec" data-act="copiar-comprobante" data-id="'+o.id+'">Copiar el detalle</button>'+
 '<button class="btn sec" data-act="imprimir">Imprimir o guardar en PDF</button></div></div>';
}

/* ---------- clientes y cupones ---------- */
function saldoCliente(id){
 return DB.pedidos.filter(function(o){return o.clienteId===id&&esVenta(o);})
  .reduce(function(a,o){return a+Math.max(0,saldo(o));},0);
}
function vistaClientes(){
 var lista=DB.clientes.filter(function(c){
  return coincide(F.qClientes,c.nombre+" "+(c.direccion||"")+" "+(c.wa||""));
 }).sort(function(a,b){return a.nombre.localeCompare(b.nombre,"es");});
 return volver("mas","Más")+"<h2>Clientes</h2>"+
 '<p class="lead">'+DB.clientes.length+" clientes en este dispositivo. Nadie más los ve.</p>"+
 buscador("qClientes","Nombre, sector o teléfono…")+
 (lista.length?'<div class="list">'+lista.map(function(c){
   var s=saldoCliente(c.id),n=DB.pedidos.filter(function(o){return o.clienteId===c.id;}).length;
   return '<button class="item" data-act="cliente" data-id="'+c.id+'">'+avatar(c.nombre)+
    '<span class="grow"><span class="t">'+esc(c.nombre)+'</span><br><span class="d">'+
    n+" pedidos"+(c.wa?" · "+esc(fmtPhone(c.wa)):"")+
    (s>0?' · <strong>debe '+fmtMoney(s)+"</strong>":"")+'</span></span><span class="chev">›</span></button>';
  }).join("")+"</div>":
  vacio("Sin clientes en esta lista","Se crean al registrar un pedido o con el botón de abajo."))+
 '<div class="stack"><button class="btn coral huge" data-act="nuevo-cliente">Nuevo cliente</button></div>';
}
function vistaCliente(){
 var c=cliente(P.id);if(!c)return volver("mas","Más")+vacio("Ese cliente ya no existe","");
 var suyos=DB.pedidos.filter(function(o){return o.clienteId===c.id;})
  .sort(function(a,b){return b.fecha.localeCompare(a.fecha)||b.numero-a.numero;});
 var comprado=suyos.filter(esVenta).reduce(function(a,o){return a+totalPedido(o);},0);
 return volver("mas","Más")+"<h2>"+esc(c.nombre)+"</h2>"+
 '<div class="kpis">'+
 '<div class="kpi"><span class="lbl">Comprado</span><div class="num">'+fmtMoney(comprado)+'</div><span class="det">confirmados y entregados</span></div>'+
 '<div class="kpi coral"><span class="lbl">Por cobrar</span><div class="num">'+fmtMoney(saldoCliente(c.id))+'</div><span class="det">'+suyos.length+' pedidos en total</span></div></div>'+
 '<div class="card flat">'+
 (c.wa?'<div class="kv"><span class="k">WhatsApp</span><span class="v">'+esc(fmtPhone(c.wa))+"</span></div>":"")+
 (c.direccion?'<div class="kv"><span class="k">Dirección</span><span class="v">'+esc(c.direccion)+"</span></div>":"")+
 (c.nota?'<div class="kv"><span class="k">Nota</span><span class="v">'+esc(c.nota)+"</span></div>":"")+
 (!c.wa&&!c.direccion&&!c.nota?'<p class="muted">Sin datos de contacto guardados.</p>':"")+"</div>"+
 '<div class="stack">'+
 botonWA(c.wa,"Hola, "+c.nombre+". Soy de "+DB.negocio.nombre+".","Escribirle por WhatsApp")+
 '<button class="btn sec" data-act="editar-cliente" data-id="'+c.id+'">Editar cliente</button></div>'+
 "<h3>Su historial</h3>"+
 (suyos.length?'<div class="list">'+suyos.map(tarjetaPedido).join("")+"</div>":
  vacio("Todavía no compra","Su primer pedido aparecerá aquí."))+
 '<div class="stack"><button class="btn danger" data-act="borrar-cliente" data-id="'+c.id+'">Borrar cliente</button></div>'+
 '<p class="muted small">Borrarlo no borra sus pedidos: quedan con su nombre para que tus cuentas sigan cuadrando.</p>';
}
function vistaClienteForm(){
 var c=P.id?cliente(P.id):null,clave="cliente-"+(P.id||"nuevo");
 var v=conBorrador(clave,c?{nombre:c.nombre,wa:c.wa?fmtPhone(c.wa):"",
  direccion:c.direccion||"",nota:c.nota||""}:{nombre:"",wa:"",direccion:"",nota:""});
 return '<div class="formwrap">'+volver("mas","Más")+
 "<h2>"+(c?"Editar cliente":"Nuevo cliente")+"</h2>"+avisoBorrador(v)+
 '<form data-form="cliente" data-draft="'+clave+'" data-id="'+(P.id||"")+'" novalidate>'+
 campo("Nombre","nombre",v.nombre,{maxlen:140})+
 campo("WhatsApp (opcional)","wa",v.wa,{type:"tel",mode:"tel",ph:"099 123 4567",
  hint:"Celular de Ecuador. Sin número válido no aparece ningún botón de WhatsApp."})+
 campo("Dirección (opcional)","direccion",v.direccion,{maxlen:240})+
 area("Nota (opcional)","nota",v.nota,"Ej.: talla M, prefiere transferencia.")+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar cliente</button></div></form></div>';
}
function vistaCupones(){
 return volver("mas","Más")+"<h2>Cupones</h2>"+
 '<p class="lead">Promociones internas: no viajan en el enlace público. El cliente escribe el código en su pedido y tú lo aplicas al registrarlo, con vencimiento y compra mínima validados.</p>'+
 (DB.cupones.length?'<div class="list">'+DB.cupones.map(function(c){
   var vencido=c.vence&&hoyISO()>c.vence;
   return '<button class="item" data-act="editar-cupon" data-id="'+c.id+'">'+icono("cupon")+
    '<span class="grow"><span class="t">'+esc(c.codigo)+"</span> "+
    '<span class="tag '+(vencido?"bad":c.activo?"ok":"grey")+'">'+
    (vencido?"Vencido":c.activo?"Activo":"Inactivo")+"</span>"+
    '<br><span class="d">'+(c.tipo==="porcentaje"?c.valor+" % de descuento":fmtMoney(c.valor)+" de descuento")+
    (c.minima?" · desde "+fmtMoney(c.minima):"")+
    (c.vence?" · vence "+esc(fmtFechaCorta(c.vence)):" · sin vencimiento")+
    '</span></span><span class="chev">›</span></button>';
  }).join("")+"</div>":
  vacio("Sin cupones todavía","Crea uno para tu próxima promoción: porcentaje o monto, con compra mínima y vencimiento."))+
 '<div class="stack"><button class="btn coral huge" data-act="nuevo-cupon">Nuevo cupón</button></div>';
}
function vistaCuponForm(){
 var c=P.id?porId(DB.cupones,P.id):null,clave="cupon-"+(P.id||"nuevo");
 var v=conBorrador(clave,c?{codigo:c.codigo,tipo:c.tipo,
   valor:c.tipo==="porcentaje"?c.valor:moneyInput(c.valor),minima:moneyInput(c.minima),
   vence:c.vence||"",activo:c.activo?"1":""}:
  {codigo:"",tipo:"",valor:"",minima:"",vence:"",activo:"1"});
 return '<div class="formwrap">'+volver("mas","Más")+
 "<h2>"+(c?"Editar cupón":"Nuevo cupón")+"</h2>"+avisoBorrador(v)+
 '<form data-form="cupon" data-draft="'+clave+'" data-id="'+(P.id||"")+'" novalidate>'+
 campo("Código","codigo",v.codigo,{maxlen:40,ph:"Ej.: BIENVENIDA10"})+
 selector("Tipo de descuento","tipo",v.tipo,[["","Elige una opción…"],
  ["porcentaje","Porcentaje (%)"],["monto","Monto fijo ($)"]],{rerender:true})+
 campo(v.tipo==="monto"?"Monto del descuento":"Valor (porcentaje o monto según el tipo)",
  "valor",v.valor,{mode:"decimal",cls:"money",ph:v.tipo==="monto"?"5,00":"10"})+
 campo("Compra mínima (opcional)","minima",v.minima,{mode:"decimal",ph:"30,00"})+
 campo("Vence el (opcional)","vence",v.vence,{type:"date"})+
 '<label class="check"><input type="checkbox" name="activo" value="1"'+(v.activo?" checked":"")+'><span>Cupón activo</span></label>'+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar cupón</button></div></form>'+
 (c?'<div class="stack"><button class="btn danger" data-act="borrar-cupon" data-id="'+c.id+'">Borrar cupón</button></div>'+
  '<p class="muted small">Los pedidos que ya lo usaron conservan su descuento congelado.</p>':"")+"</div>";
}

/* ---------- reportes ---------- */
function rangoPeriodo(){
 var hoy=hoyISO(),d=parseFecha(hoy);
 if(F.periodo==="7")return [sumaDias(hoy,-6),hoy,"últimos 7 días"];
 if(F.periodo==="mes")return [fechaISO(new Date(d.getFullYear(),d.getMonth(),1)),hoy,"este mes"];
 if(F.periodo==="todo")return ["2000-01-01","2999-12-31","todo el historial"];
 return [sumaDias(hoy,-29),hoy,"últimos 30 días"];
}
function barras(filas,cls){
 if(!filas.length)return '<p class="muted">Sin ventas en este periodo.</p>';
 var max=Math.max.apply(null,filas.map(function(f){return f.total;}))||1;
 return filas.slice(0,10).map(function(f){
  return '<div class="bar-row"><span class="lbl">'+esc(f.nombre)+
   '<br><span class="muted small">'+f.cant+" unidades</span></span>"+
   '<span class="bar '+(cls||"")+'"><i style="width:'+Math.max(3,Math.round(f.total/max*100))+'%"></i></span>'+
   '<span class="v">'+fmtMoney(f.total)+"</span></div>";
 }).join("");
}
function vistaReportes(){
 var r0=rangoPeriodo(),r=reporte(r0[0],r0[1]);
 function kpi(cls,lbl,num,det){
  return '<div class="kpi '+cls+'"><span class="lbl">'+lbl+'</span><div class="num">'+num+
   '</div><span class="det">'+det+"</span></div>";}
 return "<h2>Reportes</h2>"+
 '<p class="lead">Ventas = pedidos <strong>confirmados y entregados</strong> por fecha del pedido; '+
 "los nuevos y cancelados quedan fuera de ventas, pendiente y cobrado; lo pagado en un cancelado sale aparte como devolución pendiente. Cobrado = pagos con fecha en el periodo. "+
 "Margen bruto sin envío: mercadería menos cupones, menos el costo congelado de cada línea.</p>"+
 chips("Periodo",F.periodo,[["7","7 días"],["30","30 días"],["mes","Este mes"],["todo","Todo"]],"periodo")+
 '<p class="muted small">Periodo: '+esc(r0[2])+".</p>"+
 '<div class="kpis">'+
  kpi("","Ventas",fmtMoney(r.total),r.pedidos+" pedidos · "+r.unidades+" productos")+
  kpi("coral","Cobrado",fmtMoney(r.cobrado),"pagos del periodo")+
  kpi("amber","Pendiente",fmtMoney(r.pendiente),"saldos de esas ventas")+
  kpi("blue","Ticket promedio",fmtMoney(r.ticket),"por pedido vendido")+
  kpi("","Margen bruto",fmtMoney(r.margen),"mercadería "+fmtMoney(r.mercaderia)+" − costo "+fmtMoney(r.costo))+
  kpi("blue","Inventario a costo",fmtMoney(r.invCosto),"a precio de venta "+fmtMoney(r.invPrecio))+
  kpi("coral","Devoluciones pendientes",fmtMoney(r.devolucionPendiente),r.devoluciones.length+(r.devoluciones.length===1?" pedido cancelado pagado":" pedidos cancelados pagados"))+
 "</div>"+
 (r.devoluciones.length?'<p class="warnbox"><strong>Devolución pendiente:</strong> '+
  r.devoluciones.map(function(o){return "n.º "+o.numero+" · "+esc(o.clienteNombre)+" · "+fmtMoney(pagado(o));}).join(" · ")+
  ". No suma como venta, cobrado ni saldo por cobrar.</p>":"")+
 '<div class="cols-eq"><section class="card"><h3 style="margin-top:0">Lo que más se vende</h3>'+
  barras(r.top)+"</section>"+
 '<section class="card"><h3 style="margin-top:0">Por categoría</h3>'+barras(r.categorias,"coral")+"</section></div>"+
 "<h3>Stock que pide atención</h3>"+
 ((r.agotados.length||r.bajos.length)?
  '<div class="list">'+r.agotados.concat(r.bajos).map(function(p){
    var e=estadoStock(p);
    return '<button class="item" data-act="producto" data-id="'+p.id+'"><span class="grow">'+
     '<span class="t">'+esc(p.nombre)+'</span><br><span class="d">'+esc(p.categoria)+
     " · "+fmtMoney(precioVenta(p))+'</span></span><span class="'+e.cls+'">'+esc(e.palabra)+"</span></button>";
   }).join("")+"</div>":
  '<p class="okbox">Nada agotado ni en stock bajo. Bien ahí.</p>')+
 '<div class="stack"><button class="btn sec" data-act="csv" data-id="pedidos">Descargar pedidos en CSV</button>'+
 '<button class="btn sec" data-act="csv" data-id="productos">Descargar catálogo e inventario en CSV</button>'+
 '<button class="btn sec" data-act="csv" data-id="clientes">Descargar clientes en CSV</button></div>';
}

/* ---------- más, ajustes, ayuda, respaldo ---------- */
function vistaMas(){
 var items=[
  ["clientes","Clientes",DB.clientes.length+" clientes, historial y saldos","clientes"],
  ["cupon","Cupones",DB.cupones.length+" promociones internas","cupones"],
  ["enlace","Enlace público","Tu catálogo para compartir","enlace"],
  ["historial","Historial de movimientos","Stock, pedidos, pagos y cambios","historial"],
  ["respaldo","Respaldo y exportaciones","JSON validado y CSV para Excel","respaldo"],
  ["ajustes","Ajustes del negocio","WhatsApp, envío, pagos y color","ajustes"],
  ["ayuda","Ayuda","Preguntas reales y soporte PixelAndina","ayuda"]];
 return '<h2>Más</h2><p class="lead">'+esc(DB.negocio.nombre)+" · "+esc(DB.negocio.rubro)+"</p>"+
 '<div class="menu">'+items.map(function(i){
  return '<button class="item" data-act="ir" data-v="'+i[3]+'">'+icono(i[0])+
   '<span class="grow"><span class="t">'+i[1]+'</span><br><span class="d">'+esc(i[2])+
   '</span></span><span class="chev">›</span></button>';}).join("")+"</div>"+
 '<p class="note"><strong>Precio:</strong> '+PRECIO+'. Sin paywall en esta versión.</p>'+
 '<p class="muted small">Catálogo que vende '+VERSION+" ("+BUILD+") · PixelAndina. "+avisoLocal()+"</p>";
}
function vistaHistorial(){
 var filas=DB.audit.filter(function(a){return coincide(F.qHist,a.tipo+" "+a.detalle);});
 return volver("mas","Más")+'<h2>Historial de movimientos</h2>'+
 '<p class="lead">Productos, stock, pedidos, confirmaciones, cancelaciones, pagos, cupones, enlaces y respaldos de este dispositivo.</p>'+
 buscador("qHist","Buscar en el historial…")+
 (filas.length?'<div class="list">'+filas.slice(0,200).map(function(a){
   return '<div class="item"><span class="grow"><span class="t">'+esc(a.tipo)+'</span><br><span class="d">'+
    esc(a.detalle)+"<br>"+esc(new Date(a.ts).toLocaleString("es-EC"))+"</span></span></div>";}).join("")+"</div>":
  vacio("Sin movimientos con esa búsqueda","Cuando vendas, ajustes stock o cobres, quedará anotado aquí."));
}
function vistaAjustes(){
 var n=DB.negocio;
 var v=conBorrador("ajustes",{nombre:n.nombre,rubro:n.rubro,ciudad:n.ciudad||"",
  direccion:n.direccion||"",horarios:n.horarios||"",wa:n.wa?fmtPhone(n.wa):"",
  envioCosto:moneyInput(n.envioCosto),envioGratisDesde:moneyInput(n.envioGratisDesde),
  pedidoMinimo:moneyInput(n.pedidoMinimo),color:n.color||"esmeralda",
  metodos:n.metodos||[]});
 return '<div class="formwrap">'+volver("mas","Más")+'<h2>Ajustes del negocio</h2>'+avisoBorrador(v)+
 '<form data-form="ajustes" data-draft="ajustes" novalidate>'+
 campo("Nombre del negocio","nombre",v.nombre,{maxlen:120})+
 selector("¿Qué vendes?","rubro",v.rubro,[["","Elige una opción…"]].concat(RUBROS.map(function(r){return [r,r];})))+
 campo("WhatsApp del negocio (opcional)","wa",v.wa,{type:"tel",mode:"tel",ph:"099 123 4567",
  hint:"A este número llegan los pedidos del enlace público."})+
 campo("Dirección (opcional)","direccion",v.direccion,{maxlen:240})+
 campo("Ciudad","ciudad",v.ciudad,{maxlen:80})+
 campo("Horarios (opcional)","horarios",v.horarios,{maxlen:200,ph:"Ej.: lunes a sábado, 10:00 a 19:00"})+
 "<h3>Envío y pedidos</h3>"+
 campo("Costo de envío (opcional)","envioCosto",v.envioCosto,{mode:"decimal",ph:"3,50",
  hint:"Vacío = «por acordar». Nunca se inventa un $ 0."})+
 campo("Envío gratis desde (opcional)","envioGratisDesde",v.envioGratisDesde,{mode:"decimal",ph:"40,00"})+
 campo("Pedido mínimo en la tienda (opcional)","pedidoMinimo",v.pedidoMinimo,{mode:"decimal",ph:"10,00",
  hint:"Solo frena el pedido del cliente en el enlace; tú puedes registrar lo que quieras."})+
 "<h3>Métodos de pago que aceptas</h3>"+
 checks("metodos",METODOS.map(function(m){return [m,m];}),comoLista(v.metodos))+
 selector("Color de tu marca","color",v.color,Object.keys(COLORES).map(function(k){
   return [k,COLORES[k][1]];}),
  {hint:"Solo colores con contraste verificado: tu tienda se lee siempre."})+
 '<div class="stack"><button class="btn coral huge" type="submit">Guardar ajustes</button></div></form>'+
 '<div class="card"><h3 style="margin-top:0">Precio y límites, claros</h3>'+
 '<p class="price" style="font-size:24px">'+PRECIO+"</p>"+
 "<p>"+avisoLocal()+" Si cambias de teléfono, lleva tus datos con el respaldo JSON de Más → Respaldo. "+
 "El comprobante es interno: no es factura electrónica del SRI.</p>"+
 '<p class="muted small">Versión '+VERSION+" ("+BUILD+") · Catálogo que vende, PixelAndina.</p></div></div>";
}
function vistaAyuda(){
 var qs=[
  ["¿El enlace muestra mi stock en vivo?","No, y te lo decimos claro: esta versión no tiene servidor, así que el catálogo viaja dentro del enlace con su fecha a la vista. El cliente arma el pedido y tú confirmas precios y disponibilidad. Cuando el catálogo cambie, Hoy te avisa para copiar el enlace nuevo."],
  ["¿Cuándo se descuenta el stock?","Al confirmar el pedido, una sola vez. Te recomendamos verificar primero el pago o el comprobante de transferencia o PeiGo contra tu cuenta. Si el stock no alcanza, la app bloquea y te nombra qué falta; un doble toque nunca descuenta dos veces."],
  ["¿Qué pasa si cancelo?","Cancelar un pedido confirmado devuelve el stock exactamente una vez. Cancelar uno nuevo no toca nada, porque nunca se descontó. Un entregado no se cancela: una devolución se registra como entrada en Ajustar stock, con su motivo."],
  ["¿El cliente ve mis costos o mis cupones?","Jamás. El enlace lleva solo tu negocio y los productos visibles con su precio. Costos, clientes, pedidos, cupones e historial se quedan en este dispositivo. El cupón que el cliente escriba va en el mensaje y lo aplicas tú, validado."],
  ["¿Por qué la foto que subí no sale en la tienda?","La foto local vive solo en tu teléfono y no cabe en un enlace. Para foto real en la tienda pon una foto por enlace https en el producto; si no, el cliente ve una ilustración cuidada de su categoría. Al generar el enlace la app te dice cuántas fotos locales no viajan."],
  ["¿La app cobra en línea o manda WhatsApp sola?","Ninguna de las dos. El pago se acuerda contigo (transferencia, PeiGo, efectivo) y cada mensaje se abre ya escrito para que una persona lo revise y lo envíe. Sin un número ecuatoriano válido, el botón ni aparece."],
  ["¿Sirve para dos teléfonos a la vez?","Esta versión guarda todo solo en este dispositivo: no sincroniza. Úsala en el teléfono que atiende los pedidos y lleva tus datos con el respaldo JSON si cambias de equipo."],
  ["¿Cómo cargo muchos productos?","En Catálogo → Importar productos desde CSV: descarga la plantilla, llénala en Excel y súbela. Verás los errores por fila antes de guardar nada. Las variantes se agregan después en cada producto."],
  ["¿El comprobante reemplaza la factura?","No. Es un comprobante interno de control y lo dice en el papel: no es factura electrónica del SRI. Tu facturación sigue por tu canal de siempre."],
  ["¿Cuánto cuesta Catálogo que vende?","Precio claro: "+PRECIO+". Esta versión no tiene paywall ni cobros sorpresa."]];
 return '<div class="formwrap">'+volver("mas","Más")+'<h2>Ayuda</h2>'+
 '<p class="lead">'+avisoLocal()+"</p>"+
 '<p class="note"><strong>Precio claro:</strong> '+PRECIO+'.</p>'+
 qs.map(function(q){return "<details><summary>"+esc(q[0])+"</summary><p>"+esc(q[1])+"</p></details>";}).join("")+
 '<div class="card"><h3 style="margin-top:0">Soporte PixelAndina</h3>'+
 "<p>Escríbenos al <strong>"+esc(fmtPhone(SOPORTE_WA))+"</strong> o a <strong>"+esc(SOPORTE_CORREO)+"</strong> y te atiende una persona.</p>"+
 '<div class="stack">'+botonWA(SOPORTE_WA,
  "Hola, PixelAndina. Uso Catálogo que vende ("+BUILD+") y necesito ayuda.",
  "Soporte por WhatsApp "+fmtPhone(SOPORTE_WA))+
  '<a class="btn sec" href="mailto:'+SOPORTE_CORREO+'?subject='+encodeURIComponent("Ayuda con Catálogo que vende ("+BUILD+")")+'">Soporte por correo '+esc(SOPORTE_CORREO)+"</a></div>"+
 '<p class="muted small">Versión '+VERSION+" ("+BUILD+"). Tus datos viven en tu dispositivo: descarga tu respaldo seguido, porque si borras los datos del navegador sin respaldo, se pierde el catálogo.</p></div></div>";
}
function vistaRespaldo(){
 return '<div class="formwrap">'+volver("mas","Más")+'<h2>Respaldo y exportaciones</h2>'+
 '<p class="lead">Tus datos viven solo en este dispositivo. El respaldo JSON es tu copia completa: descárgalo seguido y guárdalo donde no se pierda.</p>'+
 '<div class="card flat"><div class="kv"><span class="k">Productos</span><span class="v">'+DB.productos.length+"</span></div>"+
 '<div class="kv"><span class="k">Pedidos</span><span class="v">'+DB.pedidos.length+"</span></div>"+
 '<div class="kv"><span class="k">Clientes</span><span class="v">'+DB.clientes.length+"</span></div>"+
 '<div class="kv"><span class="k">Cupones</span><span class="v">'+DB.cupones.length+"</span></div></div>"+
 '<div class="stack"><button class="btn coral huge" data-act="descargar-respaldo">Descargar respaldo JSON</button>'+
 '<button class="btn sec" data-act="csv" data-id="productos">Catálogo en CSV</button>'+
 '<button class="btn sec" data-act="csv" data-id="pedidos">Pedidos en CSV</button>'+
 '<button class="btn sec" data-act="csv" data-id="clientes">Clientes en CSV</button></div>'+
 "<h3>Restaurar un respaldo</h3>"+
 '<p class="muted">Se valida completo antes de tocar nada: un archivo dañado se rechaza y tus datos quedan intactos. Verás qué trae y confirmarás tú.</p>'+
 '<label for="f-importar">Archivo de respaldo JSON</label>'+
 '<input id="f-importar" type="file" accept=".json,application/json" data-change="importar">'+
 '<div id="import-preview"></div></div>';
}
function vistaConfirmar(){
 return '<div class="formwrap"><h2>'+esc(P.titulo||"¿Seguro?")+"</h2>"+
 '<p class="warnbox">'+esc(P.texto||"")+"</p>"+
 '<div class="stack"><button class="btn danger-solid huge" data-act="confirmar-si">'+esc(P.boton||"Sí, continuar")+"</button>"+
 '<button class="btn sec huge" data-act="confirmar-no">No, volver</button></div></div>';
}

/* ---------- ejemplo ficticio (sin teléfonos) ---------- */
function cargarEjemplo(){
 var f=hoyISO();
 function prod(id,nombre,codigo,categoria,descripcion,precio,costo,oferta,stock,minimo,dest,vars){
  return {id:id,nombre:nombre,codigo:codigo,categoria:categoria,descripcion:descripcion,
   precio:precio,costo:costo,oferta:oferta,stock:stock,stockMinimo:minimo,
   destacado:!!dest,activo:true,fotoUrl:"",fotoLocal:"",
   variantes:(vars||[]).map(function(v,i){
    return {id:id+"-v"+(i+1),nombre:v[0],codigo:"",stock:v[1]};})};
 }
 var productos=[
  prod("ej-p1","Vestido midi floral","VM-01","Ropa de mujer","Tela fresca que no se plancha, con bolsillos. Ideal para el clima de Guayaquil.",3499,1700,2799,0,4,true,
   [["S · Terracota",3],["M · Terracota",5],["L · Terracota",2],["M · Verde",4]]),
  prod("ej-p2","Blusa de lino manga corta","BL-02","Ropa de mujer","Lino suave, corte recto. Combina con todo.",2499,1150,null,0,5,true,
   [["S · Blanco",6],["M · Blanco",7],["L · Blanco",4],["M · Arena",5]]),
  prod("ej-p3","Jean tiro alto azul","JN-03","Ropa de mujer","Denim con elastano, no se afloja con el uso.",3999,1950,null,0,4,false,
   [["28",4],["30",6],["32",5],["34",2]]),
  prod("ej-p4","Camiseta básica de algodón","CB-04","Ropa de hombre","Algodón peinado 180 g, cuello reforzado.",1499,650,1199,0,8,false,
   [["M · Negro",9],["L · Negro",8],["M · Blanco",7],["XL · Gris",4]]),
  prod("ej-p5","Camisa guayabera moderna","CG-05","Ropa de hombre","Para oficina y eventos, sin pasar calor.",3299,1600,null,0,3,true,
   [["M · Celeste",4],["L · Celeste",3],["L · Blanco",3]]),
  prod("ej-p6","Falda plisada satinada","FP-06","Ropa de mujer","Caída bonita y pretina elástica.",2799,1300,null,0,3,false,
   [["S · Champán",0],["M · Champán",0]]),
  prod("ej-p7","Sérum de vitamina C 30 ml","SV-07","Cosmética","Piel luminosa en 4 semanas. Uso de mañana, con bloqueador.",1899,820,1599,14,5,true),
  prod("ej-p8","Bloqueador solar FPS 50","BS-08","Cosmética","Toque seco, no deja la cara blanca.",1650,740,null,4,6,false),
  prod("ej-p9","Labial mate larga duración","LM-09","Cosmética","No reseca y aguanta el café.",999,410,null,0,6,false,
   [["Rojo Guayas",8],["Nude Palma",11],["Rosa Malecón",6]]),
  prod("ej-p10","Crema hidratante de aloe","CH-10","Cosmética","Para piel mixta, se absorbe rápido.",1399,600,null,18,5,false),
  prod("ej-p11","Cartera bandolera de cuero vegano","CA-11","Accesorios","Cabe celular, billetera y llaves. Correa ajustable.",2999,1400,null,7,3,true),
  prod("ej-p12","Cinturón trenzado","CI-12","Accesorios","Talla única, se ajusta sin huecos.",1199,500,null,12,4,false)
 ];
 function linea(pid,vid,cant){
  var p=porId(productos,pid),v=vid?porId(p.variantes,vid):null;
  return {pid:p.id,vid:vid||"",nombre:p.nombre,variante:v?v.nombre:"",
   categoria:p.categoria,precio:precioVenta(p),costo:p.costo||0,cant:cant};
 }
 var clientes=[
  {id:"ej-c1",nombre:"María Fernanda Loor",wa:"",direccion:"Urdesa Central",nota:"Talla M"},
  {id:"ej-c2",nombre:"Carolina Pincay",wa:"",direccion:"Alborada, etapa 8",nota:""},
  {id:"ej-c3",nombre:"Diego Salazar",wa:"",direccion:"",nota:"Retira en el local"},
  {id:"ej-c4",nombre:"Valeria Cedeño",wa:"",direccion:"Vía a la Costa, km 12",nota:"Paga por transferencia"}];
 function pedidoEj(id,numero,fecha,estado,cli,entrega,dir,lineas,envio,pagos,extra){
  var c=porId(clientes,cli);
  var o={id:id,numero:numero,fecha:fecha,estado:estado,
   stockDescontado:estado==="confirmado"||estado==="entregado",
   clienteId:cli,clienteNombre:c.nombre,clienteWa:"",entrega:entrega,
   direccion:dir||"",metodo:"",nota:"",cuponCodigo:"",descuento:0,
   envio:envio,lineas:lineas,pagos:pagos||[]};
  Object.assign(o,extra||{});
  return o;
 }
 var o1=pedidoEj("ej-o1",1,sumaDias(f,-12),"entregado","ej-c1","entrega","Urdesa Central, referencia parque",
  [linea("ej-p1","ej-p1-v2",1),linea("ej-p9","ej-p9-v2",1)],350,[]);
 o1.pagos=[{id:"ej-pg1",fecha:sumaDias(f,-12),monto:totalPedido(o1),metodo:"Transferencia",referencia:"ejemplo 114"}];
 var o2=pedidoEj("ej-o2",2,sumaDias(f,-6),"entregado","ej-c3","retiro","",
  [linea("ej-p5","ej-p5-v2",1),linea("ej-p4","ej-p4-v1",2)],0,[]);
 o2.pagos=[{id:"ej-pg2",fecha:sumaDias(f,-6),monto:totalPedido(o2),metodo:"Efectivo",referencia:""}];
 var o3=pedidoEj("ej-o3",3,sumaDias(f,-2),"confirmado","ej-c4","entrega","Vía a la Costa, km 12, garita",
  [linea("ej-p7","",2),linea("ej-p8","",1)],350,[],
  {nota:"Confirmó por WhatsApp; abono por transferencia."});
 o3.pagos=[{id:"ej-pg3",fecha:sumaDias(f,-2),monto:2000,metodo:"Transferencia",referencia:"ejemplo 881"}];
 var o4=pedidoEj("ej-o4",4,f,"entregado","ej-c2","entrega","Alborada, etapa 8",
  [linea("ej-p2","ej-p2-v2",1),linea("ej-p10","",1)],350,[]);
 o4.pagos=[{id:"ej-pg4",fecha:f,monto:totalPedido(o4),metodo:"PeiGo",referencia:"ejemplo"}];
 var o5=pedidoEj("ej-o5",5,f,"nuevo","ej-c1","entrega","Urdesa Central",
  [linea("ej-p11","",1)],350,[],{nota:"Llegó del enlace público. Escribirle para confirmar."});
 var o6=pedidoEj("ej-o6",6,sumaDias(f,-3),"nuevo","ej-c2","retiro","",
  [linea("ej-p3","ej-p3-v2",1)],0,[],{nota:"Preguntó si hay talla 30."});
 var o7=pedidoEj("ej-o7",7,sumaDias(f,-9),"cancelado","ej-c3","retiro","",
  [linea("ej-p12","",1)],0,[],{nota:"El cliente se arrepintió antes de confirmar."});
 DB={v:1,ejemplo:true,
  negocio:{nombre:"Boutique Palma (ejemplo)",rubro:"Ropa y moda",wa:"",
   direccion:"Malecón y 9 de Octubre, local 4",ciudad:"Guayaquil",
   horarios:"lunes a sábado, 10:00 a 19:00",envioCosto:350,envioGratisDesde:5000,
   pedidoMinimo:1000,metodos:["Efectivo","Transferencia","PeiGo"],color:"esmeralda"},
  productos:productos,clientes:clientes,pedidos:[o1,o2,o3,o4,o5,o6,o7],
  cupones:[{id:"ej-cu1",codigo:"BIENVENIDA10",tipo:"porcentaje",valor:10,minima:3000,
    vence:sumaDias(f,30),activo:true}],
  audit:[],enlaceHuella:"",enlaceFecha:"",seq:7};
 auditar("Ejemplo cargado","Boutique ficticia de Guayaquil, sin teléfonos ni datos reales.");
 guardar();
}

/* ---------- descargas ---------- */
function descargar(nombre,contenido,tipo){
 var a=document.createElement("a");
 a.href=URL.createObjectURL(new Blob([contenido],{type:tipo||"text/plain;charset=utf-8"}));
 a.download=nombre;document.body.appendChild(a);a.click();
 setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},400);
}
function dineroCSV(c){return c==null?"":(c/100).toFixed(2).replace(".",",");}
function exportarCSV(tipo){
 if(tipo==="productos"){
  var vendidos=vendidosPorProducto();
  descargar("catalogo-pixelandina.csv",aCSV([CSV_CABECERA.concat(["variantes","stockTotal","vendidos"])]
   .concat(DB.productos.map(function(p){
    return [p.nombre,p.codigo||"",p.categoria,p.descripcion||"",dineroCSV(p.precio),
     dineroCSV(p.costo),dineroCSV(p.oferta),p.stock,p.stockMinimo,
     p.destacado?"si":"no",p.activo?"si":"no",p.fotoUrl||"",
     (p.variantes||[]).map(function(v){return v.nombre+": "+v.stock;}).join(" | "),
     stockDe(p),vendidos[p.id]||0];}))),"text/csv;charset=utf-8");
 }else if(tipo==="pedidos"){
  descargar("pedidos-pixelandina.csv",aCSV([["numero","fecha","estado","cliente","entrega","productos",
    "subtotal","cupon","descuento","envio","total","pagado","saldoPorCobrar","devolucionPendiente","stockDescontado","nota"]]
   .concat(DB.pedidos.slice().sort(function(a,b){return a.numero-b.numero;}).map(function(o){
    return [o.numero,o.fecha,ESTADOS[o.estado],o.clienteNombre,o.entrega,
     o.lineas.map(function(l){return l.cant+" x "+l.nombre+(l.variante?" ("+l.variante+")":"");}).join(" | "),
     dineroCSV(subtotalLineas(o.lineas)),o.cuponCodigo||"",dineroCSV(o.descuento),
     dineroCSV(o.envio),dineroCSV(totalPedido(o)),dineroCSV(pagado(o)),dineroCSV(saldoPorCobrar(o)),dineroCSV(devolucionPendiente(o)),
     o.stockDescontado?"si":"no",o.nota||""];}))),"text/csv;charset=utf-8");
 }else if(tipo==="clientes"){
  descargar("clientes-pixelandina.csv",aCSV([["nombre","whatsapp","direccion","pedidos","porCobrar","nota"]]
   .concat(DB.clientes.map(function(c){
    return [c.nombre,c.wa?fmtPhone(c.wa):"",c.direccion||"",
     DB.pedidos.filter(function(o){return o.clienteId===c.id;}).length,
     dineroCSV(saldoCliente(c.id)),c.nota||""];}))),"text/csv;charset=utf-8");
 }
 auditar("Exportación CSV",tipo);guardar();
 toast("CSV descargado. Ábrelo en Excel o Google Sheets.");
}

/* ---------- acciones ---------- */
var confirmacionPendiente=null, importPendiente=null;
function confirmar(titulo,texto,boton,fn){
 confirmacionPendiente={fn:fn};
 ir("confirmar",{titulo:titulo,texto:texto,boton:boton});
}
function avisoStockPedido(pid,vid){
 var l=lineasDesdeItems(PED.items).filter(function(x){
  return x.pid===pid&&(x.vid||"")===(vid||"");})[0];
 if(!l||l.cant<=l.hay)return "";
 return "Ojo: "+l.nombre+(l.variante?" ("+l.variante+")":"")+
  (l.hay<=0?" está agotado":": pide "+l.cant+" y hay "+l.hay)+
  ". Puedes guardarlo como nuevo, pero no se podrá confirmar hasta que alcance el stock.";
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
   var extra=DB.pedidos.some(function(o){return o.id.indexOf("ej-")!==0;})||
     DB.productos.some(function(p){return p.id.indexOf("ej-")!==0;})||
     DB.clientes.some(function(c){return c.id.indexOf("ej-")!==0;});
   confirmar("Borrar el ejemplo",
    "Se borrará todo lo de Catálogo que vende en este dispositivo: "+DB.productos.length+" productos, "+
    DB.pedidos.length+" pedidos, "+DB.clientes.length+" clientes y "+DB.cupones.length+" cupones."+
    (extra?" OJO: también hay datos que agregaste tú sobre el ejemplo y se irán igual.":"")+
    " Tendrás unos segundos para deshacer.",
    "Sí, borrar el ejemplo",function(){
     snapshot();DB=dbVacia();PED={pedidoId:"",items:[]};guardarPED();guardar();ir("hoy",{},"raiz");
     toast("Ejemplo borrado. Empieza con tu negocio cuando quieras.",true);});},
 "kpi-pedidos":function(el){F.filtroPedidos=el.getAttribute("data-id");F.qPedidos="";ir("pedidos",{},"raiz");},
 "kpi-catalogo":function(el){F.filtroProd=el.getAttribute("data-id");F.qProd="";F.catProd="";ir("catalogo",{},"raiz");},
 "filtro-prod":function(el){F.filtroProd=el.getAttribute("data-id");render();},
 "cat-prod":function(el){F.catProd=el.getAttribute("data-id");render();},
 "filtro-pedidos":function(el){F.filtroPedidos=el.getAttribute("data-id");render();},
 "periodo":function(el){F.periodo=el.getAttribute("data-id");render();},
 "producto":function(el){ir("producto",{id:el.getAttribute("data-id")});},
 "nuevo-producto":function(){ir("producto-form",{});},
 "editar-producto":function(el){ir("producto-form",{id:el.getAttribute("data-id")});},
 "nueva-variante":function(el){ir("variante-form",{id:el.getAttribute("data-id")});},
 "editar-variante":function(el){ir("variante-form",{id:el.getAttribute("data-id"),z:el.getAttribute("data-z")});},
 "ajustar-stock":function(el){ir("stock-form",{id:el.getAttribute("data-id")});},
 "quitar-foto":function(el){var p=producto(el.getAttribute("data-id"));if(!p)return;
   snapshot();p.fotoLocal="";auditar("Foto local quitada",p.nombre);guardar();render();
   toast("Foto local quitada.",true);},
 "duplicar-producto":function(el){var p=producto(el.getAttribute("data-id"));if(!p)return;
   snapshot();
   var copia=JSON.parse(JSON.stringify(p));
   copia.id=uid();copia.nombre=(p.nombre+" (copia)").slice(0,160);copia.codigo="";
   copia.activo=false;
   copia.variantes=(copia.variantes||[]).map(function(v){v.id=uid();return v;});
   DB.productos.push(copia);
   auditar("Producto duplicado",p.nombre+" → "+copia.nombre+" (oculto hasta que lo revises)");
   guardar();irTrasGuardar("producto",{id:copia.id});
   toast("Copia creada y oculta: revisa precio y stock antes de mostrarla.",true);},
 "alternar-activo":function(el){var p=producto(el.getAttribute("data-id"));if(!p)return;
   snapshot();p.activo=!p.activo;
   auditar(p.activo?"Producto visible":"Producto oculto",p.nombre);
   guardar();render();
   toast(p.activo?"Ya sale en el enlace público (copia el enlace nuevo).":"Quedó oculto del enlace público.",true);},
 "borrar-producto":function(el){var p=producto(el.getAttribute("data-id"));if(!p)return;
   var enPedidos=DB.pedidos.filter(function(o){
    return o.lineas.some(function(l){return l.pid===p.id;});}).length;
   confirmar("Borrar producto",
    "Se borrará «"+p.nombre+"» del catálogo."+
    (enPedidos?" Está en "+enPedidos+" pedidos: esos pedidos conservan su nombre y su precio congelado, pero un pedido nuevo con este producto ya no se podrá confirmar.":"")+
    " Si solo quieres sacarlo de la tienda, mejor ocúltalo. Tendrás unos segundos para deshacer.",
    "Sí, borrar",function(){
     snapshot();DB.productos=DB.productos.filter(function(x){return x.id!==p.id;});
     PED.items=PED.items.filter(function(i){return i.pid!==p.id;});guardarPED();
     auditar("Producto borrado",p.nombre);guardar();irTrasGuardar("catalogo",{});
     toast("Producto borrado.",true);});},
 "borrar-variante":function(el){
   var p=producto(el.getAttribute("data-id"));if(!p)return;
   var v=porId(p.variantes,el.getAttribute("data-z"));if(!v)return;
   confirmar("Borrar variante","Se borrará «"+v.nombre+"» de "+p.nombre+
    " con sus "+v.stock+" de stock. Los pedidos viejos conservan su línea congelada. Tendrás unos segundos para deshacer.",
    "Sí, borrar",function(){
     snapshot();p.variantes=p.variantes.filter(function(x){return x.id!==v.id;});
     auditar("Variante borrada",p.nombre+" · "+v.nombre);guardar();
     irTrasGuardar("producto",{id:p.id});toast("Variante borrada.",true);});},
 "csv-plantilla":function(){
   descargar("plantilla-productos-pixelandina.csv",aCSV([CSV_CABECERA,
    ["Vestido midi floral","VM-01","Ropa de mujer","Tela fresca con bolsillos","34,99","17,00","27,99",12,4,"si","si",""],
    ["Sérum de vitamina C 30 ml","SV-07","Cosmética","Uso de mañana","18,99","8,20","",14,5,"no","si",""]]),
    "text/csv;charset=utf-8");
   toast("Plantilla descargada. Borra las dos filas de ejemplo y llena las tuyas.");},
 "csv-confirmar":function(){
   if(!csvPendiente||!csvPendiente.buenos||!csvPendiente.buenos.length)return;
   snapshot();
   var n=csvPendiente.buenos.length,malos=csvPendiente.malos.length;
   csvPendiente.buenos.forEach(function(b){DB.productos.push(b.producto);});
   csvPendiente=null;
   auditar("Productos importados por CSV",n+" importados"+(malos?", "+malos+" filas rechazadas":""));
   guardar();irTrasGuardar("catalogo",{});
   toast(n+" productos importados."+(malos?" "+malos+" filas con problema no entraron.":""),true);},
 "csv-cancelar":function(){csvPendiente=null;render();toast("No se importó nada.");},
 "csv":function(el){exportarCSV(el.getAttribute("data-id"));},
 "copiar-enlace":function(){
   var enlace=enlacePublico();registrarEnlace("copiado");render();
   copiarTexto(enlace,"Enlace copiado. Pégalo en tu perfil y tus estados.");},
 "compartir-enlace":function(){
   var enlace=enlacePublico();registrarEnlace("compartido");render();
   if(navigator.share)
    navigator.share({title:DB.negocio.nombre,
     text:"Mira el catálogo de "+DB.negocio.nombre+" y haz tu pedido:",url:enlace})
     .catch(function(){});
   else copiarTexto(enlace,"Este equipo no abre el menú de compartir: el enlace quedó copiado.");},
 "pedido":function(el){errorPedido=null;ir("pedido",{id:el.getAttribute("data-id")});},
 "nuevo-pedido":function(){
   if(PED.pedidoId){PED={pedidoId:"",items:[]};guardarPED();}
   ir("pedido-form",{});},
 "editar-pedido":function(el){
   var o=pedido(el.getAttribute("data-id"));if(!o)return;
   PED={pedidoId:o.id,items:o.lineas.map(function(l){
    return {pid:l.pid,vid:l.vid||"",cant:l.cant};})};
   guardarPED();ir("pedido-form",{id:o.id});},
 "ped-agregar":function(el){
   /* aviso temprano definido abajo en avisoStockPedido */
   var pid=el.getAttribute("data-id"),vid=el.getAttribute("data-z")||"";
   var i=PED.items.filter(function(x){return x.pid===pid&&(x.vid||"")===vid;})[0];
   if(i)i.cant=Math.min(100000,i.cant+1);else PED.items.push({pid:pid,vid:vid,cant:1});
   guardarPED();render();
   var p=producto(pid),aviso=avisoStockPedido(pid,vid);
   toast(aviso||((p?p.nombre:"Producto")+" agregado al pedido."));},
 "ped-cant":function(el){
   var pid=el.getAttribute("data-id"),vid=el.getAttribute("data-z")||"",n=+el.getAttribute("data-n");
   PED.items=PED.items.map(function(i){
    if(i.pid===pid&&(i.vid||"")===vid)i.cant+=n;return i;
   }).filter(function(i){return i.cant>=1;});
   guardarPED();render();
   var aviso=avisoStockPedido(pid,vid);if(aviso)toast(aviso);},
 "ped-quitar":function(el){
   var pid=el.getAttribute("data-id"),vid=el.getAttribute("data-z")||"";
   PED.items=PED.items.filter(function(i){return !(i.pid===pid&&(i.vid||"")===vid);});
   guardarPED();render();},
 "confirmar-pedido":function(el){
   var o=pedido(el.getAttribute("data-id"));if(!o||o.estado!=="nuevo")return;
   confirmar("Confirmar el pedido n.º "+o.numero,
    "Al confirmar se descuenta el stock de "+o.lineas.reduce(function(a,l){return a+l.cant;},0)+
    " productos, una sola vez. Antes verifica el pago: el comprobante de transferencia o PeiGo contra tu cuenta, no solo la captura. "+
    "Total "+fmtMoney(totalPedido(o))+", pagado "+fmtMoney(pagado(o))+", saldo "+fmtMoney(saldo(o))+".",
    "Sí, confirmar y descontar stock",function(){
     if(o.estado!=="nuevo"){render();return;} /* doble acción no re-descuenta */
     var r=confirmarPedidoStock(DB.productos,o);
     if(!r.ok){
      errorPedido={id:o.id,msg:"No se confirmó nada y el stock quedó intacto. Falta: "+
       r.falta.join(" · ")+". Ajusta el stock o corrige el pedido."};
      auditar("Confirmación bloqueada por stock","Pedido n.º "+o.numero+" · "+r.falta.join(" · "));
      guardar();render();return;
     }
     errorPedido=null;o.estado="confirmado";
     auditar("Pedido confirmado y stock descontado","N.º "+o.numero+" · "+o.clienteNombre+
      " · "+fmtMoney(totalPedido(o)));
     guardar();render();
     toast("Pedido n.º "+o.numero+" confirmado. Stock descontado una sola vez.");});},
 "entregar-pedido":function(el){
   var o=pedido(el.getAttribute("data-id"));if(!o||o.estado!=="confirmado")return;
   snapshot();o.estado="entregado";
   auditar("Pedido entregado","N.º "+o.numero+" · "+o.clienteNombre+
    (saldo(o)>0?" · saldo "+fmtMoney(saldo(o)):" · pagado completo"));
   guardar();render();
   toast("Entregado."+(saldo(o)>0?" Ojo: quedan "+fmtMoney(saldo(o))+" por cobrar.":""),true);},
 "cancelar-pedido":function(el){
   var o=pedido(el.getAttribute("data-id"));if(!o)return;
   confirmar("Cancelar el pedido n.º "+o.numero,
    o.stockDescontado?
     "Este pedido ya descontó stock: al cancelarlo, el stock vuelve exactamente una vez."+
     (pagado(o)>0?" Tiene "+fmtMoney(pagado(o))+" pagados: la devolución al cliente la acuerdas tú; el pago queda en el historial.":""):
     "Es un pedido nuevo y nunca descontó stock: cancelarlo no toca el inventario."+
     (pagado(o)>0?" Tiene "+fmtMoney(pagado(o))+" pagados: quedarán como devolución pendiente, sin saldo por cobrar.":""),
    "Sí, cancelar el pedido",function(){
     if(o.estado==="cancelado"){render();return;}
     snapshot();
     var volvio=revertirStock(DB.productos,o);
     o.estado="cancelado";
     auditar("Pedido cancelado","N.º "+o.numero+" · "+o.clienteNombre+
      (volvio?" · stock devuelto":" · sin tocar stock")+
      (pagado(o)>0?" · devolución pendiente "+fmtMoney(pagado(o)):""));
     guardar();render();
     toast((volvio?"Pedido cancelado y stock devuelto.":"Pedido cancelado. El stock no se tocó.")+
      (pagado(o)>0?" Devolución pendiente: "+fmtMoney(pagado(o))+".":""),true);});},
 "nuevo-cobro":function(el){ir("cobro-form",{id:el.getAttribute("data-id")});},
 "comprobante":function(el){ir("comprobante",{id:el.getAttribute("data-id")});},
 "copiar-comprobante":function(el){
   var o=pedido(el.getAttribute("data-id"));if(!o)return;
   copiarTexto(textoPedidoCliente(o),"Detalle copiado.");},
 "imprimir":function(){window.print();},
 "cliente":function(el){ir("cliente",{id:el.getAttribute("data-id")});},
 "nuevo-cliente":function(){ir("cliente-form",{});},
 "editar-cliente":function(el){ir("cliente-form",{id:el.getAttribute("data-id")});},
 "borrar-cliente":function(el){
   var c=cliente(el.getAttribute("data-id"));if(!c)return;
   confirmar("Borrar cliente","Se borrará la ficha de "+c.nombre+
    ". Sus pedidos se quedan con su nombre para que las cuentas cuadren. Tendrás unos segundos para deshacer.",
    "Sí, borrar",function(){
     snapshot();DB.clientes=DB.clientes.filter(function(x){return x.id!==c.id;});
     auditar("Cliente borrado",c.nombre);guardar();irTrasGuardar("clientes",{});
     toast("Cliente borrado.",true);});},
 "nuevo-cupon":function(){ir("cupon-form",{});},
 "editar-cupon":function(el){ir("cupon-form",{id:el.getAttribute("data-id")});},
 "borrar-cupon":function(el){
   var c=porId(DB.cupones,el.getAttribute("data-id"));if(!c)return;
   confirmar("Borrar cupón","Se borrará "+c.codigo+
    ". Los pedidos que ya lo usaron conservan su descuento. Tendrás unos segundos para deshacer.",
    "Sí, borrar",function(){
     snapshot();DB.cupones=DB.cupones.filter(function(x){return x.id!==c.id;});
     auditar("Cupón borrado",c.codigo);guardar();irTrasGuardar("cupones",{});
     toast("Cupón borrado.",true);});},
 "descargar-respaldo":function(){
   auditar("Respaldo descargado",DB.productos.length+" productos · "+DB.pedidos.length+" pedidos");
   guardar();
   descargar("respaldo-catalogo-pixelandina-"+hoyISO()+".json",
    JSON.stringify(DB,null,1),"application/json");
   toast("Respaldo descargado. Guárdalo donde no se pierda.");},
 "importar-confirmar":function(){
   if(!importPendiente)return;
   snapshot();DB=importPendiente;importPendiente=null;
   PED={pedidoId:"",items:[]};guardarPED();
   auditar("Respaldo restaurado",DB.productos.length+" productos · "+DB.pedidos.length+" pedidos");
   guardar();ir("hoy",{},"raiz");
   toast("Respaldo restaurado.",true);},
 "importar-cancelar":function(){importPendiente=null;render();toast("No se restauró nada.");},
 /* ----- tienda del cliente ----- */
 "cat-tienda":function(el){
   var id=el.getAttribute("data-id");
   F.soloOfertas=id==="__ofertas";F.catTienda=F.soloOfertas?"":id;render();},
 "tienda-inicio":function(){T.vista="tienda";render();window.scrollTo(0,0);},
 "tienda-producto":function(el){
   T.vista="producto";T.pid=el.getAttribute("data-id");T.vid="";T.cant=1;
   render();window.scrollTo(0,0);},
 "tienda-variante":function(el){T.vid=el.getAttribute("data-id");T.cant=1;render();},
 "tienda-cant":function(el){
   var p=porId(tienda.productos,T.pid);if(!p)return;
   var v=T.vid?porId(p.variantes,T.vid):null;
   var max=(p.variantes||[]).length?(v?v.stock:0):p.stock;
   T.cant=Math.max(1,Math.min(Math.max(1,max),(T.cant||1)+(+el.getAttribute("data-id"))));
   render();},
 "agregar-carrito":function(el){
   var r=agregarAlCarrito(el.getAttribute("data-id"),"",1);
   render();
   toast(!r||r.error?(r?r.error:"No se pudo agregar."):
    r.limite?"Llegaste al máximo de este catálogo ("+r.max+") de "+r.nombre+".":
    r.nombre+" agregado al carrito.");},
 "agregar-detalle":function(el){
   var r=agregarAlCarrito(el.getAttribute("data-id"),T.vid,T.cant||1);
   T.vista="tienda";render();window.scrollTo(0,0);
   toast(!r||r.error?(r?r.error:"No se pudo agregar."):
    r.limite?"Quedó el máximo de este catálogo ("+r.max+") de "+r.nombre+".":
    r.nombre+" agregado. Sigue mirando o abre tu carrito.");},
 "ver-carrito":function(){T.vista="carrito";render();window.scrollTo(0,0);},
 "carrito-cant":function(el){
   var pid=el.getAttribute("data-id"),vid=el.getAttribute("data-z")||"",n=+el.getAttribute("data-n");
   var p=porId(tienda.productos,pid),v=p&&vid?porId(p.variantes,vid):null;
   var max=v?v.stock:(p?p.stock:0),tope=false;
   var items=carrito().map(function(i){
    if(i.pid===pid&&(i.vid||"")===vid){
     if(n>0&&i.cant>=max)tope=true;
     i.cant=Math.min(max,i.cant+n);
    }
    return i;
   }).filter(function(i){return i.cant>=1;});
   guardarCarrito(items);render();
   if(tope)toast("Ese es el máximo de este catálogo ("+max+"). El negocio confirma si hay más.");},
 "carrito-quitar":function(el){
   var pid=el.getAttribute("data-id"),vid=el.getAttribute("data-z")||"";
   guardarCarrito(carrito().filter(function(i){
    return !(i.pid===pid&&(i.vid||"")===vid);}));
   render();},
 "copiar-pedido":function(){copiarTexto(T.mensaje,"Pedido copiado. Pégalo en el chat del negocio.");},
 "vaciar-carrito":function(){
   guardarCarrito([]);T.vista="tienda";T.mensaje="";render();window.scrollTo(0,0);
   toast("Carrito vacío. Gracias por tu pedido.");}
};

/* ---------- formularios ---------- */
function montoOpcional(d,campo,errores,etiqueta){
 var s=String(d[campo]==null?"":d[campo]).trim();
 if(!s)return null;
 var c=parseMoney(s);
 if(c==null)errores[campo]="Escribe "+etiqueta+" como 12,50, o déjalo vacío.";
 return c;
}
function validarNegocioBase(d,errores){
 if(!String(d.nombre||"").trim())errores.nombre="Escribe el nombre de tu negocio.";
 if(!d.rubro)errores.rubro="Elige qué vendes.";
 var wa=String(d.wa||"").trim()?normPhone(d.wa):"";
 if(String(d.wa||"").trim()&&!wa)
  errores.wa="Ese no es un celular de Ecuador. Escríbelo como 099 123 4567.";
 return wa||"";
}
var FORMULARIOS={
 "configurar":function(d){
  var errores={},wa=validarNegocioBase(d,errores);
  var envio=montoOpcional(d,"envio",errores,"el costo de envío");
  if(mostrarErrores(errores))return;
  DB=dbVacia();
  DB.negocio={nombre:String(d.nombre).trim(),rubro:d.rubro,wa:wa,direccion:"",
   ciudad:String(d.ciudad||"").trim(),horarios:"",envioCosto:envio,
   envioGratisDesde:null,pedidoMinimo:null,metodos:[],color:"esmeralda"};
  auditar("Negocio creado",DB.negocio.nombre);
  borrarBorrador("configurar");guardar();ir("hoy",{},"raiz");
  toast("Listo. Agrega tu primer producto y comparte tu enlace.");},
 "ajustes":function(d){
  var errores={},wa=validarNegocioBase(d,errores);
  var envio=montoOpcional(d,"envioCosto",errores,"el costo de envío");
  var gratis=montoOpcional(d,"envioGratisDesde",errores,"el monto de envío gratis");
  var minimo=montoOpcional(d,"pedidoMinimo",errores,"el pedido mínimo");
  if(!COLORES[d.color])errores.color="Elige un color de la lista.";
  if(mostrarErrores(errores))return;
  snapshot();
  Object.assign(DB.negocio,{nombre:String(d.nombre).trim(),rubro:d.rubro,wa:wa,
   direccion:String(d.direccion||"").trim(),ciudad:String(d.ciudad||"").trim(),
   horarios:String(d.horarios||"").trim(),envioCosto:envio,envioGratisDesde:gratis,
   pedidoMinimo:minimo,color:d.color,
   metodos:comoLista(d.metodos).filter(function(m){return METODOS.indexOf(m)>=0;})});
  auditar("Ajustes guardados",DB.negocio.nombre);
  borrarBorrador("ajustes");guardar();render();
  toast("Ajustes guardados. Si cambiaste datos públicos, copia el enlace nuevo.",true);},
 "producto":function(d,form){
  var id=form.getAttribute("data-id"),p=id?producto(id):null,errores={};
  if(!String(d.nombre||"").trim())errores.nombre="Escribe el nombre del producto.";
  if(!String(d.categoria||"").trim())
   errores.categoria="Escribe su categoría: la app no la inventa por ti.";
  var precio=parseMoney(d.precio);
  if(precio==null)errores.precio="Escribe el precio como 24,99.";
  var costo=montoOpcional(d,"costo",errores,"el costo");
  var oferta=montoOpcional(d,"oferta",errores,"la oferta");
  if(oferta!=null&&precio!=null&&oferta>=precio)
   errores.oferta="La oferta debe ser menor que el precio ("+fmtMoney(precio)+").";
  var stock=Number(d.stock);
  if(String(d.stock).trim()===""||!Number.isInteger(stock)||stock<0||stock>1000000)
   errores.stock="Escribe cuántos tienes, desde 0.";
  var minimo=String(d.stockMinimo||"").trim()===""?0:Number(d.stockMinimo);
  if(!Number.isInteger(minimo)||minimo<0||minimo>100000)
   errores.stockMinimo="La alerta debe ser un número entero desde 0.";
  var foto=String(d.fotoUrl||"").trim();
  if(foto&&!esHttps(foto))errores.fotoUrl="La foto debe ser un enlace completo y seguro (https://…).";
  if(mostrarErrores(errores))return;
  snapshot();
  var datos={nombre:String(d.nombre).trim(),codigo:String(d.codigo||"").trim(),
   categoria:String(d.categoria).trim(),descripcion:String(d.descripcion||"").trim(),
   precio:precio,costo:costo,oferta:oferta,stock:stock,stockMinimo:minimo,
   fotoUrl:foto,destacado:!!d.destacado,activo:!!d.activo};
  if(p){Object.assign(p,datos);auditar("Producto editado",p.nombre+" · "+fmtMoney(precioVenta(p)));}
  else{
   p=Object.assign({id:uid(),fotoLocal:"",variantes:[]},datos);
   DB.productos.push(p);
   auditar("Producto creado",p.nombre+" · "+p.categoria+" · "+fmtMoney(precioVenta(p))+" · stock "+stock);
  }
  borrarBorrador("producto-"+(id||"nuevo"));guardar();
  irTrasGuardar("producto",{id:p.id});
  toast(id?"Producto guardado.":"Producto en tu catálogo. Agrega variantes o comparte el enlace.",true);},
 "variante":function(d,form){
  var p=producto(form.getAttribute("data-id"));if(!p)return;
  var z=form.getAttribute("data-z"),v=z?porId(p.variantes,z):null,errores={};
  if(!String(d.nombre||"").trim())errores.nombre="Escribe la variante, por ejemplo M · Negro.";
  var stock=Number(d.stock);
  if(String(d.stock).trim()===""||!Number.isInteger(stock)||stock<0||stock>1000000)
   errores.stock="Escribe cuántos tienes de esta variante, desde 0.";
  if(!errores.nombre&&p.variantes.some(function(x){
      return x.id!==z&&x.nombre.toLowerCase()===String(d.nombre).trim().toLowerCase();}))
   errores.nombre="Ya existe esa variante en este producto.";
  if(mostrarErrores(errores))return;
  snapshot();
  if(v)Object.assign(v,{nombre:String(d.nombre).trim(),codigo:String(d.codigo||"").trim(),stock:stock});
  else p.variantes.push({id:uid(),nombre:String(d.nombre).trim(),
   codigo:String(d.codigo||"").trim(),stock:stock});
  auditar(v?"Variante editada":"Variante creada",p.nombre+" · "+String(d.nombre).trim()+" · stock "+stock);
  borrarBorrador("variante-"+p.id+"-"+(z||"nueva"));guardar();
  irTrasGuardar("producto",{id:p.id});
  toast("Variante guardada. El stock del producto es la suma: "+stockDe(p)+".",true);},
 "stock":function(d,form){
  var p=producto(form.getAttribute("data-id"));if(!p)return;
  var errores={};
  var v=(p.variantes||[]).length?porId(p.variantes,d.variante):null;
  if((p.variantes||[]).length&&!v)errores.variante="Elige qué variante se mueve.";
  if(["entrada","salida","merma"].indexOf(d.tipo)<0)errores.tipo="Elige qué pasó.";
  var cant=Number(d.cantidad);
  if(!Number.isInteger(cant)||cant<1||cant>100000)errores.cantidad="Escribe una cantidad desde 1.";
  if(!String(d.motivo||"").trim())errores.motivo="Escribe el motivo: es lo que te salva cuando el inventario no cuadra.";
  var hay=v?v.stock:p.stock;
  if(!errores.cantidad&&d.tipo&&d.tipo!=="entrada"&&cant>hay)
   errores.cantidad="No puedes sacar "+cant+": hay "+hay+". El stock nunca queda en negativo.";
  if(mostrarErrores(errores))return;
  snapshot();
  var signo=d.tipo==="entrada"?1:-1;
  if(v)v.stock+=signo*cant;else p.stock+=signo*cant;
  auditar("Ajuste de stock · "+d.tipo,p.nombre+(v?" ("+v.nombre+")":"")+" · "+
   (signo>0?"+":"−")+cant+" · queda "+(v?v.stock:p.stock)+" · "+String(d.motivo).trim());
  borrarBorrador("stock-"+p.id);guardar();
  irTrasGuardar("producto",{id:p.id});
  toast("Stock ajustado y anotado en el historial.",true);},
 "pedido":function(d,form){
  var id=form.getAttribute("data-id"),o=id?pedido(id):null,errores={};
  var lineas=lineasDesdeItems(PED.items);
  if(!lineas.length)errores.general="Agrega al menos un producto arriba.";
  if(!esFecha(d.fecha))errores.fecha="Elige la fecha del pedido.";
  if(!d.clienteId)errores.clienteId="Elige el cliente o crea uno nuevo.";
  if(["entrega","retiro"].indexOf(d.entrega)<0)errores.entrega="Elige entrega o retiro: la app no lo adivina.";
  if(d.entrega==="entrega"&&!String(d.direccion||"").trim())
   errores.direccion="Escribe la dirección de entrega.";
  var cli=d.clienteId&&d.clienteId!=="__nuevo"?cliente(d.clienteId):null;
  if(d.clienteId&&d.clienteId!=="__nuevo"&&!cli)errores.clienteId="Ese cliente ya no existe.";
  var wa="";
  if(d.clienteId==="__nuevo"){
   if(!String(d.clienteNombre||"").trim())errores.clienteNombre="Escribe el nombre del cliente.";
   if(String(d.clienteWa||"").trim()){
    wa=normPhone(d.clienteWa)||"";
    if(!wa)errores.clienteWa="Ese no es un celular de Ecuador. Escríbelo como 099 123 4567.";
   }
  }
  var sub=subtotalLineas(lineas),descuento=0,cuponCodigo="";
  if(d.cupon&&lineas.length&&esFecha(d.fecha)){
   var c=DB.cupones.filter(function(x){
    return x.codigo.toLowerCase()===String(d.cupon).toLowerCase();})[0];
   var r=aplicarCupon(c,sub,d.fecha);
   if(r.error)errores.cupon=r.error;
   else{descuento=r.descuento;cuponCodigo=c.codigo;}
  }
  if(mostrarErrores(errores))return;
  snapshot();
  if(d.clienteId==="__nuevo"){
   cli={id:uid(),nombre:String(d.clienteNombre).trim(),wa:wa,
    direccion:d.entrega==="entrega"?String(d.direccion).trim():"",nota:""};
   DB.clientes.push(cli);
   auditar("Cliente creado",cli.nombre);
  }
  var envio=calcEnvio(DB.negocio,d.entrega,sub);
  var datos={fecha:d.fecha,clienteId:cli.id,clienteNombre:cli.nombre,
   clienteWa:cli.wa||"",entrega:d.entrega,
   direccion:d.entrega==="entrega"?String(d.direccion).trim():"",
   nota:String(d.nota||"").trim(),cuponCodigo:cuponCodigo,descuento:descuento,
   envio:envio||0,
   lineas:lineas.map(function(l){return {pid:l.pid,vid:l.vid,nombre:l.nombre,
    variante:l.variante,categoria:l.categoria,precio:l.precio,costo:l.costo,cant:l.cant};})};
  if(o){
   if(o.estado!=="nuevo"){render();return;}
   Object.assign(o,datos);
   auditar("Pedido editado","N.º "+o.numero+" · "+o.clienteNombre+" · "+fmtMoney(totalPedido(o)));
  }else{
   DB.seq=(DB.seq||0)+1;
   o=Object.assign({id:uid(),numero:DB.seq,estado:"nuevo",stockDescontado:false,
    metodo:"",pagos:[]},datos);
   DB.pedidos.push(o);
   auditar("Pedido registrado","N.º "+o.numero+" · "+o.clienteNombre+" · "+fmtMoney(totalPedido(o))+
    (cuponCodigo?" · cupón "+cuponCodigo:""));
  }
  PED={pedidoId:"",items:[]};guardarPED();
  borrarBorrador("pedido-"+(id||"nuevo"));guardar();
  irTrasGuardar("pedido",{id:o.id});
  toast("Pedido n.º "+o.numero+" guardado como nuevo. Confírmalo cuando verifiques el pago.",true);},
 "cupon-pedido":function(d,form){
  var o=pedido(form.getAttribute("data-id"));if(!o||o.estado!=="nuevo")return;
  var codigo=String(d.codigo||"").trim();
  if(!codigo){mostrarErrores({codigo:"Escribe el código del cupón."});return;}
  var c=DB.cupones.filter(function(x){
   return x.codigo.toLowerCase()===codigo.toLowerCase();})[0];
  var r=aplicarCupon(c,subtotalLineas(o.lineas),o.fecha);
  if(r.error){mostrarErrores({codigo:r.error});return;}
  snapshot();o.descuento=r.descuento;o.cuponCodigo=c.codigo;
  auditar("Cupón aplicado","Pedido n.º "+o.numero+" · "+c.codigo+" · −"+fmtMoney(r.descuento));
  guardar();render();
  toast("Cupón "+c.codigo+" aplicado: −"+fmtMoney(r.descuento)+".",true);},
 "pedido-nota":function(d,form){
  var o=pedido(form.getAttribute("data-id"));if(!o)return;
  if(o.entrega==="entrega"&&!String(d.direccion||"").trim()){
   mostrarErrores({direccion:"La dirección de entrega no puede quedar vacía."});return;}
  snapshot();
  if(o.entrega==="entrega")o.direccion=String(d.direccion).trim();
  o.nota=String(d.nota||"").trim();
  auditar("Pedido corregido","N.º "+o.numero+" · nota o dirección");
  guardar();render();toast("Corrección guardada.",true);},
 "cobro":function(d,form){
  var o=pedido(form.getAttribute("data-id"));if(!o||o.estado==="cancelado")return;
  var errores={},monto=parseMoney(d.monto);
  if(monto==null||monto<=0)errores.monto="Escribe el monto recibido, como 20,00.";
  else if(monto>saldo(o))
   errores.monto="Eso pasa del saldo ("+fmtMoney(saldo(o))+"). Revisa el monto: la app no guarda pagos de más.";
  if(METODOS.indexOf(d.metodo)<0)errores.metodo="Elige cómo te pagó.";
  if(!esFecha(d.fecha))errores.fecha="Elige la fecha del pago.";
  if(mostrarErrores(errores))return;
  snapshot();
  o.pagos.push({id:uid(),fecha:d.fecha,monto:monto,metodo:d.metodo,
   referencia:String(d.referencia||"").trim()});
  auditar("Pago registrado","Pedido n.º "+o.numero+" · "+fmtMoney(monto)+" "+d.metodo+
   (d.referencia?" · "+String(d.referencia).trim():"")+" · saldo "+fmtMoney(saldo(o)));
  borrarBorrador("cobro-"+o.id);guardar();
  irTrasGuardar("pedido",{id:o.id});
  toast(saldo(o)>0?"Pago guardado. Saldo: "+fmtMoney(saldo(o))+".":"Pago guardado. Pedido pagado completo.",true);},
 "cliente":function(d,form){
  var id=form.getAttribute("data-id"),c=id?cliente(id):null,errores={};
  if(!String(d.nombre||"").trim())errores.nombre="Escribe el nombre.";
  var wa=String(d.wa||"").trim()?normPhone(d.wa):"";
  if(String(d.wa||"").trim()&&!wa)
   errores.wa="Ese no es un celular de Ecuador. Escríbelo como 099 123 4567.";
  if(mostrarErrores(errores))return;
  snapshot();
  var datos={nombre:String(d.nombre).trim(),wa:wa||"",
   direccion:String(d.direccion||"").trim(),nota:String(d.nota||"").trim()};
  if(c){Object.assign(c,datos);auditar("Cliente editado",c.nombre);}
  else{c=Object.assign({id:uid()},datos);DB.clientes.push(c);auditar("Cliente creado",c.nombre);}
  borrarBorrador("cliente-"+(id||"nuevo"));guardar();
  irTrasGuardar("cliente",{id:c.id});
  toast("Cliente guardado.",true);},
 "cupon":function(d,form){
  var id=form.getAttribute("data-id"),c=id?porId(DB.cupones,id):null,errores={};
  var codigo=String(d.codigo||"").trim().toUpperCase();
  if(!codigo)errores.codigo="Escribe el código, por ejemplo BIENVENIDA10.";
  if(codigo&&DB.cupones.some(function(x){return x.id!==id&&x.codigo.toUpperCase()===codigo;}))
   errores.codigo="Ya tienes un cupón con ese código.";
  if(["porcentaje","monto"].indexOf(d.tipo)<0)errores.tipo="Elige porcentaje o monto fijo.";
  var valor=null;
  if(d.tipo==="porcentaje"){
   valor=Number(String(d.valor).replace(",","."));
   if(!Number.isInteger(valor)||valor<1||valor>100)
    errores.valor="El porcentaje debe ser un entero de 1 a 100.";
  }else if(d.tipo==="monto"){
   valor=parseMoney(d.valor);
   if(valor==null||valor<=0)errores.valor="Escribe el monto como 5,00.";
  }
  var minima=montoOpcional(d,"minima",errores,"la compra mínima");
  if(d.vence&&!esFecha(d.vence))errores.vence="Elige una fecha válida o déjala vacía.";
  if(mostrarErrores(errores))return;
  snapshot();
  var datos={codigo:codigo,tipo:d.tipo,valor:valor,minima:minima,
   vence:d.vence||"",activo:!!d.activo};
  if(c){Object.assign(c,datos);auditar("Cupón editado",c.codigo);}
  else{c=Object.assign({id:uid()},datos);DB.cupones.push(c);auditar("Cupón creado",c.codigo);}
  borrarBorrador("cupon-"+(id||"nuevo"));guardar();
  irTrasGuardar("cupones",{});
  toast("Cupón "+c.codigo+" guardado. No viaja en el enlace: lo aplicas tú.",true);},
 "checkout":function(d){
  var n=tienda.negocio,lineas=lineasCarrito(),errores={};
  if(!lineas.length)errores.general="Tu carrito está vacío.";
  if(!String(d.nombre||"").trim())errores.nombre="Escribe tu nombre para que el negocio sepa de quién es el pedido.";
  if(String(d.telefono||"").trim()&&!normPhone(d.telefono))
   errores.telefono="Ese no es un celular de Ecuador. Escríbelo como 099 123 4567 o déjalo vacío.";
  if(["entrega","retiro"].indexOf(d.entrega)<0)errores.entrega="Elige entrega o retiro.";
  if(d.entrega==="entrega"&&!String(d.direccion||"").trim())
   errores.direccion="Escribe la dirección de entrega.";
  if(!d.metodo)errores.metodo="Elige cómo prefieres pagar.";
  var sub=subtotalLineas(lineas);
  if(lineas.length&&n.pedidoMinimo&&sub<n.pedidoMinimo)
   errores.general="El pedido mínimo es "+fmtMoney(n.pedidoMinimo)+" y vas en "+fmtMoney(sub)+
    ": agrega "+fmtMoney(n.pedidoMinimo-sub)+" más para poder enviarlo.";
  if(mostrarErrores(errores))return;
  var datos={nombre:String(d.nombre).trim(),telefono:String(d.telefono||"").trim(),
   entrega:d.entrega,direccion:String(d.direccion||"").trim(),metodo:d.metodo,
   cupon:String(d.cupon||"").trim(),nota:String(d.nota||"").trim()};
  T.mensaje=mensajePedidoPublico(n,lineas,datos,calcEnvio(n,d.entrega,sub),tienda.generado);
  T.datos=datos;T.vista="listo";render();window.scrollTo(0,0);}
};

/* ---------- foto local: compresión con límite claro (base CasaLimpia) ---------- */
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
 if(enviando)return; /* doble toque no duplica pedidos ni pagos */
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
 if(tipo==="orden-prod"){F.ordenProd=el.value;render();}
 if(tipo==="foto"&&el.files&&el.files[0]){
  var p=producto(el.getAttribute("data-id"));if(!p)return;
  comprimirFoto(el.files[0],function(data){
   var antes=p.fotoLocal;p.fotoLocal=data;
   auditar("Foto local del producto",p.nombre);
   if(guardar()){render();toast("Foto guardada solo en este dispositivo. No viaja en el enlace público.");}
   else{p.fotoLocal=antes;render();}
  },function(m){var e=document.getElementById("err-foto");
   if(e){e.textContent=m;e.hidden=false;}else toast(m);});
 }
 if(tipo==="csv-productos"&&el.files&&el.files[0]){
  var lectorCSV=new FileReader();
  lectorCSV.onload=function(){csvPendiente=procesarCSVProductos(lectorCSV.result);render();};
  lectorCSV.onerror=function(){csvPendiente={error:"No se pudo leer el archivo."};render();};
  lectorCSV.readAsText(el.files[0]);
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
    esc(d.negocio.nombre)+" · "+d.productos.length+" productos · "+d.pedidos.length+" pedidos · "+
    d.clientes.length+" clientes · "+d.cupones.length+" cupones.<br>"+
    "Reemplazará los datos actuales de este dispositivo ("+DB.pedidos.length+" pedidos). Podrás deshacer por unos segundos.</div>"+
    '<div class="stack"><button class="btn coral" data-act="importar-confirmar">Sí, restaurar este respaldo</button>'+
    '<button class="btn sec" data-act="importar-cancelar">No, cancelar</button></div>';
  };
  lector.readAsText(el.files[0]);
 }
});
window.addEventListener("hashchange",function(){
 if(location.hash.indexOf("#catalogo=")===0)location.reload();
});
window.addEventListener("online",render);
window.addEventListener("offline",render);

/* ---------- arranque ---------- */
(function(){
 var m=location.hash.match(/#catalogo=([A-Za-z0-9\-_]+)/);
 if(m){
  try{var d=JSON.parse(b64urlDecode(m[1]));
   if(validarPublica(d))tienda=d;
  }catch(e){}
  if(!tienda){
   document.getElementById("app").innerHTML=cabeceraSola()+
   '<main class="wrap"><h2>Este enlace de catálogo no es válido</h2>'+
   '<p class="warnbox">Puede estar cortado al copiarlo o ser muy viejo. Pide al negocio que te comparta su enlace otra vez, completo.</p>'+
   '<p class="muted small">Catálogo que vende · PixelAndina</p></main>';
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
window.__catalogoTest={BUILD:BUILD,parseMoney:parseMoney,fmtMoney:fmtMoney,normPhone:normPhone,
 csvCell:csvCell,parseCSV:parseCSV,procesarCSVProductos:procesarCSVProductos,
 b64urlEncode:b64urlEncode,b64urlDecode:b64urlDecode,huella:huella,huellaCatalogo:huellaCatalogo,
 configPublica:configPublica,validarPublica:validarPublica,validarRespaldo:validarRespaldo,
 calcEnvio:calcEnvio,aplicarCupon:aplicarCupon,confirmarPedidoStock:confirmarPedidoStock,
 revertirStock:revertirStock,faltantes:faltantes,stockDe:stockDe,estadoStock:estadoStock,
 precioVenta:precioVenta,totalPedido:totalPedido,saldo:saldo,saldoPorCobrar:saldoPorCobrar,devolucionPendiente:devolucionPendiente,pagado:pagado,reporte:reporte,
 mensajePedidoPublico:mensajePedidoPublico,subtotalLineas:subtotalLineas,esc:esc,toast:toast,
 hoyISO:hoyISO,sumaDias:sumaDias,getDB:function(){return DB;},
 getTienda:function(){return tienda;},enlacePublico:enlacePublico};
