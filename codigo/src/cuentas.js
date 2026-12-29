/* =========================================================================
   2.17 · Copiloto 2 y 3: «De dónde sale», «Tu camino» y «Pregúntale»
   Todo se calcula dentro del móvil. Solo se anima lo que no habías visto.
   ========================================================================= */

var KEY_VISTOS = "m1m0ney2.vistos"; /* qué cifras ya se enseñaron con movimiento: solo en este móvil */
function vistoAntes(clave) { try { return (JSON.parse(localStorage.getItem(KEY_VISTOS) || "{}") || {})[clave]; } catch (e) { return undefined; } }
function anotarVisto(clave, valor) { try { var x = JSON.parse(localStorage.getItem(KEY_VISTOS) || "{}") || {}; x[clave] = valor; localStorage.setItem(KEY_VISTOS, JSON.stringify(x)); } catch (e) {} }
/* true si esto es nuevo (hay que animarlo). Lo deja anotado. */
function esNuevo(clave, firma) { var f = S.createdAt + "|" + firma; if (vistoAntes(clave) === f) return false; anotarVisto(clave, f); return !quieto(); }

function filaCopiloto() {
  if (!estadoAlDia(S)) return "";
  var b = function (a, ic, t) { return '<button type="button" class="cop-btn" data-a="' + a + '">' + icono(ic, 20) + "<span>" + t + "</span></button>"; };
  return '<div class="cop-fila" role="group" aria-label="Copiloto">' + b("sale", "moneda", "De dónde sale") + b("camino", "grafica", "Tu camino") + b("preguntale", "rayo", "Pregúntale") + "</div>";
}

/* ---------- De dónde sale ---------- */
function filasSale(d) {
  var lista = function (l, f) { return l.slice(0, 4).map(f).join(" · ") + (l.length > 4 ? " · y " + (l.length - 4) + " más" : ""); };
  var filas = [{ id: "vale", nombre: "Vale hoy", cent: d.val, de: 0, a: d.val, clase: "sl-vale", porque: "La suma de tus " + d.n + (d.n === 1 ? " posición" : " posiciones") + " a día " + fechaCorta(d.date) + ": las que lleva Yahoo con su último precio, el resto con tu última cifra." }];
  var acum = d.val;
  var quita = function (id, nombre, cent, clase, porque) { filas.push({ id: id, nombre: nombre, cent: -cent, de: acum - cent, a: acum, clase: clase, porque: porque }); acum -= cent; };
  if (d.comision) quita("com", "Comisiones de venta", d.comision, "sl-com", "Las que has puesto en cada ficha: " + lista(d.coms, function (x) { return x.nombre + " " + eur(x.cent, 2); }) + ".");
  d.reglas.forEach(function (g) {
    var pierden = g.pos.filter(function (p) { return p.ben < 0; }), porque;
    if (g.clase === "fijo") porque = String(g.pct).replace(".", ",") + " % sobre lo que rescates (" + eur(g.valor) + "): la regla de su ficha.";
    else porque = "Tramos del ahorro sobre " + eur(g.ganancia) + " de ganancia" + (pierden.length ? ", ya restando lo que pierden " + lista(pierden, function (p) { return p.nombre; }) : "") + ". Cuenta también lo que ya vendiste este año y tus pérdidas pendientes.";
    if (g.pos.length) porque += " En esta regla: " + lista(g.pos, function (p) { return p.nombre; }) + ".";
    quita("hac-" + g.id, "Hacienda · " + g.nombre, g.impuesto, "sl-hac", porque);
  });
  filas.push({ id: "tuyo", nombre: "Tuyo", cent: d.neto, de: 0, a: d.neto, clase: "sl-tuyo", porque: "Lo que vale menos " + (d.comision ? "comisiones y " : "") + "Hacienda. Es la cifra que te quedaría en la mano." });
  return filas;
}
function viejasLista(uc) {
  var viejas = [];
  filasVisibles(S, uc).forEach(function (r) {
    if (cuentaYahoo(S, r.pos) || (r.pos.cada && r.pos.cada !== "mes")) return;
    var u = ultimaActualizacion(S, r.pos.id);
    if (u && diasEntre(u, hoyISO()) > Math.max(40, S.settings.avisoDias || 35)) viejas.push({ p: r.pos, u: u, v: r.val });
  });
  return viejas.sort(function (a, b) { return b.v - a.v; });
}
function hojaSale() {
  var d = datosSale(S); if (!d) return;
  var filas = filasSale(d), tope = Math.max(d.val, 1), antes = vistoAntes("saleCifra"), firma = d.val + "|" + d.neto + "|" + d.hacienda + "|" + d.comision;
  var nuevo = esNuevo("sale", firma), previo = antes && antes.o === S.createdAt ? antes.v : null;
  anotarVisto("saleCifra", { o: S.createdAt, v: d.neto });
  var base0 = typeof _cp !== "undefined" && _cp && _cp.base && _cp.base.val != null ? cambiosDesde(S, _cp.base) : null, visita = base0 ? d.val - base0.antes : 0;
  /* C10 · Cuánto ha cambiado cada línea desde tu última visita */
  var cambioLinea = function (f) { if (!base0) return 0; if (f.id === "vale") return visita; if (f.id === "tuyo") return base0.netoAhora - base0.netoAntes; return f.clase === "sl-hac" && d.reglas.length === 1 ? -(base0.hacAhora - base0.hacAntes) : 0; };
  if (Math.abs(base0 ? base0.netoAhora - d.neto : 0) > 200) base0 = base0 && Object.assign({}, base0, { netoAntes: base0.netoAhora });
  var cuerpo = '<p class="sl-cab">Si hoy lo vendieras todo, serían tuyos</p><div class="cifra-grande sl-total" id="slTotal">' + cifraPartida(d.neto) + "</div>" +
    arena("separa", { partes: [[16, d.neto], [17, d.hacienda || 0], [15, d.comision || 0]] }, { k: "sale", principal: true, clase: "ar-separa" }) +
    '<div class="sl-filas' + (nuevo ? " sl-nuevo" : "") + '">' + filas.map(function (f, k) {
      var izq = Math.max(0, f.de) / tope * 100, ancho = Math.max(0.8, (f.a - f.de) / tope * 100);
      var cl = cambioLinea(f), etiqueta = cl ? '<span class="sl-tag ' + sgn(cl) + '">' + eurS(cl, 2) + " desde tu última visita</span>" : "";
      return '<button type="button" class="sl-fila ' + f.clase + '" style="--k:' + k + '" data-h="sl:' + f.id + '" aria-expanded="false">' +
        '<span class="sl-txt"><span>' + esc(f.nombre) + '</span><b class="num">' + (f.id === "vale" || f.id === "tuyo" ? eur(f.cent, 2) : "−" + eur(-f.cent, 2)) + "</b></span>" + etiqueta +
        '<span class="sl-pista"><i style="left:' + Math.min(izq, 99.2).toFixed(2) + "%;width:" + Math.min(ancho, 100 - Math.min(izq, 99.2)).toFixed(2) + '%"></i></span>' +
        '<span class="sl-abre"><span><span class="sl-porque">' + esc(f.porque) + "</span></span></span></button>";
    }).join("") + "</div>";
  var viejas = viejasLista(estadoAlDia(S));
  cuerpo += '<div class="sl-nose"><span class="k">Lo que no sé</span>' +
    viejas.slice(0, 2).map(function (x) { return "<p>" + esc(x.p.name) + " es del " + fechaCorta(x.u) + ". Uso esa cifra hasta que me des otra.</p>"; }).join("") +
    "<p>Es una estimación: no conozco tu declaración completa.</p></div>";
  abrirHoja("De dónde sale", cuerpo, {
    alAccion: function (a, b) {
      if (a.indexOf("sl:") !== 0 || !b) return;
      var abre = b.getAttribute("aria-expanded") !== "true";
      $("#hoja").querySelectorAll(".sl-fila").forEach(function (x) { x.setAttribute("aria-expanded", "false"); });
      b.setAttribute("aria-expanded", String(abre));
    }
  });
  if (nuevo && previo != null && previo !== d.neto && !incognito()) {
    var el = $("#slTotal"); el.innerHTML = cifraPartida(previo);
    setTimeout(function () { if (document.body.contains(el)) rodarCifra(el, previo, d.neto); }, 120 + filas.length * 110);
  }
}

/* ---------- Tu camino ---------- */
var CM_W = 340, CM_H = 230;
function datosCamino() {
  var serie = caminoSerie(S); if (serie.length < 2) return null;
  var m = metaPrincipal(S), meta = null;
  if (m && ((m.o.fuente || {}).tipo || "total") === "total" && m.o.cuenta !== "aportado") {
    var lleg = llegadaA(m.p.falta, m.p.media || 0);
    meta = { titulo: m.o.titulo, valor: m.p.meta, media: m.p.media || 0, llegada: lleg };
  }
  return { serie: serie, meta: meta };
}
function dibujoCamino(d, ver) {
  var s = d.serie, meta = d.meta, fin = Date.parse(s[s.length - 1].d), ini = Date.parse(s[0].d);
  var verMeta = !!meta && ver.meta !== false;
  /* La proyección ocupa como mucho un tercio del ancho: si la meta queda más lejos, la línea apunta hacia ella. */
  var finProy = verMeta && meta.llegada ? Math.min(Date.parse(meta.llegada.fecha), fin + (fin - ini) * 0.5) : fin;
  if (finProy < fin) finProy = fin;
  var vals = s.map(function (p) { return p.val; });
  if (ver.puesto !== false) vals = vals.concat(s.map(function (p) { return p.puesto; }));
  if (ver.neto !== false) vals = vals.concat(s.map(function (p) { return p.neto; }));
  if (verMeta) vals.push(meta.valor);
  var max = Math.max.apply(null, vals), min = Math.min.apply(null, vals);
  if (max === min) { max += 100; min -= 100; }
  var mar = (max - min) * 0.08; max += mar; min = Math.max(0, min - mar);
  var X = function (t) { return 4 + (t - ini) / ((finProy - ini) || 1) * (CM_W - 8); }, Y = function (v) { return 8 + (1 - (v - min) / (max - min)) * (CM_H - 16); };
  var camino = function (campo) { return s.map(function (p, i) { return (i ? "L" : "M") + X(Date.parse(p.d)).toFixed(1) + " " + Y(p[campo]).toFixed(1); }).join(""); };
  var svg = "";
  if (verMeta) svg += '<line class="cm-meta" x1="0" x2="' + CM_W + '" y1="' + Y(meta.valor).toFixed(1) + '" y2="' + Y(meta.valor).toFixed(1) + '"/>';
  if (ver.puesto !== false) svg += '<path class="cm-puesto lin-puso" d="' + camino("puesto") + '"/>';
  var P = s.map(function (p) { return [X(Date.parse(p.d)), Y(p.val), Y(ver.puesto === false ? min : p.puesto)]; });
  svg += trazoSolido(P, ver.nueva || 0, "cm-vale");
  /* 2.28 · La mayor caída, marcada sobre la propia línea, y el punto en que se recuperó */
  if (ver.caida) {
    var Q = P.slice(ver.caida.a, ver.caida.b + 1), medio = (Q[0][0] + Q[Q.length - 1][0]) / 2, izq = medio > CM_W * .62, vu = ver.caida.v != null && P[ver.caida.v];
    svg += '<path class="cm-peor" d="' + Q.map(function (q, i) { return (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1); }).join("") + '"/><text class="cm-peor-t" x="' + (medio + (izq ? -7 : 7)).toFixed(1) + '" y="' + Math.max(12, Math.min.apply(null, Q.map(function (q) { return q[1]; })) - 32).toFixed(1) + '" text-anchor="' + (izq ? "end" : "start") + '">mayor caída</text>' + (vu ? '<circle class="cm-vuelve" cx="' + vu[0].toFixed(1) + '" cy="' + vu[1].toFixed(1) + '" r="4.5"/>' : "");
  }
  if (ver.neto !== false) svg += '<path class="cm-neto cm-traza" pathLength="1" d="' + camino("neto") + '"/>';
  if (verMeta && meta.llegada && finProy > fin) {
    var ult = s[s.length - 1].val, total = Date.parse(meta.llegada.fecha) - fin, frac = total > 0 ? (finProy - fin) / total : 1;
    svg += '<path class="cm-proy" d="M' + X(fin).toFixed(1) + " " + Y(ult).toFixed(1) + "L" + X(finProy).toFixed(1) + " " + Y(ult + (meta.valor - ult) * frac).toFixed(1) + '"/>';
  }
  svg += '<g class="cm-cursor"><line x1="0" x2="0" y1="0" y2="' + CM_H + '"/><circle r="5" cx="0" cy="0"/></g>';
  return { svg: svg, arena: { p: P.map(function (q) { return [q[0] / CM_W, q[1] / CM_H, ver.puesto === false ? q[1] / CM_H : q[2] / CM_H]; }), vibra: 1 }, puntos: s.map(function (p) { return { x: X(Date.parse(p.d)), y: Y(p.val) }; }), finProy: finProy };
}
/* C9 · Qué hay de nuevo desde la última foto */
function fraseLoNuevo() {
  var cs = cortesOrdenados(S), uc = estadoAlDia(S), a = uc && uc.provisional ? cs[cs.length - 1] : cs[cs.length - 2], b = uc && uc.provisional ? uc : cs[cs.length - 1]; if (!a || !b || a === b) return "";
  var c = cambioEntre(S, a, b); if (!c.total && !c.tuyo) return "";
  return '<p class="cm-nuevo"><b>Lo nuevo:</b> <span class="num ' + sgn(c.total) + '">' + eurS(c.total) + "</span> desde la foto de " + MESES[fechaDe(a.date).getMonth()] + (c.tuyo && c.mercado ? ": " + eurS(c.tuyo) + " tuyos y " + eurS(c.mercado) + " del mercado" : c.mercado ? ", todo del mercado" : ", todo tuyo") + ".</p>";
}
function fraseCamino(d) {
  var s = d.serie, a = s[0], b = s[s.length - 1], cambio = b.val - a.val, puesto = b.puesto - a.puesto, merc = cambio - puesto;
  var por = cambio >= 0 ? (puesto <= 0 ? "gracias al mercado" : merc > puesto ? "y el mercado ha puesto más que tú" : "sobre todo por lo que has puesto")
    : (merc < 0 && merc <= puesto ? "sobre todo por el mercado" : "sobre todo por dinero que ha salido");
  return "Desde " + mesAnio(a.d) + (cambio >= 0 ? " has subido " : " has bajado ") + eur(Math.abs(cambio)) + ", " + por + ".";
}
/* La mayor caída, con su sitio en la línea. Menos de un 0,5 % no es una caída que contar. */
function caidaCamino(s) {
  var m = mayorCaida(serie(S, { desde: s[0].d }).puntos); if (!m || m.pct > -.5) return null;
  var en = function (f) { for (var i = 0; i < s.length; i++) if (s[i].d >= f) return i; return s.length - 1; }, a = en(m.pico), b = en(m.valle); return b > a ? { m: m, a: a, b: b, v: m.vuelve ? en(m.vuelve) : null } : null;
}
function fraseCaida(m) {
  var me = function (n) { return n + (n === 1 ? " mes" : " meses"); };
  return 'Tu mayor caída, sin contar lo que metes: <b class="num">' + pctSigno(m.pct) + "</b>, de " + mesAnioL(m.pico) + " a " + mesAnioL(m.valle) + ". " + (m.vuelve ? "Tardó " + me(m.meses) + " en recuperarse (" + mesAnioL(m.vuelve) + ")." : "Lleva " + me(m.meses) + " sin recuperarse: falta un " + pct(m.falta) + ".");
}
function hojaCamino() {
  var d = datosCamino();
  if (!d) return abrirHoja("Tu camino", '<p class="quiet">Con dos fotos del mes verás aquí el recorrido: lo aportado, lo que hizo el mercado y lo que sería tuyo.</p>', {});
  ui.cm = ui.cm || {};
  var s = d.serie, ult = s.length - 1, mc = caidaCamino(s), firma = s[ult].d + "|" + s[ult].val + "|" + s.length;
  var nuevo = esNuevo("camino", firma);
  var pie = "";
  if (d.meta) pie = d.meta.llegada ? "Meta «" + d.meta.titulo + "»: a tu ritmo (" + eur(d.meta.media) + " al mes, sin contar mercado) llegas en " + mesAnio(d.meta.llegada.fecha) + "." : "Meta «" + d.meta.titulo + "»: con lo que has puesto estos meses no puedo calcular cuándo llegas.";
  var chip = function (k, t) { return '<button type="button" class="chip cm-chip cm-chip-' + k + (ui.cm[k] === false ? "" : " on") + '" data-h="cm:' + k + '" aria-pressed="' + (ui.cm[k] !== false) + '">' + t + "</button>"; };
  var cuerpo = '<p class="conclusion">' + esc(fraseCamino(d)) + "</p>" + (nuevo ? fraseLoNuevo() : "") +
    '<div class="cm-cab"><b class="num" id="cmVale"></b><span id="cmMes"></span></div>' +
    '<div class="cm-tres"><div><span class="k">Aportado</span><b class="num" id="cmPuesto"></b></div><div><span class="k">Del mercado</span><b class="num" id="cmMerc"></b></div><div><span class="k">Tuyo tras Hacienda</span><b class="num" id="cmNeto"></b></div></div>' +
    '<div class="cm-graf"><div id="cmArena"></div><svg id="cmSvg" viewBox="0 0 ' + CM_W + " " + CM_H + '" width="100%" role="img" aria-label="Tu patrimonio desde ' + esc(mesAnio(s[0].d)) + ". Desliza el dedo para leer cada foto.\"></svg></div>" +
    '<div class="cm-ejes"><span>' + mesAnio(s[0].d) + '</span><span id="cmFin"></span></div>' +
    '<div class="chips cm-chips">' + chip("puesto", "Aportado") + chip("neto", "Tuyo") + (d.meta ? chip("meta", "Meta") : "") + '<button type="button" class="textlink cm-otra" data-h="cm:otra">↻ Ver otra vez</button></div>' +
    (mc ? '<p class="tiny">' + fraseCaida(mc.m) + "</p>" : "") +
    (pie ? '<p class="tiny">' + esc(pie) + "</p>" : "");
  var dib;
  var leer = function (i) {
    var p = s[i]; $("#cmVale").textContent = eur(p.val, 2); $("#cmMes").textContent = i === ult ? "hoy" : fechaCorta(p.d);
    $("#cmPuesto").textContent = eur(p.puesto); var m = p.val - p.puesto; var em = $("#cmMerc"); em.textContent = eurS(m); em.className = "num " + sgn(m);
    $("#cmNeto").textContent = eur(p.neto);
    var c = $("#cmSvg").querySelector(".cm-cursor"); c.setAttribute("transform", "translate(" + dib.puntos[i].x.toFixed(1) + ",0)"); c.querySelector("circle").setAttribute("cy", dib.puntos[i].y.toFixed(1));
  };
  var pintarG = function (animar, nueva) {
    dib = dibujoCamino(d, { puesto: ui.cm.puesto, neto: ui.cm.neto, meta: ui.cm.meta, nueva: nueva, caida: mc }); $("#cmArena").innerHTML = arena("capas", dib.arena, { k: "camino", principal: true, clase: "ar-todo" }); ARENA.pintar(); var svg = $("#cmSvg"); svg.innerHTML = dib.svg;
    svg.classList.toggle("cm-anima", !!animar);
    $("#cmFin").textContent = dib.finProy > Date.parse(s[ult].d) ? mesAnio(hoyISO(new Date(dib.finProy))) : "hoy";
    leer(ult);
  };
  abrirHoja("Tu camino", cuerpo, {
    alAccion: function (a) {
      if (a.indexOf("cm:") !== 0) return;
      var k = a.slice(3);
      if (k === "otra") return pintarG(!quieto(), quieto() ? 0 : 1);
      ui.cm[k] = ui.cm[k] === false;
      var b = $("#hoja").querySelector(".cm-chip-" + k); b.classList.toggle("on", ui.cm[k] !== false); b.setAttribute("aria-pressed", String(ui.cm[k] !== false));
      pintarG(false);
    }
  });
  pintarG(nuevo, lineaNueva("camino", s.map(function (p) { return { d: p.d, v: p.val }; })));
  var svg = $("#cmSvg");
  var mover = function (e) {
    var r = svg.getBoundingClientRect(); if (!r.width) return;
    var x = (e.clientX - r.left) / r.width * CM_W, i = 0;
    var antes = i; dib.puntos.forEach(function (p, k) { if (Math.abs(p.x - x) < Math.abs(dib.puntos[i].x - x)) i = k; });
    ARENA.pulso(.12); leer(i);
  };
  svg.addEventListener("pointerdown", mover); svg.addEventListener("pointermove", function (e) { if (e.pointerType !== "mouse" || e.buttons) mover(e); });
}

/* ---------- Pregúntale ---------- */
function preguntasHay() {
  var l = [], d = datosSale(S); if (!d) return l;
  l.push({ id: "mio", q: "¿Cuánto es mío?", r: function () {
    var barras = [["Vale hoy", eur(d.val), d.val, "pr-vale"]];
    if (d.hacienda) barras.push(["Hacienda", "−" + eur(d.hacienda), d.hacienda, "pr-hac"]);
    if (d.comision) barras.push(["Comisiones de venta", "−" + eur(d.comision, 2), d.comision, "pr-com"]);
    barras.push(["Tuyo", eur(d.neto), d.neto, "pr-tuyo"]);
    return { entradilla: "Si lo vendieras todo hoy, después de " + (d.comision ? "comisiones y " : "") + "Hacienda:", grande: eur(d.neto, 2), barras: barras, pie: "Cifra estimada con la regla de cada ficha.", ir: ["sale", "Ver de dónde sale"] };
  } });
  var dia1 = hoyISO().slice(0, 8) + "01", cs = cortesOrdenados(S), ref = cs.filter(function (c) { return c.date < dia1; }).pop() || (cs.length > 1 ? cs[0] : null);
  /* Si la foto de referencia es la última y desde entonces no ha pasado nada, se compara con la anterior: así hay algo que contar. */
  if (ref && cs.indexOf(ref) === cs.length - 1 && cs.length > 1 && !partesCambio(cambiosDesde(S, huellaFoto(S, ref))).length) ref = cs[cs.length - 2];
  if (ref) l.push({ id: "cambio", q: "¿Qué ha cambiado desde la foto de " + MESES[fechaDe(ref.date).getMonth()] + "?", r: function () {
    var r = cambiosDesde(S, huellaFoto(S, ref)), partes = partesCambio(r);
    var barras = partes.map(function (p) { return [p.nombre, eurS(p.cent, 2), Math.abs(p.cent), "pr-" + claseParte(p)]; });
    var pie = "";
    if (r.total > 0 && r.mercado > 0 && r.mercado <= r.total) pie = "El mercado hizo " + Math.round(r.mercado / r.total * 10) + " de cada 10 euros de la subida.";
    else if (r.mercado < 0) pie = "El mercado te quitó " + eur(-r.mercado) + " en este tramo.";
    else if (!partes.length) pie = "Desde esa foto no ha cambiado nada.";
    return { entradilla: "Desde la foto del " + fecha(ref.date) + " tu patrimonio " + (r.total >= 0 ? "sube:" : "baja:"), grande: eurS(r.total, 2), barras: barras, pie: pie };
  } });
  var m = metaPrincipal(S);
  if (m) {
    var media = m.p.media || 0, lleg = llegadaA(m.p.falta, media), nombre = m.o.titulo;
    l.push({ id: "meta", q: "¿Cuándo llego a «" + nombre + "»?", r: function () {
      return { entradilla: "Meta: " + eur(m.p.meta) + " (" + fuenteTexto(m.o) + (lleg ? "). Poniendo " + eur(media) + " al mes, llegas en:" : ")."),
        grande: lleg ? mesAnio(lleg.fecha) : "Aún no lo sé", barras: [["Ya tienes", eur(m.p.actual), m.p.actual, "pr-meta"], ["Te falta", eur(m.p.falta), m.p.falta, "pr-falta"]],
        pie: lleg ? "Es tu media de los últimos 6 meses. No cuento lo que haga el mercado: puede adelantarlo o retrasarlo." : "En los últimos 6 meses no ha entrado dinero hacia esta meta, así que no puedo calcular una fecha." };
    } });
    var mas = llegadaA(m.p.falta, media + 10000);
    if (mas) l.push({ id: "mas", q: "¿Y con 100 € más al mes?", r: function () {
      var barras = lleg ? [["Con " + eur(media) + " al mes", lleg.meses + (lleg.meses === 1 ? " mes" : " meses"), lleg.meses, "pr-falta"]] : [];
      barras.push(["Con " + eur(media + 10000) + " al mes", mas.meses + (mas.meses === 1 ? " mes" : " meses"), mas.meses, "pr-meta"]);
      var ahorro = lleg ? lleg.meses - mas.meses : 0;
      return { entradilla: "Poniendo " + eur(media + 10000) + " al mes para «" + nombre + "», llegas en:", grande: mesAnio(mas.fecha), barras: barras,
        pie: (ahorro > 0 ? ahorro + (ahorro === 1 ? " mes" : " meses") + " antes. " : "") + "Es una simulación: no cambia nada de lo tuyo." };
    } });
  }
  l.push({ id: "vida", q: "¿Cuánto aguanto sin ingresos?", r: function () {
    var v = mesesDeVida(S);
    if (!v || v.meses == null) return { entradilla: "Para esto necesito un número tuyo: cuánto gastas al mes.", grande: "Sin dato", barras: [], pie: "", ir: ["vida", "Decir mi gasto mensual"] };
    return { entradilla: "Vendiéndolo todo y gastando " + eur(v.gasto) + " al mes:", grande: v.meses + (v.meses === 1 ? " mes" : " meses"),
      barras: [["Solo con el dinero parado", v.mesesParado + (v.mesesParado === 1 ? " mes" : " meses"), v.mesesParado, "pr-meta"], ["Vendiendo también lo invertido", v.meses + (v.meses === 1 ? " mes" : " meses"), v.meses, "pr-tuyo"]],
      pie: v.pension ? "No cuento el plan de pensiones." : "Ya restadas comisiones y Hacienda, de forma estimada.", ir: ["vida", "Cambiar mi gasto"] };
  } });
  return l;
}
function respuestaHTML(q, animar) {
  var r = q.r(), max = Math.max.apply(null, r.barras.map(function (b) { return Math.abs(b[2]); }).concat([1]));
  return '<div class="pr-resp' + (animar ? " pr-nueva" : "") + '"><p class="pr-ent">' + esc(r.entradilla) + '</p><div class="pr-grande num">' + esc(r.grande) + "</div>" +
    r.barras.map(function (b, k) {
      return '<div class="pr-barra ' + b[3] + '" style="--k:' + k + '"><div><span>' + esc(b[0]) + '</span><b class="num">' + esc(b[1]) + '</b></div><span class="pr-pista"><i style="width:' + Math.max(1.5, Math.abs(b[2]) / max * 100).toFixed(1) + '%"></i></span></div>';
    }).join("") + (r.pie ? '<p class="tiny">' + esc(r.pie) + "</p>" : "") +
    (r.ir ? '<button type="button" class="textlink" data-h="ir:' + r.ir[0] + '">' + r.ir[1] + " ›</button>" : "") + "</div>";
}
function hojaPreguntale() {
  var l = preguntasHay(); if (!l.length) return;
  var sel = l.filter(function (x) { return x.id === ui.pregunta; })[0] || l[0], vistas = {};
  var animar = esNuevo("pregunta:" + sel.id, JSON.stringify(sel.r())); vistas[sel.id] = 1;
  var cuerpo = '<div class="pr-preguntas">' + l.map(function (q) { return '<button type="button" class="chip' + (q.id === sel.id ? " on" : "") + '" data-h="pr:' + q.id + '" aria-pressed="' + (q.id === sel.id) + '">' + esc(q.q) + "</button>"; }).join("") + "</div>" +
    '<div id="prResp" aria-live="polite">' + respuestaHTML(sel, animar) + "</div>" +
    '<p class="tiny pr-nota">Respondo con tus cifras, dentro del móvil. No opino sobre qué comprar o vender.</p>';
  abrirHoja("Pregúntale", cuerpo, {
    alAccion: function (a) {
      if (irDeHoja(a) || a.indexOf("pr:") !== 0) return;
      var q = l.filter(function (x) { return x.id === a.slice(3); })[0]; if (!q || q.id === sel.id) return;
      sel = q; ui.pregunta = q.id;
      $("#hoja").querySelectorAll(".pr-preguntas .chip").forEach(function (c) { var on = c.dataset.h === a; c.classList.toggle("on", on); c.setAttribute("aria-pressed", String(on)); });
      var an = esNuevo("pregunta:" + q.id, JSON.stringify(q.r())) && !vistas[q.id]; vistas[q.id] = 1;
      $("#prResp").innerHTML = respuestaHTML(q, an);
    }
  });
}

/* ---------- La foto ya preparada ---------- */
function preparadaHTML(autos, quedan) {
  if (!autos.length) return "";
  var t = "Ya tienes " + autos.length + (autos.length === 1 ? " hecha" : " hechas") + (quedan ? " · te " + (quedan === 1 ? "queda 1" : "quedan " + quedan) : "");
  return '<details class="fm-hechas"><summary><span class="fm-hechas-ok" aria-hidden="true">✓</span><span>' + t + '</span></summary><div class="fm-hechas-lista">' +
    autos.map(function (x) { return '<div><span>' + esc(x.r.pos.name) + '</span><span class="num">' + dinero(x.a.nat, x.r.pos.currency || base(), 2) + "</span></div>"; }).join("") +
    '<p class="tiny">Participaciones × último precio de Yahoo.</p></div></details>';
}

/* Acciones: se suman a ACC en flujos.js junto con ACC_EXTRA. */
ACC_EXTRA.sale = function () { hojaSale(); };
ACC_EXTRA.camino = function () { hojaCamino(); };
ACC_EXTRA.preguntale = function () { hojaPreguntale(); };

/* ---------- Cada gráfico con su conclusión encima (sin repetir las cifras que ya enseña) ---------- */
function fraseEvolucion(c) {
  if (!c) return "";
  if (!c.total) return "En este tramo te quedas igual.";
  var sube = c.total > 0;
  if (sube) return c.mercado <= 0 ? "Subes por lo que has puesto" + (c.mercado < 0 ? ", que compensa lo que quitó el mercado." : ".") : c.mercado > c.tuyo ? "Subes, y el mercado pone más que tú." : "Subes, sobre todo por lo que has puesto.";
  return c.mercado < 0 && c.mercado <= c.tuyo ? "Bajas, sobre todo por el mercado." : c.tuyo < 0 ? "Bajas, sobre todo por el dinero que ha salido." : "Bajas, sobre todo por la divisa.";
}
function frasePeso(grupos) {
  var l = grupos.filter(function (g) { return g.val > 0; }).sort(function (a, b) { return b.val - a.val; });
  if (!l.length) return "";
  if (l.length === 1) return "Todo está en " + l[0].grupo.nombre + ".";
  return (l[0].peso >= 50 ? "Más de la mitad está en " : "Lo que más pesa es ") + l[0].grupo.nombre + ".";
}
function fraseTuyoMercado(t) {
  var ben = t.val - t.inv;
  if (t.val <= 0) return "";
  if (ben < 0) return "Hoy tienes menos de lo aportado.";
  var diez = Math.round(ben / t.val * 10);
  return diez < 1 ? "Casi todo lo que tienes lo has puesto tú." : "De cada 10 euros que tienes, " + (diez === 1 ? "1 lo ha" : diez + " los ha") + " puesto el mercado.";
}
