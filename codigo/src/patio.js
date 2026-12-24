/* =========================================================================
   M1M0NEY 2.6 · «El patio»: el flujo del dinero (diseño de Claude Design, 5 dic 2026)
   Construye el escenario del motor con los datos reales, monta la vista Campo (Patrimonio › Campo; no es la entrada de la app),
   y añade el gasto del mes y los ajustes del patio. El dibujo nunca miente: cada cosa sale de un dato.
   ========================================================================= */

/* ---------- Meses ---------- */
var PT_MES_C = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
var PT_MES_L = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
/* De qué mes es una foto: la que se hace en la primera semana del mes retrata el mes que acaba de terminar (como mesDeFoto). */
function mesClave(iso) { var d = fechaDe(iso); if (d.getDate() <= 7) d.setDate(0); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); }
function claveMasMeses(c, n) { var y = +c.slice(0, 4), m = +c.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + "-" + String(m + 1).padStart(2, "0"); }
function limitesMes(c) { var y = +c.slice(0, 4), m = +c.slice(5, 7); return { desde: c + "-01", hasta: c + "-" + String(new Date(y, m, 0).getDate()).padStart(2, "0") }; }
function mesInfo(c) { var m = +c.slice(5, 7) - 1, a = +c.slice(0, 4); return { c: PT_MES_C[m] + " " + a, l: PT_MES_L[m] + " de " + a, n: PT_MES_L[m], a: a }; }

/* ---------- Gasto del mes: un solo número al mes (no es un control de gastos) ---------- */
function gastoDe(S, clave) { var g = (S.gastos || {})[clave]; return g == null ? null : g; }
function gastoMedio(S, hasta) {
  var vals = [];
  for (var i = 0; i < 3; i++) { var g = gastoDe(S, claveMasMeses(hasta, -i)); if (g != null) vals.push(g); }
  if (vals.length) return Math.round(vals.reduce(function (a, b) { return a + b; }, 0) / vals.length);
  return S.settings.gastoMensual > 0 ? S.settings.gastoMensual : 0;
}
function patioConf(S) {
  var p = S.settings.patio || {};
  return { fondoId: p.fondoId || null, meses: p.meses > 0 ? p.meses : 6, modo: p.modo === "importe" && p.objetivo > 0 ? "importe" : "meses", objetivo: p.objetivo > 0 ? p.objetivo : 0, aj: p.aj || null };
}

/* Siglas de una familia para la leyenda: «Renta variable» → RV, «Liquidez» → LIQ */
function siglas(n) { var w = String(n).trim().split(/\s+/).filter(function (x) { return /^[\wÀ-ÿ]/.test(x); }); return (w.length > 1 ? w.filter(function (x, i) { return !i || x.length > 2; }).map(function (x) { return x.charAt(0); }).join("") : (w[0] || "—").slice(0, 3)).toUpperCase().slice(0, 4); }
/* ---------- Escenario real para el motor ---------- */
function escenarioPatio(S) {
  var cs = cortesOrdenados(S); if (!cs.length) return null;
  var primero = mesClave(cs[0].date), ultimo = mesClave(cs[cs.length - 1].date), claves = [];
  for (var c = primero; c <= ultimo; c = claveMasMeses(c, 1)) claves.push(c);
  var N = claves.length, porMes = claves.map(function () { return null; }), sinFoto = [];
  cs.forEach(function (corte) { var k = claves.indexOf(mesClave(corte.date)); if (k >= 0) porMes[k] = corte; }); /* la última foto del mes manda */
  porMes.forEach(function (x, k) { if (!x) sinFoto.push(k); });
  var corteEn = function (k) { for (var j = k; j >= 0; j--) if (porMes[j]) return porMes[j]; return null; };
  var kDe = function (iso) { return claves.indexOf(iso.slice(0, 7)); };
  var conf = patioConf(S), plan = S.planes && S.planes[0];
  var arbol = function (p) { return !p.practica && !esParado(S, p) && cs.some(function (x) { return x.v[p.id] && x.v[p.id].val > 0; }); };

  var famIds = {};
  var pos = S.posiciones.filter(arbol).map(function (p) {
    var fam = familiaDe(S, p), famId = fam ? fam.id : "__sin"; famIds[famId] = 1;
    var v = [], c = [], ap = [], ret = [], idx = [], dd = [], r = [], maxi = [], s = -1, ultimoK = -1;
    var ser = serie(S, { fuente: { tipo: "posicion", id: p.id } }).puntos, porCorte = {};
    ser.forEach(function (pt) { if (pt) porCorte[pt.corteId] = pt; });
    for (var k = 0; k < N; k++) {
      var corte = corteEn(k), e = corte && corte.v[p.id];
      if (e && e.val > 0 && s < 0) s = k;
      if (s < 0 || !e) { v.push(s < 0 ? null : 0); c.push(s < 0 ? null : 0); idx.push(null); }
      else { v.push(e.val); c.push(e.inv); var pt = porCorte[corte.id]; idx.push(pt && pt.indice != null ? pt.indice : null); }
      if (e && e.val > 0) ultimoK = k;
      ap.push(0); ret.push(0);
    }
    if (s < 0) return null;
    /* índice sin aportaciones → caída desde el máximo, rentabilidad del mes y nuevos máximos */
    var mx = 0;
    for (var k2 = 0; k2 < N; k2++) {
      if (k2 < s || idx[k2] == null) { if (k2 >= s && idx[k2 - 1] != null) idx[k2] = idx[k2 - 1]; }
      var x = idx[k2];
      if (k2 < s || x == null) { dd.push(k2 < s ? null : 0); r.push(k2 < s ? null : 0); maxi.push(false); continue; }
      var nuevo = x > mx * 1.0001 && k2 > s; mx = Math.max(mx, x);
      dd.push(mx > 0 ? 1 - x / mx : 0); r.push(k2 === s || idx[k2 - 1] == null ? 0 : x / idx[k2 - 1] - 1); maxi.push(nuevo && k2 - s >= 2);
    }
    /* vendida: dejó de tener valor antes del último mes (cerrada o a cero) */
    var vendida = null, traspasoA = null;
    if (ultimoK >= 0 && ultimoK < N - 1) {
      var despues = false; for (var k3 = ultimoK + 1; k3 < N; k3++) { var e3 = corteEn(k3) && corteEn(k3).v[p.id]; if (e3 && e3.val > 0) despues = true; }
      if (!despues) {
        vendida = ultimoK + 1;
        var mv = S.movimientos.filter(function (m) { return m.kind === "move" && m.counterId === p.id && Math.abs(kDe(m.date) - vendida) <= 1; })[0];
        if (mv) traspasoA = mv.posId;
      }
    }
    S.movimientos.forEach(function (m) {
      var k4 = kDe(m.date); if (k4 < 0) return;
      var sale = m.kind === "sell" || m.kind === "out";
      if (m.posId === p.id && !sale) ap[k4] += llegaMov(S, m);
      if ((m.posId === p.id && sale) || (m.counterId === p.id && !sale)) ret[k4] += sale ? m.amount : saleMov(S, m);
    });
    var dividendos = [];
    (S.ingresos || []).forEach(function (i) { if (i.posId === p.id && esFuenteAhorro(S, i.sourceId)) { var k5 = kDe(i.date); if (k5 >= 0) dividendos.push([k5, brutoIngreso(i)]); } });
    var ultC = porMes[N - 1], eU = ultC && ultC.v[p.id];
    var rs = r.filter(function (x) { return x != null; }), media = rs.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, rs.length);
    var desv = Math.sqrt(rs.reduce(function (a, b) { return a + (b - media) * (b - media); }, 0) / Math.max(1, rs.length));
    var corto = p.corto || p.name;
    return { id: p.id, n: p.name, et: corto, cc: corto.toUpperCase().slice(0, 12), fam: famId, s: s, e: N - 1, v: v, c: c, ap: ap, ret: ret, idx: idx, dd: dd, r: r, maxi: maxi,
      vendida: vendida, traspasoA: traspasoA, dividendos: dividendos, sinActualizar: !!(eU && eU.stale), vol: desv > 0.06 ? 1 : 0, semilla: 7 + (p.id.length * 13) % 97 };
  }).filter(Boolean);

  var uc = porMes[N - 1] || cs[cs.length - 1], grupos = agrupar(S, uc, "familia"), tot = totales(S, uc).val || 1;
  var familias = S.familias.filter(function (f) { return famIds[f.id] || grupos.some(function (g) { return g.grupo.id === f.id && g.val > 0; }); }).map(function (f) {
    var nom = f.nombre || "Familia";
    return { id: f.id, n: nom, c: siglas(nom), col: COLORES_HEX[f.color || 0] || "#8fe3ff", obj: plan && plan.objetivo ? Math.round(plan.objetivo[f.id] || 0) : 0 };
  });
  if (famIds.__sin) familias.push({ id: "__sin", n: "Sin familia", c: "—", col: "#c2a184", obj: 0 });
  var peso = {}; familias.forEach(function (f) { var g = grupos.filter(function (x) { return x.grupo.id === f.id; })[0]; peso[f.id] = g ? g.val / tot * 100 : 0; });

  var parados = S.posiciones.filter(function (p) { return !p.practica && esParado(S, p); });
  var parado = parados.reduce(function (a, p) { var e = uc.v[p.id]; return a + (e ? e.val : 0); }, 0);
  var fondo = conf.fondoId && porId(S.posiciones, conf.fondoId), deposito = [];
  for (var kd = 0; kd < N; kd++) { var cd = corteEn(kd), ed = fondo && cd && cd.v[fondo.id]; deposito.push(ed ? ed.val : 0); }
  var gm = gastoMedio(S, ultimo);
  var e = { nombre: "real", N: N, claves: claves, mes: function (k) { return mesInfo(claves[Math.max(0, Math.min(N - 1, k))]); }, sinFoto: sinFoto, familias: familias, pos: pos, parado: parado,
    deposito: deposito, gastoMedio: gm, mesesObjetivo: conf.meses, objetivoFijo: conf.modo === "importe" ? conf.objetivo : 0, sinFondo: !fondo,
    destino: !fondo ? "lago" : N > 1 && deposito[N - 1] > deposito[N - 2] ? "tanque" : "lago",
    cuentas: parados.map(function (p) { var e2 = uc.v[p.id]; return [p.name, e2 ? e2.val : 0]; }).filter(function (x) { return x[1] > 0; }),
    rincon: S.posiciones.filter(function (p) { return p.practica || (p.candidata && p.active !== false); }).map(function (p) { return [p.name, p.practica ? "práctica" : "candidata"]; }) };
  e.valorEn = function (k) { return pos.reduce(function (a, p) { return a + (p.v[k] || 0); }, 0); };
  e.patrimonio = totales(S, uc).val;
  e.peso = peso;
  return e;
}

/* ---------- El mes de la última foto: lo que entra, lo que se va y adónde va lo que queda ---------- */
function datosPatio(S, e) {
  var clave = e.claves[e.N - 1], lim = limitesMes(clave), dentro = function (iso) { return iso >= lim.desde && iso <= lim.hasta; };
  var ing = (S.ingresos || []).filter(function (i) { return dentro(i.date); });
  var porFuente = {}, intereses = {}, entra = 0, agua = 0;
  ing.forEach(function (i) {
    var f = porId(S.fuentes || [], i.sourceId), nombre = f ? f.nombre : "Ingresos", neto = i.net || 0;
    entra += neto; porFuente[nombre] = (porFuente[nombre] || 0) + neto; /* los intereses cuentan como ingreso (decisión de Joan) */
    if (esFuenteAhorro(S, i.sourceId)) { var p = porId(S.posiciones, i.posId), n2 = p ? p.name : nombre; agua += neto; intereses[n2] = (intereses[n2] || 0) + neto; }
  });
  var gasto = gastoDe(S, clave), abono = Math.max(0, invertidoEntre(S, lim.desde, lim.hasta));
  var queda = gasto == null ? null : entra - gasto;
  return { clave: clave, entra: entra, ingresos: Object.keys(porFuente).map(function (k) { return [k, porFuente[k]]; }), gasto: gasto, gastoAnterior: gastoDe(S, claveMasMeses(clave, -1)),
    abono: abono, pozo: queda == null ? 0 : queda - abono, agua: agua, intereses: Object.keys(intereses).map(function (k) { return [k, intereses[k]]; }) };
}
function patioDisponible() { return !!(S && S.onboarded && window.PatioMotor && cortesOrdenados(S).length); }
function aplicarAjustesPatio() { var c = patioConf(S); if (window.PatioMotor) PatioMotor.ajustes(c.aj || PatioMotor.ajustesPorDefecto()); }

/* =========================================================================
   Vista Campo
   ========================================================================= */
var PATIO = null;
var ICO_PT = {
  x: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  rep: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
  aj: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>',
  play: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5l12 7-12 7z"/></svg>',
  pausa: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  semilla: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20v-7"/><path d="M12 13c0-3 2-5 6-5 0 3-2 5-6 5z"/><path d="M12 15c0-2.5-1.8-4-5-4 0 2.5 1.8 4 5 4z"/><path d="M8 20h8"/></svg>'
};
/* op: { corta: bool, alFin: fn, alCerrar: fn, origen: el } · El campo es un complemento de Patrimonio (no es la entrada de la app). */
function abrirCampo(op) {
  op = op || {};
  if (!patioDisponible()) { if (op.alFin) op.alFin(); return null; }
  cerrarCampo(true);
  aplicarAjustesPatio();
  var e = HistoriaR2.usar(escenarioPatio(S)), d = datosPatio(S, e);
  var el = document.createElement("div");
  el.id = "patio"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Campo: el flujo de tu dinero");
  el.innerHTML = '<div class="pt-caja"><canvas class="pt-fondo" aria-hidden="true"></canvas><canvas class="pt-cv" aria-hidden="true"></canvas>' +
    '<button type="button" class="pt-escena" aria-label="Resumen del mes: ingresos, gastos, ahorro e inversiones. Toca para saltar."></button><div class="pt-focos"></div>' +
    '<div class="pt-cab" hidden><button type="button" class="pt-btn pt-ico" data-pt="cerrar" aria-label="Cerrar el campo">' + ICO_PT.x + '</button>' +
    '<span class="pt-tit"><span class="pt-k">Campo</span><b class="pt-cifra num"></b></span>' +
    '<button type="button" class="pt-btn pt-ico" data-pt="repetir" aria-label="Ver la animación completa">' + ICO_PT.rep + "</button>" +
    '<button type="button" class="pt-btn pt-ico" data-pt="ajustes" aria-label="Ajustes del patio">' + ICO_PT.aj + "</button></div>" +
    '<div class="pt-saltar" aria-hidden="true">Toca para saltar</div>' +
    '<div class="pt-tiempo" hidden><button type="button" class="pt-btn pt-ico pt-play" data-pt="play" aria-label="Ver crecer el campo mes a mes">' + ICO_PT.play + "</button>" +
    '<div class="pt-barra"><input type="range" min="0" max="' + (e.N - 1) + '" step="1" value="' + (e.N - 1) + '" aria-label="Recorrer el tiempo, mes a mes">' +
    '<div class="pt-meses"><span class="num">' + esc(e.mes(0).c) + '</span><b class="num pt-mes">' + esc(e.mes(e.N - 1).c) + '</b><span class="num">' + esc(e.mes(e.N - 1).c) + "</span></div></div>" +
    '<button type="button" class="pt-btn pt-ico" data-pt="nueva" aria-label="Añadir una inversión nueva">' + ICO_PT.semilla + "</button></div>" +
    (e.pos.length ? "" : '<div class="pt-vacio" hidden><b>Todavía no tienes inversiones</b><p>Cada inversión nueva empieza como una semilla en el bancal de su familia. Crece con lo que vale y cambia de aspecto según gane o pierda.</p><button type="button" class="btn prim ancho" data-pt="nueva">Añadir la primera inversión</button></div>') +
    "</div>";
  document.body.appendChild(el);
  PATIO = { el: el, e: e, d: d, op: op, k: e.N - 1, fase: "secuencia", inertes: [] };
  Array.prototype.forEach.call(document.body.children, function (x) { if (x !== el && x.id !== "aviso" && x.id !== "hoja" && x.id !== "velo" && x.id !== "cerrojo" && !x.inert && x.tagName !== "SCRIPT") { x.inert = true; PATIO.inertes.push(x); } });
  document.body.classList.add("con-patio");
  patioEscala(); window.addEventListener("resize", patioEscala);
  var caja = el.querySelector(".pt-caja"), cv = el.querySelector(".pt-cv"), fondo = el.querySelector(".pt-fondo");
  var reducir = !!(S.settings.reducirMovimiento) || matchMedia("(prefers-reduced-motion: reduce)").matches;
  PATIO.m = PatioMotor.crear(cv, {
    fondo: fondo, cerrojo: false, reducir: reducir, corta: !!op.corta, mes: d, escenario: "real",
    alFase: function (f) { patioFase(f); },
    alCuenta: function (c) { var b = el.querySelector(".pt-cifra"); if (b && PATIO && PATIO.fase !== "fin") b.textContent = eur(e.patrimonio); },
    alGolpe: function (g) { if (sonidoEntradaActivo()) try { PatioMotor.golpe(g); } catch (er) {} },
    alMes: function (k) { patioMes(k); },
    alFinHistoria: function () { if (PATIO) { PATIO.repro = false; patioPlay(); } }
  });
  el.querySelector(".pt-escena").addEventListener("click", patioTocar);
  el.addEventListener("click", patioBoton);
  el.querySelector('input[type="range"]').addEventListener("input", function (ev) { var k = +ev.target.value; PATIO.m.pararHistoria(); PATIO.repro = false; patioPlay(); PATIO.m.irAMes(k, false); patioMes(k); });
  el.addEventListener("keydown", function (ev) { if (ev.key === "Escape") { ev.preventDefault(); if (PATIO.fase === "secuencia") PATIO.m.saltar(); else cerrarCampo(); } });
  if (reducir) setTimeout(function () { if (PATIO && PATIO.el === el && PATIO.fase !== "fin") patioFase("fin"); }, 60);
  return PATIO;
}
function patioEscala() {
  if (!PATIO) return;
  var k = Math.min(window.innerWidth / 390, window.innerHeight / 844);
  PATIO.el.querySelector(".pt-caja").style.transform = "translate(-50%,-50%) scale(" + k.toFixed(4) + ")";
  PATIO.escala = k;
}
function patioFase(f) {
  if (!PATIO) return;
  var P = PATIO, el = P.el;
  P.fase = f;
  var fin = P.op.alFin;
  if (f !== "fin") return;
  el.classList.add("en-reposo");
  P.op.alFin = null;
  el.querySelector(".pt-cab").hidden = false; el.querySelector(".pt-tiempo").hidden = !P.e.pos.length;
  var v = el.querySelector(".pt-vacio"); if (v) v.hidden = false;
  el.querySelector(".pt-cifra").textContent = eur(P.e.patrimonio);
  el.querySelector(".pt-escena").setAttribute("aria-label", "Tus inversiones y tu liquidez. Toca ingresos, gastos, liquidez, fondo de seguridad, un bancal o una inversión para ver sus cifras.");
  setTimeout(patioFocos, 400);
  if (fin) fin();
}
function patioMes(k) {
  if (!PATIO) return;
  var P = PATIO, el = P.el; P.k = k;
  el.querySelector(".pt-mes").textContent = P.e.mes(k).c;
  var r = el.querySelector('input[type="range"]'); if (+r.value !== k) r.value = k;
  r.setAttribute("aria-valuetext", P.e.mes(k).l);
  var actual = k === P.e.N - 1;
  el.querySelector(".pt-k").textContent = actual ? "Campo" : "Inversiones en " + P.e.mes(k).c;
  el.querySelector(".pt-cifra").textContent = eur(actual ? P.e.patrimonio : P.e.valorEn(k));
  setTimeout(patioFocos, 450);
}
function patioPlay() { if (!PATIO) return; var b = PATIO.el.querySelector(".pt-play"); b.innerHTML = PATIO.repro ? ICO_PT.pausa : ICO_PT.play; b.setAttribute("aria-label", PATIO.repro ? "Pausar la historia" : "Ver crecer el campo mes a mes"); }
function patioLocal(ev) { var r = PATIO.el.querySelector(".pt-caja").getBoundingClientRect(); return { x: (ev.clientX - r.left) * 390 / r.width, y: (ev.clientY - r.top) * 844 / r.height }; }
function patioTocar(ev) {
  if (!PATIO) return;
  try { PatioMotor.desbloquearAudio(); } catch (er) {}
  if (PATIO.fase === "secuencia") { PATIO.m.saltar(); return; }
  if (PATIO.fase !== "fin" || ev.detail === 0) return;
  var q = patioLocal(ev), h = PATIO.m.tocar(q.x, q.y);
  patioAbrir(h);
}
function patioAbrir(h) {
  var P = PATIO; if (!P) return;
  P.m.resaltar(h);
  if (!h) return;
  vibrar("ligero");
  var pn = PatioMotor.panel(h, P.d, "real", P.k, P.m.pos); if (!pn) return;
  if (h.tipo === "zona") return patioParcela(h, pn);
  var filas = '<div class="panel lista">' + pn.filas.map(function (f) {
    return '<div class="fila"><span class="txt"><strong>' + esc(f.k) + '</strong></span><span class="der num ' + (f.tono === "pos" ? "pos" : f.tono === "neg" ? "neg" : "") + '">' + esc(f.v) + "</span></div>";
  }).join("") + "</div>" + (pn.nota ? '<p class="tiny" style="margin:10px 2px 0">' + esc(pn.nota) + "</p>" : "");
  var botones = "";
  if (h.tipo === "rojo") botones = '<button type="button" class="btn prim ancho" data-h="gasto" style="margin-top:14px">' + (P.d.gasto == null ? "Apuntar el gasto de " : "Corregir el gasto de ") + esc(mesInfo(P.d.clave).n) + "</button>";
  if (h.tipo === "planta" && porId(S.posiciones, h.id)) botones = '<div class="botonera" style="margin-top:14px"><button type="button" class="btn" data-h="hud">Ver su gráfico</button><button type="button" class="btn prim" data-h="ficha">Ver ficha</button></div>';
  if (h.tipo === "deposito" && P.e.sinFondo) botones = '<button type="button" class="btn prim ancho" data-h="ajustes" style="margin-top:14px">Elegir la cuenta</button>';
  abrirHoja(pn.k + " · " + pn.t, filas + botones, {
    alAccion: function (a) {
      if (a === "__cerrar") return;
      if (a === "gasto") return hojaGasto(P.d.clave, function () { reabrirCampo(); });
      if (a === "ficha") return hojaVerPos(h.id);
      if (a === "hud") { cerrarHoja(); return abrirHud({ fuente: { tipo: "posicion", id: h.id } }); }
      if (a === "ajustes") return hojaPatio();
    }
  });
  vigilarCierreHoja(function () { if (PATIO) PATIO.m.resaltar(null); });
}
function patioParcela(h, pn) {
  var P = PATIO, n = pn.filas.length - 1;
  var cuerpo = '<p class="flujo-sub" style="margin-top:0">' + n + (n === 1 ? " inversión · " : " inversiones · ") + esc(pn.filas[n].v) + "</p>" +
    '<div class="pt-parcela"><canvas data-parcela="1" role="img" aria-label="' + esc("Vista de lado de " + pn.t + ": " + pn.filas.slice(0, -1).map(function (f) { return f.k + ", " + f.v; }).join("; ")) + '"></canvas></div>' +
    '<p class="tiny" style="margin:10px 2px 0">' + esc((pn.nota ? pn.nota + " " : "") + "Todas a la misma escala: la altura es lo que vale; las hojas, flores y frutos, cómo va." + (n > 3 ? " Desliza para ver todas." : "") + " Toca un árbol para ver sus cifras.") + "</p>";
  abrirHoja(pn.t, cuerpo, { alAccion: function () {} });
  var cvp = $("#hoja canvas[data-parcela]"), caja = cvp.parentNode;
  setTimeout(function () {
    if (!PATIO) return;
    P.vista = P.m.vistaParcela(cvp, h.id, { dpr: Math.min(3, window.devicePixelRatio || 2), minAncho: caja.clientWidth || 340, alto: 300 });
    cvp.onclick = function (ev) {
      var r = cvp.getBoundingClientRect(), hp = P.m.tocarParcela(P.vista, (ev.clientX - r.left) * P.vista.ancho / r.width, (ev.clientY - r.top) * P.vista.alto / r.height);
      if (hp) patioAbrir(hp);
    };
  }, 30);
  vigilarCierreHoja(function () { if (PATIO) PATIO.m.resaltar(null); });
}
function vigilarCierreHoja(fn) {
  var h = $("#hoja"), t = setInterval(function () { if (h.hidden || !h.classList.contains("on")) { clearInterval(t); fn(); } }, 300);
}
function patioBoton(ev) {
  var b = ev.target.closest("[data-pt]"); if (!b || !PATIO) return;
  var a = b.dataset.pt, P = PATIO;
  try { PatioMotor.desbloquearAudio(); } catch (er) {}
  vibrar("ligero");
  if (a === "cerrar") return cerrarCampo();
  if (a === "repetir") return reabrirCampo({ corta: false });
  if (a === "ajustes") return hojaPatio();
  if (a === "nueva") { cerrarCampo(); return ACC.nuevaPos ? ACC.nuevaPos() : null; }
  if (a === "play") {
    if (P.repro) { P.m.pararHistoria(); P.repro = false; }
    else { P.m.reproducirHistoria(P.k >= P.e.N - 1 ? 0 : P.k); P.repro = true; }
    patioPlay();
  }
}
/* Focos para teclado y lector de pantalla: uno por cifra, depósito, lago, bancal y árbol, en su sitio de la escena. */
function patioFocos() {
  var P = PATIO; if (!P || P.fase !== "fin") return;
  var m = P.m, cont = P.el.querySelector(".pt-focos"), out = [], Z = PatioMotor.zonas || {};
  var pon = function (h, r) { if (!r || !(r.w > 0)) return; var pn = PatioMotor.panel(h, P.d, "real", P.k, m.pos); if (!pn) return; out.push({ h: h, n: pn.planta ? pn.t + ": " + ((pn.filas[0] || {}).v || "") : pn.k + ": " + pn.t, r: r }); };
  var re = m._rectEt || {}; ["verde", "rojo", "abono", "agua"].forEach(function (t) { pon({ tipo: t }, re[t]); });
  if (Z.deposito) pon({ tipo: "deposito" }, { x: Z.deposito.x, y: Z.deposito.y, w: Z.deposito.w, h: Z.deposito.h });
  if (Z.pozo) pon({ tipo: "pozo" }, { x: Z.pozo.x - Z.pozo.rx, y: Z.pozo.y - Z.pozo.ry, w: Z.pozo.rx * 2, h: Z.pozo.ry * 2 });
  Object.keys(m.zonaRect || {}).forEach(function (id) {
    var pts = []; m.zonaRect[id].mitades.forEach(function (q) { pts.push(q.a, q.b, q.c, q.d); }); if (!pts.length) return;
    var xs = pts.map(function (q) { return q.x; }), ys = pts.map(function (q) { return q.y; });
    pon({ tipo: "zona", id: id }, { x: Math.min.apply(null, xs), y: Math.min.apply(null, ys), w: Math.max.apply(null, xs) - Math.min.apply(null, xs), h: Math.max.apply(null, ys) - Math.min.apply(null, ys) });
  });
  (m.cajas || []).forEach(function (b) { pon({ tipo: "planta", id: b.id }, b); });
  cont.innerHTML = out.map(function (f, i) { return '<button type="button" class="pt-foco" data-i="' + i + '" aria-label="' + esc(f.n) + '" style="left:' + Math.round(f.r.x) + "px;top:" + Math.round(f.r.y) + "px;width:" + Math.round(f.r.w) + "px;height:" + Math.round(f.r.h) + 'px"></button>'; }).join("");
  cont.onclick = function (ev) { var b = ev.target.closest(".pt-foco"); if (b) patioAbrir(out[+b.dataset.i].h); };
}
function reabrirCampo(op) { var o = Object.assign({}, PATIO ? PATIO.op : {}, { corta: true, entrada: false, alFin: null }, op || {}); cerrarHoja(); return abrirCampo(o); }
function cerrarCampo(ya) {
  if (!PATIO) return;
  var P = PATIO; PATIO = null;
  try { P.m.destruir(); } catch (er) {}
  window.removeEventListener("resize", patioEscala);
  P.inertes.forEach(function (x) { x.inert = false; });
  document.body.classList.remove("con-patio");
  if (ya) { P.el.remove(); return; }
  P.el.classList.add("sale"); setTimeout(function () { P.el.remove(); }, 320);
  if (P.op.alCerrar) P.op.alCerrar();
}
ACC_EXTRA.campo = function (x, b) { abrirCampo({ corta: true, origen: b }); };

/* ---------- Hoja del gasto del mes ---------- */
function hojaGasto(clave, despues) {
  var mi = mesInfo(clave), actual = gastoDe(S, clave), ant = gastoDe(S, claveMasMeses(clave, -1));
  var cuerpo = '<p class="flujo-sub" style="margin-top:0">Un solo número: lo que gastaste en ' + esc(mi.n) + ". No es un control de gastos.</p>" +
    campo("¿Cuánto gastaste en " + mi.n + "?", importe("gasto", actual)) +
    (ant != null ? '<p class="tiny" style="margin:-4px 2px 12px">En ' + esc(mesInfo(claveMasMeses(clave, -1)).n) + ": <b class=\"num\">" + eur(ant, 2) + "</b></p>" : "") +
    '<div class="botonera">' + (actual != null ? '<button type="button" class="btn" data-h="borrar">Quitar</button>' : "") + '<button type="submit" class="btn prim">Guardar</button></div>';
  abrirHoja("Gasto de " + mi.n, cuerpo, {
    foco: 'input[name="gasto"]',
    alEnviar: function (f) {
      var v = String(f.gasto || "").trim() ? leerImportePatio(f.gasto) : NaN;
      if (isNaN(v)) return avisar("Escribe el importe como 1.850 o 1.850,50");
      cerrarHoja(); cambiar(function () { S.gastos = S.gastos || {}; S.gastos[clave] = v; }, "Gasto de " + mi.n + " apuntado", true);
      if (despues) setTimeout(despues, 280);
    },
    alAccion: function (a) {
      if (a === "borrar") { cerrarHoja(); cambiar(function () { delete S.gastos[clave]; }, "Gasto de " + mi.n + " quitado", true); if (despues) setTimeout(despues, 280); }
    }
  });
}
ACC_EXTRA.gastoMes = function (clave) { hojaGasto(clave || mesClave(ultimoCorte(S).date)); };

/* ---------- Ajustes del patio (Ajustes → El patio) ---------- */
function leerImportePatio(x) { var t = String(x).replace(/[\s€]/g, ""); if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(t)) return NaN; return Math.round(Number(t.replace(/\./g, "").replace(",", ".")) * 100); }
function leerPctPatio(x) { var t = String(x).replace(/[\s%]/g, ""); if (!/^\d+(,\d+)?$/.test(t)) return NaN; return Number(t.replace(",", ".")); }
function hojaPatio(error, borrador) {
  aplicarAjustesPatio();
  var c = patioConf(S), a = PatioMotor.ajustes(), e = function (x) { return centTexto(x).replace(/,00$/, ""); }, p = function (x) { return String(x).replace(".", ","); };
  var t = borrador || { tam: a.tam.map(e), tope: a.tope ? e(a.tope) : "", ben: a.ben.map(p), per: a.per.map(p), meses: String(c.meses).replace(".", ","), fondo: c.fondoId || "", modo: c.modo, objetivo: c.objetivo ? e(c.objetivo) : "" };
  var parados = S.posiciones.filter(function (q) { return !q.practica && esParado(S, q) && q.active !== false; });
  var mal = function (g, i) { return error && error.campo === g && (error.i == null || error.i === i) ? " mal" : ""; };
  /* Una fila de baremo: nombre del escalón, «de X a» (se rehace al escribir), casilla y unidad */
  var fila = function (g, i, nombre, desde, v, u, aria, ph) {
    return '<label class="pt-aj"><span class="pt-aj-n"><strong>' + esc(nombre) + "</strong>" + (desde != null ? '<small class="num" data-desde="' + g + "_" + i + '">de ' + esc(desde) + " a</small>" : "") + "</span>" +
      '<input type="text" inputmode="decimal" class="num' + mal(g, i) + '" name="' + g + (i == null ? "" : "_" + i) + '" value="' + esc(v) + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : "") + ' aria-label="' + esc(aria) + '"><small class="pt-aj-u">' + u + "</small></label>";
  };
  var ultima = function (nombre, id, txt) { return '<div class="pt-aj pt-aj-fin"><span class="pt-aj-n"><strong>' + esc(nombre) + '</strong></span><span class="num pt-aj-mas" data-mas="' + id + '">' + esc(txt) + "</span></div>"; };
  var fondo = t.fondo && porId(S.posiciones, t.fondo), uc = ultimoCorte(S), saldo = fondo && uc && uc.v[fondo.id] ? uc.v[fondo.id].val : 0;
  var gm = gastoMedio(S, uc ? mesClave(uc.date) : hoyISO().slice(0, 7));
  var NB = ["Verde", "Primeros frutos", "Con frutos", "En flor", "En plenitud"], NP = ["Puntas amarillas", "Amarillea", "Pierde hojas", "Casi seco", "Seco"], NT = ["Brote", "Arbusto", "Árbol", "Árbol grande"];
  var cuerpo =
    '<section class="pt-sec"><div class="pt-sec-t">' + icono("hucha", 18) + "<span><strong>Tanque de agua</strong><small>Tu fondo de seguridad: dinero apartado para imprevistos</small></span></div>" +
    '<p class="pt-preg">¿Qué cuenta es el tanque?</p>' +
    '<div class="panel lista">' + [{ id: "", n: "Ninguna", s: "Toda tu liquidez va al lago" }].concat(parados.map(function (q) { var v = uc && uc.v[q.id] ? uc.v[q.id].val : null; return { id: q.id, n: q.name, s: v != null ? eur(v) : "" }; })).map(function (q) {
      return '<button type="button" class="fila" data-h="fondo:' + esc(q.id) + '" aria-pressed="' + (t.fondo === q.id) + '"><span class="txt"><strong>' + esc(q.n) + "</strong>" + (q.s ? "<small" + (q.id ? ' class="num"' : "") + ">" + esc(q.s) + "</small>" : "") + "</span>" + (t.fondo === q.id ? icono("check", 18) : "") + "</button>";
    }).join("") + "</div>" +
    '<p class="pt-preg">¿Cómo pones el objetivo?</p>' +
    '<div class="seg2 pt-modo" role="radiogroup" aria-label="Cómo pones el objetivo del tanque">' + [["meses", "Meses de gasto"], ["importe", "Un importe a mano"]].map(function (m) {
      return '<button type="button" role="radio" aria-checked="' + (t.modo === m[0]) + '" class="' + (t.modo === m[0] ? "on" : "") + '" data-h="modo:' + m[0] + '">' + m[1] + "</button>"; }).join("") + "</div>" +
    (t.modo === "importe" ? fila("objetivo", null, "Objetivo", null, t.objetivo, "€", "Objetivo del fondo de seguridad, en euros", "10.000") +
      '<input type="hidden" name="meses" value="' + esc(t.meses) + '">' +
      '<p class="tiny" style="margin:2px 2px 0">Útil si tu gasto de ahora no es el normal: pones la cifra que quieres tener guardada.</p>'
      : fila("meses", null, "Objetivo", null, t.meses, "meses", "Objetivo del fondo de seguridad, en meses de gasto") +
      '<input type="hidden" name="objetivo" value="' + esc(t.objetivo) + '">') +
    '<p class="tiny pt-calc" data-objetivo="1" data-modo="' + t.modo + '" data-gasto="' + gm + '" data-saldo="' + saldo + '" data-fondo="' + (fondo ? 1 : 0) + '"></p>' +
    "</section>" +
    '<section class="pt-sec"><div class="pt-sec-t">' + icono("hoja", 18) + "<span><strong>Qué planta es cada inversión</strong><small>Brote, arbusto, árbol o árbol grande según lo que vale. La altura es siempre proporcional a lo que vale</small></span></div>" +
    fila("tam", 0, NT[0], "0", t.tam[0], "€", "Brote: hasta cuántos euros") +
    fila("tam", 1, NT[1], t.tam[0], t.tam[1], "€", "Arbusto: hasta cuántos euros") +
    fila("tam", 2, NT[2], t.tam[1], t.tam[2], "€", "Árbol: hasta cuántos euros") +
    ultima(NT[3], "tam_2", "más de " + t.tam[2] + " €") +
    '<p class="pt-preg">Altura máxima <span class="pt-opc">(opcional)</span></p>' +
    fila("tope", null, "Todos iguales desde", null, t.tope, "€", "Altura máxima: a partir de cuántos euros miden lo mismo", "Automática") +
    '<p class="tiny" style="margin:2px 2px 0">Vacía: la altura máxima la marca tu inversión más grande.</p>' +
    "</section>" +
    '<section class="pt-sec"><div class="pt-sec-t">' + icono("estrella", 18) + "<span><strong>Si gana</strong><small>Hojas, frutos y flores según lo que gana sobre lo que pusiste</small></span></div>" +
    NB.slice(0, 4).map(function (n, i) { return fila("ben", i, n, i ? t.ben[i - 1] : "0", t.ben[i], "%", n + ": hasta qué porcentaje de ganancia"); }).join("") +
    ultima(NB[4], "ben_3", "más de " + t.ben[3] + " %") +
    "</section>" +
    '<section class="pt-sec"><div class="pt-sec-t">' + icono("aviso", 18) + "<span><strong>Si pierde</strong><small>Amarillea y se seca según lo que pierde sobre lo que pusiste</small></span></div>" +
    NP.slice(0, 4).map(function (n, i) { return fila("per", i, n, i ? t.per[i - 1] : "0", t.per[i], "%", n + ": hasta qué porcentaje de pérdida"); }).join("") +
    ultima(NP[4], "per_3", "más de " + t.per[3] + " %") +
    "</section>" +
    '<p class="tiny" style="margin:4px 2px 0">Solo cambia el dibujo: tus cifras no se tocan.</p>' +
    (error ? '<div class="nota aviso" role="alert" style="margin-top:12px">' + esc(error.txt) + "</div>" : "") +
    '<div class="botonera" style="margin-top:14px"><button type="button" class="btn" data-h="serie">Valores de serie</button><button type="submit" class="btn prim">Guardar</button></div>';
  abrirHoja("Ajustes del patio", cuerpo, {
    alCambiar: function (ev, form) { rehacerBaremos(form); },
    alAccion: function (x, b, form) {
      if (x.indexOf("fondo:") === 0) { var tt = leerBorrador(form); tt.fondo = x.slice(6); return hojaPatio(error, tt); }
      if (x.indexOf("modo:") === 0) { var tm = leerBorrador(form); tm.modo = x.slice(5); return hojaPatio(null, tm); }
      if (x === "serie") { var d0 = PatioMotor.ajustesPorDefecto(); return hojaPatio(null, { tam: d0.tam.map(e), tope: "", ben: d0.ben.map(p), per: d0.per.map(p), meses: "6", fondo: t.fondo, modo: "meses", objetivo: "" }); }
    },
    alEnviar: function (f, form) {
      var tt = leerBorrador(form), L = leerImportePatio, Pc = leerPctPatio, malo = function (g, i, txt) { return hojaPatio({ campo: g, i: i, txt: txt }, tt); };
      var tam = tt.tam.map(L), ii = tam.findIndex(isNaN); if (ii >= 0) return malo("tam", ii, "Escribe el importe como 1.500 o 1.500,50.");
      var tope = String(tt.tope).trim() === "" ? 0 : L(tt.tope); if (isNaN(tope)) return malo("tope", null, "Escribe la altura máxima como 50.000 o déjala vacía.");
      var ben = tt.ben.map(Pc), ib = ben.findIndex(isNaN); if (ib >= 0) return malo("ben", ib, "Escribe el porcentaje como 15 o 15,5.");
      var per = tt.per.map(Pc), ip = per.findIndex(isNaN); if (ip >= 0) return malo("per", ip, "Escribe el porcentaje como 15 o 15,5.");
      var meses = Pc(tt.meses); if (tt.modo !== "importe" && (isNaN(meses) || meses <= 0 || meses > 60)) return malo("meses", null, "El objetivo del fondo va de 1 a 60 meses.");
      if (isNaN(meses) || meses <= 0 || meses > 60) meses = c.meses;
      var objetivo = String(tt.objetivo || "").trim() ? L(tt.objetivo) : 0;
      if (tt.modo === "importe" && (isNaN(objetivo) || !(objetivo > 0) || objetivo > 1000000000)) return malo("objetivo", null, "Escribe el objetivo como 10.000 o 10.000,50 (hasta 10.000.000 €).");
      if (isNaN(objetivo)) objetivo = 0;
      var val = { tam: tam, tope: tope, ben: ben, per: per }, r = PatioMotor.revisarAjustes(val); if (r) return malo(r.campo, null, r.txt);
      cerrarHoja();
      cambiar(function () { S.settings.patio = { fondoId: tt.fondo || null, meses: meses, modo: tt.modo === "importe" ? "importe" : "meses", objetivo: objetivo, aj: val }; }, "Ajustes del patio guardados", true);
      aplicarAjustesPatio();
      if (PATIO) setTimeout(function () { reabrirCampo(); }, 280);
    }
  });
  rehacerBaremos($("#hoja form"));
  function leerBorrador(form) {
    var g = function (n) { var x = form && form.elements[n]; return x ? x.value : ""; };
    return { tam: [0, 1, 2].map(function (i) { return g("tam_" + i); }), tope: g("tope"), ben: [0, 1, 2, 3].map(function (i) { return g("ben_" + i); }), per: [0, 1, 2, 3].map(function (i) { return g("per_" + i); }), meses: g("meses"), fondo: t.fondo, modo: t.modo, objetivo: g("objetivo") };
  }
}
/* Al escribir: «de X a» del escalón siguiente, «más de X» del último y el objetivo del tanque en euros */
function rehacerBaremos(form) {
  if (!form) return;
  var v = function (n) { var x = form.elements[n]; return x ? x.value.trim() : ""; };
  form.querySelectorAll("[data-desde]").forEach(function (el) { var m = el.dataset.desde.match(/^(\w+)_(\d)$/); if (m && +m[2] > 0) el.textContent = "de " + (v(m[1] + "_" + (m[2] - 1)) || "…") + " a"; });
  form.querySelectorAll("[data-mas]").forEach(function (el) { el.textContent = "más de " + (v(el.dataset.mas) || "…") + (/^tam/.test(el.dataset.mas) ? " €" : " %"); });
  var o = form.querySelector("[data-objetivo]"); if (!o) return;
  var meses = leerPctPatio(v("meses")), gm = +o.dataset.gasto, saldo = +o.dataset.saldo;
  if (o.dataset.modo === "importe") {
    var ob = leerImportePatio(v("objetivo"));
    if (isNaN(ob) || !(ob > 0)) { o.textContent = "Escribe la cifra que quieres tener guardada, por ejemplo 10.000."; return; }
    o.innerHTML = "Objetivo: <b class=\"num\">" + esc(eur(ob)) + "</b>" + (gm > 0 ? " (con tu gasto de " + esc(eur(gm)) + " al mes, " + (ob / gm).toFixed(1).replace(".", ",") + " meses)." : ".") +
      (o.dataset.fondo === "1" ? " Hoy tiene <b class=\"num\">" + esc(eur(saldo)) + "</b>: " + Math.round(saldo / ob * 100) + " % del objetivo." : "");
    return;
  }
  if (!(gm > 0)) { o.textContent = "Apunta el gasto de un mes (toca «Gastos» en el campo) y verás el objetivo en euros."; return; }
  if (isNaN(meses) || meses <= 0) { o.textContent = "Escribe los meses, por ejemplo 6."; return; }
  var obj = Math.round(meses * gm);
  o.innerHTML = "Objetivo: <b class=\"num\">" + esc(eur(obj)) + "</b> (" + esc(String(meses).replace(".", ",")) + " × " + esc(eur(gm)) + " de gasto al mes)." +
    (o.dataset.fondo === "1" ? " Hoy tiene <b class=\"num\">" + esc(eur(saldo)) + "</b>: cubre " + (saldo / gm).toFixed(1).replace(".", ",") + " meses." : "");
}
ACC_EXTRA.patioAjustes = function () { hojaPatio(); };
