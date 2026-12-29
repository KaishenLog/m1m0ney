/* =========================================================================
   2.27 · Más a mano
   · Volver y avanzar desde los bordes de la pantalla.   · Deslizar una fila a la izquierda: sus dos atajos.
   · Foco: mantener el dedo en una posición.             · La rentabilidad de cada año y de cada compra.
   · El medidor de fluidez (Ajustes › Acerca de).
   Todo gesto tiene otro camino visible: la ficha, el botón «‹» o la barra.
   ========================================================================= */

/* ---------- Volver y avanzar ---------- */
var _lug = { atras: [], adelante: [], ahora: null, viaja: false };
function lugarActual() { return { tab: ui.tab, sub: ui.sub, obj: ui.subObj || "portada", im: ui.subIm || "portada", aj: ui.aj || null }; }
function claveLugar(l) { return l.tab + "|" + (l.tab === "patrimonio" ? l.sub : l.tab === "objetivos" ? l.obj : l.tab === "imagine" ? l.im : l.tab === "ajustes" ? l.aj || "" : ""); }
function anotarLugar() {
  if (!S) return; var l = lugarActual(), k = claveLugar(l), a = _lug.ahora; if (a && a.k === k) return;
  if (a && !_lug.viaja) {
    a.y = desplazador().scrollTop; var pr = _lug.atras[_lug.atras.length - 1];
    if (pr && pr.k === k) { _lug.atras.pop(); _lug.adelante.push(a); } /* «‹ Patrimonio» también es volver */
    else { _lug.atras.push(a); if (_lug.atras.length > 30) _lug.atras.shift(); _lug.adelante = []; }
  }
  l.k = k; _lug.ahora = l;
}
function conLugar(l, hace) {
  var g = lugarActual(); ui.tab = l.tab; ui.sub = l.sub; ui.subObj = l.obj; ui.subIm = l.im; ui.aj = l.aj;
  try { return hace(); } finally { if (hace.vuelve) { ui.tab = g.tab; ui.sub = g.sub; ui.subObj = g.obj; ui.subIm = g.im; ui.aj = g.aj; } }
}
function viajarLugar(dir) {
  var de = dir < 0 ? _lug.atras : _lug.adelante, l = de.pop(); if (!l) return false;
  var a = _lug.ahora; a.y = desplazador().scrollTop; (dir < 0 ? _lug.adelante : _lug.atras).push(a);
  _lug.viaja = true; try { conLugar(l, function () { pintar(); }); } finally { _lug.viaja = false; }
  desplazador().scrollTop = l.y || 0; return true;
}
/* Lo que hay encima de la página, de arriba abajo; volver lo cierra antes de cambiar de pantalla */
/* Sobre un gráfico o sobre las piezas de la mesa, el dedo que empieza en el borde está leyendo o moviendo: ahí no se vuelve */
function capaEncima(en, y) {
  if (en && en.closest && en.closest(".hud-graf, .hud-mapa, #ms-mesa, input[type=range]")) return { nada: 1 };
  if ($("#cine") || $("#cerrojo") || $("#puerta")) return { nada: 1 };
  if ($("#desp")) return { cierra: function () { $("#desp").click(); } };
  if ($("#foco")) return { cierra: cerrarFoco };
  var gr = typeof HUD !== "undefined" && HUD && HUD.el.querySelector(".hud-graf"), rg = gr && gr.getBoundingClientRect(); if (rg && y >= rg.top && y <= rg.bottom) return { nada: 1 };
  if (typeof HUD !== "undefined" && HUD) return { el: HUD.el, cierra: function () { var h = HUD.el; h.style.transform = ""; cerrarHud(); } };
  if (_mesa) return { cierra: function () { _mesa.salir(); } };
  if (!$("#hoja").hidden) { var h = $("#hoja"), v = h.querySelector('[data-h="__volver"]'); return { el: v ? null : h, cierra: function () { if (h.dataset.sucio) { vibrar("ligero"); return avisar("Tienes algo sin guardar. Para salir sin guardar, toca la ✕"); } (v || h.querySelector('[data-h="__cerrar"]')).click(); } }; }
  if ($("#visor") || $("#patio")) return { nada: 1 };
  if (!$("#flujo").hidden) { var b = $("#flujo").querySelector('[data-f="atras"]:not([disabled])'); return b ? { cierra: function () { b.click(); } } : { nada: 1 }; }
  return null;
}
function montarBordes() {
  var g = null, BORDE = 20, capas = function () { return [$("#cielo"), $("#vista"), ARENA.capa()].filter(Boolean); };
  var suelta = function () { capas().forEach(function (x) { x.style.transition = ""; x.style.transform = ""; }); var v = $("#vecina"); v.hidden = true; v.innerHTML = ""; v.style.transition = v.style.transform = ""; };
  document.addEventListener("touchstart", function (e) {
    g = null; if (e.touches.length !== 1 || !S) return; var t = e.touches[0], dir = t.clientX <= BORDE ? -1 : t.clientX >= innerWidth - BORDE ? 1 : 0; if (!dir) return;
    var c = capaEncima(e.target, t.clientY); if (c && (c.nada || dir > 0)) return; if (!c && !(dir < 0 ? _lug.atras : _lug.adelante).length) return;
    if (!c && ui.tab === "objetivos" && ui.subObj === "tablero" && ui.editarTablero) return;
    g = { x: t.clientX, y: t.clientY, t: e.timeStamp, dir: dir, capa: c, dx: 0 };
  }, { passive: true, capture: true });
  document.addEventListener("touchmove", function (e) {
    if (!g) return; if (e.touches.length > 1) { if (g.eje) { if (g.capa && g.capa.el) g.capa.el.style.transform = ""; suelta(); } g = null; return; } var t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.eje) {
      if (Math.abs(dx) + Math.abs(dy) < 10) return;
      if (dx * -g.dir <= 0 || Math.abs(dx) < 1.2 * Math.abs(dy)) { g = null; return; }
      g.eje = true;
      if (!g.capa && !quieto()) { /* la pantalla de al lado viene pegada al dedo, como al cambiar de pestaña */
        var l = (g.dir < 0 ? _lug.atras : _lug.adelante).slice(-1)[0], f = function () { return VISTAS[l.tab](); }; f.vuelve = 1; var v = conLugar(l, f), vec = $("#vecina");
        vec.innerHTML = '<div class="vec-in" style="transform:translate3d(0,' + (-(l.y || 0)) + 'px,0)"><header class="cielo">' + v.cielo + '</header><main class="vec-vista">' + v.html + "</main></div>"; vec.hidden = false; cargarMiniaturas(vec);
      }
    }
    if (e.cancelable) e.preventDefault(); e.stopPropagation(); g.dx = dx; if (quieto()) return;
    var x = g.dir < 0 ? Math.max(0, dx) : Math.min(0, dx);
    if (g.capa) { if (g.capa.el) { g.capa.el.style.transition = "none"; g.capa.el.style.transform = "translate3d(" + x + "px,0,0)"; } return; }
    capas().forEach(function (k) { k.style.transition = "none"; k.style.transform = "translate3d(" + x + "px,0,0)"; }); $("#vecina").style.transform = "translate3d(" + (x + g.dir * innerWidth) + "px,0,0)";
  }, { passive: false, capture: true });
  var fin = function (e) {
    if (!g || !g.eje) { g = null; return; } var q = g; g = null; e.stopPropagation();
    var W = innerWidth, vale = e.type === "touchend" && (Math.abs(q.dx) > W * .3 || Math.abs(q.dx) / Math.max(1, e.timeStamp - q.t) > .4) && q.dx * -q.dir > 24;
    if (q.capa) { var el = q.capa.el; if (el) { el.style.transition = "transform var(--m-cambio) var(--c-salida)"; el.style.transform = ""; setTimeout(function () { el.style.transition = ""; }, 260); } if (vale) q.capa.cierra(); return; }
    if (quieto()) { if (vale) viajarLugar(q.dir); return; }
    var tr = "transform var(--m-pestana) var(--c-salida)", d = vale ? -q.dir * W : 0; capas().forEach(function (k) { k.style.transition = tr; k.style.transform = "translate3d(" + d + "px,0,0)"; }); var v = $("#vecina"); v.style.transition = tr; v.style.transform = "translate3d(" + (d + q.dir * W) + "px,0,0)";
    setTimeout(function () { if (vale) { ARENA.deslizada(d); viajarLugar(q.dir); } suelta(); }, 290);
  };
  document.addEventListener("touchend", fin, { capture: true }); document.addEventListener("touchcancel", fin, { capture: true });
}

/* ---------- Deslizar una fila a la izquierda ---------- */
var _desl = null;
function cerrarDesliz(ya) { var d = _desl; if (!d) return; _desl = null; d.fila.style.transition = ya || quieto() ? "" : "transform var(--m-pestana) var(--c-salida)"; d.fila.style.transform = ""; d.acc.classList.add("se-va"); setTimeout(function () { d.fila.style.transition = ""; d.acc.remove(); }, ya || quieto() ? 0 : 280); }
function accionesFila(f) {
  var a = f.dataset.a || "", id = a.slice(a.indexOf(":") + 1);
  if (a.indexOf("verPos:") === 0) { var p = porId(S.posiciones, id); return p && p.active && !p.candidata ? [["Actualizar", "fotoMes", function () { flujoCorte([id]); }], [esParado(S, p) ? "Meter" : "Comprar", "mas", function () { meterEn(p); }]] : null; }
  if (a.indexOf("editMov:") === 0) { var m = porId(S.movimientos, id); return m ? [["Repetir", "repetir", function () { repetirMov(m); }], ["Borrar", "borrar", function () { borrarMov(m); }, "mal"]] : null; }
  return null;
}
function meterEn(p) {
  if (esParado(S, p)) return flujoMovimiento(null, { verbo: "entro", hacia: p.id });
  var u = S.movimientos.filter(function (m) { return m.posId === p.id && m.kind === "buy" && m.counterId; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0], de = u && (porId(S.posiciones, u.counterId) || {}).active ? u.counterId : null;
  flujoMovimiento(null, de ? { verbo: "movi", desde: de, hacia: p.id } : { verbo: "entro", hacia: p.id });
}
function repetirMov(m) { var par = parDe(m), pre = { verbo: m.kind === "in" ? "entro" : m.kind === "out" ? "salio" : "movi", buf: centTexto(m.nat != null ? m.nat : m.amount).replace(/\./g, "").replace(/,00$/, "") }; if (par.desde) pre.desde = par.desde; if (par.hacia) pre.hacia = par.hacia; flujoMovimiento(null, pre); }
function borrarMov(m) { arenaDe("deshacer"); cambiar(function () { var v = porId(S.movimientos, m.id); if (v) aplicarMovObjetivo(S, v, -1); S.movimientos = S.movimientos.filter(function (x) { return x.id !== m.id; }); }, "Movimiento borrado"); }
function montarDeslizFilas() {
  var g = null, A = 152, tragaClic = 0;
  document.addEventListener("touchstart", function (e) {
    var dentro = _desl && _desl.acc.contains(e.target); if (_desl && !dentro) { cerrarDesliz(); tragaClic = performance.now() + 700; g = { muerto: 1 }; return; }
    g = null; if (e.touches.length !== 1 || dentro || $("#foco")) return; var f = e.target.closest && e.target.closest("#vista .fila[data-a]"), t = e.touches[0]; if (!f || t.clientX > innerWidth - 20 || t.clientX < 20) return;
    var l = accionesFila(f); if (l) g = { f: f, l: l, x: t.clientX, y: t.clientY, t: e.timeStamp, dx: 0 };
  }, { passive: true });
  document.addEventListener("touchmove", function (e) {
    if (!g || g.muerto) return; var t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.va) {
      if (Math.abs(dx) + Math.abs(dy) < 12) return; if (dx > 0 || -dx < 1.5 * Math.abs(dy) || !g.f.isConnected) { g = null; return; }
      g.va = true; var c = document.createElement("div"); c.className = "desl-acc"; c.innerHTML = g.l.map(function (x, k) { return '<button type="button" data-k="' + k + '" class="' + (x[3] || "") + '">' + icono(x[1], 20) + "<span>" + x[0] + "</span></button>"; }).join("");
      c.style.top = g.f.offsetTop + "px"; c.style.height = g.f.offsetHeight + "px"; g.f.parentNode.classList.add("con-desl"); g.f.parentNode.appendChild(c); _desl = { fila: g.f, acc: c, l: g.l };
      c.onclick = function (ev) { ev.stopPropagation(); var b = ev.target.closest("[data-k]"), d = _desl; if (!b || !d) return; cerrarDesliz(true); d.l[+b.dataset.k][2](); };
    }
    if (e.cancelable) e.preventDefault(); g.dx = Math.min(0, dx); var v = g.dx < -A ? -A - (-g.dx - A) * .25 : g.dx; g.f.style.transition = "none"; g.f.style.transform = "translate3d(" + v + "px,0,0)"; _desl.acc.style.setProperty("--ab", Math.min(1, -v / A));
  }, { passive: false });
  var fin = function (e) {
    var q = g; g = null; if (!q || !q.va || !_desl) return; var abre = e.type === "touchend" && (-q.dx > A * .45 || -q.dx / Math.max(1, e.timeStamp - q.t) > .45);
    if (!abre) return cerrarDesliz(); q.f.style.transition = "transform var(--m-pestana) var(--c-salida)"; q.f.style.transform = "translate3d(" + -A + "px,0,0)"; _desl.acc.style.setProperty("--ab", 1); vibrar("ligero");
  };
  document.addEventListener("touchend", fin, { passive: true }); document.addEventListener("touchcancel", fin, { passive: true });
  /* El toque que cierra una fila abierta no abre su ficha */
  document.addEventListener("click", function (e) { if (performance.now() < tragaClic || (_desl && !_desl.acc.contains(e.target))) { tragaClic = 0; cerrarDesliz(); e.preventDefault(); e.stopPropagation(); } }, true);
}

/* ---------- Foco: mantener el dedo en una posición ---------- */
function abrirFoco(f, id, conDedo) {
  var p = porId(S.posiciones, id), uc = estadoAlDia(S), e = uc && uc.v[id]; if (!p || !e || $("#foco") || incognito()) return;
  var r = f.getBoundingClientRect(), parado = esParado(S, p), t = totales(S, uc), y = parado ? null : rentaAnios(S, id)[0], el = document.createElement("div"), previo = document.activeElement; el.id = "foco"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", p.name);
  var dato = function (k, v, c) { return "<div><span>" + k + '</span><b class="num ' + (c || "") + '">' + v + "</b></div>"; };
  el.innerHTML = '<div class="foco-fila panel lista"></div><div class="foco-caja"><div class="foco-datos">' + (parado ? dato("Vale", eur(e.val, 2)) : dato("Aportado", eur(e.inv)) + dato(e.val < e.inv ? "Pierde" : "Gana", eurS(e.val - e.inv), sgn(e.val - e.inv)) + (y && y.pct != null ? dato("En " + y.anio, pctSigno(y.pct), sgn(y.pct)) : "")) + dato("Del total", pct(t.val ? e.val / t.val * 100 : 0)) + '</div><div class="foco-acc">' +
    [["act", "fotoMes", "Actualizar"], ["mas", "mas", parado ? "Meter" : "Comprar"], ["ven", parado ? "sacar" : "vender", parado ? "Sacar" : "Vender"]].map(function (x) { return '<button type="button" data-fo="' + x[0] + '">' + icono(x[1], 20) + "<span>" + x[2] + "</span></button>"; }).join("") + "</div></div>";
  var c = f.cloneNode(true); c.removeAttribute("data-a"); c.dataset.fo = "ver"; c.style.transform = ""; el.firstChild.appendChild(c); document.body.appendChild(el);
  var fila = el.firstChild, caja = el.lastChild, h = caja.offsetHeight, bajo = r.bottom + 10 + h < innerHeight - 20, top = Math.max(12, Math.min(innerHeight - r.height - 12, r.top)); if (!bajo && top - h - 10 < 12) { top = Math.max(12, innerHeight - r.height - h - 30); bajo = true; }
  fila.style.cssText = "left:" + r.left + "px;top:" + top + "px;width:" + r.width + "px"; caja.style.cssText = "left:" + r.left + "px;width:" + r.width + "px;top:" + (bajo ? top + r.height + 10 : top - h - 10) + "px;transform-origin:50% " + (bajo ? "0" : "100%");
  if (!quieto() && fila.animate) fila.animate([{ transform: "translateY(" + (r.top - top) + "px) scale(1)" }, { transform: "none" }], { duration: 340, easing: "cubic-bezier(.34,1.4,.64,1)" });
  void el.offsetWidth; el.classList.add("on"); f.style.visibility = "hidden"; vibrar("medio"); var listo = false, alza = function () { ["pointerup", "pointercancel"].forEach(function (k) { document.removeEventListener(k, alza, true); }); setTimeout(function () { listo = true; }, 60); }; ["pointerup", "pointercancel"].forEach(function (k) { document.addEventListener(k, alza, true); }); if (!conDedo) listo = true;
  var cierra = _focoCierra = function (luego) { if (_focoCierra !== cierra) return; _focoCierra = null; el.classList.remove("on"); f.style.visibility = ""; document.removeEventListener("keydown", tecla, true); setTimeout(function () { el.remove(); if (luego) luego(); else if (previo && previo.isConnected) previo.focus({ preventScroll: true }); }, quieto() ? 0 : 180); };
  var tecla = function (ev) { if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); cierra(); } }; document.addEventListener("keydown", tecla, true);
  el.onclick = function (ev) {
    ev.stopPropagation(); var b = ev.target.closest("[data-fo]"); if (!listo) return; /* el clic de soltar el dedo no elige, por mucho que lo mantengas */ if (!b) return cierra();
    cierra({ ver: function () { hojaVerPos(id); }, act: function () { flujoCorte([id]); }, mas: function () { meterEn(p); }, ven: function () { var nat = e.nat != null ? e.nat : e.val; flujoMovimiento(parado ? "out" : "sell", { posId: id, buf: centTexto(nat).replace(/\./g, ""), total: nat, units: e.units || null }); } }[b.dataset.fo]);
  };
}
var _focoCierra = null;
function cerrarFoco() { if (_focoCierra) _focoCierra(); }
function montarFoco() {
  var t = 0, p0 = null, traga = 0, quita = function () { clearTimeout(t); p0 = null; };
  document.addEventListener("pointerdown", function (e) {
    quita(); if (e.button || !e.target.closest) return; var f = e.target.closest('#vista .fila[data-a^="verPos:"]'); if (!f) return; p0 = [e.clientX, e.clientY];
    t = setTimeout(function () { p0 = null; if (_desl) return; traga = performance.now() + 1500; abrirFoco(f, f.dataset.a.slice(7), true); }, 480);
  }, { passive: true });
  document.addEventListener("pointermove", function (e) { if (p0 && Math.hypot(e.clientX - p0[0], e.clientY - p0[1]) > 9) quita(); }, { passive: true });
  ["pointerup", "pointercancel", "scroll"].forEach(function (k) { document.addEventListener(k, quita, { passive: true, capture: true }); });
  document.addEventListener("click", function (e) { if (performance.now() < traga && e.target.closest && e.target.closest("#vista .fila")) { traga = 0; e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener("contextmenu", function (e) { if (e.target.closest && e.target.closest('.fila[data-a^="verPos:"], #foco')) e.preventDefault(); });
}

/* ---------- Año a año ---------- */
function bloqueAnios(posId) {
  var l = rentaAnios(S, posId); if (!l.length) return "";
  var mx = Math.max.apply(null, l.map(function (x) { return Math.abs(x.pct || 0); }).concat([1]));
  return bloque("Año a año", '<div class="panel lista anios">' + l.map(function (x) {
    var sub = x.primera ? "desde " + mesAnio(x.desde) : x.parcial ? "hasta hoy" : "", w = Math.abs(x.pct || 0) / mx * 50, d = '<span class="an-a"><b class="num">' + x.anio + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + '</span><span class="an-b" aria-hidden="true"><i class="' + (x.pct < 0 ? "baja" : "") + '" style="width:' + w.toFixed(1) + '%"></i></span><span class="der"><b class="num ' + sgn(x.pct || 0) + '">' + (x.pct == null ? "pocos días" : pctSigno(x.pct)) + '</b><small class="num">' + eurS(x.gana) + "</small></span>";
    return posId ? '<div class="fila an">' + d + "</div>" : '<button type="button" class="fila an" data-anio="' + x.anio + '" aria-label="' + x.anio + ", " + (x.pct == null ? "" : pctSigno(x.pct)) + '. Ver cada inversión">' + d + icono("adelante", 16, "chev") + "</button>";
  }).join("") + "</div>" + (posId ? "" : '<p class="tiny">Cada año por separado y solo tus inversiones. Toca uno para ver cuánto rindió cada una.</p>'));
}
function hojaAnioRenta(y) {
  var d = rentaAnioPorPosicion(S, y); if (!d) return; var a = d.anio, uc = estadoAlDia(S), cob = a.cobrado;
  var h = '<div class="cas-cab"><div><span class="k">Ganó en ' + a.anio + '</span><b class="num ' + sgn(a.gana) + '">' + eurS(a.gana) + '</b></div><div><span class="k">Rentabilidad</span><b class="num ' + sgn(a.pct || 0) + '">' + (a.pct == null ? "—" : pctSigno(a.pct)) + "</b></div></div>" +
    '<div class="panel lista">' + d.filas.map(function (r) {
      return '<button type="button" class="fila" data-h="p:' + r.pos.id + '">' + identidadPos(r.pos) + '<span class="txt"><strong>' + esc(r.pos.name) + "</strong><small>" + (r.v0 ? "" : "desde " + fechaCorta(r.desde) + " · ") + (r.v1 ? "" : "hasta " + fechaCorta(r.hasta) + " · ") + "de media, " + eur(Math.max(0, r.media)) + '</small></span><span class="der"><span class="num ' + sgn(r.pct || 0) + '">' + (r.pct == null ? "pocos días" : pctSigno(r.pct)) + '</span><small class="num">' + eurS(r.gana) + "</small></span></button>"; }).join("") + "</div>" +
    '<p class="tiny">Del ' + fecha(a.a.date) + " al " + fecha(a.b.date) + ". Lo que ganó cada una, dividido entre lo que tuviste en ella de media: un euro que entró en julio cuenta la mitad que uno que estaba desde enero." + (cob ? " Incluye " + eur(cob) + " de dividendos e intereses." : "") + " No descuenta Hacienda.</p>" + '<p class="en-finanzas" style="margin-top:12px"><b>En finanzas:</b> rentabilidad anual ponderada por dinero, con el método Dietz modificado. La TIR, en cambio, junta todos los años en una sola cifra.</p>';
  h += '<button type="button" class="btn ancho" data-h="inf" style="margin-top:14px">' + icono("estrella", 18) + "Informe de " + a.anio + " en PDF</button>";
  abrirHoja("Tu dinero en " + a.anio, h, { alAccion: function (x) { if (x === "inf") return hojaInforme(a.anio); if (x.indexOf("p:") === 0) hojaVerPos(x.slice(2)); } });
}
if (typeof document !== "undefined") document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-anio]"); if (b) { e.stopPropagation(); e.preventDefault(); hojaAnioRenta(b.dataset.anio); } }, true);
function bloqueCompras(id) {
  var l = rentaCompras(S, id), p = porId(S.posiciones, id); if (!l.length) return S.movimientos.some(function (m) { return m.posId === id; }) ? bloque("Cada compra", '<p class="tiny" style="margin:0 2px">Con las participaciones apuntadas verás lo que ha rendido cada compra por separado.</p>') : "";
  var todas = ui.comprasTodas === id, v = todas ? l : l.slice(0, 4);
  return bloque("Cada compra", '<div class="panel lista">' + v.map(function (x) {
    return '<div class="fila"><span class="txt"><strong>' + (x.semilla ? "Lo que ya tenías" : fecha(x.date)) + '</strong><small class="num">' + eur(x.pago) + " → " + eur(x.vale) + '</small></span><span class="der"><span class="num ' + sgn(x.gana) + '">' + (x.pct == null ? "—" : pctSigno(x.pct)) + '</span><small class="num">' + eurS(x.gana) + "</small></span></div>"; }).join("") + "</div>" +
    (l.length > v.length ? '<button type="button" class="textlink" data-h="comprasTodas">Ver las ' + l.length + "</button>" : "") + '<p class="tiny">Lo que pagaste y lo que vale hoy cada una. Al vender salen primero las más antiguas (FIFO), como pide Hacienda.</p>');
}

/* ---------- Tu reparto se aleja ---------- */
function margenReparto() { var m = S.settings.margenReparto; return m == null ? 5 : m; }
function tareaReparto() {
  var P = S.planes[0], m = margenReparto(), uc = estadoAlDia(S); if (!P || !P.objetivo || !(m > 0) || !uc) return null; var peor = null, g = agrupar(S, uc, "familia");
  Object.keys(P.objetivo).forEach(function (k) { var f = porId(S.familias, k), x = g.filter(function (y) { return y.grupo.id === k; })[0]; if (!f) return; var d = (x ? x.peso : 0) - (P.objetivo[k] || 0); if (Math.abs(d) >= m && (!peor || Math.abs(d) > Math.abs(peor.d))) peor = { f: f, d: d, x: x ? x.peso : 0, o: P.objetivo[k] || 0 }; });
  return peor ? { id: "reparto", prio: 50, texto: peor.f.nombre + " pesa " + (peor.d > 0 ? "más" : "menos") + " de lo que querías", sub: "Un " + pct(peor.x) + " frente a tu " + pct(peor.o) + ". Se corrige solo con lo que metas", boton: "Ver cómo volver", accion: "verReparto" } : null;
}
ACC_EXTRA.verReparto = function () { ui.lab = "reparto"; ui.agrupar = "familia"; irA("patrimonio", "analisis"); };

/* ---------- Medidor de fluidez ---------- */
ACC_EXTRA.medirFluidez = function () {
  var antes = lugarActual(), r = [], cap = document.createElement("div"), sigue = true; cap.id = "medidor"; cap.innerHTML = "<span>Midiendo…</span>"; document.body.appendChild(cap);
  var mide = function (nombre, ms, cada) { return new Promise(function (ok) { var t0 = 0, u = 0, d = []; requestAnimationFrame(function paso(t) { if (!t0) t0 = t; else d.push(t - u); u = t; if (cada) cada((t - t0) / ms); if (t - t0 < ms && sigue) requestAnimationFrame(paso); else { d.sort(function (a, b) { return a - b; }); var s = d.reduce(function (a, b) { return a + b; }, 0) || 1; r.push({ n: nombre, fps: d.length / s * 1000, peor: d[d.length - 1] || 0, saltos: d.filter(function (x) { return x > 34; }).length }); ok(); } }); }); };
  var va = function (t, s, k) { return function () { ui.lab = k || ui.lab; irA(t, s, { sinAnim: true }); return new Promise(function (ok) { setTimeout(ok, 350); }); }; }, baja = function (q) { var d = desplazador(), m = Math.min(2600, d.scrollHeight - d.clientHeight); d.scrollTop = m * (q < .5 ? q * 2 : 2 - q * 2); }, t0 = performance.now(), pin = 0;
  va("inicio")().then(function () { return mide("Inicio, con la arena", 1800, function () { if (ARENA.lienzo()) ARENA.lienzo().despertar(); }); })
    .then(va("patrimonio", "resumen")).then(function () { return mide("Bajar por Resumen", 1800, baja); })
    .then(va("patrimonio", "movimientos")).then(function () { return mide("Bajar por Historial", 1800, baja); })
    .then(function () { var a = performance.now(); for (var i = 0; i < 6; i++) irA(i % 2 ? "patrimonio" : "objetivos", null, { sinAnim: true }); pin = (performance.now() - a) / 6; })
    .then(function () {
      cap.remove(); conLugar(antes, function () { pintar(); }); var media = r.reduce(function (a, x) { return a + x.fps; }, 0) / r.length, mal = r.reduce(function (a, x) { return a + x.saltos; }, 0), ua = navigator.userAgent, ios = (ua.match(/OS (\d+[_\d]*) like Mac/) || [])[1], and = (ua.match(/Android ([\d.]+)/) || [])[1];
      abrirHoja("Fluidez", '<div class="cas-cab"><div><span class="k">Imágenes por segundo</span><b class="num">' + Math.round(media) + '</b></div><div><span class="k">Tirones</span><b class="num">' + mal + "</b></div></div>" + '<div class="panel lista">' + r.map(function (x) { return '<div class="fila"><span class="txt"><strong>' + x.n + "</strong><small>la más lenta, " + Math.round(x.peor) + ' ms</small></span><span class="der num">' + Math.round(x.fps) + "</span></div>"; }).join("") +
        '<div class="fila"><span class="txt"><strong>Pintar una pantalla</strong><small>media de seis</small></span><span class="der num">' + Math.round(pin) + ' ms</span></div></div><p class="tiny">' + (mal < 4 && media > 50 ? "Va fluida." : "Hay margen: mándame una captura de esta pantalla y lo ajusto.") + " M1M0NEY " + APP_VERSION + " · " + (ios ? "iOS " + ios.replace(/_/g, ".") : and ? "Android " + and : "ordenador") + " · " + innerWidth + "×" + innerHeight + " a " + (devicePixelRatio || 1) + "x · " + (matchMedia("(display-mode: standalone)").matches || navigator.standalone ? "instalada" : "en el navegador") + ".</p><p class=\"tiny\">Se mide aquí y no se envía a ningún sitio.</p>", {});
    });
};
