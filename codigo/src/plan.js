/* =========================================================================
   M1M0NEY 2 · Análisis extra y planificador de reparto (pantalla 9)
   El planificador solo reparte entre lo que Joan ha creado. No propone productos ni opina.
   ========================================================================= */

function analisisExtra(uc, op) {
  op = op || {};
  var t = totales(S, uc), html = "", st = S.settings;
  var tir = tirAnual(S), infl = st.inflacion || 0;
  var figs = "";
  if (tir != null) {
    var real = ((1 + tir / 100) / (1 + infl / 100) - 1) * 100;
    figs += fig("Rentabilidad anual", '<span class="' + sgn(tir) + '">' + pctSigno(tir) + "</span>", "lo que rinde cada año", "tir") +
      fig("Tras la inflación", '<span class="' + sgn(real) + '">' + pctSigno(real) + "</span>", "con " + numTexto(infl) + " % de inflación", "inflacion");
  }
  var parado = 0; filasVisibles(S, uc).forEach(function (r) { if (esParado(S, r.pos)) parado += r.val; });
  if (st.gastoMensual > 0) figs += fig("Colchón", (parado / st.gastoMensual).toFixed(1).replace(".", ",") + " meses", eur(parado) + " parados", "colchon");
  var filas = filasVisibles(S, uc).sort(function (a, b) { return b.val - a.val; });
  if (filas.length && t.val > 0) {
    var top = filas[0].val / t.val * 100;
    figs += fig("Concentración", '<span class="' + (top > 40 ? "neg" : "") + '">' + pct(top) + "</span>", "en " + esc(filas[0].pos.name), "concentracion");
  }
  if (figs) html += '<div class="figs">' + figs + "</div>";
  if (!(st.gastoMensual > 0)) html += '<div class="nota">Pon tu gasto mensual aproximado en <button class="textlink" data-a="parametros">Parámetros</button> y verás cuántos meses te cubre tu dinero parado.</div>';
  var aport = mediaInvertida(S, 12), anios = ui.aniosProy || 10;
  var esc3 = [["prudente", "#ffc27a"], ["media", "var(--accent)"], ["optimista", "#a8ffcf"]].map(function (e) { return { n: e[0], c: e[1], s: proyectar(t.val, Math.max(0, aport), st.rentab[e[0]], anios) }; });
  var max = Math.max.apply(null, esc3[2].s), W = 320, H = 120;
  var linea = function (s) { return s.map(function (v, k) { return (k ? "L" : "M") + (4 + k / anios * (W - 8)).toFixed(1) + " " + (6 + (1 - v / max) * (H - 12)).toFixed(1); }).join(""); };
  html += bloque("Proyección", '<div class="panel pad"><div class="chips mini">' + [10, 20, 30].map(function (a) { return '<button class="chip ' + (anios === a ? "on" : "") + '" data-a="aniosProy:' + a + '">' + a + " años</button>"; }).join("") + "</div>" +
    '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" height="' + H + '" preserveAspectRatio="none" role="img" aria-label="Proyección">' + esc3.map(function (e) { return '<path d="' + linea(e.s) + '" fill="none" stroke="' + e.c + '" stroke-width="2" vector-effect="non-scaling-stroke"/>'; }).join("") + "</svg>" +
    '<div class="partes tres">' + esc3.map(function (e) { return '<div><span class="k" style="color:' + e.c + '">' + e.n + " · " + numTexto(st.rentab[e.n]) + ' %</span><b class="num">' + eur(e.s[e.s.length - 1]) + "</b></div>"; }).join("") + "</div>" +
    '<p class="tiny">Si sigues metiendo ' + eur(Math.max(0, aport)) + " al mes (tu media del último año) y el conjunto rinde cada porcentaje. No tiene en cuenta impuestos ni inflación: es una orientación, no una previsión.</p></div>", hudBoton("proy", "la proyección"));
  if (!op.sinPlan) html += bloque("Planificador", '<button type="button" class="panel fila plan-entrada" data-a="plan">' + insignia("grafica", "hexagono", 7, 44) + '<span class="txt"><strong>' + (S.planes.length ? "Tu plan de reparto" : "Dibuja el reparto al que quieres llegar") + "</strong><small>" +
    (S.planes.length ? esc(resumenPlan()) : "La app calcula cuánto meter cada mes y en qué") + "</small></span>" + icono("adelante", 18, "chev") + "</button>");
  return html;
}
function resumenPlan() {
  var p = S.planes[0]; if (!p) return "";
  return Object.keys(p.objetivo).filter(function (k) { return p.objetivo[k] > 0 && porId(S.familias, k); }).map(function (k) { return porId(S.familias, k).nombre + " " + p.objetivo[k] + " %"; }).join(" · ");
}
EXPLICA.tir = ["Rentabilidad anual", "Lo que rinde tu dinero cada año, teniendo en cuenta cuándo metiste cada euro.", "TIR, tasa interna de retorno"];
EXPLICA.inflacion = ["Tras la inflación", "La rentabilidad anual menos la subida de precios que pusiste en Parámetros. Si sale positiva, tu dinero compra más cosas que antes.", "rentabilidad real (la otra, sin descontar precios, es la nominal)"];
EXPLICA.colchon = ["Colchón", "Cuántos meses podrías vivir con tu dinero parado (cuentas y efectivo), según el gasto mensual que tecleaste. No es un control de gastos: el gasto lo pones tú."];
EXPLICA.concentracion = ["Concentración", "Qué parte de todo está en tu posición más grande. Por encima del 40 %, lo que le pase a esa posición pesa mucho en tu patrimonio."];

/* ---------- Planificador ---------- */

function planNuevo() {
  var uc = ultimoCorte(S), g = agrupar(S, uc, "familia").filter(function (x) { return porId(S.familias, x.grupo.id); });
  var obj = {}, suma = 0;
  S.familias.forEach(function (f) { obj[f.id] = 0; });
  g.forEach(function (x) { obj[x.grupo.id] = Math.round(x.peso); suma += Math.round(x.peso); });
  var k0 = g[0] ? g[0].grupo.id : S.familias[0] && S.familias[0].id; if (k0) obj[k0] += 100 - suma;
  return { id: uid("pl"), objetivo: obj, modo: "aportar", aportacion: Math.max(0, mediaInvertida(S, 12)) || 30000, dentro: {} };
}
/* Mover una barra: las demás se ajustan en proporción para que siempre sume 100 %. */
function ajustarA100(obj, k, v) {
  v = Math.max(0, Math.min(100, Math.round(v)));
  var otros = Object.keys(obj).filter(function (x) { return x !== k; }), resto = 100 - v, sumaO = otros.reduce(function (a, x) { return a + obj[x]; }, 0);
  obj[k] = v;
  otros.forEach(function (x) { obj[x] = sumaO ? Math.round(obj[x] / sumaO * resto) : Math.round(resto / otros.length); });
  var dif = 100 - Object.keys(obj).reduce(function (a, x) { return a + obj[x]; }, 0);
  if (dif && otros.length) { var mayor = otros.sort(function (a, b) { return obj[b] - obj[a]; })[0]; obj[mayor] += dif; }
  return obj;
}
function hojaPlan(P) {
  if (!S.familias.length) return abrirHoja("Planificador", vacio("planeta", "Primero, tus familias", "El planificador reparte entre las familias que tú defines: renta fija, variable, liquidez… Créalas en Ajustes › Mi estructura › Familias y asigna cada tipo a una.", '<button type="button" class="btn prim" data-h="familias">Ir a Familias</button>'), { alAccion: function () { cerrarHoja(); hojaLista("familias"); } });
  P = P || clone(S.planes[0] || planNuevo());
  S.familias.forEach(function (f) { if (P.objetivo[f.id] == null) P.objetivo[f.id] = 0; });
  var uc = ultimoCorte(S), res = planDelMes(S, P), total = totales(S, uc).val;
  var cand = function (fid) { return S.posiciones.filter(function (p) { var f = familiaDe(S, p); return p.candidata && f && f.id === fid; }).map(function (p) { return p.name; }); };
  var cuerpo = '<p class="flujo-sub" style="margin-top:0">Dibuja el reparto al que quieres llegar. La app calcula cuánto meter cada mes y en qué.</p>' +
    '<div class="panel pad plan-barras">' + S.familias.map(function (f) {
      var r = res.filter(function (x) { return x.famId === f.id; })[0] || { actualPct: 0 }, o = P.objetivo[f.id] || 0, dif = o - r.actualPct, c = f.color ? "var(--c" + f.color + ")" : "var(--accent)";
      var cs = cand(f.id);
      return '<div class="plan-fila"><div class="plan-et"><i class="pt" style="background:' + c + '"></i><b>' + esc(f.nombre) + "</b>" + (cs.length ? '<small class="etiqueta neutra">candidata: ' + esc(cs.join(", ")) + "</small>" : "") +
        '<span class="num t2">' + pct(r.actualPct) + ' →</span><b class="num" id="po_' + f.id + '">' + o + ' %</b></div>' +
        '<div class="barra-doble"><span class="hoy" style="width:' + Math.min(100, r.actualPct) + '%"></span><input type="range" name="obj_' + f.id + '" min="0" max="100" value="' + o + '" style="--c:' + c + '" aria-label="Objetivo de ' + esc(f.nombre) + '"></div>' +
        '<div class="plan-pie"><small class="num ' + (Math.abs(dif) < 1 ? "" : dif > 0 ? "pos" : "neg") + '">' + (Math.abs(dif) < 1 ? "en su sitio" : (dif > 0 ? "faltan " : "sobran ") + pct(Math.abs(dif))) + '</small><button type="button" class="textlink" data-h="dentro:' + f.id + '">Repartir dentro</button></div></div>';
    }).join("") + '<p class="tiny">Al mover una barra, las demás se ajustan para que siempre sume 100 %. Las candidatas (posiciones con valor 0 que creaste) también cuentan.</p></div>' +
    '<div class="k" style="margin:18px 2px 8px">Cómo llegar</div>' + selector("modo", [{ v: "aportar", t: "Solo aportando" }, { v: "vender", t: "Vender y comprar" }], P.modo);
  if (P.modo === "aportar") {
    var media = mediaInvertida(S, 12);
    cuerpo += campo("Aporto cada mes", importe("aportacion", P.aportacion), media > 0 ? "Tu media de los últimos 12 meses: " + eur(media) + "." : "");
    var mesesHasta = mesesParaLlegar(P);
    cuerpo += '<div class="nota">' + (mesesHasta === 0 ? "Ya estás en tu reparto objetivo." : mesesHasta ? "Solo aportando, llegas al reparto en unos <b>" + mesesHasta + (mesesHasta === 1 ? " mes" : " meses") + "</b>." : "Solo aportando, con esta cifra no llegas en 10 años: prueba «Vender y comprar».") + "</div>";
  } else {
    var venta = res.filter(function (x) { return x.importe < 0; }).reduce(function (a, x) { return a - x.importe; }, 0);
    var lat = impuestoLatente(S, uc), imp = total ? Math.round(lat.total * venta / total) : 0;
    cuerpo += '<div class="nota">Hoy mismo vendes <b class="num">' + eur(venta) + "</b> de lo que sobra y lo compras donde falta. Impuesto estimado de esas ventas: <b class=\"num\">" + eur(imp) + "</b> (aproximado, en proporción a tu ganancia latente).</div>";
  }
  var lineas = [];
  res.forEach(function (r) { r.posiciones.forEach(function (x) { if (x.importe) lineas.push({ n: x.pos.name, donde: r.nombre + (x.pos.candidata ? " · candidata" : ""), v: x.importe }); }); if (!r.posiciones.length && r.importe) lineas.push({ n: r.nombre, donde: "sin posiciones: crea una", v: r.importe }); });
  cuerpo += bloque(P.modo === "aportar" ? "Este mes" : "Las operaciones", '<div class="panel lista">' + (lineas.length ? lineas.map(function (l) {
    return '<div class="fila"><span class="txt"><strong>' + esc(l.n) + "</strong><small>" + esc(l.donde) + '</small></span><span class="der num ' + (l.v < 0 ? "neg" : "") + '">' + (l.v < 0 ? "vende " + eur(-l.v) : eur(l.v)) + "</span></div>";
  }).join("") : '<div class="fila"><span class="txt"><small>Nada que mover: ya estás en tu reparto.</small></span></div>') + "</div>", '<span class="num tiny">' + eur(lineas.reduce(function (a, l) { return a + Math.max(0, l.v); }, 0)) + "</span>");
  cuerpo += '<p class="tiny">El planificador solo reparte entre lo que tú has creado y hace aritmética con tus reglas. No propone productos ni es asesoramiento financiero. Cada foto del mes recalcula el plan.</p>' +
    botonera("Guardar plan", S.planes.length ? '<button type="button" class="btn peligro" data-h="borrarPlan">Quitar plan</button>' : null);
  abrirHoja("Planificador", cuerpo, {
    alCambiar: function (e, form) {
      var n = e.target.name || "";
      if (n.indexOf("obj_") === 0) {
        ajustarA100(P.objetivo, n.slice(4), Number(e.target.value));
        Object.keys(P.objetivo).forEach(function (k) { var i = form["obj_" + k], b = $("#po_" + k); if (i && i !== e.target) i.value = P.objetivo[k]; if (b) b.textContent = P.objetivo[k] + " %"; });
        clearTimeout(hojaPlan._t); hojaPlan._t = setTimeout(function () { var y = $("#hoja").scrollTop; hojaPlan(P); $("#hoja").scrollTop = y; }, 600);
      }
      if (n === "aportacion") { P.aportacion = aCent(e.target.value || "0"); clearTimeout(hojaPlan._t); hojaPlan._t = setTimeout(function () { var y = $("#hoja").scrollTop; hojaPlan(P); $("#hoja").scrollTop = y; var i = $('#hoja [name="aportacion"]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 900); }
    },
    alAccion: function (a) {
      if (a.indexOf("sel:modo:") === 0) { P.modo = a.slice(9); var y = $("#hoja").scrollTop; hojaPlan(P); $("#hoja").scrollTop = y; }
      if (a.indexOf("dentro:") === 0) hojaDentro(P, a.slice(7));
      if (a === "borrarPlan") { cerrarHoja(); cambiar(function () { S.planes = []; }, "Plan quitado"); }
    },
    alEnviar: function () { cerrarHoja(); cambiar(function () { S.planes = [P]; }, "Plan guardado · cada mes en «Lo próximo»"); }
  });
}
function mesesParaLlegar(P) {
  var uc = ultimoCorte(S), val = {}, total = 0;
  filasVisibles(S, uc).forEach(function (r) { var f = familiaDe(S, r.pos); if (f) { val[f.id] = (val[f.id] || 0) + r.val; } total += r.val; });
  var ok = function () { return Object.keys(P.objetivo).every(function (k) { return Math.abs((total ? (val[k] || 0) / total * 100 : 0) - P.objetivo[k]) < 1.5; }); };
  if (ok()) return 0;
  if (!(P.aportacion > 0)) return null;
  for (var m = 1; m <= 120; m++) {
    var base = total + P.aportacion, huecos = {}, sh = 0;
    Object.keys(P.objetivo).forEach(function (k) { var h = Math.max(0, P.objetivo[k] / 100 * base - (val[k] || 0)); huecos[k] = h; sh += h; });
    Object.keys(P.objetivo).forEach(function (k) { val[k] = (val[k] || 0) + (sh ? P.aportacion * huecos[k] / sh : P.aportacion * P.objetivo[k] / 100); });
    total = base; if (ok()) return m;
  }
  return null;
}
function hojaDentro(P, fid) {
  var f = porId(S.familias, fid), D = P.dentro[fid] || { modo: "iguales", pesos: {} };
  var poss = S.posiciones.filter(function (p) { var ff = familiaDe(S, p); return ff && ff.id === fid && (p.active || p.candidata); });
  var uc = ultimoCorte(S), r = planDelMes(S, Object.assign({}, P, { dentro: Object.assign({}, P.dentro, (function () { var o = {}; o[fid] = D; return o; })()) })).filter(function (x) { return x.famId === fid; })[0];
  var total = totales(S, uc).val;
  if (D.modo === "mio" && !Object.keys(D.pesos).length) poss.forEach(function (p) { D.pesos[p.id] = Math.round(100 / Math.max(1, poss.length)); });
  var cuerpo = '<div class="figs"><div class="fig"><span class="k">Objetivo de la familia</span><span class="v num">' + (P.objetivo[fid] || 0) + ' %</span><span class="s num">' + eur(Math.round(total * (P.objetivo[fid] || 0) / 100)) + '</span></div><div class="fig"><span class="k">Hoy</span><span class="v num">' + eur(r ? r.actual : 0) + "</span></div></div>" +
    (poss.length <= 1 ? '<div class="nota">' + (poss.length ? "Solo tienes " + esc(poss[0].name) + " en esta familia: todo va ahí." : "No tienes posiciones en esta familia. Crea una (puede ser candidata, con valor 0).") + "</div>" :
      selector("modoD", [{ v: "iguales", t: "A partes iguales" }, { v: "mio", t: "Mi reparto" }], D.modo) +
      (D.modo === "mio" ? '<div class="panel pad">' + poss.map(function (p) {
        var e = uc && uc.v[p.id], act = r && r.actual ? (e ? e.val : 0) / r.actual * 100 : 0;
        return '<div class="plan-fila"><div class="plan-et"><b>' + esc(p.name) + '</b><span class="num t2">' + pct(act) + ' →</span><b class="num" id="pd_' + p.id + '">' + (D.pesos[p.id] || 0) + ' %</b></div><input type="range" name="peso_' + p.id + '" min="0" max="100" value="' + (D.pesos[p.id] || 0) + '"></div>';
      }).join("") + "</div>" : "")) +
    (r && r.importe ? bloque(P.modo === "aportar" ? "Este mes" : "Operaciones", '<div class="panel lista">' + r.posiciones.map(function (x) { return '<div class="fila"><span class="txt"><strong>' + esc(x.pos.name) + '</strong></span><span class="der num">' + eur(x.importe) + "</span></div>"; }).join("") + "</div>") : '<p class="tiny">Este mes no le toca nada a esta familia.</p>') +
    botonera("Listo", '<button type="button" class="btn" data-h="volver">Volver</button>');
  abrirHoja("Repartir dentro de " + f.nombre, cuerpo, {
    alCambiar: function (e, form) {
      var n = e.target.name || ""; if (n.indexOf("peso_") !== 0) return;
      ajustarA100(D.pesos, n.slice(5), Number(e.target.value));
      Object.keys(D.pesos).forEach(function (k) { var i = form["peso_" + k], b = $("#pd_" + k); if (i && i !== e.target) i.value = D.pesos[k]; if (b) b.textContent = D.pesos[k] + " %"; });
      P.dentro[fid] = D;
    },
    alAccion: function (a) {
      if (a.indexOf("sel:modoD:") === 0) { D.modo = a.slice(10); D.pesos = D.modo === "mio" ? D.pesos : {}; P.dentro[fid] = D; hojaDentro(P, fid); }
      if (a === "volver") hojaPlan(P);
    },
    alEnviar: function () { P.dentro[fid] = D; hojaPlan(P); }
  });
}
/* «Lo próximo»: el plan del mes, si no se ha apuntado aún ninguna aportación este mes. */
function tareaPlan() {
  var P = S.planes[0]; if (!P || P.modo !== "aportar" || !(P.aportacion > 0) || !ultimoCorte(S)) return null;
  var mes = hoyISO().slice(0, 7);
  if (invertidoEntre(S, mes + "-01", hoyISO()) >= P.aportacion * 0.9) return null;
  var n = 0; planDelMes(S, P).forEach(function (r) { r.posiciones.forEach(function (x) { if (x.importe > 0) n++; }); });
  return { id: "plan", texto: "Plan del mes: " + eur(P.aportacion), sub: "Repartido en " + n + (n === 1 ? " posición" : " posiciones") + " · apúntalo con un toque", accion: "planMes" };
}
/* Apuntar el plan del mes de una vez: una compra por posición, todas desde la misma cuenta. */
function hojaPlanMes() {
  var P = S.planes[0]; if (!P) return hojaPlan();
  var lineas = [];
  planDelMes(S, P).forEach(function (r) { r.posiciones.forEach(function (x) { if (x.importe > 0) lineas.push({ pos: x.pos, fam: r.nombre, v: x.importe }); }); });
  if (!lineas.length) return hojaPlan();
  /* 2.4 · 6.10 [A9]: como mucho 3 compras al mes, empezando por lo que más se aleja del objetivo; ninguna por debajo de la compra mínima.
     Lo que no se compra se reparte entre las que quedan: el total del plan no cambia. */
  var totalPlan = lineas.reduce(function (a, l) { return a + l.v; }, 0), minimo = S.settings.compraMinima > 0 ? S.settings.compraMinima : 5000;
  var ucP = estadoAlDia(S), famAntes = {}, totP = totales(S, ucP).val;
  agrupar(S, ucP, "familia").forEach(function (g) { famAntes[g.grupo.nombre] = g.val; });
  var desvio = function (l) { var obj = 0; (S.familias || []).forEach(function (f) { if (f.nombre === l.fam && P.objetivo) obj = (P.objetivo[f.id] || 0) / 100 * totP; }); return obj - (famAntes[l.fam] || 0); };
  lineas.sort(function (a, b) { return desvio(b) - desvio(a) || b.v - a.v; });
  var quedan = lineas.filter(function (l) { return l.v >= minimo; }).slice(0, 3);
  if (!quedan.length) quedan = [lineas.slice().sort(function (a, b) { return b.v - a.v; })[0]];
  var sumaQ = quedan.reduce(function (a, l) { return a + l.v; }, 0), acumQ = 0;
  quedan.forEach(function (l, i) { var v = i === quedan.length - 1 ? totalPlan - acumQ : Math.round(l.v / sumaQ * totalPlan); acumQ += v; l.v = v; });
  lineas = quedan;
  var acerca = (function () {
    var l = lineas[0], antes = famAntes[l.fam] || 0, suma = lineas.reduce(function (a, x) { return a + x.v; }, 0), deFam = lineas.filter(function (x) { return x.fam === l.fam; }).reduce(function (a, x) { return a + x.v; }, 0);
    if (!totP) return "";
    var p1 = function (x) { return (Math.round(x * 10) / 10).toFixed(1).replace(".", ",") + " %"; };
    return "Te acerca a tu reparto: " + l.fam + " " + p1(antes / totP * 100) + " → " + p1((antes + deFam) / (totP + suma) * 100);
  })();
  var cuentas = S.posiciones.filter(function (p) { return p.active && esParado(S, p); });
  var origen = ui.planOrigen && porId(S.posiciones, ui.planOrigen) ? ui.planOrigen : (cuentas[0] || {}).id || "";
  var total = lineas.reduce(function (a, l) { return a + l.v; }, 0);
  var cuerpo = '<div class="cifra-grande" style="text-align:center;margin:4px 0 2px">' + eur(total) + '</div><p class="flujo-sub" style="text-align:center;margin-top:0">' + lineas.length + (lineas.length === 1 ? " compra" : " compras") + " hoy, según tu reparto objetivo</p>" +
    '<div class="panel lista">' + lineas.map(function (l, k) {
      return '<label class="fila"><input type="checkbox" name="l_' + k + '" checked style="margin-right:10px">' + identidadPos(l.pos) + '<span class="txt"><strong>' + esc(l.pos.name) + "</strong><small>" + esc(l.fam + (l.pos.candidata ? " · candidata: empieza a contar" : "")) + '</small></span><span class="der"><input class="importe mini-imp plan-imp" name="v_' + k + '" type="text" inputmode="decimal" value="' + esc(centTexto(l.v)) + '"></span></label>';
    }).join("") + "</div>" +
    campo("¿De dónde sale el dinero?", selectorPos("origen", origen, null, "Dinero nuevo de fuera"), "Desde tu cuenta, el aportado no cambia: solo se mueve. Si es dinero nuevo, sube.") +
    (acerca ? '<p class="plan-acerca">' + esc(acerca) + "</p>" : "") +
    '<p class="tiny">Ajusta un importe o quita una compra si este mes haces otra cosa. Se apuntan con fecha de hoy.</p>' +
    botonera("Apuntar " + lineas.length + (lineas.length === 1 ? " compra" : " compras"), '<button type="button" class="btn" data-h="verPlan">Ver el plan</button>', true);
  abrirHoja("Plan del mes", cuerpo, {
    alAccion: function (a) { if (a === "verPlan") hojaPlan(); },
    alEnviar: function (f) {
      var ahora = Date.now(), elegidas = [];
      lineas.forEach(function (l, k) { var v = aCent(f["v_" + k] || "0"); if (f["l_" + k] && v > 0) elegidas.push({ pos: l.pos, v: v }); });
      ui.planOrigen = f.origen || "";
      if (!elegidas.length) return avisar("Nada que apuntar");
      var suma = elegidas.reduce(function (a2, x) { return a2 + x.v; }, 0);
      var apuntar = function (total, entrada) {
        var k = total / suma, acum = 0;
        cerrarHoja(); vibrar("exito");
        cambiar(function () {
          if (entrada) S.movimientos.push(entrada);
          elegidas.forEach(function (x, n) {
            if (x.pos.candidata) x.pos.candidata = false;
            var v = n === elegidas.length - 1 ? total - acum : Math.round(x.v * k); acum += v;
            if (v > 0) S.movimientos.push({ id: uid("m"), createdAt: new Date(ahora + n).toISOString(), date: hoyISO(), kind: "buy", amount: v, currency: base(), nat: null,
              posId: x.pos.id, counterId: f.origen || null, units: null, gain: null, note: "Plan del mes" });
          });
        }, "Plan del mes apuntado · " + elegidas.length + (elegidas.length === 1 ? " compra · " : " compras · ") + eur(total));
      };
      /* Todas las compras salen de la misma cuenta: si no llega, se pregunta (nunca en negativo). */
      var junto = { kind: "buy", counterId: f.origen || null, amount: suma, date: hoyISO(), createdAt: new Date(ahora).toISOString(), note: "Plan del mes" };
      var prob = comprobarSaldo(S, junto);
      if (prob) return hojaSaldo(prob, junto, function (xx, entrada) { apuntar(xx.amount, entrada); });
      apuntar(suma);
    }
  });
}

/* ---------- Tu año en M1M0NEY ---------- */

/* En enero, una vez: el resumen del año que acaba de terminar. */
function tareaTuAnio() {
  var d = fechaDe(hoyISO()); if (d.getMonth() !== 0) return null;
  var y = String(d.getFullYear() - 1);
  if (S.settings.anioVisto === y || !resumenAnio(S, y)) return null;
  return { id: "tuAnio", texto: "Tu " + y + " en M1M0NEY", sub: "Lo que pasó con tu dinero y tus objetivos", accion: "tuAnio:" + y };
}
function aniosConResumen() {
  var a = {}, hoyY = hoyISO().slice(0, 4); S.cortes.forEach(function (c) { var y = c.date.slice(0, 4); if (y < hoyY) a[y] = 1; });
  return Object.keys(a).sort().reverse();
}
function hojaTuAnio(y) {
  var R = resumenAnio(S, y); if (!R) return;
  var trozo = function (k, v, s2) { return '<div class="anio-trozo"><span class="k">' + k + '</span><b class="num">' + v + "</b>" + (s2 ? "<small>" + s2 + "</small>" : "") + "</div>"; };
  var cuerpo = '<div class="tu-anio">' + hudBoton("anio:" + R.anio, "tu " + R.anio + " en el gráfico") +
    '<div class="anio-grande num">' + esc(R.anio) + "</div>" +
    '<p class="flujo-sub" style="text-align:center">Empezaste con ' + eur(R.inicio) + " y acabaste con</p>" +
    '<div class="cifra-grande" style="text-align:center">' + eur(R.fin) + "</div>" +
    '<p style="text-align:center"><b class="num ' + sgn(R.total) + '">' + eurS(R.total) + "</b></p>" +
    '<div class="partes"><div><span class="k">Tuyo</span><b class="num ' + sgn(R.tuyo) + '">' + eurS(R.tuyo) + '</b></div><div><span class="k">Mercado</span><b class="num ' + sgn(R.mercado) + '">' + eurS(R.mercado) + "</b></div></div>" +
    '<div class="anio-trozos">' +
      (R.tir != null ? trozo("Rentabilidad anual de " + R.anio, pctSigno(R.tir), "al año") : "") +
      trozo("Invertiste", eur(R.invertido), "en tus inversiones") +
      trozo("Tu máximo", eur(R.maximo.val), fecha(R.maximo.fecha)) +
      trozo("Fotos", R.fotos + " de 12", R.fotos >= 12 ? "todos los meses" : "meses con foto") +
    "</div>";
  if (R.logrados.length) cuerpo += '<div class="k" style="margin:18px 2px 8px">Lo que lograste</div><div class="panel lista">' + R.logrados.map(function (o) {
    return '<div class="fila"><span class="emo-fila">' + esc(o.emoji || "🌟") + '</span><span class="txt"><strong>' + esc(tituloVisible(o.titulo)) + "</strong><small>" + fecha(o.logrado.fecha) + (o.clase === "dinero" ? " · " + eur(o.logrado.valor) : "") + "</small></span></div>";
  }).join("") + "</div>";
  if (R.vida) cuerpo += '<p class="tiny" style="text-align:center;margin-top:12px">Marcaste ' + R.vida + (R.vida === 1 ? " vez" : " veces") + " tus objetivos de vida.</p>";
  if (R.ventas.ventas.length) cuerpo += '<div class="nota" style="margin-top:14px">Vendiste con <b class="num ' + sgn(R.ventas.ganancia) + '">' + eurS(R.ventas.ganancia) + "</b> de ganancia. Hacienda estimada: <b class=\"num\">" + eur(R.ventas.impuesto) + '</b>.<div style="margin-top:8px"><button type="button" class="btn mini" data-h="decl">Ver tu declaración de ' + esc(R.anio) + "</button></div></div>";
  cuerpo += '<p class="anio-frase">' + (R.total <= 0 ? "Un año difícil también cuenta: seguiste haciendo tus fotos." : R.mercado > R.tuyo ? "Este año el mercado trabajó más que tú." : "Lo más grande de este año lo pusiste tú.") + "</p></div>" +
    (aniosConResumen().length + 1 > 1 && hudAniosDisp().indexOf(R.anio) > 0 ? '<button type="button" class="btn ancho" data-hudcmp="anios:' + esc(R.anio) + '" style="margin-bottom:10px">Contra el año anterior</button>' : "") +
    '<button type="button" class="btn prim ancho" data-h="cerrar">Seguir</button>';
  abrirHoja("Tu año", cuerpo, {
    alAccion: function (a) {
      if (S.settings.anioVisto !== R.anio && hoyISO().slice(0, 4) > R.anio) { S.settings.anioVisto = R.anio; guardar(); }
      if (a === "decl") { cerrarHoja(); ui.anioDecl = R.anio; irA("patrimonio", "analisis"); return; }
      if (a === "cerrar") { cerrarHoja(); pintar(); }
    }
  });
}

Object.assign(ACC_EXTRA, {
  tuAnio: function (y) { hojaTuAnio(y || aniosConResumen()[0]); },
  plan: function () { hojaPlan(); },
  planMes: function () { hojaPlanMes(); },
  aniosProy: function (a) { ui.aniosProy = +a; pintar(); },
  rango: function (x) { var p = x.split(":"); ui[p[0]] = p[1]; pintar(); },
  agruparInicio: function (d) { ui.agruparInicio = d; pintar(); },
  verMovs: function () { ui.sub = "movimientos"; irA("patrimonio", "movimientos"); }
});
