/* M1M0NEY 2.6 · motor de «El patio», diseñado en Claude Design (lienzo «El flujo del dinero», patio-12, 5 dic 2026).
   Cambios para la app: escenario «real» con los datos de Joan (HistoriaR2.usar), datos del mes como objeto,
   fondo de seguridad por cuenta concreta y sin cuenta elegida, y río sin ingresos. */
/* =========================================================================
   M1M0NEY · Raíces 2 · historia mensual de demo (inventada) y reglas de estado
   36 fotos: dic 2023 … nov 2026. Importes en céntimos.
   ========================================================================= */
(function (G) {
  "use strict";
  var N = 36, MES_C = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  var MES_L = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  function mes(i) { var m = (11 + i) % 12, a = 2023 + Math.floor((11 + i) / 12); return { c: MES_C[m] + " " + a, l: MES_L[m] + " de " + a, n: MES_L[m], a: a }; }
  function rng(seed) { var s = (seed >>> 0) || 1; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
  var SIN_FOTO = [14]; /* un mes sin foto de nadie: febrero de 2025 */

  /* Índice de la inversión (sin contar aportaciones) a partir de anclas, con ruido pequeño */
  function indice(an, s, seed) {
    var R = rng(seed), I = [];
    for (var k = 0; k < N; k++) {
      if (k < s) { I.push(null); continue; }
      var a = an[0], b = an[an.length - 1];
      for (var j = 0; j < an.length - 1; j++) if (k >= an[j][0] && k <= an[j + 1][0]) { a = an[j]; b = an[j + 1]; break; }
      if (k > b[0]) a = b;
      var t = b[0] === a[0] ? 0 : (k - a[0]) / (b[0] - a[0]), v = Math.exp(Math.log(a[1]) * (1 - t) + Math.log(b[1]) * t);
      var ancla = an.some(function (x) { return x[0] === k; });
      I.push(ancla ? v : v * (1 + (R() - 0.5) * 0.02));
    }
    return I;
  }
  /* Simula valor y coste (coste medio) mes a mes */
  function simular(p, I, beta, u) {
    var v = [], c = [], ap = [], ret = [], val = 0, cost = 0, fin = p.vendida != null ? p.vendida : N;
    for (var k = 0; k < N; k++) {
      var aporte = 0, retiro = 0;
      if (k >= p.s && k < fin) {
        var tilt = Math.exp(beta * (k - p.s) / Math.max(1, N - 1 - p.s));
        if (k > p.s) val = val * (I[k] * tilt) / (I[k - 1] * Math.exp(beta * (k - 1 - p.s) / Math.max(1, N - 1 - p.s)));
        if (k === p.s) aporte += p.inicial != null ? p.inicial : (p.mensual != null ? 0 : u);
        if (k === p.s && p.mensual != null) aporte += u; /* con aportación mensual fija, u es la primera aportación */
        if (k > p.s && k <= p.e) aporte += p.mensual != null ? p.mensual : u;
        (p.retiros || []).forEach(function (r) { if (r[0] === k) retiro += r[1]; });
        if (retiro > 0 && val > 0) { cost -= cost * retiro / val; val -= retiro; }
        val += aporte; cost += aporte + (k === p.s && p.costeInicial != null ? p.costeInicial - (p.inicial || 0) : 0);
      } else if (k === fin && p.vendida != null) { retiro = val; val = 0; cost = 0; }
      v.push(k < p.s ? null : Math.max(0, val)); c.push(k < p.s ? null : cost); ap.push(aporte); ret.push(retiro);
    }
    return { v: v, c: c, ap: ap, ret: ret };
  }
  function resolver(p) {
    var I = indice(p.an, p.s, p.semilla || 7);
    if (p.V == null) { var s0 = simular(p, I, 0, p.u || 0); return armar(p, I, s0, 0); }
    var beta = 0, u = p.u || 0;
    for (var it = 0; it < 60; it++) {
      /* coste final → u (monótono) */
      if (p.P != null) { var lo = 0, hi = 2e8; for (var j = 0; j < 50; j++) { var m = (lo + hi) / 2, sm = simular(p, I, beta, m); if (sm.c[N - 1] < p.P) lo = m; else hi = m; } u = (lo + hi) / 2; }
      var sv = simular(p, I, beta, u), err = sv.v[p.sinActualizar ? N - 2 : N - 1] - p.V;
      if (Math.abs(err) < 50) break;
      beta -= err / Math.max(1, p.V) * 0.8;
    }
    var s = simular(p, I, beta, u); return armar(p, I, s, beta);
  }
  function armar(p, I, s, beta) {
    var idx = [], mx = 0, dd = [], r = [], maxi = [];
    for (var k = 0; k < N; k++) {
      if (k < p.s) { idx.push(null); dd.push(null); r.push(null); maxi.push(false); continue; }
      var x = I[k] * Math.exp(beta * (k - p.s) / Math.max(1, N - 1 - p.s));
      if (p.sinActualizar && k === N - 1) x = idx[k - 1];
      idx.push(x); var nuevo = x > mx * 1.0001 && k > p.s; mx = Math.max(mx, x);
      dd.push(1 - x / mx); r.push(k === p.s ? 0 : x / idx[k - 1] - 1); maxi.push(nuevo && k - p.s >= 2);
    }
    if (p.sinActualizar) { s.v[N - 1] = s.v[N - 2]; }
    return Object.assign({}, p, { idx: idx, v: s.v, c: s.c, ap: s.ap, ret: s.ret, dd: dd, r: r, maxi: maxi });
  }

  /* ---------- escenarios ---------- */
  var FAM = [
    { id: "rv", n: "Renta variable", c: "RV", col: "#23c48c", obj: 55 },
    { id: "rf", n: "Renta fija", c: "RF", col: "#e0aa2e", obj: 15 },
    { id: "alt", n: "Alternativos", c: "ALT", col: "#9085e9", obj: 10 },
    { id: "liq", n: "Liquidez", c: "LIQ", col: "#8fe3ff", obj: 20 }
  ];
  function normal() {
    return [
      { id: "viejo", n: "Fondo indexado antiguo", cc: "ANTIGUO", et: "Fondo antiguo", fam: "rv", s: 0, e: 0, inicial: 300000, an: [[0, 1], [5, 1.08]], vendida: 6, traspasoA: "etf", semilla: 3 },
      { id: "msci", n: "MSCI World", cc: "MSCI", et: "MSCI World", fam: "rv", s: 1, e: 35, mensual: 50000, P: 2340000, V: 3662000, retiros: [[20, 100000]],
        an: [[1, 1], [6, 1.08], [9, 1.02], [15, 1.2], [20, 1.3], [23, 1.22], [28, 1.42], [35, 1.62]], semilla: 11 },
      { id: "etf", n: "ETF S&P 500 (dólares)", cc: "ETF S&P", et: "ETF S&P 500", fam: "rv", s: 6, e: 30, P: 846900, V: 1198000, traspasoDe: "viejo",
        an: [[6, 1], [12, 1.15], [18, 1.3], [22, 1.2], [28, 1.5], [33, 1.75], [35, 1.6]], semilla: 21 },
      { id: "elec", n: "Acciones de una eléctrica", cc: "ELÉCTRICA", et: "Eléctrica", fam: "rv", s: 4, e: 4, inicial: 150000, an: [[4, 1], [12, 1.12], [20, 1.05], [26, 1.18]], vendida: 27, dividendos: [[10, 3800], [16, 4100], [22, 4300]], semilla: 5 },
      { id: "sp", n: "S&P 500", cc: "S&P", et: "S&P 500", fam: "rv", s: 15, e: 33, P: 510000, V: 547000, an: [[15, 1], [18, 0.95], [22, 1.04], [28, 1.08], [35, 1.15]], semilla: 31 },
      { id: "pp", n: "Plan de pensiones", cc: "PLAN", et: "Plan pensiones", fam: "rf", s: 0, e: 34, P: 1150000, V: 1393600, an: [[0, 1], [10, 1.07], [20, 1.15], [28, 1.2], [35, 1.28]], semilla: 41 },
      { id: "btc", n: "Bitcoin", cc: "BTC", et: "Bitcoin", fam: "alt", s: 2, e: 13, P: 400000, V: 204100, an: [[2, 1], [6, 1.3], [11, 1.4], [16, 1.25], [22, 1.25], [28, 1.1], [35, 0.97]], semilla: 51, vol: 1 },
      { id: "eth", n: "Ethereum", cc: "ETH", et: "Ethereum", fam: "alt", s: 10, e: 16, P: 218800, V: 164300, an: [[10, 1], [13, 1.3], [17, 1.0], [24, 0.9], [30, 0.85], [35, 0.9]], semilla: 61, vol: 1, sinActualizar: true }
    ];
  }
  function perdidas() {
    return [
      { id: "msci", n: "MSCI World", cc: "MSCI", et: "MSCI World", fam: "rv", s: 1, e: 35, mensual: 50000, P: 2340000, V: 2106000, an: [[1, 1], [8, 1.1], [16, 0.9], [24, 0.82], [30, 0.7], [35, 0.66]], semilla: 11 },
      { id: "etf", n: "ETF S&P 500 (dólares)", cc: "ETF S&P", et: "ETF S&P 500", fam: "rv", s: 6, e: 30, P: 846900, V: 610000, an: [[6, 1], [12, 1.05], [20, 0.8], [28, 0.7], [35, 0.62]], semilla: 21 },
      { id: "pp", n: "Plan de pensiones", cc: "PLAN", et: "Plan pensiones", fam: "rf", s: 0, e: 34, P: 1150000, V: 1115000, an: [[0, 1], [10, 0.98], [20, 0.95], [35, 0.92]], semilla: 41 },
      { id: "btc", n: "Bitcoin", cc: "BTC", et: "Bitcoin", fam: "alt", s: 2, e: 13, P: 400000, V: 52000, an: [[2, 1], [6, 1.2], [11, 1.4], [16, 0.7], [24, 0.4], [35, 0.2]], semilla: 51, vol: 1 },
      { id: "eth", n: "Ethereum", cc: "ETH", et: "Ethereum", fam: "alt", s: 10, e: 16, P: 218800, V: 130000, an: [[10, 1], [13, 1.1], [20, 0.7], [35, 0.42]], semilla: 61, vol: 1 }
    ];
  }
  function muchas() {
    var R = rng(99), out = [], fams = ["rv", "rv", "rv", "rf", "alt"];
    for (var i = 0; i < 24; i++) {
      var s = Math.floor(R() * 28), f = fams[i % fams.length], g = 0.6 + R() * 1.3;
      out.push({ id: "p" + i, n: "Inversión " + (i + 1), cc: "P" + (i + 1), et: "Inversión " + (i + 1), fam: f, s: s, e: Math.min(35, s + 6 + Math.floor(R() * 20)), u: 8000 + Math.floor(R() * 40000),
        an: [[s, 1], [Math.min(35, s + 4), 1 + (R() - 0.4) * 0.4], [35, g]], semilla: 100 + i, vol: f === "alt" ? 1 : 0 });
    }
    return out;
  }
  var cache = {};
  /* 2.6: el escenario real de la app (lo construye patio.js con tus datos); fija N, los meses y los meses sin foto */
  function usar(e) {
    cache.real = e; N = e.N; SIN_FOTO = e.sinFoto || [];
    G.HistoriaR2.N = N; G.HistoriaR2.mes = e.mes;
    return e;
  }
  function escenario(nombre) {
    nombre = nombre || "normal";
    if (cache[nombre]) return cache[nombre];
    var defs = nombre === "vacio" ? [] : nombre === "perdidas" ? perdidas() : nombre === "muchas" ? muchas() : normal();
    /* el traspaso conserva el coste: la aportación inicial del destino es el valor del origen */
    var res = {};
    defs.forEach(function (p) { if (!p.traspasoDe) res[p.id] = resolver(p); });
    defs.forEach(function (p) {
      if (p.traspasoDe) { var o = res[p.traspasoDe], m = p.s; p.inicial = o.v[m - 1]; p.costeInicial = o.c[m - 1]; res[p.id] = resolver(p); }
    });
    var lista = defs.map(function (p) { return res[p.id]; });
    var parado = nombre === "vacio" ? 1250000 : 3295200;
    /* fondo de seguridad (parte del dinero parado): objetivo 6 meses de gasto; se llena con el ahorro antes que nada */
    var dep = [], d0 = nombre === "vacio" ? 150000 : 200000, dN = nombre === "vacio" ? 600000 : 840000;
    for (var k = 0; k < N; k++) { var t = k / (N - 1); dep.push(Math.round((d0 + (dN - d0) * (0.15 * t + 0.85 * Math.pow(t, 1.1))) / 100) * 100); }
    dep[N - 2] = dN - 25000; dep[N - 1] = dN;
    var e = { nombre: nombre, N: N, mes: mes, sinFoto: SIN_FOTO, familias: FAM, pos: lista, parado: parado, deposito: dep, gastoMedio: 185000, mesesObjetivo: 6,
      cuentas: [["Cuenta remunerada", 1994800], ["Cuenta nómina", 1011800], ["Cuenta en Australia", 288600]],
      rincon: [["Simulador del bróker", "práctica"], ["MSCI World · referencia", "práctica"], ["Fondo de oro", "candidata"]] };
    e.valorEn = function (k) { return lista.reduce(function (a, p) { return a + (p.v[k] || 0); }, 0); };
    e.patrimonio = e.valorEn(N - 1) + parado;
    var tot = e.patrimonio || 1;
    e.peso = {};
    FAM.forEach(function (f) { e.peso[f.id] = f.id === "liq" ? parado / tot * 100 : lista.filter(function (p) { return p.fam === f.id; }).reduce(function (a, p) { return a + (p.v[N - 1] || 0); }, 0) / tot * 100; });
    cache[nombre] = e; return e;
  }

  /* ---------- reglas de estado de un árbol en un mes (la lógica del dibujo) ---------- */
  /* cómo va: 5 niveles de beneficio y 5 de pérdida, por la rentabilidad sobre lo que pusiste */
  var NIVELES = {
    "-5": { n: "Seco", f: "Pierde más del 50 %" },
    "-4": { n: "Casi seco", f: "Pierde entre un 30 y un 50 %" },
    "-3": { n: "Pierde hojas", f: "Pierde entre un 15 y un 30 %" },
    "-2": { n: "Amarillea", f: "Pierde entre un 5 y un 15 %" },
    "-1": { n: "Puntas amarillas", f: "Pierde menos de un 5 %" },
    "1": { n: "Verde", f: "Gana menos de un 5 %" },
    "2": { n: "Primeros frutos", f: "Gana entre un 5 y un 15 %" },
    "3": { n: "Con frutos", f: "Gana entre un 15 y un 30 %" },
    "4": { n: "En flor", f: "Gana entre un 30 y un 60 %" },
    "5": { n: "En plenitud", f: "Gana más de un 60 %" }
  };
  /* ajustes del patio (en la app: Ajustes → El patio). Importes en céntimos; porcentajes enteros o con decimales */
  var AJ_DEF = { ben: [5, 15, 30, 60], per: [5, 15, 30, 50], tam: [150000, 600000, 1800000], tope: 0 };
  var AJ = JSON.parse(JSON.stringify(AJ_DEF));
  /* límites de los ajustes: porcentajes de beneficio hasta 1.000 %, de pérdida por debajo de 100 %, importes hasta 10 millones de euros */
  var AJ_LIM = { ben: 1000, per: 100, tam: 1000000000 };
  function creciente(a, n, max) {
    if (!Array.isArray(a) || a.length !== n) return false;
    for (var i = 0; i < a.length; i++) { if (typeof a[i] !== "number" || !isFinite(a[i]) || !(a[i] > 0) || a[i] > max) return false; if (i && a[i] <= a[i - 1]) return false; }
    return true;
  }
  /* comprueba unos ajustes sin aplicarlos: devuelve null si valen o el motivo (campo y texto) si no */
  function revisarAjustes(n) {
    if (!n || typeof n !== "object") return { campo: null, txt: "Faltan los ajustes." };
    if (!creciente(n.tam, 3, AJ_LIM.tam)) return { campo: "tam", txt: "Los tamaños tienen que ir de menor a mayor, por encima de 0 y hasta 10.000.000 €." };
    if (typeof n.tope !== "number" || !isFinite(n.tope) || n.tope < 0 || n.tope > AJ_LIM.tam) return { campo: "tope", txt: "La altura máxima tiene que ser un importe o quedar vacía." };
    if (n.tope > 0 && n.tope < n.tam[2]) return { campo: "tope", txt: "La altura máxima tiene que ser mayor que «Árbol hasta», o quedar vacía." };
    if (!creciente(n.ben, 4, AJ_LIM.ben)) return { campo: "ben", txt: "Los porcentajes de beneficio tienen que ir de menor a mayor, por encima de 0 y hasta 1.000 %." };
    if (!creciente(n.per, 4, AJ_LIM.per) || n.per[3] >= AJ_LIM.per) return { campo: "per", txt: "Los porcentajes de pérdida tienen que ir de menor a mayor, por encima de 0 y por debajo de 100 %." };
    return null;
  }
  /* lee o cambia los ajustes; devuelve null si los nuevos no valen (y no cambia nada) */
  function ajustes(nuevos) {
    if (nuevos) {
      var n; try { n = JSON.parse(JSON.stringify(nuevos)); } catch (e) { return null; }
      if (revisarAjustes(n)) return null;
      AJ.ben = n.ben; AJ.per = n.per; AJ.tam = n.tam; AJ.tope = n.tope || 0;
    }
    return JSON.parse(JSON.stringify(AJ));
  }
  function nivel(gan) {
    var g = gan * 100, b = AJ.ben, p = AJ.per;
    if (g >= 0) return g < b[0] ? 1 : g < b[1] ? 2 : g < b[2] ? 3 : g < b[3] ? 4 : 5;
    var l = -g; return l < p[0] ? -1 : l < p[1] ? -2 : l < p[2] ? -3 : l < p[3] ? -4 : -5;
  }
  /* el texto de cada nivel, con los ajustes actuales */
  function pc(x) { return String(x).replace(".", ","); }
  function textoNivel(n) {
    var b = AJ.ben, p = AJ.per;
    if (n === 1) return "Gana menos de un " + pc(b[0]) + " %"; if (n === 5) return "Gana más de un " + pc(b[3]) + " %";
    if (n > 1) return "Gana entre un " + pc(b[n - 2]) + " y un " + pc(b[n - 1]) + " %";
    if (n === -1) return "Pierde menos de un " + pc(p[0]) + " %"; if (n === -5) return "Pierde más de un " + pc(p[3]) + " %";
    return "Pierde entre un " + pc(p[-n - 2]) + " y un " + pc(p[-n - 1]) + " %";
  }
  /* tamaño: brote, arbusto, árbol o árbol grande según lo que vale (importes de los ajustes) */
  var TAM = ["Brote", "Arbusto", "Árbol", "Árbol grande"];
  function tamano(v) { var t = AJ.tam; return v < t[0] ? 0 : v < t[1] ? 1 : v < t[2] ? 2 : 3; }
  var SECA_N = { "-1": 0, "-2": 0.1, "-3": 0.5, "-4": 0.8, "-5": 1 };
  function estado(p, k) {
    if (k < p.s) return { fase: "nada" };
    var fin = p.vendida != null ? p.vendida : 99;
    if (k >= fin) return { fase: "tocon", vendida: fin, motivo: p.traspasoA ? "traspaso" : "venta" };
    var v = p.v[k], c = p.c[k], dd = p.dd[k], meses = k - p.s + 1;
    var gan = c > 0 ? (v - c) / c : 0, nv = meses <= 1 ? 1 : nivel(gan), seca = nv < 0 ? SECA_N[nv] : 0;
    return { fase: meses <= 1 ? "semilla" : "arbol", v: v, c: c, dd: dd, gan: gan, nivel: nv, seca: seca, muerto: nv === -5, salud: nv > 0 ? "lozana" : "mustia", meses: meses,
      maximo: p.maxi[k], sinFoto: SIN_FOTO.indexOf(k) >= 0 || (p.sinActualizar && k === N - 1), aporte: p.ap[k], retiro: p.ret[k],
      dividendo: (p.dividendos || []).filter(function (d) { return d[0] === k; }).reduce(function (a, d) { return a + d[1]; }, 0) };
  }
  /* el patio se reparte por familias: cada inversión vive en el bancal de la suya; las vendidas, aparte */
  function zona(p, k) {
    var st = estado(p, k);
    if (st.fase === "nada") return null;
    if (st.fase === "tocon") return "tocones";
    return p.fam;
  }
  function nivelSeco(dd) { return dd < 0.05 ? "ninguna" : dd < 0.15 ? "algunas puntas" : dd < 0.3 ? "media copa" : "casi toda la copa"; }

  G.HistoriaR2 = { usar: usar, escenario: escenario, estado: estado, zona: zona, NIVELES: NIVELES, nivel: nivel, TAM: TAM, tamano: tamano, ajustes: ajustes, revisarAjustes: revisarAjustes, AJ: AJ, AJ_DEF: AJ_DEF, textoNivel: textoNivel, familias: FAM, nivelSeco: nivelSeco, N: N, mes: mes };
  if (typeof module !== "undefined") module.exports = G.HistoriaR2;
})(typeof window !== "undefined" ? window : globalThis);
/* =========================================================================
   M1M0NEY 2 · «Raíces 2» · motor del prototipo (Claude Design)
   Pintado natural en Canvas 2D propio. Sin librerías, sin red, sin imágenes.
   La energía entra como al enchufar un móvil o un Tesla, se vuelve líquida,
   baja por las raíces y sube por los troncos hasta lo que pusiste.
   Cada inversión es un árbol con una rama por mes. Necesita historia.js.
   ========================================================================= */
(function () {
  "use strict";
  var W = 390, H = 844, TAU = Math.PI * 2, HZ = 470, NEAR_Y = 694, NEAR_HW = 196, FAR_HW = 116;
  var Hs = window.HistoriaR2;

  /* ---------- utilidades ---------- */
  function rng(seed) { var s = (seed >>> 0) || 1; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function prog(t, a, d) { return d <= 0 ? (t >= a ? 1 : 0) : cl((t - a) / d); }
  var E = {
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    inOut: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    back: function (t) { var c1 = 1.15, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    ins: function (t) { return t * t * t; }
  };
  function eur(c) {
    if (c == null) return "—";
    var neg = c < 0; c = Math.abs(Math.round(c));
    var e = Math.floor(c / 100), ct = c % 100;
    return (neg ? "−" : "") + String(e).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + (ct < 10 ? "0" : "") + ct + " €";
  }
  function pct(x, d) { return (x < 0 ? "−" : x > 0 ? "+" : "") + Math.abs(x).toFixed(d == null ? 1 : d).replace(".", ",") + " %"; }
  function hex(h) { h = h.replace("#", ""); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function rgba(c, a) { return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + (a == null ? 1 : (+a).toFixed(3)) + ")"; }
  function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function noise1(x) { var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); function h(n) { var s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); } return lerp(h(i), h(i + 1), u); }
  function rgbHex(c) { return "#" + c.map(function (x) { return ("0" + (Math.max(0, Math.min(255, x)) | 0).toString(16)).slice(-2); }).join(""); }

  /* ---------- luz de la franja: cielo pintado y tono del paisaje ---------- */
  var LUZ = {
    amanecer: { m: [1, 0.92, 0.88], cielo: ["#7d8fe0", "#f2a99a", "#ffd9a6"], astro: [74, 300, 26, "#ffe1b0", 0], n: "Amanecer", mote: "#fff1d6" },
    dia: { m: [1, 1, 1], cielo: ["#3f9ff0", "#86cdf8", "#dcf3ff"], astro: [318, 96, 22, "#fff6d6", 0], n: "Día", mote: "#fff6c0" },
    atardecer: { m: [1, 0.86, 0.74], cielo: ["#5560b8", "#f08a5a", "#ffc56a"], astro: [318, 300, 30, "#ffbe78", 0], n: "Atardecer", mote: "#ffd48a" },
    noche: { m: [0.46, 0.54, 0.8], cielo: ["#0e1838", "#1d2f66", "#33508c"], astro: [306, 104, 17, "#eef2ff", 1], n: "Noche", mote: "#d6ff8c" }
  };
  LUZ.amanecer.cielo = ["#27304c", "#6b5874", "#f2a07c"]; LUZ.amanecer.sol = [-0.85, -0.5]; LUZ.amanecer.sombra = 0.95; LUZ.amanecer.m = [1, 0.9, 0.86];
  LUZ.dia.cielo = ["#1f4f96", "#3f86d0", "#9fcaee"]; LUZ.dia.sol = [0.45, -0.89]; LUZ.dia.sombra = 0.35; LUZ.dia.m = [0.95, 0.97, 1];
  LUZ.atardecer.cielo = ["#21305a", "#56689a", "#f0b06c"]; LUZ.atardecer.sol = [0.85, -0.5]; LUZ.atardecer.sombra = 0.95; LUZ.atardecer.m = [1, 0.86, 0.72];
  LUZ.noche.cielo = ["#050a1a", "#0c1838", "#1a2c55"]; LUZ.noche.sol = [0.5, -0.86]; LUZ.noche.sombra = 0.25; LUZ.noche.m = [0.4, 0.48, 0.74];
  function franjaAhora(d) { var h = (d || new Date()).getHours(); return h < 6 || h >= 21 ? "noche" : h >= 18 ? "atardecer" : h >= 9 ? "dia" : "amanecer"; }
  /* colores más vivos: saturación +30 % antes de aplicar la luz de la franja */
  function Lc(L, c, a) { c = typeof c === "string" ? hex(c) : c; var m = (c[0] + c[1] + c[2]) / 3, k = 1.3; c = [m + (c[0] - m) * k, m + (c[1] - m) * k, m + (c[2] - m) * k]; return rgba([Math.max(0, Math.min(255, c[0] * L.m[0])), Math.max(0, Math.min(255, c[1] * L.m[1])), Math.max(0, Math.min(255, c[2] * L.m[2]))], a); }

  var VERDE = "#1fe07c", ROJO = "#ff4436", POZO = "#1fc6f0", ABONO = "#b4ff3c", AGUA = "#7fd4ff";

  /* ---------- sprites ---------- */
  var _spr = {};
  function sprite(col) {
    if (_spr[col]) return _spr[col];
    var c = document.createElement("canvas"); c.width = c.height = 32;
    var g = c.getContext("2d"), r = g.createRadialGradient(16, 16, 0, 16, 16, 16), rgb = hex(col);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.2, rgba(rgb, 0.95)); r.addColorStop(0.5, rgba(rgb, 0.32)); r.addColorStop(1, rgba(rgb, 0));
    g.fillStyle = r; g.fillRect(0, 0, 32, 32); _spr[col] = c; return c;
  }

  /* ---------- trazos ---------- */
  function Trazo(pts) {
    var d = suavizar(pts); this.p = d; this.L = [0];
    for (var i = 1; i < d.length; i++) this.L.push(this.L[i - 1] + Math.hypot(d[i][0] - d[i - 1][0], d[i][1] - d[i - 1][1]));
    this.len = this.L[this.L.length - 1] || 1;
  }
  Trazo.prototype.en = function (s) {
    var L = this.L, p = this.p, obj = cl(s) * this.len, lo = 0, hi = L.length - 1;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (L[m] < obj) lo = m; else hi = m; }
    var seg = L[hi] - L[lo] || 1, f = (obj - L[lo]) / seg, a = p[lo], b = p[hi];
    var dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
    return { x: a[0] + dx * f, y: a[1] + dy * f, nx: -dy / n, ny: dx / n };
  };
  Trazo.prototype.dibujar = function (ctx, desde, hasta) {
    var p = this.p, a = cl(desde) * this.len, b = cl(hasta) * this.len; if (b <= a) return false;
    var q0 = this.en(desde); ctx.beginPath(); ctx.moveTo(q0.x, q0.y);
    for (var i = 1; i < p.length; i++) { if (this.L[i] <= a) continue; if (this.L[i] >= b) { var q = this.en(hasta); ctx.lineTo(q.x, q.y); break; } ctx.lineTo(p[i][0], p[i][1]); }
    return true;
  };
  Trazo.prototype.dist = function (x, y) { var m = 1e9; for (var i = 0; i < this.p.length; i += 2) { var d = Math.hypot(this.p[i][0] - x, this.p[i][1] - y); if (d < m) m = d; } return m; };
  function suavizar(pts) {
    var out = [], P = pts.slice(); P.unshift(pts[0]); P.push(pts[pts.length - 1]);
    for (var i = 1; i < P.length - 2; i++) {
      var p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2], n = Math.max(4, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 3));
      for (var k = 0; k < n; k++) {
        var t = k / n, t2 = t * t, t3 = t2 * t;
        out.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]);
      }
    }
    out.push(pts[pts.length - 1]); return out;
  }

  /* ---------- datos del mes en curso (encargo §7) ---------- */
  function datosMes(mes) {
    if (mes && typeof mes === "object") { var r = Object.assign({}, mes); r.ingresos = (mes.ingresos || []).slice(); r.intereses = (mes.intereses || []).slice(); r.queda = r.gasto == null ? null : r.entra - r.gasto; return r; }
    var d = { entra: 260000, ingresos: [["Nómina", 260000]], gasto: 185000, gastoAnterior: 192000, abono: 50000, pozo: 25000, agua: 3100, intereses: [["Cuenta remunerada", 3100]] };
    if (mes === "singasto") d.gasto = null;
    if (mes === "rojo") { d.gasto = 310000; d.abono = 0; d.pozo = -50000; }
    d.queda = d.gasto == null ? null : d.entra - d.gasto;
    return d;
  }

  /* ---------- tiempos ---------- */
  function tiempos(corta) {
    if (corta) return { corta: true, carga: 0, cargaDur: 420, colapso: 420, gota: 540, splash: 650, arboles: 0, verde: 640, rojo: 820, queda: 900, pozo: 1290, abono: 1080, agua: 950, savia: 1100, rama: 1200, secas: 1400, fin: 1800, crece: 300 };
    /* partículas y carga: 1,45 s (antes 2,6 s); el agua, con los mismos tiempos que antes desde que nace el río */
    return { dial: 800, carga: 800, cargaDur: 650, colapso: 1450, gota: 1850, splash: 2200, arboles: 2200, verde: 2200, rojo: 2700, queda: 3000, pozo: 3950, abono: 3400, agua: 3250, savia: 3550, rama: 3950, secas: 4550, fin: 5550, crece: 600 };
  }
  var D = { x: 195, y: 150 }, S = { x: 195, y: 298 }, E0 = { x: 195, y: 452 };
  /* proyección del patio: X de −1 a 1 (izquierda a derecha), Z de 0 (cerca) a 1 (fondo) */
  function proy(X, Z) { var t = Math.pow(cl(Z), 0.85), hw = lerp(NEAR_HW, FAR_HW, Z); return { x: 195 + X * hw, y: lerp(NEAR_Y, HZ, t), s: lerp(1, 0.56, Z) }; }
  var ZONAS_XZ = { semillero: [-0.97, -0.1, 0.69, 0.97], frutos: [0.1, 0.97, 0.69, 0.97], joven: [-0.97, -0.1, 0.36, 0.63], viejo: [0.1, 0.97, 0.36, 0.63], florido: [-0.97, -0.1, 0.03, 0.3], seco: [0.1, 0.97, 0.03, 0.3] };
  /* delante del patio, al final del agua: el lago (liquidez libre) a la izquierda y el tanque (fondo de seguridad) a la derecha */
  var POZO_E = { x: 96, y: 750, rx: 82, ry: 16 }, TOCONES = { x: 22, y: 392, w: 112, h: 36 }, DEP = { x: 332, y: 702, w: 42, h: 64 }, J2 = { x: 195, y: 714 };

  /* ---------- paisaje pintado: montaña, valle y patio en perspectiva (se cachea por franja) ---------- */
  var _fondos = {};
  function grano(g, R, n, a) { for (var i = 0; i < n; i++) { g.fillStyle = (R() < 0.5 ? "rgba(255,255,255," : "rgba(40,30,20,") + (R() * a).toFixed(3) + ")"; g.fillRect(R() * W, R() * H, 1 + R(), 1 + R()); } }
  function mancha(g, R, pts, col, a, capas, j) {
    for (var c = 0; c < capas; c++) {
      g.beginPath(); pts.forEach(function (p, i) { var x = p[0] + (R() - 0.5) * j, y = p[1] + (R() - 0.5) * j; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath();
      g.fillStyle = typeof col === "string" ? col : rgba(col, a); g.fill();
    }
  }
  function cresta(y0, amp, f, fase, abajo) { var pts = []; for (var x = -10; x <= W + 10; x += 10) pts.push([x, y0 - amp * (0.55 * noise1(x * f + fase) + 0.45 * noise1(x * f * 2.3 + fase * 3))]); pts.push([W + 10, abajo], [-10, abajo]); return pts; }
  /* abeto: tres pisos, con el lado del sol más claro */
  function abeto(g, x, y, h, L, col, solx) {
    var w = h * 0.44, lit = mix(col, [150, 186, 110], 0.32), sg = solx >= 0 ? 1 : -1;
    g.fillStyle = Lc(L, [62, 46, 34]); g.fillRect(x - 0.45, y - h * 0.16, 0.9, h * 0.16);
    for (var t = 0; t < 3; t++) { var ty = y - h * 0.1 - t * h * 0.25, tw = w * (1 - t * 0.27), th = h * (0.46 - t * 0.04);
      g.fillStyle = Lc(L, col); g.beginPath(); g.moveTo(x - tw / 2, ty); g.lineTo(x, ty - th); g.lineTo(x + tw / 2, ty); g.closePath(); g.fill();
      g.fillStyle = Lc(L, lit, 0.6); g.beginPath(); g.moveTo(x, ty); g.lineTo(x, ty - th); g.lineTo(x + sg * tw / 2, ty); g.closePath(); g.fill(); }
  }
  /* árbol redondo: copa de tres masas con su lado al sol y sombra en el suelo */
  function redondo(g, x, y, r, L, col, solx) {
    g.fillStyle = "rgba(20,30,15,.25)"; g.beginPath(); g.ellipse(x - solx * r * 0.9, y + 0.5, r * 1.1, r * 0.3, 0, 0, TAU); g.fill();
    g.fillStyle = Lc(L, [70, 52, 38]); g.fillRect(x - 0.5, y - r * 0.9, 1, r * 0.9);
    var osc = mix(col, [16, 34, 18], 0.35), cl2 = mix(col, [190, 220, 130], 0.3);
    g.fillStyle = Lc(L, osc); [[-0.45, -1.3, 0.75], [0.45, -1.35, 0.75], [0, -1.8, 0.8]].forEach(function (c) { g.beginPath(); g.arc(x + c[0] * r, y + c[1] * r, c[2] * r, 0, TAU); g.fill(); });
    g.fillStyle = Lc(L, col); g.beginPath(); g.arc(x + solx * r * 0.18, y - r * 1.6, r * 0.62, 0, TAU); g.fill();
    g.fillStyle = Lc(L, cl2, 0.7); g.beginPath(); g.arc(x + solx * r * 0.42, y - r * 1.85, r * 0.32, 0, TAU); g.fill();
  }
  /* chalé: base de piedra, madera, balcón, ventanas y tejado a dos aguas con alero */
  function chalet(g, x, y, s, L, noche, solx, var_) {
    var w = (var_ ? 12 : 10) * s, h = 6.5 * s, rh = 4.4 * s, ov = 2.2 * s, sg = solx >= 0 ? 1 : -1;
    g.fillStyle = "rgba(20,30,15,.3)"; g.beginPath(); g.ellipse(x - sg * 4 * s, y + 0.6 * s, w * 0.8, 1.8 * s, 0, 0, TAU); g.fill();
    g.fillStyle = Lc(L, [206, 200, 190]); g.fillRect(x - w / 2, y - 1.8 * s, w, 1.8 * s);
    g.fillStyle = Lc(L, [124, 78, 46]); g.fillRect(x - w / 2, y - h, w, h - 1.8 * s);
    g.fillStyle = Lc(L, sg > 0 ? [150, 100, 60] : [100, 62, 38], 0.55); g.fillRect(sg > 0 ? x : x - w / 2, y - h, w / 2, h - 1.8 * s);
    g.fillStyle = "rgba(20,12,8,.35)"; g.fillRect(x - w / 2, y - h, w, 0.9 * s);
    g.fillStyle = Lc(L, [236, 226, 206], 0.85); g.fillRect(x - w / 2 + 0.6 * s, y - h + 3.3 * s, w - 1.2 * s, 0.55 * s);
    var nv = var_ ? 3 : 2, wc = noche ? "rgba(255,204,120,.98)" : Lc(L, [214, 228, 240], 0.95);
    for (var i = 0; i < nv; i++) { var wx = x - w / 2 + (w / nv) * (i + 0.5) - 0.8 * s; g.fillStyle = wc; g.fillRect(wx, y - h + 1.3 * s, 1.6 * s, 1.5 * s); g.fillRect(wx, y - h + 4.2 * s, 1.6 * s, 1.2 * s); }
    if (noche) { var gl = g.createRadialGradient(x, y - h * 0.5, 0, x, y - h * 0.5, w); gl.addColorStop(0, "rgba(255,190,100,.22)"); gl.addColorStop(1, "rgba(255,190,100,0)"); g.fillStyle = gl; g.fillRect(x - w, y - h * 1.5, w * 2, h * 2); }
    g.fillStyle = Lc(L, [72, 60, 54]); g.beginPath(); g.moveTo(x - w / 2 - ov, y - h + 0.6 * s); g.lineTo(x, y - h - rh); g.lineTo(x + w / 2 + ov, y - h + 0.6 * s); g.closePath(); g.fill();
    g.fillStyle = Lc(L, [128, 110, 98], 0.75); g.beginPath(); g.moveTo(x, y - h - rh); g.lineTo(x + sg * (w / 2 + ov), y - h + 0.6 * s); g.lineTo(x, y - h + 0.6 * s); g.closePath(); g.fill();
    g.fillStyle = Lc(L, [150, 104, 64]); g.beginPath(); g.moveTo(x - w / 2 + 1 * s, y - h); g.lineTo(x, y - h - rh + 1.6 * s); g.lineTo(x + w / 2 - 1 * s, y - h); g.closePath(); g.fill();
    g.fillStyle = Lc(L, [96, 90, 86]); g.fillRect(x + sg * w * 0.22, y - h - rh * 0.75, 1.2 * s, 2.2 * s);
  }
  /* nube: varios bultos sobre una base plana; sombra abajo, luz arriba hacia el sol */
  var _nubes = {};
  var FORMAS_N = [
    [[-70, 4, 14], [-52, -4, 19], [-30, -12, 24], [-6, -18, 27], [18, -10, 22], [38, -16, 20], [58, -4, 16], [76, 4, 11]],
    [[-56, 4, 12], [-38, -6, 17], [-16, -12, 21], [6, -8, 18], [26, -14, 17], [46, -2, 13], [62, 5, 9]],
    [[-44, 4, 11], [-26, -5, 15], [-6, -10, 18], [16, -4, 14], [34, 2, 10]]];
  function nube(franja, f, k) {
    var key = franja + "|" + f + "|" + k; if (_nubes[key]) return _nubes[key];
    var L = LUZ[franja], c = document.createElement("canvas"); c.width = Math.ceil(200 * k); c.height = Math.ceil(80 * k);
    var g = c.getContext("2d"); g.setTransform(k, 0, 0, k, 100 * k, 56 * k);
    var P = { dia: [[188, 202, 226], [244, 247, 252], [255, 255, 255], 0.96], amanecer: [[140, 116, 150], [236, 192, 192], [255, 228, 208], 0.94], atardecer: [[138, 114, 134], [242, 198, 160], [255, 232, 188], 0.94], noche: [[24, 34, 62], [46, 58, 92], [70, 84, 124], 0.75] }[franja];
    var solx = (L.sol || [0, -1])[0], b = FORMAS_N[f];
    g.globalAlpha = P[3];
    g.save(); g.beginPath(); g.rect(-100, -56, 200, 64); g.clip();
    var gg = g.createLinearGradient(0, -44, 0, 8); gg.addColorStop(0, rgba(P[1], 1)); gg.addColorStop(0.55, rgba(mix(P[1], P[0], 0.25), 1)); gg.addColorStop(1, rgba(P[0], 1));
    var forma = function () { g.beginPath(); b.forEach(function (q) { g.moveTo(q[0] + q[2] * 1.15, q[1] * 0.8); g.ellipse(q[0], q[1] * 0.8, q[2] * 1.15, q[2] * 0.8, 0, 0, TAU); }); };
    forma(); g.fillStyle = gg; g.fill();
    g.save(); forma(); g.clip();
    var gl2 = g.createRadialGradient(solx * 30, -30, 0, solx * 30, -30, 70); gl2.addColorStop(0, rgba(P[2], 0.85)); gl2.addColorStop(1, rgba(P[2], 0)); g.fillStyle = gl2; g.fillRect(-100, -56, 200, 64);
    var gb2 = g.createLinearGradient(0, -6, 0, 8); gb2.addColorStop(0, rgba(P[0], 0)); gb2.addColorStop(1, rgba(P[0], 0.7)); g.fillStyle = gb2; g.fillRect(-100, -6, 200, 14);
    g.restore();
    g.restore();
    _nubes[key] = c; return c;
  }
  function pintarFondo(franja, k) {
    var key = franja + "|" + k; if (_fondos[key]) return _fondos[key];
    var c = document.createElement("canvas"); c.width = Math.round(W * k); c.height = Math.round(H * k);
    var g = c.getContext("2d"), L = LUZ[franja], R = rng(1977), noche = franja === "noche";
    g.setTransform(k, 0, 0, k, 0, 0);
    /* cielo de la app por franja, con bruma clara en el horizonte */
    var gr = g.createLinearGradient(0, 0, 0, 300); gr.addColorStop(0, L.cielo[0]); gr.addColorStop(0.62, L.cielo[1]); gr.addColorStop(1, L.cielo[2]);
    g.fillStyle = gr; g.fillRect(0, 0, W, 320);
    var solx = (L.sol || [0, -1])[0], hz = g.createLinearGradient(0, 170, 0, 290); hz.addColorStop(0, "rgba(255,255,255,0)"); hz.addColorStop(1, rgba(mix(hex(L.cielo[2]), [255, 255, 255], 0.35), noche ? 0.12 : 0.35)); g.fillStyle = hz; g.fillRect(0, 170, W, 130);
    if (franja === "amanecer" || franja === "atardecer") { var sx0 = solx < 0 ? 30 : W - 30, gs0 = g.createRadialGradient(sx0, 236, 0, sx0, 236, 190); gs0.addColorStop(0, "rgba(255,214,150,.5)"); gs0.addColorStop(0.4, "rgba(255,190,130,.18)"); gs0.addColorStop(1, "rgba(255,190,130,0)"); g.fillStyle = gs0; g.fillRect(0, 40, W, 280); }
    if (noche) {
      for (var s0 = 0; s0 < 150; s0++) { var sxs = R() * W, sys = R() * 240, big = R() < 0.08; g.fillStyle = "rgba(255,255,255," + (0.25 + R() * 0.6).toFixed(2) + ")"; g.beginPath(); g.arc(sxs, sys, big ? 1.2 : 0.35 + R() * 0.6, 0, TAU); g.fill(); if (big) { g.fillStyle = "rgba(255,255,255,.18)"; g.fillRect(sxs - 3, sys - 0.25, 6, 0.5); g.fillRect(sxs - 0.25, sys - 3, 0.5, 6); } }
      var gm0 = g.createRadialGradient(318, 74, 0, 318, 74, 46); gm0.addColorStop(0, "rgba(220,230,255,.22)"); gm0.addColorStop(1, "rgba(220,230,255,0)"); g.fillStyle = gm0; g.fillRect(270, 26, 96, 96);
      g.fillStyle = "#e8ecf6"; g.beginPath(); g.arc(318, 74, 8.5, 0, TAU); g.fill(); g.fillStyle = "rgba(170,180,205,.5)"; g.beginPath(); g.arc(315.5, 72, 1.8, 0, TAU); g.arc(320.5, 77.5, 1.2, 0, TAU); g.arc(321, 70.5, 0.9, 0, TAU); g.fill();
    }
    /* cordillera nevada al fondo, detrás de la pared (como el macizo de la foto) */
    var cord = [[-10, 236], [12, 214], [30, 222], [52, 192], [74, 210], [96, 200], [118, 218], [140, 204], [166, 214], [190, 186], [214, 200], [236, 192], [258, 208], [282, 194], [304, 206], [330, 182], [354, 200], [376, 190], [400, 204]];
    var baseC = 262, rocaL = mix(hex(L.cielo[2]), [120, 130, 156], 0.55);
    g.beginPath(); g.moveTo(-10, baseC); cord.forEach(function (p) { g.lineTo(p[0], p[1]); }); g.lineTo(400, baseC); g.closePath();
    var gcr = g.createLinearGradient(0, 180, 0, baseC); gcr.addColorStop(0, Lc(L, rocaL)); gcr.addColorStop(1, Lc(L, mix(rocaL, hex(L.cielo[2]), 0.45))); g.fillStyle = gcr; g.fill();
    g.save(); g.clip();
    /* nieve: más gruesa cuanto más alto el pico */
    var linea = 214; g.beginPath(); g.moveTo(cord[0][0], cord[0][1]); cord.forEach(function (p) { g.lineTo(p[0], p[1]); });
    for (var ci2 = cord.length - 1; ci2 >= 0; ci2--) { var pc = cord[ci2], esp = Math.max(0, linea - pc[1]) * 0.85 + 2 + 2.5 * noise1(pc[0] * 0.3); g.lineTo(pc[0], pc[1] + esp); }
    g.closePath(); g.fillStyle = Lc(L, noche ? [150, 164, 196] : [244, 246, 250]); g.fill();
    /* cara en sombra de cada pico, la que no mira al sol */
    for (var ci = 1; ci < cord.length - 1; ci++) { var pk = cord[ci]; if (!(pk[1] < cord[ci - 1][1] && pk[1] < cord[ci + 1][1])) continue; var vv = solx >= 0 ? cord[ci - 1] : cord[ci + 1]; g.fillStyle = noche ? "rgba(10,16,40,.25)" : "rgba(40,50,90,.2)"; g.beginPath(); g.moveTo(pk[0], pk[1]); g.lineTo(vv[0], vv[1]); g.lineTo(vv[0] + (pk[0] - vv[0]) * 0.3, baseC); g.lineTo(pk[0] + (vv[0] - pk[0]) * 0.1, baseC); g.closePath(); g.fill(); }
    var bruC = g.createLinearGradient(0, 200, 0, baseC); bruC.addColorStop(0, "rgba(255,255,255,0)"); bruC.addColorStop(1, rgba(hex(L.cielo[2]), 0.45)); g.fillStyle = bruC; g.fillRect(-10, 190, W + 20, 80);
    g.restore();
    /* la pared de roca con el bosque arriba (como en la foto de la app) */
    function borde(x) { return 266 - (x - 24) * 0.2 + 7 * noise1(x * 0.04 + 3) - 4 * noise1(x * 0.13); }
    var cara = []; for (var x = 24; x <= W + 6; x += 6) cara.push([x, borde(x)]); cara.push([W + 6, 306], [24, 306]);
    var roca = franja === "amanecer" ? [214, 166, 150] : franja === "atardecer" ? [222, 178, 118] : [196, 190, 178];
    g.beginPath(); cara.forEach(function (p, i) { i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.closePath();
    var gc = g.createLinearGradient(24, 0, W, 0); gc.addColorStop(0, Lc(L, mix(roca, [70, 70, 80], 0.45))); gc.addColorStop(0.35, Lc(L, roca)); gc.addColorStop(1, Lc(L, mix(roca, [255, 250, 240], 0.12)));
    g.fillStyle = gc; g.fill();
    g.save(); g.clip();
    for (var st = 0; st < 130; st++) { var sx = 24 + R() * (W - 20), sy = borde(sx) + 8 + R() * 70, sl = 8 + R() * 34; g.strokeStyle = Lc(L, R() < 0.55 ? mix(roca, [60, 58, 62], 0.45) : mix(roca, [255, 250, 240], 0.3), 0.22); g.lineWidth = 1.5 + R() * 3; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (R() - 0.5) * 6, sy + sl); g.stroke(); }
    for (var sl2 = 0; sl2 < 6; sl2++) { var y0 = 0; g.strokeStyle = Lc(L, mix(roca, [80, 78, 82], 0.5), 0.22); g.lineWidth = 1.2; g.beginPath(); for (var x3 = 24; x3 <= W; x3 += 8) { var yy = borde(x3) + 18 + sl2 * 12 + noise1(x3 * 0.05 + sl2) * 5; x3 === 24 ? g.moveTo(x3, yy) : g.lineTo(x3, yy); } g.stroke(); }
    for (var lg2 = 0; lg2 < 0; lg2++) { var lx = 30 + R() * (W - 30), ly = borde(lx) + 12 + R() * 50; for (var lm = 0; lm < 4; lm++) { var mx = lx + (R() - 0.5) * 7, my = ly + (R() - 0.5) * 2, mr = 0.9 + R() * 1.4; g.fillStyle = Lc(L, lm % 2 ? [56, 98, 54] : [36, 70, 40], 0.55); g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill(); } }
    var pie = g.createLinearGradient(0, 270, 0, 306); pie.addColorStop(0, "rgba(0,0,0,0)"); pie.addColorStop(1, Lc(L, [40, 50, 44], 0.45)); g.fillStyle = pie; g.fillRect(0, 250, W, 60);
    g.restore();
    /* bosque en lo alto de la pared */
    var bosq = []; for (var b = 0; b < 230; b++) { var bx = 18 + R() * (W - 12); bosq.push([bx, borde(bx) + 1 - R() * 7, 6 + R() * 7, R()]); }
    bosq.sort(function (a, b) { return a[1] - b[1]; }).forEach(function (q) { abeto(g, q[0], q[1], q[2], L, mix([24, 52, 36], [44, 84, 50], q[3]), solx); });
    /* ladera boscosa a la izquierda, delante de la pared */
    var lad = [[-6, 252], [30, 262], [70, 280], [120, 296], [160, 306], [-6, 306]];
    mancha(g, R, lad, Lc(L, [36, 76, 44], 0.92), 0, 2, 2);
    var lad2 = []; for (var t2 = 0; t2 < 150; t2++) { var tx2 = -4 + R() * 160, ty2 = 258 + R() * 50; if (ty2 < 256 + tx2 * 0.3 || ty2 > 312) continue; lad2.push([tx2, ty2, 9 + R() * 8 + (ty2 - 260) * 0.12, R()]); }
    lad2.sort(function (a, b) { return a[1] - b[1]; }).forEach(function (q) { abeto(g, q[0], q[1], q[2], L, mix([22, 50, 34], [46, 88, 52], q[3]), solx); });
    /* la cascada: de aquí nace el río */
    var cx = 195, ctop = borde(cx) + 2;
    var gw = g.createLinearGradient(0, ctop, 0, 298); gw.addColorStop(0, Lc(L, [236, 244, 250], 0.95)); gw.addColorStop(1, Lc(L, [255, 255, 255], 0.75));
    g.fillStyle = Lc(L, [70, 76, 80], 0.18); g.beginPath(); g.moveTo(cx - 3, ctop); g.lineTo(cx + 3, ctop); g.lineTo(cx + 6.5, 298); g.lineTo(cx - 6.5, 298); g.closePath(); g.fill();
    g.fillStyle = gw; g.beginPath(); g.moveTo(cx - 2, ctop); g.lineTo(cx + 2, ctop); g.quadraticCurveTo(cx + 2.6, 270, cx + 4.5, 298); g.lineTo(cx - 4.5, 298); g.quadraticCurveTo(cx - 2.6, 270, cx - 2, ctop); g.closePath(); g.fill();
    for (var hb = 0; hb < 6; hb++) { var hx = (hb - 2.5) * 1.6; g.strokeStyle = hb % 2 ? "rgba(180,200,215,.45)" : "rgba(255,255,255,.7)"; g.lineWidth = 0.6; g.beginPath(); g.moveTo(cx + hx * 0.4, ctop + 2); g.lineTo(cx + hx * 1.6, 296); g.stroke(); }
    for (var es = 0; es < 7; es++) { var ex2 = cx + (R() - 0.5) * 22, ey2 = 297 + R() * 4, er = 3 + R() * 4; g.fillStyle = Lc(L, [250, 252, 255], 0.55); g.beginPath(); g.ellipse(ex2, ey2, er, er * 0.5, 0, 0, TAU); g.fill(); }
    /* el valle: prado, arboledas y casas de madera */
    var gv = g.createLinearGradient(0, 296, 0, HZ); gv.addColorStop(0, Lc(L, [96, 150, 64])); gv.addColorStop(1, Lc(L, [118, 170, 76]));
    g.fillStyle = gv; g.beginPath(); g.moveTo(0, 304); for (var x2 = 0; x2 <= W; x2 += 10) g.lineTo(x2, 300 + 4 * noise1(x2 * 0.05 + 2)); g.lineTo(W, HZ + 2); g.lineTo(0, HZ + 2); g.fill();
    /* prados segados en franjas suaves, más anchas cerca */
    for (var pf = 0; pf < 9; pf++) { var y1 = 304 + pf * 18 + R() * 6, y2 = y1 + 8 + pf * 2.2, x1 = R() * W * 0.8 - 40, x2 = x1 + 120 + R() * 200; g.fillStyle = Lc(L, R() < 0.5 ? [132, 182, 88] : [92, 142, 62], 0.22); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y1 - 2); g.lineTo(x2 + 20, y2); g.lineTo(x1 - 16, y2 + 2); g.closePath(); g.fill(); }
    /* arboledas: grupos de abetos y árboles redondos, más grandes cuanto más cerca */
    var libre = function (x, y) { if (Math.abs(x - 195) < 22) return false; if (x > TOCONES.x - 10 && x < TOCONES.x + TOCONES.w + 10 && y > TOCONES.y - 6 && y < TOCONES.y + TOCONES.h + 8) return false; return true; };
    var arb = [];
    [[22, 308, 7], [70, 306, 5], [118, 310, 6], [160, 304, 4], [232, 306, 5], [276, 308, 6], [318, 304, 5], [356, 310, 7], [384, 306, 4], [138, 334, 4], [244, 340, 3], [370, 346, 4], [150, 380, 3], [256, 398, 3], [384, 410, 4], [118, 420, 2], [236, 444, 2], [372, 456, 3]].forEach(function (gp2) {
      for (var a2 = 0; a2 < gp2[2]; a2++) { var ax = gp2[0] + (R() - 0.5) * 30, ay = gp2[1] + (R() - 0.5) * 8; if (libre(ax, ay)) arb.push([ax, ay, R(), R() < 0.6]); }
    });
    arb.sort(function (a, b) { return a[1] - b[1]; }).forEach(function (q) {
      var esc = 0.8 + (q[1] - 300) / 170 * 1.1;
      if (q[3]) abeto(g, q[0], q[1], (9 + q[2] * 6) * esc, L, mix([26, 58, 38], [48, 92, 54], q[2]), solx);
      else redondo(g, q[0], q[1], (3.6 + q[2] * 2.2) * esc, L, mix([52, 100, 50], [84, 132, 62], q[2]), solx);
    });
    /* chalés de madera con tejado a dos aguas */
    [[40, 320, 0], [94, 326, 1], [128, 314, 0], [252, 318, 1], [294, 324, 0], [338, 316, 1], [366, 330, 0], [226, 330, 1], [150, 354, 0], [246, 372, 1]].forEach(function (h) { if (libre(h[0], h[1])) chalet(g, h[0], h[1], 0.85 + (h[1] - 310) / 60 * 0.35, L, noche, solx, h[2]); });
    /* el patio: plano llano en perspectiva */
    var gp = g.createLinearGradient(0, HZ, 0, NEAR_Y); gp.addColorStop(0, Lc(L, [122, 170, 82])); gp.addColorStop(1, Lc(L, [98, 150, 66]));
    g.fillStyle = gp; g.fillRect(0, HZ, W, NEAR_Y - HZ);
    for (var pz = 0; pz < 26; pz++) { var Zp = R(), qp = proy(R() * 2.2 - 1.1, Zp), rp = (30 + R() * 50) * qp.s; var gpz = g.createRadialGradient(qp.x, qp.y, 0, qp.x, qp.y, rp); gpz.addColorStop(0, Lc(L, R() < 0.5 ? [80, 128, 56] : [150, 186, 98], 0.25)); gpz.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gpz; g.beginPath(); g.ellipse(qp.x, qp.y, rp, rp * 0.4, 0, 0, TAU); g.fill(); }
    for (var h2 = 0; h2 < 1500; h2++) { var Z = R(), X = R() * 2.2 - 1.1, q = proy(X, Z), hl = (3 + R() * 5) * q.s; g.strokeStyle = Lc(L, mix([70, 120, 50], [160, 190, 100], R()), 0.42); g.lineWidth = 0.8 * q.s; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x + (R() - 0.5) * 3, q.y - hl); g.stroke(); }
    var gf = g.createLinearGradient(0, NEAR_Y, 0, H); gf.addColorStop(0, Lc(L, [78, 120, 54])); gf.addColorStop(1, Lc(L, [40, 64, 34]));
    g.fillStyle = gf; g.fillRect(0, NEAR_Y, W, H - NEAR_Y);
    /* el balcón de la foto: barandilla de madera oscura y saúco en flor */
    g.fillStyle = Lc(L, [58, 40, 30]); g.fillRect(0, 786, W, 7); for (var vb = 0; vb < W; vb += 14) { g.fillStyle = Lc(L, vb % 28 ? [64, 44, 32] : [52, 36, 26]); g.fillRect(vb, 792, 12, 30); }
    g.fillStyle = Lc(L, [86, 62, 44], 0.6); g.fillRect(0, 786, W, 1.5);
    for (var bu = 0; bu < 34; bu++) { var ux = R() * W, uy = 820 + R() * 26, ur = 8 + R() * 10; g.fillStyle = Lc(L, mix([30, 66, 34], [62, 108, 52], R()), 0.95); g.beginPath(); g.ellipse(ux, uy, ur, ur * 0.7, R(), 0, TAU); g.fill(); }
    for (var fl = 0; fl < 14; fl++) { var fx = R() * W, fy = 818 + R() * 20; for (var fp = 0; fp < 9; fp++) { g.fillStyle = Lc(L, [244, 240, 222], 0.9); g.beginPath(); g.arc(fx + (R() - 0.5) * 10, fy + (R() - 0.5) * 6, 1.2, 0, TAU); g.fill(); } }
    grano(g, R, 9000, 0.05);
    /* velo de la app: arriba y abajo, para que el cristal y las cifras se lean igual que en el resto */
    var vt = g.createLinearGradient(0, 0, 0, 220); vt.addColorStop(0, "rgba(4,6,10,.5)"); vt.addColorStop(1, "rgba(4,6,10,0)"); g.fillStyle = vt; g.fillRect(0, 0, W, 220);
    var vb = g.createLinearGradient(0, 740, 0, H); vb.addColorStop(0, "rgba(4,6,10,0)"); vb.addColorStop(1, "rgba(4,6,10,.72)"); g.fillStyle = vb; g.fillRect(0, 740, W, H - 740);
    var vg = g.createRadialGradient(W / 2, H * 0.48, H * 0.32, W / 2, H * 0.48, H * 0.78); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(4,6,10,.3)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    _fondos[key] = c; return c;
  }

  /* ---------- árboles: una rama por mes ---------- */
  /* ---------- árboles: el tamaño es el dinero; el aspecto, cómo va ---------- */
  var HMAX = 140;
  /* semilla mezclada: rng(n) y rng(n+1) dan primeros números casi iguales; esto los separa */
  function rs(a, b) { var x = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x632be5ab, 0xc2b2ae35); x ^= x >>> 13; x = Math.imul(x, 0x27d4eb2d); return rng(((x ^ (x >>> 15)) >>> 0) || 1); }
  var ESC_T = 1;
  /* altura ∝ √valor; el tope es «automático» (el mayor valor de la historia) o el importe que se fije en ajustes */
  /* 2.6.2: la altura sigue el baremo de Ajustes › El patio. Cada escalón ocupa su franja de altura
     (brote hasta 32 %, arbusto hasta 55 %, árbol hasta 80 %, árbol grande hasta 100 %) y dentro de ella crece con lo que vale.
     Techo: la altura máxima si está puesta; si no, la inversión más grande (y nunca menos de 1,5 × «Árbol hasta»). */
  var ALT_F = [0.12, 0.32, 0.55, 0.8, 1];
  function fraccionAltura(v, vmax) {
    var t = Hs.AJ.tam, techo = Hs.AJ.tope > 0 ? Hs.AJ.tope : Math.max(vmax || 0, t[2] * 1.5), c = [0, t[0], t[1], t[2], Math.max(techo, t[2] + 1)];
    v = Math.max(0, v || 0); if (v >= c[4]) return 1;
    for (var i = 0; i < 4; i++) if (v < c[i + 1]) return ALT_F[i] + (ALT_F[i + 1] - ALT_F[i]) * Math.sqrt((v - c[i]) / (c[i + 1] - c[i]));
    return 1;
  }
  function alturaArbol(v, vmax) { return Math.max(12, HMAX * ESC_T * fraccionAltura(v, vmax)); }
  /* hojas por nivel: color, densidad, parte que amarillea y su color */
  var HOJA = {
    "5": { c: [40, 120, 50], d: 1.3 }, "4": { c: [46, 126, 52], d: 1.2 }, "3": { c: [54, 134, 54], d: 1.1 }, "2": { c: [68, 144, 58], d: 1 }, "1": { c: [96, 158, 66], d: 0.9 },
    "-1": { c: [100, 152, 62], d: 0.85, am: 0.2, ca: [216, 192, 80] }, "-2": { c: [168, 164, 70], d: 0.72, am: 0.5, ca: [222, 160, 62] },
    "-3": { c: [212, 142, 62], d: 0.55, am: 0.45, ca: [176, 100, 50] }, "-4": { c: [164, 108, 60], d: 0.32, am: 0.3, ca: [128, 90, 62] }, "-5": { c: [150, 112, 74], d: 0 }
  };
  var FRUTOS = { "2": 2, "3": 5, "4": 8, "5": 12 }, FLORES = { "4": 7, "5": 16 };
  var SECA = [150, 112, 74], CORTEZA = [104, 76, 56], CORTEZA_L = [150, 116, 86], GRIS = [130, 124, 116];
  /* forma por tamaño: dónde empiezan las ramas, cuánto se abren y con qué ángulo */
  var FORMA = [{ lim: 0.05, ab: 0.5, ang: 0.95 }, { lim: 0.1, ab: 0.8, ang: 1.28 }, { lim: 0.3, ab: 0.6, ang: 1.05 }, { lim: 0.36, ab: 0.64, ang: 1.0 }];
  function geomArbol(p, k, vmax, g, gNueva, secoT) {
    var st = Hs.estado(p, k); if (st.fase === "nada") return null;
    var R0 = rng(p.semilla * 131 + 7);
    var vmaxPos = 1; for (var i = p.s; i <= k; i++) vmaxPos = Math.max(vmaxPos, p.v[i] || 0);
    if (st.fase === "tocon") return { tocon: true, st: st, w: 8 + 22 * Math.sqrt(vmaxPos / vmax), H: 14 };
    var tam = Hs.tamano(st.v, vmax), Fm = FORMA[tam], nv = st.nivel, Hj = HOJA[nv];
    var Ht = alturaArbol(st.v, vmax) * g, n = k - p.s + 1;
    if (st.fase === "semilla") {
      var hs = 9 * g, hv = [[-3, -hs + 0.5, -0.6], [3, -hs, 0.6]].map(function (q) { return { x: q[0], y: q[1], rx: 3.4, ry: 1.7, rot: q[2], c: [96, 162, 66], seca: false }; });
      return { frutos: [], arriba: hs + 6, lateral: 12, st: st, H: hs, wB: 0.7, bend: 0, ramas: [], masas: [], hojas: hv, flores: [], nudos: [], raices: [], ancho: 9, muerto: false, fase: "semilla", prof: 0, tam: 0, nivel: 1, corteza: CORTEZA, oro: false };
    }
    var bend = (R0() - 0.5) * Ht * 0.06, wB = tam === 0 ? 0.8 + Ht / 36 : tam === 1 ? 1.4 + Ht / 18 : 2 + Ht / 19;
    var ramas = [], hojas = [], flores = [], nudos = [], masas = [], frutos = [], ancho = 8;
    var secaFr = st.seca * secoT, muerto = st.muerto && secoT > 0.5;
    /* qué ramas se quedan sin hojas: primero las de fuera y arriba (orden fijo por rama) */
    var orden = []; for (var j = 0; j < n; j++) { var Rj = rs(p.semilla, 977000 + j); orden.push([j, Rj() * 0.55 + (j / Math.max(1, n - 1)) * 0.45]); }
    orden.sort(function (a, b) { return b[1] - a[1]; });
    var secas = {}; orden.forEach(function (o, i) { if (i < Math.round(n * secaFr)) secas[o[0]] = 1; });
    var caida = nv < 0 ? (-nv - 1) * 0.07 : 0, escH = 0.72 + 0.4 * Math.min(1, Ht / HMAX), dens = st.fase === "semilla" ? 0 : Hj.d;
    for (var jj = 0; jj < n; jj++) {
      var m = p.s + jj, Rb = rs(p.semilla, 977000 + jj), f = (jj + 0.5) / n, h0 = Fm.lim + (0.94 - Fm.lim) * f;
      var y = -Ht * h0, x = bend * Math.sin(Math.PI * h0);
      if (Hs.estado(p, m).sinFoto) { nudos.push([x, y]); continue; }
      var lado = jj % 2 ? 1 : -1, ang = lado * (Fm.ang - 0.55 * f + (Rb() - 0.5) * 0.3) + lado * caida;
      var L = (4 + Ht * Fm.ab * Math.sqrt(Math.max(0, p.v[m] || 0) / vmaxPos)) * (1 - 0.5 * f) * (0.85 + Rb() * 0.3);
      if (m === k) L *= gNueva;
      if (L < 1) continue;
      var seca = !!secas[jj] || muerto, ex = x + Math.sin(ang) * L, ey = y - Math.cos(ang) * L;
      var tw = ang - lado * 0.5, tl = L * 0.45, tx0 = x + Math.sin(ang) * L * 0.55, ty0 = y - Math.cos(ang) * L * 0.55;
      ramas.push({ x0: x, y0: y, x1: ex, y1: ey, cx: x + Math.sin(ang * 0.6) * L * 0.5, cy: y - Math.cos(ang * 0.6) * L * 0.5 - L * 0.06, w: Math.max(0.5, wB * (1 - f) * 0.62), seca: seca,
        tw: [tx0, ty0, tx0 + Math.sin(tw) * tl, ty0 - Math.cos(tw) * tl] });
      ancho = Math.max(ancho, Math.abs(ex) + 8);
      /* hojas: el color lo pone el nivel; el mes solo aclara u oscurece un poco */
      var luz = p.r[m] == null ? 1 : p.r[m] >= 0.03 ? 1.08 : p.r[m] <= -0.03 ? 0.9 : 1;
      var nh = seca ? 0 : Math.round(Math.min(20, (3 + L * 0.3) * dens));
      for (var h = 0; h < nh; h++) {
        var u = 0.45 + Rb() * 0.62, onTw = Rb() < 0.35, bx, by, rr = ramas[ramas.length - 1];
        if (onTw) { bx = lerp(rr.tw[0], rr.tw[2], u); by = lerp(rr.tw[1], rr.tw[3], u); }
        else { bx = lerp(x, ex, u); by = lerp(y, ey, u) - Math.sin(u * Math.PI) * L * 0.06; }
        var col = Hj.am && Rb() < Hj.am ? Hj.ca : Hj.c, sz = (2.6 + Rb() * 2.6) * escH, var_ = (0.86 + Rb() * 0.26) * luz;
        hojas.push({ x: bx + (Rb() - 0.5) * 6, y: by + (Rb() - 0.5) * 5 + caida * 6, rx: sz, ry: sz * (0.5 + Rb() * 0.2), rot: Rb() * TAU, c: [col[0] * var_, col[1] * var_, col[2] * var_], seca: nv <= -3 });
      }
      if (nh > 2 && nv > -3) masas.push({ x: lerp(x, ex, 0.74), y: lerp(y, ey, 0.74) - L * 0.04, r: 3 + L * 0.3 * Math.min(1.2, dens), c: Hj.c });
    }
    /* copa: hojas arriba del todo */
    var top = -Ht * 0.96;
    var Ra = rs(p.semilla, 31);
    if (dens > 0 && !muerto) for (var a = 0; a < Math.round((6 + Ht / 18) * dens); a++) { var s2 = (2.8 + Ra() * 2.8) * escH, cc = Hj.am && Ra() < Hj.am ? Hj.ca : Hj.c; hojas.push({ x: bend * 0.3 + (Ra() - 0.5) * Ht * 0.22, y: top + (Ra() - 0.3) * Ht * 0.12, rx: s2, ry: s2 * 0.55, rot: Ra() * TAU, c: cc, seca: nv <= -3 }); }
    /* frutos y flores: solo en beneficio, más cuanto más gana */
    var vivas = ramas.filter(function (r) { return !r.seca; }), nf = st.fase === "semilla" ? 0 : FRUTOS[nv] || 0, nfl = st.fase === "semilla" ? 0 : FLORES[nv] || 0;
    var Rf = rs(p.semilla, 53), Rl = rs(p.semilla, 71);
    for (var fr = 0; fr < nf && vivas.length; fr++) { var rb = vivas[Math.floor(Rf() * vivas.length)], uf = 0.5 + Rf() * 0.5; frutos.push({ x: lerp(rb.x0, rb.x1, uf), y: lerp(rb.y0, rb.y1, uf) + 3, r: (1.7 + Rf() * 0.8) * Math.max(0.8, escH) }); }
    for (var fl = 0; fl < nfl && vivas.length; fl++) { var rl = vivas[Math.floor(Rl() * vivas.length)], ul = 0.6 + Rl() * 0.5; flores.push({ x: lerp(rl.x0, rl.x1, ul) + (Rl() - 0.5) * 6, y: lerp(rl.y0, rl.y1, ul) + (Rl() - 0.5) * 5, r: 1.5 + Rl() * 0.9 }); }
    var corteza = nv === -5 ? GRIS : nv === -4 ? mix(CORTEZA, GRIS, 0.45) : CORTEZA;
    var arriba = Ht, lateral = ancho;
    hojas.forEach(function (h) { arriba = Math.max(arriba, -h.y + h.rx + 2); lateral = Math.max(lateral, Math.abs(h.x) + h.rx + 2); });
    masas.forEach(function (q) { arriba = Math.max(arriba, -q.y + q.r); lateral = Math.max(lateral, Math.abs(q.x) + q.r); });
    ramas.forEach(function (r) { arriba = Math.max(arriba, -r.y1 + 2, -r.tw[3] + 2); lateral = Math.max(lateral, Math.abs(r.x1) + 2, Math.abs(r.tw[2]) + 2); });
    return { frutos: frutos, arriba: arriba, lateral: lateral, st: st, H: Ht, wB: wB, bend: bend, ramas: ramas, masas: masas, hojas: hojas, flores: flores, nudos: nudos, raices: [], ancho: ancho, muerto: muerto, fase: st.fase, prof: 0, tam: tam, nivel: nv, corteza: corteza, oro: nv === 5 };
  }
  function pintarArbol(g, A, L, cons) {
    var muerto = A.muerto, tronco = A.corteza || CORTEZA;
    g.lineCap = "round";
    /* sombra en el suelo */
    var sh = g.createRadialGradient(0, 1, 0, 0, 1, A.ancho * 0.9); sh.addColorStop(0, "rgba(30,20,10,.28)"); sh.addColorStop(1, "rgba(30,20,10,0)");
    g.fillStyle = sh; g.beginPath(); g.ellipse(0, 1, A.ancho * 0.9, 4, 0, 0, TAU); g.fill();
    if (A.fase === "semilla") {
      /* recién plantada: montón de tierra con la semilla */
      g.fillStyle = Lc(L, [120, 88, 60]); g.beginPath(); g.ellipse(0, 0, 7, 3, 0, Math.PI, TAU); g.fill();
      g.fillStyle = Lc(L, [170, 130, 80]); g.beginPath(); g.ellipse(0, -1.5, 2.6, 1.8, 0.3, 0, TAU); g.fill();
    }
    var Ht = A.H, wB = A.wB, b = A.bend;
    g.beginPath(); g.moveTo(-wB, 0);
    g.quadraticCurveTo(-wB * 0.8 + b * 0.5, -Ht * 0.5, -0.5 + b * 0.3, -Ht); g.lineTo(0.5 + b * 0.3, -Ht);
    g.quadraticCurveTo(wB * 0.8 + b * 0.5, -Ht * 0.5, wB, 0); g.closePath();
    g.fillStyle = Lc(L, A.tam === 0 ? [96, 132, 64] : tronco); g.fill();
    if (A.tam > 0) {
      g.save(); g.clip(); var solx = (L.sol || [-1, 0])[0]; g.fillStyle = Lc(L, muerto ? [160, 154, 146] : CORTEZA_L, 0.6); g.fillRect(solx < 0 ? -wB : wB * 0.25, -Ht, wB * 0.75, Ht);
      g.fillStyle = "rgba(20,14,10,.28)"; g.fillRect(solx < 0 ? wB * 0.3 : -wB, -Ht, wB * 0.7, Ht);
      g.strokeStyle = Lc(L, [60, 44, 32], 0.4); g.lineWidth = 0.6; for (var s = 0; s < Ht; s += 7) { g.beginPath(); g.moveTo(-wB * 0.4, -s); g.lineTo(wB * 0.2, -s - 4); g.stroke(); }
      g.restore();
    }
    A.nudos.forEach(function (n) { g.fillStyle = Lc(L, [56, 40, 30]); g.beginPath(); g.ellipse(n[0], n[1], 1.6, 2.4, 0, 0, TAU); g.fill(); });
    A.ramas.forEach(function (r) {
      g.strokeStyle = Lc(L, A.tam === 0 ? [96, 132, 64] : r.seca ? mix(tronco, GRIS, 0.5) : tronco); g.lineWidth = r.w;
      g.beginPath(); g.moveTo(r.x0, r.y0); g.quadraticCurveTo(r.cx, r.cy, r.x1, r.y1); g.stroke();
      g.lineWidth = Math.max(0.4, r.w * 0.55); g.beginPath(); g.moveTo(r.tw[0], r.tw[1]); g.lineTo(r.tw[2], r.tw[3]); g.stroke();
    });
    var so = L.sol || [0, -1];
    A.masas.forEach(function (m, mi) { var ox = -so[0] * m.r * 0.18, oy = -so[1] * m.r * 0.15; g.fillStyle = Lc(L, mix(m.c, [14, 30, 16], 0.5), 0.92); for (var b = 0; b < 5; b++) { var a = b * 1.256 + mi, rr = m.r * (0.34 + ((b * 7 + mi) % 3) * 0.06); g.beginPath(); g.arc(m.x + ox + Math.cos(a) * m.r * 0.3, m.y + oy + Math.sin(a) * m.r * 0.22, rr, 0, TAU); g.fill(); } });
    A.hojas.forEach(function (h) {
      var sol = L.sol || [0, -1], ccy = -A.H * 0.62, nx = h.x / Math.max(20, A.lateral || 40), ny = (h.y - ccy) / Math.max(20, A.H * 0.45), lit = Math.max(0.55, Math.min(1.18, 0.82 + 0.34 * (nx * sol[0] + ny * sol[1])));
      g.fillStyle = Lc(L, [h.c[0] * lit, h.c[1] * lit, h.c[2] * lit], 0.9);
      g.beginPath(); g.ellipse(h.x, h.y, h.rx, h.ry, h.rot, 0, TAU); g.fill();
      if (!h.seca && h.rx > 4 && lit > 0.95) { g.fillStyle = Lc(L, mix(h.c, [255, 250, 210], 0.35), 0.35); g.beginPath(); g.ellipse(h.x - h.rx * 0.25, h.y - h.ry * 0.3, h.rx * 0.5, h.ry * 0.45, h.rot, 0, TAU); g.fill(); }
    });
    /* flores (en flor y en plenitud) */
    A.flores.forEach(function (f) { g.fillStyle = Lc(L, [255, 238, 242], 0.95); g.beginPath(); g.arc(f.x, f.y, f.r, 0, TAU); g.fill(); g.fillStyle = Lc(L, [250, 200, 120]); g.beginPath(); g.arc(f.x, f.y, f.r * 0.35, 0, TAU); g.fill(); });
    /* frutos: rojos; dorados en plenitud */
    (A.frutos || []).forEach(function (f) { g.fillStyle = Lc(L, A.oro ? [236, 178, 52] : [214, 74, 52]); g.beginPath(); g.arc(f.x, f.y, f.r, 0, TAU); g.fill(); g.fillStyle = Lc(L, A.oro ? [255, 236, 170] : [255, 190, 160], 0.8); g.beginPath(); g.arc(f.x - f.r * 0.35, f.y - f.r * 0.35, f.r * 0.35, 0, TAU); g.fill(); });
  }
  function pintarTocon(g, A, L) {
    var w = A.w, h = A.H, solx = (L.sol || [-1, 0])[0];
    var sh = g.createRadialGradient(-solx * 6, 1, 0, -solx * 6, 1, w * 1.1); sh.addColorStop(0, "rgba(30,20,10,.3)"); sh.addColorStop(1, "rgba(30,20,10,0)"); g.fillStyle = sh; g.beginPath(); g.ellipse(-solx * 6, 1, w * 1.1, 4, 0, 0, TAU); g.fill();
    /* raíces: cuñas cortas que se hunden en la tierra */
    g.fillStyle = Lc(L, mix(CORTEZA, [40, 30, 22], 0.25));
    [[-1, 0.9], [1, 0.8], [-0.35, 1.1], [0.45, 1.0]].forEach(function (r) { g.beginPath(); g.moveTo(r[0] * w * 0.3, -h * 0.25); g.quadraticCurveTo(r[0] * w * 0.6, -1, r[0] * w * 0.5 * r[1] + r[0] * 6, 1.5); g.lineTo(r[0] * w * 0.3 - r[0] * 2, 1); g.closePath(); g.fill(); });
    /* tronco cortado */
    g.beginPath(); g.moveTo(-w / 2 - 1.5, 0); g.quadraticCurveTo(-w / 2 - 0.5, -h * 0.5, -w / 2, -h); g.lineTo(w / 2, -h + 1.5); g.quadraticCurveTo(w / 2 + 0.5, -h * 0.5, w / 2 + 1.5, 0); g.closePath();
    g.fillStyle = Lc(L, CORTEZA); g.fill();
    g.save(); g.clip(); g.fillStyle = Lc(L, CORTEZA_L, 0.55); g.fillRect(solx < 0 ? -w / 2 - 2 : w * 0.1, -h - 2, w * 0.4, h + 4); g.fillStyle = "rgba(20,14,10,.25)"; g.fillRect(solx < 0 ? w * 0.15 : -w / 2 - 2, -h - 2, w * 0.4, h + 4);
    g.strokeStyle = Lc(L, [60, 44, 32], 0.45); g.lineWidth = 0.6; for (var v = -w / 2 + 2; v < w / 2; v += 3) { g.beginPath(); g.moveTo(v, -h + 2); g.lineTo(v + 0.6, 0); g.stroke(); }
    g.restore();
    /* corte con anillos */
    g.fillStyle = Lc(L, [206, 170, 120]); g.beginPath(); g.ellipse(0, -h + 0.8, w / 2, 2.4, -0.04, 0, TAU); g.fill();
    g.strokeStyle = Lc(L, [150, 112, 76], 0.75); g.lineWidth = 0.5; for (var r = 1; r < 4; r++) { g.beginPath(); g.ellipse(0.4, -h + 0.8, w / 2 * r / 4, 2.4 * r / 4, -0.04, 0, TAU); g.stroke(); }
  }

  /* ---------- sonido: la misma tonalidad que la entrada actual ---------- */
  var _A = null, _audioOk = false;
  function audio() { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; if (!_A) { try { _A = new AC(); } catch (e) { return null; } } return _A; }
  function desbloquearAudio() { var A = audio(); if (A && A.state !== "running") A.resume().catch(function () {}); _audioOk = true; }
  function golpe(nombre) {
    var A = audio(); if (!A || A.state !== "running" || !_audioOk) return false;
    var t0 = A.currentTime + 0.02, bus = A.createGain(); bus.gain.value = 0.8; bus.connect(A.destination);
    function tono(f, t, vol, dur, tipo) { var o = A.createOscillator(), g = A.createGain(); o.type = tipo || "sine"; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05); }
    if (nombre === "junta") { tono(293.66, t0, 0.05, 0.8, "triangle"); tono(440, t0, 0.035, 0.8, "triangle"); }
    if (nombre === "carga") { var o = A.createOscillator(), g = A.createGain(); o.frequency.setValueAtTime(220, t0); o.frequency.exponentialRampToValueAtTime(880, t0 + 1.0); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.045, t0 + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.1); o.connect(g); g.connect(bus); o.start(t0); o.stop(t0 + 1.15); }
    if (nombre === "verde") { tono(587.33, t0, 0.06, 0.9); tono(146.83, t0, 0.08, 0.7); }
    if (nombre === "riego") { tono(440, t0, 0.03, 1.2); tono(659.26, t0 + 0.08, 0.025, 1.2); tono(146.83, t0, 0.06, 1.0); }
    if (nombre === "final") { [[587.33, 0], [739.99, 0.08], [880, 0.16], [1174.66, 0.3]].forEach(function (x, i) { tono(x[0], t0 + x[1], i === 3 ? 0.05 : 0.04, 1.8); }); tono(73.42, t0, 0.12, 1.6); }
    if (nombre === "semilla") { tono(880, t0, 0.04, 0.4); tono(1174.66, t0 + 0.12, 0.035, 0.6); }
    return true;
  }

  /* =========================================================================
     Motor
     ========================================================================= */
  function Motor(canvas, o) {
    this.cv = canvas; this.o = o || {}; this.esc = this.o.escala || 1;
    this.dpr = this.o.dpr || Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * this.esc * this.dpr); canvas.height = Math.round(H * this.esc * this.dpr);
    this.ctx = canvas.getContext("2d"); this.raf = 0; this.vivo = true; this.visible = true; this.enPantalla = true;
    this.preparar(this.o);
    var self = this;
    if (!this.o.estatico) {
      this._vis = function () { self.visible = !document.hidden; if (self.visible) self.bucle(); };
      document.addEventListener("visibilitychange", this._vis);
      if (window.IntersectionObserver) { this._io = new IntersectionObserver(function (e) { self.enPantalla = e[0].isIntersecting; if (self.enPantalla) self.bucle(); }, { threshold: 0.01 }); this._io.observe(canvas); }
    }
  }
  var P = Motor.prototype;
  P.preparar = function (o) {
    this.franja = o.franja || franjaAhora(); this.cerrojo = !!o.cerrojo; this.reducir = o.reducir != null ? !!o.reducir : reduceSistema(); this.corta = !!o.corta;
    this.mes = o.mes || "normal"; this.datos = datosMes(this.mes); this.esc_ = o.escenario || "normal";
    this.E = Hs.escenario(this.esc_);
    if (!this.E.pos.some(function (p) { return (p.ap[Hs.N - 1] || 0) > 0; })) { this.datos.pozo += this.datos.abono; this.datos.abono = 0; } /* sin inversiones que reciban, todo va al pozo */ this.pos = this.E.pos.map(function (p) { return Object.assign({}, p); }); this.k = Hs.N - 1; this.kPrev = this.k;
    this.T = tiempos(this.corta); this.t = 0; this.fase = "secuencia"; this.golpes = {}; this.parts = []; this.libres = []; this.gotas = []; this.hojasCaen = [];
    this.desbloqueo = this.cerrojo ? null : -1; this.resalte = null; this.cache = {}; this.ultimo = {}; this.eventos = []; this.rnd = rng(4321);
    this.vmax = 1; var self = this; this.pos.forEach(function (p) { p.v.forEach(function (v) { if (v) self.vmax = Math.max(self.vmax, v); }); });
    /* escala común de tamaño: con más de 10 inversiones vivas a la vez, todo un poco más pequeño (mínimo 60 %) */
    var vivMax = 0; for (var kk2 = 0; kk2 < Hs.N; kk2++) { var porF = {}; this.pos.forEach(function (p) { var f2 = Hs.estado(p, kk2).fase; if (f2 !== "nada" && f2 !== "tocon") porF[p.fam] = (porF[p.fam] || 0) + 1; }); var nv2 = 0; for (var fk in porF) nv2 += Math.min(MAX_BANCAL, porF[fk]); vivMax = Math.max(vivMax, nv2); }
    this.escT = Math.max(0.6, Math.min(1, Math.sqrt(10 / Math.max(1, vivMax)))); ESC_T = this.escT;
    this.colocar(); this.crearDial(); this.crearFlujos();
    var R = rng(55); this.motas = []; for (var m = 0; m < 30; m++) this.motas.push({ x: R() * W, y: 330 + R() * 180, f: R() * TAU, s: 0.6 + R() * 1.2, v: 4 + R() * 8 });
  };
  /* el patio por familias: un bancal por familia (la que más vale, delante); dentro, las grandes fuera y delante */
  var MAX_BANCAL = 4, XI = 0.08, XE = 0.97, CAND = []; for (var ci = 0; ci < 7; ci++) { CAND.push(-(0.2 + ci * 0.115)); CAND.push(0.2 + ci * 0.115); }
  P.colocar = function () {
    this.pozoX = POZO_E.x; this.cis = { x: POZO_E.x - POZO_E.rx, y: POZO_E.y - POZO_E.ry, w: POZO_E.rx * 2, h: POZO_E.ry * 2 };
    this.colocarMes(this.k);
  };
  P.posiciones = function (k) {
    if (!this._pos) this._pos = {}; if (this._pos[k] && this._pos[k].n === this.pos.length) return this._pos[k];
    ESC_T = this.escT || 1;
    var out = { n: this.pos.length, p: {}, bancales: [] }, grupos = {}, tocones = [];
    this.pos.forEach(function (p) { var st = Hs.estado(p, k); if (st.fase === "nada") return; if (st.fase === "tocon") { tocones.push(p); return; } (grupos[p.fam] = grupos[p.fam] || []).push(p); });
    tocones.forEach(function (p, i) { out.p[p.id] = { x: TOCONES.x + 18 + i * 38, y: TOCONES.y + TOCONES.h - 6, s: 0.6, zona: "tocones" }; });
    var fams = Object.keys(grupos).map(function (id) { var todas = grupos[id].sort(function (a, b) { return ((!!b.nueva && k === Hs.N - 1) - (!!a.nueva && k === Hs.N - 1)) || (b.v[k] || 0) - (a.v[k] || 0); }); /* la recién plantada, siempre a la vista */ return { id: id, l: todas.slice(0, MAX_BANCAL), ocultas: todas.slice(MAX_BANCAL), tot: todas.reduce(function (a, p) { return a + (p.v[k] || 0); }, 0) }; });
    fams.sort(function (a, b) { return b.tot - a.tot; });
    var total = fams.reduce(function (a, f) { return a + f.l.length; }, 0), porFila = total > 12 ? 6 : 4;
    fams.forEach(function (f) { f.filas = Math.ceil(f.l.length / porFila); });
    var filas = fams.reduce(function (a, f) { return a + f.filas; }, 0), hueco = 0.04, z0 = 0.02, z1 = 0.97;
    var dz = (z1 - z0 - hueco * Math.max(0, fams.length - 1)) / Math.max(1, filas), z = z0, nfila = 0, colocados = [], self = this;
    fams.forEach(function (f) {
      var za = z, zb = z + dz * f.filas;
      out.bancales.push({ id: f.id, z: [za, zb], mas: f.ocultas.length });
      f.ocultas.forEach(function (p) { var q = proy(0.55, (za + zb) / 2); out.p[p.id] = { x: q.x, y: q.y, s: lerp(1, 0.8, (za + zb) / 2), zona: f.id, X: 0.55, Z: (za + zb) / 2, oculta: true }; });
      for (var r = 0; r < f.filas; r++) {
        var lista = f.l.slice(r * porFila, (r + 1) * porFila), Zr = za + dz * (r + 0.42), fila = [];
        lista.forEach(function (p, i) {
          var hP = alturaArbol(p.v[k] || 0, self.vmax) * lerp(1, 0.8, Zr), wP = Math.max(10, hP * 0.45), mejor = null;
          CAND.forEach(function (X) {
            var q = proy(X, Zr), coste = Math.abs(Math.abs(X) - 0.62) * 0.15 + (X > 0 ? 0.01 : 0);
            colocados.forEach(function (c) {
              if (c.y <= q.y) return;
              var ov = Math.max(0, Math.min(q.x + wP, c.x + c.w) - Math.max(q.x - wP, c.x - c.w)) / (2 * wP), yt = q.y - 12;
              coste += ov * 0.6; if (Math.abs(q.x - c.x) < c.w * 0.9 && yt > c.y - c.h && yt < c.y - c.h * 0.15) coste += 3;
            });
            fila.forEach(function (c) { if (Math.abs(q.x - c.x) < (wP + c.w) * 0.95) coste += 6; });
            if (!mejor || coste < mejor.c) mejor = { c: coste, X: X, q: q };
          });
          var q = mejor.q, rec = { x: q.x, y: q.y, w: wP, h: hP }; fila.push(rec);
          out.p[p.id] = { x: q.x, y: q.y, s: lerp(1, 0.8, Zr), zona: f.id, X: mejor.X, Z: Zr };
        });
        colocados = colocados.concat(fila); nfila++;
      }
      z = zb + hueco;
    });
    this._pos[k] = out; return out;
  };
  P.colocarMes = function (k) {
    var P_ = this.posiciones(k), self = this;
    this.pos.forEach(function (p) { var q = P_.p[p.id]; p.oculta = !!(q && q.oculta); if (!q) return; p.bx = q.x; p.by = q.y; p.escFila = q.s; p.zona = q.zona; p.X = q.X; p.Z = q.Z; p.fila = 0; });
    this.pos.sort(function (a, b) { return (a.by || 0) - (b.by || 0); });
    this.bancales = P_.bancales; this.zonaRect = {};
    P_.bancales.forEach(function (b) { var za = b.z[0], zb = b.z[1]; self.zonaRect[b.id] = { mitades: [[-XE, -XI], [XI, XE]].map(function (xx) { return { a: proy(xx[0], zb), b: proy(xx[1], zb), c: proy(xx[1], za), d: proy(xx[0], za), xz: [xx[0], xx[1], za, zb] }; }) }; });
    this._bancKey = P_.bancales.map(function (b) { return b.id + b.z[0].toFixed(3) + b.z[1].toFixed(3); }).join("|");
    this.bancMas = {}; var selfB = this; P_.bancales.forEach(function (b) { selfB.bancMas[b.id] = b.mas; });
  };
  P.crearDial = function () {
    var R = rng(11), fams = this.cerrojo ? [["#8fe3ff", 40], ["#45c9c2", 25], ["#c2a184", 20], ["#e0aa2e", 15]] : this.E.familias.map(function (f) { return [f.col, 0]; });
    var self = this; if (!this.cerrojo) fams.forEach(function (f, i) { f[1] = self.E.peso[self.E.familias[i].id] || 0; });
    var tot = fams.reduce(function (a, f) { return a + f[1]; }, 0) || 1, bounds = [], acc = 0;
    fams.forEach(function (f) { bounds.push(acc); acc += f[1] / tot * 100; });
    this.dial = [];
    for (var i = 0; i < 120; i++) {
      var frac = i / 120 * 100, f = 0; bounds.forEach(function (b, j) { if (b <= frac + 1e-9) f = j; });
      var a = R() * TAU, d = 190 + R() * 290;
      this.dial.push({ th: (-90 + i * 3) * Math.PI / 180, dx: d * Math.cos(a), dy: d * Math.sin(a) * 1.3, del: R() * 0.3, col: fams[f][0], L: i % 10 === 0 ? 14 : 9, sp: 0.6 + R() * 0.8 });
    }
  };
  /* flujos líquidos bajo tierra: grosor proporcional al importe (mínimo y máximo) */
  /* el río: verde como el dinero; antes del patio sale el canal rojo del gasto y el ramal del pozo */
  P.crearFlujos = function () {
    var d = this.datos, T = this.T, F = [], maxA = Math.max(1, d.entra || 0, d.gasto || 0, Math.abs(d.pozo || 0));
    function ancho(a) { return a == null ? 0 : Math.max(1.6, 20 * Math.abs(a) / maxA); }
    var rojoMes = d.queda != null && d.queda < 0;
    F.push({ id: "verde", tr: new Trazo([[S.x, S.y], [206, 330], [186, 366], [202, 400], [196, 430]]), a: d.entra, col: VERDE, t0: T.verde, w: ancho(d.entra) });
    var rojo = new Trazo([[198, 428], [244, 434], [318, 446], [412, 452]]);
    F.push(d.gasto == null ? { id: "rojo", tr: rojo, a: null, col: ROJO, t0: T.rojo, w: 10, vacio: true } : { id: "rojo", tr: rojo, a: d.gasto, col: ROJO, t0: T.rojo, w: ancho(d.gasto) });
    if (!rojoMes) F.push({ id: "queda", tr: new Trazo([[196, 430], [195, 446], [E0.x, E0.y], [195, HZ], [195, (HZ + NEAR_Y) / 2], [195, NEAR_Y], [J2.x, J2.y]]), a: d.queda == null ? d.abono + d.pozo : d.queda, col: VERDE, t0: T.queda, w: ancho(d.queda == null ? d.abono + d.pozo : d.queda) });
    /* el ahorro va primero al fondo de seguridad; si está lleno, a la liquidez libre (el estanque) */
    var E_ = this.E, objF = E_.objetivoFijo > 0 ? E_.objetivoFijo : E_.gastoMedio * E_.mesesObjetivo, lleno = E_.destino ? E_.destino === "lago" : objF > 0 && E_.deposito[Hs.N - 2] >= objF;
    this.depLleno = lleno;
    if (d.pozo > 0) F.push({ id: "pozo", tr: lleno ? new Trazo([[J2.x, J2.y], [186, 736], [POZO_E.x + POZO_E.rx - 6, POZO_E.y]]) : new Trazo([[J2.x, J2.y], [214, 762], [270, 772], [DEP.x + 2, DEP.y + DEP.h - 8]]), a: d.pozo, col: POZO, t0: T.pozo, w: ancho(d.pozo) });
    if (d.pozo < 0) F.push({ id: "desdePozo", tr: new Trazo([[POZO_E.x - POZO_E.rx + 6, POZO_E.y - 4], [8, 700], [6, 560], [14, 470], [120, 440], [198, 428]]), a: -d.pozo, col: POZO, t0: T.pozo, w: ancho(-d.pozo) });
    var self = this;
    if (d.abono > 0) {
      var rec = this.pos.filter(function (p) { return (p.ap[self.k] || 0) > 0; }), totAp = rec.reduce(function (a, p) { return a + p.ap[self.k]; }, 0) || 1;
      rec.forEach(function (p) { F.push({ id: "abono", pid: p.id, tr: self.raizA(p), a: d.abono * p.ap[self.k] / totAp, col: ABONO, t0: T.abono, w: ancho(d.abono * p.ap[self.k] / totAp) }); });
    }
    F.forEach(function (f, i) { f.fase = i * 1.7; f.dur = T.crece * (f.id === "verde" ? 1 : f.id === "queda" ? (T.corta ? 1.3 : 1.6) : f.id === "desdePozo" ? 1.4 : 0.85); f.rate = f.a == null ? 0 : 160 * Math.abs(f.a) / maxA; f.acum = 0; f.wReal = f.w; });
    this.F = F; this.wGen = 7;
  };
  /* acequia: del río madre (centro del patio) hasta el árbol */
  P.raizA = function (p) {
    var Z = p.Z != null ? p.Z : 0.5, X = p.X != null ? p.X : 0, m = proy(0, Math.min(1, Z + 0.05)), q = proy(X * 0.5, Z + 0.015);
    return new Trazo([[m.x, m.y], [q.x, q.y], [p.bx, p.by + 2]]);
  };
  P.flujo = function (id) { for (var i = 0; i < this.F.length; i++) if (this.F[i].id === id) return this.F[i]; return null; };

  function reduceSistema() { try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } }
  /* ---------- reloj ---------- */
  P.arrancar = function () {
    if (this.reducir) { this.t = this.T.fin + 1; this.dibujar(); this.avisarFin(); return; }
    this.bucle();
  };
  P.bucle = function () {
    if (this.raf || !this.vivo || this.reducir || this.o.estatico) return;
    var self = this;
    var paso = function (now) {
      self.raf = 0; if (!self.vivo || !self.visible || self.enPantalla === false) return;
      self.raf = requestAnimationFrame(paso);
      /* en reposo (nadie toca desde hace 8 s y no pasa nada), el ambiente va a medio ritmo */
      if (self.enReposo(now) && (self._medio = !self._medio)) return;
      var dt = Math.max(0, Math.min(50, now - (self.tUlt || now))); self.tUlt = now;
      try { self.avanzar(dt); self.dibujar(); self._fallos = 0; }
      catch (e) { self._fallos = (self._fallos || 0) + 1; if (window.console) console.error("[patio]", e); if (self._fallos > 30) { cancelAnimationFrame(self.raf); self.raf = 0; } }
    };
    this.tUlt = performance.now(); this.raf = requestAnimationFrame(paso);
  };
  P.despertar = function () { this.ultimaAccion = performance.now(); if (!this.raf) this.bucle(); };
  P.enReposo = function (now) { return this.fase === "fin" && !this.repro && !this.plantando && !this.animMes && !this.eventos.length && now - (this.ultimaAccion || 0) > 8000; };
  P.avanzar = function (dt) {
    var T = this.T, antes = this.t, self = this;
    if (this.fase === "cerrojo") { this.tVida = (this.tVida || 0) + dt; this.actualizar(dt); return; }
    this.t += dt; var t = this.t;
    [["junta", T.dial, !T.corta], ["carga", T.carga, true], ["verde", T.splash, true], ["riego", T.savia, true], ["final", T.fin, true]].forEach(function (g) {
      if (g[2] && antes < g[1] && t >= g[1] && !self.golpes[g[0]]) { self.golpes[g[0]] = 1; if (self.o.alGolpe) self.o.alGolpe(g[0]); }
    });
    if (this.fase === "secuencia" && t >= T.fin) this.avisarFin();
    if (this.desbloqueo > 0 && this.fase === "fin" && this.cuentaIni == null) this.cuentaIni = t;
    this.actualizar(dt);
    if (this.cuentaIni != null && this.o.alCuenta && !this._cuentaHecha) { var c = E.out(prog(t, this.cuentaIni, 900)); this.o.alCuenta(Math.round(this.E.patrimonio * c)); if (c >= 1) this._cuentaHecha = true; }
    if (this.repro) this.pasoHistoria();
  };
  P.avisarFin = function () {
    if (this.cerrojo && this.desbloqueo == null) { this.fase = "cerrojo"; this.tVida = 0; if (this.o.alFase) this.o.alFase("cerrojo"); return; }
    this.fase = "fin"; if (this.cuentaIni == null) this.cuentaIni = this.t;
    if (this.reducir && this.o.alCuenta) this.o.alCuenta(this.E.patrimonio);
    if (this.o.alFase) this.o.alFase("fin");
  };
  P.saltar = function () {
    this.despertar(); if (this.fase !== "secuencia") return;
    this.t = Math.max(this.t, this.T.fin); this.golpes = { junta: 1, carga: 1, verde: 1, riego: 1, final: 1 }; this.parts = [];
    for (var i = 0; i < 80 && !this.reducir; i++) this.actualizar(16, true);
    this.avisarFin();
  };
  P.desbloquear = function () {
    this.despertar();
    if (this.desbloqueo != null && this.desbloqueo >= 0) return;
    this.desbloqueo = this.t; this.fase = "fin"; this.cuentaIni = this.t + (this.reducir ? 0 : 500);
    if (this.reducir && this.o.alCuenta) this.o.alCuenta(this.E.patrimonio);
    if (this.o.alFase) this.o.alFase("fin"); if (this.reducir) this.dibujar();
  };
  P.u = function () { if (!this.cerrojo) return 1; if (this.desbloqueo == null) return 0; return this.reducir ? 1 : E.inOut(prog(this.t, this.desbloqueo, 700)); };
  P.cabeza = function (f) { return this.reducir ? 1 : E.inOut(prog(this.t, f.t0, f.dur)); };
  P.ancho = function (f) { return lerp(this.wGen, f.wReal, this.u()); };
  P.enMesActual = function () { return this.k === Hs.N - 1; };

  /* ---------- recorrer el tiempo ---------- */
  P.irAMes = function (k, animar) {
    this.despertar();
    k = Math.max(0, Math.min(Hs.N - 1, k)); if (k === this.k && !animar) return;
    var prev = this.k, self0 = this; this.posAnt = {}; this.pos.forEach(function (p) { if (p.bx != null) self0.posAnt[p.id] = { x: p.bx, y: p.by, s: p.escFila, zona: p.zona }; });
    this.k = k; this.tMes = this.t; this.kPrev = prev; this.animMes = !!animar && !this.reducir; this.colocarMes(k);
    var self = this;
    if (this.animMes) {
      this.pos.forEach(function (p) {
        var st = Hs.estado(p, k), sp = Hs.estado(p, prev);
        if (k === p.s) self.eventos.push({ tipo: "semilla", p: p, t0: self.t });
        if (st.aporte > 0 && k > p.s) self.eventos.push({ tipo: "aporte", p: p, t0: self.t, a: st.aporte });
        if (st.retiro > 0 && st.fase !== "tocon") self.eventos.push({ tipo: "retiro", p: p, t0: self.t, a: st.retiro });
        if (st.fase === "tocon" && sp.fase !== "tocon") self.eventos.push({ tipo: p.traspasoA ? "traspaso" : "venta", p: p, t0: self.t, a: p.v[k - 1] });
        if (st.dividendo > 0) self.eventos.push({ tipo: "dividendo", p: p, t0: self.t, a: st.dividendo });
        if (st.maximo) self.eventos.push({ tipo: "maximo", p: p, t0: self.t });
        if ((st.seca || 0) > (sp.seca || 0) && st.fase !== "tocon") self.soltarHojas(p, 4 + Math.round(10 * ((st.seca || 0) - (sp.seca || 0))));
      });
    }
    if (this.o.alMes) this.o.alMes(k);
    if (this.reducir || !this.raf) this.dibujar();
  };
  P.reproducirHistoria = function (desde) {
    this.repro = { k: desde == null ? 0 : desde, t: this.t - 1000 }; this.irAMes(this.repro.k, false);
    /* con «reducir movimiento» no hay bucle de fotogramas: los meses pasan con un temporizador y sin animación */
    clearInterval(this._tH);
    if (this.reducir) { var self = this; this._tH = setInterval(function () { if (!self.repro || !self.vivo) { clearInterval(self._tH); return; } self.repro.t = -1e9; self.pasoHistoria(); }, 420); }
  };
  P.pararHistoria = function () { this.repro = null; clearInterval(this._tH); };
  P.pasoHistoria = function () {
    if (this.t - this.repro.t < 420) return;
    this.repro.t = this.t;
    if (this.repro.k >= Hs.N - 1) { this.repro = null; if (this.o.alFinHistoria) this.o.alFinHistoria(); return; }
    this.repro.k++; this.irAMes(this.repro.k, true);
  };
  P.soltarHojas = function (p, n) { var st = Hs.estado(p, this.k), hA = alturaArbol(st.v || 0, this.vmax) * (p.escFila || 1); for (var i = 0; i < n; i++) this.hojasCaen.push({ x: p.bx + (this.rnd() - 0.5) * hA * 0.6, y: p.by - hA * (0.35 + this.rnd() * 0.5), y0: p.by, vy: 14 + this.rnd() * 10, f: this.rnd() * TAU, vida: 0 }); };

  /* ---------- plantar una inversión nueva: una semilla ---------- */
  P.plantar = function () {
    if (this.plantando || this.pos.some(function (p) { return p.id === "oro"; })) return false;
    this.despertar(); if (this.repro) this.pararHistoria(); if (!this.enMesActual()) this.irAMes(Hs.N - 1, false);
    var x = proy(-0.4, 0.8).x;
    var N = Hs.N, v = [], c = [], ap = [], ret = [], idx = [], dd = [], r = [], maxi = [];
    for (var i = 0; i < N; i++) { var on = i === N - 1; v.push(on ? 10000 : null); c.push(on ? 10000 : null); ap.push(on ? 10000 : 0); ret.push(0); idx.push(on ? 1 : null); dd.push(on ? 0 : null); r.push(on ? 0 : null); maxi.push(false); }
    var p = { id: "oro", n: "Fondo de oro", cc: "ORO", fam: "alt", s: N - 1, e: N - 1, v: v, c: c, ap: ap, ret: ret, idx: idx, dd: dd, r: r, maxi: maxi, semilla: 77, bx: x, by: HZ + 60, fila: 0, escFila: 0.8, nueva: true };
    this.pos.push(p); this._pos = {}; var dq = this.posiciones(this.k).p[p.id]; this.pos.pop(); this._pos = {};
    p.bx = dq.x; p.by = dq.y; p.escFila = dq.s; p.X = dq.X; p.Z = dq.Z; p.zona = dq.zona;
    this.plantando = { t0: this.t, p: p, x: dq.x, dest: dq };
    if (this.o.alGolpe) this.o.alGolpe("semilla");
    return true;
  };

  /* ---------- simulación de partículas ---------- */
  P.actualizar = function (dt, rapido) {
    var s = dt / 1000, t = this.t, R = this.rnd, self = this, T = this.T, u = this.u();
    var actual = this.enMesActual(), reposo = t >= T.fin ? 0.3 : 1;
    if (actual) this.F.forEach(function (f) {
      if (f.vacio || t < f.t0) return;
      return; /* sin partículas: el agua se mueve sola */
      while (f.acum >= 1 && self.parts.length < 1200) { f.acum -= 1; self.parts.push({ f: f, s: 0, v: (60 + R() * 40) / f.tr.len, off: R() - 0.5, tam: 0.7 + R() * 0.9 }); }
      if (f.acum > 40) f.acum = 0;
    });
    /* lluvia: los intereses caen en el pozo */
    if (false && actual && this.datos.agua > 0 && t >= T.agua) {
      this.aguaAcum = (this.aguaAcum || 0) + (t > T.fin ? 2 : 9) * s;
      while (this.aguaAcum >= 1) { this.aguaAcum -= 1; this.gotas.push({ x: POZO_E.x + 22 + R() * 30, y: 396 + R() * 10, vy: 150, yf: POZO_E.y - 6 + R() * 12, vida: 0 }); }
    }
    for (var i = this.parts.length - 1; i >= 0; i--) { var p = this.parts[i]; p.s = Math.min(this.cabeza(p.f), p.s + p.v * s); if (p.s >= 0.999 || !actual) this.parts.splice(i, 1); }
    for (var g = this.gotas.length - 1; g >= 0; g--) { var go = this.gotas[g]; go.vida += s; go.y += go.vy * s; if (go.y >= go.yf) { if (!go.charco) { go.charco = go.vida; go.y = go.yf; go.vy = 0; } if (go.vida - go.charco > 0.5) this.gotas.splice(g, 1); } }
    for (var j = this.libres.length - 1; j >= 0; j--) { var l = this.libres[j]; l.vida += s; l.vy += 300 * s; l.x += l.vx * s; l.y += l.vy * s; if (l.vida > l.max) this.libres.splice(j, 1); }
    if (t > T.secas && !rapido) {
      this.pos.forEach(function (p) {
        var st = Hs.estado(p, self.k); if (!st.seca || u < 1 || st.fase === "tocon" || p.oculta) return;
        var ritmo = t < T.secas + 1000 ? 5 : 0.3;
        if (R() < ritmo * s * st.seca) self.soltarHojas(p, 1);
      });
    }
    for (var h = this.hojasCaen.length - 1; h >= 0; h--) { var hj = this.hojasCaen[h]; hj.vida += s; hj.y = Math.min(hj.y0 - 1, hj.y + hj.vy * s); hj.x += Math.sin(hj.vida * 2.2 + hj.f) * 6 * s; if (hj.vida > 5) this.hojasCaen.splice(h, 1); }
    if (this.eventos.length) this.eventos = this.eventos.filter(function (e) { return self.t - e.t0 < 1400; });
    if (this.plantando && this.t - this.plantando.t0 > 2800) {
      var np = this.plantando.p, self1 = this; this.posAnt = {}; this.pos.forEach(function (q) { if (q.bx != null) self1.posAnt[q.id] = { x: q.bx, y: q.by, s: q.escFila, zona: q.zona }; }); this.pos.push(np); this._pos = {}; this.colocarMes(this.k); this.tMes = this.t; this.animMes = !this.reducir; this.plantando = null; this.cache = {};
      if (this.o.alPlantado) this.o.alPlantado(np);
    }
  };

  /* ---------- dibujo ---------- */
  P.dibujar = function () {
    var ctx = this.ctx, k = this.esc * this.dpr, t = this.t, u = this.u(), L = LUZ[this.franja]; ESC_T = this.escT || 1;
    var tv = ((this.fase === "cerrojo" ? this.tVida || 0 : 0) + t) / 1000; this.tv = tv; this.L = L;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.o.fondo) { ctx.clearRect(0, 0, this.cv.width, this.cv.height); var clave = this.franja; if (clave !== this._clave) { var fc = this.o.fondo; fc.width = this.cv.width; fc.height = this.cv.height; fc.getContext("2d").drawImage(pintarFondo(this.franja, k), 0, 0); this._clave = clave; } }
    else ctx.drawImage(pintarFondo(this.franja, k), 0, 0);
    ctx.setTransform(k, 0, 0, k, 0, 0); this._rehechos = 0;
    this.dibujarNubes(ctx, L);
    this.dibujarZonas(ctx, L, u);
    this.dibujarCisterna(ctx, L, u);
    this.dibujarFlujos(ctx, L, u);
    this.dibujarTarjetaDep(ctx);
    this.dibujarEventos(ctx, L);
    this.dibujarArboles(ctx, L, u);
    this.dibujarBandeja(ctx, L, u);
    (this._carteles || []).forEach(function (c) { ctx.save(); ctx.globalAlpha = c[5]; cartelZona(ctx, c[0], c[1], c[2], c[3], c[4]); ctx.restore(); }); this._carteles = [];
    this.dibujarPlantando(ctx, L);
    this.dibujarLibres(ctx, L);
    this.dibujarCarga(ctx, u);
    this.dibujarEtiquetas(ctx, u);
    this.dibujarLeyenda(ctx, u);
  };
  P.dibujarNubes = function (ctx, L) {
    /* bruma al pie de la cascada */
    if (!this.reducir) { var tvb = this.tv; for (var mb = 0; mb < 4; mb++) { var ph = (((tvb * 0.25 + mb / 4) % 1) + 1) % 1, rb = 6 + ph * 16; var gb = ctx.createRadialGradient(195, 296 - ph * 6, 0, 195, 296 - ph * 6, rb); gb.addColorStop(0, "rgba(255,255,255," + (0.28 * (1 - ph)).toFixed(3) + ")"); gb.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = gb; ctx.fillRect(195 - rb, 296 - ph * 6 - rb, rb * 2, rb * 2); }
      ctx.save(); ctx.strokeStyle = "rgba(255,255,255," + (0.28 + 0.1 * Math.sin(tvb * 1.3)).toFixed(3) + ")"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(195, 238); ctx.lineTo(195.6, 294); ctx.stroke(); ctx.restore(); }
    var tv = this.reducir ? 0 : this.tv, fr = this.franja, kk = this.esc * this.dpr;
    [[60, 168, 0.95, 0], [280, 206, 0.75, 1], [170, 96, 0.6, 2], [360, 128, 0.5, 2]].forEach(function (n, i) {
      var sp = nube(fr, n[3], kk), x = ((n[0] + tv * (2.4 + i * 1.2)) % (W + 200)) - 100, s = n[2];
      ctx.drawImage(sp, x - 100 * s, n[1] - 56 * s, 200 * s, 80 * s);
    });
  };
  /* bancales por familia: tierra con surcos, seto alrededor y una cinta de flores del color de la familia delante */
  P.pintarZonasFijas = function (ctx, L) {
    var self = this, tierra = [134, 98, 64], fams = {}; this.E.familias.forEach(function (f) { fams[f.id] = f; });
    (this.bancales || []).forEach(function (bc) {
      var fc = fams[bc.id] ? hex(fams[bc.id].col) : [200, 200, 200];
      self.zonaRect[bc.id].mitades.forEach(function (r, mi) {
        var z = r.xz;
        ctx.beginPath(); ctx.moveTo(r.a.x, r.a.y); ctx.lineTo(r.b.x, r.b.y); ctx.lineTo(r.c.x, r.c.y); ctx.lineTo(r.d.x, r.d.y); ctx.closePath();
        ctx.fillStyle = Lc(L, mix(tierra, fc, 0.08), 0.88); ctx.fill();
        ctx.save(); ctx.clip();
        var nf = Math.max(3, Math.round((z[3] - z[2]) * 22));
        for (var f = 0; f <= nf; f++) { var Zf = lerp(z[2], z[3], f / nf), q1 = proy(z[0], Zf), q2 = proy(z[1], Zf); ctx.strokeStyle = Lc(L, mix(tierra, [50, 34, 22], 0.45), 0.6); ctx.lineWidth = 2 * q1.s; ctx.beginPath(); ctx.moveTo(q1.x, q1.y); ctx.lineTo(q2.x, q2.y); ctx.stroke(); ctx.strokeStyle = Lc(L, mix(tierra, [255, 230, 190], 0.25), 0.45); ctx.lineWidth = 0.8 * q1.s; ctx.beginPath(); ctx.moveTo(q1.x, q1.y - 1.6 * q1.s); ctx.lineTo(q2.x, q2.y - 1.6 * q1.s); ctx.stroke(); }
        ctx.restore();
        var esq = [r.a, r.b, r.c, r.d, r.a];
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        for (var e = 0; e < 4; e++) { var p0 = esq[e], p1 = esq[e + 1], hsE = (p0.s + p1.s) / 2; ctx.strokeStyle = Lc(L, [30, 64, 34]); ctx.lineWidth = 5.4 * hsE; ctx.beginPath(); ctx.moveTo(p0.x, p0.y + 0.8 * hsE); ctx.lineTo(p1.x, p1.y + 0.8 * hsE); ctx.stroke(); }
        for (var e2 = 0; e2 < 4; e2++) { var q0 = esq[e2], q1 = esq[e2 + 1], n = Math.max(4, Math.round(Math.hypot(q1.x - q0.x, q1.y - q0.y) / 3.2)); for (var hh = 0; hh <= n; hh++) { var ff = hh / n, hx = lerp(q0.x, q1.x, ff), hy = lerp(q0.y, q1.y, ff), hs = lerp(q0.s, q1.s, ff), j1 = ((hh * 37) % 11) / 11, rr = (1.5 + j1 * 1.3) * hs; ctx.fillStyle = Lc(L, mix([44, 88, 44], [70, 120, 56], j1)); ctx.beginPath(); ctx.arc(hx + (j1 - 0.5) * 1.2, hy - rr * 0.5, rr, 0, TAU); ctx.fill(); if (j1 > 0.55) { ctx.fillStyle = Lc(L, [128, 176, 86], 0.6); ctx.beginPath(); ctx.arc(hx - rr * 0.3, hy - rr * 0.95, rr * 0.4, 0, TAU); ctx.fill(); } } }
        /* la cinta de la familia: flores de su color en el seto de delante */
        var c0 = r.d, c1 = r.c, nfl = Math.round(Math.hypot(c1.x - c0.x, c1.y - c0.y) / 7);
        for (var q = 0; q <= nfl; q++) { var fq = q / nfl, fx = lerp(c0.x, c1.x, fq), fy = lerp(c0.y, c1.y, fq) - 2.2 * c0.s, fr = (1.5 + (q % 3) * 0.3) * c0.s; ctx.fillStyle = Lc(L, fc); ctx.beginPath(); ctx.arc(fx, fy, fr, 0, TAU); ctx.fill(); ctx.fillStyle = Lc(L, mix(fc, [255, 255, 255], 0.5), 0.9); ctx.beginPath(); ctx.arc(fx - fr * 0.3, fy - fr * 0.3, fr * 0.4, 0, TAU); ctx.fill(); }
        if (z[2] > 0.6) { ctx.fillStyle = Lc(L, mix(hex(LUZ[self.franja].cielo[2]), [255, 255, 255], 0.2), 0.12); ctx.beginPath(); ctx.moveTo(r.a.x, r.a.y); ctx.lineTo(r.b.x, r.b.y); ctx.lineTo(r.c.x, r.c.y); ctx.lineTo(r.d.x, r.d.y); ctx.closePath(); ctx.fill(); }
      });
    });
    var top = proy(0, 1.0);
    ctx.lineCap = "round"; ctx.strokeStyle = Lc(L, [70, 58, 40], 0.9); ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(E0.x, E0.y); ctx.lineTo(top.x, top.y); ctx.lineTo(J2.x, J2.y); ctx.stroke();
    ctx.strokeStyle = Lc(L, [52, 46, 34], 0.9); ctx.lineWidth = 8; ctx.stroke();
    ctx.fillStyle = Lc(L, [120, 100, 70], 0.5); ctx.beginPath(); ctx.ellipse(TOCONES.x + TOCONES.w / 2, TOCONES.y + TOCONES.h - 6, TOCONES.w / 2, 10, 0, 0, TAU); ctx.fill();
  };
  P.dibujarZonas = function (ctx, L, u) {
    var a = (this.reducir || this.corta ? 1 : E.out(prog(this.t, this.T.arboles - 400, 700))); if (a <= 0.01) return;
    var kk = this.esc * this.dpr, key = this.franja + "|" + kk + "|" + this._bancKey;
    if (!this._zc || this._zcKey !== key) { var c = document.createElement("canvas"); c.width = Math.round(W * kk); c.height = Math.round(H * kk); var g = c.getContext("2d"); g.setTransform(kk, 0, 0, kk, 0, 0); this.pintarZonasFijas(g, L); this._zc = c; this._zcKey = key; }
    ctx.save(); ctx.globalAlpha = a; ctx.drawImage(this._zc, 0, 0, W, H);
    if (this.resalte && this.resalte.tipo === "zona" && this.zonaRect[this.resalte.id]) { ctx.strokeStyle = "rgba(255,255,255," + (0.6 + 0.3 * Math.sin(this.tv * 4)).toFixed(2) + ")"; ctx.lineWidth = 2.5; this.zonaRect[this.resalte.id].mitades.forEach(function (r) { ctx.beginPath(); ctx.moveTo(r.a.x, r.a.y); ctx.lineTo(r.b.x, r.b.y); ctx.lineTo(r.c.x, r.c.y); ctx.lineTo(r.d.x, r.d.y); ctx.closePath(); ctx.stroke(); }); }
    var selfZ = this;
    (this.bancales || []).forEach(function (b) {
      if (!b.mas) return; var q = proy(0.93, b.z[0] + 0.035), txt = "+" + b.mas + " más";
      ctx.font = "600 7.6px 'Geist Mono', ui-monospace, monospace"; if ("letterSpacing" in ctx) ctx.letterSpacing = "0.4px";
      var w = ctx.measureText(txt).width + 12; ctx.fillStyle = "rgba(14,18,24,.72)"; ctx.beginPath(); ctx.roundRect(q.x - w, q.y - 13, w, 13, 6.5); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 0.8; ctx.stroke(); ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.fillText(txt, q.x - w / 2, q.y - 4); if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    });

    ctx.restore();
  };
  function cartelZona(ctx, x, y, txt, a, on) {
    ctx.save(); ctx.globalAlpha *= a; ctx.font = "600 7.2px 'Geist Mono', ui-monospace, monospace"; if ("letterSpacing" in ctx) ctx.letterSpacing = "0.9px";
    var w = ctx.measureText(txt).width + 12;
    ctx.fillStyle = on ? "rgba(255,248,228,.98)" : "rgba(246,236,210,.94)"; ctx.strokeStyle = "rgba(90,62,36,.9)"; ctx.lineWidth = on ? 1.6 : 1;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - 6, w, 12, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#3b2a1c"; ctx.textAlign = "center"; ctx.fillText(txt, x, y + 2.5); if ("letterSpacing" in ctx) ctx.letterSpacing = "0px"; ctx.restore();
  }
  /* el fondo de seguridad: un depósito que se llena hasta 6 meses de gasto */
  P.dibujarDeposito = function (ctx, L, u, a) {
    var E_ = this.E, k = this.k, obj = E_.objetivoFijo > 0 ? E_.objetivoFijo : E_.gastoMedio * E_.mesesObjetivo, actual = this.enMesActual(), fp = this.flujo("pozo");
    var v1 = E_.deposito[k], v0 = k > 0 ? E_.deposito[k - 1] : v1, f = actual && fp && !this.depLleno && !this.reducir ? E.inOut(prog(this.t, fp.t0 + fp.dur, this.T.corta ? 350 : 900)) : 1;
    if (this.animMes && !this.reducir) f = E.inOut(prog(this.t, this.tMes, 500));
    var conObj = obj > 0, val = lerp(v0, v1, f), nivel = conObj ? cl(val / obj) : (val > 0 ? 0.5 : 0), d = DEP, tv = this.tv, MO = E_.mesesObjetivo || 6;
    ctx.save(); ctx.globalAlpha = a;
    /* tubo de rebose al estanque */
    var gsd = ctx.createRadialGradient(d.x + d.w / 2 + 8, d.y + d.h + 2, 0, d.x + d.w / 2 + 8, d.y + d.h + 2, d.w); gsd.addColorStop(0, "rgba(20,24,16,.35)"); gsd.addColorStop(1, "rgba(20,24,16,0)"); ctx.fillStyle = gsd; ctx.beginPath(); ctx.ellipse(d.x + d.w / 2 + 8, d.y + d.h + 2, d.w, 6, 0, 0, TAU); ctx.fill();
    /* cuerpo */
    var g = ctx.createLinearGradient(d.x, 0, d.x + d.w, 0); g.addColorStop(0, Lc(L, [150, 156, 168])); g.addColorStop(0.5, Lc(L, [214, 220, 230])); g.addColorStop(1, Lc(L, [130, 136, 148]));
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(d.x, d.y, d.w, d.h, 6); ctx.fill();
    ctx.fillStyle = Lc(L, [190, 196, 206]); ctx.beginPath(); ctx.ellipse(d.x + d.w / 2, d.y, d.w / 2, 4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = Lc(L, [110, 116, 126]); for (var rv = 0; rv < 2; rv++) for (var rx2 = 0; rx2 < 6; rx2++) { ctx.beginPath(); ctx.arc(d.x + 3 + rx2 * (d.w - 6) / 5, d.y + 4 + rv * (d.h - 8), 0.8, 0, TAU); ctx.fill(); }
    /* mirilla con el agua: el dinero de seguridad */
    var wx = d.x + 9, wy = d.y + 8, ww = d.w - 18, wh = d.h - 14;
    ctx.fillStyle = "rgba(20,30,40,.75)"; ctx.beginPath(); ctx.roundRect(wx, wy, ww, wh, 4); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.roundRect(wx, wy, ww, wh, 4); ctx.clip();
    var top = wy + wh * (1 - nivel), lg = ctx.createLinearGradient(0, top, 0, wy + wh); lg.addColorStop(0, "rgba(90,230,255,.95)"); lg.addColorStop(1, "rgba(20,130,200,.95)");
    ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(wx, top); for (var xx = wx; xx <= wx + ww; xx += 3) ctx.lineTo(xx, top + Math.sin(xx * 0.5 + tv * 3) * (this.reducir ? 0 : 0.8)); ctx.lineTo(wx + ww, wy + wh); ctx.lineTo(wx, wy + wh); ctx.fill();
    ctx.restore();
    /* marcas: un mes de gasto cada una */
    ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1; ctx.font = "600 6px 'Geist Mono', ui-monospace, monospace"; ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.textAlign = "right";
    for (var m = 1; conObj && m <= MO; m++) { var y = wy + wh * (1 - m / MO); ctx.beginPath(); ctx.moveTo(wx + ww - 5, y); ctx.lineTo(wx + ww, y); ctx.stroke(); if (m === MO || m === Math.round(MO / 2)) ctx.fillText(String(m), wx - 2, y + 2); }
    ctx.restore();
    this._depTarjeta = { val: val, nivel: nivel, a: a, u: u };
    this.depVal = val;
  };
  P.dibujarTarjetaDep = function (ctx) {
    var q = this._depTarjeta; if (!q) return; this._depTarjeta = null;
    var E_ = this.E, d = DEP, val = q.val, nivel = q.nivel, u = q.u;
    ctx.save(); ctx.globalAlpha = q.a;
    if (u > 0.5) {
      var cy = d.y + 4, txt1 = "FONDO DE SEGURIDAD", txt2 = eur(val), txt3 = E_.sinFondo ? "elige tu cuenta" : E_.objetivoFijo > 0 ? Math.round(val / E_.objetivoFijo * 100) + " % de " + eur(E_.objetivoFijo).replace(",00 €", " €") : E_.gastoMedio > 0 ? (val / E_.gastoMedio).toFixed(1).replace(".", ",") + " de " + (E_.mesesObjetivo || 6) + " meses" : "apunta tu gasto";
      ctx.font = "600 6.8px 'Geist Mono', ui-monospace, monospace"; if ("letterSpacing" in ctx) ctx.letterSpacing = "0.8px"; var w1 = ctx.measureText(txt1).width; if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
      ctx.font = "600 11px 'Geist Mono', ui-monospace, monospace"; var w = Math.max(w1, ctx.measureText(txt2).width) + 14, cx = d.x - 6 - w;
      ctx.fillStyle = "rgba(12,16,22,.6)"; ctx.beginPath(); ctx.roundRect(cx, cy, w, 44, 9); ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.2)"; ctx.stroke();
      ctx.textAlign = "left"; ctx.font = "600 6.8px 'Geist Mono', ui-monospace, monospace"; if ("letterSpacing" in ctx) ctx.letterSpacing = "0.8px"; ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.fillText(txt1, cx + 7, cy + 11); if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
      ctx.font = "600 11px 'Geist Mono', ui-monospace, monospace"; ctx.fillStyle = "#fff"; ctx.fillText(txt2, cx + 7, cy + 25);
      ctx.font = "600 8px 'Geist Mono', ui-monospace, monospace"; ctx.fillStyle = nivel >= 1 ? "#b8ffd0" : "#bff0ff"; ctx.fillText(txt3, cx + 7, cy + 37);
    }
    ctx.restore();
    this.depVal = val;
  };
  /* el pozo: liquidez libre, el dinero parado que no es fondo de seguridad */
  P.dibujarCisterna = function (ctx, L, u) {
    var a = this.reducir || this.corta ? 1 : E.out(prog(this.t, this.T.arboles - 400, 700)); if (a <= 0.01) return;
    var p = POZO_E, tv = this.tv;
    this.dibujarDeposito(ctx, L, u, a);
    ctx.save(); ctx.globalAlpha = a;
    for (var s = 0; s < 22; s++) { var an = s / 22 * TAU; ctx.fillStyle = Lc(L, [158, 152, 140]); ctx.beginPath(); ctx.ellipse(p.x + Math.cos(an) * (p.rx + 2), p.y + Math.sin(an) * (p.ry + 2), 5, 3, 0, 0, TAU); ctx.fill(); }
    var cielo = LUZ[this.franja].cielo, g = ctx.createLinearGradient(0, p.y - p.ry, 0, p.y + p.ry); g.addColorStop(0, rgba(mix(hex(cielo[1]), [40, 170, 210], 0.5), 0.96)); g.addColorStop(1, rgba(mix(hex(cielo[0]), [10, 70, 110], 0.5), 0.96));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.clip();
    for (var i = 0; i < 6; i++) { var yy = p.y - p.ry + 4 + i * (p.ry * 2 - 6) / 6, xx = p.x - p.rx + ((noise1(i * 3.1 + tv * 0.3) * 1.4 - 0.2) * p.rx * 2); ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.fillRect(xx, yy, 14, 1); }
    if (LUZ[this.franja].astro[4]) { var lg = ctx.createRadialGradient(p.x + 20, p.y - 4, 0, p.x + 20, p.y - 4, 18); lg.addColorStop(0, "rgba(240,244,255,.55)"); lg.addColorStop(1, "rgba(240,244,255,0)"); ctx.fillStyle = lg; ctx.fillRect(p.x - p.rx, p.y - p.ry, p.rx * 2, p.ry * 2); }
    var fp = this.flujo("pozo") || this.flujo("desdePozo");
    if (fp && this.enMesActual() && !this.reducir && this.t > fp.t0 + fp.dur * 0.8) for (var o = 0; o < 3; o++) { var ph = ((tv * 0.7 + o / 3) % 1); ctx.strokeStyle = "rgba(255,255,255," + (0.6 * (1 - ph)).toFixed(2) + ")"; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(p.x + p.rx - 10, p.y, 3 + ph * 16, 1 + ph * 5, 0, 0, TAU); ctx.stroke(); }
    ctx.restore();
    if (u > 0.5) {
      ctx.textAlign = "center"; ctx.font = "600 7px 'Geist Mono', ui-monospace, monospace"; if ("letterSpacing" in ctx) ctx.letterSpacing = "1px";
      ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.fillText("LIQUIDEZ", p.x, p.y - 4); if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
      ctx.font = "600 10.5px 'Geist Mono', ui-monospace, monospace"; ctx.fillStyle = "#ffffff"; ctx.fillText(eur(this.E.parado - (this.depVal != null ? this.depVal : this.E.deposito[this.k])), p.x, p.y + 8);
      if (fp && this.enMesActual() && (fp.id === "desdePozo" || this.depLleno)) { ctx.globalAlpha = a * (this.reducir ? 1 : E.out(prog(this.t, fp.t0 + fp.dur * 0.6, 450))); ctx.font = "600 8.5px 'Geist Mono', ui-monospace, monospace"; ctx.fillStyle = this.datos.pozo >= 0 ? "#dffaff" : "#ffd6cc"; ctx.fillText((this.datos.pozo >= 0 ? "+" : "") + eur(this.datos.pozo) + " este mes", p.x, p.y + p.ry + 12); }
    }
    ctx.restore();
  };
  /* agua: orillas, caudal del color del flujo y brillos que corren */
  /* agua viva, de fondo: la luz del cauce cambia despacio a lo largo del río (bajando con el agua)
     y unos reflejos cortos corren a velocidades distintas, aparecen y se apagan como el sol en el agua */
  P.aguaViva = function (ctx, f, w, col, cab, tv) {
    var tr = f.tr, len = tr.len, red = this.reducir, noche = this.franja === "noche", claro = mix(col, [215, 240, 250], 0.45);
    var paso = 10, n = Math.max(2, Math.ceil(len * cab / paso)), fase = f.fase || 0;
    ctx.lineWidth = Math.max(1, w * 0.42); ctx.lineCap = "butt"; ctx.lineJoin = "round";
    for (var i = 0; i < n; i++) {
      var a0 = i * paso / len, a1 = Math.min(cab, (i + 1) * paso / len); if (a0 >= cab) break;
      var sm = (a0 + a1) / 2, luz = red ? 0.5 : 0.5 + 0.5 * noise1(sm * len * 0.018 - tv * 0.33 + fase) * 0.8 + 0.2 * noise1(sm * len * 0.05 - tv * 0.9 + fase * 3);
      ctx.strokeStyle = rgba(claro, 0.16 + 0.2 * cl(luz)); if (tr.dibujar(ctx, a0, a1)) ctx.stroke();
    }
    if (red) return;
    if (!f.reflejos) { var R = rng(977 + Math.round(fase * 100)), m = Math.max(4, Math.round(len / 11)); f.reflejos = []; for (var k = 0; k < m; k++) f.reflejos.push({ s: R(), v: 0.75 + R() * 0.55, off: (R() - 0.5) * 0.7, l: 3 + R() * 6, om: 0.6 + R() * 1.6, ph: R() * TAU, b: 0.5 + R() * 0.5 }); }
    var vel = 16 + Math.min(10, w * 0.6);
    ctx.lineCap = "round";
    for (var r = 0; r < f.reflejos.length; r++) {
      var g = f.reflejos[r], sp = (g.s + tv * vel * g.v / len) % 1; if (sp > cab - 0.01) continue;
      var vis = Math.sin(tv * g.om + g.ph); if (vis <= 0.15) continue;
      var a = (vis - 0.15) / 0.85 * g.b * (noche ? 0.22 : 0.32); if (a < 0.02) continue;
      var q0 = tr.en(sp), q1 = tr.en(Math.min(cab, sp + g.l / len)), ox = q0.nx * g.off * w, oy = q0.ny * g.off * w;
      ctx.strokeStyle = "rgba(255,255,255," + a.toFixed(3) + ")"; ctx.lineWidth = 0.7 + g.b * 0.7;
      ctx.beginPath(); ctx.moveTo(q0.x + ox, q0.y + oy); ctx.lineTo(q1.x + ox, q1.y + oy); ctx.stroke();
    }
  };
  P.dibujarFlujos = function (ctx, L, u) {
    if (!this.enMesActual()) return;
    var self = this, tv = this.tv;
    ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
    this.F.forEach(function (f) {
      var cab = self.cabeza(f); if (cab <= 0) return;
      var w = self.ancho(f), col = hex(f.col);
      if (f.vacio) { ctx.setLineDash([4, 5]); ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(255,255,255,.85)"; if (f.tr.dibujar(ctx, 0, cab * 0.4)) ctx.stroke(); ctx.setLineDash([]); return; }
      ctx.lineWidth = w + 8; ctx.strokeStyle = Lc(L, [70, 58, 40], 0.85); if (f.tr.dibujar(ctx, 0, cab)) ctx.stroke();
      ctx.lineWidth = w + 4; ctx.strokeStyle = Lc(L, [52, 46, 34], 0.9); if (f.tr.dibujar(ctx, 0, cab)) ctx.stroke();
      ctx.lineWidth = w + 1; ctx.strokeStyle = Lc(L, mix(col, [24, 44, 52], 0.32)); if (f.tr.dibujar(ctx, 0, cab)) ctx.stroke();
      self.aguaViva(ctx, f, w, col, cab, tv);
      if (cab < 1 && !self.reducir) { var q = f.tr.en(cab); ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.beginPath(); ctx.ellipse(q.x, q.y, w * 0.6 + 2, w * 0.3 + 1.5, 0, 0, TAU); ctx.fill(); }
    });
    if (!this.reducir) {
      ctx.globalCompositeOperation = "lighter";
      for (var i = 0; i < this.parts.length; i++) { var p = this.parts[i], f = p.f, w = this.ancho(f), q = f.tr.en(p.s), sz = (3 + w * 0.3) * p.tam; ctx.drawImage(sprite(f.col), q.x + q.nx * p.off * w * 0.6 - sz / 2, q.y + q.ny * p.off * w * 0.6 - sz / 2, sz, sz); }
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.restore();
  };
  /* sucesos al recorrer el tiempo: aportaciones, ventas, traspasos, dividendos, máximos */
  P.dibujarEventos = function (ctx, L) {
    var self = this, t = this.t;
    ctx.save(); ctx.lineCap = "round";
    this.eventos.forEach(function (e) {
      var f = prog(t, e.t0, 900), p = e.p, tr, col;
      if (e.tipo === "aporte") { tr = self.raizA(p); col = ABONO; }
      else if (e.tipo === "retiro" || e.tipo === "venta") { tr = new Trazo([[p.bx, p.by], [lerp(p.bx, POZO_E.x, 0.5), lerp(p.by, POZO_E.y, 0.5) - 20], [POZO_E.x + 20, POZO_E.y]]); col = POZO; }
      else if (e.tipo === "traspaso") { var d = self.pos.filter(function (x) { return x.id === p.traspasoA; })[0]; if (!d) return; tr = new Trazo([[p.bx, p.by], [(p.bx + d.bx) / 2, Math.min(p.by, d.by) - 30], [d.bx, d.by]]); col = ABONO; }
      else if (e.tipo === "dividendo") { for (var g = 0; g < 6; g++) { var gy = lerp(p.by - 120, p.by - 4, (f * 1.3 + g * 0.13) % 1); ctx.strokeStyle = "rgba(170,220,255,.8)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.bx - 14 + g * 5, gy); ctx.lineTo(p.bx - 15 + g * 5, gy - 5); ctx.stroke(); } return; }
      else if (e.tipo === "maximo") { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 1 - f; var sz = 30 + f * 40; var hM = alturaArbol((Hs.estado(p, self.k).v) || 0, self.vmax) * (p.escFila || 1); ctx.drawImage(sprite("#fff2c0"), p.bx - sz / 2, p.by - hM * 0.7 - sz / 2, sz, sz); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; return; }
      else return;
      var head = E.inOut(f), cola = Math.max(0, head - 0.35);
      ctx.lineWidth = 5; ctx.strokeStyle = Lc(L, [92, 74, 52], 0.6); if (tr.dibujar(ctx, 0, head)) ctx.stroke();
      ctx.lineWidth = 2.5; ctx.strokeStyle = rgba(hex(col), 0.95 * (1 - prog(t, e.t0 + 900, 400))); if (tr.dibujar(ctx, cola, head)) ctx.stroke();
      var q = tr.en(head); ctx.globalCompositeOperation = "lighter"; ctx.drawImage(sprite(col), q.x - 7, q.y - 7, 14, 14); ctx.globalCompositeOperation = "source-over";
    });
    ctx.restore();
  };
  /* árboles: caché por estado, viento como inclinación suave, savia = lo que pusiste */
  P.arbolCache = function (p, k, g, gN, secoT) {
    var L = this.L, kq = function (x, n) { return Math.round(x * n) / n; };
    g = kq(g, 16); gN = kq(gN, 6); secoT = kq(secoT, 6);
    var key = p.id + "|" + k + "|" + g + "|" + gN + "|" + secoT + "|" + this.franja;
    if (this.cache[key]) return (this.ultimo[p.id] = this.cache[key]);
    /* como mucho dos árboles repintados por fotograma: los demás esperan con su imagen anterior */
    if (this._rehechos >= 2 && this.ultimo[p.id] && !this.o.estatico) return this.ultimo[p.id];
    this._rehechos = (this._rehechos || 0) + 1;
    var A = geomArbol(p, k, this.vmax, g, gN, secoT); if (!A) return null;
    var kk = this.esc * this.dpr, wbox = A.tocon ? 60 : Math.ceil(A.lateral * 2 + 24), top = A.tocon ? 30 : Math.ceil(A.arriba + 16), bot = 80;
    var c = document.createElement("canvas"); c.width = Math.ceil(wbox * kk); c.height = Math.ceil((top + bot) * kk);
    var g2 = c.getContext("2d"); g2.setTransform(kk, 0, 0, kk, wbox / 2 * kk, top * kk);
    if (A.tocon) pintarTocon(g2, A, L); else pintarArbol(g2, A, L, false);
    var out = { c: c, ox: wbox / 2, oy: top, w: wbox, h: top + bot, A: A };
    var ks = Object.keys(this.cache); if (ks.length > 160) for (var ki = 0; ki < 40; ki++) delete this.cache[ks[ki]];
    this.cache[key] = out; this.ultimo[p.id] = out; return out;
  };
  P.dibujarArboles = function (ctx, L, u) {
    var self = this, t = this.t, T = this.T, tv = this.tv, actual = this.enMesActual();
    var viento = this.reducir ? 0 : (0.6 + 0.4 * noise1(tv * 0.35)) * (1 + Math.max(0, noise1(tv * 0.13 + 4) - 0.7) * 2.4);
    if (u < 0.99) {
      /* con cerrojo: brotes genéricos iguales, nada de tamaños reales */
      ctx.save(); ctx.globalAlpha = (1 - u) * (this.reducir || this.corta ? 1 : E.out(prog(t, T.arboles, 700)));
      [[-0.6, 0.8], [0.5, 0.8], [-0.5, 0.5], [0.55, 0.5], [-0.5, 0.18], [0.5, 0.18]].forEach(function (xz, i) { var q = proy(xz[0], xz[1]), x = q.x, y = q.y, k = q.s, sw = self.reducir ? 0 : Math.sin(tv * 1.2 + i) * 2; ctx.strokeStyle = Lc(L, [90, 140, 70]); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x, y - 12 * k, x + sw, y - 20 * k); ctx.stroke(); ctx.fillStyle = Lc(L, [100, 160, 80], 0.9); ctx.beginPath(); ctx.ellipse(x + sw - 4 * k, y - 20 * k, 4 * k, 2 * k, -0.5, 0, TAU); ctx.ellipse(x + sw + 4 * k, y - 21 * k, 4 * k, 2 * k, 0.5, 0, TAU); ctx.fill(); });
      ctx.restore();
    }
    if (u <= 0.01) return;
    this.cajas = []; var tags = [];
    var tr = this.animMes && !this.reducir ? E.inOut(prog(t, this.tMes, 600)) : 1;
    var sol = L.sol || [0, -1], fs = L.sombra || 0.4;
    ctx.save();
    this.pos.forEach(function (p, idx) {
      var st = Hs.estado(p, self.k); if (st.fase === "nada" || st.fase === "tocon" || p.bx == null || p.oculta) return;
      var gS = self.reducir || self.corta ? 1 : self.cerrojo && self.desbloqueo >= 0 ? E.out(prog(t, self.desbloqueo + 150 + idx * 90, 900)) : E.out(prog(t, T.arboles + idx * 90, 1100));
      if (gS <= 0.01) return;
      var hh = alturaArbol(st.v, self.vmax) * (p.escFila || 1) * gS, len = hh * fs * 0.9, w = Math.max(5 * gS, hh * 0.28);
      var cxs = p.bx - sol[0] * len * 0.55, cys = p.by + 1.5;
      var gsh = ctx.createRadialGradient(cxs, cys, 0, cxs, cys, Math.max(w, len * 0.6)); gsh.addColorStop(0, "rgba(20,24,16,.34)"); gsh.addColorStop(1, "rgba(20,24,16,0)");
      ctx.fillStyle = gsh; ctx.beginPath(); ctx.ellipse(cxs, cys, Math.max(w, len * 0.62), Math.max(3, w * 0.3), 0, 0, TAU); ctx.fill();
    });
    ctx.restore();
    var vivosL = this.pos.filter(function (p) { var s = Hs.estado(p, self.k).fase; return s !== "nada" && s !== "tocon" && !p.oculta; }), vivos = vivosL.length, conNombre = {};
    vivosL.slice().sort(function (a, b) { return (b.v[self.k] || 0) - (a.v[self.k] || 0); }).forEach(function (p, i) { if (vivos <= 12 || i < 8) conNombre[p.id] = 1; });
    this.pos.forEach(function (p, idx) {
      var st = Hs.estado(p, self.k); if (st.fase === "nada" || p.oculta) return;
      var ant = self.posAnt && self.posAnt[p.id], bx0 = p.bx, by0 = p.by, s0 = p.escFila;
      if (ant && tr < 1) { p.bx = lerp(ant.x, bx0, tr); p.by = lerp(ant.y, by0, tr) - Math.sin(tr * Math.PI) * (ant.zona !== p.zona ? 24 : 0); p.escFila = lerp(ant.s, s0, tr); }
      var g, gN = 1, secoT = 1;
      if (self.reducir) g = 1;
      else if (self.cerrojo && self.desbloqueo >= 0) g = E.back(prog(t, self.desbloqueo + 150 + idx * 90, 900));
      else if (self.corta) g = 1;
      else g = E.back(prog(t, T.arboles + idx * 90, 1100));
      if (!self.reducir && actual && !self.animMes) { gN = E.out(prog(t, T.rama + idx * (T.corta ? 25 : 60), T.corta ? 350 : 700)); secoT = E.inOut(prog(t, T.secas, T.corta ? 450 : 800)); }
      if (self.animMes && !self.reducir) { gN = E.out(prog(t, self.tMes, 360)); secoT = 1; }
      if (st.fase === "semilla" && self.animMes && self.k === p.s) g *= E.out(prog(t, self.tMes + 250, 400));
      if (g <= 0.01) { p.bx = bx0; p.by = by0; p.escFila = s0; return; }
      var C = self.arbolCache(p, self.k, Math.min(1, g), gN, secoT); if (!C) { p.bx = bx0; p.by = by0; p.escFila = s0; return; }
      var A = C.A, sway = self.reducir || A.tocon ? 0 : 0.035 * viento * (1.4 - Math.min(1, A.H / 200) + (p.vol ? 0.5 : 0)) * Math.sin(tv * (0.7 + (p.semilla % 7) * 0.06) + p.semilla);
      var esc = p.escFila || 1;
      ctx.save(); ctx.translate(p.bx, p.by); ctx.scale(esc, esc);
      if (g > 1) { ctx.scale(1, g); }
      ctx.transform(1, 0, sway, 1, 0, 0);
      ctx.drawImage(C.c, -C.ox, -C.oy, C.w, C.h);
      ctx.restore();
      if (self.resalte && self.resalte.tipo === "planta" && self.resalte.id === p.id) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.45 + 0.2 * Math.sin(tv * 4); var hz = (A.tocon ? 40 : A.ancho * 2.4); ctx.drawImage(sprite("#ffffff"), p.bx - hz / 2, p.by - (A.tocon ? 10 : A.H * 0.6) - hz / 2, hz, hz); ctx.restore(); }
      /* etiqueta con el nombre: clavada en el tronco; en los brotes y las semillas, en una estaca al lado */
      if (!A.tocon && g > 0.6 && conNombre[p.id]) {
        var estaca = A.tam === 0 || A.fase === "semilla", ht = Math.max(9, Math.min(22, A.H * 0.2)), sx = Math.max(0.85, esc);
        var txt = (p.et || p.n) + (st.sinFoto && p.sinActualizar && self.k === Hs.N - 1 ? " ?" : "");
        var aN = self.reducir || self.animMes || !actual ? 1 : self.cerrojo && self.desbloqueo >= 0 ? E.out(prog(t, self.desbloqueo + 900 + idx * 80, 500)) : self.corta ? E.out(prog(t, T.savia, 400)) : E.out(prog(t, T.savia + idx * 80, 500));
        if (aN > 0.01) tags.push({ x: estaca ? p.bx + Math.max(8, A.ancho * 0.7) * esc : p.bx + A.bend * 0.25 * esc, y: estaca ? p.by - 10 * esc : p.by - ht * esc, txt: txt, s: sx, estaca: estaca, pie: p.by, a: Math.min(cl((g - 0.6) / 0.3), aN) });
      }
      var hbox = A.tocon ? 30 : A.H + 10;
      self.cajas.push({ id: p.id, x: p.bx - Math.max(10, (A.tocon ? 16 : A.ancho)) * esc, y: p.by - hbox * esc, w: Math.max(20, (A.tocon ? 32 : A.ancho * 2)) * esc, h: hbox * esc + 16 });
      p.bx = bx0; p.by = by0; p.escFila = s0;
    });
    /* las etiquetas, encima: de delante a atrás, sin pisarse */
    tags.sort(function (a, b) { return b.pie - a.pie; });
    var puestas = [];
    ctx.save();
    tags.forEach(function (tg) {
      ctx.font = "600 " + (6.8 * tg.s).toFixed(2) + "px 'Geist Mono', ui-monospace, monospace"; if ("letterSpacing" in ctx) ctx.letterSpacing = "0.2px";
      tg.txt = recorta(ctx, tg.txt, 84 * tg.s);
      var w = ctx.measureText(tg.txt).width + 6 * tg.s, h = 10.5 * tg.s, y = tg.y;
      if (tg.estaca) tg.x += w / 2 - 3 * tg.s;
      for (var intento = 0; intento < 3; intento++) { var choca = puestas.some(function (r) { return tg.x - w / 2 < r.x + r.w + 2 && tg.x + w / 2 + 2 > r.x && y - h / 2 < r.y + r.h + 1 && y + h / 2 + 1 > r.y; }); if (!choca) break; y -= h + 2; }
      puestas.push({ x: tg.x - w / 2, y: y - h / 2, w: w, h: h });
      etiquetaTronco(ctx, tg.x, y, tg.txt, w, h, tg.s, tg.estaca, tg.a, L);
    });
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    ctx.restore();
    /* hojas que caen */
    ctx.save();
    this.hojasCaen.forEach(function (h) { var a = cl(1 - (h.vida - 3.5) / 1.5); ctx.fillStyle = Lc(L, [196, 140, 70], a * 0.9); ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(Math.sin(h.vida * 3 + h.f)); ctx.beginPath(); ctx.ellipse(0, 0, 3, 1.5, 0, 0, TAU); ctx.fill(); ctx.restore(); });
    ctx.restore();
  };
  /* un nombre que no cabe se corta con puntos suspensivos */
  function recorta(ctx, txt, maxW) { txt = String(txt); if (ctx.measureText(txt).width <= maxW) return txt; while (txt.length > 1 && ctx.measureText(txt + "…").width > maxW) txt = txt.slice(0, -1); return txt.replace(/\s+$/, "") + "…"; }
  /* etiqueta de vivero: tablilla clara con el nombre, clavada al tronco o atada a una estaca */
  function etiquetaTronco(ctx, x, y, txt, w, h, s, estaca, a, L) {
    ctx.globalAlpha = a;
    if (estaca) { var xe = x - w / 2 + 3 * s; ctx.strokeStyle = Lc(L, [120, 90, 58]); ctx.lineWidth = 1.3 * s; ctx.beginPath(); ctx.moveTo(xe, y); ctx.lineTo(xe, y + h / 2 + 9 * s); ctx.stroke(); }
    ctx.fillStyle = "rgba(20,14,8,.28)"; ctx.beginPath(); ctx.roundRect(x - w / 2 + 0.6, y - h / 2 + 1, w, h, 2.2 * s); ctx.fill();
    ctx.fillStyle = "rgba(246,236,210,.96)"; ctx.strokeStyle = "rgba(92,64,38,.85)"; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 2.2 * s); ctx.fill(); ctx.stroke();
    if (!estaca) { ctx.strokeStyle = "rgba(92,64,38,.55)"; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x - w / 2 - 2.5 * s, y - 1); ctx.lineTo(x - w / 2, y - 1); ctx.moveTo(x + w / 2, y - 1); ctx.lineTo(x + w / 2 + 2.5 * s, y - 1); ctx.stroke(); }
    ctx.fillStyle = "#3a2a1c"; ctx.textAlign = "center"; ctx.fillText(txt, x, y + 2.4 * s);
    ctx.globalAlpha = 1;
  }
  function etiquetaMini(ctx, x, y, txt) {
    ctx.font = "600 6.8px 'Geist Mono', ui-monospace, monospace"; if ("letterSpacing" in ctx) ctx.letterSpacing = "0.5px";
    var w = ctx.measureText(txt).width + 8; ctx.fillStyle = "rgba(14,18,24,.62)"; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 6, w, 11, 4); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.fillText(txt, x, y + 2); if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  }
  /* práctica y candidatas: macetas en el semillero; no cuentan */
  P.dibujarBandeja = function (ctx, L, u) {
    this.bandeja = null; return;
    var a = (this.reducir || this.corta ? 1 : E.out(prog(this.t, this.T.arboles, 600))) * u; if (a <= 0.01) return;
    var q = { x: 232, y: 372, s: 0.75 }, n = this.pos.some(function (p) { return p.id === "oro"; }) || this.plantando ? 2 : 3, s = q.s;
    this.bandeja = { x: q.x - 4, y: q.y - 10, w: 36 * s + 8, h: 14 };
    ctx.save(); ctx.globalAlpha = a;
    for (var i = 0; i < n; i++) {
      var x = q.x + i * 11 * s, y = q.y; ctx.fillStyle = Lc(L, [176, 98, 66]); ctx.beginPath(); ctx.moveTo(x - 4 * s, y - 6 * s); ctx.lineTo(x + 4 * s, y - 6 * s); ctx.lineTo(x + 3 * s, y); ctx.lineTo(x - 3 * s, y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = Lc(L, [90, 150, 70]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - 6 * s); ctx.lineTo(x, y - 12 * s); ctx.stroke();
      ctx.fillStyle = Lc(L, i === 2 ? [200, 180, 110] : [110, 170, 80]); ctx.beginPath(); ctx.ellipse(x - 2 * s, y - 12 * s, 2.4 * s, 1.2 * s, -0.5, 0, TAU); ctx.ellipse(x + 2 * s, y - 13 * s, 2.4 * s, 1.2 * s, 0.5, 0, TAU); ctx.fill();
    }

    ctx.restore();
  };
  /* semilla plantada: sale de la maceta, cae en el semillero, recibe 100 € del pozo y brota */
  P.dibujarPlantando = function (ctx, L) {
    var pl = this.plantando; if (!pl) return;
    var f = this.t - pl.t0, b = { x: POZO_E.x + 4, y: POZO_E.y + 2 }, x0 = b.x + 26, y0 = b.y - 4, dest = pl.dest || proy(-0.4, 0.8), x1 = dest.x, y1 = dest.y;
    pl.x = x1;
    ctx.save();
    if (f < 900) { var q = E.inOut(f / 900), x = lerp(x0, x1, q), y = lerp(y0, y1, q) - Math.sin(q * Math.PI) * 50; ctx.globalCompositeOperation = "lighter"; ctx.drawImage(sprite("#ffe9a8"), x - 9, y - 9, 18, 18); ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = Lc(L, [180, 136, 80]); ctx.beginPath(); ctx.ellipse(x, y, 3, 2.2, q * 6, 0, TAU); ctx.fill(); }
    else {
      var m = E.out(prog(f, 900, 300)); ctx.fillStyle = Lc(L, [120, 88, 60]); ctx.beginPath(); ctx.ellipse(x1, y1, 7 * m, 2.6 * m, 0, Math.PI, TAU); ctx.fill();
      var tr = new Trazo([[POZO_E.x + 30, POZO_E.y + 6], [lerp(POZO_E.x, x1, 0.5), lerp(POZO_E.y, y1, 0.5) + 12], [x1, y1]]);
      if (f > 1200) { var lq = E.inOut(prog(f, 1200, 900)); ctx.lineCap = "round"; ctx.strokeStyle = Lc(L, [92, 74, 52], 0.7); ctx.lineWidth = 4; if (tr.dibujar(ctx, 0, lq)) ctx.stroke(); ctx.strokeStyle = rgba(hex(POZO), 0.95); ctx.lineWidth = 2; if (tr.dibujar(ctx, Math.max(0, lq - 0.4), lq)) ctx.stroke(); var qq = tr.en(lq); ctx.globalCompositeOperation = "lighter"; ctx.drawImage(sprite(POZO), qq.x - 6, qq.y - 6, 12, 12); ctx.globalCompositeOperation = "source-over"; }
      if (f > 2200) { var s = E.back(prog(f, 2200, 500)); ctx.strokeStyle = Lc(L, [90, 150, 70]); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1, y1 - 11 * s); ctx.stroke(); ctx.fillStyle = Lc(L, [110, 175, 80]); ctx.beginPath(); ctx.ellipse(x1 - 3 * s, y1 - 11 * s, 3.4 * s, 1.5 * s, -0.5, 0, TAU); ctx.ellipse(x1 + 3 * s, y1 - 12 * s, 3.4 * s, 1.5 * s, 0.5, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
  };
  P.dibujarLibres = function (ctx, L) {
    var self = this, tv = this.tv;
    ctx.save();
    this.gotas.forEach(function (go) {
      if (go.charco) { var ph = (go.vida - go.charco) / 0.5; ctx.strokeStyle = "rgba(210,240,255," + (0.7 * (1 - ph)).toFixed(2) + ")"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(go.x, go.y, 1 + ph * 5, 0.6 + ph * 2, 0, 0, TAU); ctx.stroke(); return; }
      ctx.strokeStyle = "rgba(190,230,255,.8)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(go.x, go.y); ctx.lineTo(go.x - 1, go.y - 7); ctx.stroke();
    });
    ctx.globalCompositeOperation = "lighter";
    this.libres.forEach(function (l) { ctx.globalAlpha = 1 - l.vida / l.max; ctx.drawImage(sprite(VERDE), l.x - 3, l.y - 3, 6, 6); });
    ctx.globalAlpha = 1;
    if (false) {
      var noche = this.franja === "noche", ap = cl((this.t - this.T.arboles) / 1500);
      this.motas.forEach(function (mo) {
        var x = mo.x + Math.sin(tv * 0.3 * mo.s + mo.f) * 18, y = mo.y + Math.cos(tv * 0.2 * mo.s + mo.f * 2) * 12 - (noche ? 0 : (tv * mo.v) % 40);
        ctx.globalAlpha = (noche ? Math.max(0, Math.sin(tv * 1.4 * mo.s + mo.f)) : 0.3 + 0.2 * Math.sin(tv * 2 + mo.f)) * ap * (noche ? 0.9 : 0.6);
        var s = noche ? 7 : 3.2; ctx.drawImage(sprite(noche ? "#d6ff8c" : LUZ[self.franja].mote), x - s / 2, y - s / 2, s, s);
      });
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  };

  /* --- la entrada: dial actual → anillo de carga → gota de energía líquida --- */
  P.dibujarCarga = function (ctx, u) {
    var t = this.t, T = this.T, tv = this.tv, self = this, d = this.datos;
    if (this.reducir || t > T.splash + 900) return;
    ctx.save();
    var trans = T.corta ? 1 : prog(t, T.carga, 400);
    /* 1 · el dial de siempre se forma */
    if (!T.corta && trans < 1) {
      var kD = T.dial / 1500, rot = -160 * (1 - E.out(prog(t, 0, T.dial))) * Math.PI / 180;
      ctx.globalAlpha = 0.5 * cl(t / (600 * kD)) * (1 - trans); var gd = ctx.createRadialGradient(D.x, D.y, 20, D.x, D.y, 110); gd.addColorStop(0, "rgba(8,14,24,.9)"); gd.addColorStop(1, "rgba(8,14,24,0)"); ctx.fillStyle = gd; ctx.fillRect(D.x - 120, D.y - 120, 240, 240);
      ctx.globalCompositeOperation = "lighter";
      this.dial.forEach(function (p, i) {
        var d0 = p.del * 1000 * kD, df = 1100 * kD, pr = E.ins(prog(t, d0, df)) * 0.18 + E.out(prog(t, d0, df)) * 0.82;
        var th = p.th + rot, x = D.x + 74 * Math.cos(th) + p.dx * (1 - pr), y = D.y + 74 * Math.sin(th) + p.dy * (1 - pr);
        var L2 = t > 900 * kD + d0 ? lerp(3, p.L, cl((t - 900 * kD - d0) / (300 * kD))) : 3;
        ctx.globalAlpha = cl(prog(t, d0, 200 * kD)) * (1 - trans);
        ctx.save(); ctx.translate(x, y); ctx.rotate(th + Math.PI / 2); ctx.fillStyle = i % 30 === 0 ? "#ffffff" : p.col; ctx.fillRect(-1.1, -L2 / 2, 2.2, L2); ctx.restore();
      });
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    }
    /* 2 · se enchufa: anillo de carga que se llena, chispas en espiral y pulsos */
    var cf = prog(t, T.carga, T.cargaDur), colapso = E.ins(prog(t, T.colapso, 400));
    if (t >= T.carga && t < T.gota + 50) {
      var R = lerp(74, 14, colapso), barrido = E.inOut(cf);
      ctx.globalAlpha = 0.6 * (1 - colapso); ctx.fillStyle = "rgba(6,12,18,.7)"; ctx.beginPath(); ctx.arc(D.x, D.y, R + 22, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      ctx.lineCap = "round"; ctx.strokeStyle = "rgba(255,255,255,.14)"; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(D.x, D.y, R, 0, TAU); ctx.stroke();
      ctx.strokeStyle = VERDE; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(D.x, D.y, R, -Math.PI / 2, -Math.PI / 2 + TAU * barrido); ctx.stroke();
      ctx.globalCompositeOperation = "lighter";
      var ha = -Math.PI / 2 + TAU * barrido, hx = D.x + R * Math.cos(ha), hy = D.y + R * Math.sin(ha); ctx.drawImage(sprite(VERDE), hx - 14, hy - 14, 28, 28);
      var gl = (R * 2.6) * (0.9 + 0.1 * Math.sin(tv * 6)); ctx.globalAlpha = 0.35 + 0.4 * colapso; ctx.drawImage(sprite(VERDE), D.x - gl / 2, D.y - gl / 2, gl, gl); ctx.globalAlpha = 1;
      /* chispas: las marcas del dial giran hacia el centro */
      this.dial.forEach(function (p, i) { var ph = (cf * 1.6 * p.sp + i / 120) % 1, rr = R * (1 - ph) + 3, aa = p.th + ph * 4 + tv * 0.5; ctx.globalAlpha = (1 - ph) * (1 - colapso) * 0.9; ctx.drawImage(sprite(p.col), D.x + rr * Math.cos(aa) - 2, D.y + rr * Math.sin(aa) - 2, 4, 4); });
      /* pulsos que se expanden, como al enchufar un coche eléctrico */
      var kC = T.cargaDur / 1100; [T.carga, T.carga + 550 * kC].forEach(function (p0) { var q = prog(t, p0, 900 * kC); if (q > 0 && q < 1) { ctx.globalAlpha = (1 - q) * 0.6; ctx.strokeStyle = VERDE; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(D.x, D.y, R + q * 60, 0, TAU); ctx.stroke(); } });
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      if (colapso < 0.6) {
        ctx.globalAlpha = 1 - colapso / 0.6; ctx.textAlign = "center";
        ctx.font = "600 7.5px 'Geist Mono', ui-monospace, monospace"; if ("letterSpacing" in ctx) ctx.letterSpacing = "1.4px"; ctx.fillStyle = "rgba(255,255,255,.78)"; ctx.fillText(u > 0.5 ? "INGRESOS DEL MES" : "CARGANDO", D.x, D.y - 12); if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
        ctx.font = "600 17px 'Geist Mono', ui-monospace, monospace"; ctx.fillStyle = "#ffffff"; ctx.fillText(u > 0.5 ? eur(Math.round(d.entra * barrido / 100) * 100) : "· · ·", D.x, D.y + 8);
        ctx.globalAlpha = 1;
      }
    }
    /* 3 · la carga se condensa en una gota y cae a la tierra */
    if (t >= T.gota - 50 && t < T.splash) {
      var fg = E.ins(prog(t, T.gota, T.splash - T.gota)), gy = lerp(D.y, S.y - 6, fg), st = 1 + fg * 0.8;
      ctx.globalCompositeOperation = "lighter"; ctx.drawImage(sprite(VERDE), D.x - 18, gy - 18, 36, 36); ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "rgba(160,255,200,.95)"; ctx.beginPath(); ctx.ellipse(D.x, gy, 7 / Math.sqrt(st), 7 * st, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.beginPath(); ctx.ellipse(D.x - 2, gy - 2 * st, 2, 2.5 * st, 0, 0, TAU); ctx.fill();
    }
    /* salpicadura */
    if (t >= T.splash && t < T.splash + 900) {
      var fs = prog(t, T.splash, 900); ctx.globalCompositeOperation = "lighter";
      for (var i = 0; i < 9; i++) { var a = -Math.PI * (0.1 + 0.8 * i / 8), r = fs * 34, x = S.x + Math.cos(a) * r, y = S.y - 4 + Math.sin(a) * r * 0.9 + fs * fs * 30; ctx.globalAlpha = 1 - fs; ctx.drawImage(sprite(VERDE), x - 3, y - 3, 6, 6); }
      ctx.strokeStyle = VERDE; ctx.lineWidth = 1.5; ctx.globalAlpha = (1 - fs) * 0.8; ctx.beginPath(); ctx.ellipse(S.x, S.y, 6 + fs * 40, 2 + fs * 6, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    }
    ctx.restore();
  };
  /* --- etiquetas con importes (con cerrojo, ninguna cifra) --- */
  P.dibujarEtiquetas = function (ctx, u) {
    if (u < 0.05 || !this.enMesActual()) return;
    var d = this.datos, t = this.t, self = this, cis = this.cis; this._rectEt = {};
    var it = [
      ["verde", "INGRESOS", d.entra > 0 ? eur(d.entra) : "sin ingresos", VERDE, this.flujo("verde"), [184, 318, "r"]],
      ["rojo", "GASTOS", d.gasto == null ? "sin apuntar" : eur(d.gasto), d.gasto == null ? "#cccccc" : ROJO, this.flujo("rojo"), [376, 418, "r"]],
      ["abono", "INVERTIDO", d.abono > 0 ? eur(d.abono) : "nada este mes", ABONO, { t0: this.T.abono, dur: 400 }, [384, 470, "r"]],
      ["agua", "INTERESES", eur(d.agua), AGUA, { t0: this.T.agua, dur: 300 }, [376, 378, "r"]]
    ];
    ctx.save();
    it.forEach(function (x) {
      var f = x[4]; if (!f) return; var a = self.reducir ? 1 : E.out(prog(t, f.t0 + (f.dur || 300) * 0.5, 450)); a *= u; if (a <= 0.01) return;
      self._rectEt[x[0]] = etiqueta(ctx, x[5][0], x[5][1], x[1], x[2], x[3], a, x[5][2], self.resalte && self.resalte.tipo === x[0]);
    });
    ctx.restore();
  };
  function etiqueta(ctx, x, y, k, val, col, a, lado, on) {
    ctx.globalAlpha = a;
    ctx.font = "600 11.5px 'Geist Mono', ui-monospace, monospace"; var w1 = ctx.measureText(val).width;
    ctx.font = "600 7.2px 'Geist Mono', ui-monospace, monospace"; if ("letterSpacing" in ctx) ctx.letterSpacing = "1.1px"; var w2 = ctx.measureText(k).width;
    var w = Math.max(w1, w2 + 8) + 18, h = 32, x0 = lado === "r" ? x - w : x;
    ctx.beginPath(); ctx.roundRect(x0, y - h / 2, w, h, 10);
    ctx.fillStyle = on ? "rgba(255,255,255,.28)" : "rgba(12,16,22,.55)"; ctx.fill(); ctx.strokeStyle = on ? "rgba(255,255,255,.8)" : "rgba(255,255,255,.2)"; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x0 + 9, y - 6, 2.6, 0, TAU); ctx.fill();
    ctx.textAlign = "left"; ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.fillText(k, x0 + 15, y - 3.5);
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    ctx.font = "600 11.5px 'Geist Mono', ui-monospace, monospace"; ctx.fillStyle = "#fff"; ctx.fillText(val, x0 + 9, y + 10);
    ctx.globalAlpha = 1;
    return { x: x0, y: y - h / 2, w: w, h: h };
  }
  P.dibujarLeyenda = function (ctx, u) {
    var a = (this.reducir ? 1 : this.corta ? E.out(prog(this.t, this.T.splash, 350)) : E.out(prog(this.t, this.T.arboles, 700))) * u; if (a <= 0.01) return;
    var self = this, x = 16, y = 162;
    ctx.save(); ctx.globalAlpha = a; ctx.font = "600 7.5px 'Geist Mono', ui-monospace, monospace"; if ("letterSpacing" in ctx) ctx.letterSpacing = "0.5px"; ctx.textAlign = "left";
    var wTot = 0; this.E.familias.forEach(function (f) { wTot += ctx.measureText(f.c + " " + (self.E.peso[f.id] || 0).toFixed(1).replace(".", ",") + "→" + f.obj + " %").width + 18; });
    ctx.fillStyle = "rgba(12,16,22,.5)"; ctx.beginPath(); ctx.roundRect(x - 8, y - 11, wTot + 4, 16, 8); ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.14)"; ctx.lineWidth = 0.8; ctx.stroke();
    this.E.familias.forEach(function (f) {
      var txt = f.c + " " + (self.E.peso[f.id] || 0).toFixed(1).replace(".", ",") + "→" + f.obj + " %"; ctx.fillStyle = f.col; ctx.fillRect(x, y - 5, 5, 5);
      ctx.fillStyle = "rgba(255,255,255,.88)"; ctx.fillText(txt, x + 8, y); x += ctx.measureText(txt).width + 18;
    });
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px"; ctx.restore();
  };

  /* ---------- tocar ---------- */
  P.tocar = function (x, y) {
    this.despertar();
    if (this.u() < 1) return null;
    var c = this.cajas || [];
    for (var i = c.length - 1; i >= 0; i--) { var b = c[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return { tipo: "planta", id: b.id }; }
    if (this.enMesActual()) { var re = this._rectEt || {}; for (var tk in re) { var rr = re[tk]; if (rr && x >= rr.x - 4 && x <= rr.x + rr.w + 4 && y >= rr.y - 4 && y <= rr.y + rr.h + 4) return { tipo: tk }; } }
    if (x >= DEP.x - 130 && x <= DEP.x + DEP.w + 6 && y >= DEP.y - 8 && y <= DEP.y + DEP.h + 6) return { tipo: "deposito" };
    if (Math.pow((x - POZO_E.x) / (POZO_E.rx + 6), 2) + Math.pow((y - POZO_E.y) / (POZO_E.ry + 8), 2) <= 1) return { tipo: "pozo" };
    var bj = this.bandeja; if (bj && x >= bj.x - 6 && x <= bj.x + bj.w + 6 && y >= bj.y - 14 && y <= bj.y + 18) return { tipo: "rincon" };
    if (this.enMesActual()) {
      var mejor = null, md = 1e9, self = this;
      this.F.forEach(function (f) { var dd = f.tr.dist(x, y), lim = Math.max(20, self.ancho(f) / 2 + 10); if (dd < lim && dd < md) { md = dd; mejor = f.id === "desdePozo" ? "pozo" : f.id; } });
      if (mejor) return { tipo: mejor };
    }
    for (var id in this.zonaRect) { var ms = this.zonaRect[id].mitades; for (var mi = 0; mi < ms.length; mi++) { var r = ms[mi]; if (y <= r.d.y + 8 && y >= r.a.y - 4) { var f = (r.d.y - y) / Math.max(1, r.d.y - r.a.y), xl = lerp(r.d.x, r.a.x, f), xr = lerp(r.c.x, r.b.x, f); if (x >= xl && x <= xr) return { tipo: "zona", id: id }; } } }
    return null;
  };
  P.resaltar = function (h) { this.despertar(); this.resalte = h; if (this.reducir || !this.raf) this.dibujar(); };
  P.cambiarFranja = function (f) { this.despertar(); this.franja = f; this.cache = {}; if (this.reducir || !this.raf) this.dibujar(); };
  P.destruir = function () { this.vivo = false; clearInterval(this._tH); if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; if (this._vis) document.removeEventListener("visibilitychange", this._vis); if (this._io) this._io.disconnect(); };

  /* ---------- paneles con las cifras exactas ---------- */
  function panel(hit, mes, escenario, k, plantas) {
    if (!hit) return null;
    var d = datosMes(mes || "normal"), E_ = Hs.escenario(escenario || "normal"), N = Hs.N; k = k == null ? N - 1 : k;
    var M = Hs.mes(k), MO = E_.mesesObjetivo || 6, fijo = E_.objetivoFijo > 0, obj = fijo ? E_.objetivoFijo : E_.gastoMedio * MO, conObj = obj > 0, dep = E_.deposito[k], lleno = E_.destino ? E_.destino === "lago" : conObj && E_.deposito[N - 2] >= obj, mesAnt = Hs.mes(N - 2).n.replace(/^./, function (c) { return c.toUpperCase(); });
    if (!E_.pos.some(function (p) { return (p.ap[N - 1] || 0) > 0; })) { d.pozo += d.abono; d.abono = 0; }
    if (hit.tipo === "verde") return { k: "Ingresos del mes", t: eur(d.entra), filas: d.ingresos.map(function (i) { return { k: i[0], v: eur(i[1]) }; }), nota: "Lo que apuntaste en Ingresos." };
    if (hit.tipo === "rojo") return d.gasto == null ? { k: "Gastos del mes", t: "Sin apuntar", filas: [{ k: mesAnt, v: eur(d.gastoAnterior) }], nota: "Mientras no lo apuntes, no se calcula el ahorro del mes." }
      : { k: "Gastos del mes", t: eur(d.gasto), filas: [{ k: mesAnt, v: eur(d.gastoAnterior) }, { k: "Diferencia", v: eur(d.gasto - d.gastoAnterior) }], nota: "Un solo número al mes. No es un control de gastos." };
    if (hit.tipo === "queda") return { k: "Ahorro del mes", t: d.queda == null ? "—" : eur(d.queda), filas: [{ k: "Ingresos", v: eur(d.entra) }, { k: "Gastos", v: d.gasto == null ? "sin apuntar" : "−" + eur(d.gasto) }, { k: lleno ? "A liquidez" : "Al fondo de seguridad", v: eur(d.pozo) }, { k: "Invertido", v: eur(d.abono) }], nota: d.queda != null && d.queda < 0 ? "Gastaste más de lo que entró: la diferencia sale de la liquidez." : "" };
    if (hit.tipo === "abono") return { k: "Invertido este mes", t: eur(d.abono), filas: d.abono > 0 ? (function () { var rec = E_.pos.filter(function (p) { return (p.ap[N - 1] || 0) > 0 && Hs.estado(p, N - 1).fase !== "tocon"; }), sum = rec.reduce(function (a, p) { return a + p.ap[N - 1]; }, 0);
      /* las filas salen de las posiciones; si no cuadran con el total del mes (datos de prueba), una sola fila */
      return sum === d.abono ? rec.map(function (p) { return { k: p.n, v: eur(p.ap[N - 1]) }; }) : [{ k: "Aportaciones del mes", v: eur(d.abono) }]; })() : [{ k: "Este mes", v: "nada" }], nota: "Aportaciones del mes a tus inversiones." };
    if (hit.tipo === "agua") return { k: "Intereses del mes", t: eur(d.agua), filas: (d.intereses || []).map(function (i) { return { k: i[0], v: eur(i[1]) }; }), nota: "Los dividendos se ven en la inversión que los paga." };
    if (hit.tipo === "deposito" && E_.sinFondo) return { k: "Fondo de seguridad", t: "Sin elegir", filas: [{ k: "Liquidez", v: eur(E_.parado) }], nota: "Elige en Ajustes → El patio qué cuenta es tu fondo de seguridad. Mientras tanto, lo que sobra va al lago." };
    if (hit.tipo === "deposito") return { k: "Fondo de seguridad · " + M.c, t: eur(dep), filas: (conObj ? [{ k: fijo ? "Objetivo (a mano)" : "Objetivo: " + MO + " meses de gasto", v: eur(obj) }].concat(E_.gastoMedio > 0 ? [{ k: "Cubre", v: (dep / E_.gastoMedio).toFixed(1).replace(".", ",") + " meses de gasto" }] : []).concat([{ k: "Falta", v: dep >= obj ? "lleno" : eur(obj - dep) }]) : [{ k: "Objetivo", v: "apunta tu gasto" }]).concat([ { k: "Este mes", v: k === N - 1 ? (lleno ? "+0,00 €" : "+" + eur(Math.max(0, d.pozo))) : "+" + eur(dep - (k > 0 ? E_.deposito[k - 1] : dep)) }]), nota: conObj ? "El ahorro del mes va aquí antes que a nada. Al llegar a " + (fijo ? eur(obj) : MO + " meses de gasto") + ", lo que sobra pasa a la liquidez libre." : "Cuando apuntes tu gasto del mes, aquí verás cuántos meses cubre y cuánto falta." };
    if (hit.tipo === "pozo") return { k: "Liquidez · dinero parado", t: eur(E_.parado), filas: [{ k: "Libre", v: eur(E_.parado - dep) }, { k: "Fondo de seguridad", v: eur(dep) }].concat(E_.cuentas.map(function (c) { return { k: c[0], v: eur(c[1]) }; })), nota: "Saldo de tu última foto." };
    if (hit.tipo === "rincon") return { k: "Aparte · no cuentan", t: "Práctica y candidatas", filas: E_.rincon.map(function (r) { return { k: r[0], v: r[1] }; }), nota: "Una candidata pasa a inversión con la primera aportación." };
    if (hit.tipo === "zona") {
      var FZ = E_.familias.filter(function (z) { return z.id === hit.id; })[0], dentro = (plantas || E_.pos).filter(function (p) { return Hs.zona(p, k) === hit.id; });
      var totF = dentro.reduce(function (a, p) { return a + (p.v[k] || 0); }, 0);
      return { k: "Familia · " + M.c, t: FZ ? FZ.n : hit.id, filas: dentro.map(function (p) { return { k: p.n, v: eur(p.v[k]) }; }).concat([{ k: "Total", v: eur(totF) }]),
        nota: k === N - 1 && FZ ? "Pesa un " + (E_.peso[FZ.id] || 0).toFixed(1).replace(".", ",") + " % de tu patrimonio; tu objetivo es un " + FZ.obj + " %." : "" };
    }
    if (hit.tipo === "planta") {
      var p = (plantas || E_.pos).filter(function (x) { return x.id === hit.id; })[0]; if (!p) return null;
      var st = Hs.estado(p, k), fam = E_.familias.filter(function (f) { return f.id === p.fam; })[0];
      if (st.fase === "tocon") { var kv = st.vendida - 1; return { k: fam.n + " · " + (st.motivo === "traspaso" ? "traspasada" : "vendida"), t: p.n, planta: true, filas: [{ k: st.motivo === "traspaso" ? "Traspasada en" : "Vendida en", v: Hs.mes(st.vendida).c }, { k: "Valía", v: eur(p.v[kv]) }, { k: "Coste", v: eur(p.c[kv]) }, { k: "Resultado", v: (p.v[kv] - p.c[kv] >= 0 ? "+" : "") + eur(p.v[kv] - p.c[kv]), tono: p.v[kv] >= p.c[kv] ? "pos" : "neg" }],
        nota: st.motivo === "traspaso" ? "Un traspaso entre fondos conserva el coste. No tributa." : "" }; }
      var mer = st.v - st.c, ren = st.c > 0 ? mer / st.c * 100 : 0, lista = plantas || E_.pos, vmx = 1, totK = 0;
      lista.forEach(function (q) { q.v.forEach(function (v) { if (v) vmx = Math.max(vmx, v); }); var sq = Hs.estado(q, k); if (sq.fase !== "nada" && sq.fase !== "tocon") totK += q.v[k] || 0; });
      var NV = Hs.NIVELES[st.nivel], como = st.fase === "semilla" ? "Recién plantada" : NV.n + " · " + (st.nivel > 0 ? "beneficio " : "pérdida ") + Math.abs(st.nivel) + " de 5";
      var f = [{ k: "Cómo va", v: como, tono: st.fase === "semilla" ? null : st.nivel > 0 ? "pos" : "neg" }, { k: "Tamaño", v: Hs.TAM[Hs.tamano(st.v, vmx)] + " · " + (totK ? (st.v / totK * 100).toFixed(0) : "0") + " % de lo invertido" }, { k: "Vale", v: eur(st.v) }, { k: "Pusiste", v: eur(st.c) }, { k: "Del mercado", v: (mer >= 0 ? "+" : "") + eur(mer), tono: mer >= 0 ? "pos" : "neg" }, { k: "Rentabilidad sobre lo puesto", v: pct(ren), tono: ren >= 0 ? "pos" : "neg" },
        { k: "Ese mes (" + M.c + ")", v: st.sinFoto ? "sin dato" : pct((p.r[k] || 0) * 100), tono: (p.r[k] || 0) >= 0 ? "pos" : "neg" }, { k: "Desde su máximo", v: st.dd < 0.005 ? "en su máximo" : "−" + (st.dd * 100).toFixed(0) + " %" }, { k: "Meses invertida", v: String(st.meses) }];
      var nota = st.sinFoto ? "Sin dato este mes." : p.nueva ? "Inversión nueva: 100 € desde la liquidez." : "";
      return { k: fam.n + " · " + M.c, t: p.n, planta: true, filas: f, nota: nota };
    }
    return null;
  }

  /* ---------- fotograma fijo para el guion ---------- */
  function fotograma(canvas, tMs, op) {
    op = op || {};
    var m = new Motor(canvas, { franja: op.franja || "dia", escala: op.escala || 0.4, dpr: op.dpr || 2, estatico: true, corta: op.corta, cerrojo: op.cerrojo, reducir: !!op.reducir, mes: op.mes, escenario: op.escenario });
    if (op.mesHistoria != null) { m.t = m.T.fin + 10; m.fase = "fin"; m.k = op.mesHistoria; m.colocarMes(m.k); m.dibujar(); m.destruir(); return m; }
    for (var t = 0; t < tMs; t += 16) m.avanzar(Math.min(16, tMs - t));
    m.dibujar(); m.destruir(); return m;
  }

  /* ---------- vista de la parcela: de lado, todas las de la familia, de mayor a menor ---------- */
  var VALORES_ESCALA = [500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000].map(function (v) { return v * 100; });
  P.vistaParcela = function (canvas, fam, op) { var et0 = ESC_T; try { return this._vistaParcela(canvas, fam, op); } finally { ESC_T = et0; } };
  P._vistaParcela = function (canvas, fam, op) {
    op = op || {};
    var self = this, k = this.k, L = LUZ[this.franja], noche = this.franja === "noche", solx = (L.sol || [0, -1])[0];
    var lista = this.pos.filter(function (p) { var st = Hs.estado(p, k); return p.fam === fam && st.fase !== "nada" && st.fase !== "tocon"; }).sort(function (a, b) { return (b.v[k] || 0) - (a.v[k] || 0); });
    var Hc = op.alto || 360, G = Hc - 78, izq = 64, dpr = op.dpr || 2, et0 = ESC_T; ESC_T = 1;
    var vF = lista.reduce(function (a, p) { return Math.max(a, p.v[k] || 0); }, 1), alto = function (v) { return alturaArbol(v, self.vmax); };
    var geo = lista.map(function (p) { return geomArbol(p, k, self.vmax, 1, 1, 1); });
    var arrMax = geo.reduce(function (a, A) { return Math.max(a, A.arriba || A.H); }, 20);
    var ratios = geo.filter(function (A) { return A.H > 20; }).map(function (A) { return (A.arriba || A.H) / A.H; }).sort(), rA = ratios.length ? ratios[ratios.length >> 1] : 1.1;
    var f = Math.min(1.7, (G - 26) / arrMax);
    var gm = canvas.getContext("2d"); gm.font = "600 8.4px 'Geist Mono', ui-monospace, monospace";
    var anchos = geo.map(function (A) { var st = A.st, NV = Hs.NIVELES[st.nivel], gan = st.c > 0 ? (st.v - st.c) / st.c * 100 : 0, txt = st.fase === "semilla" ? "Recién plantada" : NV.n + " · +" + Math.abs(gan).toFixed(1) + " %"; return Math.max(96, gm.measureText(txt).width + 18, 2 * (A.lateral || 20) * f + 14); });
    var Wc = Math.max(op.minAncho || 340, izq + anchos.reduce(function (a, b) { return a + b; }, 0) + 16);
    canvas.width = Math.round(Wc * dpr); canvas.height = Math.round(Hc * dpr); canvas.style.width = Wc + "px"; canvas.style.height = Hc + "px";
    var g = canvas.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    /* cielo y fondo lejano, como el del patio */
    var gr = g.createLinearGradient(0, 0, 0, G); gr.addColorStop(0, L.cielo[1]); gr.addColorStop(1, L.cielo[2]); g.fillStyle = gr; g.fillRect(0, 0, Wc, G);
    if (noche) { var R0 = rng(31); for (var si = 0; si < Wc / 4; si++) { g.fillStyle = "rgba(255,255,255," + (0.2 + R0() * 0.5).toFixed(2) + ")"; g.fillRect(R0() * Wc, R0() * (G - 120), 1, 1); } }
    var gy = G - 70, rl = mix(hex(L.cielo[2]), [120, 130, 156], 0.55), Rm = rng(19), pk = [];
    for (var xm = -20; xm <= Wc + 40; xm += 34) { pk.push([xm, gy - 30 - Rm() * 26]); pk.push([xm + 17, gy - 8 - Rm() * 10]); }
    g.fillStyle = Lc(L, rl); g.beginPath(); g.moveTo(-20, G); pk.forEach(function (q) { g.lineTo(q[0], q[1]); }); g.lineTo(Wc + 40, G); g.closePath(); g.fill();
    for (var pi = 0; pi < pk.length; pi += 2) { var c0 = pk[pi], a0 = pk[pi - 1] || [c0[0] - 17, gy], b0 = pk[pi + 1] || [c0[0] + 17, gy], fr2 = 0.32;
      g.fillStyle = Lc(L, noche ? [150, 164, 196] : [242, 245, 250], 0.95); g.beginPath(); g.moveTo(c0[0], c0[1]); g.lineTo(lerp(c0[0], b0[0], fr2), lerp(c0[1], b0[1], fr2)); g.lineTo(c0[0] + 2, lerp(c0[1], b0[1], fr2 * 0.7) + 2); g.lineTo(lerp(c0[0], a0[0], fr2 * 0.8), lerp(c0[1], a0[1], fr2 * 0.8)); g.closePath(); g.fill();
      var sv = solx >= 0 ? a0 : b0; g.fillStyle = noche ? "rgba(10,16,40,.22)" : "rgba(40,50,90,.16)"; g.beginPath(); g.moveTo(c0[0], c0[1]); g.lineTo(sv[0], sv[1]); g.lineTo(sv[0], G); g.lineTo(c0[0], G); g.closePath(); g.fill(); }
    g.fillStyle = Lc(L, [70, 118, 60]); g.beginPath(); g.moveTo(0, G); for (var x3 = 0; x3 <= Wc + 16; x3 += 16) g.lineTo(x3, gy + 18 + 10 * noise1(x3 * 0.02 + 9)); g.lineTo(Wc, G); g.closePath(); g.fill();
    var Rb = rng(77); for (var ab = 0; ab < Wc / 14; ab++) { var bx = Rb() * Wc; abeto(g, bx, gy + 24 + 10 * noise1(bx * 0.02 + 9), 10 + Rb() * 8, L, mix([26, 58, 38], [48, 92, 54], Rb()), solx); }
    var bru = g.createLinearGradient(0, gy - 60, 0, G); bru.addColorStop(0, "rgba(255,255,255,0)"); bru.addColorStop(1, rgba(hex(L.cielo[2]), 0.35)); g.fillStyle = bru; g.fillRect(0, gy - 60, Wc, G - gy + 60);
    /* escala de altura: lo que vale cada altura */
    g.font = "600 8px 'Geist Mono', ui-monospace, monospace"; g.textAlign = "left";
    var ultimaY = 1e9;
    /* 2.6.2: las líneas son los escalones del baremo (Ajustes › El patio) */
    Hs.AJ.tam.map(function (v, i) { return [v, Hs.TAM[i].toUpperCase() + " HASTA"]; }).forEach(function (m) {
      var v = m[0], y = G - alto(v) * f * rA; if (ultimaY - y < 26 || y < 30) return; ultimaY = y;
      g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = 0.8; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(izq - 4, y); g.lineTo(Wc - 6, y); g.stroke(); g.setLineDash([]);
      var t = eur(v).replace(",00 €", " €"); g.font = "600 8px 'Geist Mono', ui-monospace, monospace"; var tw = Math.max(g.measureText(t).width, 40) + 8;
      g.fillStyle = "rgba(14,18,24,.62)"; g.beginPath(); g.roundRect(4, y - 17, tw, 23, 6); g.fill();
      g.fillStyle = "rgba(255,255,255,.72)"; g.font = "600 5.6px 'Geist Mono', ui-monospace, monospace"; g.fillText(m[1], 8, y - 8.5);
      g.fillStyle = "#ffffff"; g.font = "600 8px 'Geist Mono', ui-monospace, monospace"; g.fillText(t, 8, y + 2.6);
    });
    /* suelo: bancal con surcos y seto con las flores de la familia */
    var FM = this.E.familias.filter(function (q) { return q.id === fam; })[0], fc = FM ? hex(FM.col) : [200, 200, 200];
    g.fillStyle = Lc(L, [134, 98, 64]); g.fillRect(0, G - 4, Wc, 16);
    g.strokeStyle = Lc(L, [92, 66, 44], 0.7); g.lineWidth = 1; for (var sy = 0; sy < 3; sy++) { g.beginPath(); g.moveTo(0, G + sy * 4); g.lineTo(Wc, G + sy * 4); g.stroke(); }
    g.fillStyle = Lc(L, [30, 64, 34]); g.fillRect(0, G + 12, Wc, 6);
    for (var fl = 0; fl < Wc / 7; fl++) { g.fillStyle = Lc(L, fc); g.beginPath(); g.arc(4 + fl * 7, G + 13, 1.7, 0, TAU); g.fill(); }
    var gp = g.createLinearGradient(0, G + 18, 0, Hc); gp.addColorStop(0, Lc(L, [52, 92, 46])); gp.addColorStop(1, Lc(L, [26, 46, 28])); g.fillStyle = gp; g.fillRect(0, G + 18, Wc, Hc - G - 18);
    /* árboles en fila, de mayor a menor, a la misma escala: la altura se compara de verdad */
    var sumA = anchos.reduce(function (a, b) { return a + b; }, 0), x0 = izq + Math.max(0, (Wc - 16 - izq - sumA) / 2), cajas = [], totK = 0; lista.forEach(function (p) { totK += p.v[k] || 0; });
    lista.forEach(function (p, i) {
      var A = geo[i], wi = anchos[i], cx = x0 + wi / 2, st = A.st;
      var sh = g.createRadialGradient(cx - solx * 10, G + 1, 0, cx - solx * 10, G + 1, Math.max(14, A.lateral * f)); sh.addColorStop(0, "rgba(20,24,16,.35)"); sh.addColorStop(1, "rgba(20,24,16,0)"); g.fillStyle = sh; g.beginPath(); g.ellipse(cx - solx * 10, G + 1, Math.max(14, A.lateral * f), 4, 0, 0, TAU); g.fill();
      g.save(); g.translate(cx, G); g.scale(f, f); pintarArbol(g, A, L, false); g.restore();
      var nom = p.et || p.n, est = A.tam === 0 || A.fase === "semilla";
      g.font = "600 7.2px 'Geist Mono', ui-monospace, monospace"; nom = recorta(g, nom, wi - 14); var tw = Math.min(wi - 6, g.measureText(nom).width + 8);
      etiquetaTronco(g, est ? cx + Math.max(8, A.ancho * 0.7 * f) + tw / 2 - 3 : cx, est ? G - 12 : G - Math.max(10, Math.min(30, A.H * 0.2 * f)), nom, tw, 11, 1.05, est, 1, L);
      var NV = Hs.NIVELES[st.nivel], gan = st.c > 0 ? (st.v - st.c) / st.c * 100 : 0;
      g.textAlign = "center"; g.font = "600 10px 'Geist Mono', ui-monospace, monospace"; g.fillStyle = "#ffffff"; g.fillText(eur(st.v), cx, G + 36);
      g.font = "600 8.4px 'Geist Mono', ui-monospace, monospace"; g.fillStyle = st.fase === "semilla" ? "rgba(255,255,255,.8)" : st.nivel > 0 ? "#a8ffcf" : "#ff9b8f";
      g.fillText(st.fase === "semilla" ? "Recién plantada" : NV.n + " · " + (gan >= 0 ? "+" : "−") + Math.abs(gan).toFixed(1).replace(".", ",") + " %", cx, G + 50);
      g.font = "500 8px 'Geist Mono', ui-monospace, monospace"; g.fillStyle = "rgba(255,255,255,.62)"; g.fillText(Hs.TAM[A.tam] + " · " + (totK ? Math.round((st.v || 0) / totK * 100) : 0) + " %", cx, G + 63);
      var arr = Math.max(A.H, A.arriba || A.H) * f + 6;
      cajas.push({ id: p.id, x: cx - wi / 2, y: G - arr, w: wi, h: arr + 70 });
      x0 += wi;
    });
    if (!lista.length) { g.textAlign = "center"; g.font = "600 11px 'Geist Mono', ui-monospace, monospace"; g.fillStyle = "#ffffff"; g.fillText("Este mes no hay inversiones en esta familia", Wc / 2, G - 60); }
    var vel = g.createLinearGradient(0, 0, 0, 60); vel.addColorStop(0, "rgba(4,6,10,.35)"); vel.addColorStop(1, "rgba(4,6,10,0)"); g.fillStyle = vel; g.fillRect(0, 0, Wc, 60);
    ESC_T = et0;
    return { ancho: Wc, alto: Hc, cajas: cajas, n: lista.length, total: totK };
  };
  /* ajustes nuevos: se vuelven a dibujar todos los árboles y se recoloca el patio (las cifras no cambian) */
  P.aplicarAjustes = function () { this.despertar(); this.cache = {}; this.ultimo = {}; this._pos = {}; this._zc = null; this.colocarMes(this.k); if (this.reducir || !this.raf) this.dibujar(); };
  P.tocarParcela = function (vista, x, y) { var c = (vista && vista.cajas) || []; for (var i = 0; i < c.length; i++) { var b = c[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return { tipo: "planta", id: b.id }; } return null; };

  /* un árbol suelto de un tamaño (0–3) y un nivel (−5…−1, 1…5), para explicar cómo se lee */
  function muestra(canvas, nv, tam, op) { var et0 = ESC_T, tp0 = Hs.AJ.tope; try { return muestra_(canvas, nv, tam, op); } finally { ESC_T = et0; Hs.AJ.tope = tp0; } }
  function muestra_(canvas, nv, tam, op) {
    op = op || {}; var esc = op.escala || 1, dpr = op.dpr || 2, w = op.w || 120, h = op.h || 190, L = LUZ[op.franja || "dia"];
    canvas.width = Math.round(w * esc * dpr); canvas.height = Math.round(h * esc * dpr);
    var g = canvas.getContext("2d"), k = esc * dpr; g.setTransform(k, 0, 0, k, 0, 0);
    var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, Lc(L, [150, 196, 120])); gr.addColorStop(1, Lc(L, [104, 156, 70])); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    var tq = Hs.AJ.tam, vmax = tq[2] * 1.7, vf = [tq[0] * 0.55, (tq[0] + tq[1]) / 2, (tq[1] + tq[2]) / 2, tq[2] * 1.55][tam], gan = { "-5": -0.6, "-4": -0.4, "-3": -0.22, "-2": -0.1, "-1": -0.03, "1": 0.03, "2": 0.1, "3": 0.22, "4": 0.45, "5": 0.8 }[nv];
    var N = Hs.N, s0 = N - 20, v = [], c = [], r = [], dd = [], mx = [], ap = [], ret = [];
    for (var i = 0; i < N; i++) { var on = i >= s0, t = (i - s0) / 19; v.push(on ? vf * (0.35 + 0.65 * t) : null); c.push(on ? vf * (0.35 + 0.65 * t) / (1 + gan * t) : null); r.push(on ? (Math.sin(i * 1.7) * 0.03) : null); dd.push(on ? 0 : null); mx.push(false); ap.push(0); ret.push(0); }
    c[N - 1] = vf / (1 + gan);
    var p = { id: "m" + nv + tam, n: "", s: s0, e: N - 1, v: v, c: c, r: r, dd: dd, maxi: mx, ap: ap, ret: ret, semilla: 17 + tam * 7 + (nv + 5) * 3 };
    var et0 = ESC_T, tp0 = Hs.AJ.tope; ESC_T = 1; Hs.AJ.tope = 0; var A = geomArbol(p, N - 1, vmax, 1, 1, 1); ESC_T = et0; Hs.AJ.tope = tp0;
    var esA = Math.min(1, (h - 46) / Math.max(1, A.arriba), (w - 8) / 2 / Math.max(1, A.lateral));
    g.save(); g.translate(w / 2, h - 30); g.scale(esA, esA); pintarArbol(g, A, L, false); g.restore();
    if (op.nombre) { g.font = "600 6.8px 'Geist Mono', ui-monospace, monospace"; var tw = g.measureText(op.nombre).width + 8; var est = tam === 0; etiquetaTronco(g, est ? w / 2 + 8 + tw / 2 : w / 2, est ? h - 38 : h - 30 - Math.max(9, Math.min(22, A.H * 0.2)) * esA, op.nombre, tw, 10.5, 1, est, 1, L); }
    return A;
  }

  window.PatioMotor = {
    ajustes: Hs.ajustes, revisarAjustes: Hs.revisarAjustes, ajustesPorDefecto: function () { return JSON.parse(JSON.stringify(Hs.AJ_DEF)); }, textoNivel: Hs.textoNivel,
    muestra: muestra, niveles: Hs.NIVELES, tamanos: Hs.TAM,
    crear: function (canvas, o) { var m = new Motor(canvas, o); m.arrancar(); return m; },
    fotograma: fotograma, panel: panel, franjaAhora: franjaAhora, eur: eur, tiempos: tiempos, mes: Hs.mes, N: Hs.N,
    desbloquearAudio: desbloquearAudio, golpe: golpe, zonas: { deposito: DEP, pozo: POZO_E }
  };
})();
