/* =========================================================================
   2.19 · Comodidad (mejoras 7 y 14 a 20)
   ========================================================================= */

/* ---------- 7 · A tu calendario, sea cual sea ----------
   Google y Outlook se abren con el aviso ya escrito; «Otro calendario» crea un archivo .ics.
   Al enlace solo viajan el título y la fecha: nunca importes. Solo pasa si tocas el botón. */
var CALENDARIOS = [["google", "Google Calendar"], ["outlook", "Outlook"], ["ics", "Otro calendario"]];
function botonesCalendario() {
  return '<div class="k" style="margin:18px 2px 8px">¿En qué calendario?</div><div class="cal-botones">' + CALENDARIOS.map(function (c) { return '<button type="button" class="btn ancho" data-h="cal:' + c[0] + '">' + icono("reloj", 18) + c[1] + "</button>"; }).join("") + "</div>" +
    '<p class="tiny" style="margin:10px 2px 0">«Otro calendario» descarga un archivo que vale para el del iPhone, Android o el Outlook del ordenador. En Outlook web, el enlace no puede traer la repetición: elige tú «Repetir cada mes» antes de guardar.</p>';
}
function ponerEnCalendario(cual, ev) {
  if (cual === "ics") {
    var sello = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    var archivo = new File([icsMensual(ev, sello)], "M1M0NEY " + ev.archivo + ".ics", { type: "text/calendar" });
    return compartirODescargar(archivo.name, archivo, function () { avisar("Ábrelo para añadirlo a tu calendario"); });
  }
  var zona = S.settings.zona || (Intl.DateTimeFormat().resolvedOptions().timeZone) || "Europe/Madrid";
  var a = document.createElement("a"); a.href = enlaceCalendario(cual, ev, zona); a.target = "_blank"; a.rel = "noopener noreferrer";
  document.body.appendChild(a); a.click(); a.remove();
}
function eventoFoto(rec) { return { uid: "foto-mensual", archivo: "foto mensual", titulo: "M1M0NEY · la foto del mes", desc: "Abre M1M0NEY y apunta lo que vale cada cosa. Unos 2 minutos.", dia: rec.dia, hora: rec.hora }; }
function eventoAportacion(pl) {
  var p = porId(S.posiciones, pl.posId);
  return { uid: "aportacion-" + pl.id, archivo: "aportacion", titulo: "M1M0NEY · " + (pl.nombre || (p ? "Aportación a " + p.name : "Aportación")), desc: "Cuando la hagas, abre M1M0NEY y toca «Sí, hecha».", dia: pl.dia, hora: "09:00" };
}
function hojaCalendarioAportacion(pl) {
  abrirHoja("Avísame cada mes", '<p class="flujo-sub" style="margin-top:0"><b>' + esc(eventoAportacion(pl).titulo.replace("M1M0NEY · ", "")) + "</b>, cada mes el día " + Math.min(pl.dia, 28) + ".</p>" +
    (pl.dia > 28 ? '<p class="tiny">Lo pongo el 28 para que no se salte los meses cortos.</p>' : "") + botonesCalendario(), {
    volver: true,
    alAccion: function (a) { if (a === "__volver") return hojaPlantilla(pl); if (a.indexOf("cal:") === 0) ponerEnCalendario(a.slice(4), eventoAportacion(pl)); }
  });
}

/* ---------- 15 · Volver donde estabas ---------- */
var KEY_DONDE = "m1m0ney2.donde", DONDE_MIN = 30;
function anotarDonde() {
  if (!S || !S.onboarded || !_dondeListo) return;
  try { localStorage.setItem(KEY_DONDE, JSON.stringify({ at: Date.now(), tab: ui.tab, sub: ui.sub, subObj: ui.subObj || null, subIm: ui.subIm || null, lab: ui.lab || null, aj: ui.aj || null, y: Math.round(desplazador().scrollTop), incog: !!INCOG.on })); } catch (e) {}
}
var _dondeListo = false;
/* Devuelve la altura a la que hay que dejar la pantalla, o null si toca empezar en Inicio. */
function recordarDonde() {
  var d = null; try { d = JSON.parse(localStorage.getItem(KEY_DONDE) || "null"); } catch (e) {}
  _dondeListo = true;
  if (!d || !(Date.now() - d.at >= 0 && Date.now() - d.at < DONDE_MIN * 60000)) return null;
  if (d.incog) INCOG.on = true; /* si las dejaste ocultas, siguen ocultas */
  if (["inicio", "patrimonio", "objetivos", "imagine", "ajustes"].indexOf(d.tab) < 0) return null;
  ui.tab = d.tab; if (PAGINAS[d.sub]) ui.sub = d.sub; if (d.tab === "ajustes" && PAG_AJ[d.aj]) ui.aj = d.aj;
  if (["dinero", "vida", "tablero", "cielo"].indexOf(d.subObj) >= 0) ui.subObj = d.subObj; if (d.subIm === "ideas") ui.subIm = "ideas"; if (d.lab) ui.lab = d.lab;
  return Number(d.y) || 0;
}
function volverDonde(y) { if (y == null) return; var app = desplazador(); app.scrollTop = y; setTimeout(function () { if (Math.abs(app.scrollTop - y) > 4 && app.scrollTop < 5) app.scrollTop = y; }, 120); }
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", function () { if (document.hidden) anotarDonde(); });
  window.addEventListener("pagehide", anotarDonde);
}

/* ---------- 16 · Novedades sin interrumpir ---------- */
function versionGrande(v) { return String(v || "").split(".").slice(0, 2).join("."); }
function hayNovedades() { return !!(S && S.settings.entradaVista && S.settings.novedadesVista !== APP_VERSION); }

/* ---------- 17 · Ocultar las cifras al momento ---------- */
function alternarIncognito() {
  if (INCOG.on) return revelarCifras(); /* quitarlo pide Face ID o el PIN, si hay cerrojo */
  cambiarIncognito(true); anotarDonde(); vibrar("medio");
  avisar("Cifras ocultas. Para verlas, mantén pulsado otra vez");
}
ACC_EXTRA.incogAhora = alternarIncognito;
function montarToqueLargo() {
  var t = null, x0 = 0, y0 = 0, hecho = false;
  var fuera = function () { clearTimeout(t); t = null; };
  document.addEventListener("pointerdown", function (e) {
    fuera(); hecho = false; var b = e.target.closest && e.target.closest("#cifra, #cifraPat"); if (!b || e.button) return;
    x0 = e.clientX; y0 = e.clientY;
    t = setTimeout(function () { t = null; hecho = true; alternarIncognito(); }, 550);
  }, true);
  document.addEventListener("pointermove", function (e) { if (t && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) fuera(); }, true);
  document.addEventListener("pointerup", function () { fuera(); if (hecho) setTimeout(function () { hecho = false; }, 400); }, true);
  document.addEventListener("pointercancel", fuera, true);
  document.addEventListener("contextmenu", function (e) { if (e.target.closest && e.target.closest("#cifra, #cifraPat")) e.preventDefault(); });
  /* El clic que llega al soltar no abre también el desglose. */
  document.addEventListener("click", function (e) { if (!hecho) return; hecho = false; e.stopImmediatePropagation(); e.preventDefault(); }, true);
}

/* ---------- 18 · El objetivo en foco dice qué toca este mes ---------- */
function focoMesHTML(lista) {
  for (var i = 0; i < lista.length; i++) {
    var q = tocaEsteMes(S, lista[i]); if (!q) continue;
    var o = lista[i], nombre = esc(tituloVisible(o.titulo));
    if (q.falta <= 0) return '<p class="foco-mes hecho">' + icono("check", 16) + "<span>" + nombre + ": este mes ya está.</span></p>";
    return '<div class="foco-mes"><span>' + nombre + ': te faltan <b class="num">' + eur(q.falta) + "</b> este mes</span>" + '<button type="button" class="btn mini prim" data-a="aportaObj:' + o.id + '">Apuntar</button></div>';
  }
  return "";
}
ACC_EXTRA.aportaObj = function (id) {
  var o = porId(S.objetivos, id), q = o && tocaEsteMes(S, o); if (!q) return;
  if (usoObjetivo(o) === "manual") return ACC.verObj(id);
  var d = destinoObjetivo(S, o); if (!d) return ACC.verObj(id);
  flujoMovimiento(null, { verbo: d.desde ? "movi" : "entro", desde: d.desde || null, hacia: d.hacia, buf: centTexto(q.falta).replace(/\./g, ""), objetivoId: (o.fuente || {}).tipo === "apartados" ? o.id : "" });
};

/* ---------- 19 · Pantallas vacías con un ejemplo ---------- */
function ejemploVacio(t) { return '<p class="vacio-ej">Por ejemplo: <b>' + t + "</b></p>"; }

/* ---------- 20 · Texto más grande ---------- */
var TEXTOS = [["normal", "Normal", 1], ["grande", "Grande", 1.13], ["enorme", "Muy grande", 1.26]];
function textoConf() { var t = S && S.settings.texto; return TEXTOS.filter(function (x) { return x[0] === t; })[0] || TEXTOS[0]; }
function aplicarTexto() { var t = textoConf(), r = document.documentElement; if (t[2] === 1) { r.style.removeProperty("--tx"); r.removeAttribute("data-texto"); } else { r.style.setProperty("--tx", t[2]); r.setAttribute("data-texto", t[0]); } }
ACC_EXTRA.texto = function () {
  var cuerpo = function () { return '<p class="flujo-sub" style="margin-top:0">Cambia al momento en toda la app, cifras y botones incluidos. El gráfico a pantalla completa y el Campo se quedan igual.</p><div class="panel lista">' +
    TEXTOS.map(function (t) { var on = textoConf()[0] === t[0]; return '<button type="button" class="fila" data-h="tx:' + t[0] + '" aria-pressed="' + on + '"><span class="txt"><strong style="font-size:' + (16 * t[2]) + 'px">' + t[1] + '</strong><small class="num" style="font-size:' + (15 * t[2]) + 'px">' + eur(180850, 2) + "</small></span>" + (on ? icono("check", 20) : "") + "</button>"; }).join("") + "</div>"; };
  abrirHoja("Tamaño del texto", cuerpo(), { alAccion: function (a) { if (a.indexOf("tx:") !== 0) return; S.settings.texto = a.slice(3); guardar(); aplicarTexto(); pintar(); $("#hoja form").innerHTML = cuerpo(); } });
};
