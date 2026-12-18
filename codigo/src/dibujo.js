/* =========================================================================
   M1M0NEY 2.9 · Dibujar en el gráfico a pantalla completa (al estilo de TradingView, con el diseño de M1M0NEY)
   Herramientas: tendencia, rayo, horizontal, vertical, zona, medir y nota. Imán a las fotos, deshacer y atajos.
   Cada dibujo se guarda en fecha y valor (no en píxeles): sigue en su sitio al acercar, mover o girar.
   Se guardan por serie y modo en S.dibujos y viajan en la copia y la mudanza.
   ========================================================================= */
var DIB_COL = ["#C9A7FF", "#FFD27A", "#8FE3C0", "#FF9FB5", "#FFFFFF"]; /* 2.11 · violeta, oro, menta, rosa y blanco */
var DIB_HERR = [
  ["cursor", "Mover", "Esc", '<path d="M6 3l12 9-6 1.2L9.5 20z"/>'],
  ["tendencia", "Tendencia", "T", '<path d="M4 19L20 5"/><circle cx="4" cy="19" r="2"/><circle cx="20" cy="5" r="2"/>'],
  ["rayo", "Rayo", "R", '<path d="M4 18L21 7"/><circle cx="4" cy="18" r="2"/><path d="M17 5l4 2-2 4" fill="none"/>'],
  ["horizontal", "Nivel", "H", '<path d="M3 12h18"/><circle cx="8" cy="12" r="2"/>'],
  ["vertical", "Fecha", "V", '<path d="M12 3v18"/><circle cx="12" cy="9" r="2"/>'],
  ["zona", "Zona", "Z", '<rect x="4" y="6" width="16" height="12" rx="1.5"/>'],
  ["medida", "Medir", "M", '<path d="M5 19L19 5"/><path d="M14 5h5v5" fill="none"/><path d="M4 21h7M3 14v7" opacity=".6"/>'],
  ["nota", "Nota", "N", '<path d="M5 4h14v11H11l-4 4v-4H5z"/>']
];
var DIB_NOMBRE = { tendencia: "Tendencia", rayo: "Rayo", horizontal: "Nivel", vertical: "Fecha", zona: "Zona", medida: "Medida", nota: "Nota" };
var DIB_DOS = { tendencia: 1, rayo: 1, zona: 1, medida: 1 };
function dibIco(path, tam) { return '<svg width="' + (tam || 20) + '" height="' + (tam || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + "</svg>"; }
var ICO_LAPIZ = dibIco('<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>', 18);
var ICO_IMAN = dibIco('<path d="M6 4v8a6 6 0 0 0 12 0V4"/><path d="M6 8h4M14 8h4"/>');
var ICO_DESHACER = dibIco('<path d="M9 7H4V2"/><path d="M4 7a9 9 0 1 1-1 7"/>');
var ICO_PAPELERA = dibIco('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>');

function dibEstado() {
  if (!HUD.dib) HUD.dib = { on: false, herr: "cursor", iman: true, sel: null, tmp: null, pend: null, drag: null, hist: [] };
  return HUD.dib;
}
function dibClave() { return hudKey(HUD.fuente) + "|" + (HUD.modo === "precio" ? "precio" : "valor"); }
function dibLista() { S.dibujos = S.dibujos || {}; return S.dibujos[dibClave()] || []; }
function dibGuardarLista(l, sinHist) {
  var D = dibEstado(), k = dibClave();
  if (!sinHist) { D.hist.push({ k: k, l: JSON.stringify(S.dibujos[k] || []) }); if (D.hist.length > 40) D.hist.shift(); }
  S.dibujos = S.dibujos || {};
  if (l.length) S.dibujos[k] = l; else delete S.dibujos[k];
  S.updatedAt = new Date().toISOString(); guardar();
}
function dibActivo() { return !!(HUD && !HUD.cmp && HUD.vista === "grafico" && HUD.dib && HUD.dib.on); }

/* ---------- Coordenadas: píxeles ↔ fecha y valor, con imán a las fotos ---------- */
function dibPunto(p, soloT, soloV) {
  var G = HUD.G, D = dibEstado(), t = G.tDeX(p.x), v = G.vDeY(p.y), iman = false;
  if (D.iman) {
    var k = hudMasCercano(p.x);
    if (k != null) {
      var px = G.x(HUD.d.ts[k]), py = G.y(hudA(k)), dx = px - p.x, dy = py - p.y;
      if (soloV ? Math.abs(dy) < 26 : soloT ? Math.abs(dx) < 26 : Math.sqrt(dx * dx + dy * dy) < 30) { if (!soloV) t = HUD.d.ts[k]; if (!soloT) v = hudA(k); iman = true; }
    }
  }
  return { t: Math.round(t), v: Math.round(v), iman: iman };
}
function dibPx(q) { var G = HUD.G; return { x: G.x(q.t), y: G.y(q.v) }; }

/* ---------- Dibujo (SVG) ---------- */
function dibChip(x, y, txt, col, ancla) {
  var w = txt.length * 6.6 + 12, x0 = ancla === "end" ? x - w : ancla === "middle" ? x - w / 2 : x;
  return '<g class="dib-chip"><rect x="' + x0.toFixed(1) + '" y="' + (y - 11).toFixed(1) + '" width="' + w.toFixed(1) + '" height="18" rx="5" fill="' + col + '"/><text x="' + (x0 + 6).toFixed(1) + '" y="' + (y + 2).toFixed(1) + '">' + esc(txt) + "</text></g>";
}
function dibPct(a, b) { if (!a) return ""; var p = (b - a) / Math.abs(a) * 100; return (p >= 0 ? "+" : "−") + Math.abs(p).toFixed(1).replace(".", ",") + " %"; }
function dibValTxt(v) { return HUD.modo === "precio" ? eur(v, 2) : eur(v); }
function dibMeses(t0, t1) { var d = Math.abs(t1 - t0) / 864e5; return d < 45 ? Math.round(d) + " d" : d < 700 ? Math.round(d / 30.44) + " m" : (d / 365.25).toFixed(1).replace(".", ",") + " a"; }
function dibUno(o, G, sel) {
  var col = DIB_COL[o.c || 0], h = "", a = dibPx(o.a), b = o.b ? dibPx(o.b) : null, X0 = G.pl, X1 = G.W - G.pr, Y0 = G.pt, Y1 = G.H - G.pb;
  var linea = function (x1, y1, x2, y2, extra) { return '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + col + '" stroke-width="' + (sel ? 2.6 : 2) + '"' + (extra || "") + "/>"; };
  if (o.tipo === "tendencia") { h += linea(a.x, a.y, b.x, b.y); h += dibChip(b.x + 8, b.y, dibPct(o.a.v, o.b.v), col, b.x > X1 - 70 ? "end" : "start"); }
  else if (o.tipo === "rayo") {
    var dx = b.x - a.x, dy = b.y - a.y, xe = dx >= 0 ? X1 : X0, ye = Math.abs(dx) < 0.5 ? (dy >= 0 ? Y1 : Y0) : a.y + dy / dx * (xe - a.x);
    h += linea(a.x, a.y, Math.abs(dx) < 0.5 ? a.x : xe, ye);
  } else if (o.tipo === "horizontal") { h += linea(X0, a.y, X1, a.y, ' stroke-dasharray="6 4"'); h += dibChip(X1 + 2, a.y, hudEje(o.a.v, HUD.modo === "precio"), col, "start"); }
  else if (o.tipo === "vertical") { h += linea(a.x, Y0, a.x, Y1, ' stroke-dasharray="6 4"'); h += dibChip(a.x, Y1 - 8, hudFechaEt(hudISO(o.a.t)), col, "middle"); }
  else if (o.tipo === "zona" || o.tipo === "medida") {
    var x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), hh = Math.abs(b.y - a.y);
    var sube = o.b.v >= o.a.v, cz = o.tipo === "medida" ? (sube ? "#5FD99A" : "#FF9C93") : col;
    h += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + hh.toFixed(1) + '" fill="' + cz + '" fill-opacity=".14" stroke="' + cz + '" stroke-opacity=".7" stroke-width="' + (sel ? 1.6 : 1) + '"/>';
    if (o.tipo === "medida") {
      h += '<line x1="' + a.x.toFixed(1) + '" y1="' + a.y.toFixed(1) + '" x2="' + b.x.toFixed(1) + '" y2="' + b.y.toFixed(1) + '" stroke="' + cz + '" stroke-width="2" marker-end="url(#dibFlecha' + (sube ? "S" : "B") + ')"/>';
      var dv = o.b.v - o.a.v, txt = (dv >= 0 ? "+" : "−") + dibValTxt(Math.abs(dv)) + " · " + dibPct(o.a.v, o.b.v) + " · " + dibMeses(o.a.t, o.b.t);
      h += dibChip(x + w / 2, y - 12 < Y0 + 8 ? y + hh + 16 : y - 10, txt, cz, "middle");
    } else if (o.txt) h += '<text class="dib-zona-t" x="' + (x + 6).toFixed(1) + '" y="' + (y + 15).toFixed(1) + '" fill="' + col + '">' + esc(o.txt) + "</text>";
  } else if (o.tipo === "nota") {
    var t = o.txt || "Nota", lw = Math.min(200, t.length * 6.6 + 16), bx = a.x + 12 + lw > X1 ? a.x - 12 - lw : a.x + 12;
    h += '<circle cx="' + a.x.toFixed(1) + '" cy="' + a.y.toFixed(1) + '" r="6" fill="' + col + '"/><circle cx="' + a.x.toFixed(1) + '" cy="' + a.y.toFixed(1) + '" r="11" fill="none" stroke="' + col + '" stroke-opacity=".5"/>' +
      '<g class="dib-chip dib-nota-g"><rect x="' + bx.toFixed(1) + '" y="' + (a.y - 13).toFixed(1) + '" width="' + lw.toFixed(1) + '" height="22" rx="6" fill="rgba(8,13,20,.86)" stroke="' + col + '"/><text x="' + (bx + 8).toFixed(1) + '" y="' + (a.y + 2).toFixed(1) + '" style="fill:' + col + '">' + esc(t.length > 28 ? t.slice(0, 27) + "…" : t) + "</text></g>";
  }
  if (sel) [a].concat(b && o.tipo !== "horizontal" && o.tipo !== "vertical" && o.tipo !== "nota" ? [b] : []).forEach(function (q) {
    h += '<circle class="dib-asa" cx="' + q.x.toFixed(1) + '" cy="' + q.y.toFixed(1) + '" r="8" stroke="' + col + '"/>';
  });
  return '<g class="dib-o' + (sel ? " sel" : "") + '">' + h + "</g>";
}
function dibSvg(G) {
  if (!HUD || HUD.cmp || !G) return "";
  var D = dibEstado(), l = dibLista(), html = '<defs><marker id="dibFlechaS" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#5FD99A"/></marker>' +
    '<marker id="dibFlechaB" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#FF9C93"/></marker></defs>';
  l.forEach(function (o) { html += dibUno(o, G, D.on && D.sel === o.id); });
  if (D.tmp) html += dibUno(D.tmp, G, true);
  if (D.pend) { var p = dibPx(D.pend.a); html += '<circle class="dib-asa pend" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="8" stroke="' + DIB_COL[D.color || 0] + '"/>'; }
  return '<g class="hud-dib" clip-path="url(#hudClipDib)">' + html + "</g>";
}
/* Solo la capa de dibujos (al arrastrar no se redibujan las líneas del gráfico) */
function dibRefrescar() {
  if (!HUD || !HUD.G) return;
  var g = HUD.el.querySelector(".hud-dib"); if (!g) return;
  var tmp = document.createElementNS("http://www.w3.org/2000/svg", "g"); tmp.innerHTML = dibSvg(HUD.G);
  var n = tmp.firstChild; if (n) g.replaceWith(n);
  dibPintarSel();
}

/* ---------- Toques ---------- */
function dibDist(p, a, b) { var dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0, x = a.x + u * dx, y = a.y + u * dy; return Math.sqrt((p.x - x) * (p.x - x) + (p.y - y) * (p.y - y)); }
function dibToca(p) {
  var G = HUD.G, l = dibLista(), D = dibEstado();
  /* primero las asas del seleccionado (44 px de diámetro para el dedo) */
  var s = l.filter(function (o) { return o.id === D.sel; })[0];
  if (s) { var asas = [["a", s.a]].concat(s.b && DIB_DOS[s.tipo] ? [["b", s.b]] : []); for (var i = 0; i < asas.length; i++) { var q = dibPx(asas[i][1]); if (Math.hypot(q.x - p.x, q.y - p.y) < 22) return { o: s, asa: asas[i][0] }; } }
  for (var j = l.length - 1; j >= 0; j--) {
    var o = l[j], a = dibPx(o.a), b = o.b ? dibPx(o.b) : null, d = Infinity;
    if (o.tipo === "tendencia") d = dibDist(p, a, b);
    else if (o.tipo === "rayo") { var dx = b.x - a.x, xe = dx >= 0 ? G.W - G.pr : G.pl, ye = Math.abs(dx) < .5 ? b.y : a.y + (b.y - a.y) / dx * (xe - a.x); d = dibDist(p, a, { x: Math.abs(dx) < .5 ? a.x : xe, y: ye }); }
    else if (o.tipo === "horizontal") d = Math.abs(p.y - a.y);
    else if (o.tipo === "vertical") d = Math.abs(p.x - a.x);
    else if (o.tipo === "zona" || o.tipo === "medida") { var x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y); d = p.x >= x0 - 6 && p.x <= x1 + 6 && p.y >= y0 - 6 && p.y <= y1 + 6 ? 0 : Infinity; }
    else if (o.tipo === "nota") d = Math.hypot(p.x - a.x, p.y - a.y) < 22 ? 0 : Infinity;
    if (d < 16) return { o: o, asa: null };
  }
  return null;
}
/* Devuelve true si el toque es del dibujo (si no, el gráfico sigue con su consulta de siempre) */
function dibDown(p) {
  if (!dibActivo() || !HUD.G) return false;
  var D = dibEstado();
  if (D.herr === "cursor") {
    var hit = dibToca(p);
    if (!hit) { if (D.sel) { D.sel = null; dibRefrescar(); } return false; }
    D.sel = hit.o.id; D.drag = { id: hit.o.id, asa: hit.asa, p0: p, a0: Object.assign({}, hit.o.a), b0: hit.o.b ? Object.assign({}, hit.o.b) : null, movido: false, antes: JSON.stringify(dibLista()) };
    vibrar("ligero"); dibRefrescar(); return true;
  }
  var tipo = D.herr, q = dibPunto(p, tipo === "vertical", tipo === "horizontal");
  if (D.pend && DIB_DOS[tipo]) { D.tmp = { id: "tmp", tipo: tipo, a: D.pend.a, b: q, c: D.color || 0 }; D.pend = null; D.creando = { dos: true, seg: true }; }
  else D.tmp = { id: "tmp", tipo: tipo, a: q, b: DIB_DOS[tipo] ? Object.assign({}, q) : null, c: D.color || 0 }, D.creando = { p0: p, dos: !!DIB_DOS[tipo] };
  dibRefrescar(); return true;
}
function dibMove(p) {
  var D = dibEstado(); if (!HUD.G) return;
  if (D.drag) {
    var l = dibLista(), o = l.filter(function (x) { return x.id === D.drag.id; })[0]; if (!o) return;
    if (Math.hypot(p.x - D.drag.p0.x, p.y - D.drag.p0.y) > 4) D.drag.movido = true;
    if (D.drag.asa) { var q = dibPunto(p, o.tipo === "vertical", o.tipo === "horizontal"); o[D.drag.asa] = { t: q.t, v: q.v }; }
    else {
      var G = HUD.G, dt = G.tDeX(p.x) - G.tDeX(D.drag.p0.x), dv = G.vDeY(p.y) - G.vDeY(D.drag.p0.y);
      o.a = { t: Math.round(D.drag.a0.t + dt), v: Math.round(D.drag.a0.v + dv) }; if (D.drag.b0) o.b = { t: Math.round(D.drag.b0.t + dt), v: Math.round(D.drag.b0.v + dv) };
    }
    S.dibujos[dibClave()] = l; dibRefrescar(); return;
  }
  if (!D.tmp) return;
  var q2 = dibPunto(p, D.tmp.tipo === "vertical", D.tmp.tipo === "horizontal");
  if (D.tmp.b) D.tmp.b = { t: q2.t, v: q2.v }; else D.tmp.a = { t: q2.t, v: q2.v };
  dibRefrescar();
}
function dibUp(p) {
  var D = dibEstado();
  if (D.drag) {
    var dr = D.drag; D.drag = null;
    if (dr.movido) { D.hist.push({ k: dibClave(), l: dr.antes }); guardar(); hudVivo("Dibujo movido"); }
    dibRefrescar(); return;
  }
  if (!D.tmp) return;
  var o = D.tmp, cr = D.creando || {}; D.tmp = null; D.creando = null;
  if (cr.dos && !cr.seg && p && Math.hypot(p.x - cr.p0.x, p.y - cr.p0.y) < 10) { D.pend = { a: o.a }; hudVivo("Toca el segundo punto"); dibAyuda("Toca el segundo punto"); dibRefrescar(); return; }
  var nuevo = { id: uid("d"), tipo: o.tipo, a: { t: o.a.t, v: o.a.v }, c: o.c || 0 };
  if (o.b) nuevo.b = { t: o.b.t, v: o.b.v };
  var l = dibLista().concat([nuevo]); dibGuardarLista(l);
  D.sel = nuevo.id; if (!D.fijo) D.herr = "cursor";
  vibrar("ligero"); hudVivo(DIB_NOMBRE[nuevo.tipo] + " añadida");
  dibPintarDock(); dibRefrescar(); dibAyuda();
  if (nuevo.tipo === "nota") dibEditarNota(nuevo.id);
}
function dibCancelar() { var D = HUD && HUD.dib; if (!D) return; D.tmp = null; D.creando = null; if (D.drag) { S.dibujos[dibClave()] = JSON.parse(D.drag.antes); if (!S.dibujos[dibClave()].length) delete S.dibujos[dibClave()]; D.drag = null; } dibRefrescar(); }

/* ---------- Barra de herramientas, barra del seleccionado y nota ---------- */
function dibDockHtml() {
  var D = dibEstado(), n = dibLista().length;
  return '<div class="dib-dock" role="toolbar" aria-label="Herramientas de dibujo">' + DIB_HERR.map(function (h) {
    return '<button type="button" class="hud-btn dib-h' + (D.herr === h[0] ? " on" : "") + '" data-hud="dibH:' + h[0] + '" aria-pressed="' + (D.herr === h[0]) + '" aria-label="' + h[1] + " (" + h[2] + ')" title="' + h[1] + " · " + h[2] + '">' + dibIco(h[3]) + "<small>" + h[1] + "</small></button>";
  }).join("") + '<span class="dib-sep"></span>' +
    '<button type="button" class="hud-btn dib-h" data-hud="dibIman" aria-pressed="' + D.iman + '" aria-label="Imán a las fotos (I)" title="Imán · I">' + ICO_IMAN + "<small>Imán</small></button>" +
    '<button type="button" class="hud-btn dib-h" data-hud="dibDeshacer" aria-label="Deshacer (Ctrl+Z)" title="Deshacer · Ctrl+Z"' + (D.hist.length ? "" : " disabled") + ">" + ICO_DESHACER + "<small>Deshacer</small></button>" +
    '<button type="button" class="hud-btn dib-h" data-hud="dibBorrarTodo" aria-label="Borrar todos los dibujos de esta serie"' + (n ? "" : " disabled") + ">" + ICO_PAPELERA + "<small>Todo</small></button></div>";
}
function dibPintarDock() { var d = HUD && HUD.el.querySelector(".dib-dock"); if (d) d.outerHTML = dibDockHtml(); }
function dibPintarSel() {
  var g = HUD && HUD.el.querySelector(".hud-graf"); if (!g) return;
  var viejo = g.querySelector(".dib-sel"); if (viejo) viejo.remove();
  var D = HUD.dib; if (!D || !D.on || !D.sel || D.drag) return;
  var o = dibLista().filter(function (x) { return x.id === D.sel; })[0]; if (!o) return;
  g.insertAdjacentHTML("beforeend", '<div class="dib-sel hud-panel" role="toolbar" aria-label="' + esc(DIB_NOMBRE[o.tipo]) + ' seleccionada"><span class="hud-et">' + esc(DIB_NOMBRE[o.tipo]) + "</span>" +
    DIB_COL.map(function (c, i) { return '<button type="button" class="dib-color' + ((o.c || 0) === i ? " on" : "") + '" data-hud="dibColor:' + i + '" aria-label="Color ' + (i + 1) + '" style="--c:' + c + '"></button>'; }).join("") +
    (o.tipo === "nota" || o.tipo === "zona" ? '<button type="button" class="hud-btn dib-mini" data-hud="dibTexto">' + (o.tipo === "nota" ? "Texto" : "Nombre") + "</button>" : "") +
    '<button type="button" class="hud-btn hud-ico dib-mini" data-hud="dibBorrar" aria-label="Borrar (Supr)">' + ICO_PAPELERA + "</button></div>");
}
function dibAyuda(txt) {
  var a = HUD && HUD.el.querySelector(".hud-ayuda"); if (!a) return;
  var D = HUD.dib;
  a.textContent = txt || (D && D.on ? (D.herr === "cursor" ? "Toca un dibujo para elegirlo · arrastra para moverlo o sus puntos para cambiarlo · dos dedos para acercar" :
    DIB_DOS[D.herr] ? "Arrastra de un punto a otro (o toca dos veces) · el imán se pega a tus fotos" : D.herr === "nota" ? "Toca donde quieras la nota" : "Toca donde quieras la línea") :
    HUD.d.val.length < 2 ? "Con dos fotos ya verás la línea." : "Arrastra para consultar · dos dedos para medir · pellizca para acercar");
}
function dibEditarNota(id) {
  var o = dibLista().filter(function (x) { return x.id === id; })[0]; if (!o) return;
  var g = HUD.el.querySelector(".hud-graf"), viejo = g.querySelector(".dib-texto"); if (viejo) viejo.remove();
  g.insertAdjacentHTML("beforeend", '<form class="dib-texto hud-panel" novalidate><label class="hud-et" for="dibTxt">' + (o.tipo === "nota" ? "Texto de la nota" : "Nombre de la zona") + '</label>' +
    '<input id="dibTxt" maxlength="60" value="' + esc(o.txt || "") + '" placeholder="' + (o.tipo === "nota" ? "Compré tras la caída" : "Crisis de 2026") + '" autocomplete="off">' +
    '<div class="dib-texto-b"><button type="button" class="hud-btn" data-hud="dibTxtNo">Cancelar</button><button type="submit" class="hud-btn dib-ok">Guardar</button></div></form>');
  var f = g.querySelector(".dib-texto"), inp = f.querySelector("input");
  f.onsubmit = function (e) { e.preventDefault(); var l = dibLista().map(function (x) { return x.id === id ? Object.assign({}, x, { txt: inp.value.trim() }) : x; }); dibGuardarLista(l); f.remove(); dibRefrescar(); };
  setTimeout(function () { try { inp.focus(); } catch (e) {} }, 30);
}
/* Botones (los llama hudClick) */
function dibClick(cmd, arg) {
  if (cmd.indexOf("dib") !== 0) return false;
  var D = dibEstado();
  if (cmd === "dibujar") { D.on = !D.on; D.pend = null; D.tmp = null; if (!D.on) D.sel = null; hudPintar(); hudFoco('[data-hud="dibujar"]'); return true; }
  if (cmd === "dibH") { if (D.herr === arg && arg !== "cursor") D.fijo = !D.fijo; else D.fijo = false; D.herr = arg; D.pend = null; if (arg !== "cursor") D.sel = null; dibPintarDock(); dibRefrescar(); dibAyuda(D.fijo ? "Herramienta fija: dibuja varias seguidas. Toca otra para soltarla" : null); return true; }
  if (cmd === "dibIman") { D.iman = !D.iman; dibPintarDock(); hudVivo(D.iman ? "Imán encendido" : "Imán apagado"); return true; }
  if (cmd === "dibDeshacer") { dibDeshacer(); return true; }
  if (cmd === "dibBorrarTodo") {
    var b = HUD.el.querySelector('[data-hud="dibBorrarTodo"]');
    if (!D.confirmar) { D.confirmar = true; if (b) b.querySelector("small").textContent = "¿Seguro?"; setTimeout(function () { if (HUD && HUD.dib) { HUD.dib.confirmar = false; dibPintarDock(); } }, 2500); return true; }
    D.confirmar = false; D.sel = null; dibGuardarLista([]); dibPintarDock(); dibRefrescar(); hudVivo("Dibujos borrados · Deshacer los recupera"); return true;
  }
  if (cmd === "dibColor") { D.color = +arg; var l = dibLista().map(function (x) { return x.id === D.sel ? Object.assign({}, x, { c: +arg }) : x; }); dibGuardarLista(l); dibRefrescar(); return true; }
  if (cmd === "dibBorrar") { dibBorrarSel(); return true; }
  if (cmd === "dibTexto") { if (D.sel) dibEditarNota(D.sel); return true; }
  if (cmd === "dibTxtNo") { var t = HUD.el.querySelector(".dib-texto"); if (t) t.remove(); return true; }
  return false;
}
function dibBorrarSel() { var D = dibEstado(); if (!D.sel) return; var l = dibLista().filter(function (x) { return x.id !== D.sel; }); D.sel = null; dibGuardarLista(l); dibPintarDock(); dibRefrescar(); hudVivo("Dibujo borrado"); }
function dibDeshacer() {
  var D = dibEstado(), h = D.hist.pop(); if (!h) return;
  var l = JSON.parse(h.l); S.dibujos = S.dibujos || {}; if (l.length) S.dibujos[h.k] = l; else delete S.dibujos[h.k];
  guardar(); D.sel = null; dibPintarDock(); dibRefrescar(); hudVivo("Deshecho");
}
/* Atajos de teclado (en ordenador o con teclado): D dibujar; T R H V Z M N herramientas; I imán; Supr borrar; Ctrl+Z deshacer; Esc soltar */
function dibTeclas(e) {
  if (!HUD || HUD.cmp || HUD.vista !== "grafico") return false;
  if (e.target && e.target.matches && e.target.matches("input, textarea")) return false;
  var D = dibEstado(), k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === "z") { if (D.on) { e.preventDefault(); dibDeshacer(); return true; } return false; }
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  if (k === "d") { e.preventDefault(); dibClick("dibujar"); return true; }
  if (!D.on) return false;
  if (e.key === "Escape") { if (D.pend || D.tmp || D.sel || D.herr !== "cursor") { e.preventDefault(); D.pend = null; D.tmp = null; D.sel = null; D.herr = "cursor"; D.fijo = false; dibPintarDock(); dibRefrescar(); dibAyuda(); return true; } return false; }
  if (e.key === "Delete" || e.key === "Backspace") { if (D.sel) { e.preventDefault(); dibBorrarSel(); return true; } return false; }
  var mapa = { t: "tendencia", r: "rayo", h: "horizontal", v: "vertical", z: "zona", m: "medida", n: "nota" };
  if (mapa[k]) { e.preventDefault(); dibClick("dibH", mapa[k]); return true; }
  if (k === "i") { e.preventDefault(); dibClick("dibIman"); return true; }
  return false;
}
