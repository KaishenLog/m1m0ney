/* =========================================================================
   2.22 · Portadas dibujadas con arena: Patrimonio, Objetivos e Imagine
   Una tarjeta = una idea y un dibujo suyo, que ninguna otra pestaña repite. Tocarla abre su página.
   ========================================================================= */
function tarjetaArena(accion, t, x, vivo, dibujo, op) {
  op = op || {};
  return '<section class="pag-carta panel ar-carta"><button type="button" class="pag-abrir" data-a="' + accion + '"><span class="txt"><strong>' + esc(t) + "</strong><small>" + esc(x) + '</small></span><span class="ar-vivo">' + vivo + "</span>" + dibujo + (op.dentro || "") + "</button></section>";
}
/* De dónde sale el dinero: [[color de la familia, céntimos], …], de mayor a menor */
function partesFamilia(uc, vale) {
  var m = {}, l = [];
  if (uc) filasVisibles(S, uc).forEach(function (r) { if (!(r.val > 0) || (vale && !vale(r.pos))) return; var f = familiaDe(S, r.pos), k = f ? f.id : "_"; if (!m[k]) l.push(m[k] = [f ? (f.color || 0) % 13 : 0, 0]); m[k][1] += r.val; });
  l.sort(function (a, b) { return b[1] - a[1]; }); return l.length ? l : [[14, 1]];
}
function colorFam(p) { var f = familiaDe(S, p); return f ? (f.color || 0) % 13 : 0; }

/* 2.23 · La arena acompaña lo que se deshace, se archiva o se convierte: va de donde estaba a donde queda */
function arenaDe(que) {
  setTimeout(function () { var a = { x: window.innerWidth / 2, y: window.innerHeight * .55 }, app = desplazador(), r = app.getBoundingClientRect(), de = { x: a.x - r.left, y: a.y - r.top + app.scrollTop };
    var cifra = document.querySelector("#cifra, .cab-cifra, .cielo .cifra-grande"), bar = document.querySelector('#tabbar [data-a="tab:' + (que === "convertir" ? "objetivos" : "imagine") + '"]');
    if (que === "entro") { if (cifra) ARENA.chorro({ x: de.x, y: app.scrollTop - 20 }, cifra, 16, 16); return; } if (que === "salio") { if (cifra) ARENA.chorro(cifra, { x: de.x, y: app.scrollTop + r.height * .7 }, 15, 15); return; } if (que === "movi") { if (cifra) ARENA.chorro({ x: 30, y: de.y - r.height * .2 }, { x: r.width - 30, y: de.y - r.height * .2 }, 14, 14, { lado: 0.01, alto: 46 }); return; }
    if (que === "deshacer") { if (cifra) ARENA.chorro(cifra, de, 14, 14); } else if (bar) ARENA.chorro(de, bar, 14, que === "convertir" ? 16 : 13); }, 420);
}

/* ---------- Patrimonio ---------- */
function portadaPatrimonio(uc) {
  var t = totales(S, uc), ben = t.val - t.inv, filas = filasVisibles(S, uc).filter(function (r) { return r.val > 0; }).sort(function (a, b) { return b.val - a.val; }), n = filasVisibles(S, uc).length;
  var alto = (filas[0] || { val: 1 }).val, tir = tirAnual(S), m = S.movimientos.length;
  return '<div class="pag-portada">' +
    tarjetaArena("sub:resumen", "Resumen", "Cuánto es tuyo y dónde está.", '<b class="num ' + sgn(ben) + '">' + eurS(ben) + "</b> del mercado", arena("aro", { partes: partesFamilia(uc) }, { k: "aro", principal: true, clase: "ar-der" })) +
    tarjetaArena("sub:posiciones", "Posiciones", "Cada sitio donde tienes dinero.", plural(n, "posición", "posiciones"), arena("columnas", { c: filas.slice(0, 7).map(function (r) { return [[colorFam(r.pos), Math.max(.03, r.val / alto)]]; }) }, { k: "pos", clase: "ar-der" })) +
    tarjetaArena("sub:movimientos", "Historial", "Lo que entra, sale y se mueve.", m ? plural(m, "movimiento", "movimientos") : "Aún nada apuntado", arena("rios", {}, { k: "rios", clase: "ar-der" })) +
    tarjetaArena("sub:analisis", "Laboratorio", "Para mirar a fondo y hacer cuentas.", tir == null ? "Faltan fotos" : '<b class="num ' + sgn(tir) + '">' + pctSigno(tir) + "</b> al año", arena("curva", {}, { k: "curva", clase: "ar-der" })) + "</div>";
}

/* ---------- Objetivos ---------- */
var PAG_OBJ = { dinero: ["Con dinero", "Cuánto te falta"], vida: ["De vida", "Paso a paso"], cielo: ["Tu cielo", "Lo que ya lograste"], tablero: ["Tablero", "Tu tablero"] };
function objDe(clase) { return S.objetivos.filter(function (o) { return (o.clase === "vida") === (clase === "vida") && (!o.logrado || o.repite); }); }
function objLogrados() { return S.objetivos.filter(function (o) { return o.logrado && !o.repite; }).sort(function (a, b) { return a.logrado.fecha < b.logrado.fecha ? -1 : 1; }); }
/* Las metas con tarro: las que tienen un final */
function metasTarro() { return objetivosEnFoco(99).filter(function (o) { return o.clase !== "vida" && !o.repite && o.meta > 0; }); }
function partesMeta(o) { var uc = estadoAlDia(S); if ((o.fuente || {}).tipo === "manual") return [[14, 1]]; return partesFamilia(uc, function (p) { return enFuente(S, o, p); }); }
function pasosDe(o) { var n = (o.pasos || []).length; return o.repite ? { n: 1, h: progresoObjetivo(S, o).pct >= 100 ? 1 : 0 } : { n: n, h: (o.pasos || []).filter(function (x) { return x.hecho; }).length }; }
/* El cielo: las perlas suben y bajan por orden de fecha, siempre dentro del hueco */
function puntosCielo(n) { var l = []; for (var i = 0; i < n; i++) { var f = n === 1 ? .5 : i / (n - 1); l.push([.09 + f * .82, n === 1 ? .5 : cl01(.72 - f * .34 + (i % 2 ? -.22 : .1))]); } return l; }
function cl01(x) { return Math.max(.12, Math.min(.88, x)); }
function cuandoLlega(p) { return p.llegada ? "A tu ritmo, " + mesAnioL(p.llegada) : p.limite ? "Para " + mesAnioL(p.limite) : ""; }

VISTAS.objetivos = function () {
  if (!PAG_OBJ[ui.subObj]) ui.subObj = "portada";
  var vacia = !S.objetivos.length && !S.lienzo.length, s = vacia ? "portada" : ui.subObj;
  if (vacia) return { cielo: '<div class="k">Objetivos</div><div class="cielo-titulo">¿Cuánto me falta?</div>', html: vacioObjetivos() };
  if (s === "cielo") return { cielo: cabeceraPagina("subObj:portada", "Objetivos", PAG_OBJ.cielo[1]), html: vistaProgreso() };
  if (s === "tablero") return { cielo: cabeceraPagina("subObj:portada", "Objetivos", PAG_OBJ.tablero[1]) + '<div class="obj-cab"><button type="button" class="chip' + (ui.editarTablero ? " on" : "") + '" data-a="editarTablero">' + (ui.editarTablero ? "Listo" : "Editar") + "</button></div>", html: vistaLienzo(), despues: montarLienzo, lienzo: true, sinFab: true };
  if (s === "dinero") return { cielo: cabeceraPagina("subObj:portada", "Objetivos", PAG_OBJ.dinero[1], "El tarro lleno es la meta. Los colores dicen de dónde sale el dinero."), html: paginaDinero() };
  if (s === "vida") return { cielo: cabeceraPagina("subObj:portada", "Objetivos", PAG_OBJ.vida[1], "Verde, hecho. Ámbar, lo siguiente."), html: paginaVida() };
  var metas = metasTarro(), m = metas[0], p = m && progresoObjetivo(S, m), din = objDe("dinero"), vid = objDe("vida").filter(function (o) { return !o.pausa; }), logr = objLogrados();
  var tot = vid.reduce(function (a, o) { var q = pasosDe(o); a.n += q.n; a.h += q.h; return a; }, { n: 0, h: 0 }), v1 = vid.filter(function (o) { return pasosDe(o).n > 1; })[0], q1 = v1 ? pasosDe(v1) : { n: 5, h: Math.round(5 * tot.h / (tot.n || 1)) };
  var fotos = S.objetivos.filter(function (o) { return (!o.logrado || o.repite) && (o.fotos || [])[0]; }).slice(0, 2).map(function (o) { return o.fotos[0]; });
  var cielo = '<div class="k">Objetivos · ¿cuánto me falta?</div>' + (m ? '<div class="cifra-grande cab-cifra">' + cifraONada(eur(p.falta)) + '</div><p class="frase cab-frase">Te faltan para «' + esc(tituloVisible(m.titulo)) + "»" + (cuandoLlega(p) ? ". " + cuandoLlega(p) : "") + "</p>" : '<div class="cielo-titulo">Lo que quieres conseguir</div>');
  var h = '<div class="pag-portada">' +
    tarjetaArena("subObj:dinero", "Con dinero", "Cuánto llevas y cuándo llegas.", din.length ? plural(din.length, "en marcha", "en marcha") : "Pon la primera meta", arena("tarro", { partes: m ? partesMeta(m) : [[14, 1]], pct: m ? p.pct / 100 : .3 }, { k: "tarro", principal: true, clase: "ar-der ar-tarro" }), { dentro: m ? '<span class="ar-num num">' + Math.floor(p.pct) + " %</span>" : "" }) +
    tarjetaArena("subObj:vida", "De vida", "Lo que no se compra, paso a paso.", vid.length ? '<b class="num pos">' + tot.h + "</b> de " + tot.n + " pasos" : "Un viaje, un título, un hábito", arena("pasos", { n: q1.n, h: q1.h, sube: 1 }, { k: "vida0", clase: "ar-der" })) +
    tarjetaArena("subObj:cielo", "Tu cielo", logr.length ? "Lo que ya lograste, unido." : "Cada logro será una perla aquí.", logr.length ? plural(logr.length, "logro", "logros") : "Aún sin perlas", arena("cielo", { p: puntosCielo(Math.max(1, Math.min(9, logr.length))), r: 9, ult: 1 }, { k: "cielo0", clase: "ar-der" })) +
    tarjetaArena("subObj:tablero", "Tablero", "Tus metas en fotos, notas y dibujos.", plural(S.objetivos.filter(function (o) { return !o.logrado || o.repite; }).length + S.lienzo.length, "pieza", "piezas"), arena("marcos", {}, { k: "marcos", clase: "ar-der" }), { dentro: '<span class="ar-der ar-fotos" aria-hidden="true">' + [0, 1].map(function (i) { return "<i>" + (fotos[i] ? "<img" + fotoSrcAttr(fotos[i]) + ' alt="">' : "") + "</i>"; }).join("") + "</span>" }) + "</div>";
  return { cielo: cielo, html: h + ritualHTML() + '<button class="btn ancho" data-a="nuevoObj" style="margin-top:14px">' + icono("mas", 18) + "Nuevo objetivo</button>" };
};
function porPlazo(l) {
  var hoy = hoyISO(), en12 = hoyISO(new Date(fechaDe(hoy).getFullYear() + 1, fechaDe(hoy).getMonth(), fechaDe(hoy).getDate())), G = { anio: [], luego: [], sin: [], pausa: [] };
  l.forEach(function (o) { if (o.pausa) return G.pausa.push(o); var z = fechaLimite(o); (o.repite || (z && z <= en12) ? G.anio : z ? G.luego : G.sin).push(o); });
  return [["anio", "Este año"], ["luego", "Más adelante"], ["sin", "Sin plazo"], ["pausa", "En pausa"]].map(function (g) { return G[g[0]].length ? bloque(g[1], '<div class="panel lista">' + G[g[0]].map(filaObjLista).join("") + "</div>") : ""; }).join("");
}
/* 2.28 · Una raya en el tarro: hasta dónde deberías llegar hoy para cumplir tu fecha. Las medidas son las del dibujo (arena.js, «tarro») */
function conMarca(o, w, h, tarro) {
  var d = deberiaIr(S, o); if (!d) return tarro; var k = Math.min(w / 2 - 3, h * .36) / 62;
  return '<span class="tarro-con">' + tarro + '<i class="tarro-marca" style="bottom:' + (7 * k + (h - 34 * k - 3) * Math.min(1, d.pct / 100)).toFixed(1) + "px;left:" + (w / 2 - 62 * k - 7).toFixed(1) + "px;right:" + (w / 2 - 62 * k - 7).toFixed(1) + 'px" role="img" aria-label="Hoy deberías llevar ' + esc(eur(d.val)) + '"><b>hoy</b></i></span>';
}
function fraseDeberia(o) {
  var d = deberiaIr(S, o); if (!d) return ""; var a = Math.abs(d.dif);
  /* La raya mira lo que llevas; la etiqueta («en camino», «atrasado»), lo que metes ahora. Si no dicen lo mismo, se explica. */
  var e = progresoObjetivo(S, o).estado, mal = e === "atrasado" || e === "justo", h = "Para llegar a tu fecha, hoy deberías llevar " + eur(d.val);
  if (a < 100) return h + ": vas justo por donde toca.";
  if (d.dif > 0) return h + " y llevas " + eur(a) + " más." + (mal ? " Lo que se queda corto es lo que metes ahora al mes." : "");
  return h + " y te faltan " + eur(a) + "." + (e === "en camino" ? " Con lo que metes ahora lo recuperas." : "");
}
function paginaDinero() {
  var l = metasTarro(), o = porId(l, ui.metaSel) || l[0], h = "";
  if (o) {
    var p = progresoObjetivo(S, o), t = textosObjetivo(o);
    h += '<div class="meta-tarro">' + conMarca(o, 146, 220, arena("tarro", { partes: partesMeta(o), pct: p.pct / 100 }, { k: "tarro", principal: true, clase: "ar-tarro-g" })) + '<div aria-live="polite"><b class="num meta-pct">' + Math.floor(p.pct) + ' %</b><span>' + (p.falta > 0 ? "Te faltan" : "Meta alcanzada") + '</span><b class="num meta-falta">' + (p.falta > 0 ? eur(p.falta) : eur(p.meta)) + "</b></div></div>";
    if (l.length > 1) h += '<div class="chips scroll meta-chips" role="group" aria-label="Tus metas">' + l.map(function (x) { return '<button type="button" class="chip' + (x === o ? " on" : "") + '" aria-pressed="' + (x === o) + '" data-a="metaSel:' + x.id + '">' + esc(tituloVisible(x.titulo)) + "</button>"; }).join("") + "</div>";
    h += '<div class="panel pad meta-ficha"><h3>' + esc(tituloVisible(o.titulo)) + "</h3>" + filaRes("Llevas", eur(p.actual)) + filaRes("La meta", eur(p.meta)) + (p.llegada ? filaRes("A tu ritmo, llegas en", mesAnioL(p.llegada)) : "") + (p.limite ? filaRes("Tu fecha", mesAnioL(p.limite)) : "") + (deberiaIr(S, o) ? filaRes("Hoy deberías llevar", eur(deberiaIr(S, o).val)) : "") + (p.necesarioMes != null && p.falta > 0 ? filaRes("Necesitas al mes", eur(p.necesarioMes)) : "") +
      '<p class="tiny">Cuenta ' + (o.cuenta === "aportado" ? "lo aportado" : "lo que vale") + " en " + esc(fuenteTexto(o)) + ". Un tarro lleno son " + eur(p.meta) + '.</p><button type="button" class="btn ancho" data-a="verObj:' + o.id + '">Abrir la ficha</button></div>';
  }
  var din = objDe("dinero"); h += porPlazo(din);
  if (!din.length) h += '<p class="quiet">Aún no tienes metas de dinero.</p>';
  return h + '<button class="btn ancho" data-a="nuevoObj" style="margin-top:6px">' + icono("mas", 18) + "Nuevo objetivo</button>";
}
function paginaVida() {
  var l = objDe("vida").sort(function (a, b) { return (a.pausa ? 1 : 0) - (b.pausa ? 1 : 0); });
  if (!l.length) return '<p class="quiet">Un viaje, sacarte un título, correr tres días por semana. Aquí avanzan con los pasos que marques.</p><button class="btn prim ancho" data-a="nuevoObj">' + icono("mas", 18) + "Añadir el primero</button>";
  return '<div class="vida-lista">' + l.map(function (o, k) {
    var q = pasosDe(o), t = textosObjetivo(o), sig = (o.pasos || []).filter(function (x) { return !x.hecho; })[0], fin = q.n && q.h >= q.n;
    var linea = o.pausa ? "En pausa" : o.repite ? t.sub : sig ? "Siguiente: " + sig.t + (t.p.limite ? " · " + mesAnio(t.p.limite) : "") : q.n ? "Todos los pasos hechos" : "Añade los pasos para verlo avanzar";
    return '<section class="panel vida-carta"><button type="button" class="vida-abrir" data-a="verObj:' + o.id + '"><strong>' + (o.emoji ? '<i aria-hidden="true">' + esc(o.emoji) + "</i> " : "") + esc(tituloVisible(o.titulo)) + '</strong><b class="num">' + (o.repite ? "" : q.h + "/" + q.n) + "</b><small>" + esc(linea) + '</small></button><div class="vida-pie">' + arena("pasos", { n: Math.max(1, q.n), h: q.h }, { k: "v-" + o.id, clase: "ar-pasos", n: Math.min(3600, 500 * Math.max(3, q.n)), estilo: "width:" + Math.min(100, Math.max(1, Math.min(12, q.n)) * 12) + "%;max-width:" + Math.max(1, Math.min(12, q.n)) * 27 + "px", principal: k === 0 }) +
      (o.pausa || !q.n ? "" : '<button type="button" class="btn mini' + (o.repite && q.h ? "" : " prim") + '" data-a="pasoVida:' + o.id + '" aria-label="' + (o.repite && q.h ? "Deshacer: " : "Hecho: ") + esc(sig ? sig.t : tituloVisible(o.titulo)) + '">' + (o.repite && q.h ? "Deshacer" : fin ? "Celebrarlo" : "Hecho") + "</button>") + "</div></section>";
  }).join("") + '</div><button class="btn ancho" data-a="nuevoObj" style="margin-top:14px">' + icono("mas", 18) + "Nuevo objetivo</button>";
}
/* «Hecho»: marca el siguiente paso (o el periodo). Con el último, el logro. */
ACC_EXTRA.pasoVida = function (id) {
  var o = porId(S.objetivos, id); if (!o) return; vibrar("exito");
  if (o.repite) { var c = periodo(o.repite, hoyISO()), ya = !!(o.periodos && o.periodos[c]); return cambiar(function () { o.periodos = o.periodos || {}; if (ya) delete o.periodos[c]; else o.periodos[c] = hoyISO(); }, ya ? "Desmarcado" : "Hecho " + periodoTexto(o.repite).toLowerCase()); }
  var s = (o.pasos || []).filter(function (x) { return !x.hecho; })[0], ult = (o.pasos || []).filter(function (x) { return !x.hecho; }).length <= 1;
  if (s && !ult) return cambiar(function () { s.hecho = true; s.fecha = hoyISO(); }, "Hecho: " + s.t);
  celebrarLogro(o, function () { if (s) { s.hecho = true; s.fecha = hoyISO(); } o.logrado = { fecha: hoyISO(), valor: 0 }; });
};
ACC_EXTRA.metaSel = function (id) { ui.metaSel = id; pintar(); };
ACC_EXTRA.subObj = function (x) {
  if (x === "lista") x = "portada";
  if (x !== "tablero") { ui.editarTablero = false; ui.herr = "mover"; }
  if (ui.tab !== "objetivos") { ui.subObj = x; return; }
  pasarPagina(x !== "portada", function () { ui.subObj = x; });
};
function ritualHTML() {
  var anio = new Date().getFullYear(), mes = new Date().getMonth(); if ((mes !== 11 && mes !== 0) || ui.ritualVisto) return "";
  var y = mes === 11 ? anio + 1 : anio;
  return '<button type="button" class="ritual" data-a="ritual:' + y + '"><span>✨</span><span><b>Tus objetivos de ' + y + "</b><small>Elige qué quieres conseguir este año. Sin obligación.</small></span>" + icono("adelante", 18) + "</button>";
}

/* ---------- Imagine ---------- */
var _vistaIdeas = VISTAS.imagine;
VISTAS.imagine = function () {
  if (ui.subIm === "ideas") { var v = _vistaIdeas(); return { cielo: cabeceraPagina("subIm:portada", "Imagine", "Tus ideas", "Guárdalas sin prisa. Cuando una madure, conviértela en objetivo."), html: v.html, despues: v.despues }; }
  ui.subIm = "portada"; var uc = estadoAlDia(S), m = uc ? mesesDeVida(S) : null, viv = m && m.meses != null, vivas = S.ideas.filter(function (d) { return enFiltroIdea(d, "todas"); }).length;
  var st = ui.ysi || { caida: 20 }, c = uc ? simularCaida(S, st.caida) : null, maq = uc ? maquinaTiempo(S, 20, Math.max(0, mediaInvertida(S, 12))) : null;
  var cielo = '<div class="k">Imagine · ¿qué podría hacer?</div>' + (viv ? '<div class="cifra-grande cab-cifra">' + m.meses + " " + (m.meses === 1 ? "mes" : "meses") + '</div><p class="frase cab-frase">Es lo que vivirías de lo tuyo sin ingresar nada.</p>' : '<div class="cielo-titulo">Prueba sin tocar nada</div><p class="frase cab-frase">Nada de lo que hagas aquí cambia tu dinero.</p>');
  var html = '<div class="pag-portada">' +
    tarjetaArena("ysi", "¿Y si…?", "Vender, meter más o una caída.", c && c.pierde ? '<b class="num neg">−' + eur(c.pierde) + "</b> si cae un " + st.caida + " %" : "Prueba un cambio", arena("balanza", { partes: partesFamilia(uc), a: c ? c.antes || 1 : 1, b: c ? c.despues || 1 : .8, col: 13 }, { k: "balanza", principal: true, clase: "ar-der" })) +
    tarjetaArena("maquina", "Máquina del tiempo", "Tu dinero dentro de unos años.", "Hasta 30 años", arena("columnas", { priv: false, g: .34, c: colsMaquina(maq, 20, 5) }, { k: "maq", clase: "ar-der" })) +
    tarjetaArena("vida", "Meses de vida", "Cuánto aguantas sin ingresar.", viv ? '<b class="num">' + (m.mesesParado || 0) + "</b> sin vender nada" : "Dime cuánto gastas al mes", arena("meses", { t: viv ? Math.min(60, m.meses) : 24, s: viv ? Math.min(60, m.mesesParado) : 6, por: 10 }, { k: "meses", clase: "ar-der", n: 3400 })) +
    tarjetaArena("subIm:ideas", "Tus ideas", "De semilla a objetivo.", vivas ? plural(vivas, "idea viva", "ideas vivas") : "Apunta la primera", arena("semillas", {}, { k: "ideas", clase: "ar-der" })) + "</div>";
  return { cielo: cielo, html: html };
};
ACC_EXTRA.subIm = function (x) { if (ui.tab !== "imagine") { ui.subIm = x; return; } pasarPagina(x !== "portada", function () { ui.subIm = x; }); };
/* Columnas de la máquina del tiempo: perla, lo de hoy; celeste, lo que aportas; violeta, lo que crece */
function colsMaquina(m, anios, n) {
  if (!m) return [[[13, .2]], [[13, .2], [14, .1]], [[13, .2], [14, .2], [18, .1]], [[13, .2], [14, .3], [18, .2]], [[13, .2], [14, .4], [18, .4]]];
  var s = m.escenarios[1].serie, max = Math.max.apply(null, s.concat([1])), l = [], por = anios ? (m.puesto - m.hoy) / anios : 0, k = Math.min(n, anios + 1);
  for (var i = 0; i < k; i++) { var y = k > 1 ? Math.round(i / (k - 1) * anios) : 0, v = s[y], ap = Math.min(por * y, Math.max(0, v - m.hoy)); l.push([[13, m.hoy / max], [14, ap / max], [18, Math.max(0, v - m.hoy - ap) / max]]); }
  return l;
}

/* ---------- El «+»: un globo de arena con un tramo por cada cosa que te espera ---------- */
var _botA = null, _botN = null, _nTareas = 0;
function pendientesTuyos() { try { return S && S.onboarded && S.posiciones.length ? tareasInicio().length : 0; } catch (e) { return 0; } }
function botonArena() {
  if (typeof document === "undefined") return; var m = document.querySelector("#tabbar .mas"); if (!m) return;
  if (!_botA) { _botA = new ARENA.Lienzo("arena-mas"); document.getElementById("app").appendChild(_botA.c); window.addEventListener("resize", function () { botonArena(); }); document.addEventListener("click", function () { if (_botA.c.isConnected) _botA.despertar(); }, { passive: true, capture: true }); }
  var bar = $("#tabbar"), x = bar.offsetLeft + m.offsetLeft + m.offsetWidth / 2 - 42, y = bar.offsetTop + m.offsetTop + m.offsetHeight / 2 - 42;
  _botA.c.style.left = Math.round(x) + "px"; _botA.c.style.top = Math.round(y) + "px"; _botA.medir(84, 84); _botA.iniciar();
  document.body.classList.toggle("mas-arena", true);
  clearTimeout(_botN); _botN = setTimeout(function () {
    var n = Math.min(5, pendientesTuyos()), l = _botA, v = l.N.b; if (v && v.tramos === n) return;
    var nu = new ARENA.Nube(2600); nu.tramos = n; nu.tw = .4; for (var i = 0; i < 2600; i++) { if (i < 1500) { nu.bola(i, 42, 42, 25, .5, 1.5, 19, 1); continue; } var u = (i - 1500) / 1100, a = (n ? (Math.floor(u * n) + (n > 1 ? .05 : 0) + (u * n % 1) * (n > 1 ? .9 : 1)) / n : u) * Math.PI * 2 - Math.PI / 2; nu.tubo(i, 42 + Math.cos(a) * 33.5, 42 + Math.sin(a) * 33.5, Math.cos(a), Math.sin(a), 2.8, u, .95, n ? 15 : 16, 1); }
    if (v) nu.desde(v, l.t, 0, 0, 0); else nu.deCerca(); nu.t0 = quieto() ? l.t - 9 : l.t; nu.sucio = true; if (v) l.soltar(v); l.N = { b: nu }; var b = document.querySelector("#tabbar .mas"); if (b) b.setAttribute("aria-label", "Apuntar" + (n ? ". Tienes " + n + (n === 5 ? " o más" : "") + (n === 1 ? " cosa pendiente" : " cosas pendientes") : "")); l.despertar(); if (!l.vivo) l.pintar();
  }, 120);
  if (!quieto()) _botA.despertar(); else if (_botA.N.b) _botA.pintar();
}

/* ---------- Guardar y enseñar la cifra: sus granos se recogen en seis bolas iguales, y al volver la forman ---------- */
function cifraONada(html) { return incognito() ? '<span class="solo-lector">Cifra oculta</span>' + arena("bolas", {}, { k: "bolas", clase: "ar-bolas" }) : html; }
function cifraVisible() { return Array.prototype.slice.call(document.querySelectorAll("#cifra, #cifraPat, .cab-cifra")).filter(function (e) { return e.offsetWidth; })[0] || null; }
function cambiarIncognito(on) {
  var el = cifraVisible(), app = desplazador(), puede = el && !quieto() && ARENA.lienzo() && $("#hoja").hidden && $("#flujo").hidden;
  if (on) { var n = puede ? ARENA.letras(el, app) : null; INCOG.on = true; if (n) ARENA.donar("bolas", n); return pintar(); }
  INCOG.on = false; pintar(); if (!puede) return; el = cifraVisible(); if (el) { el.classList.add("se-forma"); ARENA.formar(ARENA.letras(el, app), "bolas"); }
}

/* ---------- N4 · La tarjeta crece hasta ser la página, y al volver se recoge en su sitio ---------- */
var _carta = null;
if (typeof document !== "undefined") document.addEventListener("click", function (e) { var c = e.target.closest && e.target.closest(".pag-carta"); _carta = c ? { r: c.getBoundingClientRect(), a: c.querySelector("[data-a]").dataset.a, t: Date.now() } : _carta; }, true);
function cartaCrece(entra) {
  if (quieto()) return; var r = null;
  if (entra) { if (!_carta || Date.now() - _carta.t > 400) return; r = _carta.r; } else { var b = _carta && document.querySelector('.pag-carta [data-a="' + _carta.a + '"]'); if (!b) return; r = b.closest(".pag-carta").getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; }
  var g = document.createElement("div"), W = innerWidth, H = innerHeight, chica = "translate3d(" + r.left + "px," + r.top + "px,0) scale(" + r.width / W + "," + r.height / H + ")"; g.className = "pag-fantasma"; g.style.transform = entra ? chica : "none"; g.style.opacity = entra ? ".9" : ".55"; document.body.appendChild(g); void g.offsetWidth;
  g.style.transform = entra ? "none" : chica; g.style.opacity = "0"; setTimeout(function () { g.remove(); }, 560);
}
