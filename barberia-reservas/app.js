"use strict";
/* Alto Corte — demo ficticia de reservas de PixelAndina.
   Sin servidor: disponibilidad de ejemplo determinista, nada se envía.
   El borrador vive solo en este dispositivo. */
var BUILD="1.0-r2", WA_PIXEL="593939462496";
var PROS=[
 {id:"mateo",name:"Mateo",role:"BARBERO PRINCIPAL",bio:"Doce años de oficio. Degradados limpios y barba a navaja, sin prisa.",tags:["Degradado","Navaja","Clásico"],hue:["#3a2d20","#6b4e2a"],skin:"#c68e63",hair:"#241a12",beard:true,days:[1,2,3,4,5,6]},
 {id:"diego",name:"Diego",role:"BARBERO",bio:"Cortes actuales, textura y diseños sutiles. Te dice la verdad sobre qué te queda.",tags:["Textura","Diseño","Niños"],hue:["#22302c","#3d5a4e"],skin:"#a96f47",hair:"#17120e",beard:false,days:[2,3,4,5,6]},
 {id:"santi",name:"Santi",role:"BARBERO",bio:"Clásico de tijera y afeitado tradicional con toalla caliente.",tags:["Tijera","Afeitado","Clásico"],hue:["#2c2733","#4d435e"],skin:"#d9a87c",hair:"#3a2a1a",beard:true,days:[1,3,4,5,6]}
];
var SVCS=[
 {id:"corte",name:"Corte",desc:"Lavado, corte a tu estilo y peinado con producto.",price:10,min:45},
 {id:"corte-barba",name:"Corte y barba",desc:"El completo: corte, perfilado a navaja y toalla caliente.",price:15,min:75,pop:true},
 {id:"barba",name:"Barba",desc:"Perfilado, toalla caliente y aceites para salir impecable.",price:8,min:30},
 {id:"afeitado",name:"Afeitado clásico",desc:"Navaja, espuma caliente y bálsamo. Como antes.",price:9,min:40},
 {id:"nino",name:"Corte de niño",desc:"Hasta 12 años, con paciencia y sin apuro.",price:8,min:40},
 {id:"ritual",name:"Ritual Alto Corte",desc:"Corte, barba, mascarilla y masaje de hombros.",price:22,min:105}
];
var OPEN=9*60, CLOSE=19*60, SAT_CLOSE=17*60, LUNCH=[13*60,14*60], LEAD=60;
var S={step:0,pro:null,svc:null,date:null,time:null,name:"",phone:"",note:"",done:null,notice:""};
try{var d=JSON.parse(localStorage.getItem("alto-corte-demo")||"null");if(d&&d.build){["pro","svc","date","time","name","phone","note"].forEach(function(k){S[k]=d[k]||S[k]});}}catch(e){}
function save(){try{localStorage.setItem("alto-corte-demo",JSON.stringify({build:BUILD,pro:S.pro,svc:S.svc,date:S.date,time:S.time,name:S.name,phone:S.phone,note:S.note}))}catch(e){}}
function $(s,r){return (r||document).querySelector(s)}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function pro(){return PROS.find(function(p){return p.id===S.pro})}
function svc(){return SVCS.find(function(s){return s.id===S.svc})}
function pad(n){return (n<10?"0":"")+n}
function iso(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
function parseISO(s){var p=s.split("-");return new Date(+p[0],+p[1]-1,+p[2])}
function fmtT(m){var h=Math.floor(m/60),mm=m%60,ap=h>=12?"p. m.":"a. m.",h12=h%12||12;return h12+":"+pad(mm)+" "+ap}
function money(n){return "$ "+n.toFixed(2).replace(".",",")}
function dur(m){return m>=60?(Math.floor(m/60)+" h"+(m%60?" "+(m%60)+" min":"")):m+" min"}
var DOW=["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
var MON=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
function fmtDate(s){var d=parseISO(s);return DOW[d.getDay()]+" "+d.getDate()+" de "+MON[d.getMonth()]}
function cap(s){return s.charAt(0).toUpperCase()+s.slice(1)}
/* Disponibilidad ficticia pero coherente: primero existen las citas
   ocupadas de ejemplo de ese barbero y día (deterministas, sin
   solaparse entre sí); una hora solo es libre si el servicio completo
   cabe sin chocar con ninguna. Por eso una hora puede verse ocupada
   para el Ritual y libre para la Barba. */
function hash(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0)/4294967295}
/* Fechas especiales de la demo, elección del negocio ficticio y no una
   regla legal: 25 dic y 1 ene cerrado; 24 y 31 dic hasta las 14:00. */
function specialDay(d){
  var k=pad(d.getMonth()+1)+"-"+pad(d.getDate());
  if(k==="12-25"||k==="01-01")return{closed:true,reason:"feriado"};
  if(k==="12-24"||k==="12-31")return{reduced:true,close:14*60};
  return null;
}
function bookingsFor(proId,dateISO,close,reduced,dow){
  var blocks=reduced?[[OPEN,close,1]]:dow===6?[[OPEN,LUNCH[0],1],[LUNCH[1],close,1]]:[[OPEN,LUNCH[0],1],[LUNCH[1],close,2]];
  var out=[];
  blocks.forEach(function(bl){
    var cands=[];
    for(var t=bl[0];t+30<=bl[1];t+=30){
      var dur=[30,45,60][Math.floor(hash(proId+"|"+dateISO+"|"+t+"|dur")*3)];
      if(t+dur<=bl[1])cands.push({t:t,dur:dur,p:hash(proId+"|"+dateISO+"|"+t)});
    }
    cands.sort(function(x,y){return x.p-y.p});
    var n=0;
    cands.forEach(function(c){
      if(n>=bl[2])return;
      if(out.some(function(b){return c.t<b.t+b.dur&&b.t<c.t+c.dur}))return;
      out.push({t:c.t,dur:c.dur});n++;
    });
  });
  /* La demo siempre deja hueco para el servicio más largo. */
  function fits(min){for(var t=OPEN;t+min<=close;t+=30){
      if(!reduced&&t<LUNCH[1]&&t+min>LUNCH[0])continue;
      if(!out.some(function(b){return t<b.t+b.dur&&b.t<t+min}))return true;
    }return false}
  while(out.length>1&&!fits(105))out.pop();
  return out.sort(function(x,y){return x.t-y.t});
}
function slotsFor(proId,svcId,dateISO,now){
  now=now||new Date();
  var p=PROS.find(function(x){return x.id===proId}),sv=SVCS.find(function(x){return x.id===svcId});
  if(!p||!sv)return{closed:true,slots:[]};
  var d=parseISO(dateISO),dow=d.getDay(),sp=specialDay(d);
  if(sp&&sp.closed)return{closed:true,reason:"feriado",slots:[]};
  if(dow===0||p.days.indexOf(dow)<0)return{closed:true,reason:"descanso",slots:[]};
  var reduced=!!(sp&&sp.reduced),close=reduced?sp.close:dow===6?SAT_CLOSE:CLOSE;
  var bookings=bookingsFor(proId,dateISO,close,reduced,dow),out=[];
  for(var t=OPEN;t+sv.min<=close;t+=30){
    if(!reduced&&t<LUNCH[1]&&t+sv.min>LUNCH[0])continue;
    var start=new Date(d.getFullYear(),d.getMonth(),d.getDate(),Math.floor(t/60),t%60);
    if(start.getTime()<now.getTime()+LEAD*60000)continue; /* nunca horas pasadas */
    var busy=bookings.some(function(b){return t<b.t+b.dur&&b.t<t+sv.min});
    out.push({t:t,busy:busy});
  }
  return{closed:false,reduced:reduced,close:close,bookings:bookings,slots:out};
}
function nextDays(n){var out=[],d=new Date();d.setHours(0,0,0,0);for(var i=0;i<n;i++){var x=new Date(d);x.setDate(d.getDate()+i);out.push(x)}return out}
function firstOpenDate(){var ds=nextDays(14);for(var i=0;i<ds.length;i++){var s=iso(ds[i]);if(slotsFor(S.pro,S.svc,s).slots.some(function(x){return !x.busy}))return s}return null}
function avatar(p){
 /* Retratos ilustrados propios, un mismo sistema editorial con peinado,
    barba y ropa distintos por barbero. Sin fotos ni recursos externos. */
 var hair,clothes,beard="";
 if(p.id==="mateo"){ /* degradado con copete, barba completa, mandil */
  hair='<path d="M30 38c-2-14 5-24 16-26 13-2 24 5 24 18l-1 8c-3-8-7-11-14-12-9-1-17 2-22 8-2 2-3 3-3 4z" fill="'+p.hair+'"/>'
      +'<path d="M30 38l3 2c-1 5-1 8 0 11l-3 1zM69 38l-3 2c1 5 1 8 0 11l3 1z" fill="'+p.hair+'" opacity=".55"/>';
  beard='<path d="M31 46c0 13 8 21 19 21s19-8 19-21l-5 3c-2 6-7 9-14 9s-12-3-14-9z" fill="'+p.hair+'"/>';
  clothes='<path d="M12 110c2-23 15-35 38-35s36 12 38 35z" fill="#292420"/>'
      +'<path d="M34 78h32l4 32H30z" fill="#4a3a28"/><path d="M36 78 46 68M64 78 54 68" stroke="#c79a4b" stroke-width="2.4"/>'
      +'<rect x="43" y="94" width="14" height="9" rx="2" fill="none" stroke="#c79a4b" stroke-width="1.4"/>';
 }else if(p.id==="diego"){ /* textura rizada, sin barba, camisa abierta */
  hair=[[34,26,9],[44,19,10],[56,18,10],[66,25,9],[50,24,11],[30,36,7],[70,36,7]].map(function(c){return '<circle cx="'+c[0]+'" cy="'+c[1]+'" r="'+c[2]+'" fill="'+p.hair+'"/>'}).join("");
  clothes='<path d="M12 110c2-23 15-35 38-35s36 12 38 35z" fill="#2e443b"/>'
      +'<path d="M40 76h20l3 34H37z" fill="#f1e8d8"/><path d="M40 76 50 88 60 76" fill="none" stroke="#d8c9a8" stroke-width="2"/>';
 }else{ /* clásico de raya al lado, barba corta con canas, chaleco */
  hair='<path d="M29 40c-3-16 7-28 21-28s22 10 21 28l-3-2c-1-8-5-12-12-13-8-1-15 1-20 6-3 3-4 6-4 9z" fill="'+p.hair+'"/>'
      +'<path d="M38 16c-4 3-6 8-6 13" fill="none" stroke="#cbbd9d" stroke-width="2" stroke-linecap="round"/>';
  beard='<path d="M33 50c2 10 8 15 17 15s15-5 17-15l-5 2c-2 4-6 6-12 6s-10-2-12-6z" fill="'+p.hair+'"/>'
      +'<path d="M44 63c4 2 8 2 12 0" fill="none" stroke="#cbbd9d" stroke-width="1.6" stroke-linecap="round"/>';
  clothes='<path d="M12 110c2-23 15-35 38-35s36 12 38 35z" fill="#e9dfca"/>'
      +'<path d="M30 78l20 12 20-12 6 32H24z" fill="#37303e"/><circle cx="50" cy="96" r="1.8" fill="#c79a4b"/><circle cx="50" cy="104" r="1.8" fill="#c79a4b"/>';
 }
 return '<span class="avatar" style="background:linear-gradient(170deg,'+p.hue[1]+','+p.hue[0]+')" aria-hidden="true"><svg viewBox="0 0 100 110">'
 +'<path d="M18 110V52a32 32 0 0 1 64 0v58" fill="none" stroke="#f1e8d8" stroke-width="1.2" opacity=".35"/>'
 +'<rect x="43" y="60" width="14" height="18" rx="5" fill="'+p.skin+'"/><path d="M43 66h14v6H43z" fill="#000" opacity=".14"/>'
 +clothes
 +'<circle cx="29" cy="44" r="4.5" fill="'+p.skin+'"/><circle cx="71" cy="44" r="4.5" fill="'+p.skin+'"/>'
 +'<ellipse cx="50" cy="42" rx="20" ry="23" fill="'+p.skin+'"/>'
 +beard+hair
 +'<path d="M37 40c3-2 7-2 10 0M53 40c3-2 7-2 10 0" fill="none" stroke="#241a12" stroke-width="2" stroke-linecap="round"/>'
 +'<circle cx="42" cy="45" r="1.9" fill="#241a12"/><circle cx="58" cy="45" r="1.9" fill="#241a12"/>'
 +'<path d="M50 46v6c0 2-2 3-4 3" fill="none" stroke="#00000033" stroke-width="1.8" stroke-linecap="round"/>'
 +(p.beard?"":'<path d="M44 59c4 3 8 3 12 0" fill="none" stroke="#7a4a30" stroke-width="2" stroke-linecap="round"/>')
 +'</svg></span>';
}
function progress(n,label){
 var bars="";for(var i=1;i<=4;i++)bars+='<i class="'+(i<=n?"on":"")+'"></i>';
 return '<div class="progress"><span class="step-n">PASO '+n+' DE 4</span><span class="bars" role="progressbar" aria-valuemin="1" aria-valuemax="4" aria-valuenow="'+n+'" aria-label="'+esc(label)+'">'+bars+'</span></div>';
}
function chosenBar(){
 var bits=[];
 if(pro())bits.push("<strong>"+esc(pro().name)+"</strong>");
 if(svc())bits.push(esc(svc().name)+" · "+money(svc().price));
 if(S.date&&S.time!=null)bits.push(cap(fmtDate(S.date))+" · "+fmtT(S.time));
 if(!bits.length)return "";
 return '<div class="chosen"><p>Tu cita: '+bits.join(" &nbsp;·&nbsp; ")+'</p><button class="linkbtn" data-go="1">Cambiar</button></div>';
}
function render(focus){
 var m=$("#app"),h="";
 if(S.step===0){
  h='<section class="hero enter"><div><p class="eyebrow">BARBERÍA · CON CITA, SIN ESPERA</p>'
  +'<h1>Tu corte,<br>a tu <em>hora.</em></h1>'
  +'<p class="sub">Elige barbero, servicio y hora en menos de un minuto. Sin llamadas, sin hacer fila, sin «vuelva más tarde».</p>'
  +'<button class="btn" id="start">Reservar mi cita <span class="arr" aria-hidden="true">→</span></button>'
  +'<div class="hero-facts"><div><strong>3</strong><span>barberos</span></div><div><strong>6</strong><span>servicios</span></div><div><strong>desde $ 8</strong><span>precio claro</span></div></div></div>'
  +'<div class="art" aria-hidden="true"><svg viewBox="0 0 400 470" preserveAspectRatio="xMidYMid slice">'
  +'<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9a441"/><stop offset="1" stop-color="#96600a"/></linearGradient></defs>'
  +[0,1,2,3,4].map(function(i){return '<path d="M'+(40+i*18)+' 470 V'+(190-i*8)+' a'+(160-i*18)+' '+(160-i*18)+' 0 0 1 '+(320-i*36)+' 0 V470" fill="none" stroke="#4a3b26" stroke-width="1.4"/>'}).join("")
  +'<circle cx="200" cy="168" r="62" fill="none" stroke="url(#g)" stroke-width="2"/>'
  +'<g stroke="#e8c37a" stroke-width="3" stroke-linecap="round" fill="none"><circle cx="168" cy="206" r="13"/><circle cx="232" cy="206" r="13"/><path d="M178 196 228 122M222 196 172 122"/></g>'
  +'<path d="M120 300h160" stroke="#4a3b26" stroke-width="1.4"/><text x="200" y="336" text-anchor="middle" fill="#cbbd9d" font-family="Georgia,serif" font-size="17" letter-spacing="6">DESDE LA SILLA</text>'
  +'</svg><div class="art-card"><p><strong>Corte y barba</strong>Toalla caliente · 1 h 15 min</p><span class="price">$ 15</span></div></div></section>'
  +'<section class="book" id="reserva"><p class="hint">Esto es una <strong>demostración con datos inventados</strong>. En un negocio real llevaría su marca, sus barberos, sus precios y su WhatsApp.</p></section>';
 }
 else if(S.step===1){
  h='<section class="book enter" id="reserva">'+progress(1,"Elegir barbero")+'<h2 tabindex="-1">¿Con quién te cortas?</h2><p class="hint">Cada barbero tiene su mano y sus días. Puedes cambiarlo después sin perder lo demás.</p>'
  +(S.notice?'<p class="notice">'+esc(S.notice)+'</p>':"")
  +'<div class="grid pros">'+PROS.map(function(p){
     return '<button class="card pro" data-pro="'+p.id+'" aria-pressed="'+(S.pro===p.id)+'"><span class="check" aria-hidden="true">✓</span>'+avatar(p)
     +'<span><p class="role">'+p.role+'</p><h3>'+esc(p.name)+'</h3><p class="bio">'+esc(p.bio)+'</p><span class="tags">'+p.tags.map(function(t){return "<span>"+esc(t)+"</span>"}).join("")+'</span></span></button>'}).join("")
  +'</div><div class="actions"><button class="btn ghost" data-go="0">Atrás</button><button class="btn" id="next" '+(S.pro?"":"disabled")+'>Continuar <span class="arr">→</span></button></div></section>';
 }
 else if(S.step===2){
  h='<section class="book enter" id="reserva">'+progress(2,"Elegir servicio")+'<h2 tabindex="-1">Elige tu servicio</h2><p class="hint">Precio y duración a la vista, antes de reservar. Sin sorpresas en la silla.</p>'+chosenBar()
  +'<div class="grid svcs">'+SVCS.map(function(s){
     return '<button class="card svc" data-svc="'+s.id+'" aria-pressed="'+(S.svc===s.id)+'"><span class="check" aria-hidden="true">✓</span><span>'
     +(s.pop?'<span class="pop">EL MÁS PEDIDO</span>':"")+'<h3>'+esc(s.name)+'</h3><p class="desc">'+esc(s.desc)+'</p></span>'
     +'<span class="meta"><span class="price">$ '+s.price+'</span><span class="dur">'+dur(s.min)+'</span></span></button>'}).join("")
  +'</div><div class="actions"><button class="btn ghost" data-go="1">Atrás</button><button class="btn" id="next" '+(S.svc?"":"disabled")+'>'+(svc()?"Continuar · "+money(svc().price):"Continuar")+' <span class="arr">→</span></button></div></section>';
 }
 else if(S.step===3){
  if(!S.date)S.date=firstOpenDate()||iso(new Date());
  revalidateTime();
  var days=nextDays(14),res=slotsFor(S.pro,S.svc,S.date),free=res.slots.filter(function(x){return !x.busy});
  h='<section class="book enter" id="reserva">'+progress(3,"Elegir día y hora")+'<h2 tabindex="-1">Día y hora</h2><p class="hint">Lunes a viernes 09:00 a 19:00 · sábado hasta las 17:00. Horas de ejemplo de esta demo: una hora dice Ocupada cuando el servicio completo no cabe desde ahí. Domingos, días libres de '+esc(pro().name)+' y feriados aparecen cerrados.</p>'+chosenBar()
  +(S.notice?'<p class="notice">'+esc(S.notice)+'</p>':"")
  +'<div class="days" role="group" aria-label="Día de la cita">'+days.map(function(d){
      var s=iso(d),r=slotsFor(S.pro,S.svc,s),closed=r.closed;
      return '<button class="day" data-date="'+s+'" aria-pressed="'+(S.date===s)+'" '+(closed?"disabled":"")+' aria-label="'+cap(fmtDate(s))+(closed?(r.reason==="feriado"?", cerrado por feriado":", cerrado"):r.reduced?", horario reducido hasta las 14:00":"")+'"><span class="dw">'+DOW[d.getDay()].slice(0,3)+'</span><span class="dn">'+d.getDate()+'</span><span class="dm">'+MON[d.getMonth()].slice(0,3)+'</span>'+(closed?'<span class="closed">Cerrado</span>':r.reduced?'<span class="reduced">Reducido</span>':"")+'</button>'}).join("")
  +'</div>';
  if(res.reduced&&!res.closed)h+='<p class="notice">El '+fmtDate(S.date)+' esta barbería de ejemplo atiende en <strong>horario reducido, hasta las 2:00 p. m.</strong></p>';
  if(res.closed||!res.slots.length||!free.length){
    var nx=firstOpenDate();
    h+='<div class="empty"><h3>'+(res.closed?"Ese día no atendemos":"Ese día ya está completo")+'</h3><p>'+(res.closed?(res.reason==="feriado"?"El "+fmtDate(S.date)+" la barbería de esta demo cierra por feriado.":esc(pro().name)+" no trabaja el "+fmtDate(S.date)+"."):"No quedan horas para "+esc(svc().name.toLowerCase())+" con "+esc(pro().name)+" el "+fmtDate(S.date)+".")+'</p>'
    +(nx&&nx!==S.date?'<button class="btn" data-date="'+nx+'">Ver el '+fmtDate(nx)+' <span class="arr">→</span></button>':"")+'</div>';
  }else{
    [["MAÑANA",res.slots.filter(function(x){return x.t<13*60})],["TARDE",res.slots.filter(function(x){return x.t>=13*60})]].forEach(function(g){
      if(!g[1].length)return;
      h+='<p class="times-h">'+g[0]+'</p><div class="times">'+g[1].map(function(x){
        return '<button class="time" data-time="'+x.t+'" aria-pressed="'+(S.time===x.t)+'" '+(x.busy?"disabled":"")+' aria-label="'+fmtT(x.t)+(x.busy?", ocupada":", libre")+'">'+fmtT(x.t)+'<small>'+(x.busy?"Ocupada":"Libre")+'</small></button>'}).join("")+'</div>';
    });
  }
  h+='<div class="actions"><button class="btn ghost" data-go="2">Atrás</button><button class="btn" id="next" '+(S.time!=null?"":"disabled")+'>'+(S.time!=null?"Continuar · "+fmtT(S.time):"Elige una hora")+' <span class="arr">→</span></button></div></section>';
 }
 else if(S.step===4){
  h='<section class="book enter" id="reserva">'+progress(4,"Tus datos y resumen")+'<h2 tabindex="-1">Casi listo</h2><p class="hint">Solo lo necesario para guardarte la silla. Nada de cuentas ni contraseñas.</p>'
  +'<div class="layout"><form id="form" novalidate>'
  +'<div class="field"><label for="f-name">Tu nombre</label><input id="f-name" autocomplete="name" maxlength="60" value="'+esc(S.name)+'" placeholder="Ej.: Andrés Vera"><p class="err" id="e-name" hidden></p></div>'
  +'<div class="field"><label for="f-phone">Tu WhatsApp</label><input id="f-phone" inputmode="tel" autocomplete="tel" maxlength="14" value="'+esc(S.phone)+'" placeholder="099 123 4567"><p class="help">Celular de Ecuador, 10 dígitos. En la demo no se envía a nadie.</p><p class="err" id="e-phone" hidden></p></div>'
  +'<div class="field"><label for="f-note">Algo que deba saber <span class="opt">(opcional)</span></label><textarea id="f-note" maxlength="180" placeholder="Ej.: degradado bajo, sin tocar la barba de arriba">'+esc(S.note)+'</textarea></div>'
  +'<div class="actions"><button type="button" class="btn ghost" data-go="3">Atrás</button><button class="btn" type="submit">Confirmar mi cita</button></div></form>'
  + summaryHTML(true) + '</div></section>';
 }
 else{
  var d=S.done;
  h='<section class="done enter" id="reserva"><div class="seal" aria-hidden="true">✓</div><p class="code">CITA DE DEMOSTRACIÓN · '+esc(d.code)+'</p>'
  +'<h2 tabindex="-1">Silla guardada,<br>'+esc(d.name.split(" ")[0])+'.</h2>'
  +'<p class="hint" style="margin:0 auto">Así se vería la confirmación de tu cliente. En esta demo <strong>no se envió nada</strong> y ningún negocio real la recibió.</p>'
  +'<div class="ticket">'
  +row("Barbero",d.pro)+row("Servicio",d.svc+" · "+d.dur)+row("Día y hora",cap(fmtDate(d.date))+" · "+fmtT(d.time))+row("A pagar en el local",money(d.price))
  +(d.note?row("Nota",d.note):"")+'</div>'
  +'<div class="actions"><button class="btn" id="copy">Copiar la solicitud</button>'
  +'<button class="btn ghost" disabled aria-describedby="wa-why">Enviar por WhatsApp al negocio</button>'
  +'<p class="wa-note" id="wa-why">En la versión real este botón abre el WhatsApp del negocio con la cita ya escrita. Aquí está apagado a propósito: no inventamos un número.</p>'
  +'<button class="linkbtn" id="again">Probar otra cita</button></div>'
  +'<div class="sell"><h3>¿Tienes una barbería o un salón?</h3><p>Esto mismo, con tu marca, tus profesionales, tus precios y tu WhatsApp. Escríbenos y te lo mostramos funcionando.</p>'
  +'<a class="btn" target="_blank" rel="noopener" href="https://wa.me/'+WA_PIXEL+'?text='+encodeURIComponent("Hola PixelAndina, vi la demo de reservas para barbería y quiero algo así para mi negocio.")+'">Quiero esto para mi negocio</a></div></section>';
 }
 m.innerHTML=h; bind();
 if(focus!==false&&S.step>0){var t=$("h2",m);if(t)t.focus({preventScroll:true});window.scrollTo({top:0});}
}
function row(k,v){return '<div class="s-row"><p>'+esc(k)+'<strong>'+esc(v)+'</strong></p></div>'}
function summaryHTML(editable){
 function r(k,v,step){return '<div class="s-row"><p>'+k+'<strong>'+esc(v)+'</strong></p>'+(editable?'<button class="linkbtn" data-go="'+step+'">Cambiar</button>':"")+'</div>'}
 return '<aside class="summary" aria-label="Resumen de tu cita"><h3>Tu cita</h3><p class="s-sub">ALTO CORTE · DEMOSTRACIÓN FICTICIA</p>'
 +r("Barbero",pro().name,1)+r("Servicio",svc().name+" · "+dur(svc().min),2)+r("Día y hora",cap(fmtDate(S.date))+" · "+fmtT(S.time),3)
 +'<div class="s-total"><span>A PAGAR EN EL LOCAL</span><strong>'+money(svc().price)+'</strong></div>'
 +'<p class="s-note">Sin anticipo en esta demo. Si no puedes venir, avisa y la silla queda libre para otro.</p></aside>';
}
function revalidateTime(){
 if(S.date&&S.time!=null&&S.pro&&S.svc){
   var ok=slotsFor(S.pro,S.svc,S.date).slots.some(function(x){return x.t===S.time&&!x.busy});
   if(!ok){S.time=null;S.notice="La hora que habías elegido ya no calza con este cambio. Elige otra; tus datos siguen guardados.";}
 }
}
function go(n){S.step=n;if(n!==3&&n!==1)S.notice="";save();render()}
function bind(){
 var st=$("#start"); if(st)st.onclick=function(){go(S.pro?1:1)};
 document.querySelectorAll("[data-go]").forEach(function(b){b.onclick=function(){S.notice="";go(+b.dataset.go)}});
 document.querySelectorAll("[data-pro]").forEach(function(b){b.onclick=function(){S.pro=b.dataset.pro;S.notice="";revalidateTime();save();render(false);var n=$("#next");if(n)n.focus()}});
 document.querySelectorAll("[data-svc]").forEach(function(b){b.onclick=function(){S.svc=b.dataset.svc;revalidateTime();save();render(false);var n=$("#next");if(n)n.focus()}});
 document.querySelectorAll("[data-date]").forEach(function(b){b.onclick=function(){if(S.date!==b.dataset.date){S.date=b.dataset.date;S.time=null}S.notice="";save();render(false)}});
 document.querySelectorAll("[data-time]").forEach(function(b){b.onclick=function(){S.time=+b.dataset.time;save();render(false);var n=$("#next");if(n)n.focus()}});
 var nx=$("#next"); if(nx)nx.onclick=function(){S.notice=S.step===2?S.notice:"";go(S.step+1)};
 var f=$("#form");
 if(f){
  ["name","phone","note"].forEach(function(k){var el=$("#f-"+k);el.addEventListener("input",function(){S[k]=el.value;save();var e=$("#e-"+k);if(e){e.hidden=true;el.removeAttribute("aria-invalid")}})});
  f.onsubmit=function(ev){
    ev.preventDefault();
    S.name=$("#f-name").value.trim();S.phone=$("#f-phone").value.trim();S.note=$("#f-note").value.trim();save();
    var bad=null;
    function err(k,msg){var e=$("#e-"+k),el=$("#f-"+k);e.textContent=msg;e.hidden=false;el.setAttribute("aria-invalid","true");el.setAttribute("aria-describedby","e-"+k);if(!bad)bad=el}
    if(S.name.length<2)err("name","Escribe tu nombre para guardarte la silla.");
    var digits=S.phone.replace(/\D/g,"").replace(/^593/,"0");
    if(!/^09\d{8}$/.test(digits))err("phone","Ese celular no parece de Ecuador: son 10 dígitos y empieza con 09.");
    if(bad){bad.focus();bad.scrollIntoView({block:"center"});return}
    revalidateTime();
    if(S.time==null){go(3);return}
    S.done={code:"AC-"+String(Math.floor(hash(S.pro+S.date+S.time+S.phone)*9000)+1000),name:S.name,pro:pro().name,svc:svc().name,dur:dur(svc().min),date:S.date,time:S.time,price:svc().price,note:S.note,phone:digits};
    S.step=5;$("#live").textContent="Cita de demostración confirmada";render();
  };
 }
 var cp=$("#copy");
 if(cp)cp.onclick=function(){
   var d=S.done,txt="Hola, quiero reservar una cita.\nBarbero: "+d.pro+"\nServicio: "+d.svc+" ("+d.dur+")\nDía y hora: "+cap(fmtDate(d.date))+" · "+fmtT(d.time)+"\nNombre: "+d.name+"\nWhatsApp: "+d.phone+(d.note?"\nNota: "+d.note:"")+"\nA pagar en el local: "+money(d.price)+"\n(Demostración de PixelAndina: negocio ficticio)";
   function ok(){cp.textContent="Copiado ✓";$("#live").textContent="Solicitud copiada";setTimeout(function(){cp.textContent="Copiar la solicitud"},2200)}
   if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(ok,function(){fallback()});else fallback();
   function fallback(){var t=document.createElement("textarea");t.value=txt;document.body.appendChild(t);t.select();try{document.execCommand("copy");ok()}catch(e){cp.textContent="No se pudo copiar"}t.remove()}
 };
 var ag=$("#again"); if(ag)ag.onclick=function(){
   /* Empieza de cero: ni elecciones ni datos de la cita anterior. */
   S.pro=null;S.svc=null;S.date=null;S.time=null;S.name="";S.phone="";S.note="";S.done=null;S.notice="";
   try{localStorage.removeItem("alto-corte-demo")}catch(e){}
   go(1);
 };
}
$("#brandHome").addEventListener("click",function(e){e.preventDefault();S.step=0;render()});
window.__demo={slotsFor:slotsFor,state:S,render:render,iso:iso};
render(false);
