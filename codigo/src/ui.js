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
function ocultarAviso() { var el = $("#aviso"); el.classList.remove("on"); clearTimeout(_avisoT); setTimeout(function () { if (!el.classList.contains("on")) el.hidden = true; }, 300); }
function avisar(texto, deshacer, boton) {
  var el = $("#aviso");
  el.innerHTML = "<span>" + esc(texto) + "</span>" + (deshacer ? '<button type="button">' + (boton || "Deshacer") + '</button>' : "");
  el.hidden = false;
  requestAnimationFrame(function () { el.classList.add("on"); });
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
  return u ? "url(" + u + ")" : DEGRADADOS[f.id];
}
/* 2.4 · «Cielo arriba, lente abajo». Opacidad mínima de la lente para cada foto y franja (texto AA en el 95 % de los
   píxeles, con 2 puntos de margen). Contraste extra suma .25 (máximo .92). Se calcula aquí y no con un var() que se
   refiera a sí mismo: en CSS eso invalida la variable. */
var ALFA_LENTE = { sydney: { amanecer: .59, dia: .59, atardecer: .53, noche: .42 }, manhattan: { amanecer: .58, dia: .58, atardecer: .54, noche: .42 },
  santorini: { amanecer: .54, dia: .57, atardecer: .43, noche: .42 }, lauterbrunnen: { amanecer: .61, dia: .62, atardecer: .42, noche: .42 } };
var FRANJA_CSS = { amanecer: "alba", dia: "dia", atardecer: "tarde", noche: "noche" };
function alfaLente(f) {
  var claro = f.id === "amanecer" || f.id === "dia", lugar = (S && S.settings.fondo) || "sydney", a;
  if (lugar === "mias") { var al = (S.settings.fondoAlfa || {})[FRANJA_FOTO[f.id]]; a = al != null ? al : (claro ? .62 : .5); }
  else a = ((ALFA_LENTE[lugar] || ALFA_LENTE.sydney)[f.id]) || (claro ? .57 : .42);
  var extra = (S && S.settings.contraste) || (window.matchMedia && matchMedia("(prefers-contrast: more)").matches);
  return Math.min(.92, a + (extra ? .25 : 0));
}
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
var _pieCache = {};
function colorPie(fondo, html) {
  if (!fondo) return;
  var u = (fondo.style.backgroundImage || "").replace(/^url\(["']?/, "").replace(/["']?\)$/, "");
  var tema = html.dataset.tema, A = parseFloat(html.style.getPropertyValue("--a-lente")) || .5, clave = u.slice(-64) + tema + A;
  var poner = function (rgb) { html.style.backgroundColor = "rgb(" + rgb.join(",") + ")"; html.style.setProperty("--pie-rgb", rgb.join(",")); var m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = "rgb(" + rgb.join(",") + ")"; };
  if (_pieCache[clave]) return poner(_pieCache[clave]);
  if (!u || u.indexOf("gradient") >= 0) return;
  var img = new Image();
  img.onload = function () {
    try {
      var cv = document.createElement("canvas"); cv.width = 24; cv.height = 52; var cx = cv.getContext("2d"); cx.drawImage(img, 0, 0, 24, 52);
      var d = cx.getImageData(0, 46, 24, 6).data, s = [0, 0, 0];
      for (var i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; }
      var n = d.length / 4, foto = s.map(function (x) { return x / n; });
      var base = tema === "claro" ? [250, 249, 246] : [4, 6, 10], lente = tema === "claro" ? [250, 249, 246] : [14, 19, 26];
      var velo = foto.map(function (c, k) { return .45 * base[k] + .55 * c; });
      var rgb = velo.map(function (c, k) { return Math.round(A * lente[k] + (1 - A) * c); });
      _pieCache[clave] = rgb; poner(rgb);
    } catch (e) {}
  };
  img.src = u;
}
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

/* ---------- Menú rápido en rueda [C1, A3 · 2.4 fase 3.2] ----------
   Cuatro sectores: Foto (izquierda), Salió (arriba), Moví (derecha) y Entró (abajo).
   Se abre tirando hacia abajo (la rueda sale bajo el dedo y se elige por el ángulo) o con el «+» de la barra (rueda fija). */
var UMBRAL_TIRAR = 78, RUEDA_R = 140, RUEDA_RI = 62, RUEDA_CENTRO = 38;
var RUEDA = [
  { id: "foto", dir: 180, ic: "fotoMes", corto: "Foto", largo: "Foto del mes", linea: "Apunta lo que vale cada cosa hoy" },
  { id: "salio", dir: 270, ic: "salio", corto: "Salió", largo: "Salió dinero", linea: "Sale de tus cosas · tu aportado baja lo que costó" },
  { id: "movi", dir: 0, ic: "movi", corto: "Moví", largo: "Moví dinero", linea: "Entre tus cosas: compra, venta, traspaso" },
  { id: "entro", dir: 90, ic: "entro", corto: "Entró", largo: "Entró dinero", linea: "Dinero nuevo · tu aportado sube" }
];
function accionRueda(id) {
  if (id === "foto") return flujoCorte();
  if (id === "salio") return flujoMovimiento(null, { verbo: "salio" });
  if (id === "movi") return flujoMovimiento(null, { verbo: "movi" });
  if (id === "entro") return flujoMovimiento(null, { verbo: "entro" });
}
function sectorRueda(dir) {
  var R = RUEDA_R, r = RUEDA_RI, c = R, a1 = (dir - 37.5) * Math.PI / 180, a2 = (dir + 37.5) * Math.PI / 180;
  var p = function (rad, a) { return (c + rad * Math.cos(a)).toFixed(2) + " " + (c + rad * Math.sin(a)).toFixed(2); };
  return "M" + p(R, a1) + "A" + R + " " + R + " 0 0 1 " + p(R, a2) + "L" + p(r, a2) + "A" + r + " " + r + " 0 0 0 " + p(r, a1) + "Z";
}
var _rueda = null;
function fotoToca() { try { return loProximo(S).some(function (x) { return x.id === "corte"; }); } catch (e) { return false; } }
function montarRueda() {
  if (_rueda) return _rueda;
  var velo = document.createElement("div"); velo.id = "rueda-velo"; velo.hidden = true;
  var w = document.createElement("div"); w.id = "rueda"; w.hidden = true;
  var R = RUEDA_R, mid = (RUEDA_R + RUEDA_RI) / 2;
  w.innerHTML = '<div class="rueda-tit"><b>¿Qué apuntas?</b><small>Toca una opción. También sale tirando hacia abajo.</small></div>' +
    '<div class="rueda" role="menu" aria-label="¿Qué apuntas?">' + RUEDA.map(function (o, i) {
      var d = sectorRueda(o.dir), a = o.dir * Math.PI / 180, x = R + mid * Math.cos(a), y = R + mid * Math.sin(a);
      return '<button type="button" role="menuitem" class="rueda-sec" data-r="' + o.id + '" style="--i:' + i + ";clip-path:path('" + d + "');-webkit-clip-path:path('" + d + "')\" aria-label=\"" + o.largo + '">' +
        '<svg class="rs-fondo" viewBox="0 0 ' + 2 * R + " " + 2 * R + '" aria-hidden="true"><path d="' + d + '"/></svg>' +
        '<span class="rs-et" style="left:' + x.toFixed(1) + "px;top:" + y.toFixed(1) + 'px">' + icono(o.ic, 24) + "<b>" + o.corto + "</b>" + (o.id === "foto" ? '<i class="rs-punto" hidden></i>' : "") + "</span></button>";
    }).join("") + '<button type="button" class="rueda-centro" aria-label="Cerrar" tabindex="-1"></button></div>' +
    '<div class="rueda-info" aria-live="polite"><b></b><small></small></div>';
  $("#app").insertBefore(velo, $("#tabbar")); document.body.appendChild(w);
  var st = { abierta: false, modo: null, cx: 0, cy: 0, sel: -1, salio: false, fijadaEn: 0, foco: null };
  var info = function (i) {
    var o = RUEDA[i]; w.querySelector(".rueda-info b").textContent = o ? o.largo : ""; w.querySelector(".rueda-info small").textContent = o ? o.linea : "";
    w.classList.toggle("con-info", !!o);
  };
  var marcar = function (i) {
    if (i === st.sel) return; st.sel = i;
    w.querySelectorAll(".rueda-sec").forEach(function (b, k) { b.classList.toggle("on", k === i); });
    w.classList.toggle("eligiendo", i >= 0); info(i);
  };
  var colocar = function (x, y, modo) {
    var bar = $("#tabbar").getBoundingClientRect(), safeT = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--safe-t")) || 0;
    /* Decisión de Joan (27 nov 2026): la rueda sale siempre centrada en la pantalla, con el «+» y con el gesto. */
    var topMin = Math.max(16, safeT + 8) + R + 70, bajoMax = bar.top - 16 - R - 56;
    var cx = window.innerWidth / 2, cy = window.innerHeight / 2;
    cy = Math.min(Math.max(cy, topMin), Math.max(topMin, bajoMax));
    st.cx = cx; st.cy = cy; w.style.setProperty("--cx", cx + "px"); w.style.setProperty("--cy", cy + "px");
  };
  var abrir = function (x, y, modo) {
    st.abierta = true; st.modo = modo; st.sel = -1; st.salio = false; st.foco = document.activeElement; st.ox = x; st.oy = y;
    colocar(x, y, modo);
    w.querySelector(".rs-punto").hidden = !fotoToca();
    w.querySelectorAll(".rueda-sec").forEach(function (b) { b.classList.remove("on"); });
    w.classList.remove("eligiendo", "con-info", "on"); w.classList.toggle("fija", modo === "fija"); w.classList.toggle("gesto", modo === "gesto");
    velo.hidden = false; w.hidden = false; void w.offsetWidth; w.classList.add("on"); velo.classList.add("on");
    document.body.classList.add("con-rueda");
    var mas = document.querySelector("#tabbar .mas"); if (mas) { mas.classList.add("abierto"); mas.setAttribute("aria-expanded", "true"); mas.setAttribute("aria-label", "Cerrar"); }
    if (modo === "fija") fijar(true);
  };
  var fijar = function (inicial) {
    st.modo = "fija"; st.fijadaEn = Date.now(); w.classList.add("fija"); w.classList.remove("gesto");
    if (!inicial) marcar(-1);
    ponerHapticos();
    setTimeout(function () { var b = w.querySelector('.rueda-sec[data-r="foto"]'); if (b && st.abierta) b.focus({ preventScroll: true }); }, 30);
  };
  var cerrar = function (sinFoco) {
    if (!st.abierta) return; st.abierta = false;
    w.classList.remove("on"); velo.classList.remove("on"); document.body.classList.remove("con-rueda");
    var mas = document.querySelector("#tabbar .mas"); if (mas) { mas.classList.remove("abierto"); mas.setAttribute("aria-expanded", "false"); mas.setAttribute("aria-label", "Apuntar"); }
    setTimeout(function () { if (!st.abierta) { w.hidden = true; velo.hidden = true; } }, 260);
    if (!sinFoco && st.modo === "fija" && mas) mas.focus({ preventScroll: true });
  };
  var elegir = function (i) { var o = RUEDA[i]; cerrar(true); if (o) accionRueda(o.id); };
  /* Con la rueda centrada, en el gesto cuenta hacia dónde llevas el dedo desde donde se abrió (a partir de 62 px). */
  var porDedo = function (x, y) {
    var dx = x - st.ox, dy = y - st.oy, d = Math.sqrt(dx * dx + dy * dy);
    if (d < RUEDA_RI) return -1;
    st.salio = true;
    var ang = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360, mejor = -1, md = 1e9;
    RUEDA.forEach(function (o, k) { var df = Math.abs(((ang - o.dir + 540) % 360) - 180); if (df < md) { md = df; mejor = k; } });
    return mejor;
  };
  w.addEventListener("click", function (e) {
    if (st.modo !== "fija" || Date.now() - st.fijadaEn < 400) return;
    var b = e.target.closest(".rueda-sec");
    if (b) return elegir(RUEDA.map(function (o) { return o.id; }).indexOf(b.dataset.r));
    if (e.target.closest(".rueda-centro") || !e.target.closest(".rueda")) cerrar();
  });
  velo.addEventListener("click", function () { if (st.modo === "fija" && Date.now() - st.fijadaEn > 400) cerrar(); });
  w.addEventListener("mouseover", function (e) { if (st.modo !== "fija") return; var b = e.target.closest(".rueda-sec"); info(b ? RUEDA.map(function (o) { return o.id; }).indexOf(b.dataset.r) : -1); });
  w.addEventListener("focusin", function (e) { var b = e.target.closest(".rueda-sec"); if (b) info(RUEDA.map(function (o) { return o.id; }).indexOf(b.dataset.r)); });
  document.addEventListener("keydown", function (e) {
    if (!st.abierta) return;
    if (e.key === "Escape") { e.preventDefault(); return cerrar(); }
    var dir = { ArrowLeft: "foto", ArrowUp: "salio", ArrowRight: "movi", ArrowDown: "entro" }[e.key];
    if (dir) { e.preventDefault(); var b = w.querySelector('.rueda-sec[data-r="' + dir + '"]'); if (b) b.focus(); }
    if (e.key === "Tab") { /* el foco no sale de la rueda mientras está abierta */
      var bs = Array.prototype.slice.call(w.querySelectorAll(".rueda-sec")), i = bs.indexOf(document.activeElement);
      e.preventDefault(); bs[(i + (e.shiftKey ? bs.length - 1 : 1)) % bs.length].focus();
    }
  });
  _rueda = { abrir: abrir, cerrar: cerrar, fijar: fijar, marcar: marcar, porDedo: porDedo, elegir: elegir, st: st, el: w };
  return _rueda;
}
function abrirRuedaFija() {
  var r = montarRueda(); if (r.st.abierta) return r.cerrar();
  if (!$("#hoja").hidden || !$("#flujo").hidden || $("#cerrojo") || $("#cine")) return;
  r.abrir(window.innerWidth / 2, 0, "fija");
}
function montarTirar() {
  var app = desplazador(), ind = document.createElement("div");
  ind.id = "tirar"; ind.setAttribute("aria-hidden", "true");
  ind.innerHTML = '<span class="bola">' + icono("mas", 22) + "</span>";
  document.body.appendChild(ind);
  var rueda = montarRueda();
  /* Nunca zoom: ni doble toque ni pellizco (salvo en el visor de fotos). */
  document.addEventListener("gesturestart", function (e) { if (!e.target.closest("#visor")) e.preventDefault(); });
  document.addEventListener("dblclick", function (e) { if (!e.target.closest("#visor")) e.preventDefault(); }, { passive: false });
  var y0 = null, x0 = 0, d = 0, modo = null;
  var libre = function (e) {
    if (!$("#hoja").hidden || !$("#flujo").hidden || $("#cine") || $("#cerrojo") || rueda.st.abierta) return false;
    if (["inicio", "patrimonio", "objetivos", "imagine"].indexOf(ui.tab) < 0) return false;
    if (e.target.closest(".item, input, textarea, select, .bandeja, .herramientas, .tabbar")) return false;
    if (ui.tab === "objetivos" && ui.herr === "dibujar") return false;
    return app.scrollTop <= 0;
  };
  var limpiar = function () { ind.classList.remove("on", "listo"); ind.style.setProperty("--d", "0px"); ind.style.setProperty("--k", "0"); };
  app.addEventListener("touchstart", function (e) { if (e.touches.length === 1 && libre(e)) { y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; d = 0; modo = "tirar"; } else y0 = null; }, { passive: true });
  app.addEventListener("touchmove", function (e) {
    if (y0 == null) return;
    var t = e.touches[0], y = t.clientY;
    if (modo === "rueda") { if (e.cancelable) e.preventDefault(); return rueda.marcar(rueda.porDedo(t.clientX, y)); }
    var dy = y - y0, dxT = t.clientX - x0;
    if (_gestoEje === "h" || (dy < UMBRAL_TIRAR && Math.abs(dxT) > Math.abs(dy))) { if (d) { limpiar(); d = 0; } y0 = null; return; } /* es un deslizar de lado */
    if (dy <= 0 || app.scrollTop > 0) { if (d) { limpiar(); d = 0; } y0 = dy <= 0 ? y0 : null; return; }
    /* Mientras se tira, el fondo se queda quieto: solo baja el círculo, con muelle. Sin vibración (iOS 26.5). */
    if (e.cancelable) e.preventDefault();
    d = 120 * (1 - Math.exp(-dy / 140));
    var k = Math.min(1, d / UMBRAL_TIRAR);
    ind.classList.add("on"); ind.style.setProperty("--d", d.toFixed(1) + "px"); ind.style.setProperty("--k", k.toFixed(3));
    if (dy >= UMBRAL_TIRAR) { modo = "rueda"; limpiar(); rueda.abrir(t.clientX, y, "gesto"); }
  }, { passive: false });
  var soltar = function () {
    if (y0 == null) return;
    y0 = null; limpiar();
    if (modo !== "rueda") { modo = null; return; }
    modo = null;
    var st = rueda.st;
    if (st.sel >= 0) return rueda.elegir(st.sel);   /* soltar sobre un sector: abre su flujo */
    if (!st.salio) return rueda.fijar();             /* soltar en el centro sin haber salido: se queda fija para tocar */
    rueda.cerrar(true);                              /* soltar en el centro después de señalar: cancela */
  };
  app.addEventListener("touchend", soltar, { passive: true });
  app.addEventListener("touchcancel", function () { if (y0 != null) { y0 = null; limpiar(); if (modo === "rueda") rueda.cerrar(true); modo = null; } }, { passive: true });
  /* En el ordenador: las teclas «+» y «n» abren la rueda fija. */
  document.addEventListener("keydown", function (e) {
    if ((e.key === "+" || e.key === "n") && !e.target.closest("input, textarea, select") && $("#hoja").hidden && $("#flujo").hidden && !$("#cerrojo") && !rueda.st.abierta) { e.preventDefault(); abrirRuedaFija(); }
  });
}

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

function pintar(animar) {
  aplicarTema();
  var abierta = _rueda && _rueda.st.abierta;
  $("#tabbar").innerHTML = BARRA.map(function (id) {
    if (id === "+") return '<button type="button" class="mas' + (abierta ? " abierto" : "") + '" data-a="dime" aria-haspopup="dialog" aria-expanded="' + !!abierta + '" aria-label="' + (abierta ? "Cerrar" : "Apuntar") + '"><span class="mas-c">' + icono("mas", 26) + "</span></button>";
    var t = TABS.filter(function (x) { return x.id === id; })[0];
    return '<button type="button" data-a="tab:' + t.id + '" class="' + (ui.tab === t.id ? "on" : "") + '"' +
      (ui.tab === t.id ? ' aria-current="page"' : "") + ">" + icono(t.ic, 26) + "<span>" + t.nombre + "</span></button>";
  }).join("");
  var v = VISTAS[ui.tab]();
  document.body.classList.toggle("con-lienzo", !!v.lienzo);
  document.body.classList.toggle("en-inicio", !!v.inicio);
  /* Patrimonio: al desplazar, la cabecera se pliega a una barra compacta bajo la isla, con la cifra a 20 px */
  var pl = $("#plegada"); if (!pl) { pl = document.createElement("div"); pl.id = "plegada"; pl.setAttribute("aria-hidden", "true"); $("#app").insertBefore(pl, $("#tabbar")); desplazador().addEventListener("scroll", function () { document.body.classList.toggle("plegada", !!$("#plegada").dataset.on && desplazador().scrollTop > 150); }, { passive: true }); }
  pl.dataset.on = v.plegable ? "1" : "";
  if (v.plegable) { var ucP = estadoAlDia(S), tP = totales(S, ucP), mP = ui.hacienda && ucP ? tP.val - impuestoLatente(S, ucP).total - comisionSalida(S, ucP) : tP.val; pl.innerHTML = '<span class="k">Patrimonio</span><b class="num">' + eur(mP) + "</b>"; }
  document.body.classList.toggle("plegada", !!v.plegable && desplazador().scrollTop > 150);
  var f = franja();
  var cielo = $("#cielo");
  cielo.className = "cielo" + (v.cieloAlto ? " alto" : "");
  cielo.style.backgroundImage = "none";
  cielo.innerHTML = v.cielo;
  var main = $("#vista");
  main.innerHTML = v.html;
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
  setTimeout(function () { var p = document.createElement("i"); p.className = "pildora-movil"; p.style.cssText = "left:" + x.l + "px;top:" + x.t + "px;width:" + x.w + "px;height:" + x.h + "px"; bar.insertBefore(p, bar.firstChild); bar.classList.add("desliza"); void p.offsetWidth; p.style.transition = "transform .5s var(--c-muelle)"; p.style.transform = "translate3d(" + (y.l - x.l) + "px,0,0)"; setTimeout(function () { if (!p.isConnected) return; p.remove(); bar.classList.remove("desliza"); }, 470); }, 0);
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
function anillo(grupos, total, conTotal, dim, objetivo) {
  var R = 60, L = 2 * Math.PI * R, acc = 0;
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
  var segs = grupos.map(function (g) {
    var frac = total ? g.val / total : 0, largo = Math.max(0, frac * L - (grupos.length > 1 ? 2 : 0));
    var s = '<circle class="seg" cx="74" cy="74" r="' + R + '" fill="none" stroke="' +
      (g.grupo.color ? "var(--c" + g.grupo.color + ")" : "var(--ink-3)") + '" stroke-width="20" stroke-dasharray="' + largo.toFixed(2) + " " + L.toFixed(2) +
      '" stroke-dashoffset="' + (-acc).toFixed(2) + '"' + (ui.filtro && ui.filtro !== g.grupo.id ? ' opacity=".25"' : "") + "/>";
    acc += frac * L; return s;
  }).join("");
  var leyenda = grupos.map(function (g) {
    /* Una sola diana por fila [A7]: toda la fila abre el grupo (o filtra si no hay nada dentro que ver). */
    var abre = dim && g.n > 1, accion = abre ? "grupo:" + dim + ":" + esc(g.grupo.id) : conTotal ? "" : "filtro:" + esc(g.grupo.id);
    var dentro = abre ? '<span class="entrar" aria-hidden="true"><span class="num">' + g.n + "</span>" + icono("adelante", 14) + "</span>" : '<span class="entrar vacio-e"></span>';
    return '<div class="ley-fila"' + (ui.filtro && ui.filtro !== g.grupo.id ? ' style="opacity:.45"' : "") + '><button type="button" data-a="' + accion + '" aria-label="' + esc(g.grupo.nombre) + ", " + pct(g.peso) + (abre ? ". Ver lo que hay dentro" : "") + '">' +
      '<i class="pt" style="background:' + (g.grupo.color ? "var(--c" + g.grupo.color + ")" : "var(--ink-3)") + '"></i>' +
      '<span class="n">' + esc(g.grupo.nombre) + '</span><span class="num">' + pct(g.peso) + (objetivo ? '<small class="obj-pct"> → ' + Math.round(objetivo[g.grupo.id] || 0) + " %</small>" : "") + "</span>" + dentro + "</button></div>";
  }).join("");
  return '<div class="reparto"><div class="anillo"><svg width="148" height="148" viewBox="0 0 148 148">' +
    '<circle cx="74" cy="74" r="60" fill="none" stroke="var(--surface-3)" stroke-width="20"/>' + segs + aro + "</svg>" +
    '<div class="centro"><div>' + (conTotal && grupos[0] ? '<b class="num">' + pct(grupos[0].peso) + "</b>" + esc(grupos[0].grupo.nombre) : '<b class="num">' + grupos.length + "</b>" + (grupos.length === 1 ? "grupo" : "grupos")) + "</div></div></div>" +
    '<div class="leyenda">' + leyenda + "</div></div>" + (objetivo ? '<p class="tiny" style="margin:10px 2px 0">Aro fino: tu objetivo</p>' : "");
}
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
function evolucion(alto, rango) {
  var cs = cortesEnRango(rango);
  if (cs.length < 2) return "";
  /* La línea de lo aportado acumula lo que entró de tu bolsillo: una venta con ganancia no la sube. */
  var acum = 0;
  var pts = cs.map(function (c, k) { var t = totales(S, c); acum = k ? acum + cambioEntre(S, cs[k - 1], c).tuyo : t.inv; return { d: c.date, v: t.val, i: acum }; });
  var W = 320, H = alto || 90, max = Math.max.apply(null, pts.map(function (p) { return Math.max(p.v, p.i); })), min = Math.min.apply(null, pts.map(function (p) { return Math.min(p.v, p.i); }));
  if (max === min) { max += 1; min -= 1; }
  var x = function (k) { return 4 + k / (pts.length - 1) * (W - 8); };
  var y = function (v) { return 6 + (1 - (v - min) / (max - min)) * (H - 12); };
  var linea = function (campo) { return pts.map(function (p, k) { return (k ? "L" : "M") + x(k).toFixed(1) + " " + y(p[campo]).toFixed(1); }).join(""); };
  var area = linea("v") + "L" + x(pts.length - 1).toFixed(1) + " " + H + "L" + x(0).toFixed(1) + " " + H + "Z";
  var gid = "ga" + Math.round(Math.random() * 1e6);
  return '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" height="' + H + '" preserveAspectRatio="none" role="img" aria-label="Evolución del patrimonio">' +
    '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".26"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>' +
    '<path d="' + area + '" fill="url(#' + gid + ')"/>' +
    '<path d="' + linea("i") + '" fill="none" stroke="var(--tuyo)" stroke-width="1.5" stroke-dasharray="2 4" vector-effect="non-scaling-stroke"/>' +
    '<path' + (esNuevo("evo:" + (rango || "todo") + ":" + H, pts[0].d + "|" + pts[pts.length - 1].d + "|" + pts[pts.length - 1].v) ? ' class="traza-linea" pathLength="1"' : "") + ' d="' + linea("v") + '" fill="none" stroke="var(--accent)" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>' +
    '<div class="tiny" style="display:flex;justify-content:space-between;margin-top:6px"><span>' + mesAnio(pts[0].d) + '</span><span>— vale · ··· aportado</span><span>' + mesAnio(pts[pts.length - 1].d) + "</span></div>";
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
    cambio = '<div class="frase ini-cambio"><b class="num ' + sgn(ch.total) + '">' + eurS(ch.total) + "</b> desde la foto de " + MESES[fechaDe(ref.date).getMonth()] +
      '<div class="ini-partes"><span><i class="pt-tuyo"></i><span class="num">' + eurS(ch.tuyo) + '</span> tuyos</span> · <span><i class="pt-mercado"></i><span class="num">' + eurS(ch.mercado) + "</span> del mercado</span></div></div>";
  } else if (!uc) cambio = '<div class="frase">' + (S.posiciones.length ? "Aún no has apuntado lo que vale cada cosa." : "Empieza añadiendo lo primero que tienes.") + "</div>";
  else cambio = '<div class="frase">Tu primera foto. A partir de la siguiente verás cómo cambia.</div>';
  var cp = uc ? copilotoInicio() : null, visto = cp ? cifraAlAbrir(cp) : t.val, tareas = tareasInicio();
  var estado = S.posiciones.length && uc ? '<div class="cp-estado"><i class="' + (tareas.length ? "hay" : "") + '"></i>Revisado ahora · ' + (tareas.length ? '<button type="button" class="cp-ponme" data-a="alDia">' + tareas.length + (tareas.length === 1 ? " cosa" : " cosas") + " para ti ›</button>" : "todo al día") + "</div>" : "";
  var cielo = '<button type="button" class="ir-ajustes" data-a="tab:ajustes" aria-label="Ajustes' + (hayNovedades() ? ", hay novedades" : "") + '">' + icono("rueda", 22) + (hayNovedades() ? '<i class="punto-nuevo"></i>' : "") + '</button><div class="saludo"><span>' + fechaTxt + '</span></div><div class="hola">' + f.saludo + nombre + "</div>" + estado +
    '<div class="ini-cifra"><div class="k">Tu patrimonio hoy</div>' +
    (uc ? '<button type="button" class="cifra-grande" id="cifra" data-valor="' + t.val + '" data-a="desglose:patrimonio" aria-label="Tu patrimonio hoy, ' + esc(eur(t.val, 2).replace("€", "euros")) + '. Ver de dónde sale">' + cifraONada(cifraPartida(visto)) + "</button>"
      : '<div class="cifra-grande" id="cifra" data-valor="' + t.val + '">' + cifraPartida(t.val) + "</div>") + chipIncognito() + (cp ? '<div class="ini-chips">' + chipCambio(cp) + chipTuyo(uc, t) + "</div>" : "") + cambio + (uc ? lineaPrecios() : "") + "</div>" + miniTendencia();

  var html = cp ? tarjetaNuevo(cp) : "";
  if (tareas.length) {
    var x0 = tareas[0];
    /* «Lo que toca»: una tarjeta con borde del acento y una sola acción principal */
    html += '<div class="lo-que-toca"><div class="k">Lo que toca</div><div class="lqt-fila"><span class="dot">' + icono(iconoTarea(x0), 20) + '</span><span class="txt"><b>' + esc(x0.texto) + "</b>" + (x0.sub ? "<small>" + esc(x0.sub) + "</small>" : "") + "</span></div>" +
      (x0.tipo === "aportacion" ? botonesAportacion(x0.plId, "data-a") : x0.tipo === "cargo" ? botonesCargo(x0.posId, "data-a") :
      '<button type="button" class="btn prim ancho" data-a="' + x0.accion + '">' + esc(x0.boton || "Ver") + "</button>") + "</div>";
    var resto = tareas.slice(1, 3);
    if (resto.length) html += '<div class="panel lista proximo">' + resto.map(function (x) { return filaTarea(x, "data-a"); }).join("") + "</div>";
    if (tareas.length > 1) html += '<button type="button" class="btn ancho ini-aldia" data-a="alDia">' + icono("check", 18) + "Ponme al día · " + tareas.length + " cosas</button>";
    if (tareas.length > 3) html += '<button type="button" class="textlink ver-todo" data-a="proximoTodo">Ver todo · ' + tareas.length + "</button>";
  }
  html += filaCopiloto();
  html += loQueNoSe(uc);
  var foco = objetivosEnFoco(3);
  if (foco.length) html += bloque("En foco", '<div class="panel lista">' + foco.map(function (o) {
    var tx = textosObjetivo(o), c = colorObj(o), frac = o.clase === "vida" && !o.repite && tx.p.meta;
    return '<button type="button" class="fila" data-a="verObj:' + o.id + '"><span class="emo-fila" style="background:' + rgba(c, 0.18) + '">' + esc(o.emoji || "🎯") + '</span><span class="txt"><strong>' + esc(tituloVisible(o.titulo)) + "</strong><small>" + esc(tx.sub.replace(/^faltan/, "te faltan")) + masCerca(o, cp) + "</small></span>" +
      '<span class="der"><span class="num">' + (frac ? tx.p.actual + "/" + tx.p.meta : tx.pct + " %") + '</span><span class="barra fina"><i style="width:' + tx.pct + "%;background:" + c + '"></i></span></span></button>';
  }).join("") + "</div>" + focoMesHTML(objetivosEnFoco(50)), '<button class="textlink" data-a="tab:objetivos">Objetivos</button>');
  html += bloqueProximoMes();
  if (uc) { var r = racha(S); if (r >= 2) html += '<p class="racha ini-racha">' + icono("racha", 16) + '<span><b class="num">' + r + "</b> meses seguidos con tu foto</span></p>"; }
  if (!S.posiciones.length) html += vacioInicio();
  return { cielo: cielo, cieloAlto: false, inicio: true, html: html, despues: function () { if (cp) copilotoMover(cp); } };
};
/* C1 · Lo que sería tuyo si lo vendieras todo hoy, siempre junto a la cifra */
function chipTuyo(uc, t) { var neto = t.val - impuestoLatente(S, uc).total - comisionSalida(S, uc); return neto === t.val ? "" : '<button type="button" class="chip chip-tuyo" data-a="desglose:hacienda" aria-label="Tuyo si vendieras hoy, ' + esc(eur(neto)) + '. Ver de dónde sale">tuyo <b class="num">' + eur(neto) + "</b></button>"; }
/* Minigráfico de 12 meses: «vale» continua, «pusiste» punteada y, entre ambas, lo del mercado al 16 %. */
function tareasInicio() {
  var l = loProximo(S), tp = tareaPlan(), ta = tareaTuAnio(), mr = motivoPorRevisar(S);
  if (tp && !l.some(function (x) { return x.tipo === "aportacion"; })) { tp.prio = 25; l.push(tp); }
  if (ta) { ta.prio = 15; l.push(ta); }
  var tr = tareaRenta(); if (tr) l.push(tr);
  if (mr) l.push({ id: "motivo", prio: 90, texto: "¿Sigue valiendo tu motivo para " + mr.pos.name + "?", sub: "«" + mr.pos.motivo.slice(0, 60) + (mr.pos.motivo.length > 60 ? "…" : "") + "»", accion: "motivo:" + mr.pos.id });
  return ordenarProximo(l);
}
function iconoTarea(x) { return { cargoSi: "moneda", nuevaPos: "mas", corte: "fotoMes", copia: "compartir", monedas: "moneda", plan: "grafica", planMes: "grafica", tuAnio: "estrella", borradorRenta: "moneda", motivo: "corazon", verObj: "diana", apoSi: "repetir", partidas: "editar", verPos: "aviso", tab: "aviso" }[x.accion.split(":")[0]] || "punto"; }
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
  var acum = 0, pts = cs.map(function (c, k) { var tt = totales(S, c); acum = k ? acum + cambioEntre(S, cs[k - 1], c).tuyo : tt.inv; return { v: tt.val, i: acum }; });
  var hoyE = estadoAlDia(S); if (hoyE && hoyE.provisional) { var th = totales(S, hoyE); pts.push({ v: th.val, i: acum + cambioEntre(S, cs[cs.length - 1], hoyE).tuyo }); }
  var W = 350, H = 76, max = -Infinity, min = Infinity;
  pts.forEach(function (p) { max = Math.max(max, p.v, p.i); min = Math.min(min, p.v, p.i); });
  if (max === min) { max += 1; min -= 1; }
  var x = function (k) { return 3 + k / (pts.length - 1) * (W - 14); }, y = function (v) { return 8 + (1 - (v - min) / (max - min)) * (H - 24); };
  var lin = function (c) { return pts.map(function (p, k) { return (k ? "L" : "M") + x(k).toFixed(1) + " " + y(p[c]).toFixed(1); }).join(""); };
  var dif = pts[pts.length - 1].v - pts[0].v, meses = Math.round((fechaDe(hoyISO()) - fechaDe(cs[0].date)) / 2.63e9);
  return '<div class="mini-tend" role="button" tabindex="0" data-hudabre="total" aria-label="Ver tu patrimonio a pantalla completa"><div class="tend-dib">' + arena("linea", { v: pts.map(function (p) { return (p.v - min) / (max - min); }), vibra: 1 }, { k: "linea", principal: true, clase: "ar-todo" }) + '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="Tendencia de 12 meses: lo que vale y lo aportado"><path d="' + lin("i") + '" fill="none" stroke="var(--tuyo)" stroke-width="1.5" stroke-dasharray="2 3" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg></div>' +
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
function ultimosMovimientos(n) {
  var l = S.movimientos.map(function (m) { return { d: m.date, c: m.createdAt || "", m: m }; }).concat(S.ingresos.map(function (i) { return { d: i.date, c: i.createdAt || "", i: i }; }))
    .sort(function (a, b) { return a.d !== b.d ? (a.d < b.d ? 1 : -1) : (a.c < b.c ? 1 : -1); }).slice(0, n);
  return l.map(function (x) {
    if (x.i) {
      var f = porId(S.fuentes, x.i.sourceId) || { nombre: "Ingreso", icono: "ingreso" };
      return '<button class="fila" data-a="editIng:' + x.i.id + '">' + insignia(f.icono, "circulo", 7, 36) + '<span class="txt"><strong>Ingreso · ' + esc(f.nombre) + "</strong><small>" + fechaCorta(x.i.date) + "</small>" + (x.i.note ? '<small class="nota-mov">' + esc(x.i.note) + "</small>" : "") + '</span><span class="der num pos">+' + eur(x.i.net, 2) + "</span></button>";
    }
    var m = x.m, p = porId(S.posiciones, m.posId), c = porId(S.posiciones, m.counterId);
    var tit = (m.cargo ? "Comisión" : MOV[m.kind].nombre.replace("Moví de A a B", "Moví")) + " · " + (m.kind === "move" && c ? (c.name + " → " + (p ? p.name : "—")) : (p ? p.name : "—"));
    var det = [fechaCorta(m.date), c && m.kind !== "move" ? (m.kind === "sell" ? "a " : "desde ") + c.name : null].filter(Boolean).join(" · ");
    var imp = m.currency && m.currency !== base() && m.nat ? dinero(m.nat, m.currency, 2) : eur(m.amount, 2);
    return '<button class="fila" data-a="editMov:' + m.id + '">' + insignia(MOV[m.kind].ic, "cuadrado", m.kind === "sell" || m.kind === "out" ? 8 : m.kind === "move" ? 7 : 2, 36) +
      '<span class="txt"><strong>' + esc(tit) + "</strong><small>" + esc(det) + "</small>" + (m.note ? '<small class="nota-mov">' + esc(m.note) + "</small>" : "") + "</span>" +
      '<span class="der num ' + (m.kind === "in" ? "pos" : "") + '">' + (m.kind === "in" ? "+" : m.kind === "out" ? "−" : "") + imp + "</span></button>";
  });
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
  aportado: ["Aportado", "El dinero que has puesto tú en tus inversiones. Solo cambia cuando entra o sale dinero; comprar algo con tu propia liquidez lo mueve de un sitio a otro, no lo aumenta."],
  beneficio: ["Beneficio", "Lo que vale hoy menos lo aportado. Todavía no lo has cobrado: si el mercado baja, baja con él."],
  rentabilidad: ["Ganancia sobre lo aportado", "Lo que has ganado dividido entre lo aportado. Un +10 % significa que por cada 100 € aportados, hoy tienes 110 €."],
  hacienda: ["Neto de impuestos", "Lo que te quedaría si lo vendieras todo hoy, descontando el impuesto estimado según la regla de cada posición y las comisiones de venta que hayas puesto. Es una estimación: no conoce tu declaración completa."]
};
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
    cielo: cabeceraPagina("sub:portada", "Patrimonio", PAGINAS[pag].t, pag === "resumen" ? "" : frasePagina(pag, uc)) + (pag === "resumen" ? cifra + chipIncognito() + chipNeto : chipIncognito()),
    html: ({ resumen: subResumen, posiciones: subPosiciones, movimientos: subMovimientos, analisis: subLaboratorio })[pag](),
    plegable: true, despues: pag === "movimientos" ? montarLibro : pag === "analisis" ? montarLaboratorio : null
  };
  var cielo = '<div class="k">Patrimonio · hoy</div>' + cifra + chipIncognito() + chipNeto + (vacia ? "" : lineaPrecios()) +
    /* 2.9 · El Campo: una rueda con una planta, arriba a la derecha, a la altura de la cifra */
    (!vacia && window.PatioMotor ? '<button type="button" class="campo-rueda" data-a="campo" aria-label="Campo: el flujo de tu dinero">' + RUEDA_CAMPO + "<span>Campo</span></button>" : "");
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
    '<button type="button" class="textlink sl-ir" data-a="sale">De dónde sale lo tuyo ›</button></div>');
  var tir = tirAnual(S);
  html += '<div class="figs">' + fig("Rentabilidad anual", tir == null ? "—" : '<span class="' + sgn(tir) + '">' + pctSigno(tir) + "</span>", tir == null ? "necesito 2 meses de fotos" : "lo que rinde cada año", tir == null ? "tir" : "tir", tir == null) +
    fig("Ganancia sobre lo aportado", '<span class="' + sgn(t.rate) + '">' + pctSigno(t.rate) + "</span>", "desde el principio", "rentabilidad") + "</div>";
  /* Dónde está tu dinero, con el selector «Por familia ▾» */
  var DIMS = { familia: "familia", tipo: "tipo", proveedor: "proveedor", moneda: "moneda", riesgo: "riesgo" };
  var grupos = agrupar(S, uc, ui.agrupar), obj = ui.agrupar === "familia" && S.planes[0] ? S.planes[0].objetivo : null;
  html += bloque("Dónde está tu dinero", '<div class="panel pad"><p class="conclusion">' + esc(frasePeso(grupos)) + "</p>" + anillo(grupos, t.val, false, ui.agrupar, obj) + (S.cortes.length > 1 ? '<div class="ficha-cmp"><button type="button" class="textlink" data-hudcmp="peso:' + esc(ui.agrupar) + '">Ver en el tiempo</button></div>' : "") + "</div>", '<button type="button" class="chip mini" data-a="elegirDim">Por ' + DIMS[ui.agrupar] + " ▾</button>");
  if (obj) {
    var peor = null;
    Object.keys(obj).forEach(function (id) { var g = grupos.filter(function (x) { return x.grupo.id === id; })[0], falta = Math.round((obj[id] || 0) / 100 * t.val) - (g ? g.val : 0); if (falta > 0 && (!peor || falta > peor.falta)) peor = { id: id, falta: falta, nombre: g ? g.grupo.nombre : (porId(S.familias, id) || {}).nombre }; });
    if (peor && peor.falta >= 100) html += '<button type="button" class="tarea te-faltan" data-a="plan"><span class="dot">' + icono("planificar", 18) + "</span><span><b>Te faltan " + eur(peor.falta) + " en " + esc(peor.nombre || "") + "</b><small>Ver el plan</small></span>" + icono("adelante", 18, "chev") + "</button>";
  }
  var filas = filasVisibles(S, uc).filter(function (r) { return !ui.filtro || agruparClave(r.pos) === ui.filtro; }).sort(function (a, b) { return b.val - a.val; });
  html += bloque(ui.filtro ? "Filtrado" : "Mayores posiciones", '<div class="panel lista">' + filas.slice(0, ui.filtro ? 99 : 5).map(filaPos(uc, t.val)).join("") + "</div>",
    ui.filtro ? '<button class="textlink" data-a="filtro:">Quitar filtro</button>' : '<button class="textlink" data-a="sub:posiciones">Ver todas</button>');
  var nc = S.cortes.length;
  html += '<div class="panel lista" style="margin-top:14px"><button type="button" class="fila" data-a="cortes">' + insignia("fotoMes", "cuadrado", 7, 40) +
    '<span class="txt"><strong>Tus fotos (' + nc + ")</strong><small>Ver, corregir o borrar una que salió mal</small></span>" + icono("adelante", 18, "chev") + "</button></div>";
  return html;
}
ACC_EXTRA.elegirDim = function () {
  var DIMS = [["familia", "Familia"], ["tipo", "Tipo"], ["proveedor", "Proveedor"], ["moneda", "Moneda"], ["riesgo", "Riesgo"]];
  abrirHoja("Ver el reparto por", '<div class="panel lista">' + DIMS.map(function (d) { return '<button type="button" class="fila" data-h="d:' + d[0] + '"><span class="txt"><strong>' + d[1] + "</strong></span>" + (ui.agrupar === d[0] ? icono("check", 18) : "") + "</button>"; }).join("") + "</div>",
    { alAccion: function (a) { if (a.indexOf("d:") === 0) { ui.agrupar = a.slice(2); ui.filtro = null; cerrarHoja(); pintar(); } } });
};
function agruparClave(p) {
  if (ui.agrupar === "tipo") return p.tipoId || "__sin";
  if (ui.agrupar === "familia") { var f = familiaDe(S, p); return f ? f.id : "__sin"; }
  if (ui.agrupar === "proveedor") return p.providerId || "__sin";
  if (ui.agrupar === "moneda") return p.currency || base();
  if (ui.agrupar === "riesgo") { var t = tipoDe(S, p); return "r" + (t ? t.riesgo || 3 : 3); }
}
function filaPos(uc, total) {
  return function (r) {
    var p = r.pos, prov = porId(S.proveedores, p.providerId), t = tipoDe(S, p);
    var e = uc && uc.v[p.id];
    var natTxt = p.currency && p.currency !== base() && e && e.nat != null ? " · " + dinero(e.nat, p.currency) : "";
    var ap = textoApartados(p.id);
    return '<button type="button" class="fila' + (p.practica ? " practica" : "") + '" data-a="verPos:' + p.id + '">' + identidadPos(p) +
      '<span class="txt"><strong>' + esc(p.name) + (r.stale ? ' <span class="etiqueta">sin actualizar</span>' : "") + (p.practica ? ' <span class="etiqueta practica">práctica</span>' : "") + "</strong><small>" +
      (ap ? esc(ap.texto) : esc([t && t.nombre, prov && prov.nombre].filter(Boolean).join(" · ")) + natTxt) + "</small>" + lineaCuenta(p, uc) + "</span>" +
      '<span class="der"><span class="num">' + eur(r.val) + '</span><small class="num ' + (r.parado || esParado(S, p) ? "" : sgn(r.ben)) + '">' + (r.parado || esParado(S, p) ? "—" : eurS(r.ben)) + "</small>" +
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
  var activas = S.posiciones.filter(function (p) { return p.active && !p.candidata && !p.practica; });
  var grupos = {};
  activas.forEach(function (p) { var ty = tipoDe(S, p); var k = ty ? ty.id : "__sin"; (grupos[k] = grupos[k] || []).push(p); });
  Object.keys(grupos).forEach(function (k) {
    var ty = porId(S.tipos, k);
    var filas = grupos[k].map(function (p) {
      var e = uc && uc.v[p.id];
      return { pos: p, val: e ? e.val : 0, inv: e ? e.inv : 0, ben: e ? e.val - e.inv : 0, stale: e && e.stale };
    }).sort(function (a, b) { return b.val - a.val; });
    var suma = filas.reduce(function (a, r) { return a + r.val; }, 0);
    html += bloque(ty ? ty.nombre : "Sin tipo", '<div class="panel lista">' + filas.map(filaPos(uc, t.val)).join("") + "</div>", '<span class="num tiny">' + eur(suma) + "</span>");
  });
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
/* Libro por meses [M10]: cabecera de cada mes con lo invertido. Buscar o filtrar mira en todos los años. */
function htmlLibro() {
  var lista = filtrarLibro(), uc = ultimoCorte(S), L = ui.libro;
  var hay = L.tipos.length || L.pos || L.fechas !== "todo" || L.q;
  var par = function (id) { var p = porId(S.posiciones, id); return !!(p && esParado(S, p)); };
  var porMes = {}, orden = [];
  lista.forEach(function (m) { var k = m.date.slice(0, 7); if (!porMes[k]) { porMes[k] = []; orden.push(k); } porMes[k].push(m); });
  var cab = '<div class="resumen-libro tiny"><span><b class="num">' + lista.length + "</b> de " + S.movimientos.length + " movimientos</span>" + (hay ? '<button class="textlink" data-a="libroLimpiar">Quitar filtros</button>' : "") + "</div>";
  if (!lista.length) return cab + '<p class="tiny" style="text-align:center;padding:24px 0">Ningún movimiento con estos filtros.</p>';
  var tope = ui.libroTope || 150, n = 0;
  return cab + orden.map(function (k) {
    if (n >= tope) return "";
    var ms = porMes[k], inv = 0;
    ms.forEach(function (m) {
      if (m.kind === "in" && !par(m.posId)) inv += flujoMov(S, m);
      else if ((m.kind === "buy" || m.kind === "move") && !par(m.posId) && (!m.counterId || par(m.counterId))) inv += flujoMov(S, m);
      else if ((m.kind === "sell" && !par(m.posId) && (!m.counterId || par(m.counterId))) || (m.kind === "out" && !m.cargo && !par(m.posId))) inv -= flujoMov(S, m);
    });
    var visibles = ms.slice(0, Math.max(0, tope - n)); n += visibles.length;
    return '<div class="mes-libro"><div class="mes-cab"><b>' + MESES[Number(k.slice(5, 7)) - 1] + " " + k.slice(0, 4) + '</b><span class="tiny">' + (inv ? 'invertido <b class="num ' + sgn(inv) + '">' + eurS(inv) + "</b>" : '<span class="num">' + ms.length + "</span> " + (ms.length === 1 ? "movimiento" : "movimientos")) + "</span></div>" +
      '<div class="panel lista">' + visibles.map(function (m) { return filaLibro(m, uc); }).join("") + "</div></div>";
  }).join("") + (lista.length > tope ? '<button type="button" class="btn ancho" data-a="libroMas" style="margin-top:12px">Ver más</button>' : "");
}
ACC_EXTRA.libroMas = function () { ui.libroTope = (ui.libroTope || 150) + 300; $("#libroLista").innerHTML = htmlLibro(); };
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
  var b = $("#buscaLibro"); if (b) b.oninput = function () { ui.libro.q = b.value; var l = $("#libroLista"); if (l) l.innerHTML = htmlLibro(); };
}
ACC_EXTRA.libroTipo = function (k) { var t = ui.libro.tipos, i = t.indexOf(k); if (i >= 0) t.splice(i, 1); else t.push(k); pintar(); };
ACC_EXTRA.libroFechas = function (k) { ui.libro.fechas = k; pintar(); };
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
      (nAuto ? " " + (nAuto === 1 ? "Una posición la lleva" : nAuto + " posiciones las lleva") + " Yahoo: valen hoy sus participaciones × su último precio." : " Lo que haga el mercado lo verás en la próxima foto.") :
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
  abrirHoja(titulo, (expl ? '<p class="quiet" style="margin:0 2px 14px">' + esc(expl[1]) + "</p>" : "") + cuerpo + '<p class="tiny" style="margin:10px 2px 0">' + pie + "</p>" + final, { alAccion: irDeHoja });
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
    item("recordatorio", "reloj", "Recordatorio mensual", S.settings.recordatorio ? "Día " + S.settings.recordatorio.dia + " · " + S.settings.recordatorio.hora : "No") + "</div>");
  G.seguridad = '<div class="panel lista">' + item("cerrojo", "candado", "Cerrojo", conf ? (conf.bio ? "PIN y Face ID" : "PIN") : "No") + inter("incogAhora", "ojo", "circulo", "Ocultar las cifras", INCOG.on) + "</div>";
  G.copias += bloque("Zona delicada", '<div class="panel lista">' + item("vaciar", "borrar", "Vaciar todos los datos", "") + item("borrarTodo", "borrar", "Borrar todo de este móvil", "") + "</div>");
  G.acerca = '<div class="panel lista">' + item("novedades", "estrella", "Novedades de la " + APP_VERSION, hayNovedades() ? '<i class="punto-nuevo en-linea" aria-label="sin ver"></i>' : "") + item("chuleta", "grafica", "Gestos y teclas del gráfico", "") + item("queEsAjustes", "info", "¿Qué es cada ajuste?", "") + "</div>" +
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
    ["Copias y mudanza", "La copia ligera (CSV) protege tus datos; la mudanza lleva todo, con fotos, a otro móvil."], ["Recordatorio mensual", "Un aviso en el calendario de tu móvil para hacer la foto del mes."],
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
function anilloQuieto(items, total, centro) {
  var R = 52, L = 2 * Math.PI * R, acc = 0;
  var segs = items.map(function (g) {
    var frac = total ? g.val / total : 0, largo = Math.max(0, frac * L - (items.length > 1 ? 2 : 0));
    var s = '<circle cx="64" cy="64" r="' + R + '" fill="none" stroke="' + g.color + '" stroke-width="18" stroke-dasharray="' + largo.toFixed(2) + " " + L.toFixed(2) + '" stroke-dashoffset="' + (-acc).toFixed(2) + '"/>';
    acc += frac * L; return s;
  }).join("");
  return '<div class="reparto"><div class="anillo"><svg width="128" height="128" viewBox="0 0 128 128" style="transform:rotate(-90deg)"><circle cx="64" cy="64" r="52" fill="none" stroke="var(--surface-3)" stroke-width="18"/>' + segs + "</svg>" +
    '<div class="centro"><div>' + centro + '</div></div></div><div class="leyenda">' + items.map(function (g) {
      return '<div class="ley-fila"><span class="ley-n"><i class="pt" style="background:' + g.color + '"></i><span class="n">' + esc(g.nombre) + '</span><span class="num">' + pct(total ? g.val / total * 100 : 0) + "</span></span></div>";
    }).join("") + "</div></div>";
}
function hojaGrupo(x) {
  var p = x.split(":"), dim = p[0], id = p.slice(1).join(":"), uc = estadoAlDia(S); if (!uc) return;
  var filas = filasVisibles(S, uc).filter(function (r) { return claveGrupo(r.pos, dim) === id; }).sort(function (a, b) { return b.val - a.val; });
  var g = agrupar(S, uc, dim).filter(function (y) { return y.grupo.id === id; })[0]; if (!g) return;
  var tot = totales(S, uc).val, val = g.val, inv = g.inv, ben = val - inv, hayParado = filas.some(function (r) { return esParado(S, r.pos); });
  var colorPos = function (r, k) { var t = tipoDe(S, r.pos), c = r.pos.color || (t && t.color); return c ? "var(--c" + c + ")" : COLORES_HEX[(k % 12) + 1]; };
  var cuerpo = '<div class="figs tres">' + fig("Vale", eur(val), pct(g.peso) + " de todo", null) +
    fig("Aportado", eur(inv), hayParado ? "incluye dinero parado" : "dinero tuyo", null) +
    fig("Beneficio", '<span class="' + sgn(ben) + '">' + eurS(ben) + "</span>", inv ? pctSigno(ben / inv * 100) : "", null) + "</div>";
  cuerpo += bloque("Reparto por posición", '<div class="panel pad">' + anilloQuieto(filas.map(function (r, k) { return { nombre: r.pos.name, val: r.val, color: colorPos(r, k) }; }), val, '<b class="num">' + filas.length + "</b>posiciones") + "</div>");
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
    var W = 320, H = 90, mx = Math.max.apply(null, cs.map(function (q) { return Math.max(q.v, q.i); })), mn = Math.min.apply(null, cs.map(function (q) { return Math.min(q.v, q.i); }));
    if (mx === mn) { mx++; mn--; }
    var X = function (k) { return (4 + k / (cs.length - 1) * (W - 8)).toFixed(1); }, Y = function (v) { return (6 + (1 - (v - mn) / (mx - mn)) * (H - 12)).toFixed(1); };
    var lin = function (c) { return cs.map(function (q, k) { return (k ? "L" : "M") + X(k) + " " + Y(q[c]); }).join(""); };
    var hudG = /^(familia|tipo|proveedor)$/.test(dim) ? hudBoton(dim + ":" + id, "la evolución de " + g.grupo.nombre) : "";
    cuerpo += bloque("Evolución", '<div class="panel pad"><svg viewBox="0 0 ' + W + " " + H + '" width="100%" height="' + H + '" preserveAspectRatio="none">' +
      '<path d="' + lin("i") + '" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.5" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>' +
      '<path d="' + lin("v") + '" fill="none" stroke="var(--accent)" stroke-width="2.2" vector-effect="non-scaling-stroke"/></svg>' +
      '<div class="tiny" style="display:flex;justify-content:space-between"><span>' + mesAnio(cs[0].d) + "</span><span>— valor · · · aportado</span><span>" + mesAnio(cs[cs.length - 1].d) + "</span></div></div>", hudG);
  }
  cuerpo += bloque("Posiciones", '<div class="panel lista">' + filas.map(function (r, k) {
    return '<button type="button" class="fila" data-h="pos:' + r.pos.id + '">' + identidadPos(r.pos) + '<span class="txt"><strong>' + esc(r.pos.name) + "</strong><small>" + pct(r.val / val * 100) + " del grupo · " + pct(tot ? r.val / tot * 100 : 0) + " de todo</small></span>" +
      '<span class="der"><span class="num">' + eur(r.val) + '</span><small class="num ' + sgn(r.val - r.inv) + '">' + (esParado(S, r.pos) ? "" : eurS(r.val - r.inv)) + "</small></span></button>";
  }).join("") + "</div>");
  abrirHoja(NOMBRE_DIM[dim] + " · " + g.grupo.nombre, cuerpo, { alAccion: function (a) { if (a.indexOf("pos:") === 0) hojaVerPos(a.slice(4)); } });
}
ACC_EXTRA.grupo = hojaGrupo;
