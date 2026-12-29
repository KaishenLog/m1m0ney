/* =========================================================================
   M1M0NEY 2.16 · Probar sin tocar (Imagine): «¿Y si…?», Máquina del tiempo y Meses de vida.
   Y en Hacienda, el borrador para la renta. Ninguna de estas pantallas apunta nada.
   ========================================================================= */
function filaRes(k, v, fuerte) { return '<div class="yr' + (fuerte ? " fuerte" : "") + '"><span>' + k + '</span><b class="num">' + v + "</b></div>"; }
var NADA_SE_GUARDA = '<p class="tiny" style="margin:12px 2px 0">Es una prueba: no se apunta ni cambia nada.</p>';

/* ---------- ¿Y si…? ---------- */
function posVendibles() { var e = estadoAlDia(S); return S.posiciones.filter(function (p) { return p.active && !p.candidata && !p.practica && !esParado(S, p) && e && e.v[p.id] && e.v[p.id].val > 0; }); }
function hojaYSi(modo) {
  if (!ultimoCorte(S)) return avisar("Primero haz una foto del mes");
  var lista = posVendibles();
  var st = ui.ysi || (ui.ysi = { modo: "vender", pos: null, parte: 50, extra: 200, anios: 5, caida: 20 });
  if (modo) st.modo = modo;
  if (!lista.some(function (p) { return p.id === st.pos; })) st.pos = lista.length ? lista[0].id : null;
  var rango = function (nombre, min, max, paso, v, et) { return '<input type="range" name="' + nombre + '" min="' + min + '" max="' + max + '" step="' + paso + '" value="' + v + '" aria-label="' + et + '">'; };
  var cuerpo = '<div class="chips" role="tablist">' + [["vender", "Vender"], ["mas", "Meter más"], ["caida", "Que caiga"]].map(function (x) {
    return '<button type="button" role="tab" aria-selected="' + (st.modo === x[0]) + '" class="chip' + (st.modo === x[0] ? " on" : "") + '" data-h="modo:' + x[0] + '">' + x[1] + "</button>"; }).join("") + "</div>";
  if (st.modo === "vender") {
    if (!lista.length) cuerpo += '<p class="quiet">No tienes ninguna inversión que vender.</p>';
    else {
      var r = simularVenta(S, st.pos, valorDe(st.pos) * st.parte / 100);
      cuerpo += campo("¿Qué vendes?", '<select name="pos">' + lista.map(function (p) { return '<option value="' + p.id + '"' + (p.id === st.pos ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + "</select>") +
        campo("¿Cuánto?", '<input class="importe" name="imp" type="text" inputmode="decimal" value="' + esc(centTexto(r.importe)) + '">') + rango("parte", 0, 100, 5, st.parte, "Parte que vendes") +
        '<div class="ysi-res" id="ysiRes" aria-live="polite">' + resVenta(r) + "</div>";
    }
  } else if (st.modo === "mas") {
    cuerpo += '<div class="ysi-et"><span>Metes además cada mes</span><b class="num" id="ysiExtra">' + eur(st.extra * 100) + "</b></div>" + rango("extra", 0, 2000, 50, st.extra, "Lo que metes además cada mes") +
      '<div class="chips mini envuelve">' + [1, 5, 10, 20].map(function (n) { return '<button type="button" class="chip' + (st.anios === n ? " on" : "") + '" data-h="anios:' + n + '">' + n + (n === 1 ? " año" : " años") + "</button>"; }).join("") + "</div>" +
      '<div class="ysi-res" id="ysiRes" aria-live="polite">' + resMas(st) + "</div>";
  } else {
    cuerpo += '<div class="ysi-et"><span>Lo invertido cae un</span><b class="num" id="ysiCaida">' + st.caida + " %</b></div>" + rango("caida", 5, 70, 5, st.caida, "Cuánto cae lo invertido") +
      '<div class="ysi-res" id="ysiRes" aria-live="polite">' + resCaida(st) + "</div>";
  }
  cuerpo = cuerpo.replace("</div>", "</div>" + '<div id="ysiDib">' + dibujoYSi(st) + "</div>"); /* la balanza, justo bajo los tres modos */
  var balanza = function () { $("#ysiDib").innerHTML = dibujoYSi(st); ARENA.pintar(); };
  abrirHoja("¿Y si…?", cuerpo + NADA_SE_GUARDA, {
    alAccion: function (a) {
      if (a.indexOf("modo:") === 0) return hojaYSi(a.slice(5));
      if (a.indexOf("anios:") === 0) { st.anios = +a.slice(6); return hojaYSi(); }
    },
    alCambiar: function (ev, form) {
      var el = ev.target, res = $("#ysiRes"); if (!res) return; setTimeout(function () { if ($("#ysiDib")) balanza(); }, 0);
      if (el.name === "pos") { if (st.pos !== el.value) { st.pos = el.value; hojaYSi(); } return; }
      if (el.name === "parte") { st.parte = +el.value; var r = simularVenta(S, st.pos, valorDe(st.pos) * st.parte / 100); form.elements.imp.value = centTexto(r.importe); res.innerHTML = resVenta(r); return; }
      if (el.name === "imp") { var v = valorDe(st.pos), x = Math.max(0, aCent(el.value)), r2 = simularVenta(S, st.pos, x); st.parte = v ? Math.min(100, r2.importe / v * 100) : 0; form.elements.parte.value = st.parte; res.innerHTML = resVenta(r2) + (x > v ? '<p class="tiny">Solo tienes ' + eur(v, 2) + ": calculo con todo.</p>" : ""); return; }
      if (el.name === "extra") { st.extra = +el.value; $("#ysiExtra").textContent = eur(st.extra * 100); res.innerHTML = resMas(st); return; }
      if (el.name === "caida") { st.caida = +el.value; $("#ysiCaida").textContent = st.caida + " %"; res.innerHTML = resCaida(st); }
    },
    alEnviar: function () { if (document.activeElement) document.activeElement.blur(); }
  });
}
/* A la izquierda, hoy; a la derecha, lo que pruebas. Lo que perderías se separa del montón */
function dibujoYSi(st) {
  var uc = estadoAlDia(S), a, b, ta = "Hoy", tb = "Tendrías", col = 13;
  if (st.modo === "vender") { var r = st.pos && simularVenta(S, st.pos, valorDe(st.pos) * st.parte / 100); if (!r) return ""; a = r.antes; b = r.despues; tb = "Te quedarían"; col = 17; }
  else if (st.modo === "mas") { var m0 = Math.max(0, mediaInvertida(S, 12)); a = maquinaTiempo(S, st.anios, m0).escenarios[1].valor; b = maquinaTiempo(S, st.anios, m0 + st.extra * 100).escenarios[1].valor; ta = "Como vas"; tb = "Metiendo más"; }
  else { var c = simularCaida(S, st.caida); a = c.antes; b = c.despues; }
  return '<div class="balanza">' + arena("balanza", { partes: partesFamilia(uc), a: a || 1, b: b || 0, col: col }, { k: "balanza", principal: true, clase: "ar-balanza" }) + '<div><span>' + ta + '</span><b class="num">' + eur(a) + '</b></div><div><span>' + tb + '</span><b class="num">' + eur(b) + "</b></div></div>";
}
function valorDe(posId) { var e = estadoAlDia(S); return e && e.v[posId] ? e.v[posId].val : 0; }
function resVenta(r) {
  return filaRes("Ganancia de lo que vendes", '<span class="' + sgn(r.ganancia) + '">' + eurS(r.ganancia, 2) + "</span>") +
    filaRes("Hacienda, estimado", r.impuesto ? "−" + eur(r.impuesto, 2) : eur(0, 2)) + (r.comision ? filaRes("Comisión de venta", "−" + eur(r.comision, 2)) : "") +
    filaRes("Te llegaría", eur(r.llega, 2), true) + filaRes("Tu patrimonio", eur(r.antes) + " → " + eur(r.despues)) +
    '<p class="tiny">' + (r.regla && r.regla.clase === "fijo" ? "Un rescate del plan suma a tu nómina y paga a tu tipo marginal; y solo se puede sacar en los casos que permite la ley." :
      r.regla && r.regla.clase === "exento" ? "Esta posición está marcada como que no tributa." : r.ganancia < 0 ? "Vender con pérdida no paga, y esa pérdida puede restarse de otras ganancias." : "Hacienda se calcula con los tramos sobre todo lo que ya llevas este año.") + "</p>";
}
function resMas(st) {
  var base_ = Math.max(0, mediaInvertida(S, 12)), ahora = maquinaTiempo(S, st.anios, base_), mas = maquinaTiempo(S, st.anios, base_ + st.extra * 100);
  var a = ahora.escenarios[1], b = mas.escenarios[1];
  return filaRes("Como vas (" + eur(base_) + " al mes)", eur(a.valor)) + filaRes("Metiendo " + eur(base_ + st.extra * 100) + " al mes", eur(b.valor), true) +
    filaRes("Diferencia", '<span class="pos">' + eurS(b.valor - a.valor) + "</span>") + filaRes("De ella, puesto por ti", eur(st.extra * 100 * 12 * st.anios)) +
    '<p class="tiny">Suponiendo un ' + numTexto(a.pct) + " % al año sobre lo invertido (tu escenario medio). Es una suposición, no una previsión.</p>";
}
function resCaida(st) {
  var c = simularCaida(S, st.caida), m = mesesDeVida(S);
  return filaRes("Perderías", '<span class="neg">−' + eur(c.pierde) + "</span>") + filaRes("Te quedarías con", eur(c.despues), true) +
    filaRes("Sobre todo tu patrimonio", "−" + numTexto(Math.round(c.totalPct * 10) / 10) + " %") +
    '<div class="ysi-barra" aria-hidden="true"><i style="width:' + (c.antes ? c.parado / c.antes * 100 : 0) + '%" class="parado"></i><i style="width:' + (c.antes ? (c.invertido - c.pierde) / c.antes * 100 : 0) + '%" class="inv"></i><i style="width:' + c.totalPct + '%" class="pierde"></i></div>' +
    '<p class="tiny">El dinero parado (' + eur(c.parado) + ") no se mueve. Mientras no vendas, la pérdida no es definitiva." + (m && m.mesesParado != null ? " Con lo parado vivirías " + m.mesesParado + (m.mesesParado === 1 ? " mes" : " meses") + " sin tener que vender." : "") + "</p>";
}

/* ---------- Máquina del tiempo ---------- */
function hojaMaquina() {
  if (!ultimoCorte(S)) return avisar("Primero haz una foto del mes");
  var st = ui.maq || (ui.maq = { anios: 5, aporte: null });
  if (st.aporte == null) st.aporte = Math.max(0, Math.round(mediaInvertida(S, 12) / 100) * 100);
  abrirHoja("Máquina del tiempo", '<div id="maqRes" aria-live="polite">' + resMaquina(st) + "</div>" +
    '<input type="range" name="anios" min="0" max="30" step="1" value="' + st.anios + '" aria-label="Años hacia delante">' +
    '<div class="chips mini envuelve">' + [1, 5, 10, 20].map(function (n) { return '<button type="button" class="chip" data-h="a:' + n + '">' + n + (n === 1 ? " año" : " años") + "</button>"; }).join("") + "</div>" +
    campo("Metes cada mes", '<input class="importe" name="aporte" type="text" inputmode="decimal" value="' + esc(centTexto(st.aporte)) + '">', "Empiezo con tu media de los últimos 12 meses") +
    '<p class="tiny">Tres suposiciones sobre lo invertido; el dinero parado se queda igual. No descuenta Hacienda ni la inflación. <button type="button" class="textlink" data-h="rentab">Cambiar las rentabilidades</button></p>' + bloqueAcierto() + NADA_SE_GUARDA, {
    alAccion: function (a) {
      if (a.indexOf("a:") === 0) { st.anios = +a.slice(2); var r = document.querySelector('#hoja [name="anios"]'); if (r) r.value = st.anios; $("#maqRes").innerHTML = resMaquina(st); ARENA.pintar(); return; }
      if (a === "rentab") { cerrarHoja(); setTimeout(function () { ACC.parametros(); }, 280); }
    },
    alCambiar: function (ev) {
      var el = ev.target;
      if (el.name === "anios") st.anios = +el.value; else if (el.name === "aporte") st.aporte = Math.max(0, aCent(el.value)); else return;
      $("#maqRes").innerHTML = resMaquina(st); ARENA.pintar();
    },
    alEnviar: function () { if (document.activeElement) document.activeElement.blur(); }
  });
}
/* 2.28 · Lo que habrías esperado hace un año, contra lo que hay */
function bloqueAcierto() {
  var r = esperadoContraReal(S); if (!r) return ""; var f = function (k, v, c) { return '<div class="yr' + (c ? " fuerte" : "") + '"><span>' + k + '</span><b class="num ' + (c ? sgn(v) : "") + '">' + (c === 1 || c === 0 ? eurS(v) : eur(v)) + "</b></div>"; };
  return bloque("¿Acertaste hace un año?", '<div class="panel pad ysi-res"><p class="conclusion">Tienes ' + eur(Math.abs(r.dif)) + (r.dif >= 0 ? " más" : " menos") + " de lo que habrías esperado.</p>" + f("Habrías esperado", r.esperado) + f("Tienes", r.real) + f("Por lo que metiste", r.difTuyo, 0) + f("Por el mercado", r.difMercado, 0) + '<p class="tiny" style="margin:8px 0 0">Desde la foto de ' + mesAnioL(r.desde) + ": lo que tenías entonces, " + eur(r.ritmo) + " al mes " + (r.conRitmo ? "(tu ritmo de antes)" : "(lo que has metido)") + " y un " + numTexto(r.rent) + " % al año sobre lo invertido.</p></div>");
}
function resMaquina(st) {
  var m = maquinaTiempo(S, st.anios, st.aporte), media = m.escenarios[1], y = fechaDe(hoyISO()).getFullYear() + st.anios;
  var mx = Math.max.apply(null, m.escenarios.map(function (e) { return e.valor; }).concat([m.hoy, 1])), N = Math.max(1, st.anios);
  var X = function (i) { return (i / N * 320).toFixed(1); }, Y = function (v) { return (112 - v / mx * 104).toFixed(1); };
  var linea = function (serie, cls) { return '<path class="' + cls + '" d="' + serie.map(function (v, i) { return (i ? "L" : "M") + X(i) + " " + Y(v); }).join(" ") + (serie.length === 1 ? " L320 " + Y(serie[0]) : "") + '" vector-effect="non-scaling-stroke"/>'; };
  var nombres = { prudente: "Prudente", media: "Media", optimista: "Optimista" };
  return '<div class="k">' + (st.anios ? "En " + y + " · dentro de " + st.anios + (st.anios === 1 ? " año" : " años") : "Hoy") + "</div>" +
    '<div class="cifra-grande maq-cifra">' + cifraPartida(media.valor) + "</div>" +
    arena("columnas", { priv: false, g: .34, c: colsMaquina(m, st.anios, 6) }, { k: "maq", principal: true, clase: "ar-maq" }) +
    '<div class="maq-ley"><span><i style="background:#b8c6d8"></i>Lo de hoy</span><span><i style="background:#46acf0"></i>Lo que metes</span><span><i style="background:#be70f4"></i>Lo que crece</span></div>' +
    '<svg class="maq-graf" viewBox="0 0 320 120" width="100%" height="74" preserveAspectRatio="none" role="img" aria-label="Tres caminos posibles">' +
    linea(m.escenarios[2].serie, "optimista") + linea(media.serie, "media") + linea(m.escenarios[0].serie, "prudente") + "</svg>" +
    '<div class="maq-esc">' + m.escenarios.map(function (e) { return '<div class="' + e.id + '"><span><i></i>' + nombres[e.id] + " · " + numTexto(e.pct) + ' %</span><b class="num">' + eur(e.valor) + "</b></div>"; }).join("") +
    "</div>" + (st.anios ? '<p class="maq-puesto">De eso habrás puesto tú <b class="num">' + eur(m.puesto) + "</b> (lo de hoy más lo que metas).</p>" : "");
}

/* ---------- Meses de vida ---------- */
function hojaVida() {
  if (!ultimoCorte(S)) return avisar("Primero haz una foto del mes");
  var m = mesesDeVida(S), cuerpo;
  var gastoCampo = campo("¿Cuánto gastas al mes, más o menos?", '<input class="importe" name="gasto" type="text" inputmode="decimal" placeholder="1.200" value="' + (m.gasto ? esc(centTexto(m.gasto)) : "") + '">', "Un solo número. No es un control de gastos");
  if (!(m.gasto > 0)) cuerpo = '<p class="flujo-sub" style="margin-top:0">Con tu gasto de un mes te digo cuántos meses podrías vivir de lo que tienes.</p>' + gastoCampo + botonera("Calcular");
  else {
    var a = Math.floor(m.meses / 12), r = m.meses % 12;
    cuerpo = '<div class="vida-num"><b class="num">' + m.meses + "</b><span>" + (m.meses === 1 ? "mes" : "meses") + "</span></div>" +
      '<p class="vida-frase">' + (a ? "Son " + a + (a === 1 ? " año" : " años") + (r ? " y " + r + (r === 1 ? " mes" : " meses") : "") + " " : "") + "viviendo de lo que tienes, sin ingresar nada, gastando " + eur(m.gasto) + " al mes.</p>" +
      (m.meses ? arena("meses", { t: Math.min(120, m.meses), s: m.mesesParado }, { k: "meses", principal: true, clase: "ar-meses", estilo: "aspect-ratio:" + 12 + "/" + Math.ceil(Math.min(120, m.meses) / 12) }) + '<div class="maq-ley"><span><i style="background:#1cba86"></i>Sin vender nada</span><span><i style="background:#3a80ff"></i>Vendiendo</span><span>Cada fila, un año</span></div>' : "") +
      '<div class="ysi-res">' + filaRes("Si lo vendieras todo hoy", eur(m.neto)) + (m.hacienda || m.comision ? filaRes("Ya restado: Hacienda y comisiones", "−" + eur(m.hacienda + m.comision)) : "") +
      filaRes("Sin vender nada (solo lo parado)", m.mesesParado + (m.mesesParado === 1 ? " mes" : " meses")) + "</div>" +
      (m.pension ? '<p class="tiny">No cuento tu plan de pensiones (' + eur(m.pension) + "): no se puede sacar cuando quieras.</p>" : "") +
      '<details class="mas-campos"><summary>Cambiar mi gasto</summary>' + gastoCampo + botonera("Guardar") + "</details>";
  }
  abrirHoja("Meses de vida", cuerpo, {
    foco: m.gasto > 0 ? null : '[name="gasto"]',
    alEnviar: function (f) {
      var g = Math.max(0, aCent(f.gasto || ""));
      if (!g) return avisarCampo("gasto", "Escribe cuánto gastas al mes, por ejemplo 1.200");
      if (frenarEnHoja(document.querySelector("#hoja form"), sospechaGasto(g))) return;
      S.settings.gastoMensual = g; guardar(); pintar(); hojaVida();
    }
  });
}
function sospechaGasto(g) {
  var s = sospechaCifra(g, S.settings.gastoMensual, 30000);
  if (s) { s.detalle = "Pones " + eur(g) + " al mes y antes eran " + eur(S.settings.gastoMensual) + "."; return [s]; }
  return g >= 2000000 ? [{ tipo: "salto", titulo: "Es mucho para un mes", detalle: "Pones " + eur(g) + "." }] : [];
}

/* ---------- Borrador para la renta ---------- */
function hojaBorrador(anio) {
  var b = borradorRenta(S, anio);
  var tabla = function (cab, filas) { return '<table class="tabla renta"><tr>' + cab.map(function (c, i) { return "<th" + (i ? ' class="num"' : "") + ">" + c + "</th>"; }).join("") + "</tr>" + filas.map(function (f) { return "<tr>" + f.map(function (c, i) { return "<td" + (i ? ' class="num"' : "") + ">" + c + "</td>"; }).join("") + "</tr>"; }).join("") + "</table>"; };
  var h = "";
  if (b.ventas.length) h += '<h3 class="renta-t">Ventas</h3>' + b.ventas.map(function (v) {
    return '<div class="panel pad renta-v"><b>' + esc(v.nombre) + "</b>" + (v.n > 1 ? ' <span class="quiet">· ' + v.n + " ventas</span>" : "") + filaRes("Valor de venta", eur(v.importe, 2)) + filaRes("Valor de compra", eur(v.coste, 2)) +
      filaRes(v.ganancia >= 0 ? "Ganancia" : "Pérdida", '<span class="' + sgn(v.ganancia) + '">' + eurS(v.ganancia, 2) + "</span>", true) + (v.retenido ? filaRes("Ya retenido", eur(v.retenido, 2)) : "") +
      (v.sinUnidades ? '<p class="tiny">' + (v.sinUnidades === 1 ? "Una venta va" : v.sinUnidades + " ventas van") + " sin participaciones: el valor de compra es estimado.</p>" : "") + "</div>";
  }).join("");
  if (b.cobros.length) h += '<h3 class="renta-t">Dividendos e intereses</h3><div class="panel">' + tabla(["De", "Bruto", "Retenido"], b.cobros.map(function (v) { return [esc(v.nombre), eur(v.bruto, 2), eur(v.retenido, 2)]; })) + "</div>";
  if (b.rescates.length) h += '<h3 class="renta-t">Plan de pensiones rescatado</h3><div class="panel">' + tabla(["Plan", "Rescatado"], b.rescates.map(function (v) { return [esc(v.nombre), eur(v.importe, 2)]; })) + '</div><p class="tiny">Va con tus rendimientos del trabajo, no con el ahorro.</p>';
  if (!h) h = '<p class="quiet">En ' + b.anio + " no hay ventas, rescates ni cobros apuntados.</p>";
  abrirHoja("Borrador de la renta " + b.anio, h +
    (b.ventas.length || b.cobros.length || b.rescates.length ? '<div class="botonera"><button type="button" class="btn" data-h="copiar">Copiar</button><button type="button" class="btn prim" data-h="archivo">Guardar como hoja de cálculo</button></div>' : "") +
    '<p class="tiny" style="margin:12px 2px 0">Sale de lo que has apuntado y son estimaciones. Antes de presentar, compáralo con los datos fiscales de Hacienda y de tu banco: mandan ellos.</p>', {
    alAccion: function (a) {
      if (a === "copiar") {
        var txt = csvRenta(S, b).replace(/;/g, "\t");
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { avisar("Copiado. Pégalo donde quieras"); }).catch(function () { avisar("No he podido copiar. Usa «Guardar como hoja de cálculo»"); });
        else avisar("Este navegador no deja copiar. Usa «Guardar como hoja de cálculo»");
      }
      if (a === "archivo") {
        var archivo = new File(["\ufeff" + csvRenta(S, b)], "M1M0NEY renta " + b.anio + ".csv", { type: "text/csv" });
        compartirODescargar(archivo.name, archivo, function () { avisar("Guardado"); });
      }
    }
  });
}
/* De abril a junio, si el año pasado vendiste o cobraste algo, se ofrece una vez. */
function tareaRenta() {
  var d = fechaDe(hoyISO()), m = d.getMonth(); if (m < 3 || m > 5) return null;
  var y = String(d.getFullYear() - 1);
  if (S.settings.rentaVista === y || aniosConVentas(S).indexOf(y) < 0) return null;
  return { id: "renta", prio: 35, texto: "Tu borrador de la renta " + y, sub: "Ventas, ganancias y cobros, listo para copiar", boton: "Verlo", accion: "borradorRenta:" + y };
}
ACC_EXTRA.ysi = function () { hojaYSi(); };
ACC_EXTRA.maquina = function () { hojaMaquina(); };
ACC_EXTRA.vida = function () { hojaVida(); };
ACC_EXTRA.borradorRenta = function (y) {
  var hoyY = fechaDe(hoyISO()).getFullYear(); if (+y === hoyY - 1 && S.settings.rentaVista !== y) { S.settings.rentaVista = y; guardar(); pintar(); }
  hojaBorrador(y);
};
