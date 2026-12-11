/* PixelAndina — Sofi en la web (botón flotante), v3.
   Sofi atiende al visitante con el protocolo «Pruébalo primero» y TODO
   ocurre dentro de este chat (órdenes de Anthony, 2026-12-03):
   - El acuerdo se CIERRA aquí: servicio por rubro con precio cerrado
     ($69, 40% de anticipo por transferencia y 60% a la entrega), o la
     muestra gratuita con el precio ya cerrado. NUNCA se sugiere salir
     a WhatsApp ni a Telegram: nadie atiende esos canales. Las únicas
     menciones válidas de WhatsApp son el número que el cliente entrega
     para recibir su muestra y los pedidos que llegan al WhatsApp DEL
     CLIENTE desde su propia página.
   - El cliente puede SUBIR SUS FOTOS aquí mismo: se reciben en la
     conversación y el registro anota cuántas subió. El guardado
     permanente de los archivos espera la activación del almacén de
     fotos del proyecto (las reglas publicadas de Firestore solo
     permiten crear el prospecto con su forma exacta y el bucket de
     Storage aún no existe — sondeo verificado el 2026-12-03).
   - Ningún texto libre reinicia la conversación ni borra lo recogido:
     objeciones e intenciones (precio, demora, garantía, pago, dominio,
     «ya tengo página», «lo pienso»…) se responden en contexto y se
     sigue exactamente donde iba.
   La cabecera y el botón se renombran a «Sofi» desde aquí, sin tocar
   el HTML de cada página. */
(function(){
  "use strict";
  var btn = document.getElementById("chatBtn");
  var panel = document.getElementById("chatPanel");
  var msgs = document.getElementById("chatMsgs");
  var chipsBox = document.getElementById("chatChips");
  var form = document.getElementById("chatForm");
  var input = document.getElementById("chatInput");
  var closeBtn = document.getElementById("chatClose");
  if(!btn || !panel) return;

  /* La cara de Sofi: botón y cabecera */
  try{
    var nodes = btn.childNodes;
    for(var i = 0; i < nodes.length; i++){
      if(nodes[i].nodeType === 3 && nodes[i].nodeValue.trim()){ nodes[i].nodeValue = "Pide tu muestra gratis"; break; }
    }
    btn.setAttribute("aria-label", "Pide tu muestra gratis — abre el chat con Sofi, de PixelAndina");
    var headB = panel.querySelector(".chat-head b");
    var headS = panel.querySelector(".chat-head span");
    if(headB) headB.textContent = "Sofi · PixelAndina";
    if(headS) headS.textContent = "Te preparo la muestra gratuita de la página de tu negocio";
    panel.setAttribute("aria-label", "Chat con Sofi, de PixelAndina");
    input.placeholder = "Escríbele a Sofi…";
  }catch(e){}

  var started = false;
  var saving = false;
  var state = {
    step: "inicio",
    tipo: "", tipoLabel: "",
    vende: "", ciudad: "",
    nombre: "", negocio: "", contacto: "",
    catalogo: "", catalogoDetalle: "",
    acuerdo: "", fotos: []
  };
  function tipoActual(){ return tipoByKey(state.tipo || "otro"); }

  var TIPOS = [
    { key:"tienda",   label:"Tienda o catálogo",        chip:"Tengo una tienda",   servicio:"Tienda en línea con catálogo y pedidos por WhatsApp", precio:69,
      oportunidad:"Los negocios como el tuyo venden mucho por WhatsApp y redes, y cada pedido toma tiempo porque el cliente pregunta producto por producto. Con tu página propia con catálogo, el cliente ve todo, arma su pedido y te llega ordenado a tu WhatsApp." },
    { key:"floreria", label:"Florería",                 chip:"Es una florería",    servicio:"Página web con catálogo de arreglos y pedidos", precio:69,
      oportunidad:"En una florería todo entra por los ojos: una página con tus arreglos en fotos grandes hace que el cliente elija en minutos y te pida directo, sin idas y vueltas por chat." },
    { key:"comida",   label:"Comida o restaurante",     chip:"Comida o restaurante", servicio:"Página web con menú y pedidos por WhatsApp", precio:69,
      oportunidad:"Con tu menú en una página propia, el cliente ve platos y precios y te pide en un toque — y ya no dependes de que te encuentren solo en las redes." },
    { key:"belleza",  label:"Belleza o salón",          chip:"Belleza o salón",    servicio:"Página web con servicios y reservas por WhatsApp", precio:69,
      oportunidad:"En belleza, la clienta decide por lo que ve: una página con tus servicios y tus trabajos hace que reserve con confianza y sin tener que preguntar todo por chat." },
    { key:"gimnasio", label:"Gimnasio",                 chip:"Es un gimnasio",     servicio:"Página web con planes y captación de inscritos", precio:69,
      oportunidad:"Un gimnasio se vende mostrando sus planes y su ambiente: con tu página, el interesado lo ve todo claro y te escribe listo para inscribirse." },
    { key:"servicios",label:"Servicios",                chip:"Ofrezco servicios",  servicio:"Página web para tu negocio de servicios", precio:69,
      oportunidad:"Cuando alguien busca un servicio, confía más en quien tiene su página propia con todo claro: qué hace, en qué zona y cómo contactarlo en un toque." },
    { key:"otro",     label:"Otro negocio",             chip:"Otro negocio",       servicio:"Página web para tu negocio", precio:69,
      oportunidad:"Con una página propia tu negocio se ve serio y vende mejor: el cliente ve lo que ofreces y te escribe en un toque, sin depender solo de las redes." }
  ];
  function tipoByKey(k){ for(var i=0;i<TIPOS.length;i++) if(TIPOS[i].key===k) return TIPOS[i]; return TIPOS[6]; }

  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function scrollDown(){ setTimeout(function(){ msgs.scrollTop = msgs.scrollHeight; }, 30); }
  function botSay(html, delay){
    var show = function(){
      var d = document.createElement("div");
      d.className = "msg bot"; d.innerHTML = html;
      msgs.appendChild(d); scrollDown();
      return d;
    };
    if(delay){ setTimeout(show, delay); return null; }
    return show();
  }
  function userSay(text){
    var d = document.createElement("div");
    d.className = "msg user"; d.textContent = text;
    msgs.appendChild(d); scrollDown();
  }
  function userPhoto(dataUrl){
    var d = document.createElement("div");
    d.className = "msg user";
    var img = document.createElement("img");
    img.src = dataUrl; img.alt = "Foto subida por el cliente";
    img.style.cssText = "max-width:180px;max-height:180px;border-radius:10px;display:block";
    d.appendChild(img);
    msgs.appendChild(d); scrollDown();
  }
  function setChips(list){
    chipsBox.innerHTML = "";
    (list || []).forEach(function(c){
      var b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.textContent = c.label;
      b.addEventListener("click", function(){ handleAction(c.act, c.label); });
      chipsBox.appendChild(b);
    });
  }
  function chipsTipos(){
    return TIPOS.map(function(t){ return { label:t.chip, act:"tipo:" + t.key }; });
  }
  function chipsOferta(){
    return [
      { label:"Sí, prepáramela", act:"oferta:si" },
      { label:"¿Cómo funciona?", act:"oferta:como" },
      { label:"¿Cuánto cuesta?", act:"oferta:precio" }
    ];
  }
  function chipsAcuerdo(){
    return [
      { label:"Sí, cerramos el acuerdo", act:"acuerdo:si" },
      { label:"Primero quiero ver la muestra", act:"acuerdo:muestra" },
      { label:"¿Qué incluye?", act:"acuerdo:incluye" }
    ];
  }
  function track(name){
    try{ if(window.umami) window.umami.track(name); }catch(e){}
  }
  function resumenCorto(){
    var p = [];
    if(state.tipoLabel) p.push("tu negocio de " + state.tipoLabel.toLowerCase());
    if(state.vende && state.vende.indexOf("(") !== 0) p.push("vendes " + state.vende);
    if(state.ciudad) p.push("estás en " + state.ciudad);
    if(state.negocio && state.negocio !== "Por definir") p.push("tu negocio se llama " + state.negocio);
    return p.length ? "Ya tengo anotado: " + p.join("; ") + "." : "";
  }

  /* ---------- Flujo «Pruébalo primero» ---------- */
  function saludar(){
    state.step = "tipo";
    botSay("<p>Hola, soy <b>Sofi</b>, de <b>PixelAndina</b>. Ayudo a negocios como el tuyo a vender con su propia página web. Todo lo hacemos <b>aquí mismo, en este chat</b>: si te gusta la propuesta, aquí mismo cerramos.</p><p>Cuéntame: <b>¿qué tipo de negocio tienes?</b></p>");
    setChips(chipsTipos());
  }
  function elegirTipo(t){
    state.tipo = t.key; state.tipoLabel = t.label;
    state.step = "vende";
    botSay("<p>" + t.oportunidad + "</p><p>Para preparar tu muestra necesito conocer lo tuyo: <b>¿qué vendes principalmente?</b> Cuéntamelo en una línea.</p>", 350);
    setChips([{ label:"Saltar este paso", act:"saltar:vende" }]);
  }
  function trasVende(){
    state.step = "ciudad";
    botSay("<p>Perfecto. ¿En qué <b>ciudad</b> está tu negocio?</p>", 300);
    setChips([{ label:"Saltar este paso", act:"saltar:ciudad" }]);
  }
  function ofrecerMuestra(){
    state.step = "oferta";
    botSay("<p>Con eso ya puedo trabajar. Te propongo esto: <b>te preparo una muestra gratuita de la página de tu negocio</b>, con lo que vendes, para que la veas funcionando de verdad. Queda activa <b>3 días</b>, sin costo y sin compromiso.</p><p><b>¿Te la preparo?</b></p>", 350);
    setChips(chipsOferta());
  }
  function comoFunciona(){
    botSay("<p>Así de simple, todo aquí:</p><p><b>1.</b> Me cuentas de tu negocio en este chat (y si quieres, me subes tus fotos aquí mismo).<br><b>2.</b> Te preparo la muestra con tus productos o servicios y queda activa 3 días para que la veas y la compartas.<br><b>3.</b> Si te gusta, cerramos el acuerdo <b>en este mismo chat</b>, con el precio por escrito.</p><p>Para ver la muestra <b>no pagas nada</b>.</p>", 300);
    setChips(chipsOferta());
  }
  function respuestaPrecio(){
    botSay("<p>Claro, te doy el número sin vueltas: nuestras páginas parten <b>desde $29</b>, según lo que necesite tu negocio.</p><p>Pero primero déjame mostrarte la <b>muestra gratuita de tu página</b>: cuando la veas, te digo el precio exacto de lo tuyo, por escrito y sin compromiso. <b>¿Te la preparo?</b></p>", 300);
    setChips(chipsOferta());
  }
  function pedirNombre(){
    state.step = "nombre";
    botSay("<p>¡Perfecto! Manos a la obra. Primero: <b>¿cómo te llamas?</b></p>", 300);
    setChips([]);
  }
  function pedirNegocio(){
    state.step = "negocio";
    botSay("<p>Encantada, <b>" + esc(state.nombre.split(" ")[0]) + "</b>. ¿Cómo se llama tu negocio?</p>", 300);
    setChips([{ label:"Todavía no tiene nombre", act:"saltar:negocio" }]);
  }
  function pedirContacto(){
    state.step = "contacto";
    botSay("<p>¿A qué <b>número de WhatsApp</b> te envío la muestra cuando esté lista? Escríbelo aquí (ej.: 099 123 4567). Es solo para entregártela; todo lo demás lo hacemos en este chat.</p>", 300);
    setChips([]);
  }
  function pedirCatalogo(){
    state.step = "catalogo";
    botSay("<p>Última cosa: para armar la muestra con lo tuyo, <b>¿dónde tienes tus productos o servicios?</b> Puedes subir tus fotos <b>aquí mismo</b>, si quieres.</p>", 300);
    setChips([
      { label:"En mi Instagram o Facebook", act:"catalogo:redes" },
      { label:"Subir fotos aquí en el chat", act:"catalogo:subir" },
      { label:"Todavía no tengo fotos", act:"catalogo:sinfotos" }
    ]);
  }
  function pedirFotos(){
    state.step = "fotos";
    botSay("<p>Perfecto: toca <b>«Elegir fotos»</b> y selecciona las de tus productos o tu local (puedes mandar varias). Las recibo aquí mismo y con ellas armo tu muestra.</p>", 300);
    setChips([
      { label:"Elegir fotos", act:"fotos:elegir" },
      { label:"Seguir sin fotos", act:"catalogo:seguir" }
    ]);
  }
  function proponerAcuerdo(){
    var t = tipoActual();
    state.step = "propuesta";
    botSay("<p>Ahora cerremos el acuerdo <b>aquí mismo</b>, sin tener que ir a otro lado:</p>" +
      "<p><b>1.</b> Te preparo tu muestra gratuita y la ves funcionando durante 3 días.<br>" +
      "<b>2.</b> Si te gusta, la dejamos definitiva: <b>" + t.servicio + "</b> por <b>$" + t.precio + "</b> — pagas <b>40% de anticipo</b> por transferencia para empezar y el <b>60% a la entrega</b>.<br>" +
      "<b>3.</b> Ese precio queda cerrado desde ahora, por escrito en tu registro.</p>" +
      "<p><b>¿Cerramos con este acuerdo?</b></p>", 350);
    setChips(chipsAcuerdo());
  }
  function textoIncluye(){
    return "El paquete incluye: tu página con diseño a la medida de tu negocio, tu catálogo o tus servicios con fotos, botón de pedidos directo a tu WhatsApp, tu ubicación y tu contacto en un toque, y una capacitación corta para que la manejes sin ayuda. La muestra gratuita es esa misma página, en versión de prueba por 3 días.";
  }
  function queIncluye(){
    botSay("<p>" + textoIncluye() + "</p><p>¿Cerramos el acuerdo?</p>", 300);
    setChips(chipsAcuerdo());
  }

  /* ---------- Re-preguntar el paso actual sin perder nada ---------- */
  function rePreguntar(){
    switch(state.step){
      case "tipo":
        botSay("<p>Sigamos: <b>¿qué tipo de negocio tienes?</b></p>", 250);
        setChips(chipsTipos()); return;
      case "vende":
        botSay("<p>Sigamos donde íbamos: <b>¿qué vendes principalmente?</b></p>", 250);
        setChips([{ label:"Saltar este paso", act:"saltar:vende" }]); return;
      case "ciudad":
        botSay("<p>Sigamos: <b>¿en qué ciudad está tu negocio?</b></p>", 250);
        setChips([{ label:"Saltar este paso", act:"saltar:ciudad" }]); return;
      case "oferta":
        botSay("<p>Sigamos: <b>¿te preparo la muestra gratuita?</b></p>", 250);
        setChips(chipsOferta()); return;
      case "nombre":
        botSay("<p>Sigamos: <b>¿cómo te llamas?</b></p>", 250); setChips([]); return;
      case "negocio":
        botSay("<p>Sigamos: <b>¿cómo se llama tu negocio?</b></p>", 250);
        setChips([{ label:"Todavía no tiene nombre", act:"saltar:negocio" }]); return;
      case "contacto":
        botSay("<p>Sigamos: <b>¿a qué número de WhatsApp te envío la muestra?</b></p>", 250); setChips([]); return;
      case "catalogo":
        pedirCatalogo(); return;
      case "catalogo_link":
        botSay("<p>Sigamos: pásame el <b>usuario o el enlace</b> de tu Instagram o Facebook, o sube tus fotos aquí.</p>", 250);
        setChips([
          { label:"Subir fotos aquí en el chat", act:"catalogo:subir" },
          { label:"Seguir sin enlace", act:"catalogo:seguir" }
        ]); return;
      case "fotos":
        pedirFotos(); return;
      case "propuesta":
        botSay("<p>Sigamos donde íbamos: <b>¿cerramos el acuerdo?</b> La muestra es gratuita y el precio queda cerrado desde ahora.</p>", 250);
        setChips(chipsAcuerdo()); return;
      case "cierre":
        botSay("<p>¿Necesitas algo más?</p>", 250);
        setChips(chipsCierre()); return;
      case "cerrado":
        botSay("<p>Tu pedido ya está registrado y cerrado por aquí; si necesitas algo más, escríbeme y lo vemos.</p>", 250);
        setChips([]); return;
      default:
        botSay("<p>Sigamos donde íbamos.</p>", 250); return;
    }
  }

  /* ---------- Objeciones: jamás reinician ni borran ---------- */
  function detectarObjecion(t){
    if(has(t, "no quiero whatsapp", "sin whatsapp", "no tengo whatsapp", "no uso whatsapp", "nada de whatsapp", "no whatsapp",
             "no quiero telegram", "sin telegram", "no tengo telegram", "no telegram",
             "no quiero ir", "no me mandes", "no quiero salir", "mejor aqui", "por aqui nomas", "quedarme aqui", "todo aqui"))
      return "canal";
    if(has(t, "lo pienso", "lo voy a pensar", "dejame pensarlo", "pensarlo", "despues veo", "luego te digo", "no estoy seguro", "no estoy segura", "todavia no se", "no se todavia"))
      return "pensar";
    if(has(t, "no me interesa", "no quiero continuar", "no quiero seguir", "ya no quiero", "no gracias", "no necesito", "olvidalo", "cancela todo", "no sigo"))
      return "nointeresa";
    return null;
  }
  function responderObjecion(tipo){
    if(tipo === "canal"){
      botSay("<p>¡Claro, y no hace falta! <b>Todo se hace aquí mismo, en este chat</b>: aquí me cuentas todo, aquí subes tus fotos y aquí cerramos el acuerdo. No te mando a WhatsApp ni a Telegram para nada.</p>" +
        (resumenCorto() ? "<p>" + resumenCorto() + " Nada se perdió.</p>" : ""), 300);
      rePreguntar();
      return;
    }
    if(tipo === "pensar"){
      botSay("<p>Tómate tu tiempo, sin presión. Mi recomendación: déjame la <b>muestra gratuita</b> en marcha — la ves con calma durante 3 días y decides después, con tu precio ya cerrado y sin pagar nada por verla.</p>", 300);
      if(state.step === "propuesta"){ setChips(chipsAcuerdo()); }
      else if(state.nombre && state.contacto){ proponerAcuerdo(); }
      else if(state.nombre){ rePreguntar(); }
      else { setChips(chipsOferta()); if(state.step !== "oferta") state.step = "oferta"; }
      return;
    }
    /* nointeresa: si el pedido YA quedó registrado, esto es una despedida */
    if(state.step === "cierre" || state.step === "cierre_duda" || state.step === "cerrado"){ despedir(); return; }
    botSay("<p>Sin problema, gracias por tu tiempo. No te registro nada. Si más adelante quieres ver cómo quedaría la página de tu negocio, aquí estaré — la muestra sigue siendo gratuita.</p>", 300);
    setChips([
      { label:"Ver ejemplos (demos)", act:"goto:demos.html" },
      { label:"Empezar de nuevo", act:"reiniciar" }
    ]);
  }

  /* ---------- Intenciones: responder en contexto y seguir ---------- */
  function detectarIntencion(t){
    if(esPreguntaPrecio(t)) return "precio";
    if(has(t, "demora", "demoran", "tardan", "tarda mucho", "cuanto tiempo", "en cuanto tiempo", "cuando estaria", "cuando esta lista", "fecha de entrega")) return "demora";
    if(has(t, "incluye", "que trae", "que lleva", "que contiene")) return "incluye";
    if(has(t, "garantia", "no me gusta", "no me convence", "devolucion", "reembolso", "si sale mal", "y si no")) return "garantia";
    if(has(t, "como pago", "formas de pago", "forma de pago", "transferencia", "tarjeta", "cuotas", "anticipo", "deposito", "pagar")) return "pago";
    if(has(t, "dominio", ".com", "www", "hosting", "correo corporativo", "correo de la empresa")) return "dominio";
    if(has(t, "ya tengo pagina", "ya tengo web", "ya tengo una pagina", "ya tengo sitio", "tengo pagina web")) return "yatengo";
    if(has(t, "quien eres", "eres un robot", "eres una maquina", "eres real", "eres una ia", "inteligencia artificial", "eres humano")) return "quien";
    if(has(t, "horario", "a que hora", "atienden", "cuando atienden")) return "horario";
    if(has(t, "donde estan", "de donde son", "donde quedan", "ubicados", "son de")) return "donde";
    if(has(t, "gracias", "muchas gracias", "te agradezco")) return "gracias";
    if(has(t, "kit", "plantilla", "descargar", "hotmart", "curso")) return "kits";
    return null;
  }
  function responderIntencion(nombre){
    var t = tipoActual();
    switch(nombre){
      case "precio":
        if(state.step === "oferta" || state.step === "propuesta"){ respuestaPrecio(); if(state.step === "propuesta") setChips(chipsAcuerdo()); return; }
        botSay("<p>Sin vueltas: nuestras páginas parten <b>desde $29</b> según lo que necesite tu negocio; para un negocio como el tuyo, el paquete completo con catálogo y pedidos queda en <b>$" + t.precio + "</b>, y te lo confirmo por escrito en el acuerdo, aquí mismo.</p>", 300);
        rePreguntar(); return;
      case "demora":
        botSay("<p>La <b>muestra</b> la tienes en <b>24 a 48 horas laborables</b>. Si cerramos el acuerdo, la página definitiva toma pocos días según lo que necesite tu negocio, y la fecha exacta te la confirmo por escrito antes de empezar.</p>", 300);
        rePreguntar(); return;
      case "incluye":
        botSay("<p>" + textoIncluye() + "</p>", 300);
        rePreguntar(); return;
      case "garantia":
        botSay("<p>Por eso trabajamos con la muestra primero: la ves funcionando <b>3 días, gratis</b>. El anticipo se paga recién cuando la apruebas, y el saldo solo a la entrega, con tu página ya funcionando. No arriesgas nada por adelantado.</p>", 300);
        rePreguntar(); return;
      case "pago":
        botSay("<p>El pago es por <b>transferencia</b>: <b>40% de anticipo</b> cuando apruebas tu muestra y <b>60% a la entrega</b>. Todo queda registrado a tu nombre, aquí en el chat.</p>", 300);
        rePreguntar(); return;
      case "dominio":
        botSay("<p>Tu página puede llevar <b>tu propio dominio</b> (por ejemplo, tunegocio.com) si ya lo tienes o lo adquieres — lo pagas tú directamente al proveedor, sin intermediarios. Si no tienes, arrancamos con la dirección de tu muestra y lo conectamos cuando lo tengas.</p>", 300);
        rePreguntar(); return;
      case "yatengo":
        botSay("<p>¡Mejor todavía! La muestra te sirve para comparar: te preparo una versión renovada, con tu catálogo ordenado y tus pedidos en un toque, <b>gratis por 3 días</b>, y decides con las dos en la mano.</p>", 300);
        rePreguntar(); return;
      case "quien":
        respuestaHumano(); rePreguntar(); return;
      case "horario":
        botSay("<p>Atendemos de <b>lunes a sábado, de 9:00 a 18:00</b> (hora de Ecuador). Este chat responde al instante a cualquier hora, y tu registro lo revisa el equipo en ese horario.</p>", 300);
        rePreguntar(); return;
      case "donde":
        botSay("<p>Estamos en <b>Guayaquil, Ecuador</b>, y trabajamos con negocios de todo el país y de fuera: todo el proceso es en línea, por este chat.</p>", 300);
        rePreguntar(); return;
      case "gracias":
        botSay("<p>Con mucho gusto. Sigamos con lo tuyo.</p>", 250);
        rePreguntar(); return;
      case "kits":
        respuestaKits(); return;
    }
  }
  function respuestaHumano(){
    botSay("<p>Soy <b>Sofi</b>, la asistente de PixelAndina, y atiendo este chat al instante, sin esperas. Todo lo resolvemos aquí mismo: si cerramos un acuerdo, queda registrado a tu nombre y el equipo lo ejecuta. Nadie te va a mandar a otro canal.</p>");
  }
  function respuestaKits(){
    botSay("<p>Además de las páginas a medida, en la <a href=\"tienda.html\"><b>tienda digital</b></a> hay kits listos para descargar hoy (plantillas de RR. HH., Excel, tesis y más), con compra en línea y garantía de 7 días.</p><p>Pero si lo que buscas es la página de tu negocio, la muestra gratuita sigue en pie. ¿Te la preparo?</p>");
    setChips(chipsOferta());
    if(state.step === "inicio" || state.step === "tipo") state.step = "oferta";
  }

  /* ---------- Subida de fotos dentro del chat ---------- */
  var fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "image/*";
  fileInput.multiple = true;
  fileInput.style.display = "none";
  panel.appendChild(fileInput);
  fileInput.addEventListener("change", function(){
    var files = Array.prototype.slice.call(fileInput.files || []);
    fileInput.value = "";
    if(!files.length) return;
    var imagenes = files.filter(function(f){ return /^image\//.test(f.type); }).slice(0, 6);
    if(!imagenes.length){
      botSay("<p>Eso no parece una imagen. Mándame fotos en formato de imagen (JPG o PNG) y las recibo aquí mismo.</p>", 250);
      pedirFotos();
      return;
    }
    var pendientes = imagenes.length;
    imagenes.forEach(function(f){
      comprimirFoto(f, function(dataUrl){
        if(dataUrl){
          state.fotos.push(dataUrl);
          userPhoto(dataUrl);
        }
        pendientes--;
        if(pendientes === 0){
          state.catalogo = "Fotos subidas en el chat (" + state.fotos.length + ")";
          track("chat-sofi-fotos");
          botSay("<p>Recibí <b>" + state.fotos.length + " foto(s)</b> aquí mismo. Con ellas armo tu muestra.</p>", 300);
          setTimeout(proponerAcuerdo, 500);
        }
      });
    });
  });
  function comprimirFoto(file, cb){
    var reader = new FileReader();
    reader.onload = function(){
      var img = new Image();
      img.onload = function(){
        try{
          var maxLado = 1024;
          var escala = Math.min(1, maxLado / Math.max(img.width, img.height));
          var w = Math.round(img.width * escala), h = Math.round(img.height * escala);
          var canvas = document.createElement("canvas");
          canvas.width = w; canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          cb(canvas.toDataURL("image/jpeg", 0.78));
        }catch(e){ cb(null); }
      };
      img.onerror = function(){ cb(null); };
      img.src = reader.result;
    };
    reader.onerror = function(){ cb(null); };
    reader.readAsDataURL(file);
  }

  /* ---------- Registro del prospecto y de sus fotos ---------- */
  function captureOrigin(){
    var entry = location.href, entryPage = (location.pathname.split("/").pop() || "index.html");
    try{
      entry = sessionStorage.getItem("pa_entry_url") || entry;
      entryPage = sessionStorage.getItem("pa_entry_page") || entryPage;
    }catch(e){}
    var qs = "";
    try{ qs = new URL(entry).search || ""; }catch(e){ qs = location.search || ""; }
    var params = new URLSearchParams(qs);
    var utm = [];
    ["utm_source","utm_medium","utm_campaign"].forEach(function(k){ var v = params.get(k); if(v) utm.push(k.replace("utm_","") + ": " + v); });
    var ua = navigator.userAgent || "";
    var device = /Mobi|Android|iPhone|iPad|iPod/i.test(ua) ? "Móvil" : "PC";
    var os = /Android/i.test(ua) ? "Android" : /iPhone|iPad|iPod/i.test(ua) ? "iOS" : /Windows/i.test(ua) ? "Windows" : /Mac OS/i.test(ua) ? "macOS" : /Linux/i.test(ua) ? "Linux" : "";
    return {
      pagina: entryPage,
      paginaUrl: entry,
      referrer: document.referrer || "Llegó directo (sin referente)",
      utm: utm.length ? utm.join(" · ") : "Sin UTM",
      dispositivo: device + (os ? " · " + os : ""),
      canal: "Chat web Sofi"
    };
  }
  function resumenConversacion(){
    var t = tipoActual();
    var partes = [];
    if(state.acuerdo === "cerrado"){
      partes.push("ACUERDO CERRADO EN EL CHAT WEB: " + t.servicio + " por $" + t.precio + " (40% de anticipo por transferencia, 60% a la entrega). El cliente aceptó el acuerdo en el chat. Primer paso: preparar su muestra gratuita.");
    } else {
      partes.push("Muestra gratuita pedida desde el chat web (el cliente prefirió ver primero la muestra; su precio cerrado si decide quedarse: $" + t.precio + ").");
    }
    partes.push("Tipo de negocio: " + state.tipoLabel + ".");
    if(state.vende) partes.push("Vende: " + state.vende + ".");
    if(state.ciudad) partes.push("Ciudad: " + state.ciudad + ".");
    partes.push("Catálogo: " + state.catalogo + (state.catalogoDetalle ? " — " + state.catalogoDetalle : "") + ".");
    if(state.fotos.length) partes.push("Fotos mostradas en el chat: " + state.fotos.length + " (el cliente las subió en la conversación; guardado permanente de archivos pendiente de activar el almacén de fotos).");
    return partes.join(" ").slice(0, 2000);
  }
  function cargarFirebase(){
    return new Promise(function(resolve, reject){
      if(window.PA_FIREBASE && window.PA_FIREBASE.db) return resolve(window.PA_FIREBASE);
      var base = "https://www.gstatic.com/firebasejs/10.12.2/";
      function load(src){
        return new Promise(function(res, rej){
          var s = document.createElement("script");
          s.src = src; s.onload = res; s.onerror = rej;
          document.head.appendChild(s);
        });
      }
      var chain = Promise.resolve();
      if(typeof firebase === "undefined" || !firebase.app){
        chain = chain.then(function(){ return load(base + "firebase-app-compat.js"); })
                     .then(function(){ return load(base + "firebase-auth-compat.js"); })
                     .then(function(){ return load(base + "firebase-firestore-compat.js"); });
      }
      chain.then(function(){ return load("assets/firebase-config.js"); })
        .then(function(){
          if(window.PA_FIREBASE && window.PA_FIREBASE.db) resolve(window.PA_FIREBASE);
          else reject(new Error("firebase-no-disponible"));
        })
        .catch(reject);
    });
  }
  /* Guardado permanente de fotos: sondeo verificado el 2026-12-03 —
     las reglas publicadas solo permiten crear el prospecto con su
     forma exacta (subcolección, colección aparte, campo extra y campo
     en la creación: todo denegado) y el bucket de Storage del proyecto
     aún no existe. Las fotos se reciben en la conversación y el
     registro anota el conteo; el guardado de archivos se activa cuando
     Anthony cree el bucket o abra la ruta en las reglas. */
  function guardarProspecto(){
    var now = new Date();
    var t = tipoActual();
    var cerrado = state.acuerdo === "cerrado";
    var p = {
      id: "P-" + now.getTime().toString(36).toUpperCase(),
      fechaISO: now.toISOString(),
      fecha: now.toLocaleString("es-EC", { timeZone:"America/Guayaquil", dateStyle:"medium", timeStyle:"short" }),
      nombre: state.nombre.slice(0, 120),
      negocio: (state.negocio || "Por definir").slice(0, 160),
      necesidad: (cerrado ? "Acuerdo cerrado en web — " + t.servicio : "Muestra gratuita — " + state.tipoLabel).slice(0, 120),
      presupuesto: cerrado ? ("$" + t.precio + " · acuerdo cerrado en la web") : "Muestra gratuita (3 días)",
      contacto: state.contacto.slice(0, 160),
      mensaje: resumenConversacion(),
      origen: captureOrigin(),
      estado: "Nuevo"
    };
    return cargarFirebase().then(function(fb){
      p.creadoEn = firebase.firestore.FieldValue.serverTimestamp();
      return fb.db.collection("prospectos").add(p).then(function(ref){
        window.__sofiFotoResult = state.fotos.length ? "en-chat" : "sin-fotos";
        return ref;
      });
    });
  }
  /* Cierre de la conversación (orden de Anthony, 2026-12-04): al confirmar el
     registro se pregunta «¿Necesitas algo más?» y la conversación TERMINA con
     despedida clara; antes quedaba abierta sin fin. */
  function chipsCierre(){
    return [
      { label:"No, eso es todo", act:"cierre:no" },
      { label:"Sí, otra duda", act:"cierre:si" },
      { label:"Ver ejemplos (demos)", act:"goto:demos.html" }
    ];
  }
  function preguntarCierre(){
    state.step = "cierre";
    botSay("<p>¿Necesitas algo más?</p>", 400);
    setChips(chipsCierre());
  }
  function despedir(){
    state.step = "cerrado";
    setChips([]);
    var nombreCorto = state.nombre ? esc(state.nombre.split(" ")[0]) : "";
    botSay("<p><b>Listo" + (nombreCorto ? ", " + nombreCorto : "") + ": tu pedido va a ser generado.</b> Muchas gracias por visitarnos — te contactamos a tu WhatsApp apenas esté en marcha.</p>", 300);
  }
  function guardarYConfirmar(){
    if(saving) return;
    saving = true;
    state.step = "listo";
    setChips([]);
    botSay("<p>Un momento, registro tu pedido…</p>");
    guardarProspecto().then(function(){
      window.__sofiLeadResult = "ok";
      confirmar(true);
      preguntarCierre();
    }).catch(function(){
      window.__sofiLeadResult = "error";
      confirmar(false);
    });
  }
  function confirmar(registrado){
    track(state.acuerdo === "cerrado" ? "chat-sofi-acuerdo-cerrado" : "chat-sofi-muestra-pedida");
    var t = tipoActual();
    var nombreCorto = esc(state.nombre.split(" ")[0]);
    var negocio = esc(state.negocio || "tu negocio");
    if(!registrado){
      botSay("<p><b>" + nombreCorto + "</b>, tu pedido quedó conversado pero el registro automático falló en este momento. Para no perderlo, escríbenos a <b>ventas@pixelandina.online</b> con tu nombre y el de tu negocio, y lo dejamos registrado al instante.</p>");
      setChips([{ label:"Empezar de nuevo", act:"reiniciar" }]);
      return;
    }
    var lineaFotos = "";
    if(state.fotos.length){
      lineaFotos = "<br>· Recibí tus <b>" + state.fotos.length + " foto(s)</b> aquí mismo, en este chat";
    }
    if(state.acuerdo === "cerrado"){
      botSay("<p><b>¡Cerrado, " + nombreCorto + "!</b> Nuestro acuerdo ya quedó registrado a tu nombre:</p>" +
        "<p>· <b>" + t.servicio + "</b> para <b>" + negocio + "</b><br>" +
        "· Precio cerrado: <b>$" + t.precio + "</b> (40% de anticipo por transferencia, 60% a la entrega)<br>" +
        "· Primer paso: tu muestra gratuita, activa por 3 días" + lineaFotos + "</p>" +
        "<p>Yo me encargo desde aquí: te envío la muestra a tu WhatsApp <b>" + esc(state.contacto) + "</b> apenas esté lista y, cuando la apruebes, te paso los datos del anticipo y la dejamos definitiva. No tienes que hacer nada más. Atendemos de lunes a sábado, de 9:00 a 18:00 (hora de Ecuador).</p>");
    } else {
      botSay("<p><b>¡Listo, " + nombreCorto + "!</b> Tu muestra de <b>" + negocio + "</b> ya entró en preparación y quedó registrada a tu nombre.</p>" +
        "<p>Te la envío a tu WhatsApp <b>" + esc(state.contacto) + "</b> apenas esté lista." + (lineaFotos ? " " + lineaFotos.replace("<br>· ", "") + "." : "") + " Y cuando la veas, tu número ya está claro: si decides quedártela, el precio cerrado es <b>$" + t.precio + "</b> (40% de anticipo, 60% a la entrega). Atendemos de lunes a sábado, de 9:00 a 18:00 (hora de Ecuador).</p>");
    }
    setChips([
      { label:"Ver ejemplos (demos)", act:"goto:demos.html" },
      { label:"Empezar de nuevo", act:"reiniciar" }
    ]);
  }

  /* ---------- Entradas libres ---------- */
  function norm(s){ return " " + String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "") + " "; }
  function has(t){ for(var i=1;i<arguments.length;i++){ if(t.indexOf(arguments[i]) > -1) return true; } return false; }
  function detectarTipo(t){
    if(has(t, "flor")) return tipoByKey("floreria");
    if(has(t, "ropa", "tienda", "catalogo", "bazar", "calzado", "zapato")) return tipoByKey("tienda");
    if(has(t, "comida", "restaurante", "cafeteria", "pizzeria", "hamburgues", "menu", "cocina")) return tipoByKey("comida");
    if(has(t, "belleza", "salon", "spa", "unas", "peluqueria", "barber", "maquillaje")) return tipoByKey("belleza");
    if(has(t, "gimnasio", "gym", "fitness", "crossfit")) return tipoByKey("gimnasio");
    if(has(t, "taller", "clinica", "consultorio", "abogad", "contador", "servicio", "reparacion", "instalacion")) return tipoByKey("servicios");
    return null;
  }
  function esPreguntaPrecio(t){ return has(t, "precio", "cuesta", "cuestan", "costo", "cuanto vale", "cuanto cobran", "cuanto sale", "tarifa"); }
  function esPreguntaHumano(t){ return has(t, "persona real", "un humano", "asesor", "alguien real", "hablar con alguien", "una persona"); }
  function esSaludo(t){
    var limpio = t.trim();
    if(limpio.split(" ").length > 4) return false;
    return limpio === "hola" || limpio.indexOf("hola ") === 0 || limpio.indexOf("buenas") === 0 || limpio.indexOf("buenos dias") === 0 || limpio.indexOf("buenas tardes") === 0 || limpio.indexOf("buenas noches") === 0;
  }

  function handleAction(act, label){
    if(label && act !== "reiniciar") userSay(label);
    if(act.indexOf("goto:") === 0){ window.location.href = act.slice(5); return; }
    if(act === "reiniciar"){
      state = { step:"inicio", tipo:"", tipoLabel:"", vende:"", ciudad:"", nombre:"", negocio:"", contacto:"", catalogo:"", catalogoDetalle:"", acuerdo:"", fotos:[] };
      saving = false;
      saludar();
      return;
    }
    if(act === "cierre:no"){ despedir(); return; }
    if(act === "cierre:si"){
      state.step = "cierre_duda";
      setChips([]);
      botSay("<p>Claro, dime: ¿qué más necesitas?</p>", 250);
      return;
    }
    if(act === "seguir"){ ofrecerMuestra(); return; }
    if(act === "fotos:elegir"){ fileInput.click(); return; }
    var parts = act.split(":");
    if(parts[0] === "tipo"){ elegirTipo(tipoByKey(parts[1])); return; }
    if(parts[0] === "saltar"){
      if(parts[1] === "vende"){ state.vende = "(saltado)"; trasVende(); }
      else if(parts[1] === "ciudad"){ state.ciudad = ""; ofrecerMuestra(); }
      else if(parts[1] === "negocio"){ state.negocio = "Por definir"; pedirContacto(); }
      return;
    }
    if(parts[0] === "oferta"){
      if(parts[1] === "si") pedirNombre();
      else if(parts[1] === "como") comoFunciona();
      else if(parts[1] === "precio") respuestaPrecio();
      return;
    }
    if(parts[0] === "acuerdo"){
      if(parts[1] === "si"){ state.acuerdo = "cerrado"; guardarYConfirmar(); }
      else if(parts[1] === "muestra"){ state.acuerdo = "muestra"; guardarYConfirmar(); }
      else if(parts[1] === "incluye") queIncluye();
      return;
    }
    if(parts[0] === "catalogo"){
      if(parts[1] === "redes"){
        state.catalogo = "Está en Instagram/Facebook";
        state.step = "catalogo_link";
        botSay("<p>Perfecto, con eso armo la muestra con tus productos reales. Pásame el <b>usuario o el enlace</b> de tu Instagram o Facebook:</p>", 300);
        setChips([
          { label:"Subir fotos aquí en el chat", act:"catalogo:subir" },
          { label:"Seguir sin enlace", act:"catalogo:seguir" }
        ]);
      }
      else if(parts[1] === "subir"){ pedirFotos(); }
      else if(parts[1] === "seguir"){
        if(!state.catalogo) state.catalogo = "Lo define con la muestra";
        proponerAcuerdo();
      }
      else if(parts[1] === "sinfotos"){
        state.catalogo = "Sin fotos todavía";
        botSay("<p>No hay problema: armo la muestra con imágenes de referencia de tu rubro y, cuando tengas las tuyas, las cambiamos. Lo importante es que veas tu página funcionando.</p>", 300);
        proponerAcuerdo();
      }
      return;
    }
  }

  form.addEventListener("submit", function(e){
    e.preventDefault();
    var v = input.value.trim();
    if(!v) return;
    input.value = "";
    userSay(v);
    var t = norm(v);

    /* 0) Saludos a mitad de camino: saludar y seguir donde iba */
    if(esSaludo(t) && state.step !== "tipo" && state.step !== "inicio" && state.step !== "listo"){
      botSay("<p>¡Hola! Seguimos con lo tuyo, no se perdió nada.</p>", 200);
      rePreguntar();
      return;
    }
    /* 1) Objeciones globales: nunca reinician */
    if(state.step !== "listo"){
      var obj = detectarObjecion(t);
      if(obj){ responderObjecion(obj); return; }
      /* 2) Intenciones globales en contexto */
      if(esPreguntaHumano(t)){ respuestaHumano(); rePreguntar(); return; }
      var inten = detectarIntencion(t);
      if(inten && !(state.step === "nombre" || state.step === "negocio")){
        responderIntencion(inten); return;
      }
    }

    switch(state.step){
      case "tipo": {
        var tp = detectarTipo(t);
        if(tp){ elegirTipo(tp); return; }
        botSay("<p>Te leo. Para ubicarte bien, toca el botón que más se parezca a tu negocio — o descríbemelo en dos palabras (ej.: «vendo ropa», «es una florería»). Nada se reinicia: seguimos aquí.</p>", 300);
        setChips(chipsTipos());
        return;
      }
      case "vende":
        state.vende = v.slice(0, 300); trasVende(); return;
      case "ciudad":
        state.ciudad = v.slice(0, 80); ofrecerMuestra(); return;
      case "oferta": {
        if(has(t, "como funciona", "como es", "en que consiste")){ comoFunciona(); return; }
        if(has(t, "si", "dale", "bueno", "ok", "quiero", "hagamos", "vamos", "perfecto", "claro")){ pedirNombre(); return; }
        botSay("<p>¿Te preparo la muestra gratuita? Sin costo y sin compromiso — la ves primero y decides después.</p>", 300);
        setChips(chipsOferta());
        return;
      }
      case "nombre":
        state.nombre = v.slice(0, 120); pedirNegocio(); return;
      case "negocio":
        state.negocio = v.slice(0, 160); pedirContacto(); return;
      case "contacto": {
        var digitos = v.replace(/\D/g, "");
        if(digitos.length < 9 || digitos.length > 15){
          botSay("<p>Ese número se ve incompleto. Escríbeme tu WhatsApp con código de ciudad si hace falta (ej.: 099 123 4567) para no enviar la muestra a otro número. No se perdió nada de lo que ya me contaste.</p>", 300);
          return;
        }
        state.contacto = v.slice(0, 60); pedirCatalogo(); return;
      }
      case "catalogo": {
        if(has(t, "instagram", "facebook", "@", "http", "www.")){
          state.catalogo = "Está en Instagram/Facebook";
          state.catalogoDetalle = v.slice(0, 200);
          botSay("<p>Anotado. Con eso trabajo.</p>", 300);
          proponerAcuerdo(); return;
        }
        if(has(t, "foto", "imagen", "celular", "galeria")){
          pedirFotos(); return;
        }
        state.catalogo = v.slice(0, 120);
        botSay("<p>Anotado. Con eso trabajo.</p>", 300);
        proponerAcuerdo(); return;
      }
      case "catalogo_link":
        state.catalogoDetalle = v.slice(0, 200);
        botSay("<p>Anotado. Con eso trabajo.</p>", 300);
        proponerAcuerdo(); return;
      case "fotos": {
        botSay("<p>Para las fotos toca el botón <b>«Elegir fotos»</b> y selecciónalas de tu galería — se suben aquí mismo. O seguimos sin fotos y las vemos después.</p>", 300);
        setChips([
          { label:"Elegir fotos", act:"fotos:elegir" },
          { label:"Seguir sin fotos", act:"catalogo:seguir" }
        ]);
        return;
      }
      case "propuesta": {
        if(has(t, "primero", "ver la muestra", "ver primero", "solo la muestra")){ state.acuerdo = "muestra"; guardarYConfirmar(); return; }
        if(has(t, "si", "dale", "bueno", "ok", "quiero", "hagamos", "vamos", "perfecto", "claro", "cerramos", "de acuerdo", "acepto")){ state.acuerdo = "cerrado"; guardarYConfirmar(); return; }
        botSay("<p>¿Cerramos el acuerdo aquí? La muestra es gratuita y el precio queda cerrado desde ahora; pagas recién cuando la veas y la apruebes.</p>", 300);
        setChips(chipsAcuerdo());
        return;
      }
      case "cierre": {
        if(has(t, "no", "nada mas", "eso es todo", "ninguna")){ despedir(); return; }
        if(has(t, "si", "otra", "duda", "pregunta", "consulta")){ state.step = "cierre_duda"; setChips([]); botSay("<p>Claro, dime: ¿qué más necesitas?</p>", 250); return; }
        botSay("<p>Te leo: si es una duda, escríbela y te respondo; si ya estás completo, con el botón <b>«No, eso es todo»</b> cerramos.</p>", 250);
        setChips(chipsCierre());
        return;
      }
      case "cierre_duda": {
        botSay("<p>Anotado: lo revisa el equipo junto con tu pedido.</p>", 250);
        preguntarCierre();
        return;
      }
      case "cerrado": {
        botSay("<p>¡Hola de nuevo! Tu pedido ya está registrado y en marcha; si necesitas algo más, dime y lo sumamos a tu registro.</p>", 250);
        preguntarCierre();
        return;
      }
      case "listo": {
        botSay("<p>Tu pedido ya quedó registrado a tu nombre y te contactamos nosotros a tu WhatsApp. ¡Gracias por tu tiempo!</p>", 300);
        return;
      }
      default: {
        botSay("<p>Te leo. No se perdió nada de lo que me contaste.</p>", 250);
        rePreguntar();
        return;
      }
    }
  });

  function openChat(){
    panel.classList.add("open");
    btn.setAttribute("aria-expanded", "true");
    if(!started){
      started = true;
      track("chat-sofi-inicio");
      saludar();
    }
    setTimeout(function(){ input.focus(); }, 60);
  }
  function closeChat(){
    panel.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
    btn.focus();
  }
  btn.addEventListener("click", function(){
    if(panel.classList.contains("open")) closeChat(); else openChat();
  });
  closeBtn.addEventListener("click", closeChat);
  document.addEventListener("keydown", function(e){ if(e.key === "Escape" && panel.classList.contains("open")) closeChat(); });
})();
