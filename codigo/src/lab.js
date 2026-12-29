/* =========================================================================
   M1M0NEY 2.8 · Patrimonio › Laboratorio
   Cuatro apartados con chips (no es un nivel más): Reparto · Rendimiento · Calculadora · Hacienda.
   La calculadora de interés compuesto sigue la lógica de las calculadoras conocidas (cuánto tendré,
   cuánto tiempo, cuánto al mes y qué rentabilidad hace falta), con inflación, aportación que crece,
   Hacienda al rescatar y la opción de empezar con tus datos. Todo es estimación.
   ========================================================================= */
var LAB = [["reparto", "Reparto"], ["rendimiento", "Rendimiento"], ["calculadora", "Calculadora"], ["hacienda", "Hacienda"]];
function subLaboratorio() {
  var uc = estadoAlDia(S), sec = ui.lab || "reparto";
  var chips = '<div class="chips lab-chips" role="tablist" aria-label="Apartados del laboratorio">' + LAB.map(function (x) {
    return '<button type="button" role="tab" aria-selected="' + (sec === x[0]) + '" class="chip' + (sec === x[0] ? " on" : "") + '" data-a="lab:' + x[0] + '">' + x[1] + "</button>";
  }).join("") + "</div>";
  if (sec === "calculadora") return chips + labCalculadora();
  if (!uc) return chips + vacio("grafica", "Necesito una foto", "El reparto, el rendimiento y Hacienda salen de tus fotos del mes. La calculadora funciona sin ellas.", '<button class="btn" data-a="lab:calculadora">Abrir la calculadora</button>');
  if (sec === "rendimiento") return chips + labRendimiento(uc);
  if (sec === "hacienda") return chips + labHacienda(uc);
  return chips + labReparto(uc);
}
ACC_EXTRA.lab = function (x) { ui.lab = x || "reparto"; pintar(); var d = desplazador && desplazador(); if (d) { var c = $(".lab-chips"); if (c && d.scrollTop > c.offsetTop) d.scrollTop = Math.max(0, c.offsetTop - 80); } };

/* ---------- Reparto ---------- */
var LAB_DIMS = [["familia", "Familia"], ["tipo", "Tipo"], ["proveedor", "Proveedor"], ["moneda", "Moneda"], ["riesgo", "Riesgo"]];
function colorGrupo(g) { return g && g.color ? "var(--c" + g.color + ")" : "var(--ink-3)"; }
function labReparto(uc) {
  var dim = ui.agrupar || "familia", t = totales(S, uc), grupos = agrupar(S, uc, dim);
  var plan = S.planes && S.planes[0], obj = dim === "familia" && plan && plan.objetivo ? plan.objetivo : null;
  var html = ""; /* 2.27 · «Por familia ▾» va en la cabecera, como en Resumen, y es la misma elección */
  /* Hoy: anillo y tabla con peso, objetivo y desviación */
  var filas = grupos.slice();
  if (obj) Object.keys(obj).forEach(function (k) { if (obj[k] > 0 && !filas.some(function (g) { return g.grupo.id === k; })) { var f = porId(S.familias, k); if (f) filas.push({ grupo: { id: f.id, nombre: f.nombre, color: f.color }, val: 0, inv: 0, peso: 0, ben: 0 }); } });
  /* Con objetivo (familias): cuánto te desvías de cada una, en puntos y en euros. Sin objetivo: lo que vale y lo que pesa. */
  var tabla = obj ? '<div class="panel lista lab-desvio">' + filas.map(function (g) {
      var o = obj[g.grupo.id] || 0, dpt = g.peso - o, deur = Math.round(o / 100 * t.val) - g.val, cls = Math.abs(dpt) < 2 ? "" : dpt > 0 ? "lab-sobra" : "lab-falta";
      return '<div class="fila"><i class="lab-punto" style="background:' + colorGrupo(g.grupo) + '"></i><span class="txt"><strong>' + esc(g.grupo.nombre) + '</strong><small class="num">' + eur(g.val) + " · " + pct(g.peso) + " de " + pct(o) + "</small></span>" +
        '<span class="der num ' + cls + '">' + (dpt >= 0 ? "+" : "−") + Math.abs(dpt).toFixed(1).replace(".", ",") + " puntos<small>" + (deur > 0 ? "faltan " + eur(deur) : deur < 0 ? "sobran " + eur(-deur) : "en su sitio") + "</small></span></div>";
    }).join("") + "</div>"
    : '<table class="tabla lab-tabla"><tr><th>' + esc(LAB_DIMS.filter(function (d) { return d[0] === dim; })[0][1]) + '</th><th class="num">Vale</th><th class="num">Peso</th></tr>' +
      filas.map(function (g) { return '<tr><td><i class="lab-punto" style="background:' + colorGrupo(g.grupo) + '"></i>' + esc(g.grupo.nombre) + '</td><td class="num">' + eur(g.val) + '</td><td class="num">' + pct(g.peso) + "</td></tr>"; }).join("") + "</table>";
  html += bloque("Hoy", '<div class="panel pad"><p class="conclusion">' + esc(frasePeso(grupos)) + "</p>" + anillo(grupos, dim, obj, uc) + tabla +
    (dim === "familia" && !obj ? '<p class="tiny" style="margin:10px 2px 0">Pon tu reparto objetivo en el <button type="button" class="textlink" data-a="plan">Planificador</button> y verás cuánto te desvías de él.</p>' : "") + (obj ? '<p class="tiny lab-nota">Un punto es un 1 % de todo lo que tienes (en finanzas, punto porcentual). Volver a los pesos que elegiste se llama rebalancear.</p>' : "") + "</div>", chipDim() + mesaBoton());
  /* Cómo volver a tu reparto solo con aportaciones */
  if (obj) html += bloque("Volver a tu reparto", labCorregir(uc, obj));
  /* En el tiempo */
  html += bloque("En el tiempo", labEnElTiempo(dim, obj), cortesOrdenados(S).length > 1 ? '<button type="button" class="hud-abre" data-hudcmp="peso:' + dim + '" aria-label="Ver tu reparto en el tiempo, a pantalla completa">' + icono("expandir", 18) + "</button>" : "");
  html += bloque("Planificador", '<button type="button" class="panel fila plan-entrada" data-a="plan">' + insignia("grafica", "hexagono", 7, 44) + '<span class="txt"><strong>' + (S.planes.length ? "Tu plan de reparto" : "Crea tu plan de reparto") + "</strong><small>" +
    (S.planes.length ? esc(resumenPlan()) : "Tu reparto objetivo por familia y cuánto meter cada mes") + "</small></span>" + icono("adelante", 18, "chev") + "</button>");
  return html;
}
ACC_EXTRA.labDim = function (x) { ui.agrupar = x; pintar(); };
/* Reparte una aportación entre las familias que están por debajo de su objetivo (la misma regla que el plan del mes):
   primero tapa huecos en proporción; si sobra, en proporción al objetivo. Nunca vende. */
function repartoCorrector(S, uc, obj, A) {
  var t = totales(S, uc).val, g = {}; agrupar(S, uc, "familia").forEach(function (x) { g[x.grupo.id] = x.val; });
  var ids = Object.keys(obj).filter(function (k) { return obj[k] > 0 && porId(S.familias, k); }), base0 = t + A, huecos = {}, sumH = 0;
  ids.forEach(function (k) { var h = Math.max(0, obj[k] / 100 * base0 - (g[k] || 0)); huecos[k] = h; sumH += h; });
  var out = {}, acum = 0;
  ids.forEach(function (k, i) { var v = i === ids.length - 1 ? A - acum : Math.round(sumH ? A * huecos[k] / sumH : A * obj[k] / 100); acum += v; out[k] = v; });
  var desv = function (extra) { var tot = t + extra, d = 0; ids.forEach(function (k) { d += Math.abs(((g[k] || 0) + (extra ? out[k] : 0)) / (tot || 1) * 100 - obj[k]); }); return d / 2; };
  return { ids: ids, importe: out, antes: g, total: t, desvAntes: desv(0), desvDespues: desv(A), necesario: Math.round(sumH) };
}
function labCorregir(uc, obj) {
  var plan = S.planes[0], A = ui.labAport != null ? ui.labAport : (plan.aportacion > 0 ? plan.aportacion : Math.max(0, mediaInvertida(S, 12)) || 100000);
  var r = repartoCorrector(S, uc, obj, A);
  /* lo que haría falta para quedar exactamente en el objetivo sin vender */
  var t = r.total, maxRatio = 0; r.ids.forEach(function (k) { if (obj[k] > 0) maxRatio = Math.max(maxRatio, (r.antes[k] || 0) / (obj[k] / 100)); });
  var exacto = Math.max(0, Math.round(maxRatio - t));
  return '<div class="panel pad"><label class="lab-in"><span>Si este mes metes</span><input type="text" inputmode="decimal" class="num" data-lab="aport" value="' + esc(centTexto(A).replace(/,00$/, "")) + '" aria-label="Aportación a repartir"><small>€</small></label>' +
    '<div class="panel lista" style="margin-top:10px">' + r.ids.map(function (k) {
      var f = porId(S.familias, k), v = r.importe[k], antesP = t ? (r.antes[k] || 0) / t * 100 : 0, desp = ((r.antes[k] || 0) + v) / ((t + A) || 1) * 100;
      return '<div class="fila"><i class="lab-punto" style="background:' + colorGrupo(f) + '"></i><span class="txt"><strong>' + esc(f.nombre) + '</strong><small class="num">' + pct(antesP) + " → " + pct(desp) + " · meta " + pct(obj[k]) + '</small></span><span class="der num' + (v > 0 ? " pos" : "") + '">' + (v > 0 ? "+" + eur(v) : "nada") + "</span></div>";
    }).join("") + "</div>" +
    '<p class="tiny" style="margin:10px 2px 0">Te desvías ' + r.desvAntes.toFixed(1).replace(".", ",") + " puntos de tu reparto; con este reparto, " + r.desvDespues.toFixed(1).replace(".", ",") + ". " +
    (exacto > 0 ? "Para quedar justo en tu objetivo sin vender nada harían falta " + eur(exacto) + "." : "Ya estás en tu objetivo.") + " Solo con aportaciones: nunca propone vender ni elige productos.</p>" +
    '<label class="lab-in"><span>Avísame en Inicio si me alejo más de</span><input type="text" inputmode="decimal" class="num" data-lab="margen" value="' + esc(numTexto(margenReparto())) + '" aria-label="Margen en puntos; 0 para no avisar"><small>puntos</small></label>' +
    '<div class="botonera" style="margin-top:12px"><button type="button" class="btn" data-a="plan">Ver el plan</button><button type="button" class="btn prim" data-a="planMes">Apuntar el plan del mes</button></div></div>';
}
ACC_EXTRA.planMes = function () { if (typeof hojaPlanMes === "function") hojaPlanMes(); };
/* Peso de cada grupo en cada foto, con tu objetivo en línea discontinua (en familias) */
function labEnElTiempo(dim, obj) {
  var cs = cortesOrdenados(S); if (cs.length < 2) return '<div class="panel pad"><p class="tiny" style="margin:0">Con dos fotos o más verás cómo cambia tu reparto mes a mes.</p></div>';
  var series = {}, nombres = {}, colores = {};
  cs.forEach(function (c, i) { agrupar(S, c, dim).forEach(function (g) { var k = g.grupo.id; if (!series[k]) { series[k] = cs.map(function () { return 0; }); nombres[k] = g.grupo.nombre; colores[k] = colorGrupo(g.grupo); } series[k][i] = g.peso; }); });
  var ids = Object.keys(series).sort(function (a, b) { return series[b][cs.length - 1] - series[a][cs.length - 1]; });
  if (ids.length > 6) { var otros = cs.map(function (c, i) { return ids.slice(5).reduce(function (a, k) { return a + series[k][i]; }, 0); }); ids = ids.slice(0, 5); series.__otros = otros; nombres.__otros = "Otros"; colores.__otros = "var(--ink-3)"; ids.push("__otros"); }
  var W = 340, H = 170, L = 30, R = 8, T = 10, B = 22, max = 0;
  ids.forEach(function (k) { series[k].forEach(function (v) { max = Math.max(max, v); }); if (obj && obj[k]) max = Math.max(max, obj[k]); });
  max = Math.min(100, Math.ceil((max + 5) / 10) * 10);
  var x = function (i) { return L + i / (cs.length - 1) * (W - L - R); }, y = function (v) { return T + (1 - v / max) * (H - T - B); };
  var rejilla = [0, max / 2, max].map(function (v) { return '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '" class="lab-rej"/><text x="' + (L - 4) + '" y="' + (y(v) + 3).toFixed(1) + '" text-anchor="end" class="lab-eje">' + Math.round(v) + "%</text>"; }).join("");
  var fechas = [0, cs.length - 1].map(function (i) { return '<text x="' + x(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + (i ? "end" : "start") + '" class="lab-eje">' + esc(fechaCorta(cs[i].date) + " " + cs[i].date.slice(2, 4)) + "</text>"; }).join("");
  var lineas = ids.map(function (k) {
    var d = series[k].map(function (v, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); }).join("");
    var o = obj && obj[k] ? '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(obj[k]).toFixed(1) + '" y2="' + y(obj[k]).toFixed(1) + '" stroke="' + colores[k] + '" stroke-dasharray="4 4" stroke-width="1.2" opacity=".75"/>' : "";
    return o + '<path d="' + d + '" fill="none" stroke="' + colores[k] + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
  }).join("");
  var ley = '<div class="lab-ley">' + ids.map(function (k) { var u = series[k][cs.length - 1], p0 = series[k][0]; return '<span><i class="lab-punto" style="background:' + colores[k] + '"></i>' + esc(nombres[k]) + '&nbsp;<b class="num">' + pct(u) + "</b>" + (obj && obj[k] ? ' <small class="num">objetivo ' + pct(obj[k]) + "</small>" : ' <small class="num">' + (u - p0 >= 0 ? "+" : "−") + Math.abs(u - p0).toFixed(1).replace(".", ",") + " puntos</small>") + "</span>"; }).join("") + "</div>";
  return '<div class="panel pad"><svg class="lab-tiempo" data-hudcmp="peso:' + dim + '" viewBox="0 0 ' + W + " " + H + '" width="100%" role="img" aria-label="Peso de cada grupo en tus ' + cs.length + ' fotos">' + rejilla + lineas + fechas + "</svg>" + ley +
    (obj ? '<p class="tiny" style="margin:8px 2px 0">Línea discontinua: tu objetivo.</p>' : "") + "</div>";
}

/* ---------- Rendimiento y Hacienda (lo que antes estaba en Análisis, ordenado) ---------- */
function labRendimiento(uc) {
  var html = bloqueEvolucion(140, "rangoAnalisis");
  if (cortesOrdenados(S).length > 1) html += '<div class="panel lista" style="margin-top:14px"><button type="button" class="fila" data-hudcmp="mejor">' + insignia("grafica", "rombo", 1, 40) + '<span class="txt"><strong>¿Qué ha rendido mejor?</strong><small>Compara tus inversiones sin contar lo que metiste</small></span>' + icono("adelante", 18, "chev") + "</button></div>";
  html += bloqueAnios();
  var cc = costeComisiones(S, null, 10);
  html += '<div class="panel lista" style="margin-top:14px"><button type="button" class="fila" data-a="costeCom">' + insignia("moneda", "circulo", 4, 40) + '<span class="txt"><strong>Lo que cuestan tus comisiones</strong><small>' + (cc.coste ? "En diez años te restarían ≈ " + eur(cc.coste) : "Pon las de tu bróker y verás cuánto te restan en diez años") + "</small></span>" + icono("adelante", 18, "chev") + "</button></div>";
  html += analisisExtra(uc, { sinPlan: true });
  var porTipo = agrupar(S, uc, "tipo");
  html += bloque("Por tipo", '<div class="panel"><table class="tabla"><tr><th>Tipo</th><th class="num">Peso</th><th class="num">Beneficio</th><th class="num">Rent.</th></tr>' +
    porTipo.map(function (g) { return "<tr><td>" + esc(g.grupo.nombre) + '</td><td class="num">' + pct(g.peso) + '</td><td class="num ' + sgn(g.ben) + '">' + eurS(g.ben) + '</td><td class="num ' + sgn(g.ben) + '">' + (g.inv ? pctSigno(g.ben / g.inv * 100) : "—") + "</td></tr>"; }).join("") + "</table></div>");
  var ra = aniosConResumen();
  if (ra.length) html += bloque("Tu año en M1M0NEY", '<div class="chips">' + ra.map(function (y) { return '<button class="chip" data-a="tuAnio:' + y + '">' + icono("estrella", 14) + " " + y + "</button>"; }).join("") + "</div>");
  return html;
}
/* 2.28 · Cuánto restarían tus comisiones, por inversión */
ACC_EXTRA.costeCom = function (n) {
  n = +n || 10; var r = costeComisiones(S, null, n), sin = S.posiciones.filter(function (p) { return p.active && !p.candidata && !p.practica && !esParado(S, p) && !p.com; });
  abrirHoja("Lo que cuestan tus comisiones", '<div class="chips mini envuelve" style="margin-bottom:12px">' + [5, 10, 20, 30].map(function (x) { return '<button type="button" class="chip' + (x === n ? " on" : "") + '" data-h="n:' + x + '">' + x + " años</button>"; }).join("") + "</div>" +
    (r.coste ? '<div class="cas-cab"><div><span class="k">Te restarían</span><b class="num">≈ ' + eur(r.coste) + '</b></div><div><span class="k">De lo que tendrías</span><b class="num">' + pct(r.sin ? r.coste / r.sin * 100 : 0) + '</b></div></div><p class="tiny">Pagarías ' + eur(r.pagado) + (r.coste > r.pagado ? "; los otros " + eur(r.coste - r.pagado) + " son lo que ese dinero dejaría de crecer" : "") + '.</p><div class="panel lista">' + r.filas.map(function (x) { return '<button type="button" class="fila" data-h="p:' + x.pos.id + '">' + identidadPos(x.pos) + '<span class="txt"><strong>' + esc(x.pos.name) + "</strong><small>" + eur(x.con) + " en vez de " + eur(x.sin) + '</small></span><span class="der num">' + eur(x.coste) + "</span></button>"; }).join("") + "</div>" : '<div class="nota">Con lo que hay apuntado, tus comisiones no restan nada.</div>') +
    (sin.length ? bloque("Sin comisiones apuntadas", '<div class="panel lista">' + sin.map(function (p) { return '<button type="button" class="fila" data-h="c:' + p.id + '">' + identidadPos(p) + '<span class="txt"><strong>' + esc(p.name) + "</strong><small>Poner las suyas</small></span>" + icono("adelante", 16, "chev") + "</button>"; }).join("") + "</div>") : "") +
    '<p class="tiny">Supone un ' + numTexto(r.rent) + " % al año antes de comisiones, que sigues metiendo lo mismo que en los últimos doce meses y que lo vendes al final. Cuenta las de comprar y vender, los cobros periódicos y el coste del fondo.</p>", {
    alAccion: function (a) { if (a.indexOf("n:") === 0) return ACC_EXTRA.costeCom(a.slice(2)); if (a.indexOf("p:") === 0) return hojaVerPos(a.slice(2)); if (a.indexOf("c:") === 0) return hojaComisiones(porId(S.posiciones, a.slice(2))); }
  });
};
function labHacienda(uc) {
  var lat = impuestoLatente(S, uc), perfil = perfilActivo(S);
  var html = bloque("Impuesto si vendieras hoy", '<div class="panel"><table class="tabla"><tr><th>Regla</th><th class="num">Ganancia</th><th class="num">Impuesto</th></tr>' +
    Object.keys(lat.porRegla).map(function (k) { var g = lat.porRegla[k]; return "<tr><td>" + esc(g.regla.nombre) + '</td><td class="num">' + eurS(g.ganancia) + '</td><td class="num">' + eur(g.impuesto) + "</td></tr>"; }).join("") +
    '<tr><td><b>Total</b></td><td></td><td class="num"><b>' + eur(lat.total) + "</b></td></tr></table></div>" +
    '<p class="tiny" style="margin:8px 2px 0">Estimación con el perfil «' + esc(perfil.pais) + '». Suma lo que ya vendiste este año y resta pérdidas pendientes; no conoce tus otras rentas.</p>' +
    (lat.sinRegla.length ? '<div class="nota aviso">' + lat.sinRegla.length + " posiciones no tienen regla en este perfil y no cuentan.</div>" : ""));
  html += bloqueDeclaracion();
  return html;
}

/* ---------- Calculadora de interés compuesto ---------- */
var CALC_MODOS = [["cuanto", "¿Cuánto tendré?"], ["tiempo", "¿Cuánto tiempo?"], ["aporte", "¿Cuánto al mes?"], ["rent", "¿Qué rentabilidad?"]];
/* 2.10.3 · La calculadora recuerda lo último que pusiste (en su propia clave, en este móvil: no viaja en copias). */
var KEY_CALC = "m1m0ney2.calc";
function guardarCalc() { try { localStorage.setItem(KEY_CALC, JSON.stringify(ui.calc)); } catch (e) {} }
function calcEstado() {
  if (!ui.calc) {
    try { var g = JSON.parse(localStorage.getItem(KEY_CALC) || "null"); if (g && typeof g === "object" && CALC_MODOS.some(function (m) { return m[0] === g.modo; })) { ui.calc = {}; ["modo", "capital", "aporte", "rent", "anios", "objetivo", "infl", "crece"].forEach(function (k) { ui.calc[k] = String(g[k] == null ? "" : g[k]).slice(0, 20); }); ui.calc.hacienda = g.hacienda !== false; } } catch (e) {}
  }
  if (!ui.calc) {
    var st = S.settings;
    ui.calc = { modo: "cuanto", capital: "10.000", aporte: "300", rent: String((st.rentab && st.rentab.media) || 5).replace(".", ","), anios: "20", objetivo: "100.000",
      infl: String(st.inflacion != null ? st.inflacion : 2.5).replace(".", ","), crece: "0", hacienda: true };
  }
  return ui.calc;
}
/* Lectura estricta (como en el resto de la app): 1.500 · 1.500,50 · 1500 */
function calcNum(x, pct) {
  var s = String(x == null ? "" : x).replace(/[\s€%]/g, "");
  if (s === "") return NaN;
  if (pct) { if (!/^-?\d+(,\d+)?$/.test(s)) return NaN; return Number(s.replace(",", ".")); }
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(s)) return NaN;
  return Math.round(Number(s.replace(/\./g, "").replace(",", ".")) * 100);
}
/* Mes a mes: rentabilidad anual efectiva repartida en 12 meses; la aportación entra al final de cada mes y sube «crece» % cada año. */
function calcSimular(p, meses) {
  var r = Math.pow(1 + p.rent / 100, 1 / 12) - 1, v = p.capital, puesto = p.capital, a = p.aporte, anios = [];
  for (var m = 1; m <= meses; m++) {
    if (m > 1 && (m - 1) % 12 === 0) a = a * (1 + p.crece / 100);
    v = v * (1 + r) + a; puesto += a;
    if (m % 12 === 0 || m === meses) { var y = m / 12; anios.push({ m: m, total: Math.round(v), puesto: Math.round(puesto), real: Math.round(v / Math.pow(1 + p.infl / 100, y)) }); }
  }
  if (!meses) anios.push({ m: 0, total: p.capital, puesto: p.capital, real: p.capital });
  var u = anios[anios.length - 1];
  return { anios: anios, total: u.total, puesto: u.puesto, intereses: u.total - u.puesto, real: u.real };
}
function calcHacienda(ganancia) {
  var reg = reglaTramos(S); if (!reg || !reg.tramos || ganancia <= 0) return 0;
  return impuestoTramos(ganancia, reg.tramos);
}
/* Resuelve el modo pedido: tiempo (meses), aportación mensual o rentabilidad, por búsqueda binaria */
function calcResolver(c) {
  var p = { capital: calcNum(c.capital), aporte: calcNum(c.aporte), rent: calcNum(c.rent, true), anios: calcNum(c.anios, true), objetivo: calcNum(c.objetivo), infl: calcNum(c.infl, true), crece: calcNum(c.crece, true) };
  var falta = function (k, txt) { return { error: txt, campo: k }; };
  if (isNaN(p.capital) || p.capital < 0) return falta("capital", "Escribe el capital inicial, por ejemplo 10.000 (o 0).");
  if (isNaN(p.infl) || p.infl < 0 || p.infl > 30) return falta("infl", "La inflación va de 0 a 30 %.");
  if (isNaN(p.crece) || p.crece < 0 || p.crece > 30) return falta("crece", "La subida anual de la aportación va de 0 a 30 %.");
  if (c.modo !== "aporte" && (isNaN(p.aporte) || p.aporte < 0)) return falta("aporte", "Escribe la aportación al mes, por ejemplo 300 (o 0).");
  if (c.modo !== "rent" && (isNaN(p.rent) || p.rent < -50 || p.rent > 50)) return falta("rent", "La rentabilidad anual va de −50 a 50 %.");
  if (c.modo !== "tiempo" && (isNaN(p.anios) || p.anios <= 0 || p.anios > 80 || Math.round(p.anios) !== p.anios)) return falta("anios", "Escribe los años, de 1 a 80.");
  if (c.modo !== "cuanto" && (isNaN(p.objetivo) || p.objetivo <= 0)) return falta("objetivo", "Escribe la cifra a la que quieres llegar, por ejemplo 100.000.");
  var res = { p: p, nota: "" };
  if (c.modo === "cuanto") res.sim = calcSimular(p, p.anios * 12);
  else if (c.modo === "tiempo") {
    if (p.capital >= p.objetivo) { res.meses = 0; res.sim = calcSimular(p, 0); res.nota = "Ya lo tienes: tu capital inicial llega."; }
    else {
      var m = 0, sim = null; for (m = 1; m <= 1200; m++) { sim = calcSimular(p, m); if (sim.total >= p.objetivo) break; }
      if (m > 1200) return { error: "Con estas cifras no llegas en 100 años. Sube la aportación o la rentabilidad.", campo: "aporte" };
      res.meses = m; res.sim = sim;
    }
  } else if (c.modo === "aporte") {
    var n = p.anios * 12, lo = 0, hi = Math.max(p.objetivo, 100), q;
    if (calcSimular(Object.assign({}, p, { aporte: 0 }), n).total >= p.objetivo) { res.aporte = 0; p.aporte = 0; res.sim = calcSimular(p, n); res.nota = "No hace falta aportar: tu capital solo, con esa rentabilidad, ya llega."; }
    else { for (var i = 0; i < 60; i++) { q = (lo + hi) / 2; if (calcSimular(Object.assign({}, p, { aporte: q }), n).total >= p.objetivo) hi = q; else lo = q; } res.aporte = Math.ceil(hi); p.aporte = res.aporte; res.sim = calcSimular(p, n); }
  } else {
    var n2 = p.anios * 12, lo2 = -50, hi2 = 50, q2;
    if (calcSimular(Object.assign({}, p, { rent: 50 }), n2).total < p.objetivo) return { error: "Ni con un 50 % al año llegarías. Sube la aportación o los años.", campo: "objetivo" };
    if (calcSimular(Object.assign({}, p, { rent: -50 }), n2).total >= p.objetivo) { res.rent = -50; }
    else { for (var j = 0; j < 60; j++) { q2 = (lo2 + hi2) / 2; if (calcSimular(Object.assign({}, p, { rent: q2 }), n2).total >= p.objetivo) hi2 = q2; else lo2 = q2; } res.rent = hi2; }
    p.rent = res.rent; res.sim = calcSimular(p, n2);
    if (res.rent <= 0) res.nota = "Llegas solo con lo que pones: no te hace falta rentabilidad.";
  }
  res.hac = c.hacienda ? calcHacienda(res.sim.intereses) : 0;
  return res;
}
function calcTiempoTxt(m) { var a = Math.floor(m / 12), r = m % 12; return (a ? a + (a === 1 ? " año" : " años") : "") + (a && r ? " y " : "") + (r ? r + (r === 1 ? " mes" : " meses") : "") || "0 meses"; }
function labCalculadora() {
  var c = calcEstado(), uc = estadoAlDia(S);
  var campoC = function (k, et, u, oculto) {
    return oculto ? "" : '<label class="lab-in"><span>' + et + '</span><input type="text" inputmode="decimal" class="num" data-calc="' + k + '" value="' + esc(c[k]) + '" aria-label="' + esc(et) + '"><small>' + u + "</small></label>";
  };
  var modo = '<div class="seg2 calc-modos" role="radiogroup" aria-label="Qué quieres calcular">' + CALC_MODOS.map(function (m) {
    return '<button type="button" role="radio" aria-checked="' + (c.modo === m[0]) + '" class="' + (c.modo === m[0] ? "on" : "") + '" data-a="calcModo:' + m[0] + '">' + m[1] + "</button>"; }).join("") + "</div>";
  var mis = "";
  if (uc) {
    var tt = totales(S, uc), inv = filasVisibles(S, uc).filter(function (r) { return !esParado(S, r.pos); }).reduce(function (a, r) { return a + r.val; }, 0), media = Math.max(0, mediaInvertida(S, 12));
    mis = '<div class="chips mini calc-mis"><span class="tiny">Empezar con mis datos:</span><button type="button" class="chip" data-a="calcMis:inv">Mis inversiones · ' + eur(inv) + '</button><button type="button" class="chip" data-a="calcMis:todo">Todo · ' + eur(tt.val) + "</button>" +
      (media > 0 ? '<button type="button" class="chip" data-a="calcMis:aporte">Mi media al mes · ' + eur(media) + "</button>" : "") + "</div>";
  }
  var form = '<div class="panel pad calc-form" id="calcForm">' + modo + mis +
    campoC("capital", "Capital inicial", "€") + campoC("aporte", "Aportación al mes", "€", c.modo === "aporte") + campoC("rent", "Rentabilidad anual", "%", c.modo === "rent") +
    campoC("anios", "Años", "años", c.modo === "tiempo") + campoC("objetivo", "Quiero llegar a", "€", c.modo === "cuanto") +
    '<details class="calc-mas"' + (ui.calcMas ? " open" : "") + '><summary>Inflación, subida de la aportación y Hacienda</summary>' +
    campoC("infl", "Inflación anual", "%") + campoC("crece", "La aportación sube cada año", "%") +
    '<label class="check-fila"><input type="checkbox" data-calc="hacienda"' + (c.hacienda ? " checked" : "") + "><span>Restar Hacienda al rescatarlo todo al final (tramos del ahorro)</span></label></details></div>";
  return form + '<div id="calcRes">' + calcResultado() + "</div>";
}
function calcResultado() {
  var c = calcEstado(), r = calcResolver(c);
  if (r.error) return '<div class="nota aviso" role="alert" style="margin-top:12px">' + esc(r.error) + "</div>";
  var s = r.sim, p = r.p, grande = "", sub = "";
  if (c.modo === "cuanto") { grande = eur(s.total); sub = "en " + p.anios + (p.anios === 1 ? " año" : " años"); }
  else if (c.modo === "tiempo") { grande = calcTiempoTxt(r.meses); sub = "para llegar a " + eur(p.objetivo); }
  else if (c.modo === "aporte") { grande = eur(r.aporte) + " al mes"; sub = "durante " + p.anios + " años para llegar a " + eur(p.objetivo) + (p.crece > 0 ? " (el primer año; luego sube un " + numTexto(p.crece) + " %)" : ""); }
  else { grande = pctSigno(r.rent); sub = "al año para llegar a " + eur(p.objetivo) + " en " + p.anios + " años"; }
  var anios = s.anios.length ? s.anios[s.anios.length - 1].m / 12 : 0, neto = s.total - r.hac, netoReal = Math.round(neto / Math.pow(1 + p.infl / 100, anios));
  var figs = '<div class="figs calc-figs">' + (c.modo === "cuanto" ? "" : fig("Tendrás", '<span class="num">' + eur(s.total) + "</span>", "al final", null, true)) + fig("Pones tú", '<span class="num">' + eur(s.puesto) + "</span>", pct(s.total ? s.puesto / s.total * 100 : 0) + " del total", null, true) +
    fig("Intereses", '<span class="num pos">' + eur(s.intereses) + "</span>", pct(s.total ? s.intereses / s.total * 100 : 0) + " del total", null, true) +
    fig("En euros de hoy", '<span class="num">' + eur(s.real) + "</span>", "con " + numTexto(p.infl) + " % de inflación", null, true) +
    (c.hacienda ? fig("Tras Hacienda", '<span class="num">' + eur(neto) + "</span>", "≈ " + eur(r.hac) + " de impuesto · " + eur(netoReal) + " de hoy", null, true) : "") + "</div>";
  return '<div class="panel pad calc-res"><div class="k">' + esc(CALC_MODOS.filter(function (m) { return m[0] === c.modo; })[0][1]) + '</div><div class="cifra-grande calc-cifra">' + esc(grande) + '</div><p class="flujo-sub" style="margin:2px 0 0">' + esc(sub) + "</p>" +
    (r.nota ? '<p class="tiny" style="margin:6px 0 0">' + esc(r.nota) + "</p>" : "") + "</div>" + figs + calcGrafico(s, p) + calcTabla(s, p) +
    '<p class="tiny" style="margin:10px 2px 0">Estimación: la rentabilidad real cambia cada año y nadie la garantiza. Interés compuesto mes a mes con la rentabilidad anual efectiva; la aportación entra al final de cada mes. Hacienda: tramos del ahorro de tu perfil sobre los intereses si lo vendieras todo al final; no cuenta comisiones.</p>';
}
function calcGrafico(s, p) {
  var a = s.anios.filter(function (x) { return x.m > 0; }); if (!a.length) return "";
  var W = 340, H = 180, L = 46, R = 8, T = 10, B = 22, max = Math.max.apply(null, a.map(function (x) { return x.total; })) || 1;
  var n = a.length, x = function (i) { return L + (i + 0.5) / n * (W - L - R); }, y = function (v) { return T + (1 - v / max) * (H - T - B); };
  var real = p.infl > 0 ? '<path d="' + a.map(function (d, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(d.real).toFixed(1); }).join("") + '" class="calc-real"/>' : "";
  var ejes = [0, max / 2, max].map(function (v) { return '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '" class="lab-rej"/><text x="' + (L - 4) + '" y="' + (y(v) + 3).toFixed(1) + '" text-anchor="end" class="lab-eje">' + calcCorto(v) + "</text>"; }).join("") +
    '<text x="' + x(0).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" class="lab-eje">1</text><text x="' + x(n - 1).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" class="lab-eje">' + Math.ceil(a[n - 1].m / 12) + "</text>";
  var gr = '<div class="calc-arena" style="left:' + (L / W * 100).toFixed(2) + "%;right:" + (R / W * 100).toFixed(2) + "%;top:" + (T / H * 100).toFixed(2) + "%;bottom:" + (B / H * 100).toFixed(2) + '%">' + arena("columnas", { priv: false, justo: 1, g: .38, c: a.map(function (x) { return [[14, Math.min(x.puesto, x.total) / max], [18, Math.max(0, x.total - x.puesto) / max]]; }) }, { k: "calc", principal: true, clase: "ar-todo" }) + "</div>";
  return bloque("Año a año", '<div class="panel pad"><div class="calc-graf">' + gr + '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" role="img" aria-label="Lo que pones y los intereses, año a año">' + ejes + real + "</svg></div>" +
    '<div class="lab-ley"><span><i class="lab-punto calc-puesto-ley"></i>Lo que pones</span><span><i class="lab-punto calc-int-ley"></i>Intereses</span>' + (p.infl > 0 ? '<span><i class="lab-linea"></i>Total en euros de hoy</span>' : "") + "</div></div>");
}
function calcCorto(c) { if (incognito()) return INCOG_MASCARA; var e = c / 100; return e >= 1e6 ? (e / 1e6).toFixed(e >= 1e7 ? 0 : 1).replace(".", ",") + " M" : e >= 1e3 ? Math.round(e / 1e3) + " k" : Math.round(e) + ""; }
function calcTabla(s, p) {
  var a = s.anios.filter(function (x) { return x.m > 0; }); if (!a.length) return "";
  return '<details class="calc-tabla"><summary>Tabla por año (' + a.length + ")</summary><div class=\"panel\"><table class=\"tabla\"><tr><th>Año</th><th class=\"num\">Pones</th><th class=\"num\">Intereses</th><th class=\"num\">Total</th><th class=\"num\">De hoy</th></tr>" +
    a.map(function (d) { return "<tr><td>" + (d.m % 12 ? (d.m / 12).toFixed(1).replace(".", ",") : d.m / 12) + '</td><td class="num">' + eur(d.puesto) + '</td><td class="num pos">' + eur(d.total - d.puesto) + '</td><td class="num">' + eur(d.total) + '</td><td class="num">' + eur(d.real) + "</td></tr>"; }).join("") + "</table></div></details>";
}
ACC_EXTRA.calcModo = function (m) { calcEstado().modo = m; guardarCalc(); pintar(); };
ACC_EXTRA.calcMis = function (k) {
  var c = calcEstado(), uc = estadoAlDia(S); if (!uc) return;
  var txt = function (v) { return centTexto(v).replace(/,00$/, ""); };
  if (k === "inv") c.capital = txt(filasVisibles(S, uc).filter(function (r) { return !esParado(S, r.pos); }).reduce(function (a, r) { return a + r.val; }, 0));
  if (k === "todo") c.capital = txt(totales(S, uc).val);
  if (k === "aporte") c.aporte = txt(Math.max(0, mediaInvertida(S, 12)));
  guardarCalc(); pintar();
};
/* Escribir no repinta la página (no se pierde el foco): solo los resultados */
function montarLaboratorio() {
  var f = $("#calcForm");
  if (f) {
    f.oninput = function (e) { var k = e.target.dataset.calc; if (!k) return; var c = calcEstado(); c[k] = e.target.type === "checkbox" ? e.target.checked : e.target.value; guardarCalc(); var r = $("#calcRes"); if (r) { r.innerHTML = calcResultado(); ARENA.pintar(); } };
    f.onchange = f.oninput;
    var d = f.querySelector(".calc-mas"); if (d) d.ontoggle = function () { ui.calcMas = d.open; };
  }
  var mg = $('[data-lab="margen"]'); if (mg) mg.onchange = function () { var v = parseNum(mg.value), y = desplazador().scrollTop; cambiar(function () { S.settings.margenReparto = v >= 0 && v <= 100 ? v : 5; }, v > 0 ? "Te aviso si te alejas más de " + numTexto(v) + " puntos" : "Sin aviso de reparto"); desplazador().scrollTop = y; };
  var a = $('[data-lab="aport"]');
  if (a) a.onchange = function () { var v = calcNum(a.value); if (isNaN(v) || v < 0) { avisar("Escribe el importe como 1.000 o 1.000,50"); return; } ui.labAport = v; pintar(); };
}
