/* =========================================================================
   2.21 · Portadas y páginas
   La regla de toda la app: una pestaña con apartados distintos abre en una portada de tarjetas.
   Cada tarjeta dice qué hay dentro (una línea) y enseña un resumen vivo; tocarla abre su página, con «‹» para volver.
   Los botones de píldora (Lista | Tablero, Por familia…) quedan solo para ver lo mismo de otra forma.
   Dentro de una página no se abre otra: nunca más de dos niveles.
   ========================================================================= */
var PAGINAS = {
  resumen: { ic: "grafica", col: 7, t: "Resumen", x: "Cuánto es tuyo, cuánto del mercado y dónde está." },
  posiciones: { ic: "patrimonio", col: 2, t: "Posiciones", x: "Cada sitio donde tienes dinero, con su ficha." },
  movimientos: { ic: "movi", col: 4, t: "Historial", x: "Lo que has metido, sacado, comprado, vendido o ingresado." },
  analisis: { ic: "deslizadores", col: 5, t: "Laboratorio", x: "Para mirar más a fondo y hacer cuentas, sin cambiar nada." }
};
var PAG_AJ = {
  tu: { ic: "corazon", col: 8, t: "Tú", x: "Tu nombre, el fondo, el tamaño del texto, los sonidos y las animaciones." },
  estructura: { ic: "capas", col: 7, t: "Mi estructura", x: "Cómo ordenas tu dinero: familias, tipos, proveedores y fuentes." },
  dinero: { ic: "moneda", col: 4, t: "Dinero e impuestos", x: "Monedas, Hacienda, precios de mercado y el patio." },
  copias: { ic: "copiaArriba", col: 2, t: "Copias y datos", x: "Tu copia, sacar datos a Excel o PDF, cambiar de móvil y borrar." },
  seguridad: { ic: "candado", col: 6, t: "Seguridad", x: "El cerrojo y ocultar las cifras." },
  acerca: { ic: "estrella", col: 5, t: "Acerca de", x: "Novedades, gestos y qué es cada ajuste." }
};

/* ---------- Piezas ---------- */
/* extra: lo vivo, dentro del botón. pie: botones propios, fuera de él (un botón no puede llevar otro dentro). */
function tarjetaPagina(accion, p, extra, pie) {
  return '<section class="pag-carta panel"><button type="button" class="pag-abrir" data-a="' + accion + '">' + insignia(p.ic, "cuadrado", p.col, 40) +
    '<span class="txt"><strong>' + esc(p.t) + (p.punto ? '<i class="punto-nuevo en-linea" aria-label="hay novedades"></i>' : "") + "</strong><small>" + esc(p.x) + "</small></span>" + icono("adelante", 18, "chev") +
    (extra ? '<span class="pag-vivo">' + extra + "</span>" : "") + "</button>" + (pie || "") + "</section>";
}
function cabeceraPagina(accion, volver, titulo, frase) {
  return '<button type="button" class="volver-inicio" data-a="' + accion + '">' + icono("atras", 18) + volver + '</button><div class="cielo-titulo pag-titulo" tabindex="-1">' + esc(titulo) + "</div>" + (frase ? '<p class="frase pag-frase">' + frase + "</p>" : "");
}
function plural(n, uno, varios) { return '<b class="num">' + n + "</b> " + (n === 1 ? uno : varios); }

/* ---------- Ir y volver ---------- */
/* La página en la que estás dentro de una pestaña, o null si estás en su portada. */
function paginaAbierta() {
  if (ui.tab === "patrimonio") return ui.sub !== "portada" && S.posiciones.length && estadoAlDia(S) ? ui.sub : null;
  if (ui.tab === "ajustes") return ui.aj || null;
  if (ui.tab === "objetivos") return ui.subObj && ui.subObj !== "portada" ? ui.subObj : null;
  if (ui.tab === "imagine") return ui.subIm === "ideas" ? "ideas" : null;
  return null;
}
/* Qué hace «volver» (el botón y deslizar a la derecha). */
function volverPagina() {
  if (ui.tab === "patrimonio" && paginaAbierta()) return ACC.sub("portada");
  if (ui.tab === "ajustes") return ui.aj ? ACC_EXTRA.aj("") : irA("inicio");
  if (ui.tab === "objetivos" && paginaAbierta()) return ACC_EXTRA.subObj("portada");
  if (ui.tab === "imagine" && paginaAbierta()) return ACC_EXTRA.subIm("portada");
}
function puedeVolver() { return ui.tab === "ajustes" || !!paginaAbierta(); }
/* Entrar empuja desde la derecha y volver devuelve la portada a la altura en que la dejaste. */
function pasarPagina(entra, cambio) {
  var app = desplazador(), clave = "portada:" + ui.tab, habia = paginaAbierta();
  if (entra && !habia) ui.scroll[clave] = app.scrollTop;
  cambio(); pintar();
  app.scrollTop = entra ? 0 : ui.scroll[clave] || 0;
  document.body.classList.toggle("plegada", !!$("#plegada").dataset.on && app.scrollTop > 150);
  [$("#cielo"), $("#vista")].forEach(function (el) {
    el.classList.remove("pag-entra", "pag-vuelve", "entra"); void el.offsetWidth; el.classList.add(entra ? "pag-entra" : "pag-vuelve");
    el.addEventListener("animationend", function fin(e) { if (e.target !== el) return; el.classList.remove("pag-entra", "pag-vuelve"); el.removeEventListener("animationend", fin); });
  });
  if (!!entra !== !!habia) cartaCrece(entra);
  if (entra) { var t = $("#cielo .pag-titulo"); if (t) t.focus({ preventScroll: true }); }
}
ACC_EXTRA.pagina = function (x) { pasarPagina(x !== "portada", function () { ui.sub = x; }); };
ACC_EXTRA.labIr = function (x) { pasarPagina(true, function () { ui.sub = "analisis"; ui.lab = x; }); };
ACC_EXTRA.aj = function (x) { pasarPagina(!!x, function () { ui.aj = PAG_AJ[x] ? x : null; }); };

/* ---------- Patrimonio: la portada está en portadas.js ---------- */
/* Lo que dice cada página bajo su título */
function frasePagina(sub, uc) {
  if (sub === "resumen") { var neto = totales(S, uc).val - impuestoLatente(S, uc).total - comisionSalida(S, uc); return '<b class="num">' + eur(ui.hacienda ? neto : totales(S, uc).val) + "</b> " + (ui.hacienda ? "si vendieras hoy, con Hacienda descontada" : "hoy · " + '<b class="num">' + eur(neto) + "</b> si vendieras"); }
  if (sub === "posiciones") { var n = filasVisibles(S, uc).length; return plural(n, "posición", "posiciones") + ' · <b class="num">' + eur(totales(S, uc).val) + "</b>"; }
  if (sub === "movimientos") {
    var ds = S.movimientos.concat(S.ingresos).map(function (m) { return m.date; }).sort();
    return ds.length ? plural(S.movimientos.length, "movimiento", "movimientos") + " desde " + mesAnio(ds[0]) : esc(PAGINAS.movimientos.x);
  }
  return esc(PAGINAS[sub].x);
}
