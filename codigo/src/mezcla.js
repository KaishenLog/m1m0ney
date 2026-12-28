/* =========================================================================
   2.20 · «Tu mezcla», fases 2 a 5: abanico del lápiz, panel de dibujo, cajón de serie y capas, tabla que sube,
   Cruzar gráficos (enlazados, superpuestas y cifras), teclado y chuleta. Ningún cálculo de la app cambia.
   ========================================================================= */

/* ---------- Abanico: 8 herramientas en dos anillos de cuarto de círculo alrededor del lápiz ---------- */
var ABANICO_R = [112, 196];
function abanicoHtml() {
  var D = dibEstado();
  return '<div class="dib-abanico" role="toolbar" aria-label="Herramientas de dibujo"><button type="button" class="dib-velo" data-hud="dibAbanico" tabindex="-1" aria-label="Cerrar las herramientas"></button>' +
    DIB_HERR.map(function (h, i) {
      var anillo = i < 4 ? 0 : 1, ang = (i % 4) * 30 * Math.PI / 180, r = ABANICO_R[anillo], x = -r * Math.cos(ang), y = -r * Math.sin(ang);
      return '<button type="button" class="dib-h' + (D.herr === h[0] && D.elegida ? " on" : "") + '" style="--x:' + x.toFixed(1) + "px;--y:" + y.toFixed(1) + "px;--k:" + i + '" data-hud="dibH:' + h[0] + '" aria-pressed="' + (D.herr === h[0]) + '" aria-label="' + h[1] + " (" + h[2] + ')">' + dibIco(h[3]) + "<small>" + h[1] + "</small></button>";
    }).join("") + '<button type="button" class="dib-cierra" data-hud="dibAbanico" aria-label="Cerrar las herramientas">' + ICO_X + "</button></div>";
}
function pintarAbanico(foco) {
  if (!HUD) return; var u = HUD.el.querySelector(".hud-util"), v = u.querySelector(".dib-abanico"), fab = u.querySelector(".hud-fab"), D = dibEstado(); if (v) v.remove();
  if (fab) { fab.setAttribute("aria-pressed", String(!!D.on)); fab.setAttribute("aria-expanded", String(!!D.abanico)); fab.setAttribute("aria-label", D.abanico ? "Cerrar las herramientas" : "Dibujar (D) · abre las herramientas"); }
  if (!D.abanico || !fab) return;
  var o = hudOrigen(fab), b = hudOrigen(u);
  u.insertAdjacentHTML("beforeend", abanicoHtml());
  var a = u.querySelector(".dib-abanico"); a.style.setProperty("--ox", (o.u - b.u + fab.offsetWidth / 2) + "px"); a.style.setProperty("--oy", (o.v - b.v + fab.offsetHeight / 2) + "px");
  if (foco) hudFoco(".dib-abanico .dib-h");
}
function dibSalir() { var D = dibEstado(); D.on = false; D.abanico = false; D.elegida = false; D.sel = null; D.pend = null; D.tmp = null; D.herr = "cursor"; D.fijo = false; hudPintar(); hudFoco('[data-hud="dibujar"]'); }
/* El lápiz: abre el abanico; con él abierto, lo cierra (y si no elegiste nada, vuelve a consultar). */
function tocarLapiz() {
  var D = dibEstado();
  if (!D.on) { D.on = true; D.elegida = false; D.abanico = true; HUD.sel = null; HUD.med = null; HUD.hoja = null; hudPintar(); return pintarAbanico(true); }
  if (D.abanico) { D.abanico = false; if (!D.elegida && !D.sel) return dibSalir(); return pintarAbanico(); }
  D.abanico = true; pintarAbanico(true);
}
/* Toque largo en el lápiz: a dibujar con la última herramienta, sin abanico. */
function lapizLargo() {
  var fab = HUD.el.querySelector(".hud-fab"); if (!fab) return;
  var t = null, x = 0, y = 0, fuera = function () { clearTimeout(t); t = null; };
  fab.addEventListener("pointerdown", function (e) { x = e.clientX; y = e.clientY; fuera(); t = setTimeout(function () { t = null; if (!HUD) return; var D = dibEstado(); HUD.ignorarClick = true; setTimeout(function () { if (HUD) HUD.ignorarClick = false; }, 600); D.on = true; D.elegida = true; D.abanico = false; D.herr = D.ultima || "tendencia"; D.sel = null; hudPintar(); vibrar("medio"); }, 450); });
  fab.addEventListener("pointermove", function (e) { if (t && Math.hypot(e.clientX - x, e.clientY - y) > 10) fuera(); });
  fab.addEventListener("pointerup", fuera); fab.addEventListener("pointercancel", fuera); fab.addEventListener("contextmenu", function (e) { e.preventDefault(); });
}

/* ---------- El panel de lectura, en modo dibujo ---------- */
function hudLectDibujo() {
  var D = dibEstado(), d = HUD.d, n = dibLista().length, k = HUD.sel != null ? HUD.sel : d.val[d.val.length - 1], pr = HUD.modo === "precio", o = dibLista().filter(function (x) { return x.id === D.sel; })[0];
  var b = function (cmd, ic, txt, aria, dis, on) { return '<button type="button" class="hud-btn dib-p" data-hud="' + cmd + '" aria-label="' + aria + '"' + (dis ? " disabled" : "") + (on != null ? ' aria-pressed="' + on + '"' : "") + ">" + ic + "<span>" + txt + "</span></button>"; };
  return '<div class="dib-cab"><b class="hud-cifra">' + eur(hudA(k), 2) + "</b><span>" + (n === 1 ? "1 dibujo" : n + " dibujos") + '</span></div><div class="dib-dock">' +
    b("dibDeshacer", ICO_DESHACER, "Deshacer", "Deshacer (Ctrl+Z)", !D.hist.length) + b("dibIman", ICO_IMAN, "Imán", "Imán a tus fotos (I)", false, D.iman) +
    b("dibBorrarTodo", ICO_PAPELERA, D.confirmar ? "¿Los " + n + "?" : "Borrar todo", D.confirmar ? "Confirma: borrar los " + n + " dibujos" : "Borrar todos los dibujos de esta serie", !n) +
    b("dibListo", dibIco('<path d="M5 12l5 5L20 7"/>'), "Listo", "Listo: volver a consultar", false) + "</div>" +
    '<p class="dib-linea" role="status">' + (D.aviso ? esc(D.aviso) : o ? "<b>" + DIB_NOMBRE[o.tipo] + "</b> elegida: arrástrala o mueve sus puntos" : D.herr === "cursor" ? "Toca un dibujo para elegirlo, o el lápiz para otra herramienta" :
      "<b>" + (DIB_NOMBRE[D.herr] || "") + "</b>: " + (DIB_DOS[D.herr] ? "arrastra de un punto a otro" : D.herr === "nota" ? "toca donde quieras la nota" : "toca donde la quieras")) + "</p>";
}

/* ---------- Cajón del borde derecho: serie y capas juntas ---------- */
function hudCajon(cab, series) {
  var capas = "";
  if (!HUD.cmp) capas = '<div class="hud-et hud-sec" id="hudSecCapas">Capas</div><div class="hud-capas">' + CAPAS_HUD.map(function (c) {
    var us = hudCapaUsable(c[0]), on = !!(HUD.capas[c[0]] && us);
    return '<button type="button" class="hud-op hud-casilla' + (on ? " on" : "") + '" role="checkbox" aria-checked="' + on + '" data-hud="capa:' + c[0] + '" aria-pressed="' + on + '"' + (us ? "" : " disabled") + "><i></i><span>" + c[1] + "</span></button>"; }).join("") + "</div>" +
    '<p class="hud-nota">Proyección: tu aportación media de 12 meses (' + eur(HUD.d.proy ? HUD.d.proy.aport : Math.max(0, HUD.fuente.tipo === "total" ? mediaInvertida(S, 12) : 0)) + ") y tres rentabilidades de Ajustes. No es una previsión.</p>" +
    '<button type="button" class="hud-op" data-hud="chuleta"><span>Gestos y teclas</span><small>?</small></button>';
  return '<button type="button" class="hud-tapa" data-hud="cerrarHoja" tabindex="-1" aria-label="Cerrar"></button><div class="hud-hoja hud-cajon hud-panel' + (HUD.hojaNueva ? " abre" : "") + '" role="dialog" aria-label="Serie y capas">' + cab("Serie") + '<div class="hud-hoja-cuerpo">' + series + capas + "</div></div>";
}
function abrirCajon(por) { HUD.hoja = por; HUD.hojaNueva = true; hudPintar(); HUD.hojaNueva = false; if (por === "capas") { var s = HUD.el.querySelector("#hudSecCapas"); if (s) s.scrollIntoView({ block: "start" }); } }
/* Desde menos de 20 px del borde derecho hacia la izquierda (en horizontal, solo con el botón: ahí manda la isla). */
function gestoBorde() {
  var el = HUD.el, x0 = null, y0 = 0; if (HUD.giro || HUD.borde) return; HUD.borde = true;
  el.addEventListener("pointerdown", function (e) { x0 = HUD && !HUD.giro && !HUD.hoja && !HUD.cmp && HUD.vista === "grafico" && e.clientX > innerWidth - 20 ? e.clientX : null; y0 = e.clientY; if (x0 != null) HUD.enBorde = true; }, true);
  el.addEventListener("pointermove", function (e) { if (x0 == null || !HUD) return; if (x0 - e.clientX > 26 && Math.abs(e.clientY - y0) < 60) { x0 = null; HUD.enBorde = false; HUD.ignorarClick = true; setTimeout(function () { if (HUD) HUD.ignorarClick = false; }, 350); abrirCajon("capas"); } }, true);
  var fin = function () { x0 = null; setTimeout(function () { if (HUD) HUD.enBorde = false; }, 0); };
  el.addEventListener("pointerup", fin, true); el.addEventListener("pointercancel", fin, true);
}
/* La tabla sube desde la fila de abajo y baja arrastrando su cabecera. */
function gestoTabla() {
  var arrastra = function (el, umbral, hecho) { if (!el) return; var y0 = null; el.addEventListener("pointerdown", function (e) { y0 = hudPunto(e.clientX, e.clientY).v; }); el.addEventListener("pointermove", function (e) { if (y0 == null) return; var dy = hudPunto(e.clientX, e.clientY).v - y0; if (umbral < 0 ? dy < umbral : dy > umbral) { y0 = null; HUD.ignorarClick = true; setTimeout(function () { if (HUD) HUD.ignorarClick = false; }, 350); hecho(); } }); ["pointerup", "pointercancel"].forEach(function (t) { el.addEventListener(t, function () { y0 = null; }); }); };
  if (HUD.vista === "grafico") arrastra(HUD.el.querySelector(".hud-pie2"), -24, function () { verTabla(true); });
  else arrastra(HUD.el.querySelector(".hud-tabla-bar"), 40, function () { verTabla(false); });
}
function verTabla(si) { HUD.vista = si ? "tabla" : "grafico"; HUD.hoja = null; HUD.hojaNueva = true; hudPintar(); HUD.hojaNueva = false; hudFoco('[data-hud^="vista"]'); }

/* ---------- Proyección: el panel dice cuándo llegas ---------- */
function hudLectProyeccion() {
  var P = HUD.d.proy, o = hudObjetivos(HUD.fuente)[0]; if (!P || !o) return "";
  var ll = hudLlegas(o.meta), tx = function (x) { return x ? (x.m === 0 ? "ya" : hudMes(hudISO(x.t))) : "más de 8 años"; };
  return '<div class="hud-et hud-oro">Siguiente · ' + esc(tituloVisible(o.titulo)) + '</div><div class="hud-cifra hud-grande hud-oro">' + tx(ll.opt) + (tx(ll.opt) === tx(ll.pru) ? "" : " – " + tx(ll.pru)) + "</div>" +
    '<div class="hud-l3">Cuándo llegas con ' + eur(P.aport) + " al mes, del optimista al prudente. Con la media (" + numTexto(P.r.media) + " %): <b>" + tx(ll.med) + "</b>. Estimación, no promesa.</div>";
}

/* Si al escribir el panel el gráfico ha cambiado de tamaño, se vuelve a dibujar ya, sin esperar al siguiente fotograma. */
function hudEncaja() { var g = HUD && HUD.el.querySelector(".hud-graf"); if (g && HUD.G && (g.clientWidth !== HUD.G.W || g.clientHeight !== HUD.G.H) && g.clientHeight > 120) { hudDibujar(); if (HUD.cmp && HUD.cmp.modo === "cruzar") cruzReticula(); } }

/* ---------- Cruzar gráficos ---------- */
var CRUZ_VISTAS = [["enlazados", "Enlazados"], ["superpuestas", "Superpuestas"], ["cifras", "Cifras"]], CRUZ_MAX = 3;
function cruzPref() { var c = S.settings.cruzar; return c && typeof c === "object" ? c : {}; }
function cruzGuardar(x) { S.settings.cruzar = Object.assign({ vista: "enlazados", series: [], tend: {} }, cruzPref(), x); guardar(); }
function cruzSeriesGuardadas() {
  return (cruzPref().series || []).map(hudDeKey).filter(function (f) { return f.tipo === "total" || Object.keys(idsDeFuente(S, f)).length; }).slice(0, CRUZ_MAX);
}
function cruzVista() { var v = cruzPref().vista; return CRUZ_VISTAS.some(function (x) { return x[0] === v; }) ? v : "enlazados"; }
function cruzTendencia(key) { var l = tendenciasDe(S, key), id = (cruzPref().tend || {})[key]; return { lista: l, elegida: l.filter(function (x) { return x.id === id; })[0] || l[l.length - 1] || null }; }
/* Datos de las 2 o 3 series en la ventana que ves. En «Superpuestas», todas desde el mismo inicio. */
function cruzDatos() {
  var C = HUD.cmp, vista = cruzVista(), desde = hudISO(HUD.win.t0), hasta = hudISO(HUD.win.t1), comun = null;
  var hacer = function (d0) { return C.series.slice(0, CRUZ_MAX).map(function (f) { return Object.assign({ f: f, key: hudKey(f) }, cruzarSerie(S, f, d0, hasta)); }); };
  var l = hacer(desde);
  if (vista === "superpuestas") { comun = inicioComun(l); if (comun && comun > desde) l = hacer(comun); }
  l.forEach(function (s, i) {
    s.i = i; s.nombre = hudNombreSerie(s.f); s.color = CMP_COL[i]; s.forma = CMP_FORMA[i];
    var t = cruzTendencia(s.key); s.tend = t.elegida; s.nTend = t.lista.length; s.ritmo = t.elegida ? medirTendencia(s.vivos, t.elegida.t0, t.elegida.t1) : null;
  });
  return { series: l, comun: comun, vista: vista, tarde: !!comun && comun > (l[0] && HUD.d.cs.filter(function (c) { return c.date >= desde; })[0] || { date: desde }).date };
}
function pctCruz(v, dec) { return v == null ? "—" : pctSigno(v); }
function cruzFechaTxt(t) { return hudMes(hudISO(t)); }
function cruzPintar() {
  var el = HUD.el, g = HUD.giro, X = HUD.cruz = cruzDatos(), v = X.vista;
  var pocas = X.series.filter(function (s) { return s.vivos.length >= 2; }).length < 1;
  var sel = '<div class="hud-seg cz-vistas" role="group" aria-label="Cómo verlo">' + CRUZ_VISTAS.map(function (x) { return '<button type="button" class="hud-btn" data-hud="cruzVista:' + x[0] + '" aria-pressed="' + (v === x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>";
  var cuerpo;
  if (pocas) cuerpo = '<div class="cz-vacio"><b>Aún no hay dos fotos en este rango</b><p>Con la próxima foto aparecerá la línea. Prueba con un rango más largo.</p></div>';
  else if (v === "cifras") cuerpo = cruzTablaHtml(X);
  else cuerpo = (v === "superpuestas" ? '<div class="cz-ley"></div>' : "") + '<div class="hud-graf" role="img" aria-label="' + esc(cruzResumen(X)) + '"><svg class="hud-svg" aria-hidden="true"></svg></div>' + (v === "superpuestas" ? cruzTendHtml(X) : "");
  el.querySelector(".hud-util").innerHTML = hudCmpCab() + sel + '<div class="hud-cuerpo cz-cuerpo cz-' + v + '">' + cuerpo + "</div>" + (g ? "" : hudRangos()) +
    '<div class="hud-pie2"><p class="hud-ayuda cz-nota">' + (v === "enlazados" ? "Cada panel, con su escala. El % es el cambio desde el inicio e incluye lo aportado." : v === "superpuestas" ? "Rendimiento sin lo aportado" + (X.tarde ? ", desde " + hudMes(X.comun) + ", cuando ya existían todas" : "") + "." : "* Cambio incluye lo aportado; Rendimiento, no.") + "</p>" + (g ? "" : hudGira()) + "</div>" +
    (HUD.hoja ? hudCmpHoja() : "") + '<div class="hud-vivo" aria-live="polite"></div>';
  if (!pocas && v !== "cifras") { cruzDibujar(); cruzReticula(); hudEncaja(); hudGestos(); }
  hudCabGesto();
  if (HUD.ro) HUD.ro.disconnect();
}
function cruzResumen(X) { return "Cruzar " + X.series.map(function (s) { return s.nombre + ": " + (X.vista === "superpuestas" ? "rendimiento " + pctCruz(s.rend) : "de " + eur(s.inicio || 0) + " a " + eur(s.fin || 0)); }).join("; ") + ". En Cifras está la tabla."; }
function cruzEjeX(G, w, y) {
  var span = (w.t1 - w.t0) / (30.44 * 864e5), am = (G.W - G.pl - G.pr) / Math.max(span, 1), cada = am * 3 >= 44 ? 3 : am * 6 >= 44 ? 6 : am * 12 >= 44 ? 12 : 24, h = "", dm = new Date(w.t0);
  for (var t = Date.UTC(dm.getUTCFullYear(), dm.getUTCMonth() + 1, 1); t <= w.t1; t = hudMasMeses(t, 1)) {
    var D = new Date(t), m = D.getUTCMonth(), ix = D.getUTCFullYear() * 12 + m; if (cada >= 12 ? (m !== 0 || D.getUTCFullYear() % (cada / 12)) : ix % cada) continue;
    var x = G.x(t); if (x < G.pl + 10 || x > G.W - G.pr - 10) continue; h += '<text class="hud-eje" x="' + x.toFixed(1) + '" y="' + y + '" text-anchor="middle">' + HUD_M[m] + " " + String(D.getUTCFullYear()).slice(2) + "</text>";
  }
  return h;
}
function cruzDibujar() {
  var X = HUD.cruz, g = HUD.el.querySelector(".hud-graf"); if (!X || !g) return;
  var W = Math.max(120, g.clientWidth), H = Math.max(120, g.clientHeight), svg = g.querySelector(".hud-svg"), w = HUD.win, G = { W: W, H: H, pl: 12, pr: 60, pt: 6, pb: 24 };
  G.x = function (t) { return G.pl + (t - w.t0) / (w.t1 - w.t0 || 1) * (W - G.pl - G.pr); }; G.tDeX = function (x) { return w.t0 + (x - G.pl) / (W - G.pl - G.pr) * (w.t1 - w.t0); };
  G.vis = HUD.d.val.filter(function (k) { return HUD.d.ts[k] >= w.t0 - 864e5 && HUD.d.ts[k] <= w.t1 + 864e5; }); G.fmt = pctSigno; HUD.G = G;
  var linea = function (s, y, campo) { var h = "", abierta = false; s.puntos.forEach(function (p) { if (!p || p[campo] == null) { abierta = false; return; } h += (abierta ? "L" : "M") + G.x(hudT(p.fecha)).toFixed(1) + " " + y(p[campo]).toFixed(1); abierta = true; }); return h; };
  var out = "", n = X.series.length;
  if (X.vista === "enlazados") {
    var cabH = 38, hueco = 10, alto = (H - G.pb - hueco * (n - 1)) / n; X.paneles = [];
    X.series.forEach(function (s, i) {
      var y0 = i * (alto + hueco), a = y0 + cabH, b = y0 + alto - 4, vals = s.vivos.map(function (p) { return p.vale; }), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals); if (!vals.length) { lo = 0; hi = 1; } if (hi === lo) { hi += Math.max(1, Math.abs(hi) * .05); lo -= Math.max(1, Math.abs(lo) * .05); }
      var pad = (hi - lo) * .06; lo -= pad; hi += pad; var Y = function (v) { return b - (v - lo) / (hi - lo) * (b - a); }; X.paneles.push({ y: Y, y0: y0, a: a, b: b });
      out += '<rect class="cz-panel" x="0.5" y="' + (y0 + .5).toFixed(1) + '" width="' + (W - 1) + '" height="' + (alto - 1).toFixed(1) + '" rx="16"/>' + hudForma(s.forma, 19, y0 + 18, 5, s.color) + '<text class="cz-nom" x="32" y="' + (y0 + 22) + '" fill="' + s.color + '">' + esc(s.nombre.length > 18 ? s.nombre.slice(0, 17) + "…" : s.nombre) + '</text><text class="cz-val" data-cz="' + i + '" x="' + (W - 12) + '" y="' + (y0 + 22) + '" text-anchor="end"></text>';
      if (!vals.length) { out += '<text class="hud-eje" x="' + W / 2 + '" y="' + ((a + b) / 2) + '" text-anchor="middle">Sin fotos en este rango</text>'; return; }
      var paso = hudPaso((hi - lo) / 2); for (var v = Math.ceil(lo / paso) * paso; v <= hi; v += paso) { var yy = Y(v); if (yy < a + 4 || yy > b) continue; out += '<line class="hud-eje-l" x1="' + G.pl + '" x2="' + (W - G.pr) + '" y1="' + yy.toFixed(1) + '" y2="' + yy.toFixed(1) + '"/><text class="hud-eje" x="' + (W - G.pr + 6) + '" y="' + (yy + 4).toFixed(1) + '">' + hudEje(v) + "</text>"; }
      out += '<path class="cmp-linea" stroke="' + s.color + '" d="' + linea(s, Y, "vale") + '"/>';
      if (s.ritmo) {
        var o = s.tend.o, va = function (t) { if (s.tend.modo === "valor") return o.a.v + (o.b.v - o.a.v) * (t - o.a.t) / (o.b.t - o.a.t); return cruzValeEn(s.vivos, t); };
        var ya = Y(va(s.ritmo.t0)), yb = Y(va(s.ritmo.t1)), cl = function (q) { return Math.max(a - 2, Math.min(b, q)); };
        out += '<line class="cz-tend" stroke="' + s.color + '" x1="' + G.x(s.ritmo.t0).toFixed(1) + '" y1="' + cl(ya).toFixed(1) + '" x2="' + G.x(s.ritmo.t1).toFixed(1) + '" y2="' + cl(yb).toFixed(1) + '"/><text class="cz-ritmo" x="' + (G.x(s.ritmo.t0) + 4).toFixed(1) + '" y="' + Math.max(a + 10, cl(ya) - 8).toFixed(1) + '">' + pctSigno(s.ritmo.anual) + " al año</text>";
      }
    });
    out += cruzEjeX(G, w, H - 7);
  } else {
    G.pt = 10; var lo2 = 0, hi2 = 0; X.series.forEach(function (s) { s.vivos.forEach(function (p) { if (p.rend != null) { lo2 = Math.min(lo2, p.rend); hi2 = Math.max(hi2, p.rend); } }); }); if (hi2 === lo2) { hi2 += 1; lo2 -= 1; } var pd = (hi2 - lo2) * .08; lo2 -= pd; hi2 += pd;
    G.y = function (v) { return G.pt + (1 - (v - lo2) / (hi2 - lo2)) * (H - G.pt - G.pb); }; var ps = hudPaso((hi2 - lo2) / 4);
    for (var q = Math.ceil(lo2 / ps) * ps; q <= hi2; q += ps) out += '<line class="' + (Math.abs(q) < 1e-9 ? "cmp-cero" : "hud-eje-l") + '" x1="' + G.pl + '" x2="' + (W - G.pr) + '" y1="' + G.y(q).toFixed(1) + '" y2="' + G.y(q).toFixed(1) + '"/><text class="hud-eje" x="' + (W - G.pr + 6) + '" y="' + (G.y(q) + 4).toFixed(1) + '">' + (q > 0 ? "+" : q < 0 ? "−" : "") + numES(Math.abs(q), ps < 1 ? 1 : 0) + " %</text>";
    X.series.forEach(function (s) {
      out += '<path class="cmp-linea" stroke="' + s.color + '" d="' + linea(s, G.y, "rend") + '"/>'; var u = s.vivos[s.vivos.length - 1]; if (u && u.rend != null) out += hudForma(s.forma, G.x(hudT(u.fecha)), G.y(u.rend), 5, s.color);
      if (s.ritmo) out += '<line class="cz-tend" stroke="' + s.color + '" x1="' + G.x(s.ritmo.t0).toFixed(1) + '" y1="' + G.y((indiceEn(s.vivos, s.ritmo.t0) - 1) * 100).toFixed(1) + '" x2="' + G.x(s.ritmo.t1).toFixed(1) + '" y2="' + G.y((indiceEn(s.vivos, s.ritmo.t1) - 1) * 100).toFixed(1) + '"/>';
    });
    out += cruzEjeX(G, w, H - 7);
  }
  svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("width", W); svg.setAttribute("height", H); svg.innerHTML = out + '<g class="cz-ret"></g>';
}
function cruzValeEn(vivos, t) { for (var i = 0; i < vivos.length; i++) { var T = hudT(vivos[i].fecha); if (T >= t) { if (T === t || !i) return vivos[i].vale; var a = vivos[i - 1], Ta = hudT(a.fecha); return a.vale + (vivos[i].vale - a.vale) * (t - Ta) / (T - Ta); } } return vivos.length ? vivos[vivos.length - 1].vale : 0; }
/* Una sola retícula: todos los paneles marcan la misma foto. Con dos dedos, el cambio entre las dos fechas. */
function cruzReticula() {
  var X = HUD.cruz, G = HUD.G, g = HUD.el.querySelector(".cz-ret"); if (!X || !g || !G) return;
  var ks = HUD.med ? [HUD.med.a, HUD.med.b] : HUD.sel != null ? [HUD.sel] : [], cs = HUD.d.cs, en = function (s, k) { var id = cs[k] && cs[k].id; return s.vivos.filter(function (p) { return p.corteId === id; })[0] || null; }, h = "", leido = [];
  ks.forEach(function (k) {
    var x = G.x(HUD.d.ts[k]).toFixed(1); h += '<line class="hud-guia-v" x1="' + x + '" x2="' + x + '" y1="0" y2="' + (G.H - G.pb) + '"/>';
    X.series.forEach(function (s, i) { var p = en(s, k); if (!p) return; var y = X.vista === "enlazados" ? X.paneles[i].y(p.vale) : p.rend == null ? null : G.y(p.rend); if (y != null) h += hudForma(s.forma, +x, y, 5.5, s.color); });
    var t = hudFechaEt(cs[k].date), tw = t.length * 7 + 14, tx = Math.max(2, Math.min(G.W - tw - 2, +x - tw / 2)); h += '<rect class="cz-fecha" x="' + tx.toFixed(1) + '" y="' + (G.H - 21) + '" width="' + tw + '" height="19" rx="6"/><text class="cz-fecha-t" x="' + (tx + tw / 2).toFixed(1) + '" y="' + (G.H - 7.5) + '" text-anchor="middle">' + t + "</text>";
  });
  g.innerHTML = h;
  var filas = X.series.map(function (s, i) {
    var a = HUD.med ? en(s, HUD.med.a) : s.vivos[0], b = HUD.med ? en(s, HUD.med.b) : HUD.sel != null ? en(s, HUD.sel) : s.vivos[s.vivos.length - 1], txt = "—", pct = null;
    if (X.vista === "enlazados") { if (b) { pct = a && a.vale > 0 ? (b.vale / a.vale - 1) * 100 : null; txt = (HUD.med ? eurS(b.vale - (a ? a.vale : 0)) : eur(b.vale)) + (pct == null ? "" : " · " + pctSigno(pct)); } var el = HUD.el.querySelector('[data-cz="' + i + '"]'); if (el) el.textContent = txt; }
    else if (b && b.rend != null) txt = pctSigno(HUD.med ? (a && a.indice > 0 ? (b.indice / a.indice - 1) * 100 : null) || 0 : b.rend);
    leido.push(s.nombre + " " + txt); return { s: s, txt: txt };
  });
  var ley = HUD.el.querySelector(".cz-ley");
  if (ley) ley.innerHTML = '<div class="hud-et">' + (HUD.med ? hudCmpFechaK(HUD.med.a) + " → " + hudCmpFechaK(HUD.med.b) : HUD.sel != null ? hudCmpFechaK(HUD.sel) : "Rendimiento desde " + hudMes(X.comun || hudISO(HUD.win.t0))) + "</div>" + filas.map(function (f) { return '<div class="cz-fila">' + hudFormaIco(f.s.forma, f.s.color) + "<span>" + esc(f.s.nombre) + '</span><b class="hud-cifra">' + f.txt + "</b></div>"; }).join("");
  if (ks.length) hudVivo((HUD.med ? "De " + cs[ks[0]].date + " a " + cs[ks[1]].date : fecha(cs[ks[0]].date)) + ": " + leido.join(", "));
}
/* Debajo de Superpuestas: la tendencia de cada serie, medida sobre su rendimiento para que se puedan comparar. */
function cruzTendHtml(X) {
  return '<div class="cz-tabla-t hud-panel"><div class="cz-tcab"><span>Tendencia dibujada</span><span>Total</span><span>Al año</span></div>' + X.series.map(function (s) {
    var r = s.ritmo, n = hudFormaIco(s.forma, s.color) + "<span>" + esc(s.nombre);
    if (!s.tend) return '<button type="button" class="cz-tfila sin" data-hud="cruzTraza:' + esc(s.key) + '">' + n + "<small>Sin tendencia · dibuja una ›</small></span></button>";
    return '<button type="button" class="cz-tfila" data-hud="cruzTend:' + esc(s.key) + '"' + (s.nTend > 1 ? ' aria-label="' + esc(s.nombre) + ": elegir entre " + s.nTend + ' tendencias"' : "") + ">" + n + "<small>" + (r ? cruzFechaTxt(r.t0) + " → " + cruzFechaTxt(r.t1) + (r.recortada ? " · recortada" : "") : "fuera de este rango") + (s.nTend > 1 ? " · 1 de " + s.nTend + " ›" : "") + '</small></span><b class="hud-cifra">' + (r ? pctSigno(r.total) : "—") + '</b><b class="hud-cifra hud-acento">' + (r ? pctSigno(r.anual) : "—") + "</b></button>";
  }).join("") + "</div>";
}
function cruzFilas(X) {
  var mes = function (m) { return m ? pctSigno(m.pct) + " · " + hudMes(m.fecha) : "—"; }, E = function (c) { return c == null ? "—" : eur(c); };
  return [["Inicio", function (s) { return E(s.inicio); }], ["Fin", function (s) { return s.vivos.length ? E(s.fin) : "—"; }], ["Cambio *", function (s) { return s.cambio == null ? "—" : eurS(s.cambio); }], ["Cambio % *", function (s) { return pctCruz(s.cambioPct); }],
    ["Rendimiento", function (s) { return pctCruz(s.rend); }], ["Mejor mes", function (s) { return mes(s.mejor); }], ["Peor mes", function (s) { return mes(s.peor); }],
    ["Mayor caída", function (s) { return !s.caida ? "—" : s.caida.pct < -0.05 ? pctSigno(s.caida.pct) + " · " + hudMes(s.caida.fecha) : "sin caídas"; }], ["Tendencia al año", function (s) { return s.ritmo ? pctSigno(s.ritmo.anual) : "—"; }]]
    .map(function (f) { return [f[0]].concat(X.series.map(f[1])); });
}
function cruzTablaHtml(X) {
  return '<div class="cz-cifras"><table class="hud-tabla"><thead><tr><th scope="col"><span class="hud-sr">Cifra</span></th>' + X.series.map(function (s) { return '<th scope="col" style="color:' + s.color + '">' + hudFormaIco(s.forma, s.color) + esc(s.nombre) + "</th>"; }).join("") + "</tr></thead><tbody>" +
    cruzFilas(X).map(function (f) { return '<tr><th scope="row">' + f[0] + "</th>" + f.slice(1).map(function (c) { var p = String(c).split(" · "); return '<td class="hud-cifra">' + p[0] + (p[1] ? "<small>" + p[1] + "</small>" : "") + "</td>"; }).join("") + "</tr>"; }).join("") + '</tbody></table></div><button type="button" class="hud-btn hud-largo" data-hud="cruzCopiar">Copiar cifras</button>';
}
/* Para pegar en Excel o Numbers: tabuladores, coma decimal y sin símbolos. */
function cruzTexto(X) {
  var N = function (v, d) { return v == null ? "" : (v < 0 ? "-" : "") + Math.abs(v).toFixed(d == null ? 1 : d).replace(".", ","); }, m = function (x) { return x ? N(x.pct) + " (" + hudMes(x.fecha) + ")" : ""; };
  var F = [["Inicio €", function (s) { return hudNumCopia(s.inicio); }], ["Fin €", function (s) { return hudNumCopia(s.fin); }], ["Cambio € (incluye lo aportado)", function (s) { return hudNumCopia(s.cambio); }], ["Cambio % (incluye lo aportado)", function (s) { return N(s.cambioPct); }], ["Rendimiento %", function (s) { return N(s.rend); }],
    ["Mejor mes %", function (s) { return m(s.mejor); }], ["Peor mes %", function (s) { return m(s.peor); }], ["Mayor caída %", function (s) { return s.caida ? (s.caida.fecha ? m(s.caida) : "0,0") : ""; }], ["Tendencia al año %", function (s) { return s.ritmo ? N(s.ritmo.anual) : ""; }]];
  return [["De " + hudMes(hudISO(HUD.win.t0)) + " a " + hudMes(hudISO(HUD.win.t1))].concat(X.series.map(function (s) { return s.nombre; })).join("\t")].concat(F.map(function (f) { return [f[0]].concat(X.series.map(f[1])).join("\t"); })).join("\n");
}
function hudCruzHoja(cab) {
  if (HUD.hoja === "chuleta") return chuletaHoja(cab);
  if (HUD.hoja && HUD.hoja.indexOf("tend:") === 0) {
    var key = HUD.hoja.slice(5), t = cruzTendencia(key), s = (HUD.cruz.series.filter(function (x) { return x.key === key; })[0]) || { vivos: [], nombre: "" };
    return '<div class="hud-hoja hud-panel" role="dialog" aria-label="Elegir tendencia">' + cab("Qué tendencia · " + esc(s.nombre)) + '<div class="hud-hoja-cuerpo">' + t.lista.slice().reverse().map(function (x) { var r = medirTendencia(s.vivos, x.t0, x.t1); return '<button type="button" class="hud-op' + (t.elegida && t.elegida.id === x.id ? " on" : "") + '" data-hud="cruzUsa:' + esc(key) + "|" + esc(x.id) + '"><span>' + cruzFechaTxt(x.t0) + " → " + cruzFechaTxt(x.t1) + '</span><small class="hud-cifra">' + (r ? pctSigno(r.anual) + " al año" : "fuera de rango") + "</small></button>"; }).join("") +
      '<button type="button" class="hud-op" data-hud="cruzTraza:' + esc(key) + '"><span>Dibujar otra…</span></button></div></div>';
  }
  return null;
}
function cruzClick(cmd, arg) {
  if (cmd === "cruzVista") { cruzGuardar({ vista: arg }); HUD.sel = null; HUD.med = null; hudPintar(); hudFoco('[data-hud="cruzVista:' + arg + '"]'); return true; }
  if (cmd === "cruzTend") { if (cruzTendencia(arg).lista.length > 1) { HUD.hoja = "tend:" + arg; hudPintar(); hudFoco(".hud-hoja .hud-op.on"); } return true; }
  if (cmd === "cruzUsa") { var p = arg.split("|"), t = Object.assign({}, cruzPref().tend); t[p[0]] = p[1]; cruzGuardar({ tend: t }); HUD.hoja = null; hudPintar(); return true; }
  if (cmd === "cruzTraza") { hudSalirComparar(hudDeKey(arg)); var D = dibEstado(); D.on = true; D.elegida = true; D.abanico = false; D.herr = "tendencia"; hudPintar(); return true; }
  if (cmd === "cruzCopiar") { hudCopiar(cruzTexto(HUD.cruz), "Cifras copiadas"); return true; }
  return false;
}

/* ---------- Teclado y chuleta ---------- */
var CHULETA = {
  gestos: [["Arrastra un dedo", "Lee la foto más cercana"], ["Dos dedos quietos", "Mide entre dos fechas: €, % y meses"], ["Pellizca", "Acerca y aleja"], ["Doble toque", "Vuelve al rango"], ["Mantén pulsado un dibujo", "Lo eliges para cambiarlo"],
    ["Mantén pulsado el lápiz", "Dibujas con la última herramienta"], ["Del borde derecho hacia dentro", "Serie y capas"], ["Desliza «Tabla» hacia arriba", "Sube la tabla"], ["Desliza el asa hacia abajo", "Cierra"]],
  teclas: [["D", "Dibujar"], ["T R H V Z M N", "Tendencia, rayo, nivel, fecha, zona, medir y nota"], ["I", "Imán"], ["Supr", "Borrar el dibujo elegido"], ["Ctrl + Z", "Deshacer"], ["1 a 6", "6M, YTD, 1A, 2A, 5A y Todo"], ["L", "Serie y capas"], ["C", "Comparar"], ["G", "Girar"], ["← →", "De foto en foto"], ["Esc", "Soltar, salir o cerrar"], ["?", "Esta chuleta"]]
};
function chuletaDentro(cls) { var l = function (x) { return x.map(function (q) { return '<div class="' + cls + '"><kbd>' + q[0] + "</kbd><span>" + q[1] + "</span></div>"; }).join(""); }; return [l(CHULETA.gestos), l(CHULETA.teclas)]; }
function chuletaHoja(cab) { var c = chuletaDentro("cz-tecla"); return '<div class="hud-hoja hud-panel cz-chuleta" role="dialog" aria-label="Gestos y teclas">' + cab("Gestos y teclas") + '<div class="hud-hoja-cuerpo"><div class="hud-et hud-sec">Con el dedo</div>' + c[0] + '<div class="hud-et hud-sec">Con teclado</div>' + c[1] + "</div></div>"; }
ACC_EXTRA.chuleta = function () { var c = chuletaDentro("fila ch-fila"); abrirHoja("Gestos y teclas del gráfico", '<div class="k" style="margin:0 2px 8px">Con el dedo</div><div class="panel lista">' + c[0] + '</div><div class="k" style="margin:18px 2px 8px">Con teclado</div><div class="panel lista">' + c[1] + "</div>", {}); };
function hudAtajos(e) {
  if (e.target && e.target.matches && e.target.matches("input, textarea")) return false;
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  var k = e.key.toLowerCase(), grafico = HUD.vista === "grafico", si = function () { e.preventDefault(); return true; };
  if (k === "?") { HUD.hoja = HUD.hoja === "chuleta" ? null : "chuleta"; hudPintar(); return si(); }
  if (HUD.hoja) return false;
  if (k >= "1" && k <= "6" && k.length === 1 && !(HUD.cmp && HUD.cmp.modo === "anios")) { HUD.rango = RANGOS_HUD[+k - 1][0]; HUD.winFijo = null; HUD.libre = false; HUD.win = hudVentanaRango(HUD.rango); HUD.med = null; hudTransicion(); return si(); }
  if (k === "l" && !HUD.cmp) { abrirCajon("capas"); return si(); }
  if (k === "c") { if (HUD.cmp) hudSalirComparar(HUD.cmp.series[0]); else abrirComparar({ series: HUD.fuente.tipo === "total" ? [] : [HUD.fuente], elegir: true }); return si(); }
  if (k === "g") { HUD.giro = HUD.giro ? 0 : 90; _hudGiro = HUD.giro; hudPintar(); return si(); }
  if ((k === "arrowleft" || k === "arrowright") && grafico && HUD.G) {
    var v = HUD.d.val.filter(function (q) { return HUD.d.ts[q] >= HUD.win.t0 - 864e5 && HUD.d.ts[q] <= HUD.win.t1 + 864e5; }); if (!v.length) return false;
    var i = HUD.sel == null ? v.length : v.indexOf(HUD.sel); i = Math.max(0, Math.min(v.length - 1, i + (k === "arrowleft" ? -1 : 1))); HUD.med = null; HUD.sel = v[i]; hudReticula(); hudLectura(); return si();
  }
  return false;
}
