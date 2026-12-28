/* =========================================================================
   M1M0NEY 2.5 · Modo HUD: cualquier gráfico a pantalla completa, con toque «de cabina».
   SVG propio (ninguna librería), siempre oscuro, sin backdrop-filter. Un punto por foto:
   entre dos fotos la línea es recta y nunca se inventan puntos.
   ========================================================================= */
var HUD = null, _hudVisto = false, _hudGiro = 0;
var RANGOS_HUD = [["6M", "6M"], ["YTD", "YTD"], ["1A", "1A"], ["2A", "2A"], ["5A", "5A"], ["todo", "Todo"]];
var CAPAS_HUD = [["vale", "Vale"], ["pusiste", "Aportado"], ["mercado", "Del mercado"], ["objetivos", "Objetivos"], ["logros", "Logros"], ["proyeccion", "Proyección"], ["compras", "Compras"]];
var HUD_M = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
var HUD_ANIO = 365.25 * 864e5;

function hudReducido() { return !!(S && S.settings.reducirMovimiento) || matchMedia("(prefers-reduced-motion: reduce)").matches; }
function hudT(iso) { var p = iso.slice(0, 10).split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
function hudISO(t) { return new Date(t).toISOString().slice(0, 10); }
function hudMasMeses(t, n) { var d = new Date(t); d.setUTCMonth(d.getUTCMonth() + n); return d.getTime(); }
function hudFechaEt(iso) { var p = iso.split("-"); return Number(p[2]) + " " + HUD_M[+p[1] - 1].toUpperCase() + " " + p[0]; }
function hudMesEt(iso) { var p = iso.split("-"); return HUD_M[+p[1] - 1].toUpperCase() + " " + p[0]; }
function hudMes(iso) { var p = iso.split("-"); return HUD_M[+p[1] - 1] + " " + p[0]; }
function hudNumCopia(c) { return c == null ? "" : (c < 0 ? "-" : "") + (Math.abs(c) / 100).toFixed(2).replace(".", ","); }
function hudFechaCopia(iso) { var p = iso.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
function hudEje(c, precio) {
  if (incognito()) return INCOG_MASCARA;
  if (precio) return numES(c / 100, c >= 100000 ? 0 : 2);
  var x = c / 100, a = Math.abs(x);
  if (a >= 1e6) return numES(x / 1e6, 1) + " M";
  if (a >= 1e4) return numES(Math.round(x / 1000), 0) + " k";
  if (a >= 1000) return numES(x / 1000, 1) + " k";
  return numES(Math.round(x), 0);
}
function hudCls(v) { return v > 0 ? "pos" : v < 0 ? "neg" : ""; }

/* ---------- De qué serie hablamos ---------- */
function hudNombre(f, modo) {
  if (f.tipo === "total") return "Patrimonio · Total";
  if (f.tipo === "posicion") { var p = porId(S.posiciones, f.id); return (p ? p.name : "Posición") + " · " + (modo === "precio" ? "Precio" : "Valor"); }
  var lista = { familia: S.familias, tipo: S.tipos, proveedor: S.proveedores }[f.tipo] || [], g = porId(lista, f.id);
  return { familia: "Familia", tipo: "Tipo", proveedor: "Proveedor" }[f.tipo] + " · " + (g ? g.nombre : "");
}
function hudNombreCorto(f) {
  if (f.tipo === "total") return "tu patrimonio";
  if (f.tipo === "posicion") { var p = porId(S.posiciones, f.id); return p ? p.name : "la posición"; }
  var g = porId({ familia: S.familias, tipo: S.tipos, proveedor: S.proveedores }[f.tipo] || [], f.id); return g ? g.nombre : "el grupo";
}
/* La fuente de un objetivo de dinero, como serie (total con total; una familia con esa familia; una posición con sus reservas). */
function hudFuenteObjetivo(o) {
  var of = o.fuente || { tipo: "total" }, ids = of.ids || [];
  if (of.tipo === "familia" || of.tipo === "tipo" || of.tipo === "proveedor") return ids.length === 1 ? { tipo: of.tipo, id: ids[0] } : null;
  if (of.tipo === "posiciones") return ids.length === 1 ? { tipo: "posicion", id: ids[0] } : null;
  if (of.tipo === "apartados") { var ps = {}; partesFuente(o).forEach(function (x) { ps[x.posId] = 1; }); var k = Object.keys(ps); return k.length === 1 ? { tipo: "posicion", id: k[0] } : null; }
  if (of.tipo === "manual") return null;
  return { tipo: "total" };
}
function hudMismaFuente(a, b) { return !!(a && b) && a.tipo === b.tipo && (a.tipo === "total" || a.id === b.id); }
function hudObjetivos(f) {
  return S.objetivos.filter(function (o) { return o.clase !== "vida" && !o.repite && o.meta > 0 && !o.logrado && usoObjetivo(o) !== "manual" && hudMismaFuente(hudFuenteObjetivo(o), f); }).slice(0, 3);
}
function hudLogros(f) {
  return S.objetivos.filter(function (o) { return o.clase !== "vida" && !o.repite && o.logrado && o.logrado.fecha && (f.tipo === "total" || hudMismaFuente(hudFuenteObjetivo(o), f)); });
}
function hudCompras(posId) {
  var cs = S.movimientos.filter(function (m) { return m.posId === posId && m.kind !== "sell" && m.kind !== "out" && m.amount > 0; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  var media = cs.length ? cs.reduce(function (a, m) { return a + m.amount; }, 0) / cs.length : 0;
  return cs.map(function (m, k) { return { fecha: m.date, t: hudT(m.date), imp: m.amount, r: k === 0 ? 7 : m.amount > 3 * media ? 4.5 : 2.4 }; });
}

/* ---------- Datos ---------- */
function hudDatos() {
  var f = HUD.fuente, s = serie(S, { fuente: f, modo: "valor" }), pts = s.puntos;
  var ts = pts.map(function (p) { return p ? hudT(p.fecha) : null; });
  var val = []; pts.forEach(function (p, k) { if (p && (HUD.modo !== "precio" || p.precio != null)) val.push(k); });
  HUD.d = { pts: pts, ts: ts, val: val, plana: s.plana, precioDisp: s.precioDisponible, cs: cortesOrdenados(S) };
  if (HUD.modo === "precio" && !s.precioDisponible) { HUD.modo = "valor"; return hudDatos(); }
  HUD.d.compras = f.tipo === "posicion" && HUD.modo === "precio" ? hudCompras(f.id) : [];
  HUD.d.proy = null;
  if (HUD.capas.proyeccion && HUD.modo === "valor" && val.length) {
    var u = pts[val[val.length - 1]], st = S.settings, aport;
    if (f.tipo === "total") aport = mediaInvertida(S, 12);
    else { var ids = idsDeFuente(S, f), d0 = fechaDe(hoyISO()); d0.setMonth(d0.getMonth() - 12); aport = Math.round(invertidoEntre(S, hoyISO(d0), hoyISO(), function (p) { return !!ids[p.id]; }, f.tipo === "posicion") / 12); }
    aport = Math.max(0, aport || 0);
    var t0 = hudT(u.fecha), mk = function (r) { return proyectar(u.vale, aport, r, 8, true); };
    HUD.d.proy = { t0: t0, aport: aport, r: st.rentab, pru: mk(st.rentab.prudente), med: mk(st.rentab.media), opt: mk(st.rentab.optimista), solo: mk(0) };
  }
}
function hudA(k) { var p = HUD.d.pts[k]; return HUD.modo === "precio" ? p.precio : p.vale; }
function hudB(k) { var p = HUD.d.pts[k]; return HUD.modo === "precio" ? p.costeMedio : p.pusiste; }
function hudVentanaRango(r) {
  var d = HUD.d, v = d.val; if (!v.length) return { t0: 0, t1: 1 };
  var first = d.ts[v[0]], last = d.ts[v[v.length - 1]];
  if (HUD.capas.proyeccion && d.proy) return { t0: first, t1: hudMasMeses(last, 96) };
  if (HUD.winFijo) return { t0: HUD.winFijo.t0, t1: HUD.winFijo.t1 };
  r = r || "todo";
  if (r === "todo" || v.length < 2) return { t0: first, t1: last === first ? first + 864e5 * 30 : last };
  var hoy = hudT(hoyISO()), corte = r === "YTD" ? Date.UTC(new Date(hoy).getUTCFullYear(), 0, 1) : hudMasMeses(hoy, -{ "6M": 6, "1A": 12, "2A": 24, "5A": 60 }[r]);
  var antes = v.filter(function (k) { return d.ts[k] < corte; }), t0 = antes.length ? d.ts[antes[antes.length - 1]] : first;
  if (t0 >= last) t0 = d.ts[v[v.length - 2]];
  return { t0: t0, t1: last };
}
function hudRangoDefecto() {
  var v = HUD.d.val; if (v.length < 2) return "todo";
  return HUD.d.ts[v[v.length - 1]] - HUD.d.ts[v[0]] < 2 * HUD_ANIO ? "todo" : "2A";
}
function hudVisibles() {
  var d = HUD.d, w = HUD.win, out = [];
  d.val.forEach(function (k, i) {
    var t = d.ts[k], dentro = t >= w.t0 && t <= w.t1;
    var vecino = !dentro && ((t < w.t0 && d.val[i + 1] != null && d.ts[d.val[i + 1]] >= w.t0) || (t > w.t1 && d.val[i - 1] != null && d.ts[d.val[i - 1]] <= w.t1));
    if (dentro || vecino) out.push(k);
  });
  return out;
}

/* ---------- Abrir y cerrar ---------- */
function abrirHud(op, origen) {
  if (HUD) cerrarHud(true);
  op = op || {};
  var f = op.fuente || { tipo: "total" };
  HUD = { fuente: f, modo: op.modo || "valor", capas: { vale: true, pusiste: true, mercado: true, objetivos: false, logros: f.tipo === "total", proyeccion: !!op.proyeccion, compras: true },
    vista: "grafico", sel: null, med: null, hoja: null, origen: origen || null, giro: _hudGiro, winFijo: op.ventana || null, objId: op.objId || null, tips: null };
  if (f.tipo === "posicion" && !op.modo) { var sp = serie(S, { fuente: f }); if (sp.precioDisponible && !esParado(S, porId(S.posiciones, f.id))) HUD.modo = "precio"; }
  hudDatos();
  HUD.capas.objetivos = !!op.objId || hudObjetivos(f).length > 0;
  HUD.rango = op.ventana ? null : hudRangoDefecto();
  HUD.win = hudVentanaRango(HUD.rango);
  var el = document.createElement("div");
  el.id = "hud"; el.className = "hud"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Gráfico a pantalla completa");
  document.body.appendChild(el); HUD.el = el;
  HUD.inertes = [];
  Array.prototype.forEach.call(document.body.children, function (x) { if (x !== el && x.id !== "aviso" && !x.inert && x.tagName !== "SCRIPT") { x.inert = true; HUD.inertes.push(x); } });
  document.body.classList.add("con-hud");
  hudMontar();
  hudPintar();
  var primera = !_hudVisto; _hudVisto = true;
  var reducido = hudReducido();
  if (!reducido) {
    var r = origen && origen.getBoundingClientRect && (origen.closest(".panel, .bloque, .mini-tend") || origen).getBoundingClientRect();
    if (r && r.width && (!HUD.giro || HUD.giro === 1)) {
      HUD.rectOrigen = r;
      el.animate([{ clipPath: "inset(" + r.top + "px " + (innerWidth - r.right) + "px " + (innerHeight - r.bottom) + "px " + r.left + "px round 18px)" }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }],
        { duration: 360, easing: "cubic-bezier(.32,.72,0,1)" });
    } else el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    if (primera) hudArranque();
  }
  if (S.settings.girarSolo) hudSensor(true);
  setTimeout(function () { var b = el.querySelector('[data-hud="cerrar"]'); if (b) b.focus({ preventScroll: true }); }, 30);
}
function cerrarHud(ya) {
  if (!HUD) return;
  if (ARENA.lienzo()) ARENA.lienzo().pausar(false);
  var H = HUD, el = H.el; HUD = null; if (H.ro) H.ro.disconnect();
  hudSensor(false);
  window.removeEventListener("keydown", hudTeclas, true);
  window.removeEventListener("resize", hudResize);
  var fin = function () {
    el.remove();
    H.inertes.forEach(function (x) { x.inert = false; });
    document.body.classList.remove("con-hud");
    ARENA.pintar();
    var o = H.origen; if (o && document.body.contains(o)) try { o.focus({ preventScroll: true }); } catch (e) {}
  };
  if (ya || hudReducido()) return fin();
  var r = H.rectOrigen, o = H.origen;
  if (o && document.body.contains(o) && !H.giro) r = (o.closest(".panel, .bloque, .mini-tend") || o).getBoundingClientRect();
  var a = r && r.width && !H.giro ? el.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 }, { clipPath: "inset(" + r.top + "px " + (innerWidth - r.right) + "px " + (innerHeight - r.bottom) + "px " + r.left + "px round 18px)", opacity: .2 }], { duration: 280, easing: "cubic-bezier(.32,.72,0,1)", fill: "forwards" })
    : el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" });
  el.style.pointerEvents = "none";
  a.onfinish = fin;
}
function hudTeclas(e) {
  if (!HUD) return;
  if (HUD.dib && HUD.dib.abanico && e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); return tocarLapiz(); }
  if (dibTeclas(e) || hudAtajos(e)) { e.stopImmediatePropagation(); return; }
  if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); if (HUD.hoja) { HUD.hoja = null; hudPintar(); } else if (HUD.dib && HUD.dib.on && !HUD.cmp) dibSalir(); else if (HUD.vista === "tabla") verTabla(false); else cerrarHud(); }
}
function hudResize() { if (HUD) hudPintar(); }

/* ---------- Esqueleto y cabecera ---------- */
var ICO_GIRAR = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M3 9a9 9 0 0 1 3-4M3 5v4h4M21 15a9 9 0 0 1-3 4M21 19v-4h-4"/></svg>';
var ICO_VERTICAL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/></svg>';
var ICO_X = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
var ICO_COMPARAR = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l5-6 4 3 5-7 4 4"/><path d="M3 20l6-3 4 1 8-5" opacity=".55"/></svg>';
var ICO_ARRIBA = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
var ICO_ABAJO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>';
function hudMontar() {
  var el = HUD.el; ["pointerup", "pointercancel"].forEach(function (t) { el.addEventListener(t, function () { if (ARENA.lienzo()) ARENA.lienzo().pausar(false); }, true); });
  el.addEventListener("click", hudClick);
  el.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target.matches("tr[data-hud]")) { e.preventDefault(); e.target.click(); } });
  el.addEventListener("pointerdown", function (e) {
    if (!HUD) return;
    if (HUD.tips && !e.target.closest(".hud-tip, [data-tip]")) { HUD.tips = null; var t = el.querySelector(".hud-tip"); if (t) t.remove(); }
    if (!e.target.closest(".hud-graf, .hud-mapa, button, tr, .hud-hoja, .hud-lect, .hud-tabla-caja, a, input")) { if (HUD.sel != null || HUD.med) { HUD.sel = null; HUD.med = null; hudReticula(); hudLectura(); } }
  });
  window.addEventListener("keydown", hudTeclas, true);
  window.addEventListener("resize", hudResize);
}
function hudBtn(attr, txt, extra) { return '<button type="button" class="hud-btn' + (extra && extra.cls ? " " + extra.cls : "") + '" data-hud="' + attr + '"' + (extra && extra.aria ? " " + extra.aria : "") + (extra && extra.dis ? " disabled" : "") + ">" + txt + "</button>"; }
function hudNCapas() { var n = 0; CAPAS_HUD.forEach(function (c) { if (HUD.capas[c[0]] && hudCapaUsable(c[0])) n++; }); return n; }
function hudCapaUsable(k) {
  if (k === "compras") return !!(HUD.d.compras && HUD.d.compras.length);
  if (HUD.modo === "precio") return k === "vale" || k === "pusiste" || k === "mercado";
  if (HUD.d.plana && (k === "pusiste" || k === "mercado")) return false;
  return true;
}
function hudGira() { return hudBtn("girar", ICO_GIRAR, { cls: "hud-ico", aria: 'aria-label="Girar a horizontal (G)" title="Girar"' }); }
/* 2.25 · La arena de la tarjeta viaja hasta aquí y se coloca bajo las líneas. Mientras mueves el rango se aparta; al soltar, vuelve. */
function hudEnBordes(filas, w) { /* recorta la serie a la ventana, con el valor justo en cada borde */
  var en = function (t) { for (var i = 1; i < filas.length; i++) if (filas[i][0] >= t) { var a = filas[i - 1], b = filas[i], q = (t - a[0]) / ((b[0] - a[0]) || 1); return b.map(function (v, k) { return a[k] + (v - a[k]) * q; }); } return filas[filas.length - 1].slice(); };
  var d = filas.filter(function (x) { return x[0] > w.t0 && x[0] < w.t1; }); if (filas[0][0] <= w.t0) d.unshift(en(w.t0)); if (filas[filas.length - 1][0] >= w.t1) d.push(en(w.t1)); return d;
}
function hudArena(G) {
  var g = HUD.el.querySelector(".hud-graf"), caja = g && g.querySelector(".hud-arena"), C = HUD.cmp, d = HUD.d, c = HUD.capas, w = HUD.win, AW = G.W - G.pl - G.pr, AH = G.H - G.pt - G.pb, dib = "";
  if (g && !C && c.vale !== false && hudTramos(G.vis, hudA).length === 1 && G.vis.length > 1) {
    var conB = (HUD.modo === "precio" || hudCapaUsable("pusiste")) && G.vis.every(function (k) { return hudB(k) != null; });
    var P = hudEnBordes(G.vis.map(function (k) { var a = hudA(k), b = conB && c.mercado ? hudB(k) : a; return [d.ts[k], a, b]; }), w), yy = function (v) { return Math.max(0, Math.min(1, (G.y(v) - G.pt) / AH)); };
    if (P.length > 1 && P[P.length - 1][0] > P[0][0]) dib = arena("capas", { p: P.map(function (q) { return [(G.x(q[0]) - G.pl) / AW, yy(q[1]), yy(q[2])]; }), vibra: 1 }, { k: "linea", principal: true });
  } else if (g && C && C.modo === "peso" && d.peso) {
    var ks = G.vis.filter(function (k) { return d.peso.porK[k]; }), or = d.peso.orden;
    if (ks.length > 1) { var Q = hudEnBordes(ks.map(function (k) { return [d.ts[k]].concat(or.map(function (id) { return (d.peso.porK[k][id] || 0) / 100; })); }), w); if (Q.length > 1) dib = arena("estratos", { p: Q.map(function (q) { return [(G.x(q[0]) - G.pl) / AW].concat(q.slice(1)); }), c: or.map(function (id) { var x = d.peso.info[id].color; return x ? x % 13 : 13; }) }, { k: "linea", principal: true }); }
  }
  if (g && !caja) { caja = document.createElement("div"); caja.className = "hud-arena"; g.insertBefore(caja, g.firstChild); }
  if (caja) { caja.style.cssText = "left:" + G.pl + "px;top:" + G.pt + "px;width:" + AW + "px;height:" + AH + "px"; caja.innerHTML = dib; }
  HUD.el.classList.toggle("con-arena", !!dib && !ARENA.velado); HUD.el.classList.remove("mueve"); ARENA.pintar();
}
function hudArenaLuego(ms) { if (!HUD) return; var H = HUD; clearTimeout(H.tArena); H.tArena = setTimeout(function () { if (HUD !== H) return; var g = H.el.querySelector(".hud-graf"); if (g && H.G && H.vista === "grafico" && !(H.cmp && H.cmp.modo === "cruzar")) hudArena(H.G); else { H.el.classList.remove("con-arena", "mueve"); ARENA.pintar(); } }, ms); }
function hudCabecera() {
  var g = HUD.giro, f = HUD.fuente;
  var sel = '<button type="button" class="hud-btn hud-selector hud-et" data-hud="serie" aria-label="Cambiar la serie: ' + esc(hudNombre(f, HUD.modo)) + '"><span>' + esc(hudNombre(f, HUD.modo)) + "</span> ▾</button>";
  var cerrar = hudBtn("cerrar", ICO_X, { cls: "hud-ico", aria: 'aria-label="Cerrar"' });
  var girar = hudBtn("girar", (g ? ICO_VERTICAL + "<span>Vertical</span>" : ICO_GIRAR + "<span>Girar</span>"), { aria: 'aria-label="' + (g ? "Volver a vertical" : "Girar a horizontal") + '"' });
  var vista = '<div class="hud-seg" role="tablist" aria-label="Vista">' + [["grafico", "Gráfico"], ["tabla", "Tabla"]].map(function (x) { return '<button type="button" role="tab" class="hud-btn" data-hud="vista:' + x[0] + '" aria-selected="' + (HUD.vista === x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>";
  var capas = hudBtn("capas", "Capas · " + hudNCapas(), { aria: 'aria-pressed="' + (HUD.hoja === "capas") + '"' });
  var rangos = hudRangos();
  /* 2.11 · «Tu mezcla»: asa para cerrar, la serie a la izquierda y Comparar y Girar a la derecha. Dibujar, Tabla y Capas bajan al pie. */
  if (!g) return '<header class="hud-cab hud-cab-v"><div class="hud-fila1">' + sel + '<span class="hud-hueco"></span>' +
    hudBtn("comparar", ICO_COMPARAR, { cls: "hud-ico", aria: 'aria-label="Comparar (C)" title="Comparar"', dis: typeof abrirComparar !== "function" }) +
    cerrar + "</div>" + hudSegPos() + "</header>";
  var tabla = hudBtn("vista:" + (HUD.vista === "tabla" ? "grafico" : "tabla"), HUD.vista === "tabla" ? "Gráfico" : "Tabla", { aria: 'aria-pressed="' + (HUD.vista === "tabla") + '"' });
  return '<header class="hud-cab hud-cab-h">' + sel + rangos + capas + tabla + hudBtn("comparar", ICO_COMPARAR, { cls: "hud-ico", aria: 'aria-label="Comparar (C)" title="Comparar"' }) + girar + cerrar + "</header>";
}
function hudRangos() {
  var proy = HUD.capas.proyeccion && HUD.d.proy;
  return '<div class="hud-rangos" role="group" aria-label="Rango">' + (proy ? '<span class="hud-et hud-futuro">Todo + futuro</span>' :
    RANGOS_HUD.map(function (r) { return '<button type="button" class="hud-btn hud-rango" data-hud="rango:' + r[0] + '" aria-pressed="' + (!HUD.libre && HUD.rango === r[0]) + '">' + r[1] + "</button>"; }).join("")) + "</div>";
}
function hudSegPos() {
  var f = HUD.fuente; if (f.tipo !== "posicion" || !HUD.d.precioDisp) return "";
  var hayCmp = typeof abrirComparar === "function";
  return '<div class="hud-seg hud-seg-pos" role="group" aria-label="Qué ver de la posición">' +
    '<button type="button" class="hud-btn" data-hud="modo:precio" aria-pressed="' + (HUD.modo === "precio") + '">Precio</button>' +
    '<button type="button" class="hud-btn" data-hud="modo:valor" aria-pressed="' + (HUD.modo === "valor") + '">Valor</button>' +
    '<button type="button" class="hud-btn" data-hud="compararPos"' + (hayCmp ? "" : ' disabled aria-label="Comparar %, pronto"') + ">Comparar %</button></div>";
}
function hudPintar() {
  /* 1: el móvil ya está tumbado (la web ha girado sola): mismo reparto apaisado, sin girar nada */
  var tumbado = innerWidth > innerHeight && innerHeight < 500; if (tumbado) HUD.giro = 1; else if (HUD.giro === 1) HUD.giro = 0;
  var el = HUD.el, g = HUD.giro; hudArenaLuego(0); el.classList.toggle("tumbado", g === 1);
  el.classList.toggle("girado", g === 90 || g === 1); el.classList.toggle("girado-neg", g === -90);
  el.classList.toggle("precio", HUD.modo === "precio");
  if (g && g !== 1) { el.style.width = innerHeight + "px"; el.style.height = innerWidth + "px"; el.style.transform = g === 90 ? "translateX(" + innerWidth + "px) rotate(90deg)" : "translateY(" + innerHeight + "px) rotate(-90deg)"; }
  else { el.style.width = ""; el.style.height = ""; el.style.transform = ""; }
  if (!el.querySelector(".hud-fondo")) {
    el.innerHTML = '<div class="hud-fondo"></div><div class="hud-velo"></div><div class="hud-rejilla"></div><div class="hud-util"></div>';
    var fo = $("#fondo"); el.querySelector(".hud-fondo").style.backgroundImage = (fo && (fo.style.backgroundImage || getComputedStyle(fo).backgroundImage)) || "none";
  }
  el.classList.toggle("comparando", !!HUD.cmp);
  if (HUD.cmp) return HUD.cmp.modo === "cruzar" ? cruzPintar() : hudCmpPintar();
  var mapa = '<div class="hud-mapa" aria-hidden="true"><svg></svg></div>';
  var cuerpo = HUD.vista === "tabla" ? '<div class="hud-tabla-caja">' + hudTabla() + "</div>" :
    '<div class="hud-graf" role="img" aria-label="' + esc(hudResumen()) + '"><svg class="hud-svg" aria-hidden="true"></svg></div>' + (g ? mapa : "");
  /* 2.11 · Pie en vertical: rangos, minimapa con el lápiz al lado y «↑ Tabla»; las capas, en el borde derecho */
  var pieV = "";
  if (!g && HUD.vista === "tabla") pieV = '<div class="hud-pie2">' + hudBtn("vista:grafico", ICO_ABAJO + "<span>Gráfico</span>", { cls: "hud-asa-tabla", aria: 'aria-label="Volver al gráfico"' }) + "</div>";
  else if (!g) {
    var dibOnV = !!(HUD.dib && HUD.dib.on), pocas = HUD.d.val.length < 2;
    pieV = (pocas ? "" : hudRangos()) +
      '<div class="hud-pie">' + (pocas ? '<button type="button" class="hud-btn hud-largo" data-hud="hacerFoto">Hacer una foto ahora</button>' : mapa) +
      (pocas ? "" : hudBtn("dibujar", ICO_LAPIZ, { cls: "dib-btn hud-fab", aria: 'aria-pressed="' + dibOnV + '" aria-label="Dibujar (D) · abre las herramientas" title="Dibujar"' })) + "</div>" +
      '<div class="hud-pie2">' + hudBtn("vista:tabla", ICO_ARRIBA + "<span>Tabla</span>", { cls: "hud-asa-tabla", aria: 'aria-label="Ver la tabla"' }) + hudGira() + "</div>" +
      '<button type="button" class="hud-borde-der" data-hud="capas" aria-pressed="' + (HUD.hoja === "capas") + '" aria-label="Capas · ' + hudNCapas() + ' (serie y capas)"><i></i><i></i></button>';
  }
  el.querySelector(".hud-util").innerHTML = '<i class="hud-esq e1"></i><i class="hud-esq e2"></i><i class="hud-esq e3"></i><i class="hud-esq e4"></i>' +
    hudCabecera() +
    '<div class="hud-cuerpo' + (HUD.vista === "tabla" ? " con-tabla" : "") + '">' + (HUD.vista === "tabla" && g ? "" : '<div class="hud-lect hud-panel"' + (HUD.dib && HUD.dib.on && HUD.vista === "grafico" ? "" : ' aria-hidden="true"') + "></div>") + cuerpo +
    (g && HUD.vista !== "tabla" ? '<aside class="hud-lado"></aside>' + "" : "") + "</div>" +
    pieV +
    (g && HUD.vista !== "tabla" ? '<p class="hud-ayuda">' + (HUD.d.val.length < 2 ? "Con dos fotos ya verás la línea." : "Arrastra para consultar · dos dedos para medir · pellizca para acercar") + "</p>" : "") +
    (HUD.hoja ? hudHoja() : "") +
    '<div class="hud-vivo" aria-live="polite"></div>';
  if (g && HUD.fuente.tipo === "posicion") { var lado = el.querySelector(".hud-lado"); if (lado) lado.insertAdjacentHTML("afterbegin", hudSegPos()); }
  if (g && HUD.vista !== "tabla") {
    var ld = el.querySelector(".hud-lado"), sg = HUD.modo !== "precio" && !(HUD.dib && HUD.dib.on) && hudObjetivos(HUD.fuente)[0];
    if (HUD.modo === "precio" && !(HUD.dib && HUD.dib.on)) ld.insertAdjacentHTML("beforeend", hudLaterales());
    else if (sg) ld.insertAdjacentHTML("beforeend", '<div class="hud-panel hud-lat"><div class="hud-et hud-oro">Siguiente</div><div class="hud-l3">' + esc(tituloVisible(sg.titulo)) + "</div></div>");
    if (HUD.d.val.length >= 2) ld.insertAdjacentHTML("beforeend", hudBtn("dibujar", ICO_LAPIZ, { cls: "dib-btn hud-fab", aria: 'aria-pressed="' + !!(HUD.dib && HUD.dib.on) + '" aria-label="Dibujar (D) · abre las herramientas"' }));
  }
  if (HUD.vista === "grafico") {
    hudDibujar(); hudGestos(); hudLectura(); hudEncaja(); lapizLargo(); if (HUD.dib && HUD.dib.abanico) pintarAbanico();
    /* Si el panel de lectura cambia de alto, el gráfico se redibuja a su nuevo tamaño (nunca pisa el mini-mapa) */
    if (HUD.ro) HUD.ro.disconnect();
    if (typeof ResizeObserver !== "undefined") {
      var gEl = el.querySelector(".hud-graf"), w0 = gEl.clientWidth, h0 = gEl.clientHeight, pend = false;
      HUD.ro = new ResizeObserver(function () { if (!HUD || pend) return; if (gEl.clientWidth === w0 && gEl.clientHeight === h0) return; w0 = gEl.clientWidth; h0 = gEl.clientHeight; pend = true; requestAnimationFrame(function () { pend = false; if (HUD && document.body.contains(gEl)) { hudDibujar(); hudArenaLuego(60); } }); });
      HUD.ro.observe(gEl);
    }
  }
  if (HUD.vista === "tabla" && !g) hudLectura();
  gestoTabla(); gestoBorde();
  hudCabGesto();
}
function hudResumen() {
  var d = HUD.d, v = hudVisibles().filter(function (k) { return d.ts[k] >= HUD.win.t0 && d.ts[k] <= HUD.win.t1; });
  if (v.length < 2) return "Gráfico de " + hudNombreCorto(HUD.fuente) + ": aún no hay dos fotos.";
  var a = d.pts[v[0]], b = d.pts[v[v.length - 1]], pr = HUD.modo === "precio";
  return (pr ? "Precio de " : "Evolución de ") + hudNombreCorto(HUD.fuente) + " de " + mesAnioL(a.fecha) + " a " + mesAnioL(b.fecha) + ": de " + (pr ? eur(a.precio, 2) : eur(a.vale)) + " a " + (pr ? eur(b.precio, 2) : eur(b.vale));
}

/* ---------- Dibujo ---------- */
function hudGeo() {
  var g = HUD.el.querySelector(".hud-graf"); if (!g) return null;
  var W = Math.max(120, g.clientWidth), H = Math.max(120, g.clientHeight), pr = HUD.modo === "precio";
  var G = { W: W, H: H, pl: 12, pr: 60, pt: 18, pb: 26 }, w = HUD.win, d = HUD.d; /* 2.11 · márgenes de «Tu mezcla» */
  G.x = function (t) { return G.pl + (t - w.t0) / (w.t1 - w.t0 || 1) * (W - G.pl - G.pr); };
  G.tDeX = function (x) { return w.t0 + (x - G.pl) / (W - G.pl - G.pr) * (w.t1 - w.t0); };
  var vis = hudVisibles(), lo = Infinity, hi = -Infinity, mete = function (v) { if (v != null && isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } };
  vis.forEach(function (k) { mete(hudA(k)); if (HUD.capas.pusiste || pr) mete(hudB(k)); });
  if (d.proy) [d.proy.pru, d.proy.opt].forEach(function (s) { s.forEach(function (v, m) { var t = hudMasMeses(d.proy.t0, m); if (t >= w.t0 && t <= w.t1) mete(v); }); });
  if (HUD.capas.objetivos && !pr) hudObjetivos(HUD.fuente).forEach(function (o) { if (d.proy || o.meta <= hi * 1.35) mete(o.meta); });
  if (!isFinite(lo)) { lo = 0; hi = 1; }
  if (hi === lo) { hi += Math.max(100, Math.abs(hi) * .05); lo -= Math.max(100, Math.abs(lo) * .05); }
  var pad = (hi - lo) * .08; lo -= pad; hi += pad;
  if (!pr && lo < 0 && vis.every(function (k) { return hudA(k) >= 0; })) lo = Math.min(0, lo);
  G.lo = lo; G.hi = hi;
  G.y = function (v) { return G.pt + (1 - (v - lo) / (hi - lo)) * (H - G.pt - G.pb); };
  G.vDeY = function (y) { return lo + (1 - (y - G.pt) / (H - G.pt - G.pb)) * (hi - lo); };
  G.vis = vis;
  return G;
}
function hudTramos(vis, fn) { /* trozos de la línea: un hueco (null) corta la línea, nunca la baja a cero */
  var d = HUD.d, out = [], cur = [];
  vis.forEach(function (k, i) {
    var prev = vis[i - 1];
    if (prev != null) { var hayHueco = false; for (var j = prev + 1; j < k; j++) if (!d.pts[j] || hudA(j) == null) hayHueco = true; if (hayHueco && cur.length) { out.push(cur); cur = []; } }
    if (fn(k) == null) { if (cur.length) out.push(cur); cur = []; return; }
    cur.push(k);
  });
  if (cur.length) out.push(cur);
  return out.filter(function (c) { return c.length; });
}
function hudPath(G, ks, fn) { return ks.map(function (k, i) { return (i ? "L" : "M") + G.x(HUD.d.ts[k]).toFixed(1) + " " + G.y(fn(k)).toFixed(1); }).join(""); }
function hudEstrella(x, y, r) {
  var s = ""; for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; s += (i ? "L" : "M") + (x + rr * Math.cos(a)).toFixed(1) + " " + (y + rr * Math.sin(a)).toFixed(1); }
  return s + "Z";
}
function hudValorEn(t) { /* valor de la línea en una fecha (recta entre dos fotos) para colocar estrellas y compras */
  var d = HUD.d, v = d.val, prev = null;
  for (var i = 0; i < v.length; i++) {
    var k = v[i]; if (d.ts[k] === t) return hudA(k);
    if (d.ts[k] > t) { if (prev == null) return hudA(k); var a = d.ts[prev], b = d.ts[k]; return hudA(prev) + (hudA(k) - hudA(prev)) * (t - a) / (b - a); }
    prev = k;
  }
  return prev != null ? hudA(prev) : null;
}
function hudDibujar() {
  if (HUD.cmp && HUD.cmp.modo === "cruzar") { HUD.cruz = cruzDatos(); return cruzDibujar(); }
  if (HUD.cmp) return hudCmpDibujar();
  var G = hudGeo(); if (!G) return; HUD.G = G;
  var d = HUD.d, svg = HUD.el.querySelector(".hud-svg"), pr = HUD.modo === "precio", c = HUD.capas, out = [];
  svg.setAttribute("viewBox", "0 0 " + G.W + " " + G.H); svg.setAttribute("width", G.W); svg.setAttribute("height", G.H);
  out.push('<defs><clipPath id="hudClip"><rect x="' + G.pl + '" y="0" width="' + (G.W - G.pl - G.pr) + '" height="' + G.H + '"/></clipPath><clipPath id="hudClipDib"><rect x="0" y="0" width="' + G.W + '" height="' + G.H + '"/></clipPath></defs>');
  /* Ejes: valores a la derecha; fechas debajo (enero y julio, o cada trimestre si hay sitio) */
  var paso = hudPaso((G.hi - G.lo) / 4), ej = "";
  for (var v = Math.ceil(G.lo / paso) * paso; v <= G.hi; v += paso) {
    var yy = G.y(v); if (yy < G.pt - 4 || yy > G.H - G.pb + 2) continue;
    ej += '<line class="hud-eje-l" x1="' + G.pl + '" x2="' + (G.W - G.pr) + '" y1="' + yy.toFixed(1) + '" y2="' + yy.toFixed(1) + '"/><text class="hud-eje" x="' + (G.W - G.pr + 6) + '" y="' + (yy + 4).toFixed(1) + '">' + hudEje(v, pr) + "</text>";
  }
  var span = (HUD.win.t1 - HUD.win.t0) / (30.44 * 864e5), anchoMes = (G.W - G.pl - G.pr) / Math.max(span, 1);
  var cada = anchoMes * 3 >= 44 ? 3 : anchoMes * 6 >= 44 ? 6 : anchoMes * 12 >= 44 ? 12 : anchoMes * 24 >= 44 ? 24 : 60;
  if (anchoMes >= 46 && span <= 8) cada = 1;
  var dm = new Date(HUD.win.t0); dm = Date.UTC(dm.getUTCFullYear(), dm.getUTCMonth() + 1, 1);
  for (var t = dm; t <= HUD.win.t1; t = hudMasMeses(t, 1)) {
    var D = new Date(t), m = D.getUTCMonth(), idx = D.getUTCFullYear() * 12 + m;
    if (cada >= 12 ? (m !== 0 || (D.getUTCFullYear() % (cada / 12))) : (idx % cada)) continue;
    var xx = G.x(t); if (xx < G.pl + 10 || xx > G.W - G.pr - 10) continue;
    ej += '<text class="hud-eje" x="' + xx.toFixed(1) + '" y="' + (G.H - 6) + '" text-anchor="middle">' + HUD_M[m] + " " + String(D.getUTCFullYear()).slice(2) + "</text>";
  }
  out.push('<g class="hud-ejes">' + ej + "</g>");
  var g = '<g clip-path="url(#hudClip)" class="hud-lineas">';
  /* Proyección: cono entre prudente y optimista, media discontinua y «HOY» */
  if (d.proy) {
    var P = d.proy, pt = function (s, m) { return G.x(hudMasMeses(P.t0, m)).toFixed(1) + " " + G.y(s[m]).toFixed(1); };
    var cono = P.opt.map(function (v, m) { return (m ? "L" : "M") + pt(P.opt, m); }).join("") + P.pru.map(function (v, m) { return "L" + pt(P.pru, P.pru.length - 1 - m); }).join("") + "Z";
    var lin = function (s) { return s.map(function (v, m) { return (m ? "L" : "M") + pt(s, m); }).join(""); };
    var xh = G.x(P.t0).toFixed(1);
    g += '<path class="hud-cono" d="' + cono + '"/><path class="hud-proy-ext" d="' + lin(P.pru) + '"/><path class="hud-proy-ext" d="' + lin(P.opt) + '"/><path class="hud-proy-med" d="' + lin(P.med) + '"/>' +
      '<line class="hud-hoy" x1="' + xh + '" x2="' + xh + '" y1="' + G.pt + '" y2="' + (G.H - G.pb) + '"/><text class="hud-et-svg" x="' + (+xh + 5) + '" y="' + (G.H - G.pb - 6) + '">HOY</text>';
  }
  var tramosA = hudTramos(G.vis, hudA), tramosB = hudTramos(G.vis, hudB);
  if (c.mercado && hudCapaUsable("mercado")) tramosA.forEach(function (ks) {
    var conB = ks.filter(function (k) { return hudB(k) != null; }); if (conB.length < 2) return;
    g += '<path class="' + (pr ? "hud-area-precio" : "hud-area-mercado") + '" d="' + hudPath(G, conB, hudA) + conB.slice().reverse().map(function (k) { return "L" + G.x(d.ts[k]).toFixed(1) + " " + G.y(hudB(k)).toFixed(1); }).join("") + 'Z"/>';
  });
  if (c.pusiste && hudCapaUsable("pusiste")) tramosB.forEach(function (ks) { g += '<path class="' + (pr ? "hud-coste" : "hud-pusiste") + '" d="' + hudPath(G, ks, hudB) + '"/>'; });
  if (c.vale) tramosA.forEach(function (ks) { var p = hudPath(G, ks, hudA); g += '<path class="hud-halo" d="' + p + '"/><path class="hud-linea" pathLength="1" d="' + p + '"/>'; });
  g += '<path class="hud-tramo" d=""/></g>';
  /* Objetivos: línea dorada con su nombre; «cuándo llegas» con la proyección */
  var enc = "";
  if (c.objetivos && !pr) hudObjetivos(HUD.fuente).forEach(function (o) {
    var y = G.y(o.meta), nom = esc(tituloVisible(o.titulo)) + (/€/.test(o.titulo) ? "" : " · " + eur(o.meta)); if (y < G.pt - 2 || y > G.H - G.pb) { enc += '<text class="hud-obj-et" x="' + (G.pl + 4) + '" y="' + (G.pt + 2) + '">↑ ' + nom + "</text>"; return; }
    enc += '<line class="hud-obj" x1="' + G.pl + '" x2="' + (G.W - G.pr) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/><text class="hud-obj-et" x="' + (G.pl + 4) + '" y="' + (y - 5).toFixed(1) + '">' + nom + "</text>";
    var ll = d.proy && hudLlegas(o.meta); if (ll && ll.med) { var xc = G.x(ll.med.t), yc = y; enc += hudReticulaSvg("hud-cruce", xc, yc); }
  });
  if (c.logros && !pr) hudLogros(HUD.fuente).forEach(function (o) {
    var t = hudT(o.logrado.fecha); if (t < HUD.win.t0 || t > HUD.win.t1) return; var vv = hudValorEn(t); if (vv == null) return;
    var x = G.x(t), y = G.y(vv);
    enc += '<g class="hud-logro" data-tip="logro:' + esc(o.id) + '"><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="16" fill="transparent"/><path d="' + hudEstrella(x, y, 9) + '"/><text x="' + x.toFixed(1) + '" y="' + (y - 13).toFixed(1) + '" text-anchor="' + (x < G.pl + 70 ? "start" : x > G.W - G.pr - 70 ? "end" : "middle") + '">' + esc(tituloVisible(o.titulo)) + "</text></g>";
  });
  if (c.compras !== false) d.compras.forEach(function (cpr, i) {
    if (cpr.t < HUD.win.t0 || cpr.t > HUD.win.t1) return; var vv = hudValorEn(cpr.t); if (vv == null) return;
    enc += '<g class="hud-compra" data-tip="compra:' + i + '"><circle cx="' + G.x(cpr.t).toFixed(1) + '" cy="' + G.y(vv).toFixed(1) + '" r="14" fill="transparent"/><circle class="pt" cx="' + G.x(cpr.t).toFixed(1) + '" cy="' + G.y(vv).toFixed(1) + '" r="' + cpr.r + '"/></g>';
  });
  out.push(g, enc, typeof dibSvg === "function" ? dibSvg(G) : "");
  /* Capa dinámica: zona de medida, guías y retículas (se mueven sin redibujar las líneas) */
  out.push('<rect class="hud-zona" x="0" y="' + G.pt + '" width="0" height="' + (G.H - G.pt - G.pb) + '" style="display:none"/>' +
    '<line class="hud-guia-v" y1="' + G.pt + '" y2="' + (G.H - G.pb) + '" style="display:none"/><line class="hud-guia-h" x1="' + G.pl + '" x2="' + (G.W - G.pr) + '" style="display:none"/>' +
    hudReticulaSvg("hud-ret ra", -99, -99) + hudReticulaSvg("hud-ret rb", -99, -99) + '<g class="hud-et-ejes" style="display:none"></g>');
  svg.innerHTML = out.join("");
  if (typeof dibPintarSel === "function") dibPintarSel();
  hudLlegasPanel();
  hudMapa();
  hudReticula();
}
function hudPaso(bruto) { var p = Math.pow(10, Math.floor(Math.log10(Math.max(bruto, 1)))), n = bruto / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
function hudReticulaSvg(cls, x, y) {
  return '<g class="' + cls + '" transform="translate(' + x + " " + y + ')"><circle class="r-anillo" r="8"/><circle class="r-punto" r="3.5"/><circle class="r-centro" r="1.25"/>' +
    '<path class="r-marcas" d="M0 -21v6M0 15v6M-21 0h6M15 0h6"/></g>';
}
function hudLlegas(meta) {
  var P = HUD.d.proy; if (!P) return null;
  var cuando = function (s) { for (var m = 0; m < s.length; m++) if (s[m] >= meta) return { m: m, t: hudMasMeses(P.t0, m) }; return null; };
  return { med: cuando(P.med), pru: cuando(P.pru), opt: cuando(P.opt), solo: cuando(P.solo) };
}
function hudLlegasPanel() {
  var g = HUD.el.querySelector(".hud-graf"), viejo = g && g.querySelector(".hud-llegas"); if (viejo) viejo.remove();
  return; /* 2.20 · lo dice el panel de lectura, en dorado */
  var o = hudObjetivos(HUD.fuente)[0]; if (!o) return;
  var ll = hudLlegas(o.meta), P = HUD.d.proy, tx = function (x) { return x ? (x.m === 0 ? "ya" : hudMes(hudISO(x.t))) : "más de 8 años"; };
  g.insertAdjacentHTML("beforeend", '<div class="hud-panel hud-llegas"><div class="hud-et">' + esc(eur(o.meta)) + " · Cuándo llegas</div>" +
    '<div class="hud-ll-med">Con la media (' + numTexto(P.r.media) + ' %): <b class="hud-cifra">' + tx(ll.med) + "</b></div>" +
    '<div class="hud-ll-peq">Prudente ' + tx(ll.pru) + " · optimista " + tx(ll.opt) + " · solo aportando " + tx(ll.solo) + "</div></div>");
}
function hudMapa() {
  var m = HUD.el.querySelector(".hud-mapa svg"); if (!m) return;
  var d = HUD.d, W = m.parentNode.clientWidth || 300, H = 36; if (d.val.length < 2) { m.innerHTML = ""; return; }
  var t0 = d.ts[d.val[0]], t1 = d.ts[d.val[d.val.length - 1]];
  if (d.proy) t1 = Math.max(t1, HUD.win.t1);
  var lo = Infinity, hi = -Infinity; d.val.forEach(function (k) { lo = Math.min(lo, hudA(k)); hi = Math.max(hi, hudA(k)); }); if (hi === lo) hi = lo + 1;
  var X = function (t) { return 2 + (t - t0) / (t1 - t0 || 1) * (W - 4); }, Y = function (v) { return 4 + (1 - (v - lo) / (hi - lo)) * (H - 8); };
  HUD.mapa = { X: X, t0: t0, t1: t1, W: W };
  var xa = X(Math.max(t0, HUD.win.t0)), xb = X(Math.min(t1, HUD.win.t1));
  m.setAttribute("viewBox", "0 0 " + W + " " + H); m.setAttribute("width", W); m.setAttribute("height", H);
  m.innerHTML = '<path class="hud-mapa-l" d="' + d.val.map(function (k, i) { return (i ? "L" : "M") + X(d.ts[k]).toFixed(1) + " " + Y(hudA(k)).toFixed(1); }).join("") + '"/>' +
    '<rect class="hud-mapa-v" x="' + xa.toFixed(1) + '" y="1" width="' + Math.max(6, xb - xa).toFixed(1) + '" height="' + (H - 2) + '" rx="3"/>' +
    '<line class="hud-mapa-b" x1="' + xa.toFixed(1) + '" x2="' + xa.toFixed(1) + '" y1="6" y2="' + (H - 6) + '"/><line class="hud-mapa-b" x1="' + xb.toFixed(1) + '" x2="' + xb.toFixed(1) + '" y1="6" y2="' + (H - 6) + '"/>';
}
function hudPonRet(cls, k) {
  var r = HUD.el.querySelector(".hud-ret." + cls); if (!r) return;
  if (k == null || !HUD.G) { r.setAttribute("transform", "translate(-99 -99)"); r.style.display = "none"; return; }
  r.style.display = ""; r.setAttribute("transform", "translate(" + HUD.G.x(HUD.d.ts[k]).toFixed(1) + " " + HUD.G.y(hudA(k)).toFixed(1) + ")");
}
function hudReticula() {
  var el = HUD && HUD.el; if (!el || !HUD.G) return;
  if (HUD.cmp) return HUD.cmp.modo === "cruzar" ? cruzReticula() : hudCmpReticula();
  var G = HUD.G, sel = HUD.sel, med = HUD.med, gv = el.querySelector(".hud-guia-v"), gh = el.querySelector(".hud-guia-h"), zona = el.querySelector(".hud-zona"), et = el.querySelector(".hud-et-ejes"), tr = el.querySelector(".hud-tramo"), svg = el.querySelector(".hud-svg");
  if (!gv) return;
  svg.classList.toggle("midiendo", !!med); if (et) et.style.display = "none";
  if (med) {
    hudPonRet("ra", med.a); hudPonRet("rb", med.b);
    var xa = G.x(HUD.d.ts[med.a]), xb = G.x(HUD.d.ts[med.b]);
    zona.style.display = ""; zona.setAttribute("x", Math.min(xa, xb).toFixed(1)); zona.setAttribute("width", Math.abs(xb - xa).toFixed(1));
    var ks = HUD.d.val.filter(function (k) { return k >= med.a && k <= med.b; });
    tr.setAttribute("d", hudPath(G, ks, hudA)); gv.style.display = "none"; gh.style.display = "none";
    return;
  }
  zona.style.display = "none"; tr.setAttribute("d", ""); hudPonRet("rb", null);
  if (sel == null) { hudPonRet("ra", null); gv.style.display = "none"; gh.style.display = "none"; return; }
  hudPonRet("ra", sel);
  var x = G.x(HUD.d.ts[sel]).toFixed(1), y = G.y(hudA(sel)).toFixed(1);
  gv.style.display = ""; gv.setAttribute("x1", x); gv.setAttribute("x2", x);
  gh.style.display = ""; gh.setAttribute("y1", y); gh.setAttribute("y2", y);
  if (et) { et.style.display = ""; var tv = hudEje(hudA(sel), HUD.modo === "precio"), tf = hudFechaEt(HUD.d.pts[sel].fecha), tw = tf.length * 7 + 12, tx = Math.max(2, Math.min(G.W - G.pr - tw, +x - tw / 2));
    et.innerHTML = '<rect x="' + (G.W - G.pr + 1) + '" y="' + (+y - 10).toFixed(1) + '" width="' + (G.pr - 3) + '" height="20" rx="6"/><text x="' + (G.W - G.pr + 6) + '" y="' + (+y + 4).toFixed(1) + '">' + tv + '</text><rect x="' + tx.toFixed(1) + '" y="' + (G.H - 20) + '" width="' + tw + '" height="19" rx="6"/><text x="' + (tx + 6).toFixed(1) + '" y="' + (G.H - 6.5) + '">' + tf + "</text>"; }
}

/* ---------- Panel de lectura ---------- */
function hudLectura() {
  if (!HUD) return;
  if (HUD.cmp) return HUD.cmp.modo === "cruzar" ? null : hudCmpLectura();
  var el = HUD.el, box = el.querySelector(".hud-lect"); if (!box) return;
  var d = HUD.d, html;
  if (d.val.length < 1) html = '<div class="hud-et">Sin fotos</div><div class="hud-l2">Esta serie aún no tiene ningún valor apuntado.</div>';
  else if (HUD.dib && HUD.dib.on && HUD.vista === "grafico" && !HUD.med) html = hudLectDibujo();
  else if (HUD.med) html = hudLectMedida(HUD.med.a, HUD.med.b);
  else if (d.val.length === 1) html = hudLectUna();
  else if (d.proy && HUD.sel == null && HUD.capas.objetivos && HUD.modo !== "precio" && hudObjetivos(HUD.fuente)[0]) html = hudLectProyeccion();
  else html = HUD.modo === "precio" ? hudLectPrecio(HUD.sel) : hudLectValor(HUD.sel);
  box.innerHTML = html; box.classList.toggle("midiendo", !!HUD.med); box.classList.toggle("dibujando", !!(HUD.dib && HUD.dib.on && !HUD.med));
  hudEncaja();
  if (!(HUD.dib && HUD.dib.on)) hudVivo(box.textContent);
}
function hudLectUna() { var p = HUD.d.pts[HUD.d.val[0]]; return '<div class="hud-et">Una sola foto · ' + hudFechaEt(p.fecha) + '</div><div class="hud-cifra hud-grande" data-v="' + p.vale + '">' + eur(hudA(HUD.d.val[0]), 2) + '</div><div class="hud-l3">Con la próxima foto aparecerá la línea.</div>'; }
function hudPrimeroVisible() { var d = HUD.d, v = d.val.filter(function (k) { return d.ts[k] >= HUD.win.t0 && d.ts[k] <= HUD.win.t1; }); return v.length ? v[0] : d.val[0]; }
function hudCambio(ka, kb) {
  var d = HUD.d, a = d.pts[ka], b = d.pts[kb];
  if (HUD.fuente.tipo === "total") { var ca = porId(S.cortes, a.corteId), cb = porId(S.cortes, b.corteId); if (ca && cb && ca !== cb) { var ch = cambioEntre(S, ca, cb); return { total: ch.total, tuyo: ch.tuyo, mercado: ch.mercado }; } }
  var tot = b.vale - a.vale, tuyo = d.plana ? tot : b.pusiste - a.pusiste; return { total: tot, tuyo: tuyo, mercado: tot - tuyo };
}
function hudLectValor(sel) {
  var d = HUD.d, k = sel != null ? sel : d.val[d.val.length - 1], p = d.pts[k], k0 = hudPrimeroVisible();
  var et = (sel == null ? "Última foto · " : "Foto · ") + hudFechaEt(p.fecha);
  var h = '<div class="hud-et">' + et + '</div><div class="hud-cifra hud-grande" data-v="' + p.vale + '">' + eur(p.vale, 2) + "</div>";
  /* 2.11 · Tres celdas: Pusiste, Del mercado y el cambio del rango que ves */
  var celda = function (k1, v, cls, sub) { return '<div class="hud-celda"><span class="hud-celda-k">' + k1 + '</span><b class="hud-cifra ' + (cls || "") + '">' + v + "</b>" + (sub ? "<small class=\"hud-cifra\">" + sub + "</small>" : "") + "</div>"; };
  var celdas = "";
  if (!d.plana) celdas += celda("Aportado", eur(p.pusiste)) + celda("Del mercado", eurS(p.mercado), "hud-acento");
  if (k0 != null && k0 !== k && d.pts[k0]) {
    var ch = hudCambio(k0, k), base0 = d.pts[k0].vale, etR = !HUD.libre && HUD.rango ? (RANGOS_HUD.filter(function (r) { return r[0] === HUD.rango; })[0] || [0, ""])[1] : "desde " + hudMes(d.pts[k0].fecha);
    celdas += celda("Cambio " + etR, eurS(ch.total), "", base0 ? pctSigno(ch.total / base0 * 100) : "");
  }
  if (celdas) h += '<div class="hud-celdas">' + celdas + "</div>";
  if (p.sinActualizar && HUD.fuente.tipo === "posicion") h += '<div class="hud-l3 hud-tenue">No se actualizó en esta foto: es el valor de la anterior.</div>';
  if (d.plana) h += '<div class="hud-l3 hud-tenue">Dinero parado: lo aportado es lo que vale.</div>';
  return h;
}
function hudLectPrecio(sel) {
  var d = HUD.d, k = sel != null ? sel : d.val[d.val.length - 1], p = d.pts[k], pos = porId(S.posiciones, HUD.fuente.id);
  var max = -Infinity, cuandoMax = null; d.val.forEach(function (j) { if (j <= k && d.pts[j].precio >= max) { max = d.pts[j].precio; cuandoMax = d.pts[j].fecha; } });
  var sobre = p.costeMedio ? (p.precio / p.costeMedio - 1) * 100 : null, desdeMax = max > 0 ? (p.precio / max - 1) * 100 : 0;
  var nComp = d.compras.filter(function (c) { return c.fecha <= p.fecha; }).length;
  var h = '<div class="hud-et">' + (sel == null ? "Hoy · " + hudFechaEt(p.fecha) : hudFechaEt(p.fecha) + " · Foto " + (k + 1)) + "</div>" +
    '<div class="hud-cifra hud-grande" data-v="' + p.precio + '">' + eur(p.precio, 2) + ' <small>/ part.</small></div>';
  if (sobre != null) h += '<div class="hud-l2"><b class="hud-cifra ' + hudCls(sobre) + '">' + pctSigno(sobre) + "</b> sobre tu coste medio (" + eur(p.costeMedio, 2) + ")</div>";
  h += '<div class="hud-l3 hud-cifra">' + numTexto(Math.round(p.unidades * 10) / 10) + " participaciones · " + eur(p.vale) + "</div>";
  h += '<div class="hud-l3">' + (desdeMax >= -0.05 ? "Estás en tu máximo" : "A " + pctSigno(desdeMax) + " de tu máximo (" + hudMes(cuandoMax) + ")") + " · " + nComp + (nComp === 1 ? " compra" : " compras") + "</div>";
  if (pos && pos.currency !== base()) h += '<div class="hud-l3 hud-tenue">En euros con el cambio de cada foto.</div>';
  return h;
}
function hudLectMedida(a, b) {
  var d = HUD.d, pa = d.pts[a], pb = d.pts[b], meses = Math.round(mesesEntre(pa.fecha, pb.fecha));
  var h = '<div class="hud-et">Midiendo · ' + hudMesEt(pa.fecha) + " → " + hudMesEt(pb.fecha) + " · " + meses + (meses === 1 ? " mes" : " meses") + "</div>";
  if (HUD.modo === "precio") {
    var dp = (pb.precio / pa.precio - 1) * 100;
    return h + '<div class="hud-cifra hud-grande ' + hudCls(dp) + '">' + pctSigno(dp) + '</div><div class="hud-l2">Precio de ' + eur(pa.precio, 2) + " a " + eur(pb.precio, 2) + "</div>";
  }
  var ch = hudCambio(a, b), tir = tirFuente(S, HUD.fuente, pa.fecha, pb.fecha);
  var ind = serie(S, { fuente: HUD.fuente, desde: pa.fecha, hasta: pb.fecha }).puntos, cm = caidaMaxima(ind);
  h += '<div class="hud-cifra hud-grande ' + hudCls(ch.total) + '">' + eurS(ch.total) + (pa.vale > 0 ? " <small>" + pctSigno(ch.total / pa.vale * 100) + "</small>" : "") + "</div>";
  if (!d.plana) h += '<div class="hud-l2"><span><i class="hud-pt tuyo"></i>Tuyos <b class="hud-cifra">' + eurS(ch.tuyo) + '</b></span><span><i class="hud-pt mercado"></i>del mercado <b class="hud-cifra ' + hudCls(ch.mercado) + '">' + eurS(ch.mercado) + "</b></span></div>";
  h += '<div class="hud-l3">Rentabilidad anual <b class="hud-cifra">' + (mesesEntre(pa.fecha, pb.fecha) < 3 ? "necesito 3 meses" : tir == null ? "—" : pctSigno(tir)) + "</b></div>";
  h += '<div class="hud-l3">Mayor caída <b class="hud-cifra">' + (cm.fecha && cm.pct < -0.05 ? pctSigno(cm.pct) + "</b> (" + hudMes(cm.fecha) + ")" : "sin caídas</b>") + "</div>";
  return h;
}
function hudLaterales() {
  var f = HUD.fuente, pos = porId(S.posiciones, f.id), d = HUD.d; if (!pos || !d.val.length) return "";
  var p = d.pts[d.val[d.val.length - 1]], gan = p.vale - p.pusiste, uc = estadoAlDia(S), u = unidadesEn(S, pos.id, uc, hoyISO());
  var tir = tirFuente(S, f), com = esParado(S, pos) ? 0 : comisionPropuesta(pos, "venta", p.vale) || 0, imp = impuestoEstimado(S, pos.id, p.vale, gan - com).importe || 0;
  var panel = function (et, cifra, sub) { return '<div class="hud-panel hud-lat"><div class="hud-et">' + et + '</div><div class="hud-cifra hud-media">' + cifra + "</div>" + (sub ? '<div class="hud-l3">' + sub + "</div>" : "") + "</div>"; };
  return panel("Ganancia", '<span class="' + hudCls(gan) + '">' + (u && u.estimadas ? "≈ " : "") + eurS(gan) + "</span>", u && u.estimadas ? "estimada" : "exacta") +
    panel("Rentabilidad anual", tir == null ? "—" : '<span class="' + hudCls(tir) + '">' + pctSigno(tir) + "</span>", tir == null ? "necesito 3 meses" : "desde que la tienes") +
    panel("Si vendieras hoy", "≈ " + eur(p.vale - imp - com), "estimación · Hacienda ≈ " + eur(imp) + (com ? " · comisión ≈ " + eur(com) : ""));
}
var _hudVivoT = 0, _hudVivoP = null;
function hudVivo(txt) {
  _hudVivoP = txt; if (_hudVivoT) return;
  _hudVivoT = setTimeout(function () { _hudVivoT = 0; var v = HUD && HUD.el.querySelector(".hud-vivo"); if (v && _hudVivoP) v.textContent = _hudVivoP; }, 1000);
}

/* ---------- Tabla y «Copiar» ---------- */
function hudFilasTabla() {
  var d = HUD.d, ks = d.val.filter(function (k) { return d.ts[k] >= HUD.win.t0 && d.ts[k] <= HUD.win.t1; });
  if (!ks.length) ks = d.val.slice();
  return ks.slice().reverse();
}
function hudTabla() {
  var d = HUD.d, ks = hudFilasTabla(), pr = HUD.modo === "precio";
  var cab = pr ? ["Foto", "Precio", "Coste medio", "Part.", "Vale"] : ["Foto", "Vale", "Aportado", "Mercado", "Cambio"];
  var sinE = function (t) { return t.replace(/\s?€/g, ""); };
  var filas = ks.map(function (k) {
    var p = d.pts[k], i = d.val.indexOf(k), ant = i > 0 ? d.pts[d.val[i - 1]] : null;
    var celdas = pr ? [eur(p.precio, 2), p.costeMedio != null ? eur(p.costeMedio, 2) : "—", numTexto(Math.round(p.unidades * 100) / 100), eur(p.vale)]
      : [eur(p.vale), '<span class="hud-tuyo-t">' + eur(p.pusiste) + "</span>", '<span class="hud-mercado-t">' + eurS(p.mercado) + "</span>", ant ? '<span class="' + hudCls(p.vale - ant.vale) + '">' + eurS(p.vale - ant.vale) + "</span>" : "—"];
    return '<tr data-hud="fila:' + k + '" tabindex="0"' + (HUD.sel === k ? ' class="sel" aria-selected="true"' : "") + '><th scope="row"><button type="button" class="hud-fila" data-hud="fila:' + k + '">' + hudFechaCopia(p.fecha) + "</button></th>" +
      celdas.map(function (c) { return '<td class="hud-cifra">' + sinE(c) + "</td>"; }).join("") + "</tr>";
  }).join("");
  return '<div class="hud-tabla-bar"><span class="hud-et">' + ks.length + (ks.length === 1 ? " foto" : " fotos") + " · en " + (base() === "EUR" ? "euros" : base()) + "</span></div>" +
    '<div class="hud-tabla-scroll"><table class="hud-tabla"><caption class="hud-sr">' + esc(hudNombre(HUD.fuente, HUD.modo)) + ", de la foto más reciente a la más antigua</caption><thead><tr>" + cab.map(function (c) { return '<th scope="col">' + c + "</th>"; }).join("") + "</tr></thead><tbody>" + filas + "</tbody></table></div>" + hudBtn("copiar", "Copiar tabla", { cls: "hud-largo" });
}
function hudTextoCopia() {
  var d = HUD.d, ks = hudFilasTabla(), pr = HUD.modo === "precio";
  var cab = pr ? ["Foto", "Precio", "Coste medio", "Participaciones", "Vale"] : ["Foto", "Vale", "Aportado", "Mercado", "Cambio"];
  return [cab.join("\t")].concat(ks.map(function (k) {
    var p = d.pts[k], i = d.val.indexOf(k), ant = i > 0 ? d.pts[d.val[i - 1]] : null;
    var c = pr ? [hudNumCopia(p.precio), hudNumCopia(p.costeMedio), String(Math.round(p.unidades * 1e4) / 1e4).replace(".", ","), hudNumCopia(p.vale)]
      : [hudNumCopia(p.vale), hudNumCopia(p.pusiste), hudNumCopia(p.mercado), ant ? hudNumCopia(p.vale - ant.vale) : ""];
    return [hudFechaCopia(p.fecha)].concat(c).join("\t");
  })).join("\n");
}
function hudCopiar(txtX, listo) {
  if (incognito()) return hudAviso("En modo incógnito no se copian cifras");
  var txt = txtX || hudTextoCopia(), n = txt.split("\n").length - 1;
  var ok = function () { hudAviso(listo || "Tabla copiada · " + n + (n === 1 ? " foto" : " fotos")); };
  var plan = function () {
    var ta = document.createElement("textarea"); ta.value = txt; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0;top:0;left:0";
    HUD.el.appendChild(ta); ta.select(); var hecho = false; try { hecho = document.execCommand("copy"); } catch (e) {} ta.remove();
    hecho ? ok() : hudAviso("No he podido copiar en este navegador");
  };
  try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, plan); else plan(); } catch (e) { plan(); }
}
function hudAviso(t) {
  if (!HUD) return; var u = HUD.el.querySelector(".hud-util"), v = u.querySelector(".hud-aviso"); if (v) v.remove();
  u.insertAdjacentHTML("beforeend", '<div class="hud-aviso hud-panel" role="status">' + esc(t) + "</div>");
  setTimeout(function () { var x = HUD && HUD.el.querySelector(".hud-aviso"); if (x) x.remove(); }, 2200);
}

/* ---------- Hojas del HUD: capas y serie ---------- */
function hudHoja() {
  var cab = function (t) { return '<div class="hud-hoja-cab"><span class="hud-et">' + t + "</span>" + hudBtn("cerrarHoja", ICO_X, { cls: "hud-ico", aria: 'aria-label="Cerrar"' }) + "</div>"; };
  if (HUD.hoja === "chuleta") return chuletaHoja(cab);
  var f = HUD.cmp ? { tipo: "__" } : HUD.fuente, op = function (attr, txt, on, sub) { return '<button type="button" class="hud-op' + (on ? " on" : "") + '" data-hud="fuente:' + attr + '"><span>' + esc(txt) + "</span>" + (sub ? "<small>" + esc(sub) + "</small>" : "") + "</button>"; };
  var tiene = function (fu) { var ids = idsDeFuente(S, fu); return S.cortes.some(function (c) { return Object.keys(ids).some(function (id) { return c.v[id]; }); }); };
  var grupo = function (tipo, lista, tit) {
    var xs = lista.filter(function (g) { return tiene({ tipo: tipo, id: g.id }); }); if (!xs.length) return "";
    return '<div class="hud-et hud-sec">' + tit + "</div>" + xs.map(function (g) { return op(tipo + ":" + g.id, g.nombre, f.tipo === tipo && f.id === g.id); }).join("");
  };
  var conFoto = function (p) { return S.cortes.some(function (c) { return c.v[p.id]; }); };
  var reales = S.posiciones.filter(function (p) { return !p.practica && conFoto(p); }), prac = S.posiciones.filter(function (p) { return p.practica && conFoto(p); });
  var hayCmp = typeof abrirComparar === "function";
  return hudCajon(cab,
    op("total:", "Patrimonio total", f.tipo === "total") + grupo("familia", S.familias, "Familias") + grupo("tipo", S.tipos, "Tipos") + grupo("proveedor", S.proveedores, "Proveedores") +
    (reales.length ? '<div class="hud-et hud-sec">Posiciones</div>' + reales.map(function (p) { return op("posicion:" + p.id, p.name, f.tipo === "posicion" && f.id === p.id, p.active ? "" : "cerrada"); }).join("") : "") +
    (prac.length ? '<div class="hud-et hud-sec">De práctica</div>' + prac.map(function (p) { return op("posicion:" + p.id, p.name, f.tipo === "posicion" && f.id === p.id, "práctica"); }).join("") : "") +
    '<div class="hud-et hud-sec">Comparar</div>' +
    '<button type="button" class="hud-op" data-hud="comparar"' + (hayCmp ? "" : " disabled") + "><span>Comparar…</span>" + (hayCmp ? "" : "<small>Pronto</small>") + "</button>" +
    '<button type="button" class="hud-op" data-hud="compararAnios"' + (hayCmp ? "" : " disabled") + "><span>Comparar años</span>" + (hayCmp ? "" : "<small>Pronto</small>") + "</button>");
}

/* ---------- Toques en botones ---------- */
function hudClick(e) {
  if (!HUD) return;
  if (HUD.ignorarClick) { HUD.ignorarClick = false; e.preventDefault(); return; }
  var b = e.target.closest("[data-hud]"); if (!b || b.disabled) return;
  var a = b.dataset.hud, arg = a.split(":").slice(1).join(":"), cmd = a.split(":")[0];
  if (cmd !== "fila") vibrar("ligero");
  if (typeof dibClick === "function" && dibClick(cmd, arg)) return;
  if (hudCmpClick(cmd, arg)) return;
  if (cmd === "cerrar") return cerrarHud();
  if (cmd === "girar") { HUD.giro = HUD.giro ? 0 : 90; _hudGiro = HUD.giro; HUD.hoja = null; hudPintar(); return hudFoco('[data-hud="girar"]'); }
  if (cmd === "vista") return verTabla(arg === "tabla");
  if (cmd === "chuleta") { HUD.hoja = "chuleta"; hudPintar(); return hudFoco('.hud-hoja [data-hud="cerrarHoja"]'); }
  if (cmd === "hacerFoto") { cerrarHud(true); return flujoCorte(); }
  if (cmd === "capas") { if (HUD.hoja) { HUD.hoja = null; hudPintar(); } else abrirCajon("capas"); return hudFoco(HUD.hoja ? '.hud-hoja [data-hud^="capa:"]' : '[data-hud="capas"]'); }
  if (cmd === "serie") { if (HUD.hoja) { HUD.hoja = null; hudPintar(); } else abrirCajon("serie"); return hudFoco(HUD.hoja ? ".hud-hoja .hud-op.on" : '[data-hud="serie"]'); }
  if (cmd === "cerrarHoja") { var h = HUD.hoja; HUD.hoja = null; hudPintar(); return hudFoco(h === "capas" ? '[data-hud="capas"]' : '[data-hud="serie"]'); }
  if (cmd === "rango") { HUD.rango = arg; HUD.winFijo = null; HUD.libre = false; HUD.win = hudVentanaRango(arg); HUD.med = null; hudTransicion(); return; }
  if (cmd === "capa") {
    HUD.capas[arg] = !HUD.capas[arg]; HUD.sel = null; HUD.med = null;
    if (arg === "proyeccion") { hudDatos(); HUD.win = hudVentanaRango(HUD.rango); }
    hudPintar(); return hudFoco('[data-hud="capa:' + arg + '"]');
  }
  if (cmd === "modo") { if (HUD.dib) { HUD.dib.sel = null; HUD.dib.pend = null; } HUD.modo = arg; HUD.sel = null; HUD.med = null; hudDatos(); HUD.win = hudVentanaRango(HUD.rango); hudPintar(); return hudFoco('[data-hud="modo:' + arg + '"]'); }
  if (cmd === "fuente") {
    var p = arg.split(":"), nf = { tipo: p[0], id: p[1] || undefined }; if (nf.tipo === "total") nf = { tipo: "total" };
    if (HUD.dib) { HUD.dib.sel = null; HUD.dib.pend = null; }
    HUD.cmp = null; HUD.cmpB = null; HUD.fuente = nf; HUD.modo = "valor"; HUD.sel = null; HUD.med = null; HUD.hoja = null; HUD.winFijo = null; HUD.libre = false;
    if (nf.tipo === "posicion") { var sp = serie(S, { fuente: nf }); if (sp.precioDisponible && !esParado(S, porId(S.posiciones, nf.id))) HUD.modo = "precio"; }
    hudDatos(); HUD.capas.objetivos = hudObjetivos(nf).length > 0; HUD.capas.logros = nf.tipo === "total" || hudLogros(nf).length > 0;
    HUD.rango = hudRangoDefecto(); HUD.win = hudVentanaRango(HUD.rango); hudPintar(); return hudFoco('[data-hud="serie"]');
  }
  if (cmd === "fila") { HUD.sel = +arg; HUD.med = null; HUD.vista = "grafico"; hudPintar(); vibrar("ligero"); return; }
  if (cmd === "copiar") return hudCopiar();
  if (cmd === "comparar") return abrirComparar({ modo: "rendimiento", series: HUD.cmp ? HUD.cmp.series : HUD.fuente.tipo === "total" ? [] : [HUD.fuente], elegir: true });
  if (cmd === "compararAnios") return abrirComparar({ modo: "anios", anios: hudAniosDisp().slice(-3) });
  if (cmd === "compararPos") return abrirComparar({ modo: "rendimiento", series: [HUD.fuente], elegir: true });
}
function hudFoco(sel) { var b = HUD && HUD.el.querySelector(sel); if (b) try { b.focus({ preventScroll: true }); } catch (e) {} }
function hudTransicion() {
  if (hudReducido()) return hudPintar();
  var svg = HUD.el.querySelector(".hud-lineas");
  hudPintar();
  var n = HUD.el.querySelector(".hud-lineas"); if (n && svg) n.animate([{ opacity: .25 }, { opacity: 1 }], { duration: 240, easing: "cubic-bezier(.16,1,.3,1)" });
}

/* ---------- Gestos ---------- */
/* El HUD girado se dibuja con CSS: los toques llegan en coordenadas del móvil y hay que pasarlos al HUD.
   +90°: u = y, v = innerWidth − x. −90°: u = innerHeight − y, v = x. */
function hudPunto(x, y, giro) {
  giro = giro == null ? (HUD ? HUD.giro : 0) : giro;
  if (giro === 90) return { u: y, v: innerWidth - x };
  if (giro === -90) return { u: innerHeight - y, v: x };
  return { u: x, v: y };
}
function hudOrigen(el) { /* esquina superior izquierda de un elemento, en coordenadas del HUD */
  var r = el.getBoundingClientRect(), g = HUD.giro;
  if (g === 90) return { u: r.top, v: innerWidth - r.right };
  if (g === -90) return { u: innerHeight - r.bottom, v: r.left };
  return { u: r.left, v: r.top };
}
function hudLocal(e, el) { var p = hudPunto(e.clientX, e.clientY), o = hudOrigen(el); return { x: p.u - o.u, y: p.v - o.v }; }
function hudMasCercano(x) {
  var G = HUD.G, d = HUD.d; if (!G) return null;
  var t = G.tDeX(x), mejor = null, dist = Infinity;
  d.val.forEach(function (k) { var tk = d.ts[k]; if (tk < HUD.win.t0 - 864e5 || tk > HUD.win.t1 + 864e5) return; var dd = Math.abs(tk - t); if (dd < dist) { dist = dd; mejor = k; } });
  return mejor;
}
function hudGestos() {
  var g = HUD.el.querySelector(".hud-graf"); if (!g) return;
  var largo = null, largoXY = null, ptr = {}, gesto = null, ultimoToque = 0, ultimoXY = null, pend = false;
  var tick = function (fn) { if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; if (HUD) fn(); }); };
  var n = function () { return Object.keys(ptr).length; };
  var dos = function () { var k = Object.keys(ptr); return [ptr[k[0]], ptr[k[1]]]; };
  g.addEventListener("pointerdown", function (e) {
    if (!HUD || HUD.d.val.length < 1) return;
    if (HUD.enBorde || e.target.closest(".dib-sel, .dib-texto")) return;
    var tip = e.target.closest("[data-tip]"); if (tip && n() === 0 && !dibActivo()) { hudTip(tip); return; }
    try { g.setPointerCapture(e.pointerId); } catch (er) {}
    if (ARENA.lienzo()) ARENA.lienzo().pausar(true);
    ptr[e.pointerId] = hudLocal(e, g);
    if (n() === 1 && dibDown(ptr[e.pointerId])) { gesto = { tipo: "dib" }; return; }
    if (n() === 2 && gesto && gesto.tipo === "dib") { dibCancelar(); gesto = null; }
    if (n() === 1) {
      var ahora = e.timeStamp, p = ptr[e.pointerId];
      if (ahora - ultimoToque < 300 && ultimoXY && Math.abs(p.x - ultimoXY.x) < 30 && Math.abs(p.y - ultimoXY.y) < 30) {
        HUD.libre = false; HUD.win = hudVentanaRango(HUD.rango); HUD.sel = null; HUD.med = null; ultimoToque = 0; gesto = null; hudDibujar(); hudLectura(); hudPintarCab(); return;
      }
      ultimoToque = ahora; ultimoXY = p;
      gesto = { tipo: "consulta" }; HUD.med = null;
      /* Toque largo en un dibujo: lo elige y entra en dibujar */
      var hit = !HUD.cmp && HUD.G && HUD.vista === "grafico" ? dibToca(p) : null; clearTimeout(largo);
      if (hit) { largoXY = p; largo = setTimeout(function () { if (!HUD || !gesto || gesto.tipo !== "consulta") return; var D = dibEstado(); D.on = true; D.elegida = true; D.abanico = false; D.herr = "cursor"; D.sel = hit.o.id; HUD.sel = null; gesto = null; ptr = {}; hudPintar(); vibrar("medio"); }, 450); } HUD.sel = hudMasCercano(p.x); hudReticula(); hudLectura();
    } else if (n() === 2) {
      var ab = dos(), d0 = Math.abs(ab[0].x - ab[1].x) + Math.abs(ab[0].y - ab[1].y);
      gesto = { tipo: "dos", t0: performance.now(), d0: Math.max(d0, 1), win0: { t0: HUD.win.t0, t1: HUD.win.t1 }, mid0: (ab[0].x + ab[1].x) / 2, decidido: null };
      HUD.sel = null; hudMedir(ab);
    }
  });
  g.addEventListener("pointermove", function (e) {
    if (!gesto || !ptr[e.pointerId]) return;
    ptr[e.pointerId] = hudLocal(e, g);
    if (largo && (n() > 1 || Math.hypot(ptr[e.pointerId].x - largoXY.x, ptr[e.pointerId].y - largoXY.y) > 8)) { clearTimeout(largo); largo = null; }
    if (gesto.tipo === "dib" && n() === 1) { var pd = ptr[e.pointerId]; tick(function () { dibMove(pd); }); return; }
    if (gesto.tipo === "consulta" && n() === 1) { var x = ptr[e.pointerId].x; tick(function () { var k = hudMasCercano(x); if (k !== HUD.sel) { HUD.sel = k; hudReticula(); hudLectura(); } }); return; }
    if (gesto.tipo === "dos" && n() === 2) {
      var ab = dos(), dd = Math.abs(ab[0].x - ab[1].x) + Math.abs(ab[0].y - ab[1].y), dt = performance.now() - gesto.t0;
      if (!gesto.decidido) { if (dt <= 250 && Math.abs(dd / gesto.d0 - 1) > .2) gesto.decidido = "zoom"; else if (dt > 250) gesto.decidido = "medir"; }
      if (gesto.decidido === "zoom") { HUD.med = null; tick(function () { hudZoom(gesto, ab, dd); }); }
      else tick(function () { hudMedir(ab); });
    }
  });
  var fin = function (e) {
    var pUlt = ptr[e.pointerId] || (e.type === "pointerup" ? hudLocal(e, g) : null);
    delete ptr[e.pointerId];
    if (gesto && gesto.tipo === "dib") { if (e.type === "pointercancel") dibCancelar(); else dibUp(pUlt); gesto = null; return; }
    clearTimeout(largo); largo = null;
    if (gesto && gesto.tipo === "dos" && gesto.decidido === "zoom" && n() < 2) { HUD.libre = true; gesto = null; if (HUD.cmp && HUD.cmp.modo === "cruzar") hudPintar(); else hudPintarCab(); }
    else if (gesto && gesto.tipo === "dos" && n() < 2) { gesto = null; HUD.med = null; hudReticula(); hudLectura(); } /* al levantar los dedos vuelve la lectura */
    if (!n()) gesto = null;
  };
  g.addEventListener("pointerup", fin); g.addEventListener("pointercancel", fin);
  /* Mini-mapa: arrastrar la ventana para moverse; arrastrar sus bordes cambia el rango */
  var m = HUD.el.querySelector(".hud-mapa"); if (!m) return;
  var mg = null;
  m.addEventListener("pointerdown", function (e) {
    if (!HUD.mapa) return; try { m.setPointerCapture(e.pointerId); } catch (er) {}
    var x = hudLocal(e, m).x, M = HUD.mapa, xa = M.X(HUD.win.t0), xb = M.X(HUD.win.t1), modo = Math.abs(x - xa) < 14 ? "izq" : Math.abs(x - xb) < 14 ? "der" : x > xa && x < xb ? "mover" : "saltar";
    if (modo === "saltar") { var span = HUD.win.t1 - HUD.win.t0, tc = M.t0 + (x - 2) / (M.W - 4) * (M.t1 - M.t0); hudPonVentana(tc - span / 2, tc + span / 2, true); modo = "mover"; }
    mg = { modo: modo, x0: x, w0: { t0: HUD.win.t0, t1: HUD.win.t1 } };
  });
  m.addEventListener("pointermove", function (e) {
    if (!mg) return; var x = hudLocal(e, m).x, M = HUD.mapa, dt = (x - mg.x0) / (M.W - 4) * (M.t1 - M.t0);
    tick(function () {
      if (mg.modo === "mover") hudPonVentana(mg.w0.t0 + dt, mg.w0.t1 + dt, true);
      else if (mg.modo === "izq") hudPonVentana(mg.w0.t0 + dt, mg.w0.t1);
      else hudPonVentana(mg.w0.t0, mg.w0.t1 + dt);
    });
  });
  var finM = function () { if (mg) { mg = null; HUD.libre = true; hudPintarCab(); } };
  m.addEventListener("pointerup", finM); m.addEventListener("pointercancel", finM);
}
function hudLimites() {
  var d = HUD.d, t0 = d.ts[d.val[0]], t1 = d.ts[d.val[d.val.length - 1]];
  if (d.proy) t1 = hudMasMeses(t1, 96);
  return { t0: t0, t1: t1, min: Math.max(45 * 864e5, (t1 - t0) / 200) };
}
function hudPonVentana(a, b, mantener) {
  var L = hudLimites(), span = b - a;
  if (span < L.min) { if (mantener) span = L.min; var c = (a + b) / 2; a = c - L.min / 2; b = c + L.min / 2; span = L.min; }
  if (span > L.t1 - L.t0) { a = L.t0; b = L.t1; }
  if (a < L.t0) { b += L.t0 - a; a = L.t0; } if (b > L.t1) { a -= b - L.t1; b = L.t1; } a = Math.max(a, L.t0);
  HUD.win = { t0: a, t1: b };
  HUD.el.classList.add("mueve"); hudDibujar(); hudLectura(); hudArenaLuego(170);
}
function hudZoom(gs, ab, dd) {
  var w = gs.win0, span = (w.t1 - w.t0) * gs.d0 / dd, G = HUD.G, tm = w.t0 + (gs.mid0 - G.pl) / (G.W - G.pl - G.pr) * (w.t1 - w.t0);
  var mid = (ab[0].x + ab[1].x) / 2, frac = (mid - G.pl) / (G.W - G.pl - G.pr);
  hudPonVentana(tm - frac * span, tm + (1 - frac) * span);
}
function hudMedir(ab) {
  var a = hudMasCercano(ab[0].x), b = hudMasCercano(ab[1].x); if (a == null || b == null) return;
  if (a > b) { var t = a; a = b; b = t; }
  if (a === b) { var i = HUD.d.val.indexOf(a); if (HUD.d.val[i + 1] != null) b = HUD.d.val[i + 1]; else if (i > 0) a = HUD.d.val[i - 1]; else return; }
  if (HUD.med && HUD.med.a === a && HUD.med.b === b) return;
  HUD.med = { a: a, b: b }; hudReticula(); hudLectura();
}
function hudPintarCab() { /* tras un zoom o mover el mapa: los rangos ya no están elegidos (sin redibujar las líneas) */
  var r = HUD.el.querySelector(".hud-rangos"); if (r) r.outerHTML = hudRangos();
}
function hudTip(el) {
  var a = el.dataset.tip.split(":"), g = HUD.el.querySelector(".hud-graf"), viejo = g.querySelector(".hud-tip"); if (viejo) viejo.remove();
  var txt = "";
  if (a[0] === "logro") { var o = porId(S.objetivos, a[1]); if (!o) return; txt = "<b>" + esc(o.emoji || "🌟") + " " + esc(tituloVisible(o.titulo)) + "</b><span>Logrado el " + fecha(o.logrado.fecha) + "</span>" + (o.logrado.valor ? '<span class="hud-cifra">' + eur(o.logrado.valor) + "</span>" : ""); }
  else { var c = HUD.d.compras[+a[1]]; if (!c) return; txt = "<b>Compra</b><span>" + fecha(c.fecha) + '</span><span class="hud-cifra">' + eur(c.imp, 2) + "</span>"; }
  var o2 = hudOrigen(g), r = el.getBoundingClientRect(), cx = hudPunto(r.left + r.width / 2, r.top + r.height / 2);
  var x = Math.max(8, Math.min(g.clientWidth - 170, cx.u - o2.u - 80)), y = Math.max(4, cx.v - o2.v - 78);
  g.insertAdjacentHTML("beforeend", '<div class="hud-tip hud-panel" role="status" style="left:' + x + "px;top:" + y + 'px">' + txt + "</div>");
  HUD.tips = true; vibrar("ligero");
}
/* Cerrar deslizando hacia abajo desde la cabecera (solo en vertical) */
function hudCabGesto() {
  var cab = HUD.el.querySelector(".hud-cab"); if (!cab || (HUD.giro && HUD.giro !== 1)) return;
  var y0 = null, dy = 0, activo = false;
  cab.addEventListener("pointerdown", function (e) { if (e.clientY > 110 + (parseFloat(getComputedStyle(HUD.el.querySelector(".hud-util")).paddingTop) || 0)) return; y0 = e.clientY; dy = 0; activo = false; });
  cab.addEventListener("pointermove", function (e) {
    if (y0 == null) return; dy = Math.max(0, e.clientY - y0);
    if (!activo && dy > 10) { activo = true; try { cab.setPointerCapture(e.pointerId); } catch (er) {} }
    if (activo) HUD.el.style.transform = "translateY(" + dy + "px)";
  });
  var fin = function () {
    if (y0 == null) return; y0 = null;
    if (!activo) return;
    HUD.ignorarClick = true; setTimeout(function () { if (HUD) HUD.ignorarClick = false; }, 350);
    if (dy > 80) { HUD.rectOrigen = null; return cerrarHud(); }
    var el = HUD.el; el.style.transition = "transform .22s cubic-bezier(.16,1,.3,1)"; el.style.transform = "";
    setTimeout(function () { el.style.transition = ""; }, 240);
  };
  cab.addEventListener("pointerup", fin); cab.addEventListener("pointercancel", fin);
}

/* ---------- Arranque (solo la primera vez de la sesión) ---------- */
function hudArranque() {
  var el = HUD.el;
  el.querySelectorAll(".hud-esq").forEach(function (q) { q.animate([{ transform: "scale(0)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.16,1,.3,1)" }); });
  var rj = el.querySelector(".hud-rejilla"); if (rj) rj.animate([{ opacity: 0 }, { opacity: 0 }, { opacity: 1 }], { duration: 320, easing: "linear" });
  el.querySelectorAll(".hud-linea").forEach(function (l) { l.animate([{ strokeDasharray: "1 1", strokeDashoffset: 1 }, { strokeDasharray: "1 1", strokeDashoffset: 1, offset: .25 }, { strokeDasharray: "1 1", strokeDashoffset: 0 }], { duration: 800, easing: "cubic-bezier(.16,1,.3,1)" }); });
  var c = el.querySelector(".hud-grande[data-v]"); if (!c) return;
  var fin = +c.dataset.v, ini = Math.round(fin * .9), t0 = performance.now() + 450, pr = HUD.modo === "precio", txt = c.innerHTML;
  var paso = function (now) {
    if (!HUD || !document.body.contains(c)) return;
    var k = Math.min(1, Math.max(0, (now - t0) / 400)); if (k <= 0) return requestAnimationFrame(paso);
    var e = 1 - Math.pow(1 - k, 3), v = Math.round(ini + (fin - ini) * e);
    c.innerHTML = k >= 1 ? txt : eur(v, 2) + (pr ? " <small>/ part.</small>" : "");
    if (k < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

/* ---------- «Girar solo» con el sensor (opcional, Ajustes) ---------- */
var _hudSens = null;
function hudSensor(on) {
  if (_hudSens) { window.removeEventListener("deviceorientation", _hudSens.fn); _hudSens = null; }
  if (!on) return;
  _hudSens = { desde: 0, quiere: null };
  _hudSens.fn = function (e) {
    if (!HUD || e.gamma == null) return;
    if (HUD.giro === 1) return; var g = e.gamma, ahora = performance.now(), quiere = Math.abs(g) > 60 ? (g > 0 ? -90 : 90) : Math.abs(g) < 30 ? 0 : HUD.giro;
    if (quiere === HUD.giro) { _hudSens.quiere = null; return; }
    if (_hudSens.quiere !== quiere) { _hudSens.quiere = quiere; _hudSens.desde = ahora; return; }
    if (ahora - _hudSens.desde >= 400) { HUD.giro = quiere; _hudGiro = quiere; _hudSens.quiere = null; hudPintar(); }
  };
  window.addEventListener("deviceorientation", _hudSens.fn);
}
ACC_EXTRA.girarSolo = function () {
  if (S.settings.girarSolo) { S.settings.girarSolo = false; guardar(); return pintar(); }
  var activar = function () { S.settings.girarSolo = true; guardar(); pintar(); };
  if (typeof DeviceOrientationEvent === "undefined") { avisar("Este móvil no dice cómo lo tienes: usa el botón «Girar» del gráfico."); return pintar(); }
  if (typeof DeviceOrientationEvent.requestPermission === "function") {
    DeviceOrientationEvent.requestPermission().then(function (r) { if (r === "granted") activar(); else { avisar("Sin permiso del sensor: usa el botón «Girar» del gráfico."); pintar(); } },
      function () { avisar("Sin permiso del sensor: usa el botón «Girar» del gráfico."); pintar(); });
  } else activar();
};

/* ---------- Botón ⤢ en las tarjetas con gráfico ---------- */
function hudBoton(arg, nombre) {
  return '<button type="button" class="hud-abre" data-hudabre="' + esc(arg) + '" aria-label="Ver ' + esc(nombre) + ' a pantalla completa">' + icono("expandir", 18) + "</button>";
}
function hudAbrirDesde(arg, el) {
  var p = arg.split(":"), op = {};
  if (p[0] === "total") op.fuente = { tipo: "total" };
  else if (p[0] === "proy") { op.fuente = { tipo: "total" }; op.proyeccion = true; }
  else if (p[0] === "posicion" || p[0] === "familia" || p[0] === "tipo" || p[0] === "proveedor") op.fuente = { tipo: p[0], id: p.slice(1).join(":") };
  else if (p[0] === "obj") { var o = porId(S.objetivos, p[1]); op.fuente = (o && hudFuenteObjetivo(o)) || { tipo: "total" }; op.objId = p[1]; }
  else if (p[0] === "anio") {
    var y = p[1], cs = cortesOrdenados(S), antes = cs.filter(function (c) { return c.date.slice(0, 4) < y; }).pop(), del = cs.filter(function (c) { return c.date.slice(0, 4) === y; });
    op.fuente = { tipo: "total" }; if (del.length) op.ventana = { t0: hudT((antes || del[0]).date), t1: hudT(del[del.length - 1].date) };
  } else op.fuente = { tipo: "total" };
  abrirHud(op, el);
}
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-hudabre]"); if (!b || HUD) return;
  e.stopPropagation(); hudAbrirDesde(b.dataset.hudabre, b);
}, true);
document.addEventListener("keydown", function (e) {
  if ((e.key === "Enter" || e.key === " ") && e.target && e.target.matches && e.target.matches('[data-hudabre][role="button"]')) { e.preventDefault(); hudAbrirDesde(e.target.dataset.hudabre, e.target); }
});

/* =========================================================================
   2.5 · fase 5 · Comparar gráficos: varias series en el mismo HUD.
   Rendimiento (índice sin aportaciones), Valor, Peso (contra tu objetivo) y Años.
   Como mucho 4 series y 2 referencias. Nunca solo color: cada serie lleva su forma.
   ========================================================================= */
var CMP_COL = ["var(--cmp-1)", "var(--cmp-2)", "var(--cmp-3)", "var(--cmp-4)", "#FF9FB5"];
var CMP_FORMA = ["circulo", "cuadrado", "triangulo", "rombo", "cruz"];
var CMP_AYUDA = { rendimiento: "Cuánto ha hecho cada una sin contar lo que metiste. Es la forma justa de comparar.", valor: "Euros de cada una: sirve para ver tamaños, no para saber cuál rinde más.", peso: "Qué parte de tu patrimonio es cada una, mes a mes.", cruzar: "Dos o tres series a la vez: sus líneas, tus tendencias y sus cifras en las mismas fechas." };
var CMP_MODOS = [["rendimiento", "Rendimiento"], ["valor", "Valor"], ["peso", "Peso"], ["cruzar", "Cruzar"]];
var CMP_VER = CMP_MODOS.slice(0, 3).concat([["anios", "Años"], ["cruzar", "Cruzar"]]);
var CMP_DIMS = [["familia", "Familia"], ["tipo", "Tipo"], ["proveedor", "Proveedor"], ["moneda", "Moneda"], ["riesgo", "Riesgo"]];
var CMP_NIVEL = { prudente: "prudente", media: "media", optimista: "optimista" };
function hudKey(f) { return f.tipo === "total" ? "total" : f.tipo + ":" + f.id; }
function hudDeKey(k) { if (k === "total") return { tipo: "total" }; var i = k.indexOf(":"); return { tipo: k.slice(0, i), id: k.slice(i + 1) }; }
function hudForma(forma, x, y, r, color, extra) {
  var a = 'fill="' + color + '" stroke="rgba(3,8,12,.9)" stroke-width="1"' + (extra || "");
  if (forma === "cuadrado") return '<rect x="' + (x - r * .85).toFixed(1) + '" y="' + (y - r * .85).toFixed(1) + '" width="' + (r * 1.7).toFixed(1) + '" height="' + (r * 1.7).toFixed(1) + '" ' + a + "/>";
  if (forma === "triangulo") return '<path d="M' + x.toFixed(1) + " " + (y - r * 1.1).toFixed(1) + "L" + (x + r).toFixed(1) + " " + (y + r * .75).toFixed(1) + "L" + (x - r).toFixed(1) + " " + (y + r * .75).toFixed(1) + 'Z" ' + a + "/>";
  if (forma === "cruz") { var z = r * .42, w0 = r * 1.1; return '<path d="M' + [[-z, -w0], [z, -w0], [z, -z], [w0, -z], [w0, z], [z, z], [z, w0], [-z, w0], [-z, z], [-w0, z], [-w0, -z], [-z, -z]].map(function (q) { return (x + q[0]).toFixed(1) + " " + (y + q[1]).toFixed(1); }).join("L") + 'Z" ' + a + "/>"; }
  if (forma === "rombo") return '<path d="M' + x.toFixed(1) + " " + (y - r * 1.15).toFixed(1) + "L" + (x + r * 1.15).toFixed(1) + " " + y.toFixed(1) + "L" + x.toFixed(1) + " " + (y + r * 1.15).toFixed(1) + "L" + (x - r * 1.15).toFixed(1) + " " + y.toFixed(1) + 'Z" ' + a + "/>";
  return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" ' + a + "/>";
}
function hudFormaIco(forma, color) { return '<svg class="cmp-ico" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">' + hudForma(forma, 7, 7, 5, color) + "</svg>"; }
function hudNombreSerie(f) {
  var n = hudNombreCorto(f); if (f.tipo === "total") return "Tu patrimonio";
  return n.charAt(0).toUpperCase() + n.slice(1);
}
function hudEsPracticaF(f) { return f.tipo === "posicion" && esPractica(S, f.id); }
function hudColorGrupo(c) { return c ? COLORES_HEX[c % COLORES_HEX.length] : "#9aa6b2"; }

/* ---------- Entrar en Comparar ---------- */
function abrirComparar(op, origen) {
  op = op || {};
  if (!HUD) abrirHud({ fuente: (op.series && op.series[0]) || { tipo: "total" } }, origen);
  if (!HUD) return;
  var prev = HUD.cmp;
  HUD.cmp = { modo: op.modo || (prev && prev.modo) || "rendimiento", series: (op.series || (prev && prev.series) || []).slice(0, 5), refs: (op.refs || (prev && prev.refs) || []).slice(0, 2),
    dim: op.dim || (prev && prev.dim) || "familia", moneda: (prev && prev.moneda) || "base", nivel: (prev && prev.nivel) || "media", anios: op.anios || (prev && prev.anios) || null, aniosModo: (prev && prev.aniosModo) || "euros", resalta: null };
  if (HUD.cmp.modo === "anios" && !HUD.cmp.anios) HUD.cmp.anios = hudAniosDisp().slice(-3);
  HUD.vista = "grafico"; HUD.sel = null; HUD.med = null; HUD.libre = false; HUD.winFijo = null;
  if (op.elegir || (HUD.cmp.modo !== "anios" && HUD.cmp.modo !== "peso" && !HUD.cmp.series.length)) { HUD.cmpB = JSON.parse(JSON.stringify(HUD.cmp)); HUD.hoja = "comparar"; }
  else HUD.hoja = null;
  hudCmpDatos(); HUD.rango = HUD.cmp.modo === "anios" ? null : hudRangoDefecto(); HUD.win = hudVentanaRango(HUD.rango);
  hudPintar();
  hudFoco(HUD.hoja ? '.hud-hoja [data-hud^="cmpModo"]' : '[data-hud="serie"]');
}
function hudSalirComparar(f) {
  HUD.cmp = null; HUD.cmpB = null; HUD.hoja = null; HUD.fuente = f || { tipo: "total" }; HUD.modo = "valor"; HUD.sel = null; HUD.med = null;
  hudDatos(); HUD.rango = hudRangoDefecto(); HUD.win = hudVentanaRango(HUD.rango); hudPintar();
}
function hudAniosDisp() { var a = {}; S.cortes.forEach(function (c) { a[c.date.slice(0, 4)] = 1; }); return Object.keys(a).sort(); }

/* ---------- Datos ---------- */
function hudCmpDatos() {
  var cs = cortesOrdenados(S), C = HUD.cmp;
  if (C.modo === "anios") {
    /* Eje de enero a diciembre: hueco 0 = 1 de enero (la base); 1…12 = la última foto de cada mes */
    var ts = []; for (var m = 0; m <= 12; m++) ts.push(m === 0 ? Date.UTC(2001, 0, 1) : Date.UTC(2001, m, 0));
    var anios = (C.anios || []).slice().sort().reverse(), hay = {};
    var series = anios.map(function (Y, i) {
      var sa = serieAnio(S, Y), vals = []; for (var k = 0; k <= 12; k++) vals.push(null);
      if (!sa) return { anio: Y, vals: vals, color: CMP_COL[Math.min(i, 4)], forma: CMP_FORMA[Math.min(i, 4)], i: i };
      var baseAnt = sa.base.slice(0, 4) < Y, rendPor = {};
      if (C.aniosModo === "rend") serie(S, { fuente: { tipo: "total" }, desde: sa.base, hasta: Y + "-12-31" }).puntos.forEach(function (p) { if (p) rendPor[p.fecha] = p.rend; });
      if (baseAnt) vals[0] = { cambio: 0, tuyo: 0, mercado: 0, rend: 0, fecha: sa.base };
      sa.puntos.forEach(function (p) { vals[p.mes] = { cambio: p.cambio, tuyo: p.tuyo, mercado: p.mercado, rend: rendPor[p.fecha] != null ? rendPor[p.fecha] : 0, fecha: p.fecha }; });
      vals.forEach(function (v, k) { if (v) hay[k] = 1; });
      return { anio: Y, vals: vals, color: CMP_COL[Math.min(i, 4)], forma: CMP_FORMA[Math.min(i, 4)], i: i };
    });
    HUD.d = { pts: ts.map(function () { return {}; }), ts: ts, val: Object.keys(hay).map(Number).sort(function (a, b) { return a - b; }), cs: cs, anios: series, compras: [], proy: null };
    return;
  }
  var tsC = cs.map(function (c) { return hudT(c.date); });
  HUD.d = { pts: cs.map(function () { return {}; }), ts: tsC, val: cs.map(function (c, k) { return k; }), cs: cs, compras: [], proy: null };
}
/* Series del rango visible (el índice de rendimiento arranca en la primera foto del rango) */
function hudCmpSeries() {
  var C = HUD.cmp, d = HUD.d, cs = d.cs, idx = {}; cs.forEach(function (c, k) { idx[c.id] = k; });
  var desde = hudISO(HUD.win.t0), hasta = hudISO(HUD.win.t1), out = [];
  C.series.forEach(function (f, i) {
    var pos = f.tipo === "posicion" ? porId(S.posiciones, f.id) : null, propia = C.moneda === "propia" && pos && pos.currency && pos.currency !== base();
    var s = serie(S, { fuente: f, desde: C.modo === "rendimiento" ? desde : null, moneda: propia ? "propia" : "base" });
    var vals = cs.map(function () { return null; }), raw = cs.map(function () { return null; });
    s.puntos.forEach(function (p) { if (!p) return; var k = idx[p.corteId]; raw[k] = p; vals[k] = C.modo === "rendimiento" ? p.rend : p.vale; });
    if (C.modo === "rendimiento") vals = vals.map(function (v, k) { return cs[k].date > hasta ? null : v; });
    out.push({ f: f, i: i, nombre: hudNombreSerie(f), color: CMP_COL[i], forma: CMP_FORMA[i], vals: vals, raw: raw, plana: s.plana, practica: hudEsPracticaF(f), moneda: propia ? pos.currency : base() });
  });
  /* Referencias */
  var v0 = d.val.filter(function (k) { return d.ts[k] >= HUD.win.t0 && d.ts[k] <= HUD.win.t1; }), k0 = v0[0];
  var s1 = out[0], base1 = null, k1 = null;
  if (s1) for (var j = 0; j < v0.length; j++) if (s1.vals[v0[j]] != null) { base1 = s1.vals[v0[j]]; k1 = v0[j]; break; }
  C.refs.forEach(function (r) {
    var vals = cs.map(function () { return null; }), nombre, color, dash;
    if (r === "infl") { nombre = "Inflación"; color = "var(--cmp-infl)"; dash = "4 4"; }
    else if (r === "esp") { nombre = "Lo que esperabas"; color = "var(--cmp-esp)"; dash = "6 5"; }
    else { nombre = "Solo aportando"; color = "var(--hud-tuyo)"; dash = "2 4"; }
    var pct = r === "infl" ? S.settings.inflacion || 0 : (S.settings.rentab || {})[C.nivel] || 0;
    if (r === "solo") { if (C.modo === "valor" && s1) s1.raw.forEach(function (p, k) { if (p && d.ts[k] >= HUD.win.t0) vals[k] = p.pusiste; }); }
    else {
      var kIni = C.modo === "valor" ? k1 : k0, tIni = kIni != null ? cs[kIni].date : null;
      if (tIni) v0.forEach(function (k) { if (k < kIni) return; var acc = inflacionAcumulada(pct, mesesEntre(tIni, cs[k].date)); vals[k] = C.modo === "valor" ? (base1 == null ? null : Math.round(base1 * (1 + acc / 100))) : acc; });
    }
    if (r === "esp") nombre += " (" + C.nivel + ", " + numTexto(pct) + " %)";
    if (C.modo === "valor" && s1) nombre += " · " + s1.nombre;
    out.push({ ref: r, nombre: nombre, color: color, dash: dash, vals: vals, i: out.length });
  });
  return out;
}
function hudPesoDatos() {
  var C = HUD.cmp, d = HUD.d, cs = d.cs, orden = [], info = {}, plan = C.dim === "familia" ? S.planes[0] : null;
  var porK = cs.map(function (c) { var g = agrupar(S, c, C.dim), tot = g.reduce(function (a, x) { return a + x.val; }, 0), m = {}; g.forEach(function (x) { m[x.grupo.id] = tot ? x.val / tot * 100 : 0; info[x.grupo.id] = x.grupo; }); return tot ? m : null; });
  if (plan) Object.keys(plan.objetivo).forEach(function (k) { if (info[k] || porId(S.familias, k)) { orden.push(k); if (!info[k]) { var f = porId(S.familias, k); info[k] = { id: k, nombre: f.nombre, color: f.color }; } } });
  var ult = porK.filter(Boolean).pop() || {};
  Object.keys(info).filter(function (k) { return orden.indexOf(k) < 0; }).sort(function (a, b) { return (ult[b] || 0) - (ult[a] || 0); }).forEach(function (k) { orden.push(k); });
  return { porK: porK, orden: orden, info: info, objetivo: plan ? plan.objetivo : null };
}

/* ---------- Pintar ---------- */
function hudCmpTitulo() { var C = HUD.cmp; return "Comparar · " + (C.modo === "anios" ? "Años" : C.modo === "peso" ? "Peso por " + (CMP_DIMS.filter(function (x) { return x[0] === C.dim; })[0] || ["", ""])[1].toLowerCase() : C.modo === "valor" ? "Valor" : C.modo === "cruzar" ? "Cruzar" : "Rendimiento"); }
function hudCmpCab() {
  var C = HUD.cmp, g = HUD.giro;
  var sel = '<button type="button" class="hud-btn hud-selector hud-et" data-hud="serie" aria-label="Cambiar lo que ves: ' + esc(hudCmpTitulo()) + '"><span>' + (g ? esc(hudCmpTitulo()) : "Comparar") + "</span> ▾</button>";
  var cerrar = hudBtn("cerrar", ICO_X, { cls: "hud-ico", aria: 'aria-label="Cerrar"' });
  var girar = hudBtn("girar", (g ? ICO_VERTICAL + "<span>Vertical</span>" : ICO_GIRAR + "<span>Girar</span>"), { aria: 'aria-label="' + (g ? "Volver a vertical" : "Girar a horizontal") + '"' });
  var seg, elegir, ver = '<div class="hud-seg cmp-ver" role="group" aria-label="Qué mirar">' + CMP_VER.map(function (x) { return '<button type="button" class="hud-btn" data-hud="cmpVer:' + x[0] + '" aria-pressed="' + (C.modo === x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>";
  if (C.modo === "anios") {
    seg = '<div class="hud-seg" role="group" aria-label="Cómo verlo">' + [["euros", "Euros"], ["rend", "Rendimiento"]].map(function (x) { return '<button type="button" class="hud-btn" data-hud="aniosModo:' + x[0] + '" aria-pressed="' + (C.aniosModo === x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>";
    elegir = hudBtn("aniosElegir", "Años · " + (C.anios || []).length, { aria: 'aria-pressed="' + (HUD.hoja === "anios") + '"' });
  } else {
    seg = "";
    elegir = C.modo === "peso" ? hudBtn("cmpDimElegir", "Por " + (CMP_DIMS.filter(function (x) { return x[0] === C.dim; })[0] || ["", "familia"])[1].toLowerCase() + " ▾", { aria: 'aria-pressed="' + (HUD.hoja === "dim") + '"' })
      : hudBtn("cmpElegir", "Series · " + C.series.length + (C.refs.length ? " + " + C.refs.length : ""), { aria: 'aria-pressed="' + (HUD.hoja === "comparar") + '"' });
  }
  if (!g) return '<header class="hud-cab hud-cab-v"><div class="hud-fila1">' + sel + '<span class="hud-hueco"></span>' + elegir +
    cerrar + "</div>" + ver + (seg ? '<div class="hud-fila2 cmp-fila2">' + seg + "</div>" : "") + "</header>";
  return '<header class="hud-cab hud-cab-h">' + sel + (C.modo === "anios" ? "" : hudRangos()) + elegir + girar + cerrar + "</header>" + (C.modo === "cruzar" ? ver : "<!--seg-->" + ver + seg);
}
function hudCmpPintar() {
  var el = HUD.el, g = HUD.giro, C = HUD.cmp;
  var cab = hudCmpCab(), seg = ""; if (cab.indexOf("<!--seg-->") >= 0) { seg = cab.split("<!--seg-->")[1]; cab = cab.split("<!--seg-->")[0]; }
  var abajo = C.modo === "peso" ? '<div class="hud-panel cmp-abajo cmp-obj"></div>' : '<div class="hud-panel cmp-abajo cmp-rank"></div>';
  var nota = C.modo === "valor" ? "Valor en euros: sirve para ver tamaños. Para comparar rendimientos, usa Rendimiento." :
    C.modo === "anios" ? "Cada línea es lo que cambió tu patrimonio desde el 1 de enero. Arrastra para comparar el mismo mes de cada año." :
    C.modo === "peso" ? "" : "Sin tus aportaciones. Cada serie parte de 0 % en su primera foto del rango. En cursiva, referencias.";
  el.querySelector(".hud-util").innerHTML = '<i class="hud-esq e1"></i><i class="hud-esq e2"></i><i class="hud-esq e3"></i><i class="hud-esq e4"></i>' + cab +
    '<div class="hud-cuerpo cmp-cuerpo cmp-' + C.modo + '"><div class="hud-lect hud-panel cmp-lect" aria-hidden="true"></div>' +
    '<div class="hud-graf" role="img" aria-label="' + esc(hudCmpResumen()) + '"><svg class="hud-svg" aria-hidden="true"></svg></div>' +
    (g ? '<aside class="hud-lado">' + seg + abajo + "</aside>" : abajo) + "</div>" +
    (g || C.modo === "anios" ? "" : hudRangos()) +
    '<div class="hud-pie2"><p class="hud-ayuda cmp-nota">' + nota + "</p>" + (g ? "" : hudGira()) + "</div>" + (HUD.hoja ? hudCmpHoja() : "") + '<div class="hud-vivo" aria-live="polite"></div>';
  hudDibujar(); hudGestos(); hudLectura(); hudEncaja(); hudCabGesto();
  if (HUD.ro) HUD.ro.disconnect();
  if (typeof ResizeObserver !== "undefined") {
    var gEl = el.querySelector(".hud-graf"), w0 = gEl.clientWidth, h0 = gEl.clientHeight, pend = false;
    HUD.ro = new ResizeObserver(function () { if (!HUD || pend || (gEl.clientWidth === w0 && gEl.clientHeight === h0)) return; w0 = gEl.clientWidth; h0 = gEl.clientHeight; pend = true; requestAnimationFrame(function () { pend = false; if (HUD && document.body.contains(gEl)) { hudDibujar(); hudArenaLuego(60); } }); });
    HUD.ro.observe(gEl);
  }
}
function hudCmpResumen() {
  var C = HUD.cmp;
  if (C.modo === "anios") return "Comparar años: " + (C.anios || []).join(", ") + ". Lo que cambió tu patrimonio desde el 1 de enero de cada año.";
  if (C.modo === "peso") return "Peso de cada grupo en tu patrimonio, foto a foto, por " + C.dim + ".";
  return "Comparar " + (C.modo === "valor" ? "el valor" : "el rendimiento sin aportaciones") + " de " + C.series.map(hudNombreSerie).join(", ") + (C.refs.length ? " y " + C.refs.length + " referencias" : "") + ". La tabla de debajo tiene las cifras.";
}

/* ---------- Dibujo ---------- */
function hudCmpDibujar() {
  var g = HUD.el.querySelector(".hud-graf"); if (!g) return;
  var C = HUD.cmp, d = HUD.d, W = Math.max(120, g.clientWidth), H = Math.max(120, g.clientHeight), svg = g.querySelector(".hud-svg");
  var G = { W: W, H: H, pl: 46, pr: 78, pt: 14, pb: 24 }, w = HUD.win;
  if (C.modo === "anios") { w = HUD.win = { t0: d.ts[0], t1: d.ts[12] }; G.pr = 64; }
  if (C.modo === "peso") G.pr = 54;
  G.x = function (t) { return G.pl + (t - w.t0) / (w.t1 - w.t0 || 1) * (W - G.pl - G.pr); };
  G.tDeX = function (x) { return w.t0 + (x - G.pl) / (W - G.pl - G.pr) * (w.t1 - w.t0); };
  var vis = d.val.filter(function (k) { return d.ts[k] >= w.t0 - 864e5 && d.ts[k] <= w.t1 + 864e5; });
  G.vis = vis; HUD.G = G;
  var lineas = [], lo = Infinity, hi = -Infinity, mete = function (v) { if (v != null && isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } };
  if (C.modo === "anios") {
    HUD.d.lineas = lineas = d.anios.map(function (a) { return { nombre: a.anio, color: a.color, forma: a.forma, i: a.i, vals: a.vals.map(function (v) { return v ? (C.aniosModo === "rend" ? v.rend : v.cambio) : null; }), anio: a }; });
  } else if (C.modo !== "peso") HUD.d.lineas = lineas = hudCmpSeries();
  var fmt = C.modo === "rendimiento" || (C.modo === "anios" && C.aniosModo === "rend") ? function (v) { return pctSigno(v); } : function (v) { return (v > 0 && C.modo === "anios" ? "+" : "") + hudEje(v); };
  G.fmt = fmt;
  var out = ['<defs><clipPath id="hudClip"><rect x="' + G.pl + '" y="0" width="' + (W - G.pl - G.pr) + '" height="' + H + '"/></clipPath></defs>'], ej = "";
  if (C.modo === "peso") { lo = 0; hi = 100; }
  else { lineas.forEach(function (l) { vis.forEach(function (k) { mete(l.vals[k]); }); }); if (C.modo !== "valor") { mete(0); } }
  if (!isFinite(lo)) { lo = 0; hi = 1; } if (hi === lo) { hi += 1; lo -= 1; }
  if (C.modo !== "peso") { var pad = (hi - lo) * .08; lo -= pad; hi += pad; }
  G.lo = lo; G.hi = hi; G.y = function (v) { return G.pt + (1 - (v - lo) / (hi - lo)) * (H - G.pt - G.pb); };
  /* Ejes: valores a la izquierda en Comparar */
  var paso = C.modo === "peso" ? 25 : hudPaso((hi - lo) / 4);
  for (var v = Math.ceil(lo / paso) * paso; v <= hi + 1e-9; v += paso) {
    var yy = G.y(v); if (yy < G.pt - 4 || yy > H - G.pb + 2) continue;
    var cero = C.modo !== "peso" && C.modo !== "valor" && Math.abs(v) < 1e-9;
    ej += '<line class="' + (cero ? "cmp-cero" : "hud-eje-l") + '" x1="' + G.pl + '" x2="' + (W - G.pr) + '" y1="' + yy.toFixed(1) + '" y2="' + yy.toFixed(1) + '"/><text class="hud-eje" x="' + (G.pl - 6) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="end">' +
      (C.modo === "peso" ? v + " %" : C.modo === "rendimiento" || (C.modo === "anios" && C.aniosModo === "rend") ? (v > 0 ? "+" : v < 0 ? "−" : "") + numES(Math.abs(v), Math.abs(paso) < 1 ? 1 : 0) + " %" : hudEje(v)) + "</text>";
  }
  if (C.modo === "anios") HUD_M.forEach(function (m, i) { if (i % (W < 500 ? 2 : 1)) return; var t = Date.UTC(2001, i, 15); ej += '<text class="hud-eje" x="' + G.x(t).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + m + "</text>"; });
  else {
    var span = (w.t1 - w.t0) / (30.44 * 864e5), anchoMes = (W - G.pl - G.pr) / Math.max(span, 1), cada = anchoMes * 3 >= 44 ? 3 : anchoMes * 6 >= 44 ? 6 : anchoMes * 12 >= 44 ? 12 : 24;
    var dm = new Date(w.t0); dm = Date.UTC(dm.getUTCFullYear(), dm.getUTCMonth() + 1, 1);
    for (var t = dm; t <= w.t1; t = hudMasMeses(t, 1)) {
      var D = new Date(t), m = D.getUTCMonth(), ix = D.getUTCFullYear() * 12 + m;
      if (cada >= 12 ? (m !== 0 || D.getUTCFullYear() % (cada / 12)) : ix % cada) continue;
      var xx = G.x(t); if (xx < G.pl + 10 || xx > W - G.pr - 10) continue;
      ej += '<text class="hud-eje" x="' + xx.toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + HUD_M[m] + " " + String(D.getUTCFullYear()).slice(2) + "</text>";
    }
  }
  out.push('<g class="hud-ejes">' + ej + "</g>");
  var cuerpo = '<g clip-path="url(#hudClip)">', etiquetas = [];
  if (C.modo === "peso") {
    var P = HUD.d.peso = hudPesoDatos(), acum = vis.map(function () { return 0; });
    P.orden.forEach(function (gid) {
      var col = hudColorGrupo(P.info[gid].color), arriba = [], abajoP = [];
      vis.forEach(function (k, i) { var pk = P.porK[k]; if (!pk) return; var a0 = acum[i], a1 = a0 + (pk[gid] || 0); acum[i] = a1; abajoP.push([G.x(d.ts[k]), G.y(a0)]); arriba.push([G.x(d.ts[k]), G.y(a1)]); });
      if (arriba.length < 1) return;
      var dd = arriba.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("");
      cuerpo += '<path class="cmp-area" d="' + dd + abajoP.slice().reverse().map(function (p) { return "L" + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("") + 'Z" fill="' + col + '"/><path class="cmp-borde" d="' + dd + '" stroke="' + col + '"/>';
    });
    cuerpo += "</g>";
    if (P.objetivo) {
      var ac = 0, n = P.orden.length;
      P.orden.forEach(function (gid, i) {
        var o = P.objetivo[gid] || 0, y0 = G.y(ac), y1 = G.y(ac + o); ac += o;
        if (o > 0) cuerpo += '<text class="cmp-obj-et" x="' + (W - G.pr + 6) + '" y="' + ((y0 + y1) / 2 + 4).toFixed(1) + '">' + Math.round(o) + " %</text>";
        if (i < n - 1 && ac > 0 && ac < 100) cuerpo += '<line class="cmp-obj" x1="' + G.pl + '" x2="' + (W - G.pr) + '" y1="' + y1.toFixed(1) + '" y2="' + y1.toFixed(1) + '"/>';
      });
      cuerpo += '<text class="cmp-obj-et" x="' + (W - G.pr + 6) + '" y="' + (G.pt - 4) + '">objetivo</text>';
    }
  } else {
    lineas.forEach(function (l) {
      var tramos = [], cur = [];
      vis.forEach(function (k) { if (l.vals[k] == null) { if (cur.length) tramos.push(cur); cur = []; } else cur.push(k); });
      if (cur.length) tramos.push(cur);
      var cls = "cmp-l" + (l.ref ? " cmp-ref" : "") + (C.resalta != null && C.resalta !== l.i ? " tenue" : "");
      var grp = '<g class="' + cls + '" data-i="' + l.i + '">';
      tramos.forEach(function (ks) {
        var p = ks.map(function (k, j) { return (j ? "L" : "M") + G.x(d.ts[k]).toFixed(1) + " " + G.y(l.vals[k]).toFixed(1); }).join("");
        if (l.i === 0 && !l.ref) grp += '<path class="cmp-halo" d="' + p + '" stroke="' + l.color + '"/>';
        grp += '<path class="cmp-linea" d="' + p + '" stroke="' + l.color + '"' + (l.dash ? ' stroke-dasharray="' + l.dash + '"' : "") + (l.ref ? ' stroke-width="1.5"' : "") + "/>";
      });
      grp += "</g>"; cuerpo += grp;
      var last = null; for (var j = vis.length - 1; j >= 0; j--) if (l.vals[vis[j]] != null) { last = vis[j]; break; }
      if (last != null) etiquetas.push({ l: l, x: G.x(d.ts[last]), y: G.y(l.vals[last]), v: l.vals[last] });
    });
    cuerpo += "</g>";
    /* Etiquetas al final de cada línea, separadas al menos 17 px */
    etiquetas.sort(function (a, b) { return a.y - b.y; });
    for (var i = 1; i < etiquetas.length; i++) if (etiquetas[i].y - etiquetas[i - 1].y < 17) etiquetas[i].ty = (etiquetas[i - 1].ty || etiquetas[i - 1].y) + 17;
    etiquetas.forEach(function (e) { e.ty = e.ty || e.y; });
    var sob = etiquetas.length ? etiquetas[etiquetas.length - 1].ty - (H - G.pb) : 0;
    if (sob > 0) etiquetas.forEach(function (e) { e.ty -= sob; });
    for (var q = etiquetas.length - 2; q >= 0; q--) if (etiquetas[q + 1].ty - etiquetas[q].ty < 17) etiquetas[q].ty = etiquetas[q + 1].ty - 17;
    etiquetas.forEach(function (e) {
      var tenue = C.resalta != null && C.resalta !== e.l.i ? " tenue" : "";
      cuerpo += '<g class="cmp-et' + tenue + '">' + (e.l.forma ? hudForma(e.l.forma, e.x, e.y, 4, e.l.color) : "") +
        '<text x="' + (W - G.pr + 8) + '" y="' + (e.ty + 4).toFixed(1) + '" fill="' + e.l.color + '"' + (e.l.ref ? ' font-style="italic"' : "") + ">" + fmt(e.v) + "</text></g>";
    });
  }
  out.push(cuerpo);
  out.push('<rect class="hud-zona" x="0" y="' + G.pt + '" width="0" height="' + (H - G.pt - G.pb) + '" style="display:none"/><line class="hud-guia-v" y1="' + G.pt + '" y2="' + (H - G.pb) + '" style="display:none"/><line class="hud-guia-v gb" y1="' + G.pt + '" y2="' + (H - G.pb) + '" style="display:none"/><g class="cmp-marcas"></g>');
  svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.innerHTML = out.join("");
  hudCmpAbajo(); hudCmpReticula();
}
function hudCmpReticula() {
  var el = HUD.el, G = HUD.G, d = HUD.d; if (!G) return;
  var gv = el.querySelectorAll(".hud-guia-v"), zona = el.querySelector(".hud-zona"), marcas = el.querySelector(".cmp-marcas"); if (!marcas) return;
  var ks = HUD.med ? [HUD.med.a, HUD.med.b] : HUD.sel != null ? [HUD.sel] : [];
  gv.forEach(function (l, i) { var k = ks[i]; if (k == null) { l.style.display = "none"; return; } var x = G.x(d.ts[k]).toFixed(1); l.style.display = ""; l.setAttribute("x1", x); l.setAttribute("x2", x); });
  if (HUD.med) { var xa = G.x(d.ts[HUD.med.a]), xb = G.x(d.ts[HUD.med.b]); zona.style.display = ""; zona.setAttribute("x", Math.min(xa, xb).toFixed(1)); zona.setAttribute("width", Math.abs(xb - xa).toFixed(1)); } else zona.style.display = "none";
  var h = "";
  if (HUD.cmp.modo !== "peso") ks.forEach(function (k) { (d.lineas || []).forEach(function (l) { var v = l.vals[k]; if (v == null) return; h += l.forma ? hudForma(l.forma, G.x(d.ts[k]), G.y(v), 5, l.color) : '<circle cx="' + G.x(d.ts[k]).toFixed(1) + '" cy="' + G.y(v).toFixed(1) + '" r="3" fill="' + l.color + '"/>'; }); });
  marcas.innerHTML = h;
}

/* ---------- Paneles ---------- */
function hudCmpFechaK(k) { var C = HUD.cmp; if (C.modo === "anios") return k === 0 ? "1 ENE" : HUD_M[k - 1].toUpperCase(); return hudFechaEt(HUD.d.cs[k].date); }
function hudCmpUltimo() {
  var d = HUD.d;
  if (HUD.cmp && HUD.cmp.modo === "anios") { var a0 = (d.anios || [])[0]; if (a0) for (var m = 12; m >= 0; m--) if (a0.vals[m]) return m; return d.val[d.val.length - 1]; }
  var v = (HUD.G ? HUD.G.vis : d.val).filter(function (k) { return d.ts[k] >= HUD.win.t0 && d.ts[k] <= HUD.win.t1; }); return v.length ? v[v.length - 1] : d.val[d.val.length - 1]; }
function hudCmpLectura() {
  var box = HUD.el.querySelector(".cmp-lect"); if (!box) return;
  var C = HUD.cmp, d = HUD.d, fmt = HUD.G ? HUD.G.fmt : pctSigno, h = "";
  if (C.modo === "peso") {
    var P = d.peso, k = HUD.sel != null ? HUD.sel : hudCmpUltimo(), pk = P && P.porK[k];
    h = '<div class="hud-et">' + (HUD.sel != null ? hudCmpFechaK(k) : "Última foto · " + hudCmpFechaK(k)) + "</div>";
    if (pk) h += '<div class="cmp-filas">' + P.orden.filter(function (g) { return pk[g] != null; }).map(function (g) { return '<div class="cmp-fila"><i class="cmp-sw" style="background:' + hudColorGrupo(P.info[g].color) + '"></i><span>' + esc(P.info[g].nombre) + '</span><b class="hud-cifra">' + numES(pk[g], 1) + " %</b></div>"; }).join("") + "</div>";
  } else if (HUD.med) {
    var a = HUD.med.a, b = HUD.med.b;
    h = '<div class="hud-et">' + hudCmpFechaK(a) + " → " + hudCmpFechaK(b) + "</div><div class=\"cmp-filas\">" + (d.lineas || []).map(function (l) {
      var va = l.vals[a], vb = l.vals[b], ch = va == null || vb == null ? null : (C.modo === "rendimiento" || (C.modo === "anios" && C.aniosModo === "rend")) ? ((1 + vb / 100) / (1 + va / 100) - 1) * 100 : vb - va;
      return '<div class="cmp-fila' + (l.ref ? " ref" : "") + '">' + (l.forma ? hudFormaIco(l.forma, l.color) : '<i class="cmp-raya" style="border-color:' + l.color + '"></i>') + "<span>" + esc(String(l.nombre)) + '</span><b class="hud-cifra ' + hudCls(ch) + '">' + (ch == null ? "—" : (C.modo === "rendimiento" || C.aniosModo === "rend" && C.modo === "anios") ? pctSigno(ch) : eurS(ch)) + "</b></div>";
    }).join("") + "</div>";
  } else {
    var k2 = HUD.sel != null ? HUD.sel : hudCmpUltimo();
    if (C.modo === "anios") {
      h = '<div class="hud-et">A ' + hudCmpFechaK(k2) + "</div><div class=\"cmp-filas cmp-anios\">" + (d.anios || []).map(function (a) {
        var v = a.vals[k2]; return '<div class="cmp-fila">' + hudFormaIco(a.forma, a.color) + "<span>" + a.anio + "</span>" + (v ? (C.aniosModo === "rend" ? '<b class="hud-cifra ' + hudCls(v.rend) + '">' + pctSigno(v.rend) + "</b>" :
          '<b class="hud-cifra ' + hudCls(v.cambio) + '">' + eurS(v.cambio) + '</b><small class="hud-cifra">tuyo ' + eurS(v.tuyo) + " · mercado " + eurS(v.mercado) + "</small>") : "<b>—</b>") + "</div>";
      }).join("") + "</div>";
    } else {
      h = '<div class="hud-et">' + (HUD.sel != null ? "" : "Última foto · ") + hudCmpFechaK(k2) + '</div><div class="cmp-filas">' + (d.lineas || []).map(function (l) {
        var v = l.vals[k2]; return '<div class="cmp-fila' + (l.ref ? " ref" : "") + (C.resalta != null && C.resalta !== l.i ? " tenue" : "") + '">' + (l.forma ? hudFormaIco(l.forma, l.color) : '<i class="cmp-raya" style="border-color:' + l.color + '"></i>') + "<span>" + esc(l.nombre) + (l.practica ? ' <em class="cmp-prac">práctica</em>' : "") + '</span><b class="hud-cifra ' + (C.modo === "rendimiento" ? hudCls(v) : "") + '">' + (v == null ? "—" : l.moneda && l.moneda !== base() ? dinero(v, l.moneda) : fmt(v)) + "</b></div>";
      }).join("") + "</div>";
    }
  }
  box.innerHTML = h; hudVivo(box.textContent);
  box.classList.toggle("sin-consulta", HUD.sel == null && !HUD.med);
}
function hudCmpAbajo() {
  var C = HUD.cmp, d = HUD.d, box = HUD.el.querySelector(".cmp-abajo"); if (!box) return;
  if (C.modo === "peso") {
    var P = d.peso, k = hudCmpUltimo(), pk = (P && P.porK[k]) || {};
    if (!P.objetivo) { box.innerHTML = '<div class="hud-et">Tu objetivo</div><p class="hud-l3">' + (C.dim === "familia" ? "Aún no tienes un reparto objetivo." : "Tu reparto objetivo es por familias: cámbialo a «Por familia» para verlo.") + "</p>" + (C.dim === "familia" ? hudBtn("plan", "Fijar objetivo", { cls: "cmp-plan" }) : ""); return; }
    box.innerHTML = '<div class="hud-et">Hoy contra tu objetivo</div>' + P.orden.map(function (g) {
      var hoy = pk[g] || 0, o = P.objetivo[g] || 0, dif = o - hoy, w = Math.min(50, Math.abs(dif) / 15 * 50);
      return '<div class="cmp-objf"><span class="cmp-objn"><i class="cmp-sw" style="background:' + hudColorGrupo(P.info[g].color) + '"></i>' + esc(P.info[g].nombre) + '</span><b class="hud-cifra">' + numES(hoy, 1) + " → " + Math.round(o) + ' %</b>' +
        '<span class="cmp-desv"><i style="' + (dif > 0 ? "left:50%" : "right:50%") + ";width:" + w.toFixed(1) + "%;background:" + (Math.abs(dif) <= 5 ? "var(--hud-cian)" : "var(--hud-aviso)") + '"></i></span><small>' + (Math.abs(dif) < 0.05 ? "en su sitio" : (dif > 0 ? "falta " : "sobra ") + numES(Math.abs(dif), 1) + " puntos") + "</small></div>";
    }).join("") + hudBtn("plan", "Ver el plan para llegar ›", { cls: "cmp-plan" });
    return;
  }
  if (C.modo === "anios") {
    var hoyY = hoyISO().slice(0, 4), cerr = (d.anios || []).filter(function (a) { return a.anio < hoyY; });
    box.innerHTML = '<div class="hud-et">Año entero</div>' + (cerr.length ? '<table class="cmp-tabla"><thead><tr><th scope="col">Año</th><th scope="col">Cambio</th><th scope="col">Tuyo</th><th scope="col">Mercado</th></tr></thead><tbody>' + cerr.map(function (a) {
      var u = null; for (var m = 12; m >= 0; m--) if (a.vals[m]) { u = a.vals[m]; break; }
      return '<tr><th scope="row">' + hudFormaIco(a.forma, a.color) + a.anio + '</th><td class="hud-cifra ' + hudCls(u && u.cambio) + '">' + (u ? eurS(u.cambio) : "—") + '</td><td class="hud-cifra">' + (u ? eurS(u.tuyo) : "—") + '</td><td class="hud-cifra">' + (u ? eurS(u.mercado) : "—") + "</td></tr>";
    }).join("") + "</tbody></table>" : '<p class="hud-l3">Aún no hay un año cerrado.</p>');
    return;
  }
  /* Ranking: de mayor a menor; las referencias en cursiva y con «—» en caída */
  var vis = HUD.G.vis.filter(function (k) { return d.ts[k] >= HUD.win.t0 && d.ts[k] <= HUD.win.t1; });
  var filas = (d.lineas || []).map(function (l) {
    var pts = vis.filter(function (k) { return l.vals[k] != null; });
    var fin = pts.length ? l.vals[pts[pts.length - 1]] : null, caida = null;
    if (!l.ref && C.modo === "rendimiento") caida = caidaMaxima(pts.map(function (k) { return { fecha: d.cs[k].date, indice: 1 + l.vals[k] / 100 }; })).pct;
    return { l: l, fin: fin, caida: caida };
  });
  if (C.modo === "rendimiento") filas.sort(function (a, b) { return (b.fin == null ? -1e9 : b.fin) - (a.fin == null ? -1e9 : a.fin); });
  var rTxt = HUD.libre || !HUD.rango ? "tu selección" : (RANGOS_HUD.filter(function (x) { return x[0] === HUD.rango; })[0] || ["", ""])[1];
  var plana = (d.lineas || []).some(function (l) { return l.plana && l.vals.every(function (v) { return v == null || Math.abs(v) < 0.005; }); });
  box.innerHTML = '<div class="hud-et">' + (C.modo === "rendimiento" ? "Ranking · " + esc(rTxt) : "Valor hoy") + "</div>" +
    '<div class="cmp-rank-cab" aria-hidden="true"><span>Serie</span><span>' + (C.modo === "rendimiento" ? "Rend." : "Valor") + "</span>" + (C.modo === "rendimiento" ? "<span>Caída máx.</span>" : "") + "</div>" +
    filas.map(function (r) {
      var l = r.l, on = C.resalta === l.i;
      return '<button type="button" class="cmp-rfila' + (l.ref ? " ref" : "") + (C.resalta != null && !on ? " tenue" : "") + '" data-hud="resalta:' + l.i + '" aria-pressed="' + on + '">' +
        '<span class="cmp-rn">' + (l.forma ? hudFormaIco(l.forma, l.color) : '<i class="cmp-raya" style="border-color:' + l.color + '"></i>') + "<span>" + esc(l.nombre) + (l.practica ? ' <em class="cmp-prac">práctica</em>' : "") + "</span></span>" +
        '<b class="hud-cifra ' + (C.modo === "rendimiento" ? hudCls(r.fin) : "") + '">' + (r.fin == null ? "—" : C.modo === "rendimiento" ? pctSigno(r.fin) : l.moneda && l.moneda !== base() ? dinero(r.fin, l.moneda) : eur(r.fin)) + "</b>" +
        (C.modo === "rendimiento" ? '<span class="hud-cifra">' + (l.ref || r.caida == null ? "—" : r.caida < -0.05 ? pctSigno(r.caida) : "0 %") + "</span>" : "") + "</button>";
    }).join("") + (plana ? '<p class="hud-l3">Dinero parado: su rendimiento son los intereses que apuntas.</p>' : "");
}

/* ---------- Hojas de Comparar ---------- */
function hudCmpHoja() {
  var cab = function (t) { return '<div class="hud-hoja-cab"><span class="hud-et">' + t + "</span>" + hudBtn("cerrarHoja", ICO_X, { cls: "hud-ico", aria: 'aria-label="Cerrar"' }) + "</div>"; };
  if (HUD.hoja === "serie") return hudHoja();
  var hx = hudCruzHoja(cab); if (hx) return hx;
  if (HUD.hoja === "anios") {
    var A = hudAniosDisp(), C = HUD.cmp, n = (C.anios || []).length;
    return '<div class="hud-hoja hud-panel" role="dialog" aria-label="Elegir años">' + cab("Qué años") + '<div class="hud-capas">' + A.slice().reverse().map(function (y) {
      var on = C.anios.indexOf(y) >= 0; return '<button type="button" class="hud-btn hud-chip" data-hud="anioTog:' + y + '" aria-pressed="' + on + '"' + ((!on && n >= 5) || (on && n <= 2) ? " disabled" : "") + ">" + y + "</button>";
    }).join("") + '</div><p class="hud-nota">De 2 a 5 años.</p></div>';
  }
  if (HUD.hoja === "dim") return '<div class="hud-hoja hud-panel" role="dialog" aria-label="Por qué agrupar">' + cab("Peso por") + '<div class="hud-hoja-cuerpo">' + CMP_DIMS.map(function (x) { return '<button type="button" class="hud-op' + (HUD.cmp.dim === x[0] ? " on" : "") + '" data-hud="cmpDim:' + x[0] + '"><span>' + x[1] + "</span></button>"; }).join("") + "</div></div>";
  /* «Comparar»: qué mirar y qué series (borrador hasta pulsar «Comparar N + M») */
  var B = HUD.cmpB, keys = B.series.map(hudKey), max = B.modo === "cruzar" ? CRUZ_MAX : 5, lleno = keys.length >= max;
  var chip = function (f, txt, sub) {
    var k = hudKey(f), i = keys.indexOf(k), on = i >= 0;
    return '<button type="button" class="hud-btn cmp-chip' + (on ? " on" : "") + (!on && lleno ? " lleno" : "") + '" data-hud="cmpSerie:' + esc(k) + '" aria-pressed="' + on + '"' + (!on && lleno ? ' aria-disabled="true"' : "") + (on ? ' style="border-color:' + CMP_COL[i] + '"' : "") + ">" +
      (on ? hudFormaIco(CMP_FORMA[i], CMP_COL[i]) : "") + "<span>" + esc(txt) + "</span>" + (sub ? "<small>" + esc(sub) + "</small>" : "") + "</button>";
  };
  var refChip = function (r, txt) { var on = B.refs.indexOf(r) >= 0, llenoR = B.refs.length >= 2; return '<button type="button" class="hud-btn cmp-chip ref' + (on ? " on" : "") + (!on && llenoR ? " lleno" : "") + '" data-hud="cmpRef:' + r + '" aria-pressed="' + on + '"' + (!on && llenoR ? ' aria-disabled="true"' : "") + "><span>" + txt + "</span></button>"; };
  var conFoto = function (p) { return S.cortes.some(function (c) { return c.v[p.id]; }); };
  var reales = S.posiciones.filter(function (p) { return !p.practica && conFoto(p); }).sort(function (a, b) { return (b.active ? 1 : 0) - (a.active ? 1 : 0); });
  var prac = S.posiciones.filter(function (p) { return p.practica && conFoto(p); });
  var fams = S.familias.filter(function (f) { return S.cortes.some(function (c) { return Object.keys(idsDeFuente(S, { tipo: "familia", id: f.id })).some(function (id) { return c.v[id]; }); }); });
  var html = '<div class="hud-hoja hud-panel cmp-hoja" role="dialog" aria-label="Comparar">' + cab("Comparar") + '<div class="hud-hoja-cuerpo">' +
    '<div class="hud-et hud-sec">Qué mirar</div><div class="hud-seg cmp-seg">' + CMP_MODOS.map(function (x) { return '<button type="button" class="hud-btn" data-hud="cmpModo:' + x[0] + '" aria-pressed="' + (B.modo === x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>" +
    '<p class="hud-nota cmp-ayuda">' + CMP_AYUDA[B.modo] + "</p>";
  if (B.modo === "peso") {
    html += '<div class="hud-et hud-sec">Por</div><div class="cmp-chips">' + CMP_DIMS.map(function (x) { return '<button type="button" class="hud-btn cmp-chip' + (B.dim === x[0] ? " on" : "") + '" data-hud="cmpBDim:' + x[0] + '" aria-pressed="' + (B.dim === x[0]) + '"><span>' + x[1] + "</span></button>"; }).join("") + "</div>";
  } else {
    html += (lleno ? '<p class="cmp-lleno" role="status">' + max + " de " + max + ' · quita una para añadir otra</p>' : "") +
      '<div class="hud-et hud-sec">Posiciones</div><div class="cmp-chips">' + reales.map(function (p) { return chip({ tipo: "posicion", id: p.id }, p.name, p.active ? "" : "cerrada"); }).join("") + "</div>" +
      (B.modo === "cruzar" ? "" : '<div class="hud-et hud-sec">Referencias <small class="cmp-nocuenta">no cuentan para el máximo</small></div><div class="cmp-chips">' + refChip("infl", "Inflación") + refChip("esp", "Lo que esperabas") + (B.modo === "valor" ? refChip("solo", "Solo aportando") : "") + "</div>") +
      (B.modo !== "cruzar" && B.refs.indexOf("esp") >= 0 ? '<div class="hud-seg cmp-seg cmp-nivel" role="group" aria-label="Qué esperabas">' + ["prudente", "media", "optimista"].map(function (n) { return '<button type="button" class="hud-btn" data-hud="cmpNivel:' + n + '" aria-pressed="' + (B.nivel === n) + '">' + n.charAt(0).toUpperCase() + n.slice(1) + " · " + numTexto(S.settings.rentab[n]) + " %</button>"; }).join("") + "</div>" : "") +
      (fams.length ? '<div class="hud-et hud-sec">Familias</div><div class="cmp-chips">' + fams.map(function (f) { return chip({ tipo: "familia", id: f.id }, f.nombre); }).join("") + "</div>" : "") +
      '<div class="hud-et hud-sec">Tu patrimonio</div><div class="cmp-chips">' + chip({ tipo: "total" }, "Patrimonio total") + "</div>" +
      (prac.length ? '<div class="hud-et hud-sec">De práctica</div><div class="cmp-chips">' + prac.map(function (p) { return chip({ tipo: "posicion", id: p.id }, p.name, "práctica"); }).join("") + "</div>" : "");
  }
  var otraMoneda = B.series.some(function (f) { if (f.tipo !== "posicion") return false; var p = porId(S.posiciones, f.id); return p && p.currency && p.currency !== base(); });
  var nS = B.modo === "peso" ? 0 : B.series.length, nR = B.modo === "peso" || B.modo === "cruzar" ? 0 : B.refs.length, minimo = B.modo === "cruzar" ? 2 : 1;
  html += '</div><div class="cmp-pie">' + (otraMoneda && B.modo !== "peso" && B.modo !== "cruzar" ? hudBtn("cmpMoneda", (B.moneda === "propia" ? "En su moneda" : "En euros") + " ▾") : "") +
    '<button type="button" class="hud-btn cmp-ir" data-hud="cmpAplicar"' + (B.modo !== "peso" && nS < minimo ? " disabled" : "") + ">" + (B.modo === "peso" ? "Ver el peso" : B.modo === "cruzar" ? (nS < 2 ? "Elige 2 o 3" : "Cruzar " + nS) : "Comparar " + nS + (nR ? " + " + nR : "")) + "</button></div></div>";
  return html;
}
function hudCmpClick(cmd, arg) {
  var C = HUD.cmp, B = HUD.cmpB;
  if (!C && cmd.indexOf("cmp") === 0) return false;
  if (C && cruzClick(cmd, arg)) return true;
  if (cmd === "cmpVer" && (arg === "cruzar" || arg === "anios" || C.modo === "anios")) {
    if (C.modo === arg) return true;
    var sv = C.series; if (arg === "cruzar" && sv.length < 2) sv = cruzSeriesGuardadas().length >= 2 ? cruzSeriesGuardadas() : sv;
    abrirComparar({ modo: arg, series: arg === "cruzar" ? sv.slice(0, CRUZ_MAX) : C.series, elegir: arg === "cruzar" && sv.length < 2 }); if (arg === "cruzar" && sv.length >= 2) cruzGuardar({ series: sv.slice(0, CRUZ_MAX).map(hudKey) }); hudFoco('[data-hud="cmpVer:' + arg + '"]'); return true;
  }
  if (cmd === "cmpVer") { if (C.modo === arg) return true; C.modo = arg; C.resalta = null; HUD.sel = null; HUD.med = null; if (arg !== "valor") C.refs = C.refs.filter(function (r) { return r !== "solo"; }); if (arg !== "peso" && !C.series.length) { HUD.cmpB = JSON.parse(JSON.stringify(C)); HUD.hoja = "comparar"; } hudCmpDatos(); hudPintar(); hudFoco('[data-hud="cmpVer:' + arg + '"]'); return true; }
  if (cmd === "cmpElegir") { HUD.cmpB = JSON.parse(JSON.stringify(C)); HUD.hoja = HUD.hoja === "comparar" ? null : "comparar"; hudPintar(); hudFoco(HUD.hoja ? '[data-hud^="cmpModo"]' : '[data-hud="cmpElegir"]'); return true; }
  if (cmd === "cmpDimElegir") { HUD.hoja = HUD.hoja === "dim" ? null : "dim"; hudPintar(); return true; }
  if (cmd === "cmpDim") { C.dim = arg; HUD.hoja = null; HUD.sel = null; hudPintar(); return true; }
  if (cmd === "aniosElegir") { HUD.hoja = HUD.hoja === "anios" ? null : "anios"; hudPintar(); return true; }
  if (cmd === "anioTog") { var i = C.anios.indexOf(arg); if (i >= 0) { if (C.anios.length > 2) C.anios.splice(i, 1); } else if (C.anios.length < 5) C.anios.push(arg); HUD.sel = null; HUD.med = null; hudCmpDatos(); hudPintar(); hudFoco('[data-hud="anioTog:' + arg + '"]'); return true; }
  if (cmd === "aniosModo") { C.aniosModo = arg; HUD.sel = null; HUD.med = null; hudCmpDatos(); hudPintar(); hudFoco('[data-hud="aniosModo:' + arg + '"]'); return true; }
  if (cmd === "chuleta") return false;
  if (cmd === "resalta") { var n = +arg; C.resalta = C.resalta === n ? null : n; hudDibujar(); hudLectura(); hudFoco('[data-hud="resalta:' + n + '"]'); return true; }
  if (cmd === "plan") { cerrarHud(true); hojaPlan(); return true; }
  if (!B) return false;
  if (cmd === "cmpModo") { B.modo = arg; if (arg === "cruzar") { if (B.series.length < 2 && cruzSeriesGuardadas().length >= 2) B.series = cruzSeriesGuardadas(); B.series = B.series.slice(0, CRUZ_MAX); } if (arg !== "valor") B.refs = B.refs.filter(function (r) { return r !== "solo"; }); hudPintar(); hudFoco('[data-hud="cmpModo:' + arg + '"]'); return true; }
  if (cmd === "cmpBDim") { B.dim = arg; hudPintar(); hudFoco('[data-hud="cmpBDim:' + arg + '"]'); return true; }
  if (cmd === "cmpSerie") {
    var ks = B.series.map(hudKey), j = ks.indexOf(arg);
    if (j >= 0) B.series.splice(j, 1); else if (B.series.length < (B.modo === "cruzar" ? CRUZ_MAX : 5)) B.series.push(hudDeKey(arg)); else return true; /* la que pasa del máximo no entra */
    hudPintar(); hudFoco('[data-hud="cmpSerie:' + arg + '"]'); return true;
  }
  if (cmd === "cmpRef") { var r = B.refs.indexOf(arg); if (r >= 0) B.refs.splice(r, 1); else if (B.refs.length < 2) B.refs.push(arg); hudPintar(); hudFoco('[data-hud="cmpRef:' + arg + '"]'); return true; }
  if (cmd === "cmpNivel") { B.nivel = arg; hudPintar(); hudFoco('[data-hud="cmpNivel:' + arg + '"]'); return true; }
  if (cmd === "cmpMoneda") { B.moneda = B.moneda === "propia" ? "base" : "propia"; hudPintar(); hudFoco('[data-hud="cmpMoneda"]'); return true; }
  if (cmd === "cmpAplicar") {
    if (B.modo === "cruzar") cruzGuardar({ series: B.series.map(hudKey) });
    B.resalta = null; HUD.cmp = B; HUD.cmpB = null; HUD.hoja = null; HUD.sel = null; HUD.med = null;
    hudCmpDatos(); if (HUD.rango == null && !HUD.libre) HUD.rango = hudRangoDefecto(); HUD.win = hudVentanaRango(HUD.rango); hudPintar(); hudFoco('[data-hud="cmpElegir"], [data-hud="cmpDimElegir"]'); return true;
  }
  return false;
}

/* ---------- Entradas desde la app ---------- */
function hudCmpDesde(arg, el) {
  var p = arg.split(":");
  if (p[0] === "mejor") {
    var uc = ultimoCorte(S), filas = uc ? filasVisibles(S, uc).filter(function (r) { return !esParado(S, r.pos); }).sort(function (a, b) { return b.val - a.val; }).slice(0, 4) : [];
    return abrirComparar({ modo: "rendimiento", series: filas.map(function (r) { return { tipo: "posicion", id: r.pos.id }; }), refs: ["infl"] }, el);
  }
  if (p[0] === "pos") return abrirComparar({ modo: "rendimiento", series: [{ tipo: "posicion", id: p.slice(1).join(":") }], elegir: true }, el);
  if (p[0] === "anios") { var A = hudAniosDisp(), y = p[1], i = A.indexOf(y); return abrirComparar({ modo: "anios", anios: i > 0 ? [A[i - 1], y] : A.slice(-3) }, el); }
  if (p[0] === "peso") return abrirComparar({ modo: "peso", dim: p[1] || "familia" }, el);
}
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-hudcmp]"); if (!b || HUD) return;
  e.stopPropagation(); hudCmpDesde(b.dataset.hudcmp, b);
}, true);

/* Ajustes › Acerca de › Novedades */
ACC_EXTRA.novedades = function () {
  if (S.settings.novedadesVista !== APP_VERSION) { S.settings.novedadesVista = APP_VERSION; guardar(); setTimeout(pintar, 0); }
  var n = [["puntos", "La mesa, más a mano", "Gira el anillo: la pieza de arriba es la que lees. Al viajar en el tiempo, un aro enseña lo que vale hoy cada pieza; toca la fecha y comparas dos momentos. Mantén pulsada una pieza para llevarla a un objetivo, actualizarla o probar «¿Y si…?». En el vacío, la foto del mes."],
    ["expandir", "Todos los gráficos se abren igual", "Mismo fondo, mismos colores y la misma arena, que viaja de la tarjeta a la pantalla completa. Mantén pulsado o separa dos dedos sobre cualquier gráfico para verlo en grande. Se cierra con la «✕», arriba a la derecha, o deslizando la cabecera hacia abajo."],
    ["puntos", "Desmonta los gráficos", "Un toque en el aro aparta ese sector y enseña sus posiciones. Dos toques lo desmontan entero o lo montan. Mantener pulsado abre la mesa."],
    ["patrimonio", "La mesa, por familias", "Doble toque en el vacío junta tus piezas en renta variable, renta fija y las demás; con otra luz, por moneda o por sitio. Doble toque en un grupo lo abre. En el anillo, tira de un sector para sacarlo de la cuenta."],
    ["puntos", "La mesa", "En Patrimonio › Resumen, mantén pulsado el aro o separa dos dedos sobre él. Junta, corta, quita o amplía tus piezas y viaja a cualquier foto. En «?» están los gestos. Jugar no cambia nada."],
    ["entro", "Repartir, Sacar y Futuro", "Echa tu nómina en cada destino y apúntalo todo de una vez. Tira de una pieza y mira cuánto te llega. Dibuja la línea que quieres y te digo cuánto poner al mes."],
    ["mas", "Arrastra desde el «+»", "Sin soltar, ve a Foto, Entró, Salió o Moví; te enseño los dos apuntes que más repites y quedan rellenos. Sustituye a la rueda que salía tirando hacia abajo."],
    ["grafica", "Gráficos de arena y línea", "La arena azul es lo que has puesto y la violeta, lo del mercado. Encima, una línea sólida que se lee bien. En «Tu camino», el peor tramo va marcado."],
    ["fotoMes", "La foto corta", "Si solo faltan tres cifras o menos, salen todas en una pantalla."],
    ["patrimonio", "La arena", "Miles de granos dibujan tu dinero, con el color de cada familia. La misma arena cambia de forma al pasar de una pantalla a otra. Se calma sola y se para a los 20 segundos."],
    ["mas", "Dime, en el «+»", "Escribe o dicta «Metí 200 en MSCI ayer» y te lo dejo relleno para que lo repases. También contesta preguntas y guarda ideas. Todo dentro del móvil."],
    ["check", "Ponme al día", "Lo que te espera, una cosa por pantalla. El collar del «+» tiene un tramo por cada una y se cierra en verde cuando no queda nada."],
    ["objetivos", "Objetivos, en cuatro tarjetas", "Con dinero (un tarro que se llena), De vida (paso a paso, con un botón «Hecho»), Tu cielo y Tablero."],
    ["imagine", "Imagine, en cuatro tarjetas", "La balanza de «¿Y si…?», la máquina del tiempo, tus meses de vida y tus ideas."],
    ["capas", "Patrimonio y Ajustes, por tarjetas", "Cada tarjeta explica qué hay dentro y enseña lo principal. Tócala para entrar; vuelves con «‹» o deslizando a la derecha. Tocar la pestaña te lleva siempre a la portada."],
    ["editar", "Dibujar, con el lápiz", "En el gráfico a pantalla completa, el lápiz abre un abanico con las 8 herramientas. Mantenlo pulsado para usar la última. El dibujo elegido lleva su píldora de colores, texto y borrar."],
    ["grafica", "Cruzar gráficos", "Comparar › Cruzar: 2 o 3 series en las mismas fechas. Enlazados, superpuestas o sus cifras, listas para copiar. Tus tendencias se miden sobre el rendimiento, para que se puedan comparar."],
    ["capas", "Serie y capas, juntas", "En el cajón del borde derecho. Y la tabla sube deslizando hacia arriba."],
    ["info", "Gestos y teclas del gráfico", "En Ajustes, o con la tecla «?»."],
    ["ojo", "Ocultar las cifras al momento", "Mantén pulsada la cifra del patrimonio y salen como ****. Otra vez, y vuelven (con Face ID si tienes cerrojo)."],
    ["reloj", "Tu calendario, sea cual sea", "El recordatorio de la foto y tus aportaciones de cada mes van a Google Calendar, a Outlook o a cualquier otro."],
    ["diana", "Qué toca este mes", "En Inicio, tu objetivo en foco dice cuánto te falta este mes, con un botón para apuntarlo ya rellenado."],
    ["etiqueta", "Texto más grande", "Ajustes › Tú › Tamaño del texto: tres tamaños, con cifras y botones."],
    ["repetir", "Vuelve donde estabas", "Si reabres la app antes de 30 minutos, sigues en la misma pantalla y a la misma altura."],
    ["info", "De dónde sale cada cifra", "Toca tu patrimonio y te digo de qué está hecho. Cada ficha empieza respondiendo «¿cómo va?». Y lo que has metido se llama siempre «Aportado»."],
    ["repetir", "Actualizar precios", "Un botón en Inicio y en Patrimonio: trae los precios de ahora de lo que lleva Yahoo y te dice cuánto cambia. Al lado, de cuándo son los que ves."],
    ["aviso", "Avisos que te llevan al sitio", "Si falta algo en un formulario, salto al campo y lo marco."],
    ["moneda", "Comisiones", "En la ficha de cada posición: lo que te cobran al comprar y al vender (con plantillas de partida), la custodia o cuota periódica y el coste del fondo. Al apuntar, la comisión sale propuesta; en Lo próximo te pregunto por la custodia cuando toca; y «Si vendieras hoy» ya la descuenta."],
    ["repetir", "Cada mes, con un toque", "Pon el día a una aportación rápida, o enciende «Cada mes» al apuntarla. Ese día Inicio pregunta si la has hecho: sí, otra cantidad o este mes no."],
    ["rayo", "Participaciones propuestas", "Al apuntar una compra o una venta, la app calcula las participaciones con el precio de mercado. Salen marcadas como «propuesta»: míralas y corrige si tu bróker dice otra cosa."],
    ["fotoMes", "La foto, sin perder nada", "Si la cierras a medias, al volver sigue donde estaba. «Deshacer» devuelve la última cifra. Si todo lo lleva Yahoo, solo tienes que guardarla."],
    ["editar", "Puntos de partida, seguidos", "Todas las posiciones pendientes, una por pantalla."],
    ["check", "Lo próximo, completo", "Aportaciones, puntos de partida y precios que no llegan, por orden. Inicio enseña tres y «Ver todo» el resto. Y la fecha de un movimiento se pone con un toque: Hoy, Ayer o la última foto."],
    ["grafica", "Gráficos «Tu mezcla»", "El gráfico a pantalla completa estrena aspecto: siempre oscuro sobre la foto de tu cielo, línea blanca, lo del mercado en violeta y un panel con Pusiste, Del mercado y el cambio del rango que miras. El gráfico ocupa todo el ancho, con el eje a la derecha. Arriba, la serie, Comparar y Girar; abajo, los rangos, el minimapa, el lápiz para dibujar y «Tabla». Las capas, en el asa del borde derecho. Para cerrar, el asa de arriba."],
    ["check", "Detalles", "Si un movimiento necesita participaciones, el teclado salta solo a ese campo. La calculadora de interés compuesto recuerda tus datos. En el patio, una planta sin ganancia ni pérdida ya no dice «beneficio 1 de 5», y el tamaño se explica como «% de tus inversiones». Las filas ya no cortan sus textos con «…»: pasan a dos líneas. Y los botones pequeños miden al menos 44 px."],
    ["aviso", "Sin mezclar cifras", "Una inversión con participaciones va siempre con participaciones: cada compra, venta o traspaso las pide y la foto del mes es precio × participaciones (ya no hay «Escribir el total»). Una cuenta va siempre en importes. Si una posición ya tenía mezcla, su ficha te pide una vez el punto de partida: participaciones y precio medio como dice tu bróker. Desde ahí, lo aportado y el beneficio no pueden descuadrar."],
    ["rayo", "Quién lleva la cuenta", "Cada posición con código de mercado la lleva Yahoo o la llevas tú a mano. Si la lleva Yahoo, vale tus participaciones × su último precio (con todos sus decimales), se ajusta sola al abrir la app y la foto del mes la guarda sin preguntarte. Lo aportado sale de tu precio medio de compra, así que la ficha y el beneficio ya no pueden contradecirse: si tus datos de antes no cuadran, la ficha te enseña las dos cifras y eliges. Cada fila de Patrimonio dice quién la lleva."],
    ["rayo", "Precios de mercado", "Opcional y apagado de serie. Con tu puente gratuito de Cloudflare, la foto del mes te propone el último precio de tus fondos, ETF, acciones y cripto (Yahoo Finance). Tú lo guardas o tecleas otro. Solo viajan los códigos, nunca tus importes. Se enciende en Ajustes › Dinero e impuestos › Precios de mercado y el código se pone en la ficha de cada posición."],
    ["ojo", "Modo incógnito", "En la pantalla del cerrojo, enciende «Modo incógnito» y entra con las cifras de dinero como ****. Los porcentajes se ven. Se queda como lo dejes. Para verlas, «Ver cifras» bajo tu patrimonio (pide Face ID una vez). La copia y la mudanza salen siempre con las cifras reales."],
    ["hoja", "Plantas a su tamaño", "En el patio, la altura de cada planta es proporcional a lo que vale: el doble de euros, el doble de alta. El baremo de Ajustes › Dinero e impuestos › El patio decide solo si es brote, arbusto o árbol."],
    ["hoja", "La rueda del Campo, en su sitio", "En los iPhone con isla dinámica, la rueda de la planta quedaba bajo la hora y la batería. Ahora baja a la altura de la cifra del patrimonio."],
    ["editar", "Dibuja en el gráfico", "En el gráfico a pantalla completa, «Dibujar»: tendencia, rayo, nivel, fecha, zona, medir y nota. El imán se pega a tus fotos; arrastra para mover; deshacer. Con teclado: D, T, R, H, V, Z, M, N, Supr y Ctrl+Z."],
    ["hoja", "El Campo, en la rueda", "Arriba a la derecha de Patrimonio, junto a la cifra: la rueda con la planta abre el Campo."],
    ["grafica", "Patrimonio, ordenado", "Resumen, Posiciones, Historial (antes Movimientos) y Laboratorio. En el Laboratorio: Reparto, Rendimiento, Calculadora y Hacienda."],
    ["capas", "Reparto", "Por familia, tipo, proveedor, moneda o riesgo; cuánto te desvías de tu objetivo en puntos y en euros; cómo volver solo con aportaciones; y cómo ha cambiado mes a mes."],
    ["planificar", "Calculadora de interés compuesto", "Cuánto tendrás, cuánto tiempo te falta, cuánto meter al mes o qué rentabilidad necesitas. Con inflación, aportación que sube, Hacienda al rescatar y tus datos de partida."],
    ["rayo", "¿Ha pasado algo?", "En la foto del mes, cada posición tiene «¿Ha pasado algo?»: metí o saqué dinero, compré, vendí o cobré un dividendo o intereses. Se apunta de verdad, con la fecha de la foto, y la foto lo cuenta al momento."],
    ["moneda", "Precio por participación", "Al apuntar una compra, una entrada o una venta, «+ Participaciones y precio»: con dos de los tres datos calculo el tercero."],
    ["hucha", "Objetivo del tanque a mano", "En Ajustes › Dinero e impuestos › El patio, el objetivo del fondo de seguridad puede ser una cifra fija, por si tu gasto de ahora no es el normal."],
    ["hoja", "El patio", "En Patrimonio › Campo: el flujo de tu dinero del último mes (lo que entra, lo que gastas, lo que inviertes y adónde va lo que queda). Cada inversión es un árbol que crece con lo que vale; toca cualquier cosa para ver sus cifras."],
    ["billete", "El gasto del mes", "Un solo número al mes, para ver cuánto ahorras. Se apunta tocando «Gastos» en el campo. No es un control de gastos."],
    ["deslizadores", "Ajustes › Dinero e impuestos › El patio", "Qué cuenta es tu fondo de seguridad y cuándo cambia de tamaño y de aspecto cada árbol."],
    ["expandir", "Gráficos a pantalla completa", "Toca ⤢ en cualquier gráfico (o el minigráfico de Inicio). Arrastra para ver una foto, dos dedos para medir entre dos fechas y pellizca para acercar."],
    ["grafica", "Girar", "«Girar» lo pone en horizontal sin girar el móvil. Si quieres que gire solo al ponerlo de lado, actívalo en Ajustes › Tú."],
    ["capas", "Capas", "Vale, pusiste, del mercado, tus objetivos, tus logros y la proyección con «cuándo llegas». No es una previsión."],
    ["moneda", "Una posición en modo precio", "Lo que vale cada participación contra lo que te costó de media, con tus compras."],
    ["copiaDerecha", "Tabla y «Copiar»", "Las cifras de cada foto, listas para pegar en Excel o Numbers."],
    ["diana", "Comparar", "Rendimiento sin contar lo que metiste, valor, peso contra tu objetivo y año contra año. Para compararte con el mercado, crea una posición de práctica y apunta su valor en la foto del mes."]];
  abrirHoja("Novedades de la " + APP_VERSION, '<div class="panel lista">' + n.map(function (x) { return '<div class="fila">' + insignia(x[0], "circulo", 0, 36) + '<span class="txt"><strong>' + x[1] + "</strong><small>" + x[2] + "</small></span></div>"; }).join("") + "</div>");
};
