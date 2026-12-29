/* =========================================================================
   2.22 · Dime y Ponme al día
   Dime: escribes (o dictas con el teclado) y la app rellena. Reglas propias, dentro del móvil: nada sale fuera.
   Nunca guarda dinero por su cuenta: te enseña lo que ha entendido y abre el movimiento ya relleno para que lo confirmes.
   ========================================================================= */
function llano(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
var DIME_HUECAS = ["cuenta", "fondo", "fondos", "plan", "del", "de", "la", "el", "los", "las", "con", "para", "meses", "referencia"];
/* Qué posiciones nombra la frase y dónde: [{p, en, fin}] */
function dimeNombres(S, t) {
  var l = [], pos = S.posiciones.filter(function (p) { return p.active && !p.candidata; });
  pos.forEach(function (p) {
    var n = llano(p.name).replace(/\(.*?\)/g, " ").trim(), mejor = null, pal = n.split(/[^a-z0-9&]+/).filter(Boolean);
    var prueba = function (x, puntos) { if (x.length < 3) return; var i = t.search(new RegExp("(^|[^a-z0-9])" + x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^a-z0-9])")); if (i >= 0 && (!mejor || puntos > mejor.puntos)) { var en = t.indexOf(x, i); mejor = { p: p, en: en, fin: en + x.length, puntos: puntos }; } };
    prueba(n, 100 + n.length); for (var a = 0; a < pal.length; a++) for (var b = pal.length; b > a; b--) { var tr = pal.slice(a, b); if (tr.every(function (w) { return DIME_HUECAS.indexOf(w) >= 0 || /^\d+$/.test(w); })) continue; prueba(tr.join(" "), tr.join("").length + (p.practica ? -50 : 0)); }
    if (mejor) l.push(mejor);
  });
  /* Si dos comparten sitio, gana la que más encaja; si empatan, no se elige por ti */
  l.sort(function (a, b) { return b.puntos - a.puntos; }); var r = [];
  l.forEach(function (x) { var c = r.filter(function (y) { return x.en < y.fin && y.en < x.fin; })[0]; if (!c) r.push(x); else if (c.puntos === x.puntos) c.duda = (c.duda || []).concat([x.p]); });
  return r.sort(function (a, b) { return a.en - b.en; });
}
function dimeImporte(t) {
  var m = t.match(/(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(mil\b|k\b)?/); if (!m) return 0;
  var s = m[1]; s = /^\d{1,3}(\.\d{3})+/.test(s) ? s.replace(/\./g, "").replace(",", ".") : s.replace(",", "."); return Math.round(parseFloat(s) * (m[2] ? 1000 : 1) * 100);
}
var DIME_DIAS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
function dimeFecha(t, hoy) {
  var d = fechaDe(hoy), atras = function (n) { return hoyISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() - n)); }, m, k;
  if (/\banteayer\b|antes de ayer/.test(t)) return { f: atras(2), t: "anteayer" }; if (/\bayer\b/.test(t)) return { f: atras(1), t: "ayer" };
  for (k = 0; k < 7; k++) if (new RegExp("\\b" + DIME_DIAS[k] + "\\b").test(t)) return { f: atras(((d.getDay() - k + 6) % 7) + 1), t: "el " + ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"][k] };
  m = t.match(/\bel (?:dia )?(\d{1,2})(?: de ([a-z]+))?\b(?!\s*(?:€|euros|mil|k\b))/); if (m) { var mes = m[2] ? MESES.map(llano).indexOf(m[2]) : d.getMonth(), dia = +m[1]; if (mes >= 0 && dia >= 1 && dia <= 31) { var x = new Date(d.getFullYear(), mes, dia); if (x > d) x = m[2] ? new Date(d.getFullYear() - 1, mes, dia) : new Date(d.getFullYear(), mes - 1, dia); if (x.getDate() === dia) return { f: hoyISO(x), t: m[0].trim(), quita: m[0] }; } }
  return { f: hoy, t: "hoy" };
}
/* La frase, entendida: { tipo: idea | pregunta | ysi | foto | saldo | mov, … } o null */
function entenderFrase(S, frase, hoy) {
  hoy = hoy || hoyISO(); var id = String(frase || "").match(/^\s*idea\s*[:,]?\s+(.+)$/i); if (id) return { tipo: "idea", titulo: id[1].trim().replace(/^./, function (c) { return c.toUpperCase(); }) };
  var t = llano(frase).replace(/[¿¡?!]/g, " ").replace(/\s+/g, " ").trim(); if (t.length < 3) return null;
  var n = dimeNombres(S, t), sin = t; n.forEach(function (x) { sin = sin.slice(0, x.en) + new Array(x.fin - x.en + 1).join("_") + sin.slice(x.fin); });
  if (/^y si\b/.test(t)) { if (/cae|baja|caiga/.test(t)) return { tipo: "ysi", modo: "caida", caida: dimeImporte(sin) / 100 || null }; if (/vend/.test(t)) return { tipo: "ysi", modo: "vender", pos: n[0] ? n[0].p.id : null }; return { tipo: "ysi", modo: "mas", extra: dimeImporte(sin) / 100 || null }; }
  if (/foto/.test(t) && /haz|hacer|hago|toca|foto del mes|^foto/.test(t)) return { tipo: "foto" };
  if (/cuant[oa]s? (tengo|vale|hay)|como va/.test(t) && n.length) return { tipo: "saldo", pos: n[0].p.id };
  if (/cuando .*lleg|cuanto .*falta|cuanto me queda/.test(t)) return { tipo: "pregunta", id: "meta", t: t }; if (/que ha (cambiado|pasado)|que hay de nuevo/.test(t)) return { tipo: "pregunta", id: "cambio" }; if (/aguant|sin ingres|meses .*viv|viv.* meses/.test(t)) return { tipo: "pregunta", id: "vida" };
  if (/cuant.*(mio|tengo|hacienda|vend)|^cuanto/.test(t)) return { tipo: "pregunta", id: "mio" };
  var verbo = /\b(vendi|vendo|vender|vendido)\b/.test(t) ? "vendi" : /\b(compre|compro|comprar|comprado)\b/.test(t) ? "compre" : /\b(movi|muevo|mover|movido|pase|paso|pasar|pasado|traspase|traspaso|cambie)\b/.test(t) ? "movi" : /\b(saque|saco|sacar|sacado|retire|retiro|retirado|salio|salieron|gaste)\b/.test(t) ? "salio" : /\b(meti|meto|meter|metido|ingrese|ingreso|entro|entraron|anadi|aporte|aportado|puse|pongo|cobre|recibi)\b/.test(t) ? "entro" : null;
  var fe = dimeFecha(sin, hoy); if (fe.quita) sin = sin.replace(fe.quita, " "); var cent = dimeImporte(sin); if (!verbo && !cent) return null; if (!verbo && !n.length) return null;
  var des = null, hac = null, libre = [], duda = null;
  n.forEach(function (x) { if (x.duda) duda = [x.p].concat(x.duda); var a = sin.slice(0, x.en).match(/(?:^|\s)(desde|de|del|en|a|al|hacia|para)\s+(?:(?:el|la|los|las|mi|un|una)\s+)?(?:(?:cuenta|fondo|plan)\s+(?:de\s+)?)?$/); var pr = a ? a[1] : ""; if (/^(desde|de|del)$/.test(pr) && verbo !== "compre" && verbo !== "vendi") des = des || x.p.id; else if (pr === "desde") des = des || x.p.id; else if (/^(a|al|hacia|para)$/.test(pr)) hac = hac || x.p.id; else libre.push(x.p.id); });
  libre.forEach(function (i) { if (verbo === "salio" || verbo === "vendi") { if (!des) des = i; else hac = hac || i; } else if (!hac) hac = i; else des = des || i; });
  if (verbo === "compre" && !hac && des) { hac = des; des = null; }
  /* «Metí 200 en MSCI»: si tienes esa aportación de cada mes desde una cuenta, sale de ella; si no, es dinero nuevo */
  if ((verbo === "entro" || !verbo) && hac && !des) { var pl = (S.plantillas || []).filter(function (x) { return x.posId === hac && x.counterId; })[0]; if (pl) { des = pl.counterId; verbo = "movi"; } }
  var v = verbo === "compre" || verbo === "vendi" || (des && hac) ? "movi" : verbo || "entro"; if (v === "salio" && !des && hac) { des = hac; hac = null; }
  var faltan = []; if (!cent) faltan.push("cuanto"); if (v === "entro" && !hac) faltan.push("donde"); if (v === "salio" && !des) faltan.push("donde"); if (v === "movi") { if (!des) faltan.push("desde"); if (!hac) faltan.push("hacia"); }
  return { tipo: "mov", verbo: v, dicho: verbo, cent: cent, desde: des, hacia: hac, fecha: fe.f, cuando: fe.t, faltan: faltan, duda: duda };
}

/* ---------- La hoja ---------- */
var DIME_QUE = { compre: "Compra", vendi: "Venta", movi: "Mover", salio: "Salió dinero", entro: "Entró dinero" };
function dimeEjemplos() {
  var viva = S.posiciones.filter(function (p) { return p.active && !p.practica && !p.candidata; }), inv = viva.filter(function (p) { return !esParado(S, p); })[0], cta = viva.filter(function (p) { return esParado(S, p); })[0], l = [];
  var a = inv ? "Metí 200 en " + inv.name + " ayer" : cta ? "Entraron 1.200 en " + cta.name : null, b = cta ? "Saqué 50 de " + cta.name : null;
  if (ui.tab === "imagine") l = ["¿Y si meto 300 más al mes?", "Idea: aprender a navegar", "¿Cuántos meses viviría sin ingresar?"]; else if (ui.tab === "objetivos") l = ["¿Cuándo llego a mi meta?", a, "¿Cuánto es mío?"]; else l = [a, b, "¿Cuánto es mío?", "¿Qué ha cambiado?"];
  return l.filter(Boolean);
}
function pieza(k, v, falta) { return '<span class="dm-pieza' + (v ? "" : " falta") + '"><small>' + k + "</small><b>" + (v || falta) + "</b></span>"; }
function dimeHTML(o) {
  if (!o) return '<p class="tiny dm-ayuda">No lo he entendido. Prueba con el importe y el sitio: «Metí 200 en…».</p>';
  var nom = function (id) { var p = id && porId(S.posiciones, id); return p ? esc(p.name) : ""; }, b = function (t, a) { return '<button type="button" class="btn prim ancho" data-h="dm:' + (a || "ir") + '">' + t + "</button>"; };
  if (o.tipo === "idea") return '<div class="dm-piezas">' + pieza("Qué", "Idea nueva") + pieza("Cuál", esc(o.titulo)) + pieza("Empieza como", "Semilla") + '</div><p class="tiny">Va a Imagine, con tus ideas. No toca tu dinero.</p>' + b("Guardar la idea");
  if (o.tipo === "pregunta") { var q = preguntasHay().filter(function (x) { return x.id === o.id; })[0]; return q ? respuestaHTML(q, false) : '<p class="quiet">Aún no tengo con qué contestar a eso.</p>'; }
  if (o.tipo === "ysi") return '<p class="dm-frase">Lo probamos en «¿Y si…?», sin tocar tus datos.</p>' + b("Probarlo");
  if (o.tipo === "foto") return '<p class="dm-frase">La foto del mes: apuntas lo que vale cada cosa hoy.</p>' + b("Hacer la foto");
  if (o.tipo === "saldo") { var e = estadoAlDia(S), v = e && e.v[o.pos]; return '<div class="pr-resp"><p class="pr-ent">' + nom(o.pos) + ' vale hoy:</p><div class="pr-grande num">' + (v ? eur(v.val, 2) : "—") + "</div></div>" + b("Ver su ficha"); }
  var de = o.verbo === "entro" ? "Dinero nuevo" : nom(o.desde), a = o.verbo === "salio" ? "Fuera de tus cosas" : nom(o.hacia);
  var txt = o.duda ? "Hay varias que se llaman parecido: compruébala en la pantalla siguiente." : o.faltan.length ? "Lo que falte lo pones en la pantalla siguiente." : "Lo repasas en la pantalla siguiente y lo guardas tú.";
  return '<div class="dm-piezas">' + pieza("Qué", (o.desde && o.hacia && esParado(S, porId(S.posiciones, o.desde)) && !esParado(S, porId(S.posiciones, o.hacia)) ? "Compra" : 0) || DIME_QUE[o.dicho] || DIME_QUE[o.verbo]) + pieza("Cuánto", o.cent ? '<span class="num">' + eur(o.cent, o.cent % 100 ? 2 : 0) + "</span>" : "", "¿Cuánto?") + pieza("De dónde", de, "¿De dónde?") + pieza("A dónde", a, "¿A dónde?") + pieza("Cuándo", esc(o.cuando)) + '</div><p class="tiny">' + txt + "</p>" + b(o.faltan.length ? "Seguir" : "Repasar y apuntar");
}
function hojaDime(frase) {
  var n = S.posiciones.length ? tareasInicio().length : 0, ult = null, halla = [], hay = S.posiciones.some(function (p) { return p.active; }), uc = estadoAlDia(S), tm = null;
  var boton = function (a, ic, t) { return '<button type="button" class="cop-btn" data-h="dmr:' + a + '">' + icono(ic, 20) + "<span>" + t + "</span></button>"; };
  abrirHoja("Dime", '<div class="dm-caja">' + arena("collar", { partes: partesFamilia(uc) }, { k: "collar", principal: true, clase: "ar-todo" }) + '<input name="dime" type="text" placeholder="Escribe, dicta o busca…" aria-label="Escribe o dicta qué ha pasado, o busca algo" autocomplete="off" autocapitalize="sentences" enterkeyhint="go" maxlength="140" value="' + esc(frase || "") + '"></div>' +
    '<div id="dimeRes" aria-live="polite"></div><div id="dimeEj"><div class="k">Por ejemplo</div>' + dimeEjemplos().map(function (x) { return '<button type="button" class="dm-ej" data-h="dme:' + esc(x) + '">«' + esc(x) + "»</button>"; }).join("") + "</div>" +
    (n ? '<button type="button" class="tarea dm-dia" data-h="dmr:dia"><span class="dot">' + icono("check", 18) + "</span><span><b>Ponme al día</b><small>" + n + (n === 1 ? " cosa te espera" : " cosas te esperan, una detrás de otra") + "</small></span>" + icono("adelante", 18, "chev") + "</button>" : "") +
    '<div class="k" style="margin:16px 2px 8px">O elige tú</div><div class="cop-fila dm-verbos">' + RUEDA.map(function (r) { return boton(r.id, r.ic, r.corto); }).join("") + '</div><p class="tiny" style="margin-top:12px">Lo entiendo dentro del móvil: lo que escribes no sale de aquí.</p>', {
    foco: matchMedia("(pointer:fine)").matches ? '[name="dime"]' : null,
    alAccion: function (a) {
      if (a.indexOf("bq:") === 0) return irTarea(a.slice(3));
      if (irDeHoja(a)) return;
      if (a.indexOf("dme:") === 0) { var i = document.querySelector('#hoja [name="dime"]'); i.value = a.slice(4); return leer(true); }
      if (a.indexOf("dmr:") === 0) { var r = a.slice(4); cerrarHoja(); return setTimeout(function () { r === "dia" ? ponmeAlDia() : accionRueda(r); }, 260); }
      if (a.indexOf("dm:") === 0) hacer();
    },
    alCambiar: function (ev) { if (ev.target.name === "dime") { ARENA.pulso(.3); clearTimeout(tm); tm = setTimeout(leer, 140); } },
    alEnviar: function () { leer(); if (ult && ult.tipo !== "pregunta") hacer(); else if (!ult && halla.length) irTarea(halla[0].a); else if (document.activeElement) document.activeElement.blur(); }
  });
  function leer(yo) { var i = document.querySelector('#hoja [name="dime"]'); if (!i) return; var v = i.value.trim(), o = v ? entenderFrase(S, v) : null; ult = o; halla = v && !(o && o.tipo === "mov") ? buscarTodo(v) : []; $("#dimeRes").innerHTML = (o || (v.length > 5 && !halla.length) ? dimeHTML(o) : "") + buscaHTML(halla); $("#dimeEj").hidden = v.length > 5 || !!o || halla.length > 0; ARENA.pintar(); if (yo) i.blur(); }
  function hacer() {
    var o = ult; if (!o || o.tipo === "pregunta") return; var luego = function (f) { cerrarHoja(); setTimeout(f, 260); };
    if (o.tipo === "idea") return luego(function () { nuevaIdea(o.titulo); });
    if (o.tipo === "foto") return luego(function () { flujoCorte(); }); if (o.tipo === "saldo") return luego(function () { hojaVerPos(o.pos); });
    if (o.tipo === "ysi") return luego(function () { if (!ultimoCorte(S)) return avisar("Primero haz una foto del mes"); ui.ysi = ui.ysi || { modo: "vender", pos: null, parte: 50, extra: 200, anios: 5, caida: 20 }; if (o.extra) ui.ysi.extra = Math.min(2000, o.extra); if (o.caida) ui.ysi.caida = Math.max(5, Math.min(70, Math.round(o.caida / 5) * 5)); if (o.pos) ui.ysi.pos = o.pos; hojaYSi(o.modo); });
    var pre = { verbo: o.verbo, fecha: o.fecha, buf: o.cent ? centTexto(o.cent).replace(/\./g, "").replace(/,00$/, "") : "" }; if (o.verbo !== "entro" && o.desde) pre.desde = o.desde; if (o.verbo !== "salio" && o.hacia) pre.hacia = o.hacia; if (o.verbo === "movi") { if (!o.desde) pre.desde = null; if (!o.hacia) pre.hacia = null; }
    luego(function () { flujoMovimiento(null, pre); });
  }
  if (frase) leer();
}
function nuevaIdea(t) {
  var em = sacarEmojis(t)[0]; if (em) t = t.replace(em, "").trim() || t;
  cambiar(function () { S.ideas.unshift({ id: uid("i"), titulo: t, emoji: em || "💡", etapa: "semilla", nota: "", que: "", coste: "", tiempo: "", paso: "", pros: [], contras: [], sim: null, fotos: [], creada: hoyISO(), tocada: hoyISO(), archivada: false }); }, "Idea guardada en Imagine");
}
ACC_EXTRA.dime = function () { if (!$("#hoja").hidden || !$("#flujo").hidden || $("#cerrojo") || $("#cine")) return; if (_rueda && _rueda.st.abierta) return _rueda.cerrar(); if (!S.posiciones.length) return ACC.nuevaPos(); vibrar("ligero"); hojaDime(); };

/* ---------- Ponme al día: lo que te espera, una cosa por pantalla ---------- */
function ponmeAlDia() {
  var todas = tareasInicio(), total = todas.length, hechas = 0, luego = {}, clave = function (x) { return x.id || x.accion; }; if (!total) return avisar("Todo al día");
  function quedan() { return tareasInicio().filter(function (x) { return !luego[clave(x)]; }); }
  function pinta() {
    var l = quedan(), x = l[0], salt = Object.keys(luego).length, f = x || salt ? hechas / total : 1;
    var cab = '<div class="flujo-cab"><button type="button" class="icobtn" data-f="salir" aria-label="Salir">' + icono("cerrar", 18) + "</button></div>";
    var aro = '<div class="ad-aro">' + arena("avance", { f: f }, { k: "avance", principal: true, clase: "ar-todo" }) + "<b class=\"num\">" + (x ? Math.min(total, hechas + salt + 1) + " de " + total : salt ? hechas + " de " + total : icono("check", 30)) + "</b></div>";
    var cuerpo = !x ? "<h1>" + (salt ? "Por hoy, listo" : "Estás al día") + '</h1><p class="quiet">' + (salt ? "Has dejado " + (salt === 1 ? "una cosa" : salt + " cosas") + " para luego. Te esperan en Inicio." : "No queda nada pendiente.") + '</p><button type="button" class="btn prim ancho" data-f="salir">Terminar</button>' :
      "<h1>" + esc(x.texto) + "</h1>" + (x.sub ? '<p class="quiet">' + esc(x.sub) + "</p>" : "") + '<div class="ad-pie">' + (x.tipo === "aportacion" ? botonesAportacion(x.plId, "data-f") : x.tipo === "cargo" ? botonesCargo(x.posId, "data-f") : '<button type="button" class="btn prim ancho" data-f="' + esc(x.accion) + '">' + esc(x.boton || "Verlo ahora") + "</button>") + '<button type="button" class="btn ancho" data-f="luego">Luego</button></div>';
    abrirFlujo('<div class="aldia">' + cab + aro + '<div class="ad-txt">' + cuerpo + "</div></div>", { alAccion: function (a) {
      if (a === "salir") { cerrarFlujo(); return pintar(true); } if (a === "luego") { luego[clave(x)] = 1; return pinta(); }
      var p = a.split(":"), fn = ACC[p[0]], antes = clave(x); if (!fn) return;
      if (!/^(apo|cargo)(Ok|No)$/.test(p[0])) { cerrarFlujo(); pintar(); return setTimeout(function () { fn(p.slice(1).join(":")); }, 60); }
      fn(p.slice(1).join(":"));
      /* Si hace falta repasar algo (participaciones, una cifra rara), manda esa pantalla; al volver, sigue en Inicio */
      setTimeout(function () { if (!document.querySelector("#flujo .aldia") || !$("#hoja").hidden) return; if (!tareasInicio().some(function (z) { return clave(z) === antes; })) hechas++; pinta(); }, 80);
    } });
  }
  pinta();
}
ACC_EXTRA.alDia = function () { ponmeAlDia(); };
