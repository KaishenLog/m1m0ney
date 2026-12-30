/* =========================================================================
   2.18 · Entender las cifras (mejoras 8, 9, 10, 11 y 13)
   Tocar una cifra dice de dónde sale; la ficha responde «¿cómo va?»; una sola palabra, «Aportado»;
   de cuándo es cada precio; y los avisos llevan al campo que falta.
   ========================================================================= */

/* ---------- 13 · El aviso lleva al campo que falta ---------- */
function avisarCampo(nombre, texto) {
  var f = $("#hoja form"), el = f && (f.querySelector('[name="' + nombre + '"]') || f.querySelector('[data-nombre="' + nombre + '"]'));
  if (!el || $("#hoja").hidden) return avisar(texto);
  var det = el.closest("details"); if (det) det.open = true; mostrarParte(el);
  f.querySelectorAll(".campo-falta").forEach(quitarFalta);
  var caja = el.closest(".campo") || el.parentNode;
  caja.classList.add("campo-falta");
  var m = document.createElement("em"); m.className = "falta-txt"; m.setAttribute("role", "alert"); m.id = "faltaTxt"; m.textContent = texto; caja.appendChild(m);
  var foco = el.matches("input, select, textarea") ? el : el.querySelector("button");
  if (foco) { foco.setAttribute("aria-invalid", "true"); foco.setAttribute("aria-describedby", "faltaTxt"); try { foco.focus({ preventScroll: true }); } catch (e) {} }
  caja.scrollIntoView({ block: "center", behavior: quieto() ? "auto" : "smooth" });
  var fuera = function () { quitarFalta(caja); caja.removeEventListener("input", fuera); caja.removeEventListener("click", fueraClic); };
  var fueraClic = function (e) { if (e.target.closest("[data-h]")) fuera(); };
  caja.addEventListener("input", fuera); caja.addEventListener("click", fueraClic);
  vibrar("error");
}
function quitarFalta(caja) {
  caja.classList.remove("campo-falta");
  caja.querySelectorAll(".falta-txt").forEach(function (x) { x.remove(); });
  caja.querySelectorAll("[aria-invalid]").forEach(function (x) { x.removeAttribute("aria-invalid"); x.removeAttribute("aria-describedby"); });
}

/* ---------- 8 · De qué está hecha una cifra ---------- */
/* «104.641 € = 87.608 € aportados + 17.033 € del mercado, en 9 posiciones», con un enlace a cada parte. */
function ecuacionHTML(t, n) {
  var ben = t.val - t.inv;
  return '<p class="ecuacion"><b class="num">' + eur(t.val) + '</b> = <button type="button" class="ec-parte" data-h="ir:desglose:aportado"><b class="num">' + eur(t.inv) + "</b> aportados</button> " + (ben < 0 ? "−" : "+") +
    ' <button type="button" class="ec-parte" data-h="ir:desglose:beneficio"><b class="num">' + eur(Math.abs(ben)) + "</b> " + (ben < 0 ? "que quitó el mercado" : "del mercado") + "</button>, en " + n + (n === 1 ? " posición" : " posiciones") + ".</p>";
}
function otrasMonedasHTML(cent) {
  var otras = S.settings.monedas.filter(function (m) { return m !== base() && cambioActual(S, m); });
  if (!otras.length) return "";
  return '<div class="k" style="margin:18px 2px 8px">En otras monedas</div><div class="panel lista">' + otras.map(function (m) {
    return '<div class="fila"><span class="txt"><strong>' + m + "</strong><small>cambio " + numTexto(cambioActual(S, m)) + '</small></span><span class="der num">' + dinero(deBase(cent, cambioActual(S, m)), m) + "</span></div>";
  }).join("") + "</div>";
}
/* De una hoja a otra: «ir:desglose:aportado», «ir:sale», «ir:vida»… */
function irDeHoja(a) { if (a.indexOf("ir:") !== 0) return false; var p = a.slice(3).split(":"), fn = ACC[p[0]]; if (fn) fn(p.slice(1).join(":")); return true; }

function comoVaHTML(id) {
  var d = datosPosicion(S, id); if (!d || d.parado) return "";
  var cls = sgn(d.ben), txt = "Vale <b class=\"num\">" + eur(d.val, 2) + "</b>, aportado <b class=\"num\">" + eur(d.inv, 2) + "</b>: " +
    (d.ben === 0 ? "ni ganas ni pierdes." : (d.ben > 0 ? "ganas" : "pierdes") + ' <b class="num ' + cls + '">' + eur(Math.abs(d.ben), 2) + (d.pct != null ? " (" + pctSigno(d.pct) + ")" : "") + "</b>.");
  return '<button type="button" class="como-va" data-h="deposicion"><span>' + txt + "</span><small>Ver de dónde sale ›</small></button>";
}
function hojaDePosicion(id) {
  var d = datosPosicion(S, id); if (!d) return;
  var mon = d.pos.currency || base(), fila = function (k, v, sub, clase) { return '<div class="fila"><span class="txt"><strong>' + k + "</strong>" + (sub ? "<small>" + sub + "</small>" : "") + '</span><span class="der num ' + (clase || "") + '">' + v + "</span></div>"; };
  var h = '<div class="k" style="margin:0 2px 8px">Lo que vale</div><div class="panel lista">' +
    (d.auto ? fila("Vale hoy", eur(d.val, 2), numTexto(d.auto.units) + " participaciones × " + precioTxt(d.auto.unitPrice, mon) + (d.auto.f ? ", precio de " + fuentePrecio(d.pos) + " del " + fechaCorta(d.auto.f) : ", último precio de " + fuentePrecio(d.pos))) :
      fila("Vale", eur(d.val, 2), d.actualizada ? "Lo que apuntaste el " + fecha(d.actualizada) + (d.movs.length ? ", más lo que has movido después" : "") : "Lo que has apuntado")) + "</div>" +
    '<div class="k" style="margin:18px 2px 8px">Lo aportado</div><div class="panel lista">' + fila("En tu foto del " + fechaCorta(d.foto), eur(d.invFoto, 2), "Lo que llevabas metido hasta ese día") +
    (d.deltaInv ? fila("Después de esa foto", eurS(d.deltaInv, 2), d.movs.length ? d.movs.length + (d.movs.length === 1 ? " movimiento apuntado" : " movimientos apuntados") : "Ajustado con tu ficha") : "") + fila("Aportado hoy", eur(d.inv, 2)) + "</div>" +
    '<div class="k" style="margin:18px 2px 8px">La diferencia</div><div class="panel lista">' + fila(d.ben < 0 ? "Pierdes" : "Ganas", eurS(d.ben, 2), d.pct == null ? "" : pctSigno(d.pct) + " sobre lo aportado", sgn(d.ben)) + "</div>" +
    '<p class="tiny" style="margin:12px 2px 0">Sin contar Hacienda ni la comisión de venta. Todavía no lo has cobrado: cambia con el mercado.</p>';
  abrirHoja(d.pos.name, h, { volver: true, alAccion: function (a) { if (a === "__volver") hojaVerPos(id); } });
}

/* ---------- 11 · De cuándo es cada precio, y traer los de hoy ---------- */
function lineaPrecios() {
  var x = puenteConf() ? preciosTraidos(S) : null; if (!x) return "";
  /* 2.27 · tocar la hora de Yahoo la pone al día: el mismo gesto en Inicio y en Patrimonio */
  return '<div class="precios-linea' + (_trayendo ? " pidiendo" : "") + '"><button type="button" class="precios-btn" data-a="traerPrecios" aria-label="Actualizar los precios">' + icono("repetir", 16) + '<small role="status">' +
    (_trayendo ? "Pidiendo los precios…" : x.at ? fuentesPrecio(automaticas(S)) + ", " + haceCuanto(x.at) + (x.sin ? " · " + x.sin + " sin precio" : "") : "Traer precios") + "</small></button></div>";
}
var _trayendo = false;
ACC_EXTRA.traerPrecios = function () {
  if (_trayendo) return; _trayendo = true;
  document.querySelectorAll(".precios-linea").forEach(function (b) { b.classList.add("pidiendo"); b.querySelector("small").textContent = "Pidiendo los precios…"; });
  ARENA.buscar(true); var giro = Date.now(), late = setInterval(function () { ARENA.pulso(.5); }, 700); /* el aro gira lo que tarda la respuesta */
  var t0 = new Date().toISOString(), v0 = totales(S, estadoAlDia(S)).val;
  refrescarPreciosVivos(true).then(function () {
    _trayendo = false; clearInterval(late); setTimeout(function () { ARENA.buscar(false); }, Math.max(0, 900 - (Date.now() - giro)));
    /* Se cuenta cuáles han llegado: si falla una sola, las demás sí están al día. */
    var l = S.posiciones.filter(function (p) { return p.active && !p.candidata && cuentaYahoo(S, p); });
    var no = l.filter(function (p) { var x = precioVivo(p); return !x || !(x.at >= t0); }), dif = totales(S, estadoAlDia(S)).val - v0;
    if ($("#flujo").hidden && $("#hoja").hidden) pintar();
    if (no.length === l.length) return avisar(fuentesPrecio(l) + (fuentesPrecio(l).indexOf(" y ") > 0 ? " no han" : " no ha") + " contestado. Sigo con los precios que ya tenías");
    avisar((dif ? "Precios al día: " + eurS(dif, 2) : "Precios al día, sin cambios") + (no.length ? ". Sin respuesta: " + (no.length === 1 ? no[0].name : no.length + " posiciones") : ""));
  });
};
