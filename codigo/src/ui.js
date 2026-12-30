/* =========================================================================
   M1M0NEY 2 · interfaz: almacenamiento, tema, navegación y vistas
   ========================================================================= */

var S = null;                       /* el estado */
var ui = { tab: "inicio", sub: "portada", agrupar: "familia", filtro: null, hacienda: false, scroll: {} };

/* ---------- Utilidades de DOM ---------- */

function $(sel, raiz) { return (raiz || document).querySelector(sel); }
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
function base() { return S.settings.base; }
function eur(c, dec) { return dinero(c, base(), dec); }
function eurS(c, dec) { return conSigno(c, base(), dec); }
function sgn(v) { return v > 0 ? "pos" : v < 0 ? "neg" : ""; }

/* ---------- Guardar y cargar ---------- */

function guardar() {
  finRonda(); versionDelDia(S);
  S.updatedAt = new Date().toISOString();
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { avisar("No se ha podido guardar: el navegador no deja más espacio"); }
}
function cargar() {
  var t = null;
  try { t = localStorage.getItem(KEY); } catch (e) {}
  if (!t) return null;
  try { return sanear(JSON.parse(t)); } catch (e) {
    /* Datos ilegibles: antes se empezaba de cero en silencio y el primer guardado los borraba para siempre.
       Ahora se apartan intactos a otra clave y se avisa. */
    try { if (!localStorage.getItem(KEY + ".rescate")) localStorage.setItem(KEY + ".rescate", t); } catch (x) {}
    window._datosRescatados = true;
    return null;
  }
}

/* Cambio con «Deshacer»: se guarda una copia antes y el aviso permite volver atrás 6 s. */
function cambiar(fn, mensaje, sinDeshacer) {
  var antes = JSON.stringify(S);
  var r = fn();
  if (r === false) return;
  try { asentarCuentas(S); } catch (e) {}
  guardar(); pintar();
  if (mensaje) avisar(mensaje, sinDeshacer ? null : function () { S = sanear(JSON.parse(antes)); guardar(); pintar(); avisar("Deshecho"); });
}

var _avisoT = null;
function ocultarAviso() { var el = $("#aviso"); el._k = 0; el.classList.remove("on"); clearTimeout(_avisoT); setTimeout(function () { if (!el.classList.contains("on")) el.hidden = true; }, 300); }
function avisar(texto, deshacer, boton) {
  var el = $("#aviso");
  el.innerHTML = "<span>" + esc(texto) + "</span>" + (deshacer ? '<button type="button">' + (boton || "Deshacer") + '</button>' : "");
  el.hidden = false; var k = el._k = (avisar.n = (avisar.n || 0) + 1);
  requestAnimationFrame(function () { if (el._k === k) el.classList.add("on"); });
  if (deshacer) el.querySelector("button").onclick = function () { el.classList.remove("on"); deshacer(); };
  clearTimeout(_avisoT);
  _avisoT = setTimeout(function () { el.classList.remove("on"); setTimeout(function () { el.hidden = true; }, 300); }, deshacer ? 6000 : 2600);
}

/* ---------- Cielo y tema según la hora ---------- */

var FRANJAS = [
  { id: "amanecer", desde: 6, oscuro: false, saludo: "Buenos días" },
  { id: "dia", desde: 9, oscuro: false, saludo: "Buenos días" },
  { id: "atardecer", desde: 18, oscuro: true, saludo: "Buenas tardes" },
  { id: "noche", desde: 21, oscuro: true, saludo: "Buenas noches" }
];
/* Hora que manda en el cielo: la del móvil, la de una zona elegida o la que se está probando en Ajustes. */
function horaCielo() {
  if (ui.probarHora != null) return ui.probarHora;
  var z = S && S.settings.zona;
  if (z) { try { return Number(new Intl.DateTimeFormat("es-ES", { hour: "numeric", hourCycle: "h23", timeZone: z }).format(new Date())) % 24; } catch (e) {} }
  return new Date().getHours();
}
/* El fondo sigue al sol de verdad (sol.js): alba alrededor de la salida, tarde alrededor de la puesta,
   día entre medias y noche el resto. El saludo sigue el reloj, como se dice en España («buenas tardes» a las 19 h
   aunque ya sea de noche en invierno). Sin datos del sol, las franjas fijas de siempre. */
var ALBA_ANTES = 40, ALBA_DESPUES = 60, TARDE_ANTES = 60, TARDE_DESPUES = 40;
function franjaEn(m, sol) {
  if (!sol) { var h = m / 60; return h < 6 || h >= 21 ? 3 : h >= 18 ? 2 : h >= 9 ? 1 : 0; }
  if (sol.polar) return sol.polar === "dia" ? 1 : 3;
  var a0 = sol.sale - ALBA_ANTES, a1 = sol.sale + ALBA_DESPUES, t0 = sol.pone - TARDE_ANTES, t1 = sol.pone + TARDE_DESPUES;
  if (a1 > t0) { a1 = t0 = (sol.sale + sol.pone) / 2; } /* días muy cortos: alba y tarde se reparten el día */
  if (m >= a0 && m < a1) return 0;
  if (m >= a1 && m < t0) return 1;
  if (m >= t0 && m < t1) return 2;
  return 3;
}
function franja() {
  var h = horaCielo(), sol = null;
  try { sol = solHoy(); } catch (e) { sol = null; }
  var m = ui.probarHora != null ? ui.probarHora * 60 + 30 : (sol ? minutosEn(Date.now(), sol.lugar.zona) : h * 60 + new Date().getMinutes());
  var i = franjaEn(m, sol), f = Object.assign({}, FRANJAS[i]);
  f.saludo = h < 6 && i !== 0 ? "Buenas noches" : h < 6 ? "Buenos días" : h < 14 ? "Buenos días" : h < 21 ? "Buenas tardes" : "Buenas noches";
  return f;
}
var DEGRADADOS = {
  amanecer: "linear-gradient(180deg,#2b3a67,#c46b5b 70%,#f2b37a)", dia: "linear-gradient(180deg,#2f80c9,#8fc4ea)",
  atardecer: "linear-gradient(180deg,#30244f,#b2546a 70%,#f09a5b)", noche: "linear-gradient(180deg,#05070f,#14213d)"
};
/* Diseño «Cristal y Lente»: la foto del lugar elegido cubre toda la pantalla y cambia con la franja. */
var LUGARES = [["sydney", "Sídney"], ["manhattan", "Manhattan"], ["santorini", "Santorini"], ["lauterbrunnen", "Lauterbrunnen"]];
var FRANJA_FOTO = { amanecer: "alba", dia: "dia", atardecer: "tarde", noche: "noche" };
var ACENTO = { amanecer: "#ffb48c", dia: "#9fdcff", atardecer: "#ffc27a", noche: "#8fe3ff" };
function fotoLugar(lugar, f) {
  var L = (typeof FONDOS !== "undefined" && FONDOS[lugar]) || null;
  return L && L[FRANJA_FOTO[f.id]] ? L[FRANJA_FOTO[f.id]] : (CIELO[f.id] || null);
}
function fondoCielo(f, lugar) {
  var u = fotoLugar(lugar || (S && S.settings.fondo) || "sydney", f);
  return u ? "url(" + u + "), " + DEGRADADOS[f.id] : DEGRADADOS[f.id]; /* 2.28 · las fotos van en AVIF: un móvil muy antiguo que no lo lea ve el degradado */
}
var FRANJA_CSS = { amanecer: "alba", dia: "dia", atardecer: "tarde", noche: "noche" };
/* Opacidad mínima de la lente sobre una foto propia (§2.2): canvas 24×52, filas del 30 % al 100 %, luminancia WCAG
   y la A mínima que deja el texto (y el texto en tarjeta) a 4,5:1 en el 95 % de los píxeles. */
function luzRel(r, g, b) { var f = function (c) { c /= 255; return c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); }
function alfaDeFoto(url, claro) {
  return new Promise(function (ok) {
    var img = new Image();
    img.onload = function () {
      try {
        var cv = document.createElement("canvas"); cv.width = 24; cv.height = 52; var cx = cv.getContext("2d"); cx.drawImage(img, 0, 0, 24, 52);
        var px = cx.getImageData(0, Math.floor(52 * .3), 24, 52 - Math.floor(52 * .3)).data, fotos = [];
        for (var i = 0; i < px.length; i += 4) fotos.push([px[i], px[i + 1], px[i + 2]]);
        var lente = claro ? [250, 249, 246] : [14, 19, 26], tinte = claro ? [255, 255, 255] : [6, 8, 12], t = claro ? .55 : .35;
        var ref1 = luzRel.apply(null, claro ? [43, 52, 61] : [201, 209, 218]), ref2 = luzRel.apply(null, claro ? [132, 58, 156] : [169, 179, 191]);
        var cumple = function (A) {
          var l1 = [], l2 = [];
          fotos.forEach(function (p) {
            var c = [0, 1, 2].map(function (k) { return A * lente[k] + (1 - A) * p[k]; }), c2 = [0, 1, 2].map(function (k) { return t * tinte[k] + (1 - t) * c[k]; });
            l1.push(luzRel(c[0], c[1], c[2])); l2.push(luzRel(c2[0], c2[1], c2[2]));
          });
          l1.sort(function (a, b) { return a - b; }); l2.sort(function (a, b) { return a - b; });
          if (claro) { var p5 = Math.floor(l1.length * .05); return l1[p5] >= 4.5 * (ref1 + .05) - .05 && l2[p5] >= 4.5 * (ref2 + .05) - .05; }
          var p95 = Math.min(l1.length - 1, Math.floor(l1.length * .95)); return l1[p95] <= (ref1 + .05) / 4.5 - .05 && l2[p95] <= (ref2 + .05) / 4.5 - .05;
        };
        var A = 0; while (A < .92 && !cumple(A)) A += .01;
        ok(Math.min(.92, Math.max(claro ? .54 : .42, Math.round((A + .02) * 100) / 100)));
      } catch (e) { ok(null); }
    };
    img.onerror = function () { ok(null); };
    img.src = url;
  });
}
/* La franja de abajo que iOS reserva en la app instalada (bajo la barra de inicio) no la cubre ningún elemento:
   la pinta el fondo de la página. Para que no se vea una barra lisa, se pinta del mismo color que tiene ahí la lente
   sobre la foto: la media de la parte de abajo de la foto, con el velo y la lente encima. */
function aplicarTema() {
  var f = franja(), html = document.documentElement;
  /* Aspecto de antes (decisión de Joan, 27 nov 2026): oscuro a todas horas; el cielo de la foto da la luz de la franja. */
  html.dataset.tema = "oscuro";
  html.dataset.franja = FRANJA_CSS[f.id];
  html.style.setProperty("--accent", ACENTO[f.id]);
  var fondo = document.getElementById("fondo");
  var mia = S && S.settings.fondo === "mias" && (S.settings.fondoMias || {})[FRANJA_FOTO[f.id]];
  if (fondo && mia) {
    if (fondo.dataset.bg !== "mia:" + mia) { fondo.dataset.bg = "mia:" + mia; fotoURL(mia, "full").then(function (u) { if (u && fondo.dataset.bg === "mia:" + mia) fondo.style.backgroundImage = "url(" + u + ")"; else if (!u) { fondo.style.backgroundImage = fondoCielo(f, "sydney"); } }); }
  } else if (fondo) { var bg = fondoCielo(f, S && S.settings.fondo === "mias" ? "sydney" : null); if (fondo.dataset.bg !== bg) { fondo.style.backgroundImage = bg; fondo.dataset.bg = bg; } }
  html.dataset.movimiento = S && S.settings.reducirMovimiento ? "reducido" : "";
  var m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = "#04060a";
}

/* ---------- Navegación ---------- */

/* La pantalla no se desplaza entera: se desplaza #app. Así la barra de abajo nunca se mueve
   (ni con la barra de Safari que aparece y desaparece, ni dentro de un marco que crece con la página). */
function desplazador() { return document.getElementById("app"); }

/* El menú del «+» y su arrastre: arrastre.js */

/* ---------- Deslizar de lado para cambiar de pestaña [2.4 · 3.3] ----------
   Inicio ⇄ Patrimonio ⇄ Objetivos ⇄ Imagine (el «+» se salta). La pestaña sigue al dedo y la vecina entra ya pintada
   por el otro lado; la foto de fondo no se mueve y la píldora de la barra se reparte entre las dos. */
var ORDEN_TABS = ["inicio", "patrimonio", "objetivos", "imagine"], _gestoEje = null;
function htmlVecina(tab) {
  var antes = ui.tab, v, subA = ui.sub; ui.tab = tab; var oA = ui.subObj, iA = ui.subIm; if (tab === "patrimonio") ui.sub = "portada"; if (tab === "objetivos") ui.subObj = "portada"; if (tab === "imagine") ui.subIm = "portada"; /* deslizando se llega a la portada */
  try { v = VISTAS[tab](); } finally { ui.tab = antes; ui.sub = subA; ui.subObj = oA; ui.subIm = iA; }
  return '<div class="vec-in" style="transform:translate3d(0,' + (-(ui.scroll[tab] || 0)) + 'px,0)"><header class="cielo' + (v.cieloAlto ? " alto" : "") + '">' + v.cielo + '</header><main class="vec-vista">' + v.html + "</main></div>";
}
function montarDeslizarPestanas() {
  var app = desplazador(), g = null, vec = document.createElement("div");
  vec.id = "vecina"; vec.setAttribute("aria-hidden", "true"); vec.inert = true; vec.hidden = true;
  app.insertBefore(vec, $("#pie"));
  var reducir = function () { return !!(S && S.settings.reducirMovimiento) || matchMedia("(prefers-reduced-motion: reduce)").matches; };
  var fuera = function (e, t) {
    if (!$("#hoja").hidden || !$("#flujo").hidden || $("#cine") || $("#cerrojo") || $("#visor") || $("#puerta") || (_rueda && _rueda.st.abierta)) return true;
    if (ORDEN_TABS.indexOf(ui.tab) < 0 || paginaAbierta()) return true; /* dentro de una página, deslizar es volver */
    if (t.clientX < 20 || t.clientX > window.innerWidth - 20) return true; /* los bordes son del sistema */
    if (e.target.closest(".chips, .cats-emoji, .emojis-rapidos, input, textarea, select, svg[role=img], .anillo, .tabbar, [data-desliza]")) return true;
    if (ui.tab === "objetivos" && (ui.editarTablero || ui.herr === "dibujar" || document.querySelector("#tablero .item.cogido"))) return true; /* con edición, no cambia de pestaña */
    return false;
  };
  var capas = function () { return [$("#cielo"), $("#vista"), ARENA.capa()].filter(Boolean); };
  var mover = function (off, conTrans) {
    var W = window.innerWidth, tr = conTrans ? "transform var(--m-pestana) " + conTrans : "none";
    capas().forEach(function (el) { el.style.transition = tr; el.style.transform = off ? "translate3d(" + off + "px,0,0)" : ""; });
    vec.style.transition = tr;
    if (g && g.vecino) vec.style.transform = "translate3d(" + (off + (g.dir > 0 ? W : -W)) + "px,0,0)";
    pildora(Math.min(1, Math.abs(off) / W), conTrans);
  };
  var pildora = function (k, conTrans) {
    var bar = $("#tabbar"), p = bar.querySelector(".pildora-movil"); if (!g || !g.a) return;
    if (!p) { p = document.createElement("i"); p.className = "pildora-movil"; bar.insertBefore(p, bar.firstChild); }
    var b = g.b || g.a, l = g.a.l + (b.l - g.a.l) * k, w = g.a.w + (b.w - g.a.w) * k;
    p.style.transition = conTrans ? "left var(--m-pestana) " + conTrans + ", width var(--m-pestana) " + conTrans : "none";
    p.style.left = l + "px"; p.style.width = w + "px"; p.style.top = g.a.t + "px"; p.style.height = g.a.h + "px";
    bar.classList.add("desliza");
  };
  var rect = function (tab) {
    var bar = $("#tabbar"), b = bar.querySelector('[data-a="tab:' + tab + '"]'); if (!b) return null;
    var r = b.getBoundingClientRect(), rb = bar.getBoundingClientRect(); return { l: r.left - rb.left, t: r.top - rb.top, w: r.width, h: r.height };
  };
  var limpiar = function () {
    capas().forEach(function (el) { el.style.transition = ""; el.style.transform = ""; });
    vec.hidden = true; vec.innerHTML = ""; vec.style.transform = ""; vec.style.transition = "";
    var bar = $("#tabbar"); bar.classList.remove("desliza"); var p = bar.querySelector(".pildora-movil"); if (p) p.remove();
  };
  var prepararVecino = function (dir) {
    var i = ORDEN_TABS.indexOf(ui.tab), vecino = ORDEN_TABS[i + dir] || null;
    if (g.dir === dir && g.listo) return;
    g.dir = dir; g.vecino = vecino; g.listo = true; g.b = vecino ? rect(vecino) : null;
    if (!vecino || g.reducir) { vec.hidden = true; vec.innerHTML = ""; return; }
    vec.innerHTML = htmlVecina(vecino); vec.hidden = false; cargarMiniaturas(vec);
  };
  app.addEventListener("touchstart", function (e) {
    _gestoEje = null; g = null;
    if (e.touches.length !== 1) return;
    var t = e.touches[0]; if (fuera(e, t)) return;
    g = { x0: t.clientX, y0: t.clientY, eje: null, dx: 0, lx: t.clientX, lt: performance.now(), v: 0, dir: 0, reducir: reducir() };
  }, { passive: true });
  app.addEventListener("touchmove", function (e) {
    if (!g) return;
    var t = e.touches[0], dx = t.clientX - g.x0, dy = t.clientY - g.y0, ahora = performance.now();
    if (!g.eje) {
      if (Math.abs(dx) + Math.abs(dy) < 12) { if (Math.abs(dx) > Math.abs(dy) && e.cancelable) e.preventDefault(); return; }
      g.eje = Math.abs(dx) > 1.5 * Math.abs(dy) ? "h" : "v"; _gestoEje = g.eje;
      if (g.eje === "v") { g = null; return; }
      g.a = rect(ui.tab);
    }
    if (e.cancelable) e.preventDefault();
    var dt = Math.max(1, ahora - g.lt); g.v = 0.7 * ((t.clientX - g.lx) / dt) + 0.3 * g.v; g.lx = t.clientX; g.lt = ahora; g.dx = dx;
    if (dx === 0) return;
    prepararVecino(dx < 0 ? 1 : -1);
    if (g.reducir) return; /* sin seguimiento: al soltar, si el gesto es claro, cambia con un fundido */
    var off = g.vecino ? dx : dx / (1 + Math.abs(dx) / 60) ; /* en los extremos, muelle con resistencia */
    mover(off);
  }, { passive: false });
  var soltar = function () {
    if (!g || g.eje !== "h") { g = null; return; }
    var W = window.innerWidth, d = g, vale = d.vecino && (Math.abs(d.dx) > W * 0.35 || (Math.abs(d.v) > 0.4 && (d.v < 0) === (d.dx < 0)));
    g = d;
    if (d.reducir) {
      g = null; limpiar(); if (!vale) return;
      app.style.transition = "opacity 120ms linear"; app.style.opacity = "0";
      return setTimeout(function () { irA(d.vecino, null, { sinAnim: true }); app.style.opacity = ""; setTimeout(function () { app.style.transition = ""; }, 130); }, 120);
    }
    if (vale) {
      mover(d.dir > 0 ? -W : W, "var(--c-salida)");
      setTimeout(function () { g = null; ARENA.deslizada(d.dir > 0 ? -W : W); irA(d.vecino, null, { sinAnim: true }); limpiar(); }, 290);
    } else {
      mover(0, "var(--c-muelle)");
      setTimeout(function () { g = null; limpiar(); }, 290);
    }
  };
  app.addEventListener("touchend", soltar, { passive: true });
  app.addEventListener("touchcancel", function () { if (g && g.eje === "h") { g.dx = 0; g.v = 0; soltar(); } else g = null; }, { passive: true });
}

/* Ajustes ya no es una pestaña: se abre con la rueda dentada de Inicio y vuelve con «‹ Inicio» o deslizando a la derecha. */
function montarVolverAjustes() {
  var app = desplazador(), x0 = null, y0 = 0, t0 = 0, horiz = null;
  app.addEventListener("touchstart", function (e) {
    x0 = null; if (!puedeVolver() || $("#cine") || $("#cerrojo") || $("#visor") || $("#puerta") || (_rueda && _rueda.st.abierta) || e.touches.length !== 1 || !$("#hoja").hidden || !$("#flujo").hidden) return;
    var t = e.touches[0]; if (t.clientX < 20 || t.clientX > window.innerWidth - 20) return;
    if (ui.tab === "objetivos" && ui.subObj === "tablero" && (ui.editarTablero || e.target.closest(".item"))) return;
    if (e.target.closest("input, textarea, select, .chips, svg[role=img], .anillo, .tabbar, [data-desliza]")) return;
    x0 = t.clientX; y0 = t.clientY; t0 = performance.now(); horiz = null;
  }, { passive: true });
  app.addEventListener("touchmove", function (e) {
    if (x0 == null) return; var t = e.touches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (horiz == null && Math.abs(dx) + Math.abs(dy) >= 12) horiz = Math.abs(dx) > 1.5 * Math.abs(dy) && dx > 0;
    if (horiz === false) { x0 = null; return; }
    if (horiz) { if (e.cancelable) e.preventDefault(); $("#vista").style.transform = "translate3d(" + Math.max(0, dx) + "px,0,0)"; $("#cielo").style.transform = "translate3d(" + Math.max(0, dx) + "px,0,0)"; }
  }, { passive: false });
  app.addEventListener("touchend", function (e) {
    if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0, v = dx / Math.max(1, performance.now() - t0);
    var vale = horiz && (dx > window.innerWidth * 0.35 || v > 0.4); x0 = null;
    $("#vista").style.transform = ""; $("#cielo").style.transform = "";
    if (vale) volverPagina();
  }, { passive: true });
}

var TABS = [
  { id: "inicio", nombre: "Inicio", ic: "inicio" },
  { id: "patrimonio", nombre: "Patrimonio", ic: "patrimonio" },
  { id: "objetivos", nombre: "Objetivos", ic: "objetivos" },
  { id: "imagine", nombre: "Imagine", ic: "imagine" }
];
/* La barra: Inicio · Patrimonio · [+] · Objetivos · Imagine [C1]. */
var BARRA = ["inicio", "patrimonio", "+", "objetivos", "imagine"];
var VISTAS = {};
var ACC_EXTRA = {}; /* acciones que añaden los módulos de Objetivos, Imagine, Plan…; flujos.js las une a ACC */

/* 2.27 · Repintar solo lo que cambia. Si sigues en la misma pantalla, cada bloque que quedaría idéntico se deja como está
   (no parpadea ni vuelve a animarse); los demás se sustituyen. Un bloque con cualquier cosa tocada a mano se sustituye siempre. */
function ponerHTML(el, html, mismo) {
  var foco = document.activeElement; /* con un campo en uso, como siempre: quitarlo puede disparar su propio cambio */
  if (!mismo || !el.firstElementChild || (foco && foco !== el && el.contains(foco) && foco.matches("input, textarea, select"))) { el.innerHTML = html; return 0; }
  var t = document.createElement("template"); t.innerHTML = html; var nuevos = Array.prototype.slice.call(t.content.childNodes), quedan = 0;
  if (nuevos.some(function (n) { return n.nodeType !== 1; })) { el.innerHTML = html; return 0; }
  var firma = function (n) { return n.outerHTML.replace(/ data-ar="\d+"/g, ""); };
  var tocado = function (n) { return Array.prototype.some.call(n.querySelectorAll("input, textarea, select"), function (x) { return x.tagName === "SELECT" || (x.type === "checkbox" || x.type === "radio" ? x.checked !== x.defaultChecked : x.value !== x.defaultValue); }) || Array.prototype.some.call(n.querySelectorAll("*"), function (x) { return x.scrollLeft > 0; }); };
  var viejos = Array.prototype.slice.call(el.childNodes), fv = viejos.map(function (n) { return n.nodeType === 1 ? firma(n) : null; }), p = 0, usados = [];
  nuevos.forEach(function (n) {
    var f = firma(n); for (var k = p; k < viejos.length; k++) if (fv[k] === f) break;
    if (k < viejos.length && !tocado(viejos[k])) {
      var a = viejos[k].matches("[data-ar]") ? [viejos[k]] : viejos[k].querySelectorAll("[data-ar]"), b = n.matches("[data-ar]") ? [n] : n.querySelectorAll("[data-ar]"); /* la arena, con sus datos de ahora */
      Array.prototype.forEach.call(b, function (x, i) { a[i].dataset.ar = x.dataset.ar; }); usados.push(viejos[k]); p = k + 1; quedan++;
    } else usados.push(n);
  });
  viejos.forEach(function (n) { if (usados.indexOf(n) < 0) n.remove(); });
  usados.forEach(function (n, i) { if (el.childNodes[i] !== n) el.insertBefore(n, el.childNodes[i] || null); });
  return quedan;
}
function pintar(animar) {
  aplicarTema(); anotarLugar();
  var abierta = _rueda && _rueda.st.abierta;
  $("#tabbar").innerHTML = BARRA.map(function (id) {
    if (id === "+") return '<button type="button" class="mas' + (abierta ? " abierto" : "") + '" data-a="dime" aria-haspopup="dialog" aria-expanded="' + !!abierta + '" aria-label="' + (abierta ? "Cerrar" : "Apuntar") + '"><span class="mas-c">' + icono("mas", 26) + "</span></button>";
    var t = TABS.filter(function (x) { return x.id === id; })[0];
    return '<button type="button" data-a="tab:' + t.id + '" class="' + (ui.tab === t.id ? "on" : "") + '"' +
      (ui.tab === t.id ? ' aria-current="page"' : "") + ">" + icono(t.ic, 26) + "<span>" + t.nombre + "</span></button>";
  }).join("");
  var v = enRonda(function () { return VISTAS[ui.tab](); }), sitio = _lug.ahora && _lug.ahora.k, mismo = !animar && sitio === pintar.sitio; pintar.sitio = sitio;
  document.body.classList.toggle("con-lienzo", !!v.lienzo);
  document.body.classList.toggle("en-inicio", !!v.inicio); document.body.classList.toggle("en-pagina", !!paginaAbierta());
  /* Patrimonio: al desplazar, la cabecera se pliega a una barra compacta bajo la isla, con la cifra a 20 px */
  var pl = $("#plegada"); if (!pl) { pl = document.createElement("div"); pl.id = "plegada"; pl.setAttribute("aria-hidden", "true"); $("#app").insertBefore(pl, $("#tabbar")); desplazador().addEventListener("scroll", function () { document.body.classList.toggle("plegada", !!$("#plegada").dataset.on && desplazador().scrollTop > 150); }, { passive: true }); }
  pl.dataset.on = v.plegable ? "1" : "";
  if (v.plegable) { var ucP = estadoAlDia(S), tP = totales(S, ucP), mP = ui.hacienda && ucP ? tP.val - impuestoLatente(S, ucP).total - comisionSalida(S, ucP) : tP.val; pl.innerHTML = '<span class="k">Patrimonio</span><b class="num">' + eur(mP) + "</b>"; }
  document.body.classList.toggle("plegada", !!v.plegable && desplazador().scrollTop > 150);
  var f = franja();
  var cielo = $("#cielo");
  cielo.className = "cielo" + (v.cieloAlto ? " alto" : "");
  cielo.style.backgroundImage = "none";
  ponerHTML(cielo, v.cielo, mismo);
  var main = $("#vista");
  ponerHTML(main, v.html, mismo);
  if (animar) { main.classList.remove("entra"); void main.offsetWidth; main.classList.add("entra"); }
  if (v.despues) v.despues();
  cargarMiniaturas(main);
  ARENA.pintar(); botonArena();
}

/* Tacto: vibración real en Android. En iPhone no hay API: el único pulso es el de un interruptor nativo.
   Hasta iOS 26.4 bastaba con pulsarlo desde el código; desde iOS 26.5 solo vibra si es tu dedo el que lo toca.
   Por eso, en iPhone, los botones con motivo (pestañas, teclados, interruptores, botón principal) llevan
   encima un interruptor invisible: tu dedo lo toca, el móvil da el pulso y el toque pasa al botón de debajo. */
var _hap = null, PULSOS = { ligero: 8, medio: 14, exito: [12, 70, 18], error: [30, 60, 30], logro: [15, 50, 15, 50, 40] };
function vibrar(tipo) {
  if (!S || S.settings.vibracion === false) return;
  if (performance.now() - _hapTocado < 700) return; /* ya vibró con tu dedo */
  var pat = PULSOS[tipo] || 10;
  /* Android: sin un toque previo Chrome bloquea la vibración (y lo anota como error), así que ni se pide. */
  if (navigator.vibrate) { if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; try { if (navigator.vibrate(pat)) return; } catch (e) {} }
  if (!/iP(hone|od|ad)/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent))) return;
  if (!_hap) {
    _hap = document.createElement("label"); _hap.setAttribute("aria-hidden", "true");
    _hap.style.cssText = "position:fixed;left:-200px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none";
    _hap.innerHTML = '<input type="checkbox" switch tabindex="-1">'; document.body.appendChild(_hap);
  }
  var n = Array.isArray(pat) ? Math.ceil(pat.length / 2) : 1;
  _hap.click();
  for (var i = 1; i < n; i++) setTimeout(function () { _hap.click(); }, i * 110);
}
var _hapTocado = -1e9, HAP_SEL = ".teclado button, .interruptor, .seg2 button, #tabbar .mas, #rueda.fija .rueda-sec, .hap-exito, #hud .hud-btn, #hud .hud-op, #hud .hud-fila, #patio .pt-btn"; /* 2.4 · 3.5: solo toques con motivo */
var esIOSHap = (/iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent))) && "switch" in document.createElement("input");
function ponerHapticos() {
  if (!esIOSHap || !S || S.settings.vibracion === false) { document.querySelectorAll(".hap-sw").forEach(function (x) { x.remove(); }); return; }
  document.querySelectorAll(HAP_SEL).forEach(function (el) {
    var tiene = el.querySelector(":scope > .hap-sw");
    if (el.disabled) { if (tiene) tiene.remove(); return; }
    if (tiene) return;
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
    var i = document.createElement("input"); i.type = "checkbox"; i.setAttribute("switch", ""); i.className = "hap-sw";
    i.tabIndex = -1; i.setAttribute("aria-hidden", "true");
    el.appendChild(i);
  });
}
function vigilarHapticos() {
  if (!esIOSHap) return;
  /* El toque cae en el interruptor invisible: el móvil vibra, y el clic se entrega al botón de debajo (una sola vez). */
  window.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.classList || !t.classList.contains("hap-sw")) return;
    e.stopPropagation();
    if (e.isTrusted) _hapTocado = performance.now();
    var host = t.parentNode; if (host && host.click && !host.disabled) host.click();
  }, true);
  /* Sus eventos input/change no son escritura tuya: no deben marcar la hoja como «sin guardar» ni recalcular nada. */
  ["input", "change"].forEach(function (t) {
    window.addEventListener(t, function (e) { if (e.target && e.target.classList && e.target.classList.contains("hap-sw")) e.stopPropagation(); }, true);
  });
  var pend = false;
  new MutationObserver(function () { if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; ponerHapticos(); }); })
    .observe(document.body, { childList: true, subtree: true });
  ponerHapticos();
}
/* C13 · Al tocar una pestaña, la pastilla se desliza hasta ella, igual que con el dedo */
function pastillaViaja(de, a) {
  var bar = $("#tabbar"), q = function (t) { var b = bar.querySelector('[data-a="tab:' + t + '"]'); return b && { l: b.offsetLeft, t: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }; }, x = q(de), y = q(a); if (!x || !y || quieto()) return;
  setTimeout(function () { var p = document.createElement("i"); p.className = "pildora-movil"; p.style.cssText = "left:" + x.l + "px;top:" + x.t + "px;width:" + x.w + "px;height:" + x.h + "px"; bar.insertBefore(p, bar.firstChild); bar.classList.add("desliza"); void p.offsetWidth; p.style.transition = "transform .5s var(--c-muelle)"; p.style.transform = "translate3d(" + (y.l - x.l) + "px,0,0)"; setTimeout(function () { p.remove(); if (!bar.querySelector(".pildora-movil")) bar.classList.remove("desliza"); }, 470); }, 0);
}
function irA(tab, sub, op) {
  var antesTab = ui.tab, cambia = ui.tab !== tab, app = desplazador(), subAntes = ui.sub;
  if (tab === "patrimonio" && !sub) sub = "portada"; if (tab === "objetivos" && !(op && op.dentro)) ui.subObj = "portada"; if (tab === "imagine") ui.subIm = "portada"; if (tab === "ajustes") ui.aj = null; /* 2.21 · tocar la pestaña lleva a su portada */
  if (cambia && !paginaAbierta()) ui.scroll[ui.tab] = app.scrollTop; /* cada pestaña recuerda su scroll [3.3] */
  ui.tab = tab; if (sub) ui.sub = sub;
  if (cambia && !(op && op.sinAnim)) pastillaViaja(antesTab, tab);
  pintar(!(op && op.sinAnim));
  if (cambia && ui.tab === "patrimonio" && ui.sub !== "portada") app.scrollTop = 0; else if (cambia) app.scrollTop = ui.scroll[tab] || 0; else if (!sub || sub !== subAntes) app.scrollTop = 0;
}

/* ---------- Piezas reutilizables ---------- */

function bloque(titulo, dentro, derecha) {
  return '<section class="bloque"><header><h2>' + esc(titulo) + "</h2>" + (derecha || "") + "</header>" + dentro + "</section>";
}
function vacio(ic, titulo, texto, boton) {
  return '<div class="panel vacio"><div class="ilus">' + icono(ic, 34) + "</div><h3>" + esc(titulo) + "</h3><p>" + texto + "</p>" + (boton || "") + "</div>";
}
function identidadPos(p) {
  var t = tipoDe(S, p) || {};
  return insignia(p.icono || t.icono || "punto", p.forma || t.forma || "circulo", p.color || t.color || 0, 40);
}
/* objetivo (opcional): { idGrupo: % } del plan de reparto → un aro fino por fuera con el reparto al que quieres llegar. */
function anillo(grupos, dim, objetivo, uc, enlace) {
  var aro = "";
  if (objetivo) {
    var R2 = 72, L2 = 2 * Math.PI * R2, acc2 = 0, ids = grupos.map(function (g) { return g.grupo.id; });
    Object.keys(objetivo).forEach(function (k) { if (ids.indexOf(k) < 0 && objetivo[k] > 0) ids.push(k); });
    aro = ids.map(function (k) {
      var o = (objetivo[k] || 0) / 100, g = grupos.filter(function (x) { return x.grupo.id === k; })[0], fam = porId(S.familias, k);
      var color = g ? g.grupo.color : fam ? fam.color : 0, largo = Math.max(0, o * L2 - (o > 0 ? 2 : 0)), c = '<circle cx="74" cy="74" r="' + R2 + '" fill="none" stroke="' + (color ? "var(--c" + color + ")" : "var(--ink-3)") +
        '" stroke-width="3" stroke-linecap="round" opacity=".85" stroke-dasharray="' + largo.toFixed(2) + " " + L2.toFixed(2) + '" stroke-dashoffset="' + (-acc2).toFixed(2) + '"/>';
      acc2 += o * L2; return o > 0 ? c : "";
    }).join("");
  }
  /* Cada sector lleva dentro sus posiciones: es lo que sale al desmontarlo */
  var filas = dim && uc ? filasVisibles(S, uc).filter(function (r) { return r.val > 0; }).sort(function (a, b) { return b.val - a.val; }) : [];
  return repartoVivo("r-" + dim, grupos.map(function (g) {
    return { id: g.grupo.id, nombre: g.grupo.nombre, c: g.grupo.color ? g.grupo.color % 13 : 13, color: g.grupo.color ? "var(--c" + g.grupo.color + ")" : "var(--ink-3)", val: Math.max(0, g.val), pct: g.peso, obj: objetivo ? Math.round(objetivo[g.grupo.id] || 0) : null,
      ver: g.n > 1 ? "grupo:" + dim + ":" + g.grupo.id : "", hijos: filas.filter(function (r) { return claveGrupo(r.pos, dim) === g.grupo.id; }).map(function (r) { return { nombre: r.pos.name, val: r.val, ver: "verPos:" + r.pos.id }; }) };
  }), { aro: aro, uno: "grupo", varios: "grupos", pie: grupos.length ? (S.settings.gestoAro ? "" : '<p class="tiny rep-pista">Un toque abre un sector; dos, todos.</p>') + '<div class="rep-pie">' + (enlace || "") + "</div>" : "" });
}
/* 2.24 · Un gráfico de sectores que se desmonta con el dedo: el sector que tocas se aparta y enseña de qué está hecho.
   items: [{id, nombre, c (arena), color (css), val, pct, obj, ver, hijos: [{nombre, val, ver, c, sub}]}]. o: {aro, uno, varios, pie, hoja} */
var _repartos = {};
function mesaBoton() { return '<button type="button" class="hud-abre" data-a="mesa" aria-label="Ver tu dinero, por piezas, a pantalla completa">' + icono("expandir", 18) + "</button>"; }
function repartoVivo(clave, items, o) {
  _repartos[clave] = { items: items, o: o }; ui.desm = ui.desm || {};
  var ab = ui.desm[clave], iA = -1, todo = ab === "*"; items.forEach(function (x, k) { if (x.id === ab) iA = k; }); var x = items[iA], partes = [], atr = o.hoja ? "data-h" : "data-a";
  items.forEach(function (g, k) { var H = (todo || k === iA) && g.hijos.length ? g.hijos : null; if (H) H.forEach(function (h, j) { partes.push([h.c == null ? g.c : h.c, Math.max(0, h.val), k, h.c == null && j % 2 ? .62 : 1]); }); else partes.push([g.c, g.val, k, g.al || 1]); });
  var abre = todo ? -1 : iA < 0 ? null : iA, puede = items.some(function (g) { return g.hijos.length; });
  var hijos = function (g) {
    return '<ul class="ley-hijos">' + g.hijos.map(function (h, j) {
      var d = '<i class="pt" style="background:' + (h.color || g.color) + (h.c == null && j % 2 ? ";opacity:.62" : "") + '"></i><span class="n">' + esc(h.nombre) + '<small class="num">' + (h.texto || eur(h.val)) + '</small></span><span class="num">' + (h.pct || pct(g.val ? h.val / g.val * 100 : 0)) + "</span>";
      return "<li>" + (h.ver ? '<button type="button" ' + atr + '="' + esc(h.ver) + '">' + d + "</button>" : "<span>" + d + "</span>") + "</li>"; }).join("") + (g.ver && !todo ? '<li><button type="button" class="ley-ver" ' + atr + '="' + esc(g.ver) + '">' + (g.verTxt || "Ver a fondo") + icono("adelante", 14) + "</button></li>" : "") + "</ul>";
  };
  var leyenda = items.map(function (g, k) {
    var es = todo || k === iA, cuerpo = '<i class="pt" style="background:' + g.color + (g.al < 1 ? ";opacity:" + g.al : "") + '"></i><span class="n">' + esc(g.nombre) + '</span><span class="num">' + pct(g.pct) + (g.obj != null ? '<small class="obj-pct"> → ' + g.obj + " %</small>" : "") + "</span>";
    return '<div class="ley-fila' + (es ? " abierta" : "") + (abre != null && !es ? " lejos" : "") + '">' + (g.hijos.length ? '<button type="button" data-des="' + esc(clave + "|" + g.id) + '" aria-expanded="' + es + '" aria-label="' + esc(g.nombre) + ", " + pct(g.pct) + (es ? ". Volver a montar" : ". Desmontar") + '">' + cuerpo + '<span class="entrar" aria-hidden="true">' + icono("adelante", 14) + "</span></button>" : '<span class="ley-n">' + cuerpo + '<span class="entrar vacio-e"></span></span>') + "</div>" + (es && g.hijos.length ? hijos(g) : "");
  }).join("");
  var grande = abre != null || items.some(function (g) { return g.nombre.length > 18; });
  return '<div class="rep-vivo' + (grande ? " grande" : "") + '" data-rep="' + esc(clave) + '"><div class="reparto"><div class="anillo' + (puede ? " toca" : "") + '">' + (items.length ? arena("aro", { partes: partes, sep: o.hoja ? 1 : undefined, abre: abre == null ? undefined : abre, sel: iA < 0 || iA > 10 ? null : iA }, { k: "aro" + (o.hoja ? "-" + clave : ""), principal: true, clase: "ar-anillo" }) : "") + '<svg width="148" height="148" viewBox="0 0 148 148" aria-hidden="true">' + (o.aro || "") + "</svg>" +
    '<div class="centro"><div>' + (x ? '<b class="num">' + pct(x.pct) + "</b><span>" + esc(x.nombre) + '</span><small class="num">' + eur(x.val) + "</small>" : '<b class="num">' + items.length + "</b>" + (items.length === 1 ? o.uno : o.varios)) + "</div></div></div>" +
    '<div class="leyenda">' + leyenda + "</div></div>" + (o.pie || "") + "</div>";
}
/* Desmontar y volver a montar, sin repintar lo demás: la arena va de una forma a la otra */
function desmontar(clave, id) {
  var r = _repartos[clave], el = document.querySelector('[data-rep="' + clave + '"]'); if (!r || !el) return; ui.desm = ui.desm || {}; var ahora = ui.desm[clave];
  var nuevo = id === "*" ? (ahora == null ? "*" : null) : ahora === id ? null : id; if (nuevo && nuevo !== "*" && !r.items.some(function (x) { return x.id === nuevo && x.hijos.length; })) return;
  if (nuevo == null) delete ui.desm[clave]; else ui.desm[clave] = nuevo;
  var foco = document.activeElement && el.contains(document.activeElement) && document.activeElement.dataset.des, caja = document.createElement("div"); caja.innerHTML = repartoVivo(clave, r.items, r.o); var nu = caja.firstChild, r0 = el.querySelector(".anillo").getBoundingClientRect(), r1; nu.classList.add("cambia"); el.replaceWith(nu); r1 = nu.querySelector(".anillo").getBoundingClientRect();
  if (!quieto() && Math.abs(r0.width - r1.width) > 4) { var de = "translate(" + (r0.left + r0.width / 2 - r1.left - r1.width / 2) + "px," + (r0.top + r0.height / 2 - r1.top - r1.height / 2) + "px) scale(" + r0.width / r1.width + ")", op = { duration: 560, easing: "cubic-bezier(.3,.9,.25,1)" }; [nu.querySelector(".anillo svg"), nu.querySelector(".centro")].forEach(function (x) { if (x.animate) x.animate([{ transform: de }, { transform: "none" }], op); }); nu.querySelector(".leyenda").animate([{ opacity: 0, transform: "translateY(-10px)" }, { opacity: 1, transform: "none" }], { duration: 360, delay: 90, fill: "backwards", easing: "cubic-bezier(.3,.9,.25,1)" }); }
  if (foco) Array.prototype.some.call(nu.querySelectorAll("[data-des]"), function (b) { if (b.dataset.des === foco) { b.focus({ preventScroll: true }); return true; } });
  vibrar("toque"); ARENA.pintar();
  /* Si el aro se queda por encima de lo que ves, baja hasta él */
  if (nuevo) requestAnimationFrame(function () { if (nu.getBoundingClientRect().top < 60) nu.scrollIntoView({ block: "start", behavior: quieto() ? "auto" : "smooth" }); });
}
/* 2.25 · Cómo se ve en grande el gráfico que tienes bajo el dedo: la mesa, si es un reparto; la línea, si es una evolución */
function enGrande(t) { if (!t || !t.closest || (typeof HUD !== "undefined" && HUD)) return null; if (t.closest(".reparto") && t.closest(".anillo.toca") && !t.closest("#hoja")) return function () { abrirMesa(); }; var z = t.closest(".lab-tiempo"), l = t.closest(".graf-mix[data-hudabre], .mini-tend[data-hudabre]"); if (z) return function () { abrirComparar({ modo: "peso", dim: z.dataset.hudcmp.slice(5) }, z); }; return l ? function () { hudAbrirDesde(l.dataset.hudabre, l); } : null; }
/* Gestos del aro: un toque, ese sector; dos, todos (o montarlo); mantener pulsado, la mesa. Con teclado o lector, las filas hacen lo mismo. */
if (typeof document !== "undefined") (function () {
  var ult = null, espera = 0, p0 = null, tragar = 0, quita = function () { clearTimeout(espera); p0 = null; };
  document.addEventListener("click", function (e) {
    if (!e.target.closest) return; if (e.timeStamp < tragar && e.target.closest(".graf-mix, .mini-tend, .lab-tiempo")) { tragar = 0; e.preventDefault(); e.stopImmediatePropagation(); return; } var rep = e.target.closest(".rep-vivo"), clave = rep && rep.dataset.rep, r = rep && _repartos[clave], an = e.target.closest(".anillo.toca"), b = e.target.closest("[data-des]"), ab = (ui.desm || {})[clave]; if (!r) return;
    if (e.timeStamp < tragar) { tragar = 0; e.preventDefault(); e.stopImmediatePropagation(); return; }
    /* El segundo toque manda, caiga donde caiga dentro del gráfico: el aro ya puede haber crecido */
    if (ult && ult.clave === clave && e.timeStamp - ult.t < 340 && Math.hypot(e.clientX - ult.x, e.clientY - ult.y) < 40) {
      e.preventDefault(); e.stopImmediatePropagation(); var nuevo = ult.antes == null ? "*" : null; ult = null; if (ab !== nuevo) { ui.desm = ui.desm || {}; if (ab != null) delete ui.desm[clave]; if (nuevo) desmontar(clave, "*"); else { ui.desm[clave] = "*"; desmontar(clave, "*"); } }
      if (!S.settings.gestoAro) { S.settings.gestoAro = true; guardar(); } return; }
    if (b) { var p = b.dataset.des.split("|"); return desmontar(p[0], p.slice(1).join("|")); }
    if (!an) return; ult = { clave: clave, t: e.timeStamp, x: e.clientX, y: e.clientY, antes: ab };
    var q = an.getBoundingClientRect(), dx = e.clientX - q.left - q.width / 2, dy = e.clientY - q.top - q.height / 2, d = Math.hypot(dx, dy) / (q.width / 2);
    if (d < .55 || d > 1.2) { if (ab != null) desmontar(clave, "*"); return; }
    var f = ((Math.atan2(dy, dx) + Math.PI / 2) / (Math.PI * 2) + 1) % 1, t = r.items.reduce(function (a, x) { return a + x.val; }, 0) || 1, ac = 0; r.items.some(function (x) { ac += x.val / t; if (f < ac) { desmontar(clave, x.id); return true; } });
  }, true);
  document.addEventListener("pointerdown", function (e) { quita(); var g = !e.button && enGrande(e.target); if (!g) return; p0 = [e.clientX, e.clientY]; espera = setTimeout(function () { p0 = null; tragar = performance.now() + 1200; vibrar("toque"); g(); }, 480); }, { passive: true });
  document.addEventListener("pointermove", function (e) { if (p0 && Math.hypot(e.clientX - p0[0], e.clientY - p0[1]) > 9) quita(); }, { passive: true });
  ["pointerup", "pointercancel", "scroll"].forEach(function (t) { document.addEventListener(t, quita, { passive: true, capture: true }); });
  document.addEventListener("contextmenu", function (e) { if (e.target.closest && e.target.closest(".anillo.toca, .graf-mix[data-hudabre], .mini-tend")) e.preventDefault(); });
})();
/* Línea de evolución: patrimonio y, debajo, lo aportado. rango: 6M, YTD, 1A, 5A o Todo. */
var RANGOS_EV = [["6M", "6M"], ["YTD", "YTD"], ["1A", "1A"], ["5A", "5A"], ["todo", "Todo"]];
function cortesEnRango(rango) {
  var cs = cortesOrdenados(S); if (!rango || rango === "todo" || cs.length < 2) return cs;
  var d = fechaDe(hoyISO());
  if (rango === "YTD") d = new Date(d.getFullYear(), 0, 1); else d.setMonth(d.getMonth() - ({ "6M": 6, "1A": 12, "5A": 60 }[rango] || 0));
  var desde = hoyISO(d), dentro = cs.filter(function (c) { return c.date >= desde; });
  var antes = cs.filter(function (c) { return c.date < desde; }).pop();
  if (antes) dentro.unshift(antes); /* el punto de partida es el último corte antes del tramo */
  return dentro.length >= 2 ? dentro : cs.slice(-2);
}
/* 2.23 · Qué parte de una línea es nueva: 0, nada; 1, toda; 2, solo el último tramo */
function lineaNueva(clave, pts) {
  var a = vistoAntes("lin:" + clave), ult = pts[pts.length - 1], f = { o: S.createdAt, i: pts[0].d, u: ult.d, v: ult.v };
  if (a && a.o === f.o && a.i === f.i && a.u === f.u && a.v === f.v) return 0;
  anotarVisto("lin:" + clave, f); if (quieto()) return 0;
  return a && a.o === f.o && a.i === f.i && pts.length > 2 ? 2 : 1;
}
/* La línea sólida de un gráfico mixto. P: [[x, y], …] en las medidas del svg */
function trazoSolido(P, nueva, cls) {
  var d = function (L) { return L.map(function (p, k) { return (k ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(""); }, a = '<path class="' + (cls || "lin-vale"), m = P.length;
  if (nueva === 2 && m > 2) return a + '" d="' + d(P.slice(0, m - 1)) + '"/>' + a + ' traza-linea" pathLength="1" d="' + d(P.slice(m - 2)) + '"/>';
  return a + (nueva === 1 ? " traza-linea" : "") + '"' + (nueva === 1 ? ' pathLength="1"' : "") + ' d="' + d(P) + '"/>';
}
/* Arena y encima, sólidas, la línea de lo que vale, la de lo aportado y el punto de hoy */
function graficoMixto(pts, W, H, x, y, clave, aria, k, marcas) {
  var P = pts.map(function (p, k) { return [x(k), y(p.v), y(p.i)]; }), ult = P[P.length - 1], nueva = lineaNueva(clave, pts);
  return arena("capas", { p: P.map(function (q) { return [q[0] / W, q[1] / H, q[2] / H]; }), vibra: 1 }, { k: k || "linea", principal: !k, clase: "ar-todo" }) +
    '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="' + aria + '"><path class="lin-puso" d="' + P.map(function (q, k) { return (k ? "L" : "M") + q[0].toFixed(1) + " " + q[2].toFixed(1); }).join("") + '"/>' + trazoSolido(P, nueva) + "</svg>" +
    '<i class="lin-punto' + (nueva ? " llega" : "") + '" style="left:' + (ult[0] / W * 100).toFixed(2) + "%;top:" + (ult[1] / H * 100).toFixed(2) + '%"></i>' + (marcas ? marcasAporte(pts, W, x) : "");
}
/* 2.28 · Abajo, una barra por cada foto: lo que metiste desde la anterior (o sacaste, en ámbar) */
function marcasAporte(pts, W, x) {
  var d = pts.map(function (p, k) { return k ? p.i - pts[k - 1].i : 0; }), mx = Math.max.apply(null, d.map(Math.abs)); if (mx < 100) return "";
  return '<span class="ap-marcas" aria-hidden="true">' + d.map(function (v, k) { return Math.abs(v) < 100 ? "" : '<i class="' + (v < 0 ? "sale" : "") + '" style="left:' + (x(k) / W * 100).toFixed(2) + "%;height:" + Math.max(2, Math.abs(v) / mx * 18).toFixed(1) + 'px"></i>'; }).join("") + "</span>";
}
var LEY_LINEA = '<span>— vale · ··· aportado · <i class="ley-ap"></i> metes</span>';
/* 2.25 · La evolución de un grupo o una posición: el mismo dibujo que la del patrimonio */
function graficoPeque(pts, clave, abre, aria) {
  var W = 320, H = 100, mx = Math.max.apply(null, pts.map(function (q) { return Math.max(q.v, q.i); })), mn = Math.min.apply(null, pts.map(function (q) { return Math.min(q.v, q.i); })); if (mx === mn) { mx++; mn--; } mn = Math.max(0, mn - (mx - mn) * .45);
  return '<div class="graf-mix"' + (abre ? ' data-hudabre="' + esc(abre) + '" role="button" tabindex="0" aria-label="' + esc(aria) + ', a pantalla completa"' : "") + ' style="height:' + H + 'px">' + graficoMixto(pts, W, H, function (k) { return 4 + k / (pts.length - 1) * (W - 8); }, function (v) { return 6 + (1 - (v - mn) / (mx - mn)) * (H - 12); }, clave, esc(aria), "linea-p", true) + "</div>" +
    '<div class="tiny" style="display:flex;justify-content:space-between;margin-top:6px"><span>' + mesAnio(pts[0].d) + "</span>" + LEY_LINEA + "<span>" + mesAnio(pts[pts.length - 1].d) + "</span></div>";
}
function evolucion(alto, rango) {
  var cs = cortesEnRango(rango);
  if (cs.length < 2) return "";
  /* La línea de lo aportado acumula lo que entró de tu bolsillo: una venta con ganancia no la sube. */
  var acum = 0;
  var pts = cs.map(function (c, k) { var t = totales(S, c); acum = k ? acum + cambioEntre(S, cs[k - 1], c).tuyo : t.inv; return { d: c.date, v: t.val, i: acum }; });
  var W = 320, H = alto || 90, max = Math.max.apply(null, pts.map(function (p) { return Math.max(p.v, p.i); })), min = Math.min.apply(null, pts.map(function (p) { return Math.min(p.v, p.i); }));
  if (max === min) { max += 1; min -= 1; } min = Math.max(0, min - (max - min) * .45); /* debajo, sitio para lo que es tuyo */
  var x = function (k) { return 4 + k / (pts.length - 1) * (W - 8); };
  var y = function (v) { return 6 + (1 - (v - min) / (max - min)) * (H - 12); };
  return '<div class="graf-mix" data-hudabre="total" role="button" tabindex="0" aria-label="Ver la evolución a pantalla completa" style="height:' + H + 'px">' + graficoMixto(pts, W, H, x, y, "evo:" + (rango || "todo"), "Evolución del patrimonio", null, true) + "</div>" +
    '<div class="tiny" style="display:flex;justify-content:space-between;margin-top:6px"><span>' + mesAnio(pts[0].d) + "</span>" + LEY_LINEA + "<span>" + mesAnio(pts[pts.length - 1].d) + "</span></div>";
}
function cambioRango(rango) {
  var cs = cortesEnRango(rango); if (cs.length < 2) return null;
  var ch = cambioEntre(S, cs[0], cs[cs.length - 1]);
  return { total: ch.total, tuyo: ch.tuyo, mercado: ch.mercado };
}
function bloqueEvolucion(alto, clave) {
  var r = ui[clave] || "1A", ev = evolucion(alto, r); if (!ev) return "";
  var c = cambioRango(r);
  return bloque("Evolución", '<div class="panel pad"><p class="conclusion">' + fraseEvolucion(c) + '</p><button type="button" class="ev-cab" data-a="desglose:rango:' + clave + '" aria-label="Ver de dónde sale el cambio"><b class="num ' + sgn(c.total) + '">' + eurS(c.total) + '</b><small>' + eurS(c.tuyo) + " tuyos · " + eurS(c.mercado) + " del mercado</small></button>" +
    '<div class="chips mini">' + RANGOS_EV.map(function (x) { return '<button class="chip ' + (r === x[0] ? "on" : "") + '" data-a="rango:' + clave + ":" + x[0] + '">' + x[1] + "</button>"; }).join("") + "</div>" + ev + "</div>", hudBoton("total", "la evolución del patrimonio"));
}

/* ---------- Inicio ---------- */

VISTAS.inicio = function () {
  /* 2.4 · 6.1 [A1, M1, M2]: «¿cómo voy?» en 5 segundos. Arriba, sobre la foto limpia: fecha, saludo, la cifra,
     el cambio desde la foto del mes anterior y la tendencia de 12 meses. Debajo, en la lente: lo que toca, en foco y la racha.
     Las tarjetas de cifras, el reparto, la evolución y los movimientos viven en Patrimonio. */
  var f = franja(), uc = estadoAlDia(S), t = totales(S, uc), cs = cortesOrdenados(S);
  var nombre = S.settings.nombre ? ", " + esc(S.settings.nombre) : "";
  var hd = fechaDe(hoyISO()), DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  var fechaTxt = DIAS[hd.getDay()].charAt(0).toUpperCase() + DIAS[hd.getDay()].slice(1) + ", " + hd.getDate() + " de " + MESES[hd.getMonth()];
  /* Cambio: contra la foto más reciente anterior al día 1 del mes actual («desde la foto de octubre»). */
  var dia1 = hoyISO().slice(0, 8) + "01", ref = cs.filter(function (c) { return c.date < dia1; }).pop() || null, cambio = "";
  if (uc && ref) {
    var ch = cambioEntre(S, ref, uc);
    /* 2.27 · Una sola cifra de cambio. Las partes solo salen cuando hay dos; si todo es de un lado, se dice con palabras. */
    var dosPartes = ch.tuyo && ch.mercado, unLado = !ch.total || dosPartes ? "" : ch.mercado ? ", del mercado" : ", dinero tuyo";
    cambio = '<button type="button" class="frase ini-cambio" data-a="queCambio:foto" aria-label="Qué ha cambiado desde la foto de ' + MESES[fechaDe(ref.date).getMonth()] + '"><span><b class="num ' + sgn(ch.total) + '">' + eurS(ch.total) + "</b> desde la foto de " + MESES[fechaDe(ref.date).getMonth()] + unLado + " ›</span>" +
      (dosPartes ? '<span class="ini-partes"><span><i class="pt-tuyo"></i><span class="num">' + eurS(ch.tuyo) + '</span> tuyos</span> · <span><i class="pt-mercado"></i><span class="num">' + eurS(ch.mercado) + "</span> del mercado</span></span>" : "") + "</button>";
  } else if (!uc) cambio = '<div class="frase">' + (S.posiciones.length ? "Aún no has apuntado lo que vale cada cosa." : "Empieza añadiendo lo primero que tienes.") + "</div>";
  else cambio = '<div class="frase">Tu primera foto. A partir de la siguiente verás cómo cambia.</div>';
  var cp = uc ? copilotoInicio() : null, visto = cp ? cifraAlAbrir(cp) : t.val, tareas = tareasInicio();
  var estado = S.posiciones.length && uc && !tareas.length ? '<div class="cp-estado"><i class="' + (tareas.length ? "hay" : "") + '"></i>Todo al día</div>' : "";
  var cielo = '<button type="button" class="ir-ajustes" data-a="tab:ajustes" aria-label="Ajustes' + (hayNovedades() ? ", hay novedades" : "") + '">' + icono("rueda", 22) + (hayNovedades() ? '<i class="punto-nuevo"></i>' : "") + '</button><div class="saludo"><span>' + fechaTxt + '</span></div><div class="hola">' + f.saludo + nombre + "</div>" + estado +
    '<div class="ini-cifra"><div class="k">Tu patrimonio hoy</div>' +
    (uc ? '<button type="button" class="cifra-grande" id="cifra" data-valor="' + t.val + '" data-a="desglose:patrimonio" aria-label="Tu patrimonio hoy, ' + esc(eur(t.val, 2).replace("€", "euros")) + '. Ver de dónde sale">' + cifraONada(cifraPartida(visto)) + "</button>"
      : '<div class="cifra-grande" id="cifra" data-valor="' + t.val + '">' + cifraPartida(t.val) + "</div>") + chipIncognito() + cambio + (cp ? '<div class="ini-chips">' + chipTuyo(uc, t) + lineaPrecios() + "</div>" : "") + "</div>" + miniTendencia();

  /* «Nuevo» solo aparece si cuenta algo distinto de la línea de arriba: varias causas u otra cifra */
  var html = cp && !(uc && ref && cp.partes.length === 1 && cp.r.total === ch.total && !cp.r.movidos) ? tarjetaNuevo(cp) : "";
  if (tareas.length) {
    /* 2.27 · Una sola tarjeta para todo lo pendiente: se desliza de una tarea a la siguiente. «Todo seguido» las recorre de una en una. */
    html += '<section class="lo-que-toca" aria-label="Lo que toca"><header class="lqt-cab"><span class="k">Lo que toca</span>' + (tareas.length > 1 ? '<button type="button" class="textlink" data-a="alDia" aria-label="Ponme al día, ' + tareas.length + ' cosas seguidas">Las ' + tareas.length + " seguidas ›</button>" : "") + '</header><div class="lqt-pista" data-desliza tabindex="-1">' +
      tareas.map(function (x, k) {
        return '<div class="lqt-una" role="group" aria-label="' + (k + 1) + " de " + tareas.length + '"><div class="lqt-fila"><span class="dot">' + icono(iconoTarea(x), 20) + '</span><span class="txt"><b>' + esc(x.texto) + "</b>" + (x.sub ? "<small>" + esc(x.sub) + "</small>" : "") + "</span></div>" +
          (x.tipo === "aportacion" ? botonesAportacion(x.plId, "data-a") : x.tipo === "cargo" ? botonesCargo(x.posId, "data-a") :
          '<button type="button" class="btn prim ancho" data-a="' + x.accion + '">' + esc(x.boton || "Ver") + "</button>") + "</div>";
      }).join("") + "</div>" + (tareas.length > 1 ? '<div class="lqt-puntos">' + tareas.map(function (x, k) { return '<button type="button" data-lqt="' + k + '" aria-label="Tarea ' + (k + 1) + ' de ' + tareas.length + '"' + (k ? "" : ' class="on"') + "><i></i></button>"; }).join("") + "</div>" : "") + "</section>";
  }
  html += filaCopiloto();
  if (!tareas.some(function (x) { return x.accion === "corte"; })) html += loQueNoSe(uc); /* si toca la foto, ya lo arregla ella */
  var foco = objetivosEnFoco(3);
  if (foco.length) html += bloque("En foco", '<div class="panel lista">' + foco.map(function (o) {
    var tx = textosObjetivo(o), c = colorObj(o), frac = o.clase === "vida" && !o.repite && tx.p.meta;
    return '<button type="button" class="fila" data-a="verObj:' + o.id + '"><span class="emo-fila" style="background:' + rgba(c, 0.18) + '">' + esc(o.emoji || "🎯") + '</span><span class="txt"><strong>' + esc(tituloVisible(o.titulo)) + "</strong><small>" + esc(tx.sub.replace(/^faltan/, "te faltan")) + masCerca(o, cp) + "</small></span>" +
      '<span class="der"><span class="num">' + (frac ? tx.p.actual + "/" + tx.p.meta : tx.pct + " %") + '</span><span class="barra fina"><i style="width:' + tx.pct + "%;background:" + c + '"></i></span></span></button>';
  }).join("") + "</div>" + focoMesHTML(objetivosEnFoco(50)), '<button class="textlink" data-a="tab:objetivos">Objetivos</button>');
  html += bloqueProximoMes();
  if (uc) { var r = racha(S); if (r >= 2) html += '<p class="racha ini-racha">' + icono("racha", 16) + '<span><b class="num">' + r + "</b> meses seguidos con tu foto</span></p>"; }
  if (!S.posiciones.length) html += vacioInicio();
  return { cielo: cielo, cieloAlto: false, inicio: true, html: html, despues: function () { montarPista(); if (cp) copilotoMover(cp); } };
};
/* C1 · Lo que sería tuyo si lo vendieras todo hoy, siempre junto a la cifra */
function chipTuyo(uc, t) { var neto = t.val - impuestoLatente(S, uc).total - comisionSalida(S, uc); return neto === t.val ? "" : '<button type="button" class="chip chip-tuyo" data-a="desglose:hacienda" aria-label="Tuyo si vendieras hoy, ' + esc(eur(neto)) + '. Ver de dónde sale">tuyo <b class="num">' + eur(neto) + "</b></button>"; }
/* Los puntos siguen al dedo; tocarlos lleva a esa tarea */
function montarPista() {
  var p = $(".lqt-pista"); if (!p || p._puesta) return; p._puesta = true; var pts = document.querySelectorAll(".lqt-puntos button"), k0 = Math.min(ui.lqt || 0, p.children.length - 1);
  var marca = function (k) { ui.lqt = k; Array.prototype.forEach.call(pts, function (b, i) { b.classList.toggle("on", i === k); }); Array.prototype.forEach.call(p.children, function (c, i) { c.inert = i !== k; }); };
  if (k0) p.scrollLeft = p.children[k0].offsetLeft - p.children[0].offsetLeft; marca(k0);
  p.addEventListener("scroll", function () { var k = Math.round(p.scrollLeft / (p.clientWidth || 1)); if (k !== ui.lqt) marca(Math.max(0, Math.min(k, p.children.length - 1))); }, { passive: true });
  Array.prototype.forEach.call(pts, function (b, i) { b.onclick = function () { p.scrollTo({ left: p.children[i].offsetLeft - p.children[0].offsetLeft, behavior: quieto() ? "auto" : "smooth" }); if (quieto()) marca(i); }; });
}
/* Minigráfico de 12 meses: «vale» continua, «pusiste» punteada y, entre ambas, lo del mercado al 16 %. */
function tareasInicio() {
  var l = loProximo(S), tp = tareaPlan(), ta = tareaTuAnio(), mr = motivoPorRevisar(S);
  if (tp && !l.some(function (x) { return x.tipo === "aportacion"; })) { tp.prio = 25; l.push(tp); }
  if (ta) { ta.prio = 15; l.push(ta); }
  var tr = tareaRenta(); if (tr) l.push(tr); var rp = tareaReparto(); if (rp) l.push(rp);
  if (mr) l.push({ id: "motivo", prio: 90, texto: "¿Sigue valiendo tu motivo para " + mr.pos.name + "?", sub: "«" + mr.pos.motivo.slice(0, 60) + (mr.pos.motivo.length > 60 ? "…" : "") + "»", accion: "motivo:" + mr.pos.id });
  return ordenarProximo(l);
}
function iconoTarea(x) { return { cargoSi: "moneda", nuevaPos: "mas", corte: "fotoMes", copia: "compartir", monedas: "moneda", plan: "grafica", verReparto: "grafica", planMes: "grafica", tuAnio: "estrella", borradorRenta: "moneda", motivo: "corazon", verObj: "diana", apoSi: "repetir", partidas: "editar", verPos: "aviso", tab: "aviso" }[x.accion.split(":")[0]] || "punto"; }
/* C5 · Cuánto te ha acercado a tu meta lo que ha cambiado desde tu última visita (solo si la meta mide todo tu patrimonio) */
function masCerca(o, cp) { var d = cp && o.clase !== "vida" && !o.repite && (o.fuente || {}).tipo === "total" && o.cuenta !== "aportado" ? cp.r.total : 0; return d > 0 ? " · " + eur(d) + " más cerca" : ""; }
function filaTarea(x, attr) {
  return '<button type="button" class="tarea" ' + attr + '="' + x.accion + '"><span class="dot">' + icono(iconoTarea(x), 18) + "</span><span><b>" + esc(x.texto) + "</b>" + (x.sub ? "<small>" + esc(x.sub) + "</small>" : "") + "</span>" + icono("adelante", 18, "chev") + "</button>";
}
function botonesAportacion(plId, attr) {
  return '<div class="apo-botones"><button type="button" class="btn prim" ' + attr + '="apoOk:' + plId + '">Sí, hecha</button><button type="button" class="btn" ' + attr + '="apoOtra:' + plId + '">Otra cantidad</button><button type="button" class="btn" ' + attr + '="apoNo:' + plId + '">No este mes</button></div>';
}
/* 2.13 · La comisión periódica (custodia, mantenimiento) se apunta con un toque. */
function botonesCargo(posId, attr) {
  return '<div class="apo-botones"><button type="button" class="btn prim" ' + attr + '="cargoOk:' + posId + '">Sí, apuntarla</button><button type="button" class="btn" ' + attr + '="cargoOtra:' + posId + '">Otra cantidad</button><button type="button" class="btn" ' + attr + '="cargoNo:' + posId + '">No me la cobraron</button></div>';
}
/* Ejecuta la acción de una tarea desde una hoja. */
function irTarea(accion) { var p = accion.split(":"), fn = ACC[p[0]]; cerrarHoja(); if (fn) setTimeout(function () { fn(p.slice(1).join(":")); }, 260); }
function hojaProximo() {
  var l = tareasInicio();
  abrirHoja("Lo próximo", '<div class="panel lista proximo">' + l.map(function (x) { return filaTarea(x, "data-h"); }).join("") + "</div>", { alAccion: irTarea });
}
function miniTendencia() {
  var cs = cortesEnRango("1A"); if (cs.length < 2) return "";
  var acum = 0, pts = cs.map(function (c, k) { var tt = totales(S, c); acum = k ? acum + cambioEntre(S, cs[k - 1], c).tuyo : tt.inv; return { v: tt.val, i: acum, d: c.date }; });
  var hoyE = estadoAlDia(S); if (hoyE && hoyE.provisional) { var th = totales(S, hoyE); pts.push({ d: hoyE.date, v: th.val, i: acum + cambioEntre(S, cs[cs.length - 1], hoyE).tuyo }); }
  var W = 350, H = 76, max = -Infinity, min = Infinity;
  pts.forEach(function (p) { max = Math.max(max, p.v, p.i); min = Math.min(min, p.v, p.i); });
  if (max === min) { max += 1; min -= 1; } min = Math.max(0, min - (max - min) * .3);
  var x = function (k) { return 3 + k / (pts.length - 1) * (W - 14); }, y = function (v) { return 8 + (1 - (v - min) / (max - min)) * (H - 24); };
  var dif = pts[pts.length - 1].v - pts[0].v, meses = Math.round((fechaDe(hoyISO()) - fechaDe(cs[0].date)) / 2.63e9);
  return '<div class="mini-tend" role="button" tabindex="0" data-hudabre="total" aria-label="Ver tu patrimonio a pantalla completa"><div class="tend-dib">' + graficoMixto(pts, W, H, x, y, "tend", "Tendencia de 12 meses: lo que vale y lo aportado") + "</div>" +
    '<div class="mini-txt"><b class="num ' + sgn(dif) + '">' + eurS(dif) + "</b><small>" + (meses >= 11 ? "en un año" : "desde " + mesAnio(cs[0].date)) + "</small></div></div>";
}
/* Cifra con los céntimos más pequeños: 109.360,42 € */
/* 2.9.2 · Con el modo incógnito, un botón bajo la cifra para verlas (pide Face ID una vez) */
function chipIncognito() { return incognito() ? '<button type="button" class="chip chip-incog" data-a="verCifras">' + icono("ojo", 16) + "Incógnito · Ver cifras</button>" : ""; }
function cifraPartida(c) {
  var s = eur(c, 2), m = s.match(/^(.*?)(,\d{2})(\s?\S+)$/);
  return m ? m[1] + '<span class="dec">' + m[2] + '</span><span class="mon">' + m[3] + "</span>" : s;
}
function objetivosEnFoco(n) {
  return S.objetivos.filter(function (o) { return (!o.logrado || o.repite) && !o.pausa; }).map(function (o) {
    var p = progresoObjetivo(S, o), l = p.limite ? Date.parse(p.limite) : 9e15;
    return { o: o, k: (o.repite ? 1 : 0) * 1e17 + l - p.pct * 1e8 };
  }).sort(function (a, b) { return a.k - b.k; }).slice(0, n).map(function (x) { return x.o; });
}
function vacioInicio() {
  return '<div class="fantasmas bajos"><div class="fantasma linea" style="left:0;right:0;top:0;height:120px"><svg viewBox="0 0 320 100" preserveAspectRatio="none"><path d="M0 80 C60 70 90 40 150 50 S250 20 320 10" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2" stroke-dasharray="5 6"/></svg></div></div>' +
    '<div class="vacio-txt"><h3>Tu patrimonio, en un sitio</h3><p>Apunta qué tienes y dónde: una cuenta, un fondo, una cripto. Lo demás se calcula solo.</p>' + ejemploVacio("cuenta del banco, 1.200 €") + '<button class="btn prim" data-a="nuevaPos">' + icono("mas", 18) + "Añadir lo primero</button></div>";
}
function fig(k, v, s, que, sinDesglose) {
  /* Si la cifra tiene desglose, tocarla enseña de dónde sale. */
  /* 2.4 [A7, B4]: sin «?» que choque con la etiqueta. Toda la tarjeta es un botón: abre «de dónde sale»
     (que ya incluye la explicación) o, si no hay desglose, la explicación de una frase. */
  var accion = que ? (DESGLOSES[que] && !sinDesglose ? "desglose:" + que : "que:" + que) : null;
  var texto = String(k).replace(/<[^>]*>/g, "") + ", " + String(v).replace(/<[^>]*>/g, "").replace(/€/g, "euros");
  return accion ? '<button type="button" class="fig fig-toca" data-a="' + accion + '" aria-label="' + esc(texto) + '. ' + (accion.indexOf("desglose:") === 0 ? "Ver de dónde sale" : "Qué es") + '"><span class="k">' + k + '</span><span class="v">' + v + '</span><span class="s">' + s + "</span></button>"
    : '<div class="fig"><span class="k">' + k + '</span><span class="v">' + v + '</span><span class="s">' + s + "</span></div>";
}
var EXPLICA = {
  /* El tercer texto es el nombre que usan los bancos: se aprende al leerlo */
  aportado: ["Aportado", "El dinero que has puesto tú en tus inversiones. Solo cambia cuando entra o sale dinero; comprar algo con tu propia liquidez lo mueve de un sitio a otro, no lo aumenta.", "capital aportado o coste de adquisición"],
  beneficio: ["Beneficio", "Lo que vale hoy menos lo aportado. Todavía no lo has cobrado: si el mercado baja, baja con él.", "plusvalía latente (si es negativa, minusvalía latente)"],
  rentabilidad: ["Ganancia sobre lo aportado", "Lo que has ganado dividido entre lo aportado. Un +10 % significa que por cada 100 € aportados, hoy tienes 110 €.", "rentabilidad acumulada o ROI"],
  hacienda: ["Neto de impuestos", "Lo que te quedaría si lo vendieras todo hoy, descontando el impuesto estimado según la regla de cada posición y las comisiones de venta que hayas puesto. Es una estimación: no conoce tu declaración completa.", "valor neto de impuestos"]
};
function nombreFinanciero(e) { return e && e[2] ? '<p class="en-finanzas"><b>En finanzas:</b> ' + esc(e[2]) + ".</p>" : ""; }
/* ---------- Patrimonio ---------- */

var RUEDA_CAMPO = '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true"><defs><radialGradient id="rcFondo" cx="50%" cy="42%" r="60%"><stop offset="0" stop-color="#5dffa0" stop-opacity=".28"/><stop offset="1" stop-color="#0b2a1c" stop-opacity=".55"/></radialGradient></defs>' +
  '<circle cx="28" cy="28" r="26" fill="url(#rcFondo)" stroke="#5dffa0" stroke-opacity=".55" stroke-width="1.2"/>' +
  '<g class="rc-marcas" stroke="#a8ffcf" stroke-opacity=".7" stroke-width="1.4" stroke-linecap="round">' + [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(function (a) { var r = a * Math.PI / 180; return '<line x1="' + (28 + 21.5 * Math.sin(r)).toFixed(2) + '" y1="' + (28 - 21.5 * Math.cos(r)).toFixed(2) + '" x2="' + (28 + 24 * Math.sin(r)).toFixed(2) + '" y2="' + (28 - 24 * Math.cos(r)).toFixed(2) + '"/>'; }).join("") + "</g>" +
  '<path d="M18 39.5q10 -3.4 20 0" fill="none" stroke="#8a6a48" stroke-width="2.2" stroke-linecap="round"/>' +
  '<g class="rc-planta"><path d="M28 39V24.5" stroke="#3fd07f" stroke-width="2" stroke-linecap="round"/>' +
  '<path d="M28 31.5c-6.4 0-10.2-3.6-10.4-9 5.6-.2 9.8 3 10.4 9z" fill="#5dffa0"/><path d="M28 27c.2-6.6 4.4-10.8 10.6-11-.1 6-4.2 10.6-10.6 11z" fill="#3fd07f"/>' +
  '<path d="M28 31.5c-3.2-1.6-6-4.6-7.6-7.8M28 27c2.4-2.4 4.8-5.4 6.6-8.4" fill="none" stroke="#0b5a33" stroke-width=".9" stroke-linecap="round" opacity=".7"/></g></svg>';

VISTAS.patrimonio = function () {
  /* 2.4 · 6.2 [A5, M11, M12, C4] */
  if (ui.sub === "ingresos") { ui.sub = "movimientos"; ui.libro.tipos = ["ing"]; }
  var uc = estadoAlDia(S), t = totales(S, uc), lat = uc ? impuestoLatente(S, uc) : { total: 0 };
  var neto = t.val - lat.total - (uc ? comisionSalida(S, uc) : 0), mostrado = ui.hacienda ? neto : t.val, vacia = !S.posiciones.length || !uc;
  /* 2.21 · Portada con cuatro tarjetas; cada una abre su página (paginas.js). Con Patrimonio vacío, solo lo que toca hacer [6.8] */
  var pag = vacia ? null : ui.sub === "portada" ? null : ui.sub;
  var cifra = '<button type="button" class="cifra-grande" id="cifraPat" data-a="desglose:' + (ui.hacienda ? "hacienda" : "patrimonio") + '" aria-label="Patrimonio, ' + esc(eur(mostrado, 2).replace("€", "euros")) + '. Ver de dónde sale">' + cifraONada(cifraPartida(mostrado)) + "</button>";
  var chipNeto = vacia ? "" : '<button type="button" class="chip chip-neto' + (ui.hacienda ? " on" : "") + '" data-a="hacienda">' + (ui.hacienda ? "Con " + esc(perfilActivo(S).organismo || "Hacienda") + " descontada ✓" : "Si vendieras hoy ≈ " + eur(neto) + " ›") + "</button>";
  if (pag) return {
    cielo: cabeceraPagina("sub:portada", "Patrimonio", PAGINAS[pag].t, frasePagina(pag, uc)) + chipIncognito(),
    html: ({ resumen: subResumen, posiciones: subPosiciones, movimientos: subMovimientos, analisis: subLaboratorio })[pag](),
    plegable: true, despues: pag === "movimientos" ? montarLibro : pag === "analisis" ? montarLaboratorio : null
  };
  var cielo = '<div class="k">Patrimonio · hoy</div>' + cifra + chipIncognito() + (vacia ? "" : '<div class="ini-chips">' + chipNeto + lineaPrecios() + "</div>") +
    /* 2.9 · El Campo: una rueda con una planta, arriba a la derecha, a la altura de la cifra */
    (!vacia ? '<button type="button" class="campo-rueda" data-a="campo" aria-label="Campo: el flujo de tu dinero">' + RUEDA_CAMPO + "<span>Campo</span></button>" : "");
  return { cielo: cielo, html: vacia ? subResumen() : portadaPatrimonio(uc), plegable: true };
};

function subResumen() {
  var uc = estadoAlDia(S);
  if (!S.posiciones.length) return vacio("patrimonio", "¿Qué tienes?", "Una cuenta, un fondo, una cripto: lo que quieras seguir." + ejemploVacio("cuenta del banco, 1.200 €"), '<button class="btn prim" data-a="nuevaPos">' + icono("mas", 18) + "Añadir posición</button>");
  if (!uc) return vacio("fotoMes", "¿Cuánto vale cada cosa hoy?", "La foto del mes lo apunta; con ella la app calcula todo lo demás.", '<button class="btn prim" data-a="corte">' + icono("fotoMes", 18) + "Hacer la foto</button>");
  var t = totales(S, uc), k = ui.hacienda ? impuestoLatente(S, uc).total : 0, kc = ui.hacienda ? comisionSalida(S, uc) : 0;
  /* Tuyo y del mercado: barra apilada (lo que pusiste, continuo; lo del mercado, rayado a 135°) */
  var ben = t.val - t.inv, base0 = Math.max(t.val, t.inv) || 1, wT = Math.min(t.inv, t.val) / base0 * 100, wM = Math.max(0, ben) / base0 * 100;
  var html = bloque("Tuyo y del mercado", '<div class="panel pad tuyo-mercado"><p class="conclusion">' + fraseTuyoMercado(t) + '</p><div class="barra-tm"><i class="tm-tuyo" style="width:' + wT.toFixed(1) + '%"></i><i class="tm-mercado" style="width:' + wM.toFixed(1) + '%"></i></div>' +
    '<div class="tm-ley"><button type="button" data-a="desglose:aportado"><i class="pt-tuyo"></i><span>Aportado</span><b class="num">' + eur(t.inv) + '</b></button><button type="button" data-a="desglose:beneficio"><i class="pt-mercado"></i><span>Del mercado</span><b class="num ' + sgn(ben) + '">' + eurS(ben) + "</b></button></div>" +
    (k || kc ? '<p class="tiny" style="margin:8px 0 0">Si vendieras hoy, ' + [k ? "Hacienda se llevaría ≈ " + eur(k) : "", kc ? "las comisiones de venta ≈ " + eur(kc) : ""].filter(Boolean).join(" y ") + ".</p>" : "") +
    '<button type="button" class="textlink sl-ir" data-a="sale">De dónde sale lo tuyo ›</button></div>', '<button type="button" class="chip mini chip-neto' + (ui.hacienda ? " on" : "") + '" data-a="hacienda" aria-pressed="' + !!ui.hacienda + '">Con Hacienda</button>');
  var tir = tirAnual(S);
  html += '<div class="figs">' + fig("Rentabilidad anual", tir == null ? "—" : '<span class="' + sgn(tir) + '">' + pctSigno(tir) + "</span>", tir == null ? "necesito 2 meses de fotos" : "lo que rinde cada año", tir == null ? "tir" : "tir", tir == null) +
    fig("Ganancia sobre lo aportado", '<span class="' + sgn(t.rate) + '">' + pctSigno(t.rate) + "</span>", "desde el principio", "rentabilidad") + "</div>";
  /* Dónde está tu dinero, con el selector «Por familia ▾» */
  var grupos = agrupar(S, uc, ui.agrupar), obj = ui.agrupar === "familia" && S.planes[0] ? S.planes[0].objetivo : null;
  html += bloque("Dónde está tu dinero", '<div class="panel pad"><p class="conclusion">' + esc(frasePeso(grupos)) + "</p>" + anillo(grupos, ui.agrupar, obj, uc, S.cortes.length > 1 ? '<button type="button" class="textlink" data-hudcmp="peso:' + esc(ui.agrupar) + '">Ver en el tiempo</button>' : "") + "</div>", chipDim() + mesaBoton());
  if (obj) {
    var peor = null;
    Object.keys(obj).forEach(function (id) { var g = grupos.filter(function (x) { return x.grupo.id === id; })[0], falta = Math.round((obj[id] || 0) / 100 * t.val) - (g ? g.val : 0); if (falta > 0 && (!peor || falta > peor.falta)) peor = { id: id, falta: falta, nombre: g ? g.grupo.nombre : (porId(S.familias, id) || {}).nombre }; });
    if (peor && peor.falta >= 100) html += '<button type="button" class="tarea te-faltan" data-a="plan"><span class="dot">' + icono("planificar", 18) + "</span><span><b>Te faltan " + eur(peor.falta) + " en " + esc(peor.nombre || "") + "</b><small>Ver el plan</small></span>" + icono("adelante", 18, "chev") + "</button>";
  }
  var filas = filasVisibles(S, uc).sort(function (a, b) { return b.val - a.val; });
  html += bloque("Mayores posiciones", '<div class="panel lista">' + filas.slice(0, 5).map(filaPos(uc, t.val)).join("") + "</div>",
    '<button class="textlink" data-a="sub:posiciones">Ver todas</button>');
  var nc = S.cortes.length;
  html += '<div class="panel lista" style="margin-top:14px"><button type="button" class="fila" data-a="cortes">' + insignia("fotoMes", "cuadrado", 7, 40) +
    '<span class="txt"><strong>Tus fotos (' + nc + ")</strong><small>Ver, corregir o borrar una que salió mal</small></span>" + icono("adelante", 18, "chev") + "</button></div>";
  return html;
}
function chipDim() { return '<button type="button" class="chip mini" data-a="elegirDim">Por ' + (ui.agrupar || "familia") + " ▾</button>"; }
ACC_EXTRA.elegirDim = function () {
  var DIMS = [["familia", "Familia"], ["tipo", "Tipo"], ["proveedor", "Proveedor"], ["moneda", "Moneda"], ["riesgo", "Riesgo"]];
  abrirHoja("Ver el reparto por", '<div class="panel lista">' + DIMS.map(function (d) { return '<button type="button" class="fila" data-h="d:' + d[0] + '"><span class="txt"><strong>' + d[1] + "</strong></span>" + (ui.agrupar === d[0] ? icono("check", 18) : "") + "</button>"; }).join("") + "</div>",
    { alAccion: function (a) { if (a.indexOf("d:") === 0) { ui.agrupar = a.slice(2); cerrarHoja(); pintar(); } } });
};
function filaPos(uc, total) {
  return function (r) {
    var p = r.pos, prov = porId(S.proveedores, p.providerId), t = tipoDe(S, p);
    var e = uc && uc.v[p.id];
    var natTxt = p.currency && p.currency !== base() && e && e.nat != null ? " · " + dinero(e.nat, p.currency) : "";
    var ap = textoApartados(p.id);
    return '<button type="button" class="fila' + (p.practica ? " practica" : "") + '" data-a="verPos:' + p.id + '">' + identidadPos(p) +
      '<span class="txt"><strong>' + esc(p.name) + (r.stale ? ' <span class="etiqueta">sin actualizar</span>' : "") + (p.practica ? ' <span class="etiqueta practica">práctica</span>' : "") + "</strong><small>" +
      (ap ? esc(ap.texto) : esc([t && t.nombre, prov && prov.nombre].filter(Boolean).join(" · ")) + natTxt) + "</small>" + lineaCuenta(p, uc) + "</span>" +
      '<span class="der"><span class="num">' + eur(r.val) + '</span><small class="num ' + (r.parado || esParado(S, p) ? "" : sgn(r.anio ? r.anio.pct || 0 : r.ben)) + '">' + (r.parado || esParado(S, p) ? "" : r.anio ? (r.anio.pct == null ? "—" : pctSigno(r.anio.pct)) : eurS(r.ben)) + "</small>" +
      (total ? '<span class="barra fina peso" title="' + pct(r.val / total * 100) + ' del total"><i style="width:' + Math.min(100, r.val / total * 100).toFixed(1) + '%"></i></span>' : "") + "</span></button>";
  };
}

/* 2.10.1 · En cada fila: quién lleva la cuenta (Yahoo o a mano) y si lo aportado no cuadra con la ficha. */
function lineaCuenta(p, uc) {
  if (!p.active || p.candidata) return "";
  var ci = cuentaInfo(S, p, uc); if (!ci) return "";
  var mz = mezclaDe(S, p, uc);
  return '<small class="cuenta-fila' + (ci.yahoo ? " yahoo" : "") + (ci.falta || mz ? " aviso" : "") + '">' + icono(ci.yahoo ? "rayo" : "editar", 12) + esc(mz ? "Revisa: punto de partida" : ci.corto) + "</small>";
}
function subPosiciones() {
  if (!S.posiciones.length) return vacio("patrimonio", "Sin posiciones", "Una posición es cada sitio donde tienes dinero: una cuenta, un fondo, una acción, una cripto." + ejemploVacio("fondo indexado, 500 €"), '<button class="btn prim" data-a="nuevaPos">' + icono("mas", 18) + "Añadir posición</button>");
  var uc = estadoAlDia(S), t = totales(S, uc);
  var html = "";
  html += chipOrden() + posOrdenadas(uc).map(function (g) {
    return bloque(g.t, '<div class="panel lista">' + g.filas.map(filaPos(uc, t.val)).join("") + "</div>", '<span class="num tiny">' + eur(g.filas.reduce(function (a, r) { return a + r.val; }, 0)) + "</span>");
  }).join("");
  var cand = S.posiciones.filter(function (p) { return p.candidata; });
  if (cand.length) html += bloque("Candidatas", '<div class="panel lista">' + cand.map(function (p) {
    return '<button class="fila" data-a="verPos:' + p.id + '">' + identidadPos(p) + '<span class="txt"><strong>' + esc(p.name) + "</strong><small>Aún no la tienes; el planificador puede proponértela</small></span></button>";
  }).join("") + "</div>");
  var prac = S.posiciones.filter(function (p) { return p.active && !p.candidata && p.practica; }).map(function (p) {
    var e = uc && uc.v[p.id]; return { pos: p, val: e ? e.val : 0, inv: e ? e.inv : 0, ben: e ? e.val - e.inv : 0, stale: e && e.stale };
  });
  if (prac.length) html += bloque("De práctica", '<p class="tiny" style="margin:0 2px 8px">No cuentan en tu patrimonio.</p><div class="panel lista">' + prac.map(filaPos(uc, 0)).join("") + "</div>");
  var cerradas = S.posiciones.filter(function (p) { return !p.active && !p.candidata; });
  if (cerradas.length) html += bloque("Cerradas", '<div class="panel lista">' + cerradas.map(function (p) {
    return '<button class="fila" data-a="verPos:' + p.id + '">' + identidadPos(p) + '<span class="txt"><strong>' + esc(p.name) + "</strong><small>Ya no la tienes</small></span></button>";
  }).join("") + "</div>");
  html += '<button class="btn ancho" data-a="nuevaPos">' + icono("mas", 18) + "Añadir posición</button>";
  return html;
}

var MOV = {
  /* apuntado: el aviso concuerda en género con cada palabra («Traspaso apuntado», «Venta apuntada»). */
  in: { nombre: "Metí dinero", corto: "Entrada", ic: "meter", apuntado: "Entrada apuntada" },
  out: { nombre: "Saqué dinero", corto: "Retirada", ic: "sacar", apuntado: "Retirada apuntada" },
  buy: { nombre: "Compré", corto: "Compra", ic: "comprar", apuntado: "Compra apuntada" },
  sell: { nombre: "Vendí", corto: "Venta", ic: "vender", apuntado: "Venta apuntada" },
  move: { nombre: "Moví de A a B", corto: "Traspaso", ic: "mover", apuntado: "Traspaso apuntado" }
};
ui.libro = { tipos: [], pos: "", fechas: "todo", q: "" };
function filtrarLibro() {
  var L = ui.libro, hoy = hoyISO(), y = hoy.slice(0, 4), desde = null, hasta = null, q = normal(L.q.trim());
  if (L.fechas === "mes") desde = hoy.slice(0, 7) + "-01";
  if (L.fechas === "anio") desde = y + "-01-01";
  if (L.fechas === "pasado") { desde = (y - 1) + "-01-01"; hasta = (y - 1) + "-12-31"; }
  return S.movimientos.filter(function (m) {
    if (L.tipos.length && L.tipos.indexOf(m.kind) < 0) return false;
    if (L.pos && m.posId !== L.pos && m.counterId !== L.pos) return false;
    if (desde && m.date < desde) return false; if (hasta && m.date > hasta) return false;
    if (q) { var p = porId(S.posiciones, m.posId), c = porId(S.posiciones, m.counterId); if (normal([m.note, p && p.name, c && c.name, MOV[m.kind].nombre].join(" ")).indexOf(q) < 0) return false; }
    return true;
  }).sort(function (a, b) { return a.date !== b.date ? (a.date > b.date ? -1 : 1) : ((a.createdAt || "") > (b.createdAt || "") ? -1 : 1); });
}
function movCorto(m) { return m.cargo ? "Comisión" : MOV[m.kind].corto; }
function filaLibro(m, uc) {
  var p = porId(S.posiciones, m.posId), c = porId(S.posiciones, m.counterId);
  var detalle = [fecha(m.date), c ? (m.kind === "sell" ? "→ " : "desde ") + c.name : null].filter(Boolean).join(" · ");
  var hac = m.tributa && m.tax ? '<small class="num">Hacienda ' + eur(m.tax, 2) + (m.taxManual ? "" : " est.") + "</small>" : m.tributa === false ? '<small>no tributa</small>' : "";
  return '<button class="fila" data-a="editMov:' + m.id + '">' + insignia(MOV[m.kind].ic, "cuadrado", m.kind === "sell" || m.kind === "out" ? 8 : m.kind === "move" ? 7 : 2, 36) +
    '<span class="txt"><strong>' + movCorto(m) + " · " + esc(p ? p.name : "—") + (esPosterior(m, uc) && uc ? ' <span class="etiqueta neutra">desde la última foto</span>' : "") + "</strong><small>" + esc(detalle) + "</small>" +
    (m.note ? '<small class="nota-mov">' + esc(m.note) + "</small>" : "") + "</span>" +
    '<span class="der"><span class="num">' + (m.currency && m.currency !== base() && m.nat ? dinero(m.nat, m.currency, 2) : eur(m.amount, 2)) + "</span>" +
    (m.gain != null && (m.kind === "sell" || m.kind === "out") ? '<small class="num ' + sgn(m.gain) + '">' + eurS(m.gain, 2) + "</small>" : "") +
    (comisionDe(m) ? '<small class="num">comisión ' + eur(comisionDe(m), 2) + "</small>" : "") + hac + "</span></button>";
}
/* 2.27 · Las compras del mismo día y desde la misma cuenta van en una línea; tocarla las separa */
function filasAgrupadas(ms, uc) {
  var g = {}, orden = [], ab = ui.libroAb || (ui.libroAb = {});
  ms.forEach(function (m) { var k = m.kind === "buy" && m.counterId && !m.note ? m.date + "|" + m.counterId : m.id; if (!g[k]) { g[k] = []; orden.push(k); } g[k].push(m); });
  return orden.map(function (k) {
    var l = g[k]; if (l.length < 2) return filaLibro(l[0], uc);
    var c = porId(S.posiciones, l[0].counterId), t = l.reduce(function (a, m) { return a + m.amount; }, 0), com = l.reduce(function (a, m) { return a + comisionDe(m); }, 0), on = !!ab[k];
    return '<button type="button" class="fila grupo-mov" data-a="libroGrupo:' + k + '" aria-expanded="' + on + '">' + insignia(MOV.buy.ic, "cuadrado", 2, 36) + '<span class="txt"><strong>' + l.length + ' compras</strong><small>' + esc(fecha(l[0].date) + " · desde " + (c ? c.name : "—")) + "</small><small>" + esc(l.map(function (m) { return (porId(S.posiciones, m.posId) || {}).name || "—"; }).join(", ")) + '</small></span><span class="der"><span class="num">' + eur(t, 2) + "</span>" + (com ? '<small class="num">comisión ' + eur(com, 2) + "</small>" : "") + "</span>" + icono("adelante", 16, "chev") + "</button>" +
      (on ? '<div class="grupo-hijos">' + l.map(function (m) { return filaLibro(m, uc); }).join("") + "</div>" : "");
  }).join("");
}
ACC_EXTRA.libroGrupo = function (k) { ui.libroAb[k] = !ui.libroAb[k]; $("#libroLista").innerHTML = htmlLibro(); vigilarFinal(); var b = Array.prototype.filter.call(document.querySelectorAll(".grupo-mov"), function (x) { return x.dataset.a === "libroGrupo:" + k; })[0]; if (b) b.focus({ preventScroll: true }); };
/* 2.28 · Con una búsqueda o un filtro puesto, cuánto suma lo que ves */
function sumaLibro(l) {
  var t = {}, com = 0, P = [["in", "Entró"], ["buy", "Compraste"], ["move", "Traspasaste"], ["sell", "Vendiste"], ["out", "Salió"]]; l.forEach(function (m) { if (m.cargo) com += m.amount; else { t[m.kind] = (t[m.kind] || 0) + m.amount; com += comisionDe(m); } });
  var f = P.filter(function (x) { return t[x[0]]; }).map(function (x) { return [x[1], t[x[0]]]; }); if (com) f.push(["Comisiones", com]); if (!f.length) return "";
  return '<div class="suma-libro" role="status">' + f.map(function (x) { return "<span>" + x[0] + ' <b class="num">' + eur(x[1], 2) + "</b></span>"; }).join("") + "</div>";
}
/* Libro por meses [M10]: cabecera de cada mes con lo invertido. Buscar o filtrar mira en todos los años. */
function htmlLibro() {
  var lista = filtrarLibro(), uc = ultimoCorte(S), L = ui.libro;
  var hay = L.tipos.length || L.pos || L.fechas !== "todo" || L.q;
  var par = function (id) { var p = porId(S.posiciones, id); return !!(p && esParado(S, p)); };
  var porMes = {}, orden = [];
  lista.forEach(function (m) { var k = m.date.slice(0, 7); if (!porMes[k]) { porMes[k] = []; orden.push(k); } porMes[k].push(m); });
  var cab = '<div class="resumen-libro tiny"><span><b class="num">' + lista.length + "</b> de " + S.movimientos.length + " movimientos</span>" + (hay ? '<button class="textlink" data-a="libroLimpiar">Quitar filtros</button>' : "") + "</div>" + (hay ? sumaLibro(lista) : "");
  if (!lista.length) return cab + '<p class="tiny" style="text-align:center;padding:24px 0">Ningún movimiento con estos filtros.</p>';
  var tope = ui.libroTope || 40, n = 0;
  return cab + orden.map(function (k) {
    if (n >= tope) return "";
    var ms = porMes[k], inv = 0;
    ms.forEach(function (m) {
      if (m.kind === "in" && !par(m.posId)) inv += flujoMov(S, m);
      else if ((m.kind === "buy" || m.kind === "move") && !par(m.posId) && (!m.counterId || par(m.counterId))) inv += flujoMov(S, m);
      else if ((m.kind === "sell" && !par(m.posId) && (!m.counterId || par(m.counterId))) || (m.kind === "out" && !m.cargo && !par(m.posId))) inv -= flujoMov(S, m);
    });
    var visibles = ms.slice(0, Math.max(0, tope - n)); n += visibles.length;
    return '<div class="mes-libro"><button type="button" class="mes-cab" data-a="mesLibro:' + k + '" aria-label="Qué entró, salió y se movió en ' + MESES[Number(k.slice(5, 7)) - 1] + " de " + k.slice(0, 4) + '"><b>' + MESES[Number(k.slice(5, 7)) - 1] + " " + k.slice(0, 4) + '</b><span class="tiny">' + (inv ? 'invertido <b class="num ' + sgn(inv) + '">' + eurS(inv) + "</b>" : '<span class="num">' + ms.length + "</span> " + (ms.length === 1 ? "movimiento" : "movimientos")) + " ›</span></button>" +
      '<div class="panel lista">' + filasAgrupadas(visibles, uc) + "</div></div>";
  }).join("") + (lista.length > tope ? '<button type="button" class="btn ancho" data-a="libroMas" id="libroMas" style="margin-top:12px">Ver más</button>' : "");
}
/* 2.23 · Un mes por dentro: lo que entró, lo que salió y lo que cambió de sitio */
ACC_EXTRA.mesLibro = function (k) {
  var en = 0, sa = 0, mv = 0, n = 0;
  S.movimientos.forEach(function (m) { if (m.date.slice(0, 7) !== k || esPractica(S, m.posId)) return; n++; if (m.kind === "in") en += m.amount; else if (m.kind === "out") sa += m.amount; else mv += m.amount; });
  var f = function (c, t, x, v) { return '<div class="ms-fila"><i style="background:' + c + '"></i><span>' + t + "<small>" + x + '</small></span><b class="num">' + eur(v, 2) + "</b></div>"; };
  abrirHoja(MESES[Number(k.slice(5, 7)) - 1].replace(/^./, function (z) { return z.toUpperCase(); }) + " de " + k.slice(0, 4),
    (en + sa + mv > 0 ? arena("separa", { partes: [[16, en], [15, sa], [14, mv]] }, { k: "mes", principal: true, clase: "ar-separa" }) : "") +
    '<div class="panel pad">' + f(ARENA_CSS[16], "Entró", "dinero nuevo", en) + f(ARENA_CSS[15], "Salió", "ya no está en tus cosas", sa) + f(ARENA_CSS[14], "Se movió", "de un sitio tuyo a otro", mv) + "</div>" +
    '<p class="tiny">' + n + (n === 1 ? " movimiento" : " movimientos") + ". Mover dinero no cambia lo que tienes.</p>", {});
};
/* 2.27 · Por tramos: 40 al abrir; los siguientes se añaden solos antes de llegar al final */
ACC_EXTRA.libroMas = function () { ui.libroTope = (ui.libroTope || 40) + 60; $("#libroLista").innerHTML = htmlLibro(); vigilarFinal(); };
var _finLibro = null;
function vigilarFinal() { if (_finLibro) _finLibro.disconnect(); var b = $("#libroMas"); if (!b || typeof IntersectionObserver === "undefined") return; _finLibro = new IntersectionObserver(function (e) { if (e[0].isIntersecting) ACC_EXTRA.libroMas(); }, { root: null, rootMargin: "900px 0px" }); _finLibro.observe(b); }
var TIPOS_FILTRO = [["in", "Entró"], ["out", "Salió"], ["buy", "Compra"], ["sell", "Venta"], ["move", "Traspaso"], ["ing", "Ingresos"]];
function subMovimientos() {
  var L = ui.libro, soloIng = L.tipos.length === 1 && L.tipos[0] === "ing";
  if (!S.movimientos.length && !S.ingresos.length) return vacio("movi", "¿Qué has movido?", "Apunta cuando entre, salga o muevas dinero: el aportado se calcula con ello." + ejemploVacio("metí 300 € en mi fondo el día 5"), '<button class="btn prim" data-a="rueda">' + icono("mas", 18) + "Apuntar</button>");
  var nf = L.tipos.length + (L.pos ? 1 : 0) + (L.fechas !== "todo" ? 1 : 0);
  var html = '<div class="filtros-libro"><div class="busca-libro">' + icono("lupa", 16) + '<input id="buscaLibro" type="search" placeholder="Buscar en todos los años" value="' + esc(L.q) + '" autocomplete="off" enterkeyhint="search"></div>' +
    '<button type="button" class="chip' + (nf ? " on" : "") + '" data-a="libroFiltrar">' + icono("deslizadores", 16) + "Filtrar" + (nf ? ' <span class="num">· ' + nf + "</span>" : "") + "</button></div>";
  if (soloIng) return html + subIngresos();
  return html + '<div id="libroLista">' + htmlLibro() + "</div>";
}
ACC_EXTRA.libroFiltrar = function () {
  var L = ui.libro, usadas = {}; S.movimientos.forEach(function (m) { usadas[m.posId] = 1; if (m.counterId) usadas[m.counterId] = 1; });
  var cuerpo = '<div class="k" style="margin:4px 2px 8px">Qué</div><div class="chips" style="flex-wrap:wrap">' + TIPOS_FILTRO.map(function (x) { return '<button type="button" class="chip ' + (L.tipos.indexOf(x[0]) >= 0 ? "on" : "") + '" data-h="t:' + x[0] + '">' + x[1] + "</button>"; }).join("") + "</div>" +
    campo("Posición", '<select name="pos"><option value="">Todas las posiciones</option>' + S.posiciones.filter(function (p) { return usadas[p.id]; }).map(function (p) { return '<option value="' + p.id + '"' + (L.pos === p.id ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + "</select>") +
    '<div class="k" style="margin:14px 2px 8px">Cuándo</div><div class="seg2">' + [["mes", "Este mes"], ["anio", "Este año"], ["pasado", (new Date().getFullYear() - 1) + ""], ["todo", "Todo"]].map(function (x) { return '<button type="button" class="' + (L.fechas === x[0] ? "on" : "") + '" data-h="f:' + x[0] + '">' + x[1] + "</button>"; }).join("") + "</div>" +
    '<div class="botonera" style="margin-top:18px"><button type="button" class="btn" data-h="limpiar">Quitar filtros</button><button type="button" class="btn prim" data-h="__cerrar">Ver</button></div>';
  abrirHoja("Filtrar", cuerpo, {
    alAccion: function (a) {
      if (a.indexOf("t:") === 0) { var k = a.slice(2), i = L.tipos.indexOf(k); if (k === "ing") L.tipos = i >= 0 ? [] : ["ing"]; else { L.tipos = L.tipos.filter(function (x) { return x !== "ing"; }); i = L.tipos.indexOf(k); if (i >= 0) L.tipos.splice(i, 1); else L.tipos.push(k); } }
      else if (a.indexOf("f:") === 0) L.fechas = a.slice(2);
      else if (a === "limpiar") ui.libro = { tipos: [], pos: "", fechas: "todo", q: L.q };
      else return;
      pintar(); ACC_EXTRA.libroFiltrar();
    },
    alCambiar: function (e) { if (e.target.name === "pos") { L.pos = e.target.value; pintar(); } }
  });
};
function montarLibro() {
  var b = $("#buscaLibro"); if (b) b.oninput = function () { ui.libro.q = b.value; ui.libroTope = 40; var l = $("#libroLista"); if (l) l.innerHTML = htmlLibro(); vigilarFinal(); };
  vigilarFinal(); if (!montarLibro.va) { montarLibro.va = true; var pend = false; desplazador().addEventListener("scroll", function () { if (pend || !$("#libroLista")) return; pend = true; requestAnimationFrame(function () { pend = false; mesPegado(); }); }, { passive: true }); } mesPegado();
}
/* El mes que se queda arriba lleva fondo; los demás, no */
function mesPegado() { var l = document.querySelectorAll("#libroLista .mes-cab"); if (!l.length) return; var t = parseFloat(getComputedStyle(l[0]).top) || 0; Array.prototype.forEach.call(l, function (b) { var r = b.getBoundingClientRect(), p = b.parentNode.getBoundingClientRect(); b.classList.toggle("pegado", desplazador().scrollTop > 60 && r.top <= t + 1 && p.bottom > t); }); }
ACC_EXTRA.libroLimpiar = function () { ui.libro = { tipos: [], pos: "", fechas: "todo", q: "" }; pintar(); };

function subIngresos() {
  var anio = ui.anioIng || String(new Date().getFullYear());
  var anios = {}; S.ingresos.forEach(function (i) { anios[i.date.slice(0, 4)] = 1; }); anios[anio] = 1;
  var html = '<div class="chips">' + Object.keys(anios).sort().map(function (a) {
    return '<button class="chip ' + (a === anio ? "on" : "") + '" data-a="anioIng:' + a + '">' + a + "</button>";
  }).join("") + "</div>";
  var del = S.ingresos.filter(function (i) { return i.date.slice(0, 4) === anio; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  var neto = del.reduce(function (a, i) { return a + i.net; }, 0);
  /* Invertido = dinero nuevo metido + lo que pasó de dinero parado (cuentas) a inversiones, menos lo que volvió a ellas. */
  var paradoId = function (id) { var p = porId(S.posiciones, id); return !!(p && esParado(S, p)); };
  var invertido = S.movimientos.filter(function (m) { return m.date.slice(0, 4) === anio; }).reduce(function (a, m) {
    if (m.kind === "in" && !paradoId(m.posId)) return a + flujoMov(S, m);
    if ((m.kind === "buy" || m.kind === "move") && !paradoId(m.posId) && (!m.counterId || paradoId(m.counterId))) return a + flujoMov(S, m);
    if (m.kind === "sell" && !paradoId(m.posId) && paradoId(m.counterId)) return a - flujoMov(S, m);
    return a;
  }, 0);
  html += '<div class="figs">' + fig("Entró en " + anio, eur(neto), del.length + (del.length === 1 ? " ingreso" : " ingresos"), null) +
    fig("Invertido", eur(invertido), neto ? pct(invertido / neto * 100) + " de lo que entró" : "dinero nuevo metido", null) + "</div>";
  var porFuente = {};
  del.forEach(function (i) { porFuente[i.sourceId] = (porFuente[i.sourceId] || 0) + i.net; });
  if (Object.keys(porFuente).length > 1) html += bloque("Por fuente", '<div class="panel lista">' + Object.keys(porFuente).sort(function (a, b) { return porFuente[b] - porFuente[a]; }).map(function (k) {
    var f = porId(S.fuentes, k) || { nombre: "Sin fuente", icono: "punto" };
    return '<div class="fila">' + insignia(f.icono, "circulo", 7, 36) + '<span class="txt"><strong>' + esc(f.nombre) + '</strong></span><span class="der"><span class="num">' + eur(porFuente[k]) + '</span><small class="tiny">' + pct(porFuente[k] / neto * 100) + "</small></span></div>";
  }).join("") + "</div>");
  html += del.length ? bloque("Detalle", '<div class="panel lista">' + del.map(function (i) {
    var f = porId(S.fuentes, i.sourceId) || { nombre: "Ingreso", icono: "ingreso" };
    return '<button class="fila" data-a="editIng:' + i.id + '">' + insignia(f.icono, "circulo", 7, 36) + '<span class="txt"><strong>' + esc(f.nombre) + "</strong><small>" +
      esc([fecha(i.date), i.note].filter(Boolean).join(" · ")) + '</small></span><span class="der num">' + (i.currency && i.currency !== base() && i.natNet ? dinero(i.natNet, i.currency, 2) : eur(i.net, 2)) + "</span></button>";
  }).join("") + "</div>") : vacio("ingreso", "Sin ingresos en " + anio, "Cualquier dinero que entra: nómina, trabajos por tu cuenta, alquileres, dividendos, una venta… No cambia tu patrimonio; sirve para ver cuánto inviertes de lo que ganas." + ejemploVacio("nómina, 1.600 €"), '<button class="btn prim" data-a="nuevoIng">' + icono("mas", 18) + "Apuntar un ingreso</button>");
  html += '<button class="btn ancho" data-a="nuevoIng">' + icono("mas", 18) + "Apuntar ingreso</button>";
  return html;
}

/* ---------- De dónde sale cada cifra ---------- */
var DESGLOSES = { patrimonio: 1, aportado: 1, beneficio: 1, rentabilidad: 1, hacienda: 1, cambio: 1, rango: 1, tir: 1 };
function hojaDesglose(clave, extra) {
  var uc = estadoAlDia(S); if (!uc) return;
  if (clave === "hacienda") return hojaSale();
  var t = totales(S, uc), filas = filasVisibles(S, uc), titulo = "", cuerpo = "", pie = "", final = "";
  var tabla = function (rows, tot) {
    return '<div class="panel"><table class="tabla">' + rows.map(function (r) { return "<tr><td>" + r[0] + '</td><td class="num">' + r[1] + "</td></tr>"; }).join("") +
      (tot ? '<tr><td><b>' + tot[0] + '</b></td><td class="num"><b>' + tot[1] + "</b></td></tr>" : "") + "</table></div>";
  };
  var nombreF = function (r) { return esc(r.pos.name) + (r.stale ? ' <small class="tiny">valor del ' + fechaCorta(ultimaActualizacion(S, r.pos.id) || uc.date) + "</small>" : ""); };
  if (clave === "patrimonio") {
    titulo = "Patrimonio";
    cuerpo = ecuacionHTML(t, filas.length) + tabla(filas.slice().sort(function (a, b) { return b.val - a.val; }).map(function (r) { return [nombreF(r), eur(r.val)]; }), ["Total", eur(t.val)]);
    final = otrasMonedasHTML(t.val);
    var nAuto = uc.auto ? Object.keys(uc.auto).length : 0;
    pie = uc.provisional ? "Tu foto del " + fecha(uc.base.date) + (uc.pendientes ? " más " + (uc.pendientes === 1 ? "el movimiento que has apuntado" : "los " + uc.pendientes + " movimientos que has apuntado") + " después: el dinero que movió ya está donde lo pusiste." : ".") +
      (nAuto ? " " + (nAuto === 1 ? "Una posición la lleva" : nAuto + " posiciones las lleva") + " " + fuentesPrecio(automaticas(S)).replace(" y ", " o ") + ": valen hoy sus participaciones × su último precio." : " Lo que haga el mercado lo verás en la próxima foto.") :
      "La suma de lo que vale cada cosa en tu foto del " + fecha(uc.date) + ", en euros al cambio guardado en esa foto (el pasado no se mueve con la divisa de hoy).";
  } else if (clave === "aportado") {
    titulo = "Aportado";
    cuerpo = tabla(filas.slice().sort(function (a, b) { return b.inv - a.inv; }).map(function (r) { return [esc(r.pos.name) + (esParado(S, r.pos) ? ' <small class="tiny">parado: lo que vale</small>' : ""), eur(r.inv)]; }), ["Total", eur(t.inv)]);
    pie = "Lo que has puesto de tu bolsillo en cada sitio. Solo cambia cuando entra o sale dinero; al vender o sacar, baja lo que te costó, no el importe. En el dinero parado, aportado y valor son lo mismo.";
  } else if (clave === "beneficio") {
    titulo = "Beneficio";
    cuerpo = tabla(filas.filter(function (r) { return !esParado(S, r.pos); }).sort(function (a, b) { return b.ben - a.ben; }).map(function (r) { return [nombreF(r), '<span class="' + sgn(r.ben) + '">' + eurS(r.ben) + "</span> <small class=\"tiny\">" + eur(r.val) + " − " + eur(r.inv) + "</small>"]; }), ["Total", '<span class="' + sgn(t.ben) + '">' + eurS(t.ben) + "</span>"]);
    pie = "Lo que vale cada inversión menos lo aportado. Todavía no lo has cobrado.";
  } else if (clave === "rentabilidad") {
    titulo = "Ganancia sobre lo aportado";
    cuerpo = tabla([["Beneficio", eurS(t.ben)], ["Aportado", eur(t.inv)]], ["Beneficio ÷ aportado", pctSigno(t.rate)]);
    pie = "Desde que empezaste, sin tener en cuenta cuándo entró cada euro. La rentabilidad anual (en Laboratorio › Rendimiento) sí lo tiene en cuenta.";
  } else if (clave === "cambio" || clave === "rango") {
    var cs = clave === "rango" ? cortesEnRango(ui[extra] || "1A") : cortesOrdenados(S).slice(-2);
    if (cs.length < 2) return;
    var a = cs[0], b = cs[cs.length - 1], ch = cambioEntre(S, a, b), ta = totales(S, a), tb = totales(S, b);
    titulo = "Tuyo y mercado";
    cuerpo = '<p class="tiny" style="margin:0 2px 8px">Del ' + fecha(a.date) + " al " + fecha(b.date) + "</p>" +
      tabla([["Cambio del patrimonio", eurS(ch.total)], ["Cambio del aportado", eurS(tb.inv - ta.inv)]].concat(ch.realizado ? [["− Ganancia de lo que vendiste", eurS(-ch.realizado)]] : []).concat(ch.rendimientos ? [["− Dividendos e intereses cobrados", eurS(-ch.rendimientos)]] : []).concat([["<b>Tuyo</b>", "<b>" + eurS(ch.tuyo) + "</b>"]]), ["Mercado = cambio − tuyo", eurS(ch.mercado)]) + (ch.comisiones ? '<p class="tiny" style="margin:8px 2px 0">Dentro del mercado: ' + eur(ch.comisiones, 2) + " de comisiones que pagaste.</p>" : "");
    pie = "Tuyo es el dinero que entró o salió de tu bolsillo. La ganancia de una venta y los dividendos e intereses los ganó tu dinero: son mercado aunque acaben en tu cuenta." + (S.posiciones.some(function (p) { return p.currency && p.currency !== base(); }) ? " El mercado incluye lo que movió la divisa." : "");
  } else if (clave === "tir") {
    var tir = tirAnual(S); if (tir == null) return;
    titulo = "Rentabilidad anual";
    var c0 = cortesOrdenados(S), inv = function (c) { var v = 0, i = 0; filasCorte(S, c).forEach(function (r) { if (!esParado(S, r.pos)) { v += r.val; i += r.inv; } }); return { v: v, i: i }; };
    var ini = inv(c0[0]), fin = inv(uc), metido = 0, sacado = 0;
    for (var k = 1; k < c0.length; k++) { var x = inv(c0[k]), y = inv(c0[k - 1]), fl = (x.i - y.i) - flujosDesde(S, c0[k - 1], c0[k].date, null, c0[k]).realizado - rendimientosEntre(S, c0[k - 1].date, c0[k].date, true); if (fl > 0) metido += fl; else sacado -= fl; }
    cuerpo = tabla([["Valía al empezar (" + fecha(c0[0].date) + ")", eur(ini.v)], ["Metiste después", eur(metido)], ["Sacaste (incluye dividendos)", eur(sacado)], ["Vale hoy", eur(fin.v)]], ["Por año, según cuándo entró cada euro", pctSigno(tir)]);
    pie = "Solo cuenta lo invertido: el dinero parado no es inversión, así que ni la nómina ni el gasto la mueven. Es la cifra que se compara con la de un fondo o un banco.";
  }
  var expl = EXPLICA[clave] || (clave === "tir" ? EXPLICA.tir : null);
  if (clave === "tir") final = bloqueAnios();
  abrirHoja(titulo, (expl ? '<p class="quiet" style="margin:0 2px 14px">' + esc(expl[1]) + "</p>" + nombreFinanciero(expl) : "") + cuerpo + '<p class="tiny" style="margin:10px 2px 0">' + pie + "</p>" + final, { alAccion: irDeHoja });
}
ACC_EXTRA.desglose = function (x) { var p = x.split(":"); hojaDesglose(p[0], p[1]); };

/* «Tu declaración de AAAA»: lo que vendiste o sacaste ese año, como lo vería Hacienda. Estimación. */
function bloqueDeclaracion() {
  var anios = aniosConVentas(S); if (!anios.length) return "";
  var anio = ui.anioDecl && anios.indexOf(ui.anioDecl) >= 0 ? ui.anioDecl : anios[0];
  var gr = gananciasRealizadas(S, anio), ah = null, fi = [], otras = [];
  Object.keys(gr.porRegla).forEach(function (k) { var g = gr.porRegla[k]; if (g.regla && g.regla.clase === "tramos") ah = g; else if (g.regla && g.regla.clase === "fijo") fi.push(g); else otras.push(g); });
  var chips = anios.length > 1 ? '<div class="chips mini" style="margin-bottom:10px">' + anios.map(function (y) { return '<button class="chip ' + (y === anio ? "on" : "") + '" data-a="anioDecl:' + y + '">' + y + "</button>"; }).join("") + "</div>" : "";
  var filas = [];
  if (ah) {
    if (ah.ganancias || ah.perdidas) filas.push(["Ganancias de vender", '<span class="pos">' + eurS(ah.ganancias) + "</span>"]);
    if (ah.perdidas) filas.push(["Pérdidas de vender", '<span class="neg">' + eurS(-ah.perdidas) + "</span>"]);
    if (ah.rcm) filas.push(["Dividendos e intereses (bruto)", '<span class="pos">' + eurS(ah.rcm) + "</span>"]);
    if (ah.cruzada) filas.push(["Pérdidas restadas de dividendos (hasta 25 %)", '<span class="neg">' + eurS(-ah.cruzada) + "</span>"]);
    if (ah.compensado) filas.push(["Pérdidas de años anteriores", '<span class="neg">' + eurS(-ah.compensado) + "</span>"]);
    filas.push(["<b>Base del ahorro</b>", "<b>" + eur(ah.base != null ? ah.base : Math.max(0, ah.ganancia)) + "</b>"]);
  }
  fi.forEach(function (g) { filas.push([esc(g.regla.nombre) + " · rescatado", eur(g.importe + 0)]); });
  filas.push(["<b>Hacienda estimada</b>", "<b>" + eur(gr.impuesto) + "</b>"]);
  if (gr.retenido) {
    filas.push(["Ya te retuvieron", '<span class="neg">' + eurS(-gr.retenido) + "</span>"]);
    filas.push(["<b>" + (gr.aPagar >= 0 ? "Te faltaría pagar" : "Te devolverían") + "</b>", "<b>" + eur(Math.abs(gr.aPagar)) + "</b>"]);
  }
  var html = chips + '<div class="panel"><table class="tabla">' + filas.map(function (f) { return "<tr><td>" + f[0] + '</td><td class="num">' + f[1] + "</td></tr>"; }).join("") + "</table></div>";
  var notas = [];
  if (ah && ah.perdidaQueSeArrastra) notas.push("El año acaba en pérdida: " + eur(ah.perdidaQueSeArrastra) + " se podrán restar de tus ganancias hasta " + (Number(anio) + 4) + ".");
  if (fi.length) notas.push("Lo rescatado del plan de pensiones suma a tu nómina en la declaración y paga a tu tipo marginal.");
  if (gr.manual) notas.push("Incluye " + eur(gr.manual) + " que corregiste a mano con lo que te retuvieron.");
  var sinUds = gr.ventas.filter(function (m) { return !(m.kind === "move" ? m.unitsSrc : m.units); }).length;
  notas.push(sinUds ? sinUds + (sinUds === 1 ? " venta sin participaciones: su ganancia es una estimación." : " ventas sin participaciones: su ganancia es una estimación.") + " Con participaciones sale exacta, como la calcula Hacienda (las más antiguas primero). Si tu banco dice otra cifra, escríbela en la venta." : "Ganancias exactas: las participaciones más antiguas salen primero, como lo calcula Hacienda.");
  if (gr.rendimientos && gr.rendimientos.lista.length) notas.push("Incluye " + gr.rendimientos.lista.length + (gr.rendimientos.lista.length === 1 ? " cobro" : " cobros") + " de dividendos o intereses que apuntaste en Ingresos.");
  html += notas.map(function (n) { return '<p class="tiny" style="margin:8px 2px 0">' + esc(n) + "</p>"; }).join("");
  html += '<div class="panel lista" style="margin-top:10px">' + gr.ventas.slice().reverse().map(function (m) {
    var pid = m.kind === "move" ? m.counterId : m.posId, p = porId(S.posiciones, pid);
    return '<button type="button" class="fila" data-a="editMov:' + m.id + '"><span class="txt"><strong>' + esc(p ? p.name : "—") + '</strong><small>' + fechaCorta(m.date) + " · " + movCorto(m) + " " + eur(m.amount) + '</small></span><span class="der"><span class="num ' + sgn(m.gain || 0) + '">' + eurS(m.gain || 0) + '</span><small class="num">' + (m.tax ? "Hacienda " + eur(m.tax) + (m.taxManual ? "" : " est.") : "") + "</small></span></button>";
  }).join("") + "</div>";
  html = '<button type="button" class="btn ancho" data-a="borradorRenta:' + anio + '" style="margin-bottom:10px">' + icono("compartir", 18) + "Borrador para la renta " + anio + "</button>" + html;
  return bloque("Tu declaración de " + anio, html);
}
ACC_EXTRA.anioDecl = function (y) { ui.anioDecl = y; pintar(); };

/* ---------- Ajustes ---------- */

VISTAS.ajustes = function () {
  /* 2.4 · 6.7: «Tú» arriba; una línea por ajuste (el valor a la derecha) y las explicaciones en «¿Qué es cada ajuste?». El planificador vive en Patrimonio. */
  var perfil = perfilActivo(S);
  var item = function (accion, ic, titulo, valor) {
    return '<button class="ajuste una-linea" data-a="' + accion + '">' + insignia(ic, "cuadrado", 0, 36) + '<span class="txt"><strong>' + titulo + "</strong></span>" +
      (valor ? '<span class="valor">' + valor + "</span>" : "") + icono("adelante", 18, "chev") + "</button>";
  };
  var inter = function (accion, ic, forma, titulo, on) {
    return '<button class="ajuste una-linea" data-a="' + accion + '">' + insignia(ic, forma, ic === "altavoz" ? 7 : 0, 36) + '<span class="txt"><strong>' + titulo + '</strong></span><span class="interruptor" role="switch" aria-checked="' + !!on + '"><span class="pista"></span></span></button>';
  };
  var lugar = S.settings.fondo === "mias" ? "Tus fotos" : (LUGARES.filter(function (l) { return l[0] === S.settings.fondo; })[0] || LUGARES[0])[1];
  var conf = cerrojoConf();
  var G = {};
  G.tu = '<div class="panel lista">' +
    item("nombre", "corazon", "Cómo te llamo", S.settings.nombre ? esc(S.settings.nombre) : "") +
    item("fondo", "globo", "Fondo y hora", esc(lugar)) +
    item("texto", "etiqueta", "Tamaño del texto", textoConf()[1]) +
    inter("sonidoEntrada", "altavoz", "circulo", "Sonidos", S.settings.sonidoEntrada !== false) +
    inter("vibracion", "vibrar", "cuadrado", "Vibración", S.settings.vibracion !== false) +
    inter("movimiento", "pausa", "cuadrado", "Reducir animaciones", !!S.settings.reducirMovimiento) +
    inter("girarSolo", "grafica", "cuadrado", "Girar el gráfico al poner el móvil de lado", !!S.settings.girarSolo) + "</div>";
  G.estructura = '<div class="panel lista">' +
    item("lista:familias", "capas", "Familias", '<span class="num">' + S.familias.length + "</span>") +
    item("lista:tipos", "etiqueta", "Tipos de inversión", '<span class="num">' + S.tipos.length + "</span>") +
    item("lista:proveedores", "edificio", "Proveedores", '<span class="num">' + S.proveedores.length + "</span>") +
    item("lista:fuentes", "billete", "Fuentes de ingreso", '<span class="num">' + S.fuentes.length + "</span>") +
    item("plantillas", "repetir", "Aportaciones rápidas", '<span class="num">' + S.plantillas.length + "</span>") + "</div>";
  G.dinero = '<div class="panel lista">' +
    item("monedas", "moneda", "Monedas y cambio", esc(S.settings.monedas.join(" · "))) +
    item("perfiles", "escudo", "País y fiscalidad", esc(perfil.pais)) +
    item("parametros", "deslizadores", "Parámetros de análisis", "") +
    item("puente", "rayo", "Precios de mercado", S.settings.puente && S.settings.puente.on ? "Encendido" : "Apagado") +
    item("patioAjustes", "hoja", "El patio", (S.settings.patio && S.settings.patio.fondoId && porId(S.posiciones, S.settings.patio.fondoId)) ? esc(porId(S.posiciones, S.settings.patio.fondoId).name) : "Sin fondo") + "</div>";
  G.copias = bloque("Copias y mudanza", '<div class="panel lista">' +
    item("copia", "copiaArriba", "Guardar o enviar copia", S.lastBackup ? fechaCorta(fechaLocal(S.lastBackup)) : "Nunca") +
    item("mudanza", "copiaDerecha", "Mudanza a otro móvil", "") +
    item("recibir", "descargar", "Recibir mudanza o copia", "") +
    item("versiones", "deshacer", "Versiones anteriores", "") +
    item("recordatorio", "reloj", "Recordatorio mensual", S.settings.recordatorio ? "Día " + S.settings.recordatorio.dia + " · " + S.settings.recordatorio.hora : "No") + "</div>");
  G.copias += bloque("Sacar tus datos", '<div class="panel lista">' + item("excel", "copiaDerecha", "Tablas para Excel (CSV)", "") + item("informe", "estrella", "Informe del año (PDF)", "") + "</div>");
  G.seguridad = '<div class="panel lista">' + item("cerrojo", "candado", "Cerrojo", conf ? (conf.bio ? "PIN y Face ID" : "PIN") : "No") + inter("incogAhora", "ojo", "circulo", "Ocultar las cifras", INCOG.on) + "</div>";
  G.copias += bloque("Zona delicada", '<div class="panel lista">' + item("vaciar", "borrar", "Vaciar todos los datos", "") + item("borrarTodo", "borrar", "Borrar todo de este móvil", "") + "</div>");
  G.acerca = '<div class="panel lista">' + item("novedades", "estrella", "Novedades de la " + APP_VERSION, hayNovedades() ? '<i class="punto-nuevo en-linea" aria-label="sin ver"></i>' : "") + item("chuleta", "grafica", "Gestos y teclas del gráfico", "") + item("medirFluidez", "reloj", "Medir la fluidez", "") + item("queEsAjustes", "info", "¿Qué es cada ajuste?", "") + "</div>" +
    '<p class="tiny" style="text-align:center">M1M0NEY ' + APP_VERSION + " · tus datos no salen de este móvil</p>";
  if (ui.aj && G[ui.aj]) return { cielo: cabeceraPagina("aj:", "Ajustes", PAG_AJ[ui.aj].t, esc(PAG_AJ[ui.aj].x)), html: G[ui.aj] };
  /* 2.21 · Portada: seis tarjetas; cada una dice qué hay y cómo está ahora */
  var par = function (l) { return '<span class="pag-par">' + l.filter(Boolean).map(function (x) { return "<span>" + x + "</span>"; }).join("") + "</span>"; };
  var vivo = {
    tu: par([S.settings.nombre ? esc(S.settings.nombre) : "Sin nombre", esc(lugar), "Texto " + textoConf()[1].toLowerCase()]),
    estructura: par([plural(S.familias.length, "familia", "familias"), plural(S.tipos.length, "tipo", "tipos"), plural(S.proveedores.length, "proveedor", "proveedores")]),
    dinero: par([esc(S.settings.monedas.join(" · ")), esc(perfil.pais), "Precios " + (S.settings.puente && S.settings.puente.on ? "encendidos" : "apagados")]),
    copias: par([S.lastBackup ? "Última copia, " + fechaCorta(fechaLocal(S.lastBackup)) : "Aún sin copia", S.settings.recordatorio ? "Aviso el día " + S.settings.recordatorio.dia : "Sin recordatorio"]),
    seguridad: par([conf ? (conf.bio ? "PIN y Face ID" : "Con PIN") : "Sin cerrojo", INCOG.on ? "Cifras ocultas" : "Cifras a la vista"]),
    acerca: par(["Versión " + APP_VERSION, hayNovedades() ? "Hay novedades" : ""])
  };
  var html = '<div class="pag-portada">' + Object.keys(PAG_AJ).map(function (k) {
    return tarjetaPagina("aj:" + k, k === "acerca" ? Object.assign({ punto: hayNovedades() }, PAG_AJ[k]) : PAG_AJ[k], vivo[k]); }).join("") + "</div>";
  return { cielo: '<button type="button" class="volver-inicio" data-a="tab:inicio">' + icono("atras", 18) + 'Inicio</button><div class="k">Ajustes</div><div class="cielo-titulo">Tu app, a tu manera</div>', html: html };
};
ACC_EXTRA.queEsAjustes = function () {
  var Q = [["Cómo te llamo", "Para saludarte por tu nombre."], ["Fondo y hora", "El lugar de las fotos del fondo y la hora que manda (la del móvil o la de otra ciudad)."],
    ["Sonidos", "Suenan en la entrada, al guardar la foto del mes y en los logros."], ["Vibración", "Solo al tocar lo que confirma: teclas, interruptores, la rueda y guardar."],
    ["Tamaño del texto", "Tres tamaños para toda la app, menos el gráfico a pantalla completa y el Campo."], ["Ocultar las cifras", "Las de dinero salen como ****. También manteniendo pulsado tu patrimonio."], ["Reducir animaciones", "Quita los movimientos, también la entrada y los logros."], ["Familias", "Las grandes clases de tu dinero: renta fija, variable, liquidez… Las defines tú."],
    ["Tipos de inversión", "Cuenta, fondo indexado, acciones, cripto… Cada posición tiene un tipo, y el tipo dice si es dinero parado."],
    ["Proveedores", "Dónde está el dinero: tu banco, tu bróker, tu exchange."], ["Fuentes de ingreso", "De dónde te entra dinero: nómina, alquiler, dividendos…"],
    ["Aportaciones rápidas", "Movimientos que repites. Se usan desde «Repetir» al apuntar."], ["Monedas y cambio", "La moneda base y el cambio de las demás."],
    ["País y fiscalidad", "Las reglas de Hacienda con las que se estiman tus impuestos."], ["Parámetros de análisis", "Inflación, gasto mensual, rentabilidades para proyectar, avisos de la foto del mes y la compra mínima del plan."],
    ["El patio", "Qué cuenta es tu fondo de seguridad y cuándo cambia de tamaño y de aspecto cada árbol del campo."],
    ["Copias y mudanza", "La copia ligera (CSV) protege tus datos; la mudanza lleva todo, con fotos, a otro móvil. Cada copia se vuelve a abrir para comprobarla."], ["Versiones anteriores", "Cómo estaban tus datos los tres últimos días en que cambiaste algo. Se guardan solas en este móvil."], ["Tablas para Excel", "Eliges qué tablas, de qué fechas y con qué columnas. Salen en CSV."], ["Informe del año", "Un PDF en A4 con tu año, para imprimir o guardar."], ["Recordatorio mensual", "Un aviso en el calendario de tu móvil para hacer la foto del mes."],
    ["Cerrojo", "PIN y, si quieres, Face ID o huella. Tapa la app al salir y se cierra sola."], ["Zona delicada", "Vaciar se puede deshacer justo después; borrar todo, no."]];
  abrirHoja("¿Qué es cada ajuste?", '<div class="panel lista">' + Q.map(function (q) { return '<div class="fila"><span class="txt"><strong>' + q[0] + "</strong><small>" + q[1] + "</small></span></div>"; }).join("") + "</div>", {});
};
var ZONAS = [["Europe/Madrid", "Madrid"], ["Europe/London", "Londres"], ["America/New_York", "Nueva York"], ["Australia/Sydney", "Sídney"], ["Asia/Tokyo", "Tokio"], ["Europe/Athens", "Atenas"], ["Europe/Zurich", "Zúrich"]];
function nombreZona(z) { var x = ZONAS.filter(function (y) { return y[0] === z; })[0]; return x ? x[1] : z.split("/").pop().replace(/_/g, " "); }

/* ---------- Dentro de una familia, un tipo, un proveedor… ---------- */
function claveGrupo(p, dim) {
  if (dim === "tipo") return p.tipoId || "__sin";
  if (dim === "familia") { var f = familiaDe(S, p); return f ? f.id : "__sin"; }
  if (dim === "proveedor") return p.providerId || "__sin";
  if (dim === "moneda") return p.currency || base();
  if (dim === "riesgo") { var t = tipoDe(S, p); return "r" + (t ? t.riesgo || 3 : 3); }
}
var NOMBRE_DIM = { familia: "Familia", tipo: "Tipo", proveedor: "Proveedor", moneda: "Moneda", riesgo: "Riesgo" };
function hojaGrupo(x) {
  var p = x.split(":"), dim = p[0], id = p.slice(1).join(":"), uc = estadoAlDia(S); if (!uc) return;
  var filas = filasVisibles(S, uc).filter(function (r) { return claveGrupo(r.pos, dim) === id; }).sort(function (a, b) { return b.val - a.val; });
  var g = agrupar(S, uc, dim).filter(function (y) { return y.grupo.id === id; })[0]; if (!g) return;
  var tot = totales(S, uc).val, val = g.val, inv = g.inv, ben = val - inv, hayParado = filas.some(function (r) { return esParado(S, r.pos); });
  var colorPos = function (r, k) { var t = tipoDe(S, r.pos), c = r.pos.color || (t && t.color); return c ? "var(--c" + c + ")" : COLORES_HEX[(k % 12) + 1]; };
  var cuerpo = '<div class="figs tres">' + fig("Vale", eur(val), pct(g.peso) + " de todo", null) +
    fig("Aportado", eur(inv), hayParado ? "incluye dinero parado" : "dinero tuyo", null) +
    fig("Beneficio", '<span class="' + sgn(ben) + '">' + eurS(ben) + "</span>", inv ? pctSigno(ben / inv * 100) : "", null) + "</div>";
  /* Una posición también se desmonta: lo que aportaste y lo que puso el mercado */
  cuerpo += bloque("Reparto por posición", '<div class="panel pad">' + repartoVivo("g-" + dim + "-" + id, filas.filter(function (r) { return r.val > 0; }).map(function (r, k) {
    var t = tipoDe(S, r.pos), c = r.pos.color || (t && t.color) || k % 12 + 1, parado = esParado(S, r.pos), b = r.val - r.inv;
    if (g.grupo.color) c = g.grupo.color; return { id: r.pos.id, nombre: r.pos.name, c: c % 13, al: g.grupo.color ? [1, .58, .8][k % 3] : 1, color: g.grupo.color ? "var(--c" + g.grupo.color + ")" : colorPos(r, k), val: r.val, pct: val ? r.val / val * 100 : 0, ver: "pos:" + r.pos.id, verTxt: "Ver la ficha",
      hijos: parado ? [{ nombre: "Dinero parado", val: r.val }] : b >= 0 ? [{ nombre: "Aportado", val: r.inv, c: 19, color: "var(--tuyo)" }, { nombre: "Del mercado", val: b, c: 18, color: "var(--mercado)" }] : [{ nombre: "Queda de lo aportado", val: r.val, c: 19, color: "var(--tuyo)" }, { nombre: "Has perdido", val: 0, c: 17, color: "var(--neg)", texto: eurS(b), pct: r.inv ? pctSigno(b / r.inv * 100) : "" }] };
  }), { uno: "posición", varios: "posiciones", hoja: true }) + "</div>");
  /* Un segundo corte del mismo grupo: dentro de una familia, por tipo; dentro de un tipo, por proveedor; si no, por moneda. */
  var dim2 = dim === "familia" ? "tipo" : dim === "tipo" || dim === "moneda" || dim === "riesgo" ? "proveedor" : "tipo";
  var sub = {}; filas.forEach(function (r) {
    var k = claveGrupo(r.pos, dim2), obj = dim2 === "tipo" ? tipoDe(S, r.pos) : porId(S.proveedores, r.pos.providerId);
    if (!sub[k]) sub[k] = { nombre: obj ? obj.nombre || obj.name : (dim2 === "tipo" ? "Sin tipo" : "Sin proveedor"), val: 0, color: obj && obj.color ? "var(--c" + obj.color + ")" : "var(--ink-3)" };
    sub[k].val += r.val;
  });
  var subs = Object.keys(sub).map(function (k) { return sub[k]; }).sort(function (a, b) { return b.val - a.val; });
  if (subs.length > 1) cuerpo += bloque("Por " + NOMBRE_DIM[dim2].toLowerCase(), '<div class="panel pad">' + subs.map(function (s) {
    return '<div class="barra-rep"><div class="barra-l"><span>' + esc(s.nombre) + '</span><span class="num">' + eur(s.val) + " · " + pct(s.val / val * 100) + '</span></div><span class="barra"><i style="width:' + (s.val / val * 100).toFixed(1) + "%;background:" + s.color + '"></i></span></div>';
  }).join("") + "</div>");
  /* Evolución del grupo en tus cortes */
  var cs = cortesOrdenados(S).map(function (c) { var v = 0, i = 0; filasCorte(S, c).forEach(function (r) { if (claveGrupo(r.pos, dim) === id) { v += r.val; i += r.inv; } }); return { d: c.date, v: v, i: i }; }).filter(function (q) { return q.v > 0; });
  if (cs.length > 1) {
    var hudG = /^(familia|tipo|proveedor)$/.test(dim) ? hudBoton(dim + ":" + id, "la evolución de " + g.grupo.nombre) : "";
    cuerpo += bloque("Evolución", '<div class="panel pad">' + graficoPeque(cs, "ev-" + dim + "-" + id, hudG ? dim + ":" + id : "", "Evolución de " + g.grupo.nombre) + "</div>", hudG);
  }
  cuerpo += bloque("Posiciones", '<div class="panel lista">' + filas.map(function (r, k) {
    return '<button type="button" class="fila" data-h="pos:' + r.pos.id + '">' + identidadPos(r.pos) + '<span class="txt"><strong>' + esc(r.pos.name) + "</strong><small>" + pct(r.val / val * 100) + " del grupo · " + pct(tot ? r.val / tot * 100 : 0) + " de todo</small></span>" +
      '<span class="der"><span class="num">' + eur(r.val) + '</span><small class="num ' + sgn(r.val - r.inv) + '">' + (esParado(S, r.pos) ? "" : eurS(r.val - r.inv)) + "</small></span></button>";
  }).join("") + "</div>");
  abrirHoja(NOMBRE_DIM[dim] + " · " + g.grupo.nombre, cuerpo, { alAccion: function (a) { if (a.indexOf("pos:") === 0) hojaVerPos(a.slice(4)); } });
}
ACC_EXTRA.grupo = hojaGrupo;
