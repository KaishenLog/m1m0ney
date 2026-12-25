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
  copias: { ic: "copiaArriba", col: 2, t: "Copias y datos", x: "Guardar tu copia, cambiar de móvil, el recordatorio y borrar." },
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
  if (ui.tab === "objetivos") return ui.subObj === "cielo" ? "cielo" : null;
  return null;
}
/* Qué hace «volver» (el botón y deslizar a la derecha). */
function volverPagina() {
  if (ui.tab === "patrimonio" && paginaAbierta()) return ACC.sub("portada");
  if (ui.tab === "ajustes") return ui.aj ? ACC_EXTRA.aj("") : irA("inicio");
  if (ui.tab === "objetivos" && ui.subObj === "cielo") return ACC_EXTRA.subObj(S.settings.vistaObj || "lista");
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
  if (entra) { var t = $("#cielo .pag-titulo"); if (t) t.focus({ preventScroll: true }); }
}
ACC_EXTRA.pagina = function (x) { pasarPagina(x !== "portada", function () { ui.sub = x; ui.filtro = null; }); };
ACC_EXTRA.labIr = function (x) { pasarPagina(true, function () { ui.sub = "analisis"; ui.lab = x; ui.filtro = null; }); };
ACC_EXTRA.aj = function (x) { pasarPagina(!!x, function () { ui.aj = PAG_AJ[x] ? x : null; }); };

/* ---------- Patrimonio ---------- */
function portadaPatrimonio(uc) {
  var t = totales(S, uc), ben = t.val - t.inv, b0 = Math.max(t.val, t.inv) || 1;
  var activas = filasVisibles(S, uc).slice().sort(function (a, b) { return b.val - a.val; }), mayor = activas[0];
  var html = tarjetaPagina("sub:resumen", PAGINAS.resumen,
    '<span class="barra-tm"><i class="tm-tuyo" style="width:' + (Math.min(t.inv, t.val) / b0 * 100).toFixed(1) + '%"></i><i class="tm-mercado" style="width:' + (Math.max(0, ben) / b0 * 100).toFixed(1) + '%"></i></span>' +
    '<span class="pag-par"><span>Aportado <b class="num">' + eur(t.inv) + '</b></span><span>Del mercado <b class="num ' + sgn(ben) + '">' + eurS(ben) + "</b></span></span>");
  html += tarjetaPagina("sub:posiciones", PAGINAS.posiciones, !activas.length ? "" :
    '<span class="pag-iconos">' + activas.slice(0, 6).map(function (r) { return identidadPos(r.pos); }).join("") + (activas.length > 6 ? '<em class="num">+' + (activas.length - 6) + "</em>" : "") + "</span>" +
    '<span class="pag-par"><span>' + plural(activas.length, "posición", "posiciones") + '</span><span>La mayor, ' + esc(mayor.pos.name) + "</span></span>");
  var ult = ultimoDelHistorial(), n = S.movimientos.length;
  html += tarjetaPagina("sub:movimientos", PAGINAS.movimientos, ult ?
    '<span class="pag-ultimo"><span>' + esc(ult.t) + "</span><b class=\"num\">" + ult.v + "</b></span>" +
    '<span class="pag-par"><span>' + plural(n, "movimiento", "movimientos") + "</span><span>El último, " + fechaCorta(ult.d) + "</span></span>" : '<span class="pag-par"><span>Aún no has apuntado ningún movimiento</span></span>');
  var g = agrupar(S, uc, "familia").slice().sort(function (a, b) { return b.val - a.val; })[0], tir = tirAnual(S), k = impuestoLatente(S, uc).total;
  var mini = [["reparto", "Reparto", g ? esc(g.grupo.nombre) + " " + pct(g.peso) : "Cómo lo tienes"], ["rendimiento", "Rendimiento", tir == null ? "Faltan fotos" : pctSigno(tir) + " al año"],
    ["calculadora", "Calculadora", "Cuánto tendrás"], ["hacienda", "Hacienda", k ? "≈ " + eur(k) + " si vendes" : "Nada que pagar hoy"]];
  html += tarjetaPagina("sub:analisis", PAGINAS.analisis, "", '<div class="pag-minis">' + mini.map(function (m) {
    return '<button type="button" class="pag-mini" data-a="labIr:' + m[0] + '"><b>' + m[1] + "</b><small>" + m[2] + "</small></button>"; }).join("") + "</div>");
  return '<div class="pag-portada">' + html + "</div>";
}
function ultimoDelHistorial() {
  var m = S.movimientos.slice().sort(function (a, b) { return a.date !== b.date ? (a.date > b.date ? -1 : 1) : ((a.createdAt || "") > (b.createdAt || "") ? -1 : 1); })[0];
  if (!m) return null;
  var p = porId(S.posiciones, m.posId);
  return { d: m.date, t: movCorto(m) + " · " + (p ? p.name : "—"), v: eur(m.amount) };
}
/* Lo que dice cada página bajo su título */
function frasePagina(sub, uc) {
  if (sub === "posiciones") { var n = filasVisibles(S, uc).length; return plural(n, "posición", "posiciones") + ' · <b class="num">' + eur(totales(S, uc).val) + "</b>"; }
  if (sub === "movimientos") {
    var ds = S.movimientos.concat(S.ingresos).map(function (m) { return m.date; }).sort();
    return ds.length ? plural(S.movimientos.length, "movimiento", "movimientos") + " desde " + mesAnio(ds[0]) : esc(PAGINAS.movimientos.x);
  }
  return esc(PAGINAS[sub].x);
}
