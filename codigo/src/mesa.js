/* =========================================================================
   2.23 · La mesa: tu dinero, por piezas (la parte «Iron Man», aprobada por Joan el 26 dic 2026)
   Una regla: el dedo sobre una pieza la coge; en el vacío, dibuja. Un dedo toca piezas, dos mueven la vista, tres mandan en la mesa.
   Aquí no se guarda nada: Repartir, Sacar y Mover acaban en los apuntes de siempre, con su confirmación.
   Los números son los de la app: valores y aportado de cada foto, Hacienda con la regla de cada ficha.
   ========================================================================= */
var msEur = function (c, d) { return eur(c, d); }, msQuieto = function () { return quieto(); };
/* Las piezas: cada posición con valor en alguna foto; si son muchas, las más pequeñas van juntas */
function piezasMesa(S) {
  var cs = cortesOrdenados(S), uc = estadoAlDia(S); if (!uc) return null;
  var est = cs.filter(function (c) { return c.id !== uc.id && c.date <= uc.date; }).concat([uc]), tope = 22;
  var L = S.posiciones.filter(function (p) { return !p.practica && est.some(function (e) { return e.v[p.id] && e.v[p.id].val > 0; }); }).map(function (p) {
    var f = familiaDe(S, p), pr = porId(S.proveedores, p.providerId), g = function (q) { return est.map(function (e) { return e.v[p.id] ? e.v[p.id][q] || 0 : 0; }); };
    return { id: p.id, ids: [p.id], n: p.name, f: f ? f.id : "_", fn: f ? f.nombre : "Sin familia", c: f ? (f.color || 0) % 13 : 13, pr: pr ? pr.nombre : "Sin proveedor", m: p.currency || S.settings.base || "EUR", v: g("val"), i: g("inv"), parado: !!esParado(S, p) };
  });
  var h = est.length - 1; L.sort(function (a, b) { return b.v[h] - a.v[h]; });
  if (L.length > tope) { var q = L.splice(tope - 1), su = function (k) { return est.map(function (_, i) { return q.reduce(function (a, x) { return a + x[k][i]; }, 0); }); }; L.push({ id: null, ids: q.map(function (x) { return x.id; }), n: "Otras " + q.length, f: "_", fn: "Sin familia", c: 13, pr: "Varios", m: "Varias", v: su("v"), i: su("i"), parado: false }); }
  /* Nombre corto y sin repetir: «Cuenta nómina» → «Nómina» */
  var usados = {}; L.forEach(function (p) {
    var w = p.n.replace(/\(.*?\)/g, "").trim().replace(/^(cuenta( en)?|plan( de)?|fondo( de)?|cartera( de)?|dep[oó]sito( en)?)\s+(?=\S)/i, function (z) { return /^plan/i.test(z) ? "" : ""; }), s = w.split(/\s+/)[0]; if (s.length < 3 && w.split(/\s+/)[1]) s = w.split(/\s+/).slice(0, 2).join(" ");
    s = s.charAt(0).toUpperCase() + s.slice(1); if (usados[s]) { var z = w.split(/\s+/)[1]; s = z ? z.charAt(0).toUpperCase() + z.slice(1) : s + " " + (usados[s] + 1); } usados[s] = (usados[s] || 0) + 1;
    p.s = s.length > 9 ? s.slice(0, 8) + "." : s; p.e = p.n.replace(/\s*\(.*?\)/g, "").trim(); if (p.e.length > 17) p.e = p.e.replace(/^(Cuenta en|Cuenta|Fondo de|Fondo)\s+/i, "").replace(/^./, function (c) { return c.toUpperCase(); }); if (p.e.length > 17) p.e = p.e.slice(0, 16) + "…";
  });
  var cache = {}, hacEn = function (k) {
    if (cache[k]) return cache[k]; var im = impuestoLatente(S, est[k]).porRegla, por = {};
    Object.keys(im).forEach(function (r) { var g = im[r], F = filasCorte(S, est[k]).filter(function (x) { var q = reglaDe(S, x.pos); return q && q.id === g.regla.id; });
      if (g.regla.clase === "fijo") F.forEach(function (x) { por[x.pos.id] = Math.max(0, x.val) * (g.regla.pct || 0) / 100; });
      else if (g.impuesto) { var t = F.reduce(function (a, x) { return a + Math.max(0, x.ben); }, 0); if (t) F.forEach(function (x) { por[x.pos.id] = g.impuesto * Math.max(0, x.ben) / t; }); } });
    return cache[k] = L.map(function (p) { return p.ids.reduce(function (a, id) { return a + (por[id] || 0); }, 0); });
  };
  return { P: L, F: est.map(function (e) { return e.date; }), estados: est, hacEn: hacEn };
}
/* A dónde va el dinero que sale de una cuenta: lo que más repites y, si falta, lo que más tienes */
function destinosMesa(S, L, deId) {
  var hoy = hoyISO(), n = {}, porMes = {}, h = L.P[0] ? L.P[0].v.length - 1 : 0;
  S.movimientos.forEach(function (m) { if (m.counterId !== deId || (m.kind !== "buy" && m.kind !== "move")) return; var d = diasEntre(m.date, hoy); if (d < 0 || d > 400) return; n[m.posId] = (n[m.posId] || 0) + 1 + 2 * Math.exp(-d / 60); var k = m.date.slice(0, 7); (porMes[k] = porMes[k] || {})[m.posId] = (porMes[k][m.posId] || 0) + m.amount; });
  var ult = Object.keys(porMes).sort().pop() || "", como = porMes[ult] || {};
  var l = L.P.map(function (p, k) { return { k: k, p: p }; }).filter(function (x) { var q = porId(S.posiciones, x.p.id); return q && q.active !== false && x.p.id !== deId && (x.p.v[h] > 0 || n[x.p.id]); });
  l.sort(function (a, b) { return (como[b.p.id] ? 1 : 0) - (como[a.p.id] ? 1 : 0) || (n[b.p.id] || 0) - (n[a.p.id] || 0) || (a.p.parado ? 1 : 0) - (b.p.parado ? 1 : 0) || b.p.v[h] - a.p.v[h]; });
  return { mes: ult ? MESES[Number(ult.slice(5, 7)) - 1] : "", l: l.slice(0, 4).map(function (x) { return { n: x.p.n, s: x.p.s, c: x.p.c, k: x.k, id: x.p.id, como: como[x.p.id] || 0 }; }) };
}
/* El movimiento que saldría al confirmar; «falta» si hay que terminarlo en su pantalla */
function movimientoMesa(S, de, a, cent, n) {
  var p = porId(S.posiciones, a), mon = p.currency || base(), x = { id: uid("m"), createdAt: new Date(Date.now() + (n || 0)).toISOString(), date: hoyISO(), kind: esParado(S, p) ? "move" : "buy", amount: cent, currency: base(), nat: null, posId: a, counterId: de, units: null, gain: null, note: "" }, falta = "", nota = "";
  if (mon !== base()) falta = "va en " + mon; else if (comisionPropuesta(p, "compra", cent) > 0) falta = "tiene comisión";
  if (!falta && faltanParticipaciones(S, x)) { var v = precioVivo(p), pr = v && (!v.m || v.m === mon) ? Number(v.p) : 0; if (pr > 0) { x.units = Math.round(cent / 100 / pr * 1e6) / 1e6; nota = numTexto(x.units) + " participaciones a " + precioTxt(centFino(pr), mon); } if (!pr || faltanParticipaciones(S, x)) falta = "pide las participaciones"; }
  if (!falta && sospechasMovimiento(S, x).length) falta = "conviene mirarlo"; return { x: x, falta: falta, nota: falta ? "Lo terminas en su pantalla: " + falta : nota };
}
function enCadena(l, hecho) { var i = 0, ok = 0; (function sig() { if (i >= l.length) { cerrarFlujo(); pintar(); if (hecho) hecho(ok); return; } var p = Object.assign({}, l[i++], { volver: function (si) { if (si) ok++; setTimeout(sig, 60); } }); flujoMovimiento(null, p); })(); }
var msBuf = function (c) { return centTexto(c).replace(/\./g, "").replace(/,00$/, ""); };
function apuntarReparto(de, L) {
  var M = L.map(function (x, i) { return movimientoMesa(S, de, x[0], x[1], i); }), solos = M.filter(function (m) { return !m.falta; }), luego = M.map(function (m, i) { return m.falta ? { verbo: "movi", desde: de, hacia: L[i][0], buf: msBuf(L[i][1]) } : null; }).filter(Boolean), suma = solos.reduce(function (a, m) { return a + m.x.amount; }, 0);
  var sigue = function () { if (luego.length) enCadena(luego); };
  if (!solos.length) return sigue();
  var junto = { kind: "buy", counterId: de, amount: suma, date: hoyISO(), createdAt: solos[0].x.createdAt, note: "" }, prob = comprobarSaldo(S, junto);
  if (prob) return avisar("En " + porId(S.posiciones, de).name + " no hay bastante: no he apuntado nada");
  vibrar("exito"); cambiar(function () { solos.forEach(function (m) { S.movimientos.push(m.x); }); }, solos.length === 1 ? "Movimiento apuntado · " + eur(suma) : solos.length + " movimientos apuntados · " + eur(suma)); if (revisarLogros(S).length) guardar(); arenaDe("movi"); sigue();
}
function apuntarSacar(L) { enCadena(L.map(function (x) { return { verbo: "salio", desde: x[0], buf: msBuf(x[1]) }; })); }

var _mesa = null;
function abrirMesa(escena0) {
  if (_mesa || document.getElementById("mesaapp")) return; if (incognito()) return avisar("Enseña las cifras para abrir la mesa");
  var L = piezasMesa(S); if (!L || !L.P.length) return avisar("Primero haz una foto del mes"); if (typeof HUD !== "undefined" && HUD) return;
  var ing = (S.ingresos || []).filter(function (i) { return !esFuenteAhorro(S, i.sourceId) && i.net > 0; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0], n = {}, mejor = null;
  S.movimientos.forEach(function (m) { if (m.counterId && (m.kind === "buy" || m.kind === "move")) { n[m.counterId] = (n[m.counterId] || 0) + 1; if (!mejor || n[m.counterId] > n[mejor]) mejor = m.counterId; } });
  var mt = metaPrincipal(S), or = L.P.map(function (p) { return p.id; }).indexOf(mejor);
  L.media = Math.max(0, mediaInvertida(S, 12)); L.meta = mt && ((mt.o.fuente || {}).tipo || "total") === "total" && mt.p.meta > 0 ? { valor: mt.p.meta } : null; L.ingreso = ing ? ing.net : 0; L.origen = or < 0 ? null : or;
  L.destinos = function (id) { return destinosMesa(S, L, id); }; L.prevista = function (de, a, c) { return movimientoMesa(S, de, a, c); }; L.apuntar = apuntarReparto; L.sacar = apuntarSacar;
  /* Tus objetivos de dinero y qué parte cubre lo que tienes en la mano */
  L.objetivos = function (ids) { return (S.objetivos || []).filter(function (o) { return o.clase !== "vida" && !o.repite && !o.logrado && !o.pausa && o.meta > 0 && (o.fuente || {}).tipo !== "manual" && !idsFuente(o).some(function (i) { return esPractica(S, i); }); }).map(function (o) { var p = progresoObjetivo(S, o); return { id: o.id, n: o.titulo || "Objetivo", e: o.emoji || "", meta: p.meta || o.meta, pct: p.pct, suma: (o.fuente || {}).tipo === "posiciones", ya: ids.every(function (i) { return enFuente(S, o, porId(S.posiciones, i)); }) }; }).sort(function (a, b) { return (b.suma && !b.ya) - (a.suma && !a.ya) || b.pct - a.pct; }).slice(0, 2); };
  L.contar = function (oid, ids) { var o = porId(S.objetivos, oid); cambiar(function () { var x = porId(S.objetivos, oid); x.fuente.ids = (x.fuente.ids || []).concat(ids.filter(function (i) { return (x.fuente.ids || []).indexOf(i) < 0; })); }, "«" + (o.titulo || "Tu objetivo") + "» ya cuenta con " + (ids.length > 1 ? "ellas" : "ella")); if (revisarLogros(S).length) guardar(); };
  L.nuevoObjetivo = function (ids) { hojaFormObjetivo(null, { clase: "dinero", titulo: "", emoji: "🎯", meta: null, cuenta: "valor", fuente: { tipo: "posiciones", ids: ids }, plazo: "sin", fecha: null, repite: null, porque: "", pasos: [] }); };
  L.valorar = function (ids) { flujoCorte(ids); };
  L.mezclas = function () { return S.mezclas || []; };
  L.guardarMezcla = function (m) { m.id = uid("mz"); cambiar(function () { S.mezclas = (S.mezclas || []).filter(function (x) { return x.n.toLowerCase() !== m.n.toLowerCase(); }).concat([m]).slice(-30); }, "«" + m.n + "» guardada"); };
  L.borrarMezcla = function (id) { var m = porId(S.mezclas || [], id); if (m) cambiar(function () { S.mezclas = S.mezclas.filter(function (x) { return x.id !== id; }); }, "«" + m.n + "» borrada"); };
  L.impuesto = function (id, c) { return impuestoEstimado(S, id, c, gananciaPropuesta(S, id, c, 0, hoyISO()), hoyISO()).importe; };
  cargarModulo("mod-mesa");
  var el = document.createElement("div"); el.id = "mesaapp"; if (L.P.length > 12) el.className = "ms-muchas"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "La mesa: tu dinero, por piezas"); el.innerHTML = '<div class="hud-fondo"></div><div class="hud-velo"></div>' + MESA_HTML; document.body.appendChild(el);
  var fo = document.getElementById("fondo"); el.firstChild.style.backgroundImage = (fo && (fo.style.backgroundImage || getComputedStyle(fo).backgroundImage)) || "none";
  var hueco = function () { var a = document.querySelector(".rep-vivo .anillo"), p = a && !a.closest("#hoja") && a.closest(".panel"), r = p && p.getBoundingClientRect(); return r && r.width && r.bottom > 40 && r.top < innerHeight - 40 ? "inset(" + Math.max(0, r.top) + "px " + (innerWidth - r.right) + "px " + Math.max(0, innerHeight - r.bottom) + "px " + r.left + "px round 18px)" : null; }, h0 = hueco();
  if (!quieto() && el.animate) el.animate(h0 ? [{ clipPath: h0 }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }] : [{ opacity: 0 }, { opacity: 1 }], { duration: h0 ? 360 : 200, easing: "cubic-bezier(.32,.72,0,1)" });
  var origenFoco = document.activeElement, inertes = []; Array.prototype.forEach.call(document.body.children, function (x) { if (x !== el && x.id !== "aviso" && !x.inert && x.tagName !== "SCRIPT") { x.inert = true; inertes.push(x); } }); document.body.classList.add("con-mesa");
  var oidos = [], oye = function (o, t, f, op) { o.addEventListener(t, f, op); oidos.push([o, t, f, op]); };
  var cierra = function (gl, luego) { var h1 = hueco(); if (h1 && !quieto() && !luego && el.animate) { el.style.pointerEvents = "none"; el.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 }, { clipPath: h1, opacity: .2 }], { duration: 280, easing: "cubic-bezier(.32,.72,0,1)", fill: "forwards" }); } else el.classList.add("se-va"); inertes.forEach(function (x) { x.inert = false; }); document.body.classList.remove("con-mesa"); _mesa = null; if (origenFoco && document.body.contains(origenFoco)) try { origenFoco.focus({ preventScroll: true }); } catch (e) {} setTimeout(function () { el.remove(); if (gl) { var x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); } }, quieto() ? 0 : 260); if (luego) setTimeout(luego, quieto() ? 0 : 120); else if (ARENA.lienzo()) ARENA.lienzo().despertar(); };
  _mesa = montarMesa(el, L, escena0, oye, oidos, cierra);
  /* Deslizar la cabecera hacia abajo la cierra, como en los demás gráficos */
  [el.querySelector("#ms-top"), el.querySelector("#ms-cab")].forEach(function (z) {
    var y0 = null, x0 = 0, dy = 0, va = false; z.style.touchAction = "none";
    z.addEventListener("pointerdown", function (e) { y0 = e.clientY; x0 = e.clientX; dy = 0; va = false; });
    z.addEventListener("pointermove", function (e) { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); if (!va && dy > 10 && dy > Math.abs(e.clientX - x0)) { va = true; try { z.setPointerCapture(e.pointerId); } catch (er) {} } if (va) el.style.transform = "translateY(" + dy + "px)"; });
    var fin = function () { if (y0 == null) return; y0 = null; if (!va) return; z.addEventListener("click", function (c) { c.stopPropagation(); c.preventDefault(); }, { capture: true, once: true }); if (dy > 80 && _mesa) return _mesa.salir(); el.style.transition = "transform .22s cubic-bezier(.16,1,.3,1)"; el.style.transform = ""; setTimeout(function () { el.style.transition = ""; }, 240); };
    z.addEventListener("pointerup", fin); z.addEventListener("pointercancel", fin);
  });
}
ACC_EXTRA.mesa = function (e) { abrirMesa(e); };
/* Separar los dedos sobre el anillo de Resumen lo desmonta */
if (typeof document !== "undefined") (function () {
  var d0 = 0, quien = null, d = function (e) { return Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); };
  document.addEventListener("touchstart", function (e) { d0 = e.touches.length === 2 && e.target.closest && (quien = enGrande(e.target)) ? d(e) : 0; }, { passive: true });
  document.addEventListener("touchmove", function (e) { if (d0 && e.touches.length === 2 && d(e) > d0 * 1.22 + 10) { d0 = 0; quien(); } }, { passive: true });
})();
if (typeof module !== "undefined") Object.assign(module.exports, { piezasMesa: piezasMesa, destinosMesa: destinosMesa });
