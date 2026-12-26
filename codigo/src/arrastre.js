/* =========================================================================
   2.23 · Arrastre rápido desde el «+»
   Tocar el «+» abre Dime. Arrastrar desde él (o mantenerlo) abre Foto, Entró, Salió y Moví en abanico, a mano del pulgar.
   Sin soltar, cada uno enseña los dos apuntes que más repites: se suelta encima y queda relleno para confirmar.
   Volver al «+» y soltar, o tocar fuera, no hace nada. En el ordenador, las teclas «+» y «n».
   ========================================================================= */
var RUEDA = [
  { id: "foto", ang: 197, ic: "fotoMes", corto: "Foto", largo: "Foto del mes", linea: "Apunta lo que vale cada cosa hoy" },
  { id: "entro", ang: 246, ic: "entro", corto: "Entró", largo: "Entró dinero", linea: "Dinero nuevo · tu aportado sube" },
  { id: "salio", ang: 294, ic: "salio", corto: "Salió", largo: "Salió dinero", linea: "Sale de tus cosas · tu aportado baja lo que costó" },
  { id: "movi", ang: 343, ic: "movi", corto: "Moví", largo: "Moví dinero", linea: "Entre tus cosas: compra, venta, traspaso" }
];
function accionRueda(id) {
  if (id === "foto") return flujoCorte();
  return flujoMovimiento(null, { verbo: id });
}
function parDe(m) { return m.kind === "in" ? { hacia: m.posId } : m.kind === "out" ? { desde: m.posId } : m.kind === "sell" ? { desde: m.posId, hacia: m.counterId } : { desde: m.counterId, hacia: m.posId }; }
/* Los apuntes que más repites: mismo sitio y mismo importe; cuentan más los recientes */
function apuntesUsados(S, verbo, hoy) {
  hoy = hoy || hoyISO(); var kinds = { entro: ["in"], salio: ["out"], movi: ["buy", "sell", "move"] }[verbo] || [], por = {}, l = [];
  var viva = function (id) { var p = id && porId(S.posiciones, id); return p && p.active !== false && !p.practica ? p : null; };
  S.movimientos.forEach(function (m) {
    if (kinds.indexOf(m.kind) < 0 || m.cargo) return; var d = diasEntre(m.date, hoy); if (!(d >= 0) || d > 400) return;
    var par = parDe(m), cent = m.nat != null ? m.nat : m.amount; if (!(cent > 0)) return;
    if (par.desde && !viva(par.desde) || par.hacia && !viva(par.hacia) || !par.desde && !par.hacia || verbo === "movi" && (!par.desde || !par.hacia)) return;
    var k = (par.desde || "") + ">" + (par.hacia || "") + ">" + cent, x = por[k]; if (!x) l.push(x = por[k] = { verbo: verbo, desde: par.desde || null, hacia: par.hacia || null, cent: cent, mon: m.currency || null, n: 0, puntos: 0, ult: m.date });
    x.n++; x.puntos += 1 + 2 * Math.exp(-d / 60); if (m.date > x.ult) x.ult = m.date;
  });
  return l.sort(function (a, b) { return b.puntos - a.puntos || (a.ult < b.ult ? 1 : -1); }).slice(0, 2);
}
function opcionesRapidas(verbo) {
  if (verbo === "foto") {
    var uc = estadoAlDia(S), v = uc ? viejasLista(uc) : [];
    return v.length && v.length < 12 ? [{ t: v.length === 1 ? "Solo " + v[0].p.name : "Solo las " + v.length + " que faltan", hace: function () { flujoCorte(v.map(function (x) { return x.p.id; })); }, linea: "Las que llevan más tiempo sin tocar" }] : [];
  }
  return apuntesUsados(S, verbo).map(function (x) {
    var a = porId(S.posiciones, verbo === "salio" ? x.desde : x.hacia), de = x.desde && porId(S.posiciones, x.desde), mon = a.currency || base();
    return { t: dinero(x.cent, mon, x.cent % 100 ? 2 : 0) + (verbo === "salio" ? " de " : " a ") + a.name, linea: verbo === "movi" ? "De " + de.name + " a " + a.name : verbo === "entro" ? "Dinero nuevo en " + a.name : "Sale de " + a.name,
      hace: function () { var pre = { verbo: verbo, buf: centTexto(x.cent).replace(/\./g, "").replace(/,00$/, "") }; if (x.desde) pre.desde = x.desde; if (x.hacia) pre.hacia = x.hacia; flujoMovimiento(null, pre); } };
  });
}
var _rueda = null;
function fotoToca() { try { return loProximo(S).some(function (x) { return x.id === "corte"; }); } catch (e) { return false; } }
function montarRueda() {
  if (_rueda) return _rueda;
  var velo = document.createElement("div"), w = document.createElement("div"), li = null; velo.id = "rueda-velo"; velo.hidden = true; w.id = "rueda"; w.hidden = true;
  w.innerHTML = '<div class="ab-info" aria-live="polite"><b></b><small></small></div><div role="menu" aria-label="¿Qué apuntas?">' + RUEDA.map(function (o, i) {
    return '<button type="button" role="menuitem" class="rueda-sec" data-r="' + o.id + '" style="--i:' + i + '" aria-label="' + o.largo + '"><span class="rs-et">' + icono(o.ic, 24) + "<b>" + o.corto + "</b>" + (o.id === "foto" ? '<i class="rs-punto" hidden></i>' : "") + "</span></button>";
  }).join("") + '</div><div class="ab-pill"></div>';
  $("#app").insertBefore(velo, $("#tabbar")); document.body.appendChild(w);
  var st = { abierta: false, modo: null, sel: -1, pil: -1, x: 0, y: 0, r: 0, C: [], ops: [], fijadaEn: 0, salio: false }, secs = Array.prototype.slice.call(w.querySelectorAll(".rueda-sec")), info = w.querySelector(".ab-info"), caja = w.querySelector(".ab-pill");
  var masB = function () { return document.querySelector("#tabbar .mas"); };
  var texto = function () { var o = RUEDA[st.sel], p = st.ops[st.pil]; info.children[0].textContent = o ? (p ? o.corto + " · " + p.t : o.largo) : "¿Qué apuntas?"; info.children[1].textContent = o ? (p ? p.linea + ". Suelta para revisarlo" : o.linea) : st.modo === "fija" ? "Toca una opción" : "Desliza hacia una opción y suelta"; };
  /* La arena sale del «+» y llega a donde señalas */
  var arenaHilo = function () {
    if (quieto()) return; if (!li) { li = new ARENA.Lienzo("arena-dedo"); w.insertBefore(li.c, w.firstChild); } li.medir(innerWidth, innerHeight); li.iniciar();
    var P = [[st.x, st.y - 24]], c = st.C[st.sel], v = li.N.h; if (c) { P.push([c[0], c[1]]); var b = caja.children[st.pil]; if (b) { var q = b.getBoundingClientRect(); P.push([q.left + q.width / 2, q.top + q.height / 2]); } }
    var n = new ARENA.Nube(900), L = [0], k, i; for (k = 1; k < P.length; k++) L.push(L[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1])); var T = L[L.length - 1]; n.tw = .5;
    for (i = 0; i < 900; i++) { var u = (i + .5) / 900, d = u * T, x, y; if (!T) { n.bola(i, st.x, st.y, 22, u, 1.05, 14, 0); continue; } k = 1; while (k < P.length - 1 && L[k] < d) k++; var z = (d - L[k - 1]) / ((L[k] - L[k - 1]) || 1), a = P[k - 1], e = P[k], cu = Math.sin(z * Math.PI) * 10; x = a[0] + (e[0] - a[0]) * z; y = a[1] + (e[1] - a[1]) * z; var l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, nx = -(e[1] - a[1]) / l, ny = (e[0] - a[0]) / l; n.tubo(i, x + nx * cu, y + ny * cu, nx, ny, 3.4 - 1.6 * u, u, 1.05, 14, 1); }
    if (v) { n.desde(v, li.t, 0, 0, 0); li.soltar(v); } else n.deCerca(); n.t0 = li.t; n.dur = .22; n.ret = .1; n.sucio = true; li.N = { h: n }; li.despertar();
  };
  var pildoras = function () {
    var o = RUEDA[st.sel]; st.pil = -1; st.ops = o && st.modo === "gesto" ? opcionesRapidas(o.id) : []; var c = st.C[st.sel], der = c && c[0] > innerWidth / 2;
    caja.innerHTML = st.ops.map(function (p, i) { return '<span class="ab-op" style="bottom:' + (innerHeight - Math.min.apply(null, st.C.map(function (z) { return z[1]; })) + 50 + i * 58) + "px;" + (der ? "right" : "left") + ':calc(14px + var(--safe-l, 0px))">' + esc(p.t) + "</span>"; }).join("");
  };
  var marcar = function (i, p) {
    p = p == null ? -1 : p; var cambia = i !== st.sel; if (!cambia && p === st.pil) return; st.sel = i; secs.forEach(function (b, k) { b.classList.toggle("on", k === i); }); w.classList.toggle("eligiendo", i >= 0);
    if (cambia) pildoras(); st.pil = p; Array.prototype.forEach.call(caja.children, function (b, k) { b.classList.toggle("on", k === p); }); texto(); arenaHilo();
  };
  var colocar = function () {
    var r = masB().getBoundingClientRect(); st.x = r.left + r.width / 2; st.y = r.top + r.height / 2;
    var alto = innerHeight, R = Math.min(138, innerWidth * .36, alto * .3); st.r = R;
    st.C = RUEDA.map(function (o) { var a = o.ang * Math.PI / 180; return [Math.max(44, Math.min(innerWidth - 44, st.x + R * Math.cos(a))), st.y - 20 + R * Math.sin(a)]; });
    secs.forEach(function (b, k) { b.style.left = st.C[k][0] + "px"; b.style.top = st.C[k][1] + "px"; b.style.setProperty("--dx", (st.x - st.C[k][0]).toFixed(0) + "px"); b.style.setProperty("--dy", (st.y - st.C[k][1]).toFixed(0) + "px"); });
    info.style.bottom = Math.min(alto - 70, alto - Math.min.apply(null, st.C.map(function (z) { return z[1]; })) + 176) + "px";
  };
  var abrir = function (modo) {
    st.abierta = true; st.modo = modo; st.sel = -1; st.pil = -1; st.ops = []; st.salio = false; st.foco = document.activeElement; caja.innerHTML = ""; colocar(); w.querySelector(".rs-punto").hidden = !fotoToca();
    secs.forEach(function (b) { b.classList.remove("on"); }); w.classList.remove("eligiendo", "on"); w.classList.toggle("fija", modo === "fija"); velo.hidden = false; w.hidden = false; void w.offsetWidth; w.classList.add("on"); velo.classList.add("on"); document.body.classList.add("con-rueda");
    var m = masB(); if (m) { m.classList.add("abierto"); m.setAttribute("aria-expanded", "true"); m.setAttribute("aria-label", "Cerrar"); } texto(); if (li) li.N = {}; vibrar("ligero"); if (modo === "fija") fijar();
  };
  var fijar = function () { st.modo = "fija"; st.fijadaEn = Date.now(); w.classList.add("fija"); marcar(-1); texto(); setTimeout(function () { if (st.abierta) secs[0].focus({ preventScroll: true }); }, 30); };
  var cerrar = function (sinFoco) {
    clearTimeout(st.espera); if (!st.abierta) return; st.abierta = false; w.classList.remove("on"); velo.classList.remove("on"); document.body.classList.remove("con-rueda"); var m = masB(); if (m) { m.classList.remove("abierto"); m.setAttribute("aria-expanded", "false"); m.setAttribute("aria-label", "Apuntar"); }
    setTimeout(function () { if (!st.abierta) { w.hidden = true; velo.hidden = true; caja.innerHTML = ""; if (li) { for (var k in li.N) li.soltar(li.N[k]); li.N = {}; } } }, 240); if (!sinFoco && st.modo === "fija" && m) m.focus({ preventScroll: true });
  };
  var elegir = function (i, p) { var o = RUEDA[i], q = st.ops[p]; cerrar(true); if (q) q.hace(); else if (o) accionRueda(o.id); };
  var haciaApunte = function (x, y) {
    var c = st.C[st.sel], l = 1e9, r = -1e9, t = -1e9, k, q; for (k = 0; k < caja.children.length; k++) { q = caja.children[k].getBoundingClientRect(); l = Math.min(l, q.left); r = Math.max(r, q.right); t = Math.max(t, q.bottom); }
    if (y > c[1] + 10 || y < t) return false; var f = (c[1] - y) / Math.max(1, c[1] - t); return x > c[0] + (l - c[0]) * f - 26 && x < c[0] + (r - c[0]) * f + 26;
  };
  /* Dónde está el dedo: un apunte, una opción, el «+» (nada) o entre medias (se queda lo que había) */
  var porDedo = function (x, y) {
    var b = caja.children, k, q; for (k = 0; k < b.length; k++) { q = b[k].getBoundingClientRect(); if (x > q.left - 12 && x < q.right + 12 && y > q.top - 6 && y < q.bottom + 6) { clearTimeout(st.espera); return marcar(st.sel, k); } }
    var d = Math.hypot(x - st.x, y - st.y); if (d < 46) { if (st.salio) marcar(-1); return; } st.salio = true;
    var m = -1, md = 48; st.C.forEach(function (c, j) { var e = Math.hypot(c[0] - x, c[1] - y); if (e < md) { md = e; m = j; } });
    if (m < 0 && d < st.r + 26) { var a = (Math.atan2(y - st.y + 10, x - st.x) * 180 / Math.PI + 360) % 360, mejor = 31; RUEDA.forEach(function (o, j) { var df = Math.abs((a - o.ang + 540) % 360 - 180); if (df < mejor) { mejor = df; m = j; } }); }
    /* De camino a un apunte se puede pasar por encima de otra opción: no cambia, salvo que te pares en ella */
    if (m >= 0 && m !== st.sel && b.length && st.sel >= 0 && haciaApunte(x, y)) { clearTimeout(st.espera); st.espera = setTimeout(function () { if (st.abierta && st.modo === "gesto" && st.sel >= 0) marcar(m, -1); }, 190); return; }
    clearTimeout(st.espera); if (m >= 0) marcar(m, -1); else if (st.pil >= 0) marcar(st.sel, -1);
  };
  w.addEventListener("click", function (e) { if (st.modo !== "fija" || Date.now() - st.fijadaEn < 350) return; var b = e.target.closest(".rueda-sec"); if (b) return elegir(secs.indexOf(b), -1); cerrar(); });
  velo.addEventListener("click", function () { if (st.modo === "fija" && Date.now() - st.fijadaEn > 350) cerrar(); });
  document.addEventListener("keydown", function (e) {
    if (!st.abierta) return; if (e.key === "Escape") { e.preventDefault(); return cerrar(); }
    var d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1, Tab: e.shiftKey ? -1 : 1 }[e.key]; if (d) { e.preventDefault(); secs[(secs.indexOf(document.activeElement) + d + secs.length) % secs.length].focus(); }
  });
  window.addEventListener("resize", function () { if (st.abierta) { if (st.modo === "gesto") cerrar(true); else colocar(); } });
  _rueda = { abrir: abrir, cerrar: cerrar, fijar: fijar, marcar: marcar, porDedo: porDedo, elegir: elegir, st: st, el: w };
  return _rueda;
}
function abrirRuedaFija() {
  var r = montarRueda(); if (r.st.abierta) return r.cerrar();
  if (!$("#hoja").hidden || !$("#flujo").hidden || $("#cerrojo") || $("#cine")) return;
  r.abrir("fija");
}
function montarArrastre() {
  /* Nunca zoom: ni doble toque ni pellizco (salvo en el visor de fotos). */
  document.addEventListener("gesturestart", function (e) { if (!e.target.closest("#visor")) e.preventDefault(); });
  document.addEventListener("dblclick", function (e) { if (!e.target.closest("#visor")) e.preventDefault(); }, { passive: false });
  var r = montarRueda(), bar = $("#tabbar"), g = null, calla = 0;
  /* Se agarra el dedo solo cuando ya es un arrastre: así un toque normal sigue siendo del botón */
  var agarra = function () { try { if (g) bar.setPointerCapture(g.id); } catch (x) {} };
  bar.addEventListener("pointerdown", function (e) {
    var m = e.target.closest(".mas"); if (!m || e.button || r.st.abierta || !S.posiciones.length || !$("#hoja").hidden || !$("#flujo").hidden) return;
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, t: setTimeout(function () { if (g && !r.st.abierta) r.abrir("gesto"); agarra(); }, 330) };
  });
  bar.addEventListener("pointermove", function (e) {
    if (!g || e.pointerId !== g.id) return; var d = Math.hypot(e.clientX - g.x, e.clientY - g.y);
    if (!r.st.abierta) { if (d < 13) return; clearTimeout(g.t); r.abrir("gesto"); agarra(); } r.porDedo(e.clientX, e.clientY);
  });
  var fin = function (e) {
    if (!g || e.pointerId !== g.id) return; clearTimeout(g.t); g = null; var st = r.st; if (!st.abierta || st.modo !== "gesto") return; calla = Date.now();
    if (e.type === "pointercancel") return r.cerrar(true); if (st.sel >= 0) return r.elegir(st.sel, st.pil); if (!st.salio) return r.fijar(); r.cerrar(true);
  };
  bar.addEventListener("pointerup", fin); bar.addEventListener("pointercancel", fin);
  bar.addEventListener("contextmenu", function (e) { if (e.target.closest(".mas")) e.preventDefault(); });
  /* El toque que acaba un arrastre no abre Dime */
  bar.addEventListener("click", function (e) { if (e.target.closest(".mas") && Date.now() - calla < 400) { e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener("keydown", function (e) {
    if ((e.key === "+" || e.key === "n") && !e.ctrlKey && !e.metaKey && !e.target.closest("input, textarea, select") && $("#hoja").hidden && $("#flujo").hidden && !$("#cerrojo") && !document.getElementById("mesaapp") && !r.st.abierta) { e.preventDefault(); abrirRuedaFija(); }
  });
}
if (typeof module !== "undefined") Object.assign(module.exports, { apuntesUsados: apuntesUsados });
