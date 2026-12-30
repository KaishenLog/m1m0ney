/* =========================================================================
   M1M0NEY 2 · núcleo de datos y cálculo
   Sin DOM: se puede probar con Node (module.exports al final).
   Todo importe se guarda en CÉNTIMOS ENTEROS. Los cambios de divisa se
   expresan como el BCE: unidades de la moneda por 1 unidad de la base (1 EUR = 1,08 USD).
   ========================================================================= */
"use strict";

var SCHEMA = 3;
var APP_VERSION = "2.28.1";
var KEY = "m1m0ney2.v1";
var KEY_DESHACER = "m1m0ney2.antes-de-vaciar";
var KEY_CERROJO = "m1m0ney2.cerrojo"; /* nunca viaja en copias ni mudanzas */
var KEY_V1 = "m1m0ney.v5";             /* la v1: solo se lee, jamás se escribe */

var MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
var MONEDAS = {
  EUR: { nombre: "Euro", simbolo: "€" },
  USD: { nombre: "Dólar estadounidense", simbolo: "$" },
  AUD: { nombre: "Dólar australiano", simbolo: "A$" },
  GBP: { nombre: "Libra esterlina", simbolo: "£" },
  CHF: { nombre: "Franco suizo", simbolo: "CHF" },
  JPY: { nombre: "Yen", simbolo: "¥" },
  CAD: { nombre: "Dólar canadiense", simbolo: "C$" }
};
var CLASES_PROVEEDOR = ["Banco", "Bróker", "Exchange", "Plan de pensiones", "Aplicación", "Custodia propia", "Otro"];
var FORMAS = ["circulo", "cuadrado", "hexagono", "gota", "rombo"];
var NCOLORES = 12;

/* ---------- Utilidades ---------- */

function uid(p) { return p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function hoyISO(d) {
  d = d || new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
/* Fecha local (año-mes-día) de un instante guardado en ISO/UTC. */
function fechaLocal(iso) { return iso ? hoyISO(new Date(iso)) : null; }
function diasEntre(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }

/* 2.28 · «200+150» o «1.200−50»: sumas y restas en cualquier campo de importe. Un signo delante no es una suma. */
function esSuma(s) { s = String(s == null ? "" : s).replace(/[\s€$£¥]/g, ""); return /^[+\-−]?[\d.,]+([+\-−][\d.,]*)+$/.test(s) && !/[+\-−]{2}/.test(s); }
function partesSuma(s) { return (String(s).replace(/[\s€$£¥]/g, "").replace(/−/g, "-").match(/[+-]?[\d.,]+/g) || []).map(function (x) { return x.replace(/^\+/, ""); }); }
/* Una tecla sobre lo ya tecleado. Devuelve el texto nuevo, o el mismo si no cabe. */
function teclaEn(v, k, maxDec, maxCifras, sinSuma) {
  v = v || ""; if (k === "⌫") return v.slice(0, -1);
  var i = Math.max(v.lastIndexOf("+"), v.lastIndexOf("−")), antes = v.slice(0, i + 1), ult = v.slice(i + 1);
  if (k === "+" || k === "−") { if (sinSuma || !v || v.length > 40) return v; return ult ? v.replace(/,$/, "") + k : antes.slice(0, -1) + k; }
  if (k === ",") return ult.indexOf(",") < 0 ? antes + (ult || "0") + "," : v;
  var dec = ult.split(",")[1]; if ((dec && dec.length >= maxDec) || ult.replace(",", "").length >= maxCifras) return v;
  return antes + (ult === "0" ? "" : ult) + k;
}
function centBuf(v) { return Math.max(0, aCent(v || "0")); }
/* Lo que de verdad se teclea en un móvil español: 1.808,50 · 1808,5 · 1808.50 · -12 */
function parseNum(v) {
  if (v == null) return 0;
  if (typeof v === "number") return isFinite(v) ? v : 0;
  var s = String(v).trim().replace(/[\s€$£¥]|A\$|C\$|CHF/g, "");
  if (!s) return 0;
  if (esSuma(s)) return partesSuma(s).reduce(function (a, x) { return a + parseNum(x); }, 0);
  /* Pegado en formato inglés («1,234.56»: coma antes del último punto): la coma es de miles. */
  if (/^-?\d{1,3}(,\d{3})+\.\d+$/.test(s) || /^-?\d{1,3}(,\d{3}){2,}$/.test(s)) s = s.replace(/,/g, ""); /* «1,000,000»: dos o más grupos de miles */
  else if (s.indexOf(",") >= 0) s = s.replace(/\./g, "").replace(",", ".");
  /* «1.500» son mil quinientos; «0.085» es un decimal (nadie escribe miles empezando por 0). */
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s) && !/^-?0\./.test(s)) s = s.replace(/\./g, "");
  if (!/^-?\d*\.?\d*$/.test(s)) return 0; /* nada de «1e5» ni restos raros */
  var n = parseFloat(s);
  return isFinite(n) ? n : 0;
}
/* Unidades (participaciones, acciones, bitcoin): un solo punto sin coma es SIEMPRE decimal.
   Un teclado con punto decimal (región Australia, por ejemplo) escribe «0.085» o «2.500». */
function parseUnidades(v) {
  if (v == null || typeof v === "number") return parseNum(v);
  var s = String(v).trim().replace(/\s/g, ""); if (esSuma(s)) return partesSuma(s).reduce(function (a, x) { return a + (x[0] === "-" ? -parseUnidades(x.slice(1)) : parseUnidades(x)); }, 0);
  if (s.indexOf(",") < 0 && (s.match(/\./g) || []).length === 1) { var n = parseFloat(s); return isFinite(n) ? n : 0; }
  return parseNum(s);
}
/* Texto tecleado → céntimos. Redondeo bancario no hace falta: half-up basta para importes. */
function aCent(v) { return Math.round(parseNum(v) * 100); }
function deCent(c) { return (c || 0) / 100; }
/* 2.10.1 · Precio por participación con hasta cuatro decimales de céntimo: «1,59355» → 159,355. */
function aCentFino(v) { return Math.round(parseNum(v) * 1e6) / 1e4; }

/* ---------- Estado inicial (arranca vacía: cero importes) ---------- */

function perfilEspana() {
  return {
    id: "fp-es", pais: "España", organismo: "Hacienda", impuesto: "IRPF",
    vigenteDesde: "1900-01-01",
    reglas: [
      { id: "exento", nombre: "No tributa", clase: "exento" },
      { id: "ahorro", nombre: "Ahorro (19–30 %)", clase: "tramos",
        tramos: [{ hasta: 6000, pct: 19 }, { hasta: 50000, pct: 21 }, { hasta: 200000, pct: 23 },
                 { hasta: 300000, pct: 27 }, { hasta: null, pct: 30 }] },
      { id: "pension", nombre: "Plan de pensiones (como la nómina)", clase: "fijo", pct: 25 }
    ],
    normas: { traspasoConservaCoste: true }
  };
}

function estadoVacio() {
  var ahora = new Date().toISOString();
  return {
    schema: SCHEMA, createdAt: ahora, updatedAt: ahora, lastBackup: null, onboarded: false,
    settings: {
      base: "EUR", monedas: ["EUR"], fx: {},          /* fx.USD = {rate, date, origen} */
      avisoDias: 35, tema: "hora", reducirMovimiento: false, sonidos: false,
      inflacion: 2.5, gastoMensual: null, rentab: { prudente: 3, media: 5, optimista: 7 }, umbralAviso: { inv: 15, parado: 50 }, compraMinima: 5000,
      perfilActivo: "fp-es", fondo: "sydney", fondoMias: {}, nombre: "", vibracion: true, sonidoEntrada: true, zona: null, recordatorio: null, entradaVista: null, sugDescartadas: []
    },
    perfiles: [perfilEspana()],
    familias: [], tipos: [], proveedores: [], posiciones: [],
    cortes: [], movimientos: [], ingresos: [], fuentes: [], plantillas: [],
    planes: [], areas: [], objetivos: [], ideas: [], trazos: [], lienzo: [], mezclas: [], gastos: {}, dibujos: {}
  };
}

/* Sugerencias descartables del primer arranque: ni marcas ni importes. */
var SUGERENCIAS = {
  familias: [
    { nombre: "Renta variable", color: 7 }, { nombre: "Renta fija", color: 3 },
    { nombre: "Liquidez", color: 5 }, { nombre: "Alternativos", color: 1 }
  ],
  tipos: [
    { nombre: "Cuenta", familia: "Liquidez", color: 5, icono: "banco", forma: "cuadrado", riesgo: 1, parado: true, regla: "exento" },
    { nombre: "Fondos indexados", familia: "Renta variable", color: 2, icono: "grafica", forma: "circulo", riesgo: 3, regla: "ahorro" },
    { nombre: "Acciones", familia: "Renta variable", color: 6, icono: "velas", forma: "hexagono", riesgo: 4, regla: "ahorro" },
    { nombre: "Cripto", familia: "Alternativos", color: 1, icono: "moneda", forma: "rombo", riesgo: 5, regla: "ahorro" }
  ],
  proveedores: ["Banco", "Bróker", "Exchange", "Plan de pensiones"],
  fuentes: [
    { nombre: "Nómina", icono: "maletin" }, { nombre: "Cuenta propia", icono: "herramienta" },
    { nombre: "Alquiler", icono: "casa" }, { nombre: "Dividendos e intereses", icono: "moneda", ahorro: true },
    { nombre: "Venta de algo", icono: "etiqueta" }, { nombre: "Regalo", icono: "regalo" }, { nombre: "Otros", icono: "punto" }
  ]
};

/* ---------- Búsquedas ---------- */

function porId(lista, id) {
  for (var i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i];
  return null;
}
function tipoDe(S, pos) { return porId(S.tipos, pos && pos.tipoId); }
function familiaDe(S, pos) { var t = tipoDe(S, pos); return t ? porId(S.familias, t.familiaId) : null; }
function esParado(S, pos) { var t = tipoDe(S, pos); return !!(t && t.parado); }
/* Posición de práctica (simulador, cuenta demo): se sigue y se fotografía, pero no cuenta en tu patrimonio. */
function esPractica(S, pos) { if (typeof pos === "string") pos = porId(S.posiciones, pos); return !!(pos && pos.practica); }

/* ---------- Divisas ---------- */

/* Cambio vigente de una moneda frente a la base. La base siempre es 1. Sin cambio: null. */
function cambioActual(S, moneda) {
  if (!moneda || moneda === S.settings.base) return 1;
  var f = S.settings.fx[moneda];
  return f && f.rate > 0 ? f.rate : null;
}
/* Convierte céntimos de una moneda a céntimos de la base con un cambio dado. */
function aBase(cent, rate) { return rate ? Math.round(cent / rate) : 0; }
function deBase(cent, rate) { return rate ? Math.round(cent * rate) : 0; }

/* ---------- Perfil fiscal ---------- */

function perfilEn(S, fecha) {
  /* El perfil que regía en esa fecha. Cambiar de perfil no reescribe el pasado. */
  /* Solo rigen los perfiles que has activado alguna vez: un borrador para otro país no cuenta. */
  var l = S.perfiles.filter(function (p) { return p.usado || p.id === S.settings.perfilActivo; })
    .sort(function (a, b) { return a.vigenteDesde < b.vigenteDesde ? -1 : 1; });
  var p = null;
  for (var i = 0; i < l.length; i++) if (!fecha || l[i].vigenteDesde <= fecha) p = l[i];
  return p || porId(S.perfiles, S.settings.perfilActivo) || l[0] || perfilEspana();
}
function perfilActivo(S) { return porId(S.perfiles, S.settings.perfilActivo) || perfilEn(S, hoyISO()); }
/* La regla de una posición, buscada por id en el perfil indicado. Si no existe allí, null. */
function reglaDe(S, pos, perfil) {
  perfil = perfil || perfilActivo(S);
  var id = pos.regla || (tipoDe(S, pos) || {}).regla || (esParado(S, pos) ? "exento" : "ahorro");
  return porId(perfil.reglas, id);
}
/* Impuesto por tramos sobre una ganancia en céntimos. */
function impuestoTramos(gananciaCent, tramos) {
  var resto = Math.max(0, gananciaCent) / 100, imp = 0, previo = 0;
  for (var i = 0; i < tramos.length && resto > 0; i++) {
    var techo = tramos[i].hasta == null ? Infinity : tramos[i].hasta;
    var trozo = Math.min(resto, techo - previo);
    imp += trozo * tramos[i].pct / 100;
    resto -= trozo; previo = techo;
  }
  return Math.round(imp * 100);
}

/* ---------- Cortes ---------- */

function cortesOrdenados(S) { return _ronda ? deRonda(S, "cortes", function () { return cortesOrdenadosYa(S); }).slice() : cortesOrdenadosYa(S); }
function cortesOrdenadosYa(S) {
  return S.cortes.slice().sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return (a.createdAt || "") < (b.createdAt || "") ? -1 : 1;
  });
}
function ultimoCorte(S) { var c = cortesOrdenados(S); return c[c.length - 1] || null; }
function cortePrevioA(S, fecha, excluirId) {
  var c = cortesOrdenados(S).filter(function (x) { return x.date <= fecha && x.id !== excluirId; });
  return c[c.length - 1] || null;
}

/* ¿Llega este movimiento después de la foto? Sí si es de un día posterior, o si es del mismo día
   y se apuntó después. También si se apuntó tarde con fecha atrasada después de la foto: la foto
   no lo pudo contar, así que entra en la siguiente (antes se perdía para siempre). */
function esPosterior(m, corte) {
  if (!corte) return true;
  if (m.date > corte.date) return true;
  if (!m.createdAt || !corte.createdAt || m.createdAt <= corte.createdAt) return false;
  if (m.date === corte.date) return true;
  return m.createdAt.slice(0, 10) > m.date; /* apuntado otro día que su fecha: atrasado de verdad (las importaciones llevan la misma fecha) */
}

/* ---------- 2.13 · Comisiones ----------
   m.fee (céntimos base) es lo que te cobran por ese movimiento; m.amount sigue siendo lo que entra o sale de la inversión.
   Si el dinero sale de una cuenta o de fuera, la comisión se paga aparte (sale importe + comisión y cuenta como aportado).
   Si sale de una inversión, se descuenta de lo que llega. Un cargo (m.cargo: custodia, mantenimiento) no es dinero que sacas. */
function comisionDe(m) { return m && m.fee > 0 ? m.fee : 0; }
function paradoEn(S, id) { var p = id && porId(S.posiciones, id); return !!(p && esParado(S, p)); }
function pagaAparte(S, m) { return (m.kind === "in" || m.kind === "buy" || m.kind === "move") && (m.kind === "in" || !m.counterId || !porId(S.posiciones, m.counterId) || paradoEn(S, m.counterId)); }
/* El dinero del movimiento visto desde fuera de la inversión: lo que pagas al comprar, lo que recibes al vender. */
function flujoMov(S, m) {
  if (m.cargo) return 0;
  var f = comisionDe(m); if (!f) return m.amount;
  if (pagaAparte(S, m)) return m.amount + f;
  if (m.kind === "sell" || m.kind === "out" || (m.kind === "move" && paradoEn(S, m.posId))) return Math.max(0, m.amount - f);
  return m.amount;
}
/* Lo que llega al destino (en valor) y lo que sale del origen. */
function llegaMov(S, m) { var f = comisionDe(m); return !f || pagaAparte(S, m) ? m.amount : Math.max(0, m.amount - f); }
function saleMov(S, m) { var f = comisionDe(m); return f && m.kind !== "in" && pagaAparte(S, m) ? m.amount + f : m.amount; }
/* Comisión según la regla de la posición: fijo + % del importe, con mínimo y máximo. null si no hay regla. */
function calcComision(r, importe) {
  if (!r || !(r.pct > 0 || r.fijo > 0 || r.min > 0)) return null;
  var c = (r.fijo || 0) + Math.round(Math.max(0, importe || 0) * (r.pct || 0) / 100);
  if (r.min > 0) c = Math.max(c, r.min);
  if (r.max > 0) c = Math.min(c, r.max);
  return Math.max(0, c);
}
function comisionPropuesta(pos, lado, importe) { return pos && pos.com ? calcComision(pos.com[lado], importe) : null; }
/* Lo que costaría vender hoy todo lo invertido, según las reglas de venta. */
function comisionSalida(S, corte) {
  var t = 0; filasCorte(S, corte).forEach(function (r) { if (!esParado(S, r.pos) && r.val > 0) t += comisionPropuesta(r.pos, "venta", r.val) || 0; });
  return t;
}
/* Comisiones pagadas entre dos fechas (desde, hasta]: las de los movimientos y los cargos. */
function comisionesEntre(S, desde, hasta, posId) {
  return S.movimientos.reduce(function (a, m) {
    if ((desde && m.date <= desde) || (hasta && m.date > hasta)) return a;
    var id = m.cargo ? (m.comPos || m.posId) : m.posId;
    if (posId ? id !== posId && !(m.counterId === posId && !m.cargo) : esPractica(S, id)) return a;
    return a + (m.cargo ? m.amount : comisionDe(m));
  }, 0);
}
/* Cobros periódicos (custodia, mantenimiento): la fecha que toca y cuánto sería. */
function sumaMesesDia(iso, n) {
  var y = +iso.slice(0, 4), mm = +iso.slice(5, 7) - 1 + n, d = +iso.slice(8, 10);
  y += Math.floor(mm / 12); mm = ((mm % 12) + 12) % 12;
  return y + "-" + String(mm + 1).padStart(2, "0") + "-" + String(Math.min(d, new Date(y, mm + 1, 0).getDate())).padStart(2, "0");
}
function importeCargo(S, pos, hoyE) {
  var c = pos.com && pos.com.cargo; if (!c) return 0;
  var e = (hoyE || estadoAlDia(S) || { v: {} }).v[pos.id], val = e ? e.val || 0 : 0;
  var x = (c.fijo || 0) + Math.round(val * (c.pct || 0) / 100 * c.cada / 12);
  return Math.max(c.min || 0, x);
}
function cargosPendientes(S, hoy) {
  hoy = hoy || hoyISO(); var hoyE = null, l = [];
  S.posiciones.forEach(function (p) {
    var c = p.com && p.com.cargo; if (!p.active || p.candidata || !c || !(c.cada > 0) || !c.desde || c.desde > hoy) return;
    var f = c.desde, k = 1; while (sumaMesesDia(c.desde, c.cada * k) <= hoy) { f = sumaMesesDia(c.desde, c.cada * k); k++; }
    if (c.hechas && c.hechas[f]) return;
    var antes = sumaMesesDia(f, -1);
    if (S.movimientos.some(function (m) { return m.cargo && m.comPos === p.id && m.date > antes && m.date <= hoy; })) return;
    if (!hoyE) hoyE = estadoAlDia(S);
    var de = c.de && porId(S.posiciones, c.de); if (!de || !de.active) de = p;
    var imp = importeCargo(S, p, hoyE);
    if (imp > 0) l.push({ pos: p, de: de, fecha: f, importe: imp });
  });
  return l;
}
function responderCargo(S, posId, fecha, resp) {
  var p = porId(S.posiciones, posId), c = p && p.com && p.com.cargo; if (!c) return false;
  c.hechas = c.hechas || {};
  if (resp) c.hechas[fecha] = resp; else delete c.hechas[fecha];
  Object.keys(c.hechas).sort().slice(0, -24).forEach(function (k) { delete c.hechas[k]; });
  return true;
}
/* Coste que sale de una posición de inversión al vender, sacar o mover: lo que sale menos la ganancia,
   sin pasar de lo aportado que le queda. En dinero parado el coste es el importe. */
function costeSaliente(m, invActual, parado, flujo) {
  if (parado) return m.amount;
  if (m.cargo) return 0; /* un cargo no te devuelve coste: es una pérdida */
  return Math.min(Math.max(0, (flujo != null ? flujo : m.amount) - (m.gain || 0)), Math.max(0, invActual || 0));
}
/* ¿Este movimiento traslada el coste sin tributar? Solo un traspaso entre fondos (España) entre dos
   posiciones de inversión. Lo que va a una cuenta parada es un reembolso: tributa. */
function esTraspaso(S, m) {
  if (m.kind !== "move" || !m.traspaso || !m.counterId) return false;
  var a = porId(S.posiciones, m.counterId), b = porId(S.posiciones, m.posId);
  return !!(a && b && !esParado(S, a) && !esParado(S, b));
}
function ordenMovs(a, b) {
  return a.date !== b.date ? (a.date < b.date ? -1 : 1) : ((a.createdAt || "") < (b.createdAt || "") ? -1 : 1);
}

/* Cómo se mueve el capital aportado (en céntimos base) desde un corte.
   Comprar NO crea capital: lo traslada de la contrapartida a la posición.
   Vender, sacar o mover desde una inversión quita su coste, no el importe: la diferencia es ganancia
   realizada («realizado»), que es del mercado, no tuya.
   corteFin: si se da, solo cuenta lo que esa foto ya incluía. */
function flujosDesde(S, corte, hasta, excluirId, corteFin) {
  var inv = {}, delta = {}, realizado = 0;
  S.posiciones.forEach(function (p) { inv[p.id] = corte && corte.v[p.id] ? corte.v[p.id].inv : 0; });
  var par = {}; S.posiciones.forEach(function (p) { par[p.id] = esParado(S, p); });
  function suma(id, d) {
    if (!id) return;
    if (inv[id] == null) inv[id] = 0;
    inv[id] += d; delta[id] = (delta[id] || 0) + d;
  }
  S.movimientos.slice().sort(ordenMovs).forEach(function (m) {
    if (!esPosterior(m, corte)) return;
    if (hasta && m.date > hasta) return;
    if (corteFin && esPosterior(m, corteFin)) return;
    if (excluirId && m.id === excluirId) return;
    var F = flujoMov(S, m), c;
    if (m.kind === "buy") { suma(m.posId, F); suma(m.counterId, -F); }
    else if (m.kind === "in") suma(m.posId, F);
    else if (m.kind === "move") {
      if (!m.counterId || par[m.counterId] || par[m.counterId] == null) { suma(m.posId, F); suma(m.counterId, -F); }
      else {
        c = costeSaliente(m, inv[m.counterId], false, F);
        suma(m.counterId, -c);
        if (esTraspaso(S, m)) suma(m.posId, c);
        else { suma(m.posId, F); if (!esPractica(S, m.posId)) realizado += F - c; }
      }
    }
    else if (m.kind === "out") {
      c = costeSaliente(m, inv[m.posId], par[m.posId], F);
      suma(m.posId, -c);
      if ((m.cargo || !par[m.posId]) && !esPractica(S, m.posId)) realizado += F - c;
    }
    else if (m.kind === "sell") {
      c = costeSaliente(m, inv[m.posId], par[m.posId], F);
      suma(m.posId, -c); suma(m.counterId, F);
      if (!par[m.posId] && !esPractica(S, m.posId)) realizado += F - c;
    }
  });
  return { inv: inv, delta: delta, realizado: realizado };
}

/* El patrimonio de hoy: la última foto más lo que has apuntado después. Si compras un fondo desde el banco,
   el banco baja y el fondo sube al momento, sin esperar a la foto del mes. Es una estimación hasta la próxima foto
   (el mercado no se mueve: cada cosa vale lo de la foto más lo que entró o salió). Sin movimientos nuevos, es la foto. */
/* 2.27 · Mientras se pinta una pantalla los datos no cambian: lo que ya se ha calculado se aprovecha hasta que termina.
   Fuera de esa ronda (o en cuanto se guarda algo) se calcula siempre de nuevo. */
var _ronda = null;
function enRonda(hace) { if (_ronda) return hace(); _ronda = {}; try { return hace(); } finally { _ronda = null; } }
function finRonda() { _ronda = null; }
function deRonda(S, clave, calcula) { if (!_ronda) return calcula(); if (_ronda.S !== S) { _ronda = { S: S }; } return clave in _ronda ? _ronda[clave] : (_ronda[clave] = calcula()); }
function estadoAlDia(S) { return deRonda(S, "estado", function () { return estadoAlDiaYa(S); }); }
function estadoAlDiaYa(S) {
  var uc = ultimoCorte(S); if (!uc) return null;
  var pend = movimientosPendientes(S).filter(function (m) { return m.date <= hoyISO(); });
  var hoy = hoyISO() < uc.date ? uc.date : hoyISO(), autos = autosDe(S, uc, hoy), cambia = 0;
  /* 2.10.1 · Las que lleva Yahoo valen hoy participaciones × su último precio, aunque no haya foto nueva. */
  Object.keys(autos).forEach(function (id) { var e = uc.v[id]; if (!e || (e.nat != null ? e.nat : e.val) !== autos[id].nat || e.units !== autos[id].units) cambia++; });
  if (!pend.length && !cambia) return uc;
  var ent = {};
  propuestaCorte(S, hoy).forEach(function (r) {
    var a = autos[r.pos.id];
    if (a) { ent[r.pos.id] = { nat: a.nat, rate: r.rate, inv: r.inv, units: a.units, unitPrice: a.unitPrice }; return; }
    if (!r.anterior && !r.natSugerido && !r.inv) return;
    ent[r.pos.id] = { nat: r.natSugerido, rate: (r.anterior && r.anterior.rate) || r.rate, inv: r.inv };
  });
  var c = construirCorte(S, hoy, ent, { createdAt: new Date().toISOString() });
  Object.keys(c.v).forEach(function (id) { var a = uc.v[id]; if (a && a.stale && !autos[id]) c.v[id].stale = true; });
  c.provisional = true; c.pendientes = pend.length; c.base = uc; c.auto = resumenAutos(autos); c.autoCambia = cambia;
  return c;
}

/* ---------- 2.10.1 · Quién lleva la cuenta (decisión de Joan, 18 dic 2026) ----------
   Una posición con código de mercado la lleva Yahoo salvo que Joan elija «A mano» (p.cuenta = "mano").
   Si la lleva Yahoo, vale hoy participaciones × su último precio (con todos sus decimales) y la foto del mes la guarda
   sin preguntar. Su aportado es el de la ficha (participaciones × precio medio de compra): la ficha enseña el precio
   medio que sale de lo aportado, y cambiarlo cambia lo aportado, así que no puede haber dos verdades.
   Los precios se guardan en su propia clave (m1m0ney2.precios): son una caché, no viajan en copias ni mudanzas. */
var KEY_PRECIOS = "m1m0ney2.precios";
var PRECIOS_VIVOS = (function () { try { var x = JSON.parse(localStorage.getItem(KEY_PRECIOS) || "{}"); return x && typeof x === "object" && !Array.isArray(x) ? x : {}; } catch (e) { return {}; } })();
function guardarPreciosVivos(m) {
  var ahora = new Date().toISOString();
  Object.keys(m || {}).forEach(function (id) { var x = m[id]; if (!x || x.error || !(Number(x.p) > 0) || !x.s) return; PRECIOS_VIVOS[x.s] = { p: Number(x.p), m: x.m || null, f: x.f || null, at: ahora }; });
  try { localStorage.setItem(KEY_PRECIOS, JSON.stringify(PRECIOS_VIVOS)); } catch (e) {}
}
/* 2.28.1 · De dónde sale su precio: los planes de pensiones (código de la DGS, «N5138») de QueFondos; lo demás, de Yahoo */
function esPlanDGS(s) { return /^N\d{4}$/i.test(String(s || "")); }
function fuentePrecio(p) { return p && p.mercado && esPlanDGS(p.mercado.s) ? "QueFondos" : "Yahoo"; }
function fuentesPrecio(l) { var f = {}; l.forEach(function (p) { f[fuentePrecio(p)] = 1; }); return f.Yahoo && f.QueFondos ? "Yahoo y QueFondos" : f.QueFondos ? "QueFondos" : "Yahoo"; }
function automaticas(S) { return S.posiciones.filter(function (p) { return p.active && !p.candidata && cuentaYahoo(S, p); }); }
/* «DGS N-5138» → N5138; un ISIN o un ticker se quedan como están */
function codigoMercado(q) { q = String(q || "").trim().toUpperCase(); var m = q.match(/^(?:DGS|DGSFP)?[\s:.\-]*N[\s.\-º°]*(\d{4})$/); return m ? "N" + m[1] : q; }
function cuentaYahoo(S, p) { return !!(p && p.mercado && p.mercado.s && p.cuenta !== "mano" && !esParado(S, p)); }
function precioVivo(p) { var x = p && p.mercado && PRECIOS_VIVOS[p.mercado.s]; return x && Number(x.p) > 0 ? x : null; }
/* Céntimos por participación con cuatro decimales de céntimo: 1,59355 € → 159,355. */
function centFino(precio) { return Math.round(Number(precio) * 1e6) / 1e4; }
/* Lo que pone Yahoo hoy para una posición que lleva: { nat, unitPrice, units, f, p } o { falta } si no puede. */
function autoDe(S, p, prev, fecha) {
  if (!cuentaYahoo(S, p)) return null;
  var x = precioVivo(p), mon = p.currency || S.settings.base, pu = S.settings.puente;
  if (!pu || !pu.on) return { falta: "apagado" };
  if (!x) return { falta: "sin precio" };
  if (x.m && x.m !== mon) return { falta: "otra moneda", m: x.m };
  var ud = unidadesEn(S, p.id, prev, fecha || hoyISO());
  if (!(ud.unidades > 0)) return { falta: "sin participaciones" };
  var up = centFino(x.p);
  return { nat: Math.round(up * ud.unidades), unitPrice: up, units: ud.unidades, f: x.f, p: Number(x.p) };
}
function autosDe(S, prev, fecha) {
  var out = {};
  S.posiciones.forEach(function (p) {
    if (!p.active || p.candidata) return;
    var a = autoDe(S, p, prev, fecha); if (a && !a.falta) out[p.id] = a;
  });
  return out;
}
function resumenAutos(autos) { var r = {}; Object.keys(autos).forEach(function (id) { r[id] = { f: autos[id].f, p: autos[id].p, units: autos[id].units }; }); return r; }
/* Lo que la ficha dice que pagaste frente a lo que dicen tus fotos. Solo con datos de antes de la 2.10.1: al resolverlo,
   el precio de compra deja de guardarse aparte. { ficha, fotos, units, precio } o null si cuadra. */
function conflictoCuenta(S, p, hoyE) {
  if (!porParticipaciones(S, p) || !(p.precio > 0)) return null;
  hoyE = hoyE || estadoAlDia(S);
  var e = hoyE && hoyE.v[p.id]; if (!e || !(e.units > 0)) return null;
  var mon = p.currency || S.settings.base, nat = Math.round(p.precio * e.units);
  var ficha = mon === S.settings.base ? nat : aBase(nat, e.rate || cambioActual(S, mon) || 1);
  var tol = Math.max(100, Math.round(Math.abs(e.inv) * 0.01));
  return Math.abs(ficha - e.inv) > tol ? { ficha: ficha, fotos: e.inv, units: e.units, precio: p.precio } : null;
}
/* ---------- 2.10.2 · Nunca mezclar cifras con participaciones y sin ellas (decisión de Joan, 18 dic 2026) ----------
   Una inversión con participaciones va siempre con participaciones: sus movimientos las llevan y su foto es precio ×
   participaciones. Una cuenta o una inversión sin participaciones va siempre en importes. Si ya había mezcla (como el
   NASDAQ de Joan: 909 € aportados sin participaciones frente a 839 × 1,65 € en la ficha), Joan fija una vez un punto
   de partida con lo que dice su bróker; desde ahí no se puede volver a mezclar. */
function porParticipaciones(S, p) {
  if (!p || esParado(S, p)) return false;
  if (p.units > 0) return true;
  var uc = ultimoCorte(S); return !!(uc && uc.v[p.id] && uc.v[p.id].units > 0);
}
/* Movimientos de una posición por participaciones que no las llevan (desde su punto de partida). */
function movsSinParticipaciones(S, p) {
  var desde = p.partida && p.partida.at || "";
  return S.movimientos.filter(function (m) {
    if (desde && (m.createdAt || m.date) <= desde) return false;
    if (m.posId === p.id && (m.kind === "buy" || m.kind === "in" || m.kind === "move" || m.kind === "sell" || m.kind === "out")) return !(m.units > 0);
    if (m.counterId === p.id && m.kind === "move") return !(m.unitsSrc > 0);
    return false;
  });
}
/* ¿Hay mezcla que pida un punto de partida? { sinUds: [movs], conflicto } o null. */
function mezclaDe(S, p, hoyE) {
  if (!porParticipaciones(S, p)) return null;
  var sin = movsSinParticipaciones(S, p), cf = conflictoCuenta(S, p, hoyE);
  return sin.length || cf ? { sinUds: sin, conflicto: cf } : null;
}
/* Antes de guardar un movimiento: ¿le faltan participaciones a una posición que va por participaciones? { pos, lado } o null. */
function faltanParticipaciones(S, x) {
  var ent = porId(S.posiciones, x.posId), sal = x.counterId ? porId(S.posiciones, x.counterId) : null;
  if ((x.kind === "buy" || x.kind === "in" || x.kind === "move") && porParticipaciones(S, ent) && !(x.units > 0)) return { pos: ent, lado: "entran" };
  if ((x.kind === "sell" || x.kind === "out") && porParticipaciones(S, ent) && !(x.units > 0)) return { pos: ent, lado: "salen" };
  if (x.kind === "move" && porParticipaciones(S, sal) && !(x.unitsSrc > 0)) return { pos: sal, lado: "salen" };
  return null;
}
/* Fija el punto de partida: participaciones y precio medio como dice el bróker hoy. El patrimonio no cambia. */
function fijarPartida(S, posId, u, precio) {
  var p = porId(S.posiciones, posId); if (!p || !(u > 0) || !(precio > 0)) return false;
  var mon = p.currency || S.settings.base, uc = ultimoCorte(S);
  if (uc && uc.v[posId]) {
    fijarUnidades(S, posId, u);
    var nat = Math.round(precio * u);
    fijarAportado(S, posId, mon === S.settings.base ? nat : aBase(nat, cambioActual(S, mon) || 1));
    delete p.precio;
  } else p.precio = precio;
  p.units = u;
  p.partida = { f: hoyISO(), at: new Date().toISOString() };
  return true;
}

/* Si el precio de compra de la ficha ya cuadra con lo aportado, deja de guardarse aparte (desde ahí sale de lo aportado). */
function asentarCuentas(S) {
  var hoyE = null;
  S.posiciones.forEach(function (p) {
    if (!porParticipaciones(S, p) || !(p.precio > 0)) return;
    var uc = ultimoCorte(S); if (!uc || !uc.v[p.id]) return; /* sin foto todavía: el precio de la ficha hará falta para la primera */
    hoyE = hoyE || estadoAlDia(S);
    var e = hoyE && hoyE.v[p.id]; if (!e || !(e.units > 0)) return;
    if (!conflictoCuenta(S, p, hoyE)) delete p.precio;
  });
}
/* Fija lo aportado de hoy de una posición (en céntimos base) corrigiendo su última foto: el patrimonio no cambia. */
function fijarAportado(S, posId, inv) {
  var uc = ultimoCorte(S), hoyE = estadoAlDia(S);
  if (!uc || !uc.v[posId] || !hoyE || !hoyE.v[posId] || esParado(S, porId(S.posiciones, posId))) return false;
  uc.v[posId].inv = Math.max(0, uc.v[posId].inv + (Math.max(0, Math.round(inv)) - hoyE.v[posId].inv));
  return true;
}
/* Fija las participaciones de hoy corrigiendo las de la última foto (los movimientos posteriores se respetan). */
function fijarUnidades(S, posId, u) {
  var uc = ultimoCorte(S); if (!uc || !uc.v[posId] || !(u > 0)) return false;
  var ud = unidadesEn(S, posId, uc, hoyISO());
  uc.v[posId].units = Math.max(0, Math.round((u - (ud.unidades != null && uc.v[posId].units != null ? ud.unidades - uc.v[posId].units : 0)) * 1e6) / 1e6);
  return true;
}
/* Quién lleva la cuenta de una posición, para los avisos: { yahoo, texto, corto, falta } */
function cuentaInfo(S, p, hoyE) {
  if (esParado(S, p)) return null;
  hoyE = hoyE || estadoAlDia(S);
  var ult = ultimaActualizacion(S, p.id);
  var mano = { yahoo: false, texto: "A mano" + (ult ? " · foto del " + fechaCorta(ult) : "") + ". Solo cambia cuando la actualizas tú", corto: "A mano" + (ult ? " · " + fechaCorta(ult) : "") };
  if (!cuentaYahoo(S, p)) return mano;
  var fu = fuentePrecio(p);
  var a = autoDe(S, p, ultimoCorte(S), hoyISO());
  if (!a || a.falta) {
    var por = !a ? "" : a.falta === "apagado" ? "los precios de mercado están apagados (Ajustes)" : a.falta === "otra moneda" ? fu + " la da en " + a.m + " y la posición está en " + (p.currency || S.settings.base) : a.falta === "sin participaciones" ? "faltan tus participaciones" : "todavía no hay precio de hoy";
    return { yahoo: true, falta: a ? a.falta : "sin precio", texto: "Automático · " + fu + ", pero " + por + ". Mientras, vale lo de tu última foto", corto: fu + " · " + (a && a.falta === "sin participaciones" ? "sin participaciones" : a && a.falta === "otra moneda" ? "otra moneda" : a && a.falta === "apagado" ? "apagado" : "sin precio") };
  }
  return { yahoo: true, texto: "Automático · " + fu + (a.f ? ", precio del " + fechaCorta(a.f) : "") + ". Se ajusta solo cada vez que abres la app", corto: fu + (a.f ? " · " + fechaCorta(a.f) : ""), f: a.f };
}
/* Precio medio de compra de hoy (céntimos con decimales, en la moneda de la posición) o null. */
function precioMedio(S, p, hoyE) {
  hoyE = hoyE || estadoAlDia(S);
  var e = hoyE && hoyE.v[p.id]; if (!e || !(e.units > 0) || !(e.inv > 0)) return null;
  var mon = p.currency || S.settings.base, inv = mon === S.settings.base ? e.inv : deBase(e.inv, e.rate || cambioActual(S, mon) || 1);
  return Math.round(inv / e.units * 100) / 100; /* cuatro decimales de euro */
}

/* ¿Hay de dónde sacar? Un movimiento no puede dejar una posición en negativo: ni pagar desde el banco más de lo
   que tiene, ni vender o sacar más de lo que vale, ni más participaciones de las que tienes.
   Cuenta con la última foto más los movimientos apuntados después (sin el que se está editando).
   Devuelve null si cabe, o { posId, tipo: "dinero" | "valor" | "participaciones", disponible, pide, falta }. */
function comprobarSaldo(S, x, excluirId) {
  var origen = (x.kind === "buy" || x.kind === "move") ? x.counterId : (x.kind === "sell" || x.kind === "out") ? x.posId : null;
  if (!origen) return null;
  var p = porId(S.posiciones, origen); if (!p) return null;
  var S2 = excluirId ? Object.assign({}, S, { movimientos: S.movimientos.filter(function (m) { return m.id !== excluirId; }) }) : S;
  var hoy = estadoAlDia(S2), e = hoy && hoy.v[origen];
  var hay = e ? e.val : (flujosValorDesde(S2, null, hoyISO())[origen] || 0);
  var pide = saleMov(S, x);
  if (pide > hay + 0) return { posId: origen, pos: p, tipo: esParado(S, p) ? "dinero" : "valor", disponible: Math.max(0, hay), pide: pide, falta: pide - Math.max(0, hay) };
  var uds = x.kind === "move" ? x.unitsSrc : (x.kind === "sell" || x.kind === "out") ? x.units : null;
  if (uds > 0 && !esParado(S, p)) {
    var ud = unidadesEn(S2, origen, ultimoCorte(S2), hoyISO());
    /* Si parte de las participaciones son estimadas (algún movimiento no las tenía), la cifra de tu banco manda: no se bloquea. */
    if (ud.unidades != null && !ud.estimadas && uds > ud.unidades + 1e-6) return { posId: origen, pos: p, tipo: "participaciones", disponible: ud.unidades, pide: uds, falta: uds - ud.unidades };
  }
  return null;
}

/* Participaciones de una posición en una fecha: las de la última foto más las que entraron y salieron
   después con movimientos (compras, ventas, retiradas, traspasos). Sin foto con participaciones: la suma
   de los movimientos, o las que pusiste en la ficha más los movimientos. null si la app no lo sabe. */
/* ---------- Participaciones conocidas o estimadas ----------
   Hay movimientos con participaciones apuntadas y otros sin ellas. Para que FIFO no se rompa, un movimiento
   sin participaciones en una posición que sí las lleva se estima con el precio por participación más cercano
   (la foto o el movimiento con participaciones más próximo, mejor si es anterior). La siguiente foto con
   participaciones lo reconcilia: lo pagado no cambia, solo cuántas participaciones tiene cada lote. */
function contextoUds(S, excluirId) {
  var precios = {}, lleva = {};
  function anota(id, fecha, valor, u) { if (!id || !(u > 0) || !(valor > 0)) return; lleva[id] = true; (precios[id] = precios[id] || []).push([fecha, valor / u]); }
  (S.cortes || []).forEach(function (c) { Object.keys(c.v || {}).forEach(function (id) { var e = c.v[id]; if (e && e.units > 0) { lleva[id] = true; anota(id, c.date, e.val, e.units); } }); });
  S.movimientos.forEach(function (m) {
    if (m.id === excluirId) return;
    if (m.units > 0) anota(m.posId, m.date, llegaMov(S, m), m.units);
    if (m.kind === "move" && m.unitsSrc > 0) anota(m.counterId, m.date, m.amount, m.unitsSrc);
  });
  S.posiciones.forEach(function (p) { if (p.units > 0) lleva[p.id] = true; });
  Object.keys(precios).forEach(function (id) { precios[id].sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; }); });
  var parado = {}; S.posiciones.forEach(function (p) { parado[p.id] = esParado(S, p); });
  function precio(id, fecha) {
    var l = precios[id]; if (!l || !l.length) return null;
    var antes = null; for (var i = 0; i < l.length; i++) { if (l[i][0] <= fecha) antes = l[i][1]; else break; }
    return antes != null ? antes : l[0][1];
  }
  /* Participaciones de un lado del movimiento: { u, est } (u = 0 si no se pueden conocer). */
  function uds(m, lado) {
    var id, u;
    if (lado === "entra") { if (!(m.kind === "buy" || m.kind === "in" || m.kind === "move")) return { u: 0 }; id = m.posId; u = m.units; }
    else if (m.kind === "move") { id = m.counterId; u = m.unitsSrc; }
    else if (m.kind === "sell" || m.kind === "out") { id = m.posId; u = m.units; }
    else return { u: 0 };
    if (u > 0) return { u: u, est: false, id: id };
    if (!id || !lleva[id] || parado[id] || !(m.amount > 0)) return { u: 0, id: id };
    var pr = precio(id, m.date); if (!(pr > 0)) return { u: 0, id: id };
    return { u: Math.round((lado === "entra" ? llegaMov(S, m) : m.amount) / pr * 1e6) / 1e6, est: true, id: id };
  }
  return { uds: uds, lleva: lleva, precio: precio };
}
/* Cambio de participaciones de una posición por un movimiento: { d, est }. */
function deltaUds(cx, m, id) {
  var d = 0, est = false, a = cx.uds(m, "entra"), b = cx.uds(m, "sale");
  if (a.id === id && a.u > 0) { d += a.u; est = est || a.est; }
  if (b.id === id && b.u > 0) { d -= b.u; est = est || b.est; }
  return { d: d, est: est };
}
function unidadesEn(S, posId, prev, fecha, excluirId) {
  var antes = prev && prev.v[posId] && prev.v[posId].units != null ? prev.v[posId].units : null;
  var cambio = 0, total = 0, hay = false, est = false, estDesde = false, cx = contextoUds(S, excluirId);
  S.movimientos.forEach(function (m) {
    if (m.id === excluirId || (fecha && m.date > fecha)) return;
    var x = deltaUds(cx, m, posId), d = x.d;
    if (!d) return;
    hay = true; total += d; if (x.est) est = true;
    if (esPosterior(m, prev)) { cambio += d; if (x.est) estDesde = true; }
  });
  var r = function (x) { return Math.max(0, Math.round(x * 1e6) / 1e6); };
  if (antes != null) return { unidades: r(antes + cambio), antes: antes, cambio: r(cambio + antes) - antes, estimadas: estDesde };
  var p = porId(S.posiciones, posId);
  if (p && p.units > 0) return { unidades: r(p.units + total), antes: p.units, cambio: total, estimadas: est };
  if (hay && total > 0) return { unidades: r(total), antes: 0, cambio: total, estimadas: est };
  return { unidades: null, antes: null, cambio: 0 };
}

/* Cuánto VALOR entra o sale de cada posición por los movimientos desde una foto (en céntimos base).
   Del banco al fondo: el banco baja y el fondo sube lo mismo. Vender: la posición baja el importe y la cuenta lo recibe. */
function flujosValorDesde(S, corte, hasta) {
  var v = {}, suma = function (id, d) { if (id) v[id] = (v[id] || 0) + d; };
  S.movimientos.forEach(function (m) {
    if (!esPosterior(m, corte) || (hasta && m.date > hasta)) return;
    var a = m.amount;
    if (m.kind === "buy" || m.kind === "move") { suma(m.posId, llegaMov(S, m)); suma(m.counterId, -saleMov(S, m)); }
    else if (m.kind === "in") suma(m.posId, a);
    else if (m.kind === "out") suma(m.posId, -a);
    else if (m.kind === "sell") { suma(m.posId, -a); suma(m.counterId, llegaMov(S, m)); }
  });
  return v;
}

/* Propuesta de un corte nuevo para una fecha: el aportado sale solo, el valor se sugiere. */
function propuestaCorte(S, fecha) {
  var prev = cortePrevioA(S, fecha);
  var fl = flujosDesde(S, prev, fecha).delta, fv = flujosValorDesde(S, prev, fecha);
  return S.posiciones.filter(function (p) {
    /* Una posición cerrada ya no entra en las fotos nuevas: si se arrastrara su último valor,
       el patrimonio contaría dinero que ya no está. Cerrarla con valor avisa antes. */
    return p.active && (!p.candidata || (prev && prev.v[p.id]));
  }).map(function (p) {
    var ant = prev && prev.v[p.id] ? prev.v[p.id] : null;
    var parado = esParado(S, p);
    /* Dinero parado: lo que entró o salió cuenta en su saldo (del banco al fondo, el banco baja). */
    var flujo = prev ? (parado ? (fv[p.id] || 0) : (fl[p.id] || 0)) : 0;
    var inv = ant ? Math.max(0, ant.inv + flujo) : Math.max(0, fl[p.id] || 0);
    var rate = cambioActual(S, p.currency) || (ant && ant.rate) || 1;
    var natAnt = ant ? (ant.nat != null ? ant.nat : ant.val) : 0;
    var ud = parado ? { unidades: null, cambio: 0 } : unidadesEn(S, p.id, prev, fecha);
    /* 2.10.1 · Primera foto de una que lleva Yahoo sin movimientos: lo aportado sale de la ficha (participaciones × precio de compra). */
    if (!ant && !(fl[p.id] > 0) && p.precio > 0 && ud.unidades > 0 && cuentaYahoo(S, p)) inv = aBase(Math.round(p.precio * ud.unidades), rate);
    /* Con participaciones y precio de la foto anterior, la sugerencia es participaciones de hoy × ese precio. */
    var sug = ant ? natAnt + deBase(fv[p.id] || 0, rate) : deBase(parado ? (fv[p.id] || 0) : (fl[p.id] || 0), rate);
    if (ant && ant.unitPrice && ud.unidades > 0 && ud.cambio) sug = Math.round(ant.unitPrice * ud.unidades);
    sug = Math.max(0, sug); /* ninguna posición vale menos de 0 */
    return {
      pos: p, parado: parado, anterior: ant, inv: inv, flujo: flujo, rate: rate, natSugerido: sug,
      unidades: ud.unidades, unidadesAntes: ud.antes, unidadesCambio: ud.cambio, unidadesEstimadas: !!ud.estimadas
    };
  });
}

/* Construye el objeto corte a partir de lo tecleado.
   entradas[posId] = { nat (céntimos en su moneda), inv?, units?, unitPrice?, saltada? } */
function construirCorte(S, fecha, entradas, opciones) {
  opciones = opciones || {};
  var prop = propuestaCorte(S, fecha), v = {}, fx = {};
  prop.forEach(function (r) {
    var e = entradas[r.pos.id] || { saltada: true };
    var rate = e.rate || r.rate;
    /* Saltada: conserva su valor anterior más lo que entró o salió con movimientos (si no, el banco no bajaría). */
    var nat = e.saltada ? (r.anterior ? r.natSugerido : 0) : e.nat;
    var val = aBase(nat, rate);
    var inv = r.parado ? val : (e.inv != null ? e.inv : r.inv);
    if (!r.anterior && e.saltada && !nat && !inv) return; /* nunca tuvo nada: no entra */
    var fila = { val: val, inv: inv, nat: nat };
    if (r.pos.currency && r.pos.currency !== S.settings.base) { fila.rate = rate; fx[r.pos.currency] = rate; }
    if (e.units != null) fila.units = e.units;
    else if (r.unidades != null && !r.parado) fila.units = r.unidades; /* las participaciones viajan de foto en foto aunque tecleases el total */
    if (e.unitPrice != null) fila.unitPrice = e.unitPrice;
    if (e.saltada && r.anterior) fila.stale = true;
    v[r.pos.id] = fila;
  });
  return {
    id: opciones.id || uid("c"), date: fecha,
    createdAt: opciones.createdAt || new Date().toISOString(),
    note: opciones.note || null, fx: fx, v: v
  };
}

/* ---------- Totales y repartos ---------- */

function filasCorte(S, corte, conPractica) {
  if (!corte) return [];
  return S.posiciones.map(function (p) {
    var e = corte.v[p.id];
    if (!e || (p.practica && !conPractica)) return null;
    return { pos: p, inv: e.inv, val: e.val, ben: e.val - e.inv, rate: e.inv ? (e.val - e.inv) / e.inv * 100 : null, stale: !!e.stale };
  }).filter(Boolean);
}
function filasVisibles(S, corte) { return filasCorte(S, corte).filter(function (r) { return r.inv || r.val; }); }

/* El total y la lista salen del mismo sitio: no pueden descuadrar. */
function totales(S, corte) {
  var inv = 0, val = 0;
  filasCorte(S, corte).forEach(function (r) { inv += r.inv; val += r.val; });
  return { inv: inv, val: val, ben: val - inv, rate: inv ? (val - inv) / inv * 100 : 0 };
}

/* Impuesto latente: lo que se pagaría vendiéndolo todo hoy, según la regla de cada posición. */
function impuestoLatente(S, corte, perfil) {
  perfil = perfil || perfilActivo(S);
  var porRegla = {}, sinRegla = [], total = 0;
  filasCorte(S, corte).forEach(function (r) {
    var regla = reglaDe(S, r.pos, perfil);
    if (!regla) { sinRegla.push(r.pos); return; }
    if (!porRegla[regla.id]) porRegla[regla.id] = { regla: regla, ganancia: 0, valor: 0 };
    porRegla[regla.id].ganancia += r.ben;
    porRegla[regla.id].valor += r.val;
  });
  Object.keys(porRegla).forEach(function (k) {
    var g = porRegla[k], imp = 0;
    if (g.regla.clase === "tramos") {
      /* pérdidas compensan ganancias; y se suma a lo ya vendido este año, restando pérdidas pendientes de otros años */
      var y = (corte && corte.date ? corte.date : hoyISO()).slice(0, 4);
      imp = Math.max(0, impuestoTramos(compensacionAhorro(S, y, { extra: g.ganancia }).base, g.regla.tramos) - impuestoTramos(compensacionAhorro(S, y).base, g.regla.tramos));
    }
    else if (g.regla.clase === "fijo") imp = Math.round(Math.max(0, g.valor) * (g.regla.pct || 0) / 100);
    g.impuesto = imp; total += imp;
  });
  return { total: total, porRegla: porRegla, sinRegla: sinRegla };
}

function agrupar(S, corte, clave) {
  var mapa = {}, total = 0;
  filasVisibles(S, corte).forEach(function (r) {
    var g;
    if (clave === "tipo") { var t = tipoDe(S, r.pos); g = t ? { id: t.id, nombre: t.nombre, color: t.color } : null; }
    else if (clave === "familia") { var f = familiaDe(S, r.pos); g = f ? { id: f.id, nombre: f.nombre, color: f.color } : null; }
    else if (clave === "proveedor") { var pr = porId(S.proveedores, r.pos.providerId); g = pr ? { id: pr.id, nombre: pr.nombre, color: pr.color } : null; }
    else if (clave === "moneda") { var m = r.pos.currency || S.settings.base; g = { id: m, nombre: m, color: ["EUR","USD","AUD","GBP","CHF","JPY","CAD"].indexOf(m) * 2 + 2 }; }
    else if (clave === "riesgo") { var tr = tipoDe(S, r.pos); var n = tr ? tr.riesgo || 3 : 3; g = { id: "r" + n, nombre: "Riesgo " + n, color: [5, 11, 3, 1, 8][n - 1] }; }
    if (!g) g = { id: "__sin", nombre: clave === "proveedor" ? "Sin proveedor" : clave === "familia" ? "Sin familia" : "Sin tipo", color: 0 };
    if (!mapa[g.id]) mapa[g.id] = { grupo: g, val: 0, inv: 0, n: 0 };
    mapa[g.id].val += r.val; mapa[g.id].inv += r.inv; mapa[g.id].n++;
    total += r.val;
  });
  return Object.keys(mapa).map(function (k) {
    var x = mapa[k]; x.peso = total ? x.val / total * 100 : 0; x.ben = x.val - x.inv; return x;
  }).sort(function (a, b) { return b.val - a.val; });
}

/* Cambio entre dos cortes, partido en lo que pusiste tú y lo que hizo el mercado.
   Tuyo = dinero que entró o salió de tu bolsillo. La ganancia de una venta es del mercado aunque
   acabe en tu cuenta, y una retirada saca el importe entero, no solo su coste.
   Se suma tramo a tramo entre cortes seguidos: cada tramo usa lo que su foto ya incluía. */
function cambioEntre(S, a, b) {
  var ta = totales(S, a), tb = totales(S, b), realizado = 0;
  if (b) {
    var cs = cortesOrdenados(S), ia = a ? cs.indexOf(a) : -1, ib = cs.indexOf(b);
    if (ib < 0) { realizado = flujosDesde(S, a, b.date).realizado; }   /* b aún no guardado (cierre de mes) */
    else for (var i = Math.max(ia, 0) + (a ? 1 : 0); i <= ib; i++) {
      var prev = i > 0 ? cs[i - 1] : null;
      if (!a && i === 0) continue;
      realizado += flujosDesde(S, prev, cs[i].date, null, cs[i]).realizado;
    }
  }
  /* Dividendos e intereses cobrados en el tramo: entraron en tu cuenta, pero los ganó tu dinero, no tu bolsillo. */
  var rend = b ? rendimientosEntre(S, a ? a.date : null, b.date) : 0;
  var aportado = (tb.inv - ta.inv) - realizado - rend;
  return { total: tb.val - ta.val, aportado: aportado, tuyo: aportado, mercado: (tb.val - ta.val) - aportado, realizado: realizado, rendimientos: rend,
    comisiones: b ? comisionesEntre(S, a ? a.date : null, b.date) : 0 };
}
/* Lo cobrado en dividendos e intereses (neto) entre dos fechas: (desde, hasta]. soloInversiones: solo los que salen
   de una posición de inversión, en bruto (para la rentabilidad de lo invertido). */
function rendimientosEntre(S, desde, hasta, soloInversiones) {
  return (S.ingresos || []).reduce(function (a2, i) {
    if (!esFuenteAhorro(S, i.sourceId) || (desde && i.date <= desde) || i.date > hasta || esPractica(S, i.posId)) return a2;
    if (soloInversiones) { var p = porId(S.posiciones, i.posId); if (!p || esParado(S, p)) return a2; return a2 + brutoIngreso(i); }
    return a2 + (i.net || 0);
  }, 0);
}

/* Coste medio: ya no decide las ventas (manda FIFO); se queda por compatibilidad. */

function costeMedio(S, posId, hasta, excluirId) {
  var u = 0, c = 0;
  S.movimientos.filter(function (m) { return m.posId === posId && m.id !== excluirId && (!hasta || m.date <= hasta); })
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; })
    .forEach(function (m) {
      var un = m.units || 0;
      if ((m.kind === "buy" || m.kind === "in") && un > 0) { u += un; c += m.amount; }
      else if ((m.kind === "sell" || m.kind === "out") && un > 0 && u > 0) {
        var vend = Math.min(un, u); c -= Math.round(c / u * vend); u -= vend;
      }
    });
  return { units: u, cost: c, medio: u > 0 ? c / u : 0 };
}

/* ---------- Ventas: FIFO, como Hacienda ----------
   Cada compra con participaciones es un lote (fecha, participaciones, coste). Al vender salen primero
   las más antiguas. Un traspaso entre fondos se lleva sus lotes con la fecha y el coste de origen
   (la antigüedad se conserva); las participaciones que entran se reparten en proporción.
   Una posición que empezó con una foto (sin compra apuntada) arranca con un lote de esa foto. */
function lotesTodos(S, hasta, excluirId) {
  var L = {}, cx = contextoUds(S, excluirId);
  var ev = S.movimientos.filter(function (m) { return m.id !== excluirId && (!hasta || m.date <= hasta); }).slice().sort(ordenMovs);
  /* Lote inicial: lo que la primera foto con participaciones tiene y tus movimientos anteriores no explican
     (lo que ya tenías al empezar). Es el lote más antiguo. */
  var semillas = [], vistas = {};
  cortesOrdenados(S).forEach(function (c) {
    Object.keys(c.v).forEach(function (id) {
      if (vistas[id] || (hasta && c.date > hasta)) return;
      var e = c.v[id]; if (!(e.units > 0)) return;
      vistas[id] = true;
      var u = 0, cst = 0, primera = c.date;
      ev.forEach(function (m) {
        if (esPosterior(m, c)) return;
        var a = cx.uds(m, "entra"), b = cx.uds(m, "sale"), d = 0;
        if (a.id === id && a.u > 0) { d += a.u; cst += pagaAparte(S, m) ? flujoMov(S, m) : m.amount; }
        if (b.id === id && b.u > 0) d -= b.u;
        if (d) { u += d; if (m.date < primera) primera = m.date; }
      });
      var u0 = e.units - u; if (u0 <= 1e-9) return;
      semillas.push({ posId: id, date: primera, u: u0, c: Math.max(0, (e.inv || 0) - cst), semilla: true });
    });
  });
  semillas.forEach(function (x) { ev.push(x); });
  /* Si en una foto posterior corriges las participaciones (lo que dice tu banco), los lotes se reescalan
     para sumar esa cifra: lo que pagaste no cambia, solo cuántas participaciones tiene cada lote. */
  var cs0 = cortesOrdenados(S);
  cs0.forEach(function (c) {
    if (hasta && c.date > hasta) return;
    Object.keys(c.v).forEach(function (id) {
      var e = c.v[id]; if (!(e.units > 0) || !vistas[id]) return;
      var tarde = 0; /* movimientos con fecha anterior a la foto pero apuntados después: la foto no los contaba */
      ev.forEach(function (m) {
        if (m.semilla || m.ajuste || m.date > c.date || !esPosterior(m, c)) return;
        tarde += deltaUds(cx, m, id).d;
      });
      ev.push({ ajuste: true, posId: id, date: c.date, u: e.units + tarde });
    });
  });
  /* Mismo día: primero el lote inicial, luego los movimientos y al final los ajustes de la foto. */
  var rango = function (x) { return x.semilla ? 0 : x.ajuste ? 2 : 1; };
  ev.sort(function (a, b) { if (a.date !== b.date) return a.date < b.date ? -1 : 1; return rango(a) - rango(b); });
  function lista(id) { return L[id] || (L[id] = []); }
  function sacar(id, u) {
    var l = lista(id), fuera = [], resto = u;
    while (resto > 1e-9 && l.length) {
      var x = l[0], t = Math.min(resto, x.u), c = Math.round(x.c * t / x.u);
      fuera.push({ u: t, c: c, d: x.d }); x.u -= t; x.c -= c; resto -= t;
      if (x.u <= 1e-9) l.shift();
    }
    return { lotes: fuera, falta: resto > 1e-9 ? resto : 0, coste: fuera.reduce(function (a2, y) { return a2 + y.c; }, 0) };
  }
  ev.forEach(function (m) {
    if (m.semilla) { lista(m.posId).push({ u: m.u, c: m.c, d: m.date }); return; }
    if (m.ajuste) {
      var l = lista(m.posId), tot = l.reduce(function (a2, x) { return a2 + x.u; }, 0);
      if (tot > 1e-9 && Math.abs(tot - m.u) > 1e-6) { var f = m.u / tot; l.forEach(function (x) { x.u *= f; }); }
      return;
    }
    var ent = cx.uds(m, "entra"), sal = cx.uds(m, "sale");
    if ((m.kind === "buy" || m.kind === "in") && ent.u > 0) lista(m.posId).push({ u: ent.u, c: flujoMov(S, m), d: m.date, est: ent.est }); /* la comisión de compra es coste */
    else if ((m.kind === "sell" || m.kind === "out") && sal.u > 0) sacar(m.posId, sal.u);
    else if (m.kind === "move") {
      var salen = sal.u > 0 && m.counterId ? sacar(m.counterId, sal.u) : null;
      if (ent.u > 0) {
        if (esTraspaso(S, m) && salen && salen.lotes.length && !salen.falta) {
          var tot = salen.lotes.reduce(function (a2, y) { return a2 + y.u; }, 0);
          salen.lotes.forEach(function (y) { lista(m.posId).push({ u: ent.u * y.u / tot, c: y.c, d: y.d, est: ent.est }); });
          lista(m.posId).sort(function (x, y) { return x.d < y.d ? -1 : x.d > y.d ? 1 : 0; });
        } else if (esTraspaso(S, m)) lista(m.posId).push({ u: ent.u, c: Math.max(0, m.amount - (m.gain || 0)), d: m.date, est: ent.est });
        else lista(m.posId).push({ u: ent.u, c: flujoMov(S, m), d: m.date, est: ent.est });
      }
    }
  });
  return L;
}
function lotes(S, posId, hasta, excluirId) { return lotesTodos(S, hasta, excluirId)[posId] || []; }
/* Coste FIFO de vender n participaciones; null si la app no conoce bastantes lotes. */
function costeFIFO(S, posId, unidades, fecha, excluirId) {
  var l = lotes(S, posId, fecha, excluirId), resto = unidades, c = 0, tiene = l.reduce(function (a2, x) { return a2 + x.u; }, 0);
  if (!(unidades > 0) || tiene + 1e-6 < unidades) return null;
  for (var i = 0; i < l.length && resto > 1e-9; i++) { var t = Math.min(resto, l[i].u); c += l[i].c * t / l[i].u; resto -= t; }
  return Math.round(c);
}

/* Ganancia propuesta para una venta. Con participaciones: FIFO, como Hacienda. Sin ellas: la parte
   proporcional del aportado según el último valor conocido (una estimación). */
function gananciaPropuesta(S, posId, importe, unidades, fecha, excluirId) {
  /* excluirId: al editar una venta, la propia venta no cuenta para calcular su coste. */
  if (unidades > 0) {
    var cf = costeFIFO(S, posId, unidades, fecha, excluirId);
    if (cf != null) return importe - cf;
  } else if (importe > 0) {
    /* Sin participaciones en una posición que sí las lleva: se estiman con el precio más cercano y se aplica FIFO. */
    var cx = contextoUds(S, excluirId), pr = cx.lleva[posId] ? cx.precio(posId, fecha || hoyISO()) : null;
    if (pr > 0) { var cfe = costeFIFO(S, posId, Math.round(importe / pr * 1e6) / 1e6, fecha, excluirId); if (cfe != null) return importe - cfe; }
  }
  var uc = cortePrevioA(S, fecha || hoyISO());
  var fl = flujosDesde(S, uc, fecha, excluirId).inv;
  var inv = fl[posId] || 0;
  var val = uc && uc.v[posId] ? uc.v[posId].val + ((fl[posId] || 0) - (uc.v[posId].inv || 0)) : inv;
  if (val <= 0) return 0;
  return importe - Math.round(inv * Math.min(1, importe / val));
}
/* ¿La ganancia saldrá exacta (FIFO) o estimada? */
function gananciaExacta(S, posId, unidades, fecha, excluirId) { return unidades > 0 && costeFIFO(S, posId, unidades, fecha, excluirId) != null; }

/* ¿Este movimiento hace aflorar una ganancia ante Hacienda? Vender, sacar dinero de una inversión,
   o moverlo a otro sitio sin ser un traspaso entre fondos (un ETF o una acción no se pueden traspasar). */
function esRealizacion(S, m) {
  if (m.tributa === false) return false;
  if (esPractica(S, m.kind === "move" ? m.counterId : m.posId)) return false; /* lo de práctica no va a Hacienda */
  if (m.kind === "sell") return true;
  if (m.kind === "out") return m.gain != null;
  if (m.kind === "move") { var o = porId(S.posiciones, m.counterId); return m.gain != null && !!o && !esParado(S, o) && !esTraspaso(S, m); }
  return false;
}
function reglaMov(S, m) {
  var id = m.kind === "move" ? m.counterId : m.posId, p = porId(S.posiciones, id);
  return p ? reglaDe(S, p, perfilEn(S, m.date)) : null;
}
/* ---------- Base del ahorro, como la hace Hacienda ----------
   Dos cajones: ganancias y pérdidas de vender (GP) y rendimientos del capital (dividendos, intereses: RCM).
   · Cada cajón suma su año. Si las ventas acaban en pérdida, restan de los dividendos e intereses hasta el 25 % de estos.
   · Lo que sobra se arrastra 4 años: primero contra ganancias de venta y luego, hasta el 25 %, contra dividendos e intereses.
   · La base es la suma de lo que queda, y los tramos (19–30 %) se aplican al total. */
function esFuenteAhorro(S, sourceId) { var f = porId(S.fuentes || [], sourceId); return !!(f && f.ahorro); }
function brutoIngreso(i) {
  if (i.gross != null) return i.gross;
  if (i.ret > 0 && i.ret < 100) return Math.round(i.net / (1 - i.ret / 100));
  return i.net || 0;
}
/* Dividendos e intereses de un año (bruto y lo que ya te retuvieron). */
function rendimientosAnio(S, anio) {
  var r = { bruto: 0, retenido: 0, neto: 0, lista: [] };
  (S.ingresos || []).forEach(function (i) {
    if (!esFuenteAhorro(S, i.sourceId) || i.date.slice(0, 4) !== String(anio) || esPractica(S, i.posId)) return;
    var b = brutoIngreso(i); r.bruto += b; r.neto += i.net || 0; r.retenido += Math.max(0, b - (i.net || 0)); r.lista.push(i);
  });
  return r;
}
function netosAhorro(S, excluirId, soloAuto) {
  var por = {};
  S.movimientos.forEach(function (m) {
    if (m.id === excluirId || !esRealizacion(S, m) || (soloAuto && m.taxManual && (m.gain || 0) >= 0)) return;
    var r = reglaMov(S, m); if (!r || r.clase !== "tramos") return;
    var y = m.date.slice(0, 4); por[y] = (por[y] || 0) + (m.gain || 0);
  });
  return por;
}
/* o: { excluirId, extra (ganancia de una venta que aún no está apuntada), soloAuto } */
function compensacionAhorro(S, anio, o) {
  o = o || {}; anio = Number(anio);
  var gpA = netosAhorro(S, o.excluirId, o.soloAuto), rcmA = {};
  (S.ingresos || []).forEach(function (i) { if (esFuenteAhorro(S, i.sourceId) && !esPractica(S, i.posId)) { var y = i.date.slice(0, 4); rcmA[y] = (rcmA[y] || 0) + brutoIngreso(i); } });
  var anios = Object.keys(gpA).concat(Object.keys(rcmA)).map(Number).sort();
  var bolsas = [], res = null;
  for (var y = anios.length ? Math.min(anios[0], anio) : anio; y <= anio; y++) {
    bolsas = bolsas.filter(function (bb) { return y - bb.anio <= 4 && bb.resto > 0; });
    var antes = bolsas.reduce(function (s2, bb) { return s2 + bb.resto; }, 0);
    var gp = (gpA[String(y)] || 0) + (y === anio ? (o.extra || 0) : 0), rcm = Math.max(0, rcmA[String(y)] || 0);
    var limite = Math.round(rcm * 0.25), cruzada = 0, deAnt = 0, perdidaNueva = 0;
    if (gp < 0) { cruzada = Math.min(-gp, limite); limite -= cruzada; perdidaNueva = -gp - cruzada; }
    var gpPos = Math.max(0, gp), rcmRest = rcm - cruzada;
    bolsas.forEach(function (bb) { var u = Math.min(bb.resto, gpPos); bb.resto -= u; gpPos -= u; deAnt += u; });
    bolsas.forEach(function (bb) { var u = Math.min(bb.resto, limite); bb.resto -= u; limite -= u; rcmRest -= u; deAnt += u; });
    if (perdidaNueva) bolsas.push({ anio: y, resto: perdidaNueva });
    if (y === anio) res = { gp: gp, rcm: rcm, cruzada: cruzada, deAnteriores: deAnt, base: gpPos + rcmRest, pendientesAntes: antes, perdidaNueva: perdidaNueva,
      pendientesDespues: bolsas.filter(function (bb) { return bb.resto > 0; }).reduce(function (s2, bb) { return s2 + bb.resto; }, 0) };
  }
  return res;
}
function reglaTramos(S, fecha) { var p = perfilEn(S, fecha || hoyISO()); return p.reglas.filter(function (r) { return r.clase === "tramos"; })[0] || null; }
function perdidasPendientes(S, anio, excluirId) {
  var c = compensacionAhorro(S, anio, { excluirId: excluirId });
  return { total: c.pendientesAntes };
}

/* Impuesto estimado de una venta o retirada, con la regla Tributa de la posición en esa fecha. Siempre es una estimación.
   Ahorro: lo que esta venta AÑADE a la factura del año (tramos sobre la base del ahorro, con todo compensado).
   Plan de pensiones: porcentaje fijo sobre lo rescatado (en realidad suma a tu nómina a tu tipo marginal). */
function impuestoEstimado(S, posId, importe, ganancia, fecha, excluirId) {
  var p = porId(S.posiciones, posId); if (!p || esParado(S, p)) return { importe: 0, regla: null, tributa: false };
  fecha = fecha || hoyISO();
  var regla = reglaDe(S, p, perfilEn(S, fecha));
  if (!regla || regla.clase === "exento") return { importe: 0, regla: regla, tributa: false };
  if (regla.clase === "fijo") return { importe: Math.round(importe * (regla.pct || 0) / 100), regla: regla, tributa: true };
  if (regla.clase !== "tramos") return { importe: 0, regla: regla, tributa: true };
  var y = fecha.slice(0, 4), c0 = compensacionAhorro(S, y, { excluirId: excluirId }), c1 = compensacionAhorro(S, y, { excluirId: excluirId, extra: ganancia || 0 });
  return { importe: Math.max(0, impuestoTramos(c1.base, regla.tramos) - impuestoTramos(c0.base, regla.tramos)), regla: regla, tributa: true,
    otros: c0.gp, pendientes: c0.pendientesAntes, rcm: c0.rcm };
}
/* La declaración de un año: ventas y retiradas que tributan, dividendos e intereses, compensaciones y lo ya retenido.
   Lo que Joan corrige a mano (lo que le retuvieron de verdad en una venta) manda sobre la estimación. */
function gananciasRealizadas(S, anio) {
  var ventas = S.movimientos.filter(function (m) {
    return esRealizacion(S, m) && (!anio || m.date.slice(0, 4) === String(anio));
  }).sort(ordenMovs);
  var porRegla = {}, total = 0, manual = 0;
  ventas.forEach(function (m) {
    var regla = reglaMov(S, m);
    var k = regla ? regla.id : "__";
    if (!porRegla[k]) porRegla[k] = { regla: regla, ganancia: 0, importe: 0, manual: 0, gananciaAuto: 0, ganancias: 0, perdidas: 0 };
    var g = m.gain || 0;
    total += g; porRegla[k].ganancia += g;
    if (g >= 0) porRegla[k].ganancias += g; else porRegla[k].perdidas += -g;
    if (m.taxManual) { porRegla[k].manual += m.tax || 0; manual += m.tax || 0; return; }
    porRegla[k].importe += m.amount; porRegla[k].gananciaAuto += g;
  });
  var rend = anio ? rendimientosAnio(S, anio) : { bruto: 0, retenido: 0, neto: 0, lista: [] };
  if (anio && rend.bruto > 0) {
    var rt = reglaTramos(S, anio + "-12-31");
    if (rt && !Object.keys(porRegla).some(function (k) { return porRegla[k].regla && porRegla[k].regla.clase === "tramos"; }))
      porRegla[rt.id] = { regla: rt, ganancia: 0, importe: 0, manual: 0, gananciaAuto: 0, ganancias: 0, perdidas: 0 };
  }
  var imp = 0, c = anio ? compensacionAhorro(S, anio, { soloAuto: true }) : null;
  Object.keys(porRegla).forEach(function (k) {
    var g = porRegla[k];
    if (g.regla && g.regla.clase === "tramos") {
      if (c) { g.compensado = c.deAnteriores; g.cruzada = c.cruzada; g.rcm = c.rcm; g.base = c.base; g.perdidaQueSeArrastra = c.perdidaNueva; g.impuesto = impuestoTramos(c.base, g.regla.tramos); }
      else g.impuesto = impuestoTramos(g.gananciaAuto, g.regla.tramos);
    }
    else if (g.regla && g.regla.clase === "fijo") g.impuesto = Math.round(g.importe * (g.regla.pct || 0) / 100);
    else g.impuesto = 0;
    g.impuesto += g.manual;
    imp += g.impuesto;
  });
  return { ventas: ventas, ganancia: total, impuesto: imp, porRegla: porRegla, manual: manual, rendimientos: rend, retenido: rend.retenido,
    aPagar: imp - rend.retenido, pendientes: c ? { total: c.pendientesAntes } : { total: 0 } };
}
/* Años con ventas o retiradas (para elegir de qué año ver la declaración). */
function aniosConVentas(S) {
  var a = {}; S.movimientos.forEach(function (m) { if (esRealizacion(S, m) || (m.kind === "sell" || (m.kind === "out" && !m.cargo))) a[m.date.slice(0, 4)] = 1; });
  (S.ingresos || []).forEach(function (i) { if (esFuenteAhorro(S, i.sourceId)) a[i.date.slice(0, 4)] = 1; });
  return Object.keys(a).sort().reverse();
}

/* ---------- Avisos y «lo próximo» ---------- */

function diasDesdeUltimoCorte(S) { var u = ultimoCorte(S); return u ? Math.max(0, diasEntre(u.date, hoyISO())) : null; }
function movimientosPendientes(S) { var u = ultimoCorte(S); return S.movimientos.filter(function (m) { return esPosterior(m, u); }); }

/* Cada cuánto actualiza Joan una posición (cada mes por defecto). Las trimestrales y anuales
   la foto mensual las salta solas mientras no les toque, salvo que les haya entrado o salido dinero. */
var CADA = [["mes", "Cada mes"], ["trimestre", "Cada trimestre"], ["anio", "Cada año"]];
function ultimaActualizacion(S, posId, antesDe) {
  var cs = cortesOrdenados(S).filter(function (c) { return (!antesDe || c.date <= antesDe) && c.v[posId] && !c.v[posId].stale; });
  return cs.length ? cs[cs.length - 1].date : null;
}
function tocaActualizar(S, fila, fecha) {
  var cada = fila.pos.cada || "mes";
  if (cada === "mes" || !fila.anterior || fila.flujo) return true;
  var u = ultimaActualizacion(S, fila.pos.id, fecha); if (!u) return true;
  return diasEntre(u, fecha) >= (cada === "trimestre" ? 85 : 350);
}
/* Revisión anual del motivo: la posición activa con motivo que lleva más de un año sin revisarlo. */
function motivoPorRevisar(S, hoy) {
  hoy = hoy || hoyISO();
  var cands = S.posiciones.filter(function (p) { return p.active && !p.candidata && (p.motivo || "").trim(); }).map(function (p) {
    var desde = p.motivoRevisado || (p.createdAt ? p.createdAt.slice(0, 10) : null);
    if (!desde) { var c = cortesOrdenados(S).filter(function (x) { return x.v[p.id]; })[0]; desde = c ? c.date : null; }
    return { pos: p, desde: desde };
  }).filter(function (x) { return x.desde && diasEntre(x.desde, hoy) >= 365; }).sort(function (a, b) { return a.desde < b.desde ? -1 : 1; });
  return cands[0] || null;
}
/* De qué mes es una foto: la que se hace en la primera semana del mes retrata el mes que acaba de terminar. */
function mesDeFoto(iso) {
  var d = fechaDe(iso); if (d.getDate() <= 7) d.setDate(0);
  return ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][d.getMonth()];
}
/* 2.12 · Qué pediría hoy la foto: las que hay que teclear, las que lleva Yahoo y las que no tocan (trimestrales, anuales).
   La misma cuenta que hace la foto al abrirse (flujoCorte · cargarFilas). */
function planFoto(S, fecha) {
  fecha = fecha || hoyISO();
  var prev = cortePrevioA(S, fecha), mano = [], autos = [], saltadas = [];
  propuestaCorte(S, fecha).forEach(function (r) {
    var a = autoDe(S, r.pos, prev, fecha);
    if (a && !a.falta) autos.push(r.pos.id);
    else if (!tocaActualizar(S, r, fecha)) saltadas.push(r.pos.id);
    else mano.push(r.pos.id);
  });
  if (!mano.length && saltadas.length && !autos.length) { mano = saltadas; saltadas = []; }
  return { mano: mano, autos: autos, saltadas: saltadas };
}
/* 2.12 · Aportaciones periódicas: el día que toca este mes (el 31 en febrero es el 28 o el 29). */
function diaAportacion(pl, mes) {
  var y = +mes.slice(0, 4), m = +mes.slice(5, 7), ult = new Date(y, m, 0).getDate();
  return mes + "-" + String(Math.min(Math.max(1, pl.dia | 0), ult)).padStart(2, "0");
}
/* Las que tocan este mes y aún no tienen respuesta. Si ya la apuntaste a mano, no se pregunta. Solo aportaciones a posiciones
   tuyas (invariante 3: no es un control de gastos). [{ pl, fecha }] */
function aportacionesPendientes(S, hoy) {
  hoy = hoy || hoyISO(); var mes = hoy.slice(0, 7);
  return (S.plantillas || []).filter(function (pl) {
    if (!(pl.dia >= 1) || !(pl.amount > 0)) return false;
    var p = porId(S.posiciones, pl.posId); if (!p || !p.active) return false;
    if (pl.counterId) { var c = porId(S.posiciones, pl.counterId); if (!c || !c.active) return false; }
    var f = diaAportacion(pl, mes);
    if (f > hoy || (pl.desde && f < pl.desde) || (pl.meses && pl.meses[mes])) return false;
    return !S.movimientos.some(function (m) {
      return m.posId === pl.posId && (m.kind === "buy" || m.kind === "in" || m.kind === "move") && m.date.slice(0, 7) === mes && (m.counterId || null) === (pl.counterId || null);
    });
  }).map(function (pl) { return { pl: pl, fecha: diaAportacion(pl, mes) }; });
}
/* Guarda la respuesta del mes («hecha» o «no»). Se conservan los dos últimos años. */
function responderAportacion(S, plId, mes, resp) {
  var pl = porId(S.plantillas, plId); if (!pl) return false;
  pl.meses = pl.meses || {};
  if (resp) pl.meses[mes] = resp; else delete pl.meses[mes];
  Object.keys(pl.meses).sort().slice(0, -24).forEach(function (k) { delete pl.meses[k]; });
  return true;
}
/* Posiciones que necesitan un punto de partida (cifras con participaciones y sin ellas). */
function partidasPendientes(S, hoyE) {
  hoyE = hoyE || estadoAlDia(S);
  return S.posiciones.filter(function (p) { return p.active && !p.candidata && !!mezclaDe(S, p, hoyE); });
}
/* Las que lleva Yahoo pero hoy no puede: sin precio, en otra moneda o sin participaciones. Con el puente apagado no se avisa. */
function preciosQueFaltan(S) {
  var prev = ultimoCorte(S), hoy = hoyISO();
  return S.posiciones.filter(function (p) { return p.active && !p.candidata && cuentaYahoo(S, p); })
    .map(function (p) { return { pos: p, a: autoDe(S, p, prev, hoy) }; })
    .filter(function (x) { return x.a && x.a.falta && x.a.falta !== "apagado"; });
}
/* «Lo próximo» (2.12 · mejora 12): todo lo pendiente, ordenado por prioridad (prio). Inicio enseña tres y «Ver todo». */
function loProximo(S) {
  var l = [];
  var d = diasDesdeUltimoCorte(S);
  if (!S.posiciones.length) { /* el estado vacío de Inicio ya lo pide */ }
  else if (d == null) l.push({ id: "corte", prio: 10, texto: "Haz tu primera foto: apunta lo que vale cada cosa", boton: "Hacer la foto", accion: "corte" });
  else {
    /* 2.4 · 6.1: toca si no hay foto de este mes (la primera semana cuenta para el anterior) o si hace más de los días de aviso. */
    var claveMes = function (iso) { var x = fechaDe(iso); if (x.getDate() <= 7) x.setDate(0); return x.getFullYear() * 12 + x.getMonth(); };
    var hayEste = S.cortes.some(function (c) { return claveMes(c.date) === claveMes(hoyISO()); });
    if (d > S.settings.avisoDias || !hayEste) {
      /* 2.12 · El tiempo cuenta solo las que hay que teclear; si no hay ninguna, se guarda directamente. */
      var pf = planFoto(S), nM = pf.mano.length, nA = pf.autos.length, mins = Math.max(1, Math.round(nM * 20 / 60));
      if (!nM && nA) l.push({ id: "corte", prio: 10, texto: "Tu foto de " + mesDeFoto(hoyISO()) + " está lista", sub: "La lleva " + fuentesPrecio(automaticas(S)) + ": " + nA + (nA === 1 ? " posición" : " posiciones") + ", sin teclear nada", boton: "Guardar la foto", accion: "corte" });
      else l.push({ id: "corte", prio: 10, texto: "Toca la foto de " + mesDeFoto(hoyISO()), sub: nM ? nM + " a mano · " + mins + (mins === 1 ? " minuto" : " minutos") + (nA ? " · " + nA + " con " + fuentesPrecio(automaticas(S)) : "") : "", boton: "Hacer la foto", accion: "corte" });
    }
  }
  aportacionesPendientes(S).forEach(function (x) {
    var p = porId(S.posiciones, x.pl.posId), c = x.pl.counterId && porId(S.posiciones, x.pl.counterId);
    l.push({ id: "apo" + x.pl.id, prio: 20, tipo: "aportacion", plId: x.pl.id, texto: "¿Hecha tu aportación de " + dinero(x.pl.amount, S.settings.base, 0) + " a " + p.name + "?",
      sub: "Cada mes, el día " + x.pl.dia + (c ? " · desde " + c.name : " · dinero nuevo"), accion: "apoSi:" + x.pl.id });
  });
  cargosPendientes(S).forEach(function (x) {
    l.push({ id: "cargo" + x.pos.id, prio: 25, tipo: "cargo", posId: x.pos.id, texto: "¿Te han cobrado la comisión de " + x.pos.name + "? ≈ " + dinero(x.importe, S.settings.base, 2),
      sub: "Tocaba el " + +x.fecha.slice(8) + "/" + +x.fecha.slice(5, 7) + " · desde " + x.de.name, accion: "cargoSi:" + x.pos.id });
  });
  var pp = partidasPendientes(S);
  if (pp.length) l.push({ id: "partidas", prio: 30, texto: pp.length === 1 ? pp[0].name + " necesita su punto de partida" : pp.length + " posiciones necesitan su punto de partida",
    sub: "Participaciones y precio medio, una por pantalla", boton: "Fijarlos", accion: "partidas" });
  var copia = S.lastBackup ? diasEntre(fechaLocal(S.lastBackup), hoyISO()) : null;
  if (S.cortes.length && (copia == null || copia > 45)) l.push({ id: "copia", prio: 40, texto: copia == null ? "Aún no has guardado ninguna copia" : "Tu última copia tiene " + copia + " días", boton: "Guardar la copia", accion: "copia" });
  var pq = preciosQueFaltan(S);
  if (pq.length) {
    var motivo = { "sin precio": fuentePrecio(pq[0].pos) + " no ha traído su precio", "otra moneda": fuentePrecio(pq[0].pos) + " da el precio en otra moneda", "sin participaciones": "le faltan las participaciones" };
    l.push(pq.length === 1 ? { id: "precios", prio: 60, texto: "Precio de " + pq[0].pos.name + " sin llegar", sub: motivo[pq[0].a.falta] || "Revísala", accion: "verPos:" + pq[0].pos.id }
      : { id: "precios", prio: 60, texto: pq.length + " precios sin llegar", sub: pq.map(function (x) { return x.pos.name; }).join(", ").slice(0, 70), accion: "tab:patrimonio" });
  }
  S.settings.monedas.forEach(function (m) {
    if (m === S.settings.base) return;
    var f = S.settings.fx[m];
    if (!f) l.push({ id: "fx" + m, prio: 70, texto: "Falta el cambio de " + m, accion: "monedas" });
  });
  /* 2.4: lo apartado que no cabe, o dos objetivos que quieren la misma posición entera. */
  avisosApartados(S).slice(0, 1).forEach(function (av) {
    l.push(av.conflicto ? { id: "ap" + av.posId, prio: 80, texto: av.pos.name + " ya es entera para " + av.de.titulo, sub: av.objetivo.titulo + " no cuenta nada: aparta una parte", accion: "verObj:" + av.objetivo.id }
      : { id: "ap" + av.posId, prio: 80, texto: "Lo apartado no cabe en " + av.pos.name, sub: "Has apartado " + agrupar3(String(Math.round(av.importes / 100))) + " € y tiene " + agrupar3(String(Math.round(av.val / 100))) + " €", accion: "verPos:" + av.posId });
  });
  return ordenarProximo(l);
}
function ordenarProximo(l) { return l.map(function (x, k) { return [x, k]; }).sort(function (a, b) { return (a[0].prio || 99) - (b[0].prio || 99) || a[1] - b[1]; }).map(function (z) { return z[0]; }); }

/* Meses seguidos con al menos un corte, contando hacia atrás desde el mes actual o el anterior. */
function racha(S) {
  var meses = {};
  S.cortes.forEach(function (c) { meses[c.date.slice(0, 7)] = 1; });
  var d = new Date(), n = 0;
  d.setDate(1); /* el día 31 menos un mes no puede saltar al mes siguiente */
  var ym = function (x) { return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0"); };
  if (!meses[ym(d)]) d.setMonth(d.getMonth() - 1);
  while (meses[ym(d)]) { n++; d.setMonth(d.getMonth() - 1); }
  return n;
}

/* ---------- Reorganizar sin mover el patrimonio ---------- */

/* Borra un tipo pasando sus posiciones a otro. El patrimonio no se mueve: solo cambia la etiqueta. */
function borrarTipo(S, tipoId, destinoId) {
  S.posiciones.forEach(function (p) { if (p.tipoId === tipoId) p.tipoId = destinoId; });
  S.tipos = S.tipos.filter(function (t) { return t.id !== tipoId; });
}
function borrarFamilia(S, famId, destinoId) {
  S.tipos.forEach(function (t) { if (t.familiaId === famId) t.familiaId = destinoId || null; });
  S.familias = S.familias.filter(function (f) { return f.id !== famId; });
}

/* Cambiar de perfil fiscal: devuelve las posiciones cuya regla no existe en el nuevo. */
function reglasHuerfanas(S, perfil) {
  return S.posiciones.filter(function (p) { return !reglaDe(S, p, perfil); });
}

/* ---------- Migración desde la v1 (JSON VERSION 4) ---------- */

var COLOR_V1 = function (slot) { return slot || 1; };

function desdeV1(v1) {
  if (!v1 || !Array.isArray(v1.positions) || !Array.isArray(v1.snapshots)) throw new Error("No parece una copia de M1M0NEY 1");
  var S = estadoVacio();
  S.onboarded = true;
  var cent = function (x) { return Math.round(parseNum(x) * 100); };
  var cats = v1.cats && v1.cats.length ? v1.cats : [];
  var famRF = { id: uid("f"), nombre: "Renta fija", color: 7 }, famRV = { id: uid("f"), nombre: "Renta variable", color: 2 },
      famLiq = { id: uid("f"), nombre: "Liquidez", color: 5 };
  S.familias = [famRV, famRF, famLiq];
  /* En la v1 el riesgo estaba en cada posición. La familia de un tipo = el riesgo mayoritario de sus posiciones. */
  S.tipos = cats.map(function (c) {
    var ps = v1.positions.filter(function (p) { return p.cat === c.id; });
    var fija = ps.filter(function (p) { return p.risk === "fija"; }).length;
    var fam = c.cash ? famLiq : (fija > ps.length - fija ? famRF : famRV);
    return { id: "t-" + c.id, nombre: c.name, familiaId: fam.id, color: COLOR_V1(c.slot), icono: c.cash ? "banco" : "grafica",
             forma: "circulo", riesgo: c.cash ? 1 : 3, parado: !!c.cash, regla: c.cash ? "exento" : "ahorro" };
  });
  S.proveedores = (v1.accounts || []).map(function (a, i) {
    return { id: a.id, nombre: a.name, clase: a.kind || "Otro", color: (i % NCOLORES) + 1, icono: "edificio" };
  });
  S.posiciones = v1.positions.map(function (p) {
    return { id: p.id, name: p.name, tipoId: "t-" + p.cat, providerId: p.accountId || null, currency: "EUR",
             desc: "", motivo: "", icono: null, forma: null, fotos: [], candidata: false, active: p.active !== false,
             createdAt: v1.updatedAt || new Date().toISOString() };
  });
  S.cortes = v1.snapshots.map(function (c) {
    var v = {};
    Object.keys(c.v || {}).forEach(function (pid) {
      var e = c.v[pid]; v[pid] = { val: cent(e.val), inv: cent(e.inv), nat: cent(e.val) };
    });
    return { id: c.id, date: c.date, createdAt: c.createdAt || (c.date + "T12:00:00.000Z"), note: c.note || null, fx: {}, v: v };
  });
  var KIND = { BUY: "buy", SELL: "sell", TRANSFER: "move", DEPOSIT: "in", WITHDRAW: "out" };
  S.movimientos = (v1.ops || []).map(function (o) {
    return { id: o.id, date: o.date, createdAt: o.createdAt || (o.date + "T12:00:00.000Z"), kind: KIND[o.type] || "in",
             amount: cent(o.amount), currency: "EUR", posId: o.positionId || null, counterId: o.counterId || null,
             units: o.units ? parseNum(o.units) : null,
             gain: o.gain == null || o.gain === "" ? null : cent(o.gain), note: o.concept || o.note || "" };
  });
  var fuenteNomina = { id: uid("fi"), nombre: "Nómina", icono: "maletin" };
  if ((v1.incomes || []).length) S.fuentes.push(fuenteNomina);
  S.ingresos = (v1.incomes || []).filter(function (i) { return !i.excluded; }).map(function (i) {
    return { id: i.id || uid("i"), date: (i.ym || hoyISO().slice(0, 7)) + "-01", sourceId: fuenteNomina.id,
             net: cent(i.net || i.gross), gross: i.gross ? cent(i.gross) : null,
             ret: i.irpf != null && i.irpf !== "" ? parseNum(i.irpf) : null, currency: "EUR", note: i.label || "" };
  });
  S.plantillas = (v1.templates || []).filter(function (t) { return t.amount; }).map(function (t) {
    return { id: t.id, posId: t.positionId, counterId: t.counterId || null, amount: cent(t.amount), nombre: t.concept || "" };
  });
  /* Los objetivos de reparto pasan a un plan de reparto por tipo (punto medio del rango). */
  var tg = v1.targets || {};
  var obj = {};
  Object.keys(tg).forEach(function (k) { if (porId(S.tipos, "t-" + k)) obj["t-" + k] = (parseNum(tg[k].min) + parseNum(tg[k].max)) / 2; });
  if (Object.keys(obj).length) S.planes.push({ id: uid("pl"), dimension: "tipo", objetivo: obj, modo: "aportar", aportacion: null, creado: hoyISO() });
  S.settings.avisoDias = v1.settings && v1.settings.avisoDias ? v1.settings.avisoDias : 35;
  if (v1.updatedAt) S.updatedAt = v1.updatedAt;
  return S;
}

/* Comprobación de la migración: patrimonio y aportado idénticos al céntimo en cada corte. */
function compararConV1(v1, S) {
  var dif = [];
  v1.snapshots.forEach(function (c) {
    var val = 0, inv = 0;
    Object.keys(c.v || {}).forEach(function (k) { val += Math.round(parseNum(c.v[k].val) * 100); inv += Math.round(parseNum(c.v[k].inv) * 100); });
    var t = totales(S, porId(S.cortes, c.id));
    if (t.val !== val || t.inv !== inv) dif.push({ date: c.date, v1: { val: val, inv: inv }, v2: { val: t.val, inv: t.inv } });
  });
  return dif;
}

/* ---------- Validación y saneado al cargar ---------- */

/* Comisiones bien formadas: números positivos; el cobro periódico necesita cada cuánto y desde cuándo. */
function limpiarCom(x) {
  if (!x || typeof x !== "object" || Array.isArray(x)) return null;
  var n = function (v) { var y = Number(v); return isFinite(y) && y > 0 ? y : 0; };
  var regla = function (r, pctMax) {
    if (!r || typeof r !== "object") return null;
    var o = {}; if (n(r.pct)) o.pct = Math.min(n(r.pct), pctMax || 100);
    ["fijo", "min", "max"].forEach(function (k) { if (n(r[k])) o[k] = Math.round(n(r[k])); });
    return Object.keys(o).length ? o : null;
  };
  var out = {}, c = regla(x.compra, 100), v = regla(x.venta, 100), g = x.cargo;
  if (c) out.compra = c; if (v) out.venta = v;
  if (g && typeof g === "object" && [1, 3, 6, 12].indexOf(Number(g.cada)) >= 0 && /^\d{4}-\d\d-\d\d$/.test(g.desde || "")) {
    var r = regla(g, 100);
    if (r) { r.cada = Number(g.cada); r.desde = g.desde; if (typeof g.de === "string" && g.de) r.de = g.de;
      if (g.hechas && typeof g.hechas === "object" && !Array.isArray(g.hechas)) { var h = {}; Object.keys(g.hechas).forEach(function (k) { if (/^\d{4}-\d\d-\d\d$/.test(k)) h[k] = String(g.hechas[k]).slice(0, 40); }); if (Object.keys(h).length) r.hechas = h; }
      out.cargo = r; }
  }
  if (n(x.ter)) out.ter = Math.min(n(x.ter), 20);
  return Object.keys(out).length ? out : null;
}
function sanear(S) {
  if (!S || typeof S !== "object" || Array.isArray(S)) throw new Error("formato");
  /* Listas y números con el tipo que toca: una copia dañada o editada a mano no puede dejar cifras como «0abc». */
  var LISTAS = ["familias", "tipos", "proveedores", "posiciones", "cortes", "movimientos", "ingresos", "fuentes", "plantillas", "planes", "areas", "objetivos", "ideas", "trazos", "lienzo", "mezclas", "perfiles"];
  LISTAS.forEach(function (k) { if (S[k] != null && !Array.isArray(S[k])) S[k] = []; if (Array.isArray(S[k])) S[k] = S[k].filter(function (x) { return x && typeof x === "object"; }); });
  /* 2.12 · Aportación periódica: día del mes (1–31) y respuestas por mes. */
  (S.plantillas || []).forEach(function (pl) {
    if (pl.dia != null) { var dd = parseInt(pl.dia, 10); if (dd >= 1 && dd <= 31) pl.dia = dd; else delete pl.dia; }
    if (pl.meses != null && (typeof pl.meses !== "object" || Array.isArray(pl.meses))) delete pl.meses;
    if (pl.desde != null && !/^\d{4}-\d{2}-\d{2}$/.test(pl.desde)) delete pl.desde;
  });
  if (S.settings != null && (typeof S.settings !== "object" || Array.isArray(S.settings))) S.settings = null;
  var num = function (v) { if (v == null || v === "") return v == null ? v : null; var n = typeof v === "number" ? v : Number(v); return isFinite(n) ? n : 0; };
  (S.cortes || []).forEach(function (c) {
    if (!c.v || typeof c.v !== "object") c.v = {};
    Object.keys(c.v).forEach(function (id) { var e = c.v[id]; if (!e || typeof e !== "object") { delete c.v[id]; return; } ["val", "inv", "nat", "units", "unitPrice"].forEach(function (k) { if (k in e) e[k] = num(e[k]); }); });
  });
  (S.movimientos || []).forEach(function (m) {
    ["amount", "nat", "units", "unitsSrc", "gain", "tax", "fee"].forEach(function (k) { if (k in m) m[k] = num(m[k]); });
    if (m.fee != null && !(m.fee > 0)) delete m.fee;
    if (m.cargo != null && !(m.cargo === true && m.kind === "out")) delete m.cargo;
    if (!m.cargo) delete m.comPos; else { delete m.fee; m.gain = null; }
  });
  (S.ingresos || []).forEach(function (i) { ["net", "gross", "natNet", "ret"].forEach(function (k) { if (k in i) i[k] = num(i[k]); }); });
  /* 2.2: las fuentes de dividendos e intereses son rendimientos del ahorro (cuentan para Hacienda y como mercado). */
  (S && S.fuentes || []).forEach(function (f) { if (f.ahorro == null && /dividend|inter[eé]s|cup[oó]n/i.test(f.nombre || "")) f.ahorro = true; });
  var base = estadoVacio();
  Object.keys(base).forEach(function (k) { if (S[k] == null) S[k] = base[k]; });
  Object.keys(base.settings).forEach(function (k) { if (S.settings[k] == null) S.settings[k] = base.settings[k]; });
  if (!S.perfiles.length) S.perfiles = [perfilEspana()];
  (S.plantillas || []).forEach(function (pl) { if (pl.fee != null && !(Number(pl.fee) > 0)) delete pl.fee; else if (pl.fee != null) pl.fee = Math.round(Number(pl.fee)); });
  S.posiciones.forEach(function (p) { if (!p.fotos) p.fotos = []; if (p.active == null) p.active = true; if (p.practica == null) p.practica = false; });
  /* 2.10 · Código de mercado por posición { s: símbolo, n: nombre, m: moneda, x: mercado } y el puente de precios */
  S.posiciones.forEach(function (p) {
    var m = p.mercado;
    if (m == null) return;
    if (typeof m !== "object" || !/^[A-Za-z0-9.^=\-]{1,24}$/.test(String(m.s || ""))) { delete p.mercado; return; }
    p.mercado = { s: String(m.s), n: String(m.n || m.s).slice(0, 80), m: /^[A-Z]{3}$/.test(m.m || "") ? m.m : null, x: String(m.x || "").slice(0, 30) };
  });
  /* 2.13 · Comisiones de la posición */
  S.posiciones.forEach(function (p) { if (p.com != null) { var c = limpiarCom(p.com); if (c) p.com = c; else delete p.com; } });
  /* 2.10.1 · Quién lleva la cuenta: solo se guarda «mano»; sin nada, con código la lleva Yahoo. */
  S.posiciones.forEach(function (p) { if (p.cuenta !== "mano") delete p.cuenta; });
  S.posiciones.forEach(function (p) { var x = p.partida; if (x != null && !(x && /^\d{4}-\d\d-\d\d$/.test(x.f || "") && typeof x.at === "string")) delete p.partida; else if (x) p.partida = { f: x.f, at: x.at.slice(0, 30) }; });
  var pu = S.settings.puente;
  if (pu != null) S.settings.puente = typeof pu === "object" && !Array.isArray(pu) && /^https:\/\/[a-z0-9.\-]+\.workers\.dev$/i.test(String(pu.url || "")) ?
    { on: !!pu.on, url: String(pu.url), clave: String(pu.clave || "").slice(0, 60) } : null;
  /* SCHEMA 3 (2.4): apartados y objetivos a mano. */
  S.objetivos.forEach(function (o) {
    if (!o.fuente) o.fuente = { tipo: "total", ids: [] };
    if (o.fuente.tipo === "apartados" && !Array.isArray(o.fuente.partes)) o.fuente.partes = [];
    if (o.fuente.tipo === "manual" && !Array.isArray(o.fuente.manual)) o.fuente.manual = [];
  });
  /* SCHEMA 2: objetivos con lienzo, plazos y bitácora; ideas con etapas y simulación. */
  S.objetivos.forEach(function (o, i) {
    if (!o.lienzo) o.lienzo = { x: 20 + (i % 2) * 180, y: 20 + Math.floor(i / 2) * 190, w: 160, rot: [-3, 2, -1, 3][i % 4], z: i + 1 };
    if (!o.plazo) o.plazo = "sin"; if (o.repite === undefined) o.repite = null;
    if (!o.bitacora) o.bitacora = []; if (!o.fotos) o.fotos = []; if (!o.periodos) o.periodos = {};
    if (o.clase === "vida" && !o.pasos) o.pasos = [];
  });
  S.ideas.forEach(function (d) { if (!d.etapa) d.etapa = "semilla"; if (!d.fotos) d.fotos = []; if (!d.sim) d.sim = null; });
  if (!S.trazos) S.trazos = []; if (!S.lienzo) S.lienzo = [];
  /* 2.27 · Mezclas de la mesa con nombre: { id, n, g: [[posición, …], …], fuera: [posición, …], luz, forma }. Solo referencias, ninguna cifra. */
  var idsOk = function (l) { return Array.isArray(l) ? l.filter(function (x) { return typeof x === "string" && x.length < 60; }).slice(0, 60) : []; };
  if (S.settings.margenReparto != null) { var mr = Number(S.settings.margenReparto); if (isFinite(mr) && mr >= 0 && mr <= 100) S.settings.margenReparto = mr; else delete S.settings.margenReparto; }
  S.mezclas = (S.mezclas || []).filter(function (m) { return m.n && Array.isArray(m.g); }).slice(0, 30).map(function (m) {
    return { id: String(m.id || uid("mz")).replace(/[^\w\-]/g, "").slice(0, 40), n: String(m.n).slice(0, 30), g: m.g.map(idsOk).filter(function (g) { return g.length; }), fuera: idsOk(m.fuera),
      luz: /^(familia|mercado|hacienda|moneda|sitio)$/.test(m.luz) ? m.luz : "familia", forma: /^(piezas|anillo|columnas)$/.test(m.forma) ? m.forma : "piezas" };
  });
  /* 2.6 · El patio: el gasto de cada mes (un número tecleado por mes, en céntimos) y los ajustes del patio */
  var gs = {}; if (S.gastos && typeof S.gastos === "object" && !Array.isArray(S.gastos)) Object.keys(S.gastos).forEach(function (k) { var v = Math.round(Number(S.gastos[k])); if (/^\d{4}-\d{2}$/.test(k) && isFinite(v) && v >= 0) gs[k] = v; }); S.gastos = gs;
  if (S.settings.patio && typeof S.settings.patio !== "object") delete S.settings.patio;
  /* 2.9 · Dibujos del gráfico: { "serie|modo": [ { id, tipo, a:{t,v}, b?:{t,v}, c, txt? } ] } */
  var TIPOS_DIB = { tendencia: 2, rayo: 2, zona: 2, medida: 2, horizontal: 1, vertical: 1, nota: 1 }, dib = {};
  var ptoOk = function (q) { return q && typeof q === "object" && isFinite(q.t) && isFinite(q.v); };
  if (S.dibujos && typeof S.dibujos === "object" && !Array.isArray(S.dibujos)) Object.keys(S.dibujos).forEach(function (k) {
    if (!/^[\w.:\-]{1,90}\|(valor|precio)$/.test(k) || !Array.isArray(S.dibujos[k])) return;
    var l = S.dibujos[k].filter(function (o) { return o && TIPOS_DIB[o.tipo] && ptoOk(o.a) && (TIPOS_DIB[o.tipo] === 1 || ptoOk(o.b)); }).slice(0, 200).map(function (o) {
      var x = { id: String(o.id || uid("d")).replace(/[^\w\-]/g, "").slice(0, 40), tipo: o.tipo, a: { t: Math.round(o.a.t), v: Math.round(o.a.v) }, c: Math.max(0, Math.min(4, Math.round(o.c) || 0)) };
      if (TIPOS_DIB[o.tipo] === 2) x.b = { t: Math.round(o.b.t), v: Math.round(o.b.v) };
      if (o.txt) x.txt = String(o.txt).slice(0, 60);
      return x;
    });
    if (l.length) dib[k] = l;
  });
  S.dibujos = dib;
  S.schema = SCHEMA;
  /* Dinero parado: el aportado es siempre el valor. Es una propiedad del tipo. */
  S.cortes.forEach(function (c) {
    S.posiciones.forEach(function (p) { if (c.v[p.id] && esParado(S, p)) c.v[p.id].inv = c.v[p.id].val; });
  });
  return S;
}

/* ---------- Formato (es-ES) ---------- */

/* Formato español con punto de miles SIEMPRE (el navegador no lo pone en 4 cifras: «4600 €»). */
function agrupar3(entero) { return entero.replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
function numES(v, dec) {
  var neg = v < 0, s = Math.abs(v).toFixed(dec), p = s.split(".");
  return (neg ? "-" : "") + agrupar3(p[0]) + (dec ? "," + p[1] : "");
}
/* 2.9.2 · Modo incógnito (decisión de Joan, 16 dic 2026): se enciende en la pantalla del cerrojo y cada importe de dinero
   sale como «****». Los porcentajes, las participaciones y las fechas se ven. Solo afecta a la pantalla: la copia, la mudanza
   y los CSV salen siempre con las cifras reales (sinIncognito). */
var INCOG = { on: false, pausa: 0 }, INCOG_MASCARA = "****";
function incognito() { return !!INCOG.on && !INCOG.pausa; }
function sinIncognito(fn) { INCOG.pausa++; try { return fn(); } finally { INCOG.pausa--; } }
/* Títulos que escribe Joan («100.000 € de patrimonio», «Viaje de 3.000 €»): en incógnito, el importe también sale como ****. */
var RE_IMPORTE_TXT = /\d[\d.\u202f]*(?:,\d+)?\s?(?:k|mil|M)?\s?(?:€|euros?\b)/gi;
function tituloVisible(t) { t = t == null ? "" : String(t); return incognito() ? t.replace(RE_IMPORTE_TXT, INCOG_MASCARA + "\u202f€") : t; }
/* Céntimos → «1.808,50 €». dec por defecto: 0 para cifras grandes, 2 si se pide. */
function dinero(cent, moneda, dec) {
  moneda = moneda || "EUR";
  if (incognito()) return INCOG_MASCARA + "\u202f" + (moneda === "EUR" ? "€" : ((MONEDAS[moneda] || {}).simbolo || moneda));
  var n = numES(deCent(cent), dec == null ? 0 : dec);
  if (moneda === "EUR") return n + "\u202f€";
  return n + "\u202f" + ((MONEDAS[moneda] || {}).simbolo || moneda);
}
function conSigno(cent, moneda, dec) { return (cent > 0 ? "+" : cent < 0 ? "−" : "") + dinero(Math.abs(cent), moneda, dec); }
var _fPct = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
function pct(v) { return _fPct.format(v || 0) + " %"; }
function pctSigno(v) { return (v > 0 ? "+" : v < 0 ? "−" : "") + pct(Math.abs(v || 0)); }
var _fNum = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 6 });
function numTexto(n) { return n == null ? "" : _fNum.format(n); }
function centTexto(c) { return c == null ? "" : numES(deCent(c), 2); }
var _fPrecio = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
/* Precio por participación con sus decimales: 159,355 → «1,59355 €». */
function precioTxt(c, moneda) {
  moneda = moneda || "EUR";
  var sim = moneda === "EUR" ? "€" : ((MONEDAS[moneda] || {}).simbolo || moneda);
  if (incognito()) return INCOG_MASCARA + "\u202f" + sim;
  return _fPrecio.format(deCent(c)) + "\u202f" + sim;
}
function precioCampo(c) { return c == null ? "" : _fPrecio.format(deCent(c)).replace(/\./g, ""); }
function fecha(iso) {
  if (!iso) return "";
  var p = iso.slice(0, 10).split("-");
  return Number(p[2]) + " " + MESES[Number(p[1]) - 1].slice(0, 3) + " " + p[0];
}
function fechaLarga(iso) { var p = iso.slice(0, 10).split("-"); return Number(p[2]) + " de " + MESES[Number(p[1]) - 1] + " de " + p[0]; }

if (typeof module !== "undefined") {
  module.exports = {
    rentaTramo: rentaTramo, rentaAnios: rentaAnios, rentaAnioPorPosicion: rentaAnioPorPosicion, rentaCompras: rentaCompras,
    enRonda: enRonda, finRonda: finRonda, SCHEMA: SCHEMA, estadoVacio: estadoVacio, perfilEspana: perfilEspana, parseNum: parseNum, aCent: aCent,
    impuestoTramos: impuestoTramos, cortesOrdenados: cortesOrdenados, ultimoCorte: ultimoCorte,
    flujosDesde: flujosDesde, propuestaCorte: propuestaCorte, construirCorte: construirCorte, totales: totales,
    impuestoLatente: impuestoLatente, comisionDe: comisionDe, pagaAparte: pagaAparte, flujoMov: flujoMov, llegaMov: llegaMov, saleMov: saleMov,
    calcComision: calcComision, comisionPropuesta: comisionPropuesta, comisionSalida: comisionSalida, comisionesEntre: comisionesEntre, cargosPendientes: cargosPendientes,
    importeCargo: importeCargo, responderCargo: responderCargo, sumaMesesDia: sumaMesesDia, limpiarCom: limpiarCom, agrupar: agrupar, cambioEntre: cambioEntre, costeMedio: costeMedio, lotes: lotes, costeFIFO: costeFIFO, gananciaExacta: gananciaExacta,
    gananciaPropuesta: gananciaPropuesta, gananciasRealizadas: gananciasRealizadas, borrarTipo: borrarTipo,
    esRealizacion: esRealizacion, esTraspaso: esTraspaso, mesDeFoto: mesDeFoto, compensacionAhorro: compensacionAhorro, rendimientosEntre: rendimientosEntre, tocaActualizar: tocaActualizar, unidadesEn: unidadesEn, comprobarSaldo: comprobarSaldo, estadoAlDia: estadoAlDia, flujosValorDesde: flujosValorDesde, motivoPorRevisar: motivoPorRevisar, ultimaActualizacion: ultimaActualizacion, rendimientosAnio: rendimientosAnio, brutoIngreso: brutoIngreso, movimientosPendientes: movimientosPendientes, esPosterior: esPosterior, perdidasPendientes: perdidasPendientes, aniosConVentas: aniosConVentas, costeSaliente: costeSaliente,
    borrarFamilia: borrarFamilia, reglasHuerfanas: reglasHuerfanas, desdeV1: desdeV1, compararConV1: compararConV1,
    sanear: sanear, racha: racha, parseUnidades: parseUnidades, fechaLocal: fechaLocal, loProximo: loProximo, planFoto: planFoto, aportacionesPendientes: aportacionesPendientes, responderAportacion: responderAportacion, diaAportacion: diaAportacion, partidasPendientes: partidasPendientes, preciosQueFaltan: preciosQueFaltan, ordenarProximo: ordenarProximo, perfilEn: perfilEn, dinero: dinero, uid: uid, aBase: aBase
  };
}

/* =========================================================================
   Objetivos, ideas y planificador (SCHEMA 2). Sin DOM: se prueba con Node.
   ========================================================================= */
var PLAZOS = [["sin", "Sin plazo"], ["hoy", "Hoy"], ["semana", "Esta semana"], ["mes", "Este mes"], ["trimestre", "Este trimestre"], ["anio", "Este año"], ["largo", "Largo plazo"]];
var REPITE = [["", "No se repite"], ["dia", "Cada día"], ["semana", "Cada semana"], ["mes", "Cada mes"], ["trimestre", "Cada trimestre"], ["anio", "Cada año"]];
var ETAPAS = [["semilla", "🌱", "Semilla", "Semillas"], ["explorando", "🔭", "Explorando", "Explorando"], ["lista", "🚀", "Lista", "Listas"], ["objetivo", "🎯", "Convertida", "Convertidas"]];

function fechaDe(iso) { var p = iso.slice(0, 10).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
function semanaISO(d) {
  var t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), dia = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dia);
  var y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return t.getUTCFullYear() + "-S" + String(Math.ceil(((t - y0) / 864e5 + 1) / 7)).padStart(2, "0");
}
/* Clave del periodo al que pertenece una fecha: lo que se cumple «cada mes» se cuenta por esta clave. */
function periodo(rep, iso) {
  var d = fechaDe(iso || hoyISO()), y = d.getFullYear(), m = d.getMonth() + 1;
  if (rep === "dia") return hoyISO(d);
  if (rep === "semana") return semanaISO(d);
  if (rep === "mes") return y + "-" + String(m).padStart(2, "0");
  if (rep === "trimestre") return y + "-T" + Math.ceil(m / 3);
  if (rep === "anio") return String(y);
  return null;
}
/* Último día del periodo (para «este mes», «este trimestre»…). */
function finDePeriodo(tipo, iso) {
  var d = fechaDe(iso || hoyISO()), y = d.getFullYear(), m = d.getMonth();
  if (tipo === "dia" || tipo === "hoy") return hoyISO(d);
  if (tipo === "semana") { var e = new Date(d); e.setDate(d.getDate() + (7 - (d.getDay() || 7))); return hoyISO(e); }
  if (tipo === "mes") return hoyISO(new Date(y, m + 1, 0));
  if (tipo === "trimestre") return hoyISO(new Date(y, Math.floor(m / 3) * 3 + 3, 0));
  if (tipo === "anio") return y + "-12-31";
  return null;
}
function fechaLimite(o) {
  if (o.fecha) return o.fecha;
  if (o.repite) return finDePeriodo(o.repite);
  if (o.plazo && o.plazo !== "sin" && o.plazo !== "largo") return finDePeriodo(o.plazo, (o.creado || hoyISO()).slice(0, 10));
  return null;
}
/* Lo que cuenta un objetivo de dinero (2.4). Tres usos, deducidos de su fuente:
   · hito: mide (todo, familia, tipo, proveedor); puede solaparse con otros.
   · reserva: aparta dinero (posiciones enteras o «apartados»: una parte en € o en %); nunca cuenta dos veces el mismo euro.
   · a mano: dinero que no está en ninguna posición (efectivo, lo que te deben); no toca el patrimonio. */
function usoObjetivo(o) {
  var t = (o.fuente || {}).tipo || "total";
  return t === "manual" ? "manual" : (t === "posiciones" || t === "apartados") ? "reserva" : "hito";
}
function partesFuente(o) { var f = o.fuente || {}; return f.tipo === "apartados" ? (f.partes || []).filter(function (x) { return x && x.posId; }) : []; }
function idsFuente(o) { var f = o.fuente || {}; return f.tipo === "apartados" ? partesFuente(o).map(function (x) { return x.posId; }) : (f.ids || []); }
function enFuente(S, o, pos) {
  var f = o.fuente || { tipo: "total" }, ids = f.ids || [];
  if (f.tipo === "manual") return false;
  if (f.tipo === "apartados") return idsFuente(o).indexOf(pos.id) >= 0;
  if (f.tipo === "posiciones") return ids.indexOf(pos.id) >= 0;
  if (pos.practica) return false; /* los hitos miden tu patrimonio real */
  if (f.tipo === "total") return true;
  if (f.tipo === "tipo") return ids.indexOf(pos.tipoId) >= 0;
  if (f.tipo === "familia") { var fa = familiaDe(S, pos); return !!fa && ids.indexOf(fa.id) >= 0; }
  if (f.tipo === "proveedor") return ids.indexOf(pos.providerId) >= 0;
  return false;
}
/* Lo que llevas en un objetivo a mano: el último importe que apuntaste. */
function llevaManual(o) { var h = ((o.fuente || {}).manual || []).slice().sort(function (a, b) { return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0; }); return h.length ? h[h.length - 1].importe || 0 : 0; }
/* Objetivos que apartan dinero ahora mismo (los logrados y los que se repiten no apartan). */
function objetivosReserva(S) { return S.objetivos.filter(function (o) { return o.clase !== "vida" && !o.repite && !o.logrado && usoObjetivo(o) === "reserva"; }); }
/* Reparto de cada posición entre los objetivos que apartan dinero de ella, en una foto.
   1) Los apartados toman su parte primero (importe, o % del valor o de lo puesto).
   2) Si los importes no caben en lo que vale la posición, se escalan en proporción y se avisa.
   3) Un objetivo que tiene la posición entera cuenta lo que queda libre. Si dos la quieren entera, la tiene el primero.
   Devuelve { obj: {id: céntimos}, pos: {posId: {val, apartado, entera, libre, objetivos, exceso, importes}}, conflictos }. */
function repartoReservas(S, corte) {
  var res = { obj: {}, pos: {}, conflictos: [] };
  if (!corte) return res;
  var lista = objetivosReserva(S), porPos = {};
  lista.forEach(function (o) {
    res.obj[o.id] = 0;
    if ((o.fuente || {}).tipo === "apartados") partesFuente(o).forEach(function (pt) { (porPos[pt.posId] = porPos[pt.posId] || { partes: [], enteras: [] }).partes.push({ o: o, pt: pt }); });
    else ((o.fuente || {}).ids || []).forEach(function (id) { (porPos[id] = porPos[id] || { partes: [], enteras: [] }).enteras.push(o); });
  });
  Object.keys(porPos).forEach(function (id) {
    var e = corte.v[id], val = e ? e.val || 0 : 0, inv = e ? e.inv || 0 : 0, x = porPos[id];
    var base = function (o) { return o.cuenta === "aportado" ? inv : val; };
    var pctVal = 0, imp = 0;
    x.partes.forEach(function (y) { if (y.pt.modo === "porcentaje") pctVal += Math.round(val * (y.pt.valor || 0) / 100); else imp += Math.max(0, y.pt.valor || 0); });
    var cabe = Math.max(0, val - pctVal), f = imp > cabe ? (imp ? cabe / imp : 0) : 1;
    var apartado = 0, objs = {};
    x.partes.forEach(function (y) {
      var c = y.pt.modo === "porcentaje" ? Math.round(base(y.o) * (y.pt.valor || 0) / 100) : Math.round(Math.max(0, y.pt.valor || 0) * f);
      res.obj[y.o.id] += c; objs[y.o.id] = 1;
      apartado += y.pt.modo === "porcentaje" ? Math.round(val * (y.pt.valor || 0) / 100) : Math.round(Math.max(0, y.pt.valor || 0) * f);
    });
    var entera = 0;
    x.enteras.forEach(function (o, k) {
      if (k > 0) { res.conflictos.push({ posId: id, objetivoId: o.id, de: x.enteras[0].id }); return; }
      entera = Math.max(0, base(o) - apartado); res.obj[o.id] += entera; objs[o.id] = 1;
    });
    res.pos[id] = { val: val, apartado: apartado, entera: entera, libre: Math.max(0, val - apartado - (x.enteras.length ? Math.max(0, val - apartado) : 0)),
      objetivos: Object.keys(objs), exceso: f < 1, importes: imp };
  });
  return res;
}
/* ¿Quién tiene ya esta posición entera? (para no permitir que dos objetivos la quieran entera) */
function duenoEntera(S, posId, excluirId) {
  return objetivosReserva(S).filter(function (o) { return o.id !== excluirId && (o.fuente || {}).tipo === "posiciones" && ((o.fuente || {}).ids || []).indexOf(posId) >= 0; })[0] || null;
}
/* Cuánto queda libre en una posición para apartar más (excluyendo un objetivo, al editarlo). */
function libreParaApartar(S, posId, excluirId) {
  var uc = ultimoCorte(S), e = uc && uc.v[posId], val = e ? e.val || 0 : 0, usado = 0;
  objetivosReserva(S).forEach(function (o) {
    if (o.id === excluirId) return;
    partesFuente(o).forEach(function (pt) { if (pt.posId === posId) usado += pt.modo === "porcentaje" ? Math.round(val * (pt.valor || 0) / 100) : Math.max(0, pt.valor || 0); });
  });
  return { val: val, libre: Math.max(0, val - usado), usado: usado };
}
function valorFuente(S, o, corte) {
  var uso = usoObjetivo(o);
  if (uso === "manual") return llevaManual(o);
  if (uso === "reserva" && !o.repite && !o.logrado) return repartoReservas(S, corte).obj[o.id] || 0;
  var t = 0;
  filasCorte(S, corte, true).forEach(function (r) { if (enFuente(S, o, r.pos)) t += o.cuenta === "aportado" ? r.inv : r.val; });
  return t;
}
/* Ritmo de un objetivo: lo que le ha entrado en un tramo. Con apartados, los movimientos marcados para él; si no hay,
   los de sus posiciones en la misma proporción que su parte. */
/* solo: "entra" o "sale" cuentan por separado lo que metes y lo que sacas; sin él, la diferencia. */
function flujoObjetivo(S, o, desde, hasta, solo) {
  var practica = idsFuente(o).some(function (id) { return esPractica(S, id); });
  if ((o.fuente || {}).tipo !== "apartados") return invertidoEntre(S, desde, hasta, function (p) { return !p.id || enFuente(S, o, p); }, practica, solo);
  var marcados = S.movimientos.filter(function (m) { return m.date >= desde && m.date <= hasta && (m.objetivoId === o.id || m.objetivoSale === o.id); });
  if (marcados.length) return marcados.reduce(function (a, m) { return a + (m.objetivoId === o.id && solo !== "sale" ? m.amount : 0) - (m.objetivoSale === o.id && solo !== "entra" ? m.amount : 0); }, 0);
  var uc = ultimoCorte(S), t = 0;
  partesFuente(o).forEach(function (pt) {
    var e = uc && uc.v[pt.posId], val = e ? e.val || 0 : 0;
    var parte = pt.modo === "porcentaje" ? (pt.valor || 0) / 100 : val ? Math.min(1, (pt.valor || 0) / val) : 0;
    t += Math.round(invertidoEntre(S, desde, hasta, function (p) { return p.id === pt.posId; }, practica, solo) * parte);
  });
  return t;
}
/* Al apuntar un movimiento marcado para un objetivo con apartado en euros, su importe sube (o baja si sale de él). Nunca baja de 0.
   Devuelve lo aplicado, para poder deshacerlo si se borra o se edita el movimiento. */
function aplicarMovObjetivo(S, m, signo) {
  signo = signo || 1;
  var tocar = function (oid, posId, delta) {
    var o = porId(S.objetivos, oid); if (!o) return 0;
    var pt = partesFuente(o).filter(function (x) { return x.posId === posId && x.modo !== "porcentaje"; })[0]; if (!pt) return 0;
    var antes = pt.valor || 0; pt.valor = Math.max(0, antes + delta); return pt.valor - antes;
  };
  var destino = m.kind === "sell" || m.kind === "out" ? null : m.posId, origen = m.kind === "move" || m.kind === "buy" ? m.counterId : (m.kind === "sell" || m.kind === "out") ? m.posId : null;
  if (signo > 0) {
    m.objDelta = m.objetivoId && destino ? tocar(m.objetivoId, destino, m.amount) : 0;
    m.objSaleDelta = m.objetivoSale && origen ? tocar(m.objetivoSale, origen, -m.amount) : 0;
  } else {
    if (m.objetivoId && destino && m.objDelta) tocar(m.objetivoId, destino, -m.objDelta);
    if (m.objetivoSale && origen && m.objSaleDelta) tocar(m.objetivoSale, origen, -m.objSaleDelta);
  }
}
/* Ritmo de un objetivo a mano: lo que ha subido lo apuntado en los últimos 6 meses, al mes. */
function ritmoManual(o, desde) {
  var h = ((o.fuente || {}).manual || []).slice().sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });
  if (h.length < 2) return 0;
  var antes = h.filter(function (x) { return x.fecha <= desde; }).pop() || h[0];
  return ((h[h.length - 1].importe || 0) - (antes.importe || 0)) / 6;
}
/* Avisos de apartados: lo apartado no cabe en lo que vale la posición. */
function avisosApartados(S) {
  var rep = repartoReservas(S, ultimoCorte(S)), out = [];
  Object.keys(rep.pos).forEach(function (id) {
    var x = rep.pos[id], p = porId(S.posiciones, id);
    if (x.exceso && p) out.push({ posId: id, pos: p, importes: x.importes, val: x.val, objetivos: x.objetivos });
  });
  rep.conflictos.forEach(function (c) { var p = porId(S.posiciones, c.posId), o = porId(S.objetivos, c.objetivoId), d = porId(S.objetivos, c.de); if (p && o && d) out.push({ conflicto: true, posId: c.posId, pos: p, objetivo: o, de: d }); });
  return out;
}
/* Dinero que pasó a inversiones en un tramo de fechas: entradas nuevas y compras desde dinero parado, menos ventas que vuelven a él. */
function invertidoEntre(S, desde, hasta, filtro, conPractica, solo) {
  var parado = function (id) { var p = porId(S.posiciones, id); return !!(p && esParado(S, p)); };
  return S.movimientos.filter(function (m) { return m.date >= desde && m.date <= hasta && (conPractica || !esPractica(S, m.posId)) && (!filtro || filtro(porId(S.posiciones, m.posId) || {})); })
    .reduce(function (a, m) {
      if (m.kind === "in" && !parado(m.posId)) return solo === "sale" ? a : a + flujoMov(S, m);
      if ((m.kind === "buy" || m.kind === "move") && !parado(m.posId) && (!m.counterId || parado(m.counterId))) return solo === "sale" ? a : a + flujoMov(S, m);
      if (m.kind === "sell" && !parado(m.posId) && parado(m.counterId)) return solo === "entra" ? a : a - flujoMov(S, m);
      return a;
    }, 0);
}
function mesesEntre(a, b) { return Math.max(0, (Date.parse(b) - Date.parse(a)) / (864e5 * 30.44)); }
function sumarMeses(iso, n) { var d = fechaDe(iso); d.setDate(1); d.setMonth(d.getMonth() + Math.ceil(n)); return hoyISO(d); }

function progresoObjetivo(S, o) {
  var hoy = hoyISO(), limite = fechaLimite(o), clave = o.repite ? periodo(o.repite, hoy) : null;
  var r = { meta: o.meta || 0, actual: 0, pct: 0, estado: null, limite: limite, falta: 0, necesarioMes: null, llegada: null, clave: clave };
  if (o.logrado && !o.repite) { r.actual = o.logrado.valor; r.pct = 100; r.estado = "logrado"; return r; }
  if (o.clase === "vida") {
    if (o.repite) { r.pct = o.periodos && o.periodos[clave] ? 100 : 0; r.estado = r.pct ? "hecho" : null; return r; }
    var pasos = o.pasos || [], hechos = pasos.filter(function (p) { return p.hecho; }).length;
    r.actual = hechos; r.meta = pasos.length; r.pct = pasos.length ? hechos / pasos.length * 100 : 0; return r;
  }
  if (o.repite) {
    var ini = periodoInicio(o.repite, hoy);
    r.neto = flujoObjetivo(S, o, ini, hoy);
    /* 2.27 · «Invertir X al mes» mide tu constancia: cuenta lo que metes. Lo que sale se enseña aparte y no lo baja. */
    r.actual = Math.max(0, flujoObjetivo(S, o, ini, hoy, "entra")); r.salio = Math.max(0, -flujoObjetivo(S, o, ini, hoy, "sale"));
  } else r.actual = valorFuente(S, o, ultimoCorte(S));
  r.pct = r.meta ? Math.max(0, Math.min(100, r.actual / r.meta * 100)) : 0;
  r.falta = Math.max(0, r.meta - r.actual);
  if (!o.repite && r.falta > 0) {
    var hace6 = hoyISO(new Date(fechaDe(hoy).getTime() - 182 * 864e5));
    var media = usoObjetivo(o) === "manual" ? ritmoManual(o, hace6) : flujoObjetivo(S, o, hace6, hoy) / 6;
    r.media = Math.round(Math.max(0, media));
    if (media > 0) r.llegada = sumarMeses(hoy, r.falta / media);
    if (limite) {
      var meses = mesesEntre(hoy, limite);
      r.necesarioMes = meses > 0 ? Math.round(r.falta / meses) : r.falta;
      r.estado = meses <= 0 ? "atrasado" : media >= r.necesarioMes ? "en camino" : media >= r.necesarioMes * 0.8 ? "justo" : "atrasado";
    }
  }
  /* Vencido: pasó la fecha y no se logró. No es un castigo: la app ofrece alargar, cambiar o cerrar. */
  if (!o.repite && !o.logrado && !o.pausa && limite && limite < hoy && r.pct < 100) r.estado = "vencido";
  return r;
}
function periodoInicio(rep, iso) {
  var d = fechaDe(iso), y = d.getFullYear(), m = d.getMonth();
  if (rep === "dia") return hoyISO(d);
  if (rep === "semana") { var s = new Date(d); s.setDate(d.getDate() - ((d.getDay() || 7) - 1)); return hoyISO(s); }
  if (rep === "mes") return hoyISO(new Date(y, m, 1));
  if (rep === "trimestre") return hoyISO(new Date(y, Math.floor(m / 3) * 3, 1));
  if (rep === "anio") return y + "-01-01";
  return iso;
}
/* Logrado se queda logrado: al llegar al 100 % se congela el valor de ese día. Devuelve los recién logrados. */
function revisarLogros(S) {
  var nuevos = [];
  S.objetivos.forEach(function (o) {
    if (o.logrado || o.repite) return;
    var p = progresoObjetivo(S, o);
    if (p.meta > 0 && p.pct >= 100) { o.logrado = { fecha: hoyISO(), valor: p.actual }; nuevos.push(o); }
  });
  return nuevos;
}
/* «¿Y si lo hago?»: caja acumulada mes a mes con inversión inicial, coste mensual, ventas mensuales y crecimiento anual. */
function simularIdea(sim, anios) {
  sim = sim || {}; anios = anios || 5;
  var ini = sim.ini || 0, mens = sim.mens || 0, ventas = sim.ventas || 0, crec = (sim.crec || 0) / 100;
  var caja = -ini, serie = [caja], recupera = null, peor = caja;
  for (var m = 1; m <= anios * 12; m++) {
    caja += Math.round(ventas * Math.pow(1 + crec, (m - 1) / 12)) - mens;
    serie.push(caja); if (caja < peor) peor = caja;
    if (recupera == null && caja >= 0 && (ini > 0 || peor < 0)) recupera = m;
  }
  return { serie: serie, recupera: recupera, final: caja, peor: peor };
}
/* Planificador: reparto por familias hacia un objetivo, con la aportación del mes o vendiendo y comprando. */
function planDelMes(S, plan) {
  var uc = ultimoCorte(S), val = {}, total = 0;
  filasVisibles(S, uc).forEach(function (r) { var f = familiaDe(S, r.pos); var k = f ? f.id : "__sin"; val[k] = (val[k] || 0) + r.val; total += r.val; });
  var obj = plan.objetivo || {}, aport = plan.modo === "vender" ? 0 : (plan.aportacion || 0), base = total + aport;
  var fams = Object.keys(obj).filter(function (k) { return porId(S.familias, k); });
  var huecos = {}, sumH = 0;
  fams.forEach(function (k) { var h = Math.max(0, obj[k] / 100 * base - (val[k] || 0)); huecos[k] = h; sumH += h; });
  return fams.map(function (k) {
    var importe = plan.modo === "vender" ? Math.round(obj[k] / 100 * total - (val[k] || 0))
      : Math.round(sumH ? aport * huecos[k] / sumH : aport * obj[k] / 100);
    var fam = porId(S.familias, k);
    var dentro = (plan.dentro || {})[k] || { modo: "iguales", pesos: {} };
    var poss = S.posiciones.filter(function (p) { var f = familiaDe(S, p); return f && f.id === k && (p.active || p.candidata) && !p.practica; });
    var pesos = poss.map(function (p) { return dentro.modo === "mio" ? (dentro.pesos[p.id] || 0) : 1; }), sp = pesos.reduce(function (a, b) { return a + b; }, 0);
    return { famId: k, nombre: fam.nombre, color: fam.color, actual: val[k] || 0, actualPct: total ? (val[k] || 0) / total * 100 : 0, objetivoPct: obj[k], importe: importe,
      posiciones: poss.map(function (p, i) { return { pos: p, importe: sp ? Math.round(importe * pesos[i] / sp) : 0, peso: sp ? pesos[i] / sp * 100 : 0 }; }) };
  });
}
if (typeof module !== "undefined") {
  Object.assign(module.exports, { periodo: periodo, finDePeriodo: finDePeriodo, fechaLimite: fechaLimite, progresoObjetivo: progresoObjetivo, revisarLogros: revisarLogros,
    simularIdea: simularIdea, planDelMes: planDelMes, serie: serie, tirFuente: tirFuente, flujosFuente: flujosFuente, idsDeFuente: idsDeFuente, caidaMaxima: caidaMaxima, tirTramo: tirTramo, serieAnio: serieAnio, inflacionAcumulada: inflacionAcumulada, esPractica: esPractica, usoObjetivo: usoObjetivo, repartoReservas: repartoReservas, duenoEntera: duenoEntera, libreParaApartar: libreParaApartar, flujoObjetivo: flujoObjetivo, aplicarMovObjetivo: aplicarMovObjetivo, avisosApartados: avisosApartados, llevaManual: llevaManual, filasCorte: filasCorte, valorFuente: valorFuente, invertidoEntre: invertidoEntre, valorFuente: valorFuente, semanaISO: semanaISO, cuentaYahoo: cuentaYahoo, autoDe: autoDe, autosDe: autosDe, conflictoCuenta: conflictoCuenta, asentarCuentas: asentarCuentas, fijarAportado: fijarAportado, fijarUnidades: fijarUnidades, precioMedio: precioMedio, centFino: centFino, aCentFino: aCentFino, guardarPreciosVivos: guardarPreciosVivos, porParticipaciones: porParticipaciones, mezclaDe: mezclaDe, faltanParticipaciones: faltanParticipaciones, fijarPartida: fijarPartida, movsSinParticipaciones: movsSinParticipaciones, PRECIOS_VIVOS: PRECIOS_VIVOS, APP_VERSION: APP_VERSION });
}

/* Rentabilidad anual de lo invertido (TIR de dinero ponderado). Solo cuentan las posiciones de inversión:
   el dinero parado no es inversión, y así ni la nómina ni el gasto ni los intereses de la cuenta la
   ensucian. Flujo de cada tramo = lo que entró en tus inversiones menos lo que salió de ellas en dinero
   (la ganancia vendida no es una aportación). Arranca con el VALOR de la primera foto. */
/* Custodias de tus inversiones pagadas desde una cuenta: también son dinero que te cuesta invertir. */
function cargosInversion(S, prevC, c) {
  return S.movimientos.reduce(function (a, m) {
    if (!m.cargo || !esPosterior(m, prevC) || esPosterior(m, c) || !paradoEn(S, m.posId)) return a;
    var p = porId(S.posiciones, m.comPos); return p && !esParado(S, p) && !p.practica ? a + m.amount : a;
  }, 0);
}
function tirAnual(S, desde, hasta) {
  var cs = cortesOrdenados(S).filter(function (c) { return (!desde || c.date >= desde) && (!hasta || c.date <= hasta); });
  if (cs.length < 2) return null;
  if (Date.parse(cs[cs.length - 1].date) - Date.parse(cs[0].date) < 864e5 * 60) return null; /* con menos de dos meses no es una cifra anual con sentido */
  function inversion(c) {
    var inv = 0, val = 0;
    filasCorte(S, c).forEach(function (r) { if (!esParado(S, r.pos)) { inv += r.inv; val += r.val; } });
    return { inv: inv, val: val };
  }
  var flujos = [], prev = null;
  cs.forEach(function (c, k) {
    var t = inversion(c);
    if (k === 0) flujos.push([c.date, -t.val]);
    else flujos.push([c.date, -((t.inv - prev.inv) - flujosDesde(S, cs[k - 1], c.date, null, c).realizado) + rendimientosEntre(S, cs[k - 1].date, c.date, true) - cargosInversion(S, cs[k - 1], c)]);
    prev = t;
  });
  var fin = inversion(cs[cs.length - 1]).val;
  if (fin <= 0 && flujos.every(function (x) { return !x[1]; })) return null;
  flujos[flujos.length - 1][1] += fin;
  var t0 = Date.parse(flujos[0][0]);
  var f = function (r) { return flujos.reduce(function (a, x) { return a + x[1] / Math.pow(1 + r, (Date.parse(x[0]) - t0) / (864e5 * 365.25)); }, 0); };
  var lo = -0.95, hi = 5, flo = f(lo), fhi = f(hi);
  if (flo * fhi > 0) return null;
  for (var i = 0; i < 120; i++) { var mid = (lo + hi) / 2, fm = f(mid); if (Math.abs(fm) < 1) return mid * 100; if (fm * flo > 0) { lo = mid; flo = fm; } else hi = mid; }
  return (lo + hi) / 2 * 100;
}
/* =========================================================================
   2.5 · Motor de series (sin interfaz). Un punto por foto; si la fuente no tiene valor en una foto, el punto es null
   (hueco), nunca cero ni interpolado. Todo en céntimos y sin efectos secundarios.
   ========================================================================= */
function serie(S, o) {
  o = o || {};
  var f = o.fuente || { tipo: "total" }, modo = o.modo || "valor";
  var enF = function (p) {
    if (f.tipo === "posicion") return p.id === f.id;
    if (p.practica) return false; /* la práctica solo cuenta si la fuente es esa posición */
    if (f.tipo === "total") return true;
    if (f.tipo === "tipo") return p.tipoId === f.id;
    if (f.tipo === "familia") { var fa = familiaDe(S, p); return !!fa && fa.id === f.id; }
    if (f.tipo === "proveedor") return p.providerId === f.id;
    return false;
  };
  var ids = {}; S.posiciones.forEach(function (p) { if (enF(p)) ids[p.id] = 1; });
  var pos1 = f.tipo === "posicion" ? porId(S.posiciones, f.id) : null;
  var propia = o.moneda === "propia" && pos1 && pos1.currency && pos1.currency !== S.settings.base;
  var plana = !!(pos1 && esParado(S, pos1));
  var cs = cortesOrdenados(S).filter(function (c) { return (!o.desde || c.date >= o.desde) && (!o.hasta || c.date <= o.hasta); });
  var puntos = [], I = null, prevV = null, prevC = null;
  cs.forEach(function (c) {
    var hay = false, V = 0, P = 0, stale = false, units = null, unitPrice = null;
    Object.keys(ids).forEach(function (id) {
      var e = c.v[id]; if (!e) return;
      hay = true; V += propia && e.nat != null ? e.nat : (e.val || 0); P += e.inv || 0; if (e.stale) stale = true;
      if (pos1) { units = e.units != null ? e.units : null; unitPrice = e.unitPrice != null ? e.unitPrice : null; }
    });
    if (!hay) { puntos.push(null); I = null; prevV = null; prevC = c; return; }
    /* Índice sin aportaciones: r = (V − F) / V_anterior − 1. F = dinero neto que entró en la fuente entre las dos fotos. */
    if (I == null || !(prevV > 0)) I = V > 0 ? 1 : null;
    else {
      var F = plana ? 0 : pos1 ? flujosFuente(S, ids, prevC, c, propia ? pos1 : null).reduce(function (a, x) { return a + x.imp; }, 0) : aportadoFuente(S, f, ids, prevC, c);
      var r = plana ? (prevV ? rendimientosPos(S, f.id, prevC.date, c.date) / prevV : 0) : (V - F) / prevV - 1;
      I = I * (1 + r);
    }
    var pt = { fecha: c.date, corteId: c.id, vale: V, pusiste: P, mercado: V - P, indice: I == null ? null : I, rend: I == null ? null : (I - 1) * 100,
      peso: null, precio: null, costeMedio: null, unidades: units, estimado: false, sinActualizar: stale };
    if (modo === "peso") { var tot = totales(S, c).val; pt.peso = tot ? V / tot * 100 : null; }
    if (pos1 && units > 0) {
      pt.precio = propia && unitPrice != null ? unitPrice : Math.round(V / units);
      var cf = costeFIFO(S, pos1.id, units, c.date); pt.costeMedio = cf != null ? Math.round(cf / units) : null;
    }
    puntos.push(pt); prevV = V; prevC = c;
  });
  return { puntos: puntos, plana: plana, precioDisponible: !!(pos1 && puntos.some(function (x) { return x && x.unidades > 0; })) };
}
/* 2.20 · Dinero tuyo que entró en un grupo (total, familia, tipo, proveedor) entre dos fotos. En lo invertido, tus movimientos;
   en el dinero parado, todo lo que cambia su saldo menos los intereses y dividendos cobrados: la nómina que ahorras no es
   rendimiento. Antes no se contaba, y el rendimiento de un grupo con cuentas salía inflado. */
function aportadoFuente(S, f, ids, prevC, c) {
  var inv = {}, parado = {}, hayParado = false, t = 0;
  Object.keys(ids).forEach(function (id) { if (esParado(S, porId(S.posiciones, id))) { parado[id] = 1; hayParado = true; } else inv[id] = 1; });
  var fl = flujosFuente(S, inv, prevC, c); fl.forEach(function (x) { t += x.imp; });
  Object.keys(inv).forEach(function (id) { /* inversión que aparece en una foto sin haberse apuntado su compra */
    var e = c.v[id]; if (!e || prevC.v[id]) return;
    if (!S.movimientos.some(function (m) { return (m.posId === id || m.counterId === id) && esPosterior(m, prevC) && !esPosterior(m, c); })) t += e.inv || 0;
  });
  if (!hayParado) return t;
  var val = function (corte, id) { var e = corte.v[id]; return e ? e.val || 0 : 0; };
  Object.keys(parado).forEach(function (id) { t += val(c, id) - val(prevC, id); });
  (S.ingresos || []).forEach(function (i) {
    if (!esFuenteAhorro(S, i.sourceId) || i.date <= prevC.date || i.date > c.date || esPractica(S, i.posId)) return;
    if (f.tipo === "total" || (i.posId && ids[i.posId])) t -= i.net || 0;
  });
  S.movimientos.forEach(function (m) { if (m.cargo && m.kind === "out" && parado[m.posId] && esPosterior(m, prevC) && !esPosterior(m, c)) t += m.amount; }); /* una comisión sí resta */
  return t;
}
/* Dinero neto que entró en un conjunto de posiciones (ids) entre dos fotos: entradas y compras suman, ventas y salidas
   restan; los movimientos entre posiciones del mismo conjunto se anulan. posPropia: usa la moneda de esa posición. */
function flujosFuente(S, ids, prevC, c, posPropia) {
  var out = [], dentro = function (id) { return !!(id && ids[id]); };
  S.movimientos.forEach(function (m) {
    if (!esPosterior(m, prevC) || esPosterior(m, c)) return;
    var F = flujoMov(S, m), imp = posPropia && m.nat != null && m.currency === posPropia.currency && m.amount ? Math.round(m.nat * F / m.amount) : F;
    var sv = m.kind === "sell" || m.kind === "out", entra = sv ? null : m.posId, sale = sv ? m.posId : m.counterId;
    if (dentro(entra) && !dentro(sale)) out.push({ fecha: m.date, imp: imp });
    else if (dentro(sale) && !dentro(entra)) out.push({ fecha: m.date, imp: -imp });
  });
  return out;
}
function idsDeFuente(S, f) {
  var ids = {};
  S.posiciones.forEach(function (p) {
    var en = f.tipo === "posicion" ? p.id === f.id : !p.practica && (f.tipo === "total" || (f.tipo === "tipo" && p.tipoId === f.id) ||
      (f.tipo === "familia" && (familiaDe(S, p) || {}).id === f.id) || (f.tipo === "proveedor" && p.providerId === f.id));
    if (en) ids[p.id] = 1;
  });
  return ids;
}
/* Rentabilidad anual (TIR) de una fuente en un tramo: −valor en la foto inicial, los flujos del tramo con su fecha y
   +valor en la foto final. El total usa tirTramo (la misma cifra que el resto de la app). Menos de 3 meses: null. */
function tirFuente(S, f, desde, hasta) {
  f = f || { tipo: "total" };
  if (f.tipo === "total") return tirTramo(S, desde, hasta);
  var pts = serie(S, { fuente: f, desde: desde, hasta: hasta }).puntos.filter(Boolean);
  if (pts.length < 2 || mesesEntre(pts[0].fecha, pts[pts.length - 1].fecha) < 3) return null;
  var ids = idsDeFuente(S, f), cs = cortesOrdenados(S), porId_ = {}; cs.forEach(function (c) { porId_[c.id] = c; });
  var flujos = [[pts[0].fecha, -pts[0].vale]];
  for (var k = 1; k < pts.length; k++) flujosFuente(S, ids, porId_[pts[k - 1].corteId], porId_[pts[k].corteId]).forEach(function (x) { flujos.push([x.fecha, -x.imp]); });
  flujos.push([pts[pts.length - 1].fecha, pts[pts.length - 1].vale]);
  var t0 = Date.parse(flujos[0][0]);
  var fn = function (r) { return flujos.reduce(function (a, x) { return a + x[1] / Math.pow(1 + r, (Date.parse(x[0]) - t0) / (864e5 * 365.25)); }, 0); };
  var lo = -0.95, hi = 5, flo = fn(lo), fhi = fn(hi);
  if (flo * fhi > 0) return null;
  for (var i = 0; i < 120; i++) { var mid = (lo + hi) / 2, fm = fn(mid); if (Math.abs(fm) < 1) return mid * 100; if (fm * flo > 0) { lo = mid; flo = fm; } else hi = mid; }
  return (lo + hi) / 2 * 100;
}
/* Intereses o dividendos apuntados para una posición en (desde, hasta]. */
function rendimientosPos(S, posId, desde, hasta) {
  return (S.ingresos || []).reduce(function (a, i) { return a + (i.posId === posId && esFuenteAhorro(S, i.sourceId) && (!desde || i.date > desde) && i.date <= hasta ? brutoIngreso(i) : 0); }, 0);
}
/* Caída máxima sobre el índice (nunca sobre el valor con aportaciones): min(I_t / max(I_0…I_t) − 1), en %, y su fecha. */
function caidaMaxima(puntos) {
  var max = null, peor = 0, cuando = null;
  (puntos || []).forEach(function (p) {
    if (!p || p.indice == null) return;
    if (max == null || p.indice > max) max = p.indice;
    var d = p.indice / max - 1; if (d < peor) { peor = d; cuando = p.fecha; }
  });
  return { pct: peor * 100, fecha: cuando };
}
/* Rentabilidad anual de un tramo (TIR). Con menos de 3 meses no hay cifra: «necesito 3 meses». */
function tirTramo(S, desde, hasta) {
  if (desde && hasta && mesesEntre(desde, hasta) < 3) return null;
  return tirAnual(S, desde, hasta);
}
/* Años: para el año Y, cada foto contra la base (última foto del año anterior; si no hay, la primera del año).
   cambio = vale − vale_base; tuyo = pusiste − pusiste_base; mercado = cambio − tuyo. */
function serieAnio(S, Y) {
  Y = String(Y);
  var cs = cortesOrdenados(S), del = cs.filter(function (c) { return c.date.slice(0, 4) === Y; });
  if (!del.length) return null;
  var antes = cs.filter(function (c) { return c.date.slice(0, 4) < Y; }), base = antes[antes.length - 1] || del[0], tb = totales(S, base);
  return { base: base.date, puntos: del.map(function (c) { var t = totales(S, c), cambio = t.val - tb.val, tuyo = t.inv - tb.inv; return { fecha: c.date, mes: Number(c.date.slice(5, 7)), cambio: cambio, tuyo: tuyo, mercado: cambio - tuyo }; }) };
}
/* Referencia de inflación: (1 + infl)^(meses/12) − 1, en %. */
function inflacionAcumulada(infl, meses) { return (Math.pow(1 + (infl || 0) / 100, meses / 12) - 1) * 100; }

/* 2.27 · Rentabilidad de cada año por separado (Dietz modificado): lo que ganó tu dinero ese año, dividido entre lo que
   tuviste trabajando de media. Un euro que entró en julio cuenta la mitad que uno que estaba desde enero.
   Solo inversiones: ni dinero parado ni práctica. Cada año va de la última foto del anterior a la última suya (el actual, hasta hoy). */
function rentaTramo(S, ids, a, b) {
  var v = function (c) { return Object.keys(ids).reduce(function (s, id) { return s + (c && c.v[id] ? c.v[id].val : 0); }, 0); };
  var v0 = v(a), v1 = v(b), F = [], cobrado = 0;
  S.movimientos.forEach(function (m) {
    if (m.cargo || !esPosterior(m, a) || (!b.provisional && esPosterior(m, b))) return;
    var sv = m.kind === "sell" || m.kind === "out", entra = sv ? null : m.posId, sale = sv ? m.posId : m.counterId, f = flujoMov(S, m);
    if (ids[entra] && !ids[sale]) F.push([m.date, f]); else if (ids[sale] && !ids[entra]) F.push([m.date, -f]);
  });
  (S.ingresos || []).forEach(function (i) { if (ids[i.posId] && esFuenteAhorro(S, i.sourceId) && i.date > a.date && i.date <= b.date) { var n = brutoIngreso(i); cobrado += n; F.push([i.date, -n]); } });
  F.sort(function (x, y) { return x[0] < y[0] ? -1 : 1; });
  var neto = F.reduce(function (s, x) { return s + x[1]; }, 0), gana = v1 - v0 - neto;
  if (!v0 && !v1 && !F.length) return null;
  /* Si no lo tenías al empezar, cuenta desde que entró; si ya no lo tienes, hasta que salió */
  var ini = v0 || !F.length ? a.date : F[0][0], fin = v1 || !F.length ? b.date : F[F.length - 1][0], dias = Math.max(1, diasEntre(ini, fin));
  var media = v0 + F.reduce(function (s, x) { return s + x[1] * Math.min(1, Math.max(0, diasEntre(x[0], fin) / dias)); }, 0);
  return { gana: gana, cobrado: cobrado, media: media, pct: media > 0 && dias >= 15 ? gana / media * 100 : null, v0: v0, v1: v1, neto: neto, desde: ini, hasta: fin };
}
function idsInversion(S) { var o = {}; S.posiciones.forEach(function (p) { if (!esPractica(S, p) && !p.candidata && !esParado(S, p)) o[p.id] = 1; }); return o; }
function rentaAnios(S, posId) {
  var cs = cortesOrdenados(S), uc = estadoAlDia(S); if (cs.length < 2 || !uc) return [];
  var ids = {}; if (posId) ids[posId] = 1; else ids = idsInversion(S);
  var anios = {}; cs.forEach(function (c) { anios[c.date.slice(0, 4)] = 1; }); anios[uc.date.slice(0, 4)] = 1;
  return Object.keys(anios).sort().reverse().map(function (y) {
    var a = cs.filter(function (c) { return c.date.slice(0, 4) < y; }).pop(), primera = !a; a = a || cs.filter(function (c) { return c.date.slice(0, 4) === y; })[0];
    var b = y === uc.date.slice(0, 4) ? uc : cs.filter(function (c) { return c.date.slice(0, 4) === y; }).pop();
    if (!a || !b || a === b || a.date === b.date) return null;
    var r = rentaTramo(S, ids, a, b); if (!r) return null;
    r.anio = y; r.parcial = primera || b === uc; r.primera = primera; r.a = a; r.b = b; return r;
  }).filter(Boolean);
}
/* Un año por dentro: cada inversión. La suma de lo que ganó cada una es lo que ganó el año. */
function rentaAnioPorPosicion(S, anio) {
  var y = rentaAnios(S).filter(function (x) { return x.anio === String(anio); })[0]; if (!y) return null;
  var l = Object.keys(idsInversion(S)).map(function (id) { var o = {}; o[id] = 1; var r = rentaTramo(S, o, y.a, y.b); if (r) r.pos = porId(S.posiciones, id); return r; }).filter(function (r) { return r && (r.v0 || r.v1 || r.neto || r.gana); });
  return { anio: y, filas: l.sort(function (a, b) { return b.gana - a.gana; }) };
}
/* Cada compra que aún tienes: lo que pagaste, lo que vale hoy y lo que ha rendido. Necesita participaciones. */
function rentaCompras(S, posId) {
  var uc = estadoAlDia(S), e = uc && uc.v[posId], l = lotes(S, posId, hoyISO()), u = l.reduce(function (a, x) { return a + x.u; }, 0);
  if (!e || !(e.val > 0) || !(u > 0)) return [];
  return l.filter(function (x) { return x.u > 1e-6; }).map(function (x) { var vale = Math.round(e.val * x.u / u), pago = Math.round(x.c); return { date: x.date, uds: x.u, pago: pago, vale: vale, gana: vale - pago, pct: pago > 0 ? (vale / pago - 1) * 100 : null, semilla: !!x.semilla, dias: diasEntre(x.date, uc.date) }; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
}

/* «Tu año en M1M0NEY»: el resumen de un año, todo derivado de cortes, movimientos y objetivos. */
function resumenAnio(S, anio) {
  anio = String(anio);
  var cs = cortesOrdenados(S), dentro = cs.filter(function (c) { return c.date.slice(0, 4) === anio; });
  if (!dentro.length) return null;
  var ini = cs.filter(function (c) { return c.date < anio + "-01-01"; }).pop() || dentro[0], fin = dentro[dentro.length - 1];
  var ch = ini !== fin ? cambioEntre(S, ini, fin) : { total: 0, tuyo: 0, mercado: 0 };
  var maxC = dentro.reduce(function (a, c) { return totales(S, c).val > totales(S, a).val ? c : a; }, dentro[0]);
  var vida = 0; S.objetivos.forEach(function (o) { if (o.clase === "vida") Object.keys(o.periodos || {}).forEach(function (k) { if (String(o.periodos[k]).slice(0, 4) === anio) vida++; }); });
  var meses = {}; dentro.forEach(function (c) { meses[c.date.slice(5, 7)] = 1; });
  return {
    anio: anio, desde: ini.date, hasta: fin.date, inicio: totales(S, ini).val, fin: totales(S, fin).val,
    total: ch.total, tuyo: ch.tuyo, mercado: ch.mercado, tir: ini !== fin ? tirAnual(S, ini.date, fin.date) : null,
    maximo: { fecha: maxC.date, val: totales(S, maxC).val }, fotos: Object.keys(meses).length,
    invertido: invertidoEntre(S, anio + "-01-01", anio + "-12-31"),
    logrados: S.objetivos.filter(function (o) { return o.logrado && !o.repite && String(o.logrado.fecha).slice(0, 4) === anio; }),
    vida: vida, ventas: gananciasRealizadas(S, anio)
  };
}
/* Media mensual de lo invertido en los últimos n meses (para «Aporto cada mes» y las proyecciones). */
function mediaInvertida(S, meses) {
  var hoy = hoyISO(), d = fechaDe(hoy); d.setMonth(d.getMonth() - (meses || 12));
  return Math.round(invertidoEntre(S, hoyISO(d), hoy) / (meses || 12));
}
/* Proyección a n años con aportación mensual y una rentabilidad anual. */
function proyectar(valor, aportMes, rentPct, anios, porMes) { /* porMes (2.5): un punto por mes, con la misma fórmula */
  var r = Math.pow(1 + rentPct / 100, 1 / 12) - 1, v = valor, serie = [v];
  for (var m = 1; m <= anios * 12; m++) { v = v * (1 + r) + aportMes; if (porMes || m % 12 === 0) serie.push(Math.round(v)); }
  return serie;
}
if (typeof module !== "undefined") {
  Object.assign(module.exports, { resumenAnio: resumenAnio, impuestoEstimado: impuestoEstimado, tirAnual: tirAnual, mediaInvertida: mediaInvertida, proyectar: proyectar });
}

/* ---------- 2.14 · Copiloto: qué ha cambiado desde una referencia ----------
   Una «huella» guarda lo que viste (o lo que decía una foto). Comparando dos huellas, el cambio del patrimonio
   se reparte en partes que SIEMPRE suman el total: tuyo, comisiones, cuentas, intereses, divisa, mercado,
   cosas nuevas, cosas quitadas y correcciones. La huella de la última visita no viaja en copias. */
function efectoMov(S, m) {
  var e = {}, suma = function (id, d) { if (id && porId(S.posiciones, id) && !esPractica(S, id)) e[id] = (e[id] || 0) + d; };
  if (m.kind === "buy" || m.kind === "move") { suma(m.posId, llegaMov(S, m)); suma(m.counterId, -saleMov(S, m)); }
  else if (m.kind === "in") suma(m.posId, m.amount);
  else if (m.kind === "out") suma(m.posId, -m.amount);
  else if (m.kind === "sell") { suma(m.posId, -m.amount); suma(m.counterId, llegaMov(S, m)); }
  var net = Object.keys(e).reduce(function (a, k) { return a + e[k]; }, 0), com = 0;
  if (m.cargo) com = -net;
  else if (m.counterId && porId(S.posiciones, m.counterId) && (m.kind === "buy" || m.kind === "move" || m.kind === "sell")) com = Math.max(0, -net);
  else if (m.kind === "out" || m.kind === "sell") com = comisionDe(m);
  return { e: e, c: com, a: m.amount };
}
function huellaBase(S, corte, movs, hastaIng, t, fechaH) {
  var p = {}; filasCorte(S, corte).forEach(function (r) { var f = corte.v[r.pos.id]; p[r.pos.id] = [r.val, f.nat != null ? f.nat : r.val, f.rate || null]; });
  var m = {}; movs.forEach(function (x) { m[x.id] = efectoMov(S, x); });
  var ing = {}; S.ingresos.forEach(function (i) { if (i.date <= hastaIng && esFuenteAhorro(S, i.sourceId) && !esPractica(S, i.posId)) ing[i.id] = i.net || 0; });
  var tot = totales(S, corte), hac = corte ? impuestoLatente(S, corte).total : 0, cs = corte ? comisionSalida(S, corte) : 0;
  return { o: S.createdAt, t: t, d: fechaH, val: tot.val, hac: hac, neto: tot.val - hac - cs, p: p, m: m, i: ing };
}
/* La huella de ahora mismo (lo que Inicio está enseñando). */
function huellaEstado(S, ahora) {
  var hoy = hoyISO(), c = estadoAlDia(S);
  return huellaBase(S, c, S.movimientos.filter(function (x) { return x.date <= hoy; }), hoy, ahora || new Date().toISOString(), hoy);
}
/* La huella de una foto guardada, para «desde la foto de octubre». */
function huellaFoto(S, corte) {
  return huellaBase(S, corte, S.movimientos.filter(function (x) { return !esPosterior(x, corte); }), corte.date, corte.createdAt || corte.date, corte.date);
}
function cambiosDesde(S, ref, ahora) {
  ahora = ahora || huellaEstado(S);
  var uc = ultimoCorte(S), fotoNueva = !!(uc && (uc.createdAt || uc.date) > ref.t);
  var r = { desde: ref.d, antes: ref.val, ahora: ahora.val, total: ahora.val - ref.val, aportado: 0, comisiones: 0, intereses: 0, cuentas: 0, divisa: 0,
    mercado: 0, nuevas: 0, quitadas: 0, correcciones: 0, movidos: 0, nMovs: 0, pendientes: 0, fotoNueva: fotoNueva,
    hacAntes: ref.hac, hacAhora: ahora.hac, netoAntes: ref.neto, netoAhora: ahora.neto, porPos: {} };
  var flujo = {}, mete = function (ef, signo) { Object.keys(ef.e).forEach(function (id) { flujo[id] = (flujo[id] || 0) + signo * ef.e[id]; }); };
  var netoDe = function (ef) { return Object.keys(ef.e).reduce(function (a, k) { return a + ef.e[k]; }, 0); };
  S.movimientos.forEach(function (m) {
    var n = ahora.m[m.id]; if (!n) return;
    var v = ref.m[m.id];
    if (!v) {
      /* Nuevo para ti: solo cambia el total si la app ya lo cuenta (posterior a la foto) o si desde entonces hay foto. */
      if (!(esPosterior(m, uc) || fotoNueva)) return;
      mete(n, 1); r.aportado += netoDe(n) + n.c; r.comisiones -= n.c; r.nMovs++;
      if (!netoDe(n) || (n.c && netoDe(n) === -n.c)) r.movidos += n.a;
    } else if (JSON.stringify(v) !== JSON.stringify(n)) { mete(v, -1); mete(n, 1); r.correcciones += netoDe(n) - netoDe(v); }
  });
  Object.keys(ref.m).forEach(function (id) { if (!ahora.m[id]) { mete(ref.m[id], -1); r.correcciones -= netoDe(ref.m[id]); } });
  var ids = {}; Object.keys(ref.p).concat(Object.keys(ahora.p), Object.keys(flujo)).forEach(function (id) { ids[id] = 1; });
  Object.keys(ids).forEach(function (id) {
    var a = ref.p[id], b = ahora.p[id], pos = porId(S.posiciones, id);
    var dv = (b ? b[0] : 0) - (a ? a[0] : 0), resto = dv - (flujo[id] || 0);
    r.porPos[id] = dv;
    if (!a) { r.nuevas += resto; return; }
    if (!b) { r.quitadas += resto; return; }
    var div = 0;
    if (a[2] && b[2] && a[2] !== b[2]) div = aBase(a[1], b[2]) - aBase(a[1], a[2]);
    r.divisa += div;
    if (pos && esParado(S, pos)) r.cuentas += resto - div; else r.mercado += resto - div;
  });
  /* Dividendos e intereses: solo se ven en el total cuando una foto nueva trae el saldo con ellos dentro. */
  Object.keys(ahora.i).forEach(function (id) {
    if (ref.i[id] != null) return;
    if (fotoNueva) { r.intereses += ahora.i[id]; r.cuentas -= ahora.i[id]; } else r.pendientes += ahora.i[id];
  });
  return r;
}
/* Las partes que no son cero, en el orden en que se cuentan. Suman siempre el total. */
var PARTES_CAMBIO = [["aportado", "Dinero que has metido", "Dinero que has sacado"], ["intereses", "Intereses y dividendos", "Intereses y dividendos"],
  ["comisiones", "Comisiones devueltas", "Comisiones"], ["cuentas", "Tus cuentas suben", "Tus cuentas bajan"], ["nuevas", "Cosas que has añadido", "Cosas que has añadido"],
  ["quitadas", "Cosas que has quitado", "Cosas que has quitado"], ["correcciones", "Correcciones tuyas", "Correcciones tuyas"], ["divisa", "La divisa", "La divisa"], ["mercado", "El mercado", "El mercado"]];
function partesCambio(r) {
  return PARTES_CAMBIO.filter(function (x) { return r[x[0]]; }).map(function (x) { return { id: x[0], nombre: r[x[0]] > 0 ? x[1] : x[2], cent: r[x[0]] }; });
}
if (typeof module !== "undefined") {
  Object.assign(module.exports, { efectoMov: efectoMov, huellaEstado: huellaEstado, huellaFoto: huellaFoto, cambiosDesde: cambiosDesde, partesCambio: partesCambio });
}

/* ---------- 2.15 · Guardián de cifras: preguntar antes de guardar algo fuera de lo normal. Nunca bloquea. ---------- */
function sospechaCifra(nuevo, ref, minDif) {
  if (!(nuevo >= 0) || !(ref > 0)) return null;
  var dif = Math.abs(nuevo - ref), min = minDif == null ? 50000 : minDif;
  if (nuevo === 0) return ref >= min * 2 ? { tipo: "cero", titulo: "¿De verdad se queda a cero?" } : null;
  if (dif < min) return null;
  var q = nuevo / ref, cerca = function (n) { return q > n * 0.85 && q < n * 1.15; };
  if (cerca(10)) return { tipo: "cero", titulo: "¿Un cero de más?" };
  if (cerca(0.1)) return { tipo: "cero", titulo: "¿Falta un cero?" };
  if (cerca(100) || cerca(1000) || cerca(0.01) || cerca(0.001)) return { tipo: "coma", titulo: "¿Se ha movido la coma?" };
  if (q >= 5) return { tipo: "salto", titulo: "Es " + Math.round(q) + " veces más" };
  if (q <= 0.2) return { tipo: "salto", titulo: "Es " + Math.round(1 / q) + " veces menos" };
  return null;
}
function sospechaFecha(iso, hoy) {
  hoy = hoy || hoyISO(); if (!iso) return null;
  var d = diasEntre(hoy, iso), y = +iso.slice(0, 4), yh = +hoy.slice(0, 4);
  if (d > 1) return { tipo: "fecha", titulo: "La fecha es del futuro", detalle: "Has puesto " + fechaLarga(iso) + "." };
  if (d < -400) return { tipo: "fecha", titulo: y < yh - 1 ? "¿El año es " + y + "?" : "Es de hace más de un año", detalle: "Has puesto " + fechaLarga(iso) + "." };
  return null;
}
function medianaDe(l) { var s = l.slice().sort(function (a, b) { return a - b; }), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : Math.round((s[n / 2 - 1] + s[n / 2]) / 2)) : 0; }
/* Un movimiento se compara con los anteriores de su clase en la misma posición; sin historial, con todo lo que tienes. */
function sospechasMovimiento(S, x, hoy) {
  var l = [], f = sospechaFecha(x.date, hoy); if (f) l.push(f);
  if (x.cargo || !(x.amount > 0)) return l;
  var b = S.settings.base;
  var hist = S.movimientos.filter(function (m) { return !m.cargo && m.id !== x.id && m.posId === x.posId && m.kind === x.kind && m.amount > 0; }).map(function (m) { return m.amount; });
  if (hist.length >= 2) {
    var med = medianaDe(hist), s = sospechaCifra(x.amount, med, 20000);
    if (s) { s.detalle = "Pones " + dinero(x.amount, b, 2) + " y aquí sueles apuntar unos " + dinero(med, b, 0) + "."; l.push(s); }
  } else {
    var t = totales(S, estadoAlDia(S)).val;
    if (x.amount >= 1000000 && x.amount > t) l.push({ tipo: "salto", titulo: "Es más que todo tu patrimonio", detalle: "Pones " + dinero(x.amount, b, 2) + " y hoy tienes " + dinero(t, b, 0) + "." });
  }
  return l;
}
function sospechasIngreso(S, x, hoy) {
  var l = [], f = sospechaFecha(x.date, hoy); if (f) l.push(f);
  var b = S.settings.base;
  var hist = S.ingresos.filter(function (i) { return i.id !== x.id && i.sourceId === x.sourceId && i.net > 0; }).map(function (i) { return i.net; });
  if (hist.length >= 2) {
    var med = medianaDe(hist), s = sospechaCifra(x.net, med, 20000);
    if (s) { s.detalle = "Pones " + dinero(x.net, b, 2) + " y por aquí suelen llegar unos " + dinero(med, b, 0) + "."; l.push(s); }
  } else if (x.net >= 5000000) l.push({ tipo: "salto", titulo: "Es una cifra muy alta", detalle: "Pones " + dinero(x.net, b, 2) + "." });
  return l;
}
if (typeof module !== "undefined") {
  Object.assign(module.exports, { sospechaCifra: sospechaCifra, sospechaFecha: sospechaFecha, sospechasMovimiento: sospechasMovimiento, sospechasIngreso: sospechasIngreso, medianaDe: medianaDe });
}

/* ---------- 2.15 · Tu próximo mes: lo que viene (lo pendiente de hoy ya está en «Lo que toca»). ---------- */
function masDias(iso, n) { var d = fechaDe(iso); d.setDate(d.getDate() + n); return hoyISO(d); }
function agendaMes(S, hoy, dias) {
  hoy = hoy || hoyISO(); var fin = masDias(hoy, dias || 31), l = [], hoyE = null;
  var mesSig = sumaMesesDia(hoy.slice(0, 8) + "01", 1).slice(0, 7);
  (S.plantillas || []).forEach(function (pl) {
    if (!(pl.dia >= 1) || !(pl.amount > 0)) return;
    var p = porId(S.posiciones, pl.posId); if (!p || !p.active || esPractica(S, p)) return;
    var c = pl.counterId ? porId(S.posiciones, pl.counterId) : null; if (pl.counterId && (!c || !c.active)) return;
    [hoy.slice(0, 7), mesSig].forEach(function (mes) {
      var f = diaAportacion(pl, mes);
      if (f <= hoy || f > fin || (pl.desde && f < pl.desde) || (pl.meses && pl.meses[mes])) return;
      var ya = S.movimientos.some(function (m) { return m.posId === pl.posId && (m.kind === "buy" || m.kind === "in" || m.kind === "move") && m.date.slice(0, 7) === mes && (m.counterId || null) === (pl.counterId || null); });
      if (!ya) l.push({ id: "apo-" + pl.id + "-" + mes, fecha: f, tipo: "aportacion", titulo: "Aportación a " + p.name, sub: c ? "Desde " + c.name : "Dinero nuevo", importe: pl.amount, accion: "verPos:" + p.id });
    });
  });
  S.posiciones.forEach(function (p) {
    var c = p.com && p.com.cargo; if (!p.active || p.candidata || esPractica(S, p) || !c || !(c.cada > 0) || !c.desde) return;
    for (var k = 0; k < 600; k++) {
      var f = sumaMesesDia(c.desde, c.cada * k);
      if (f > fin) break;
      if (f <= hoy || (c.hechas && c.hechas[f])) continue;
      if (!hoyE) hoyE = estadoAlDia(S);
      var imp = importeCargo(S, p, hoyE), de = c.de && porId(S.posiciones, c.de);
      if (imp > 0) l.push({ id: "cargo-" + p.id + "-" + f, fecha: f, tipo: "cargo", titulo: "Comisión de " + p.name, sub: "Aproximada" + (de && de.active ? " · desde " + de.name : ""), importe: imp, accion: "verPos:" + p.id });
    }
  });
  if (S.posiciones.some(function (p) { return p.active && !p.candidata; })) {
    var rec = S.settings.recordatorio, dia = rec && rec.dia >= 1 ? Math.min(rec.dia, 28) : 1;
    var claveMes = function (iso) { var x = fechaDe(iso); if (x.getDate() <= 7) x.setDate(0); return x.getFullYear() * 12 + x.getMonth(); };
    [hoy.slice(0, 7), mesSig].forEach(function (mes) {
      var f = mes + "-" + String(dia).padStart(2, "0");
      if (f <= hoy || f > fin || S.cortes.some(function (c) { return claveMes(c.date) === claveMes(f); })) return;
      l.push({ id: "foto-" + mes, fecha: f, tipo: "foto", titulo: "Foto de " + mesDeFoto(f), sub: rec ? "Ya está en tu calendario" : "Apuntar lo que vale cada cosa", importe: 0, accion: "corte", enCalendario: !!rec });
    });
  }
  (S.objetivos || []).forEach(function (o) {
    if (o.logrado || o.pausa || o.repite) return;
    var f = fechaLimite(o); if (!f || f <= hoy || f > fin) return;
    var pr = progresoObjetivo(S, o);
    l.push({ id: "meta-" + o.id, fecha: f, tipo: "meta", titulo: "Fecha de «" + o.titulo + "»", sub: o.clase === "dinero" ? (pr.falta > 0 ? "Te falta" : "Cumplido") : Math.round(pr.pct) + " % hecho", importe: o.clase === "dinero" ? pr.falta : 0, accion: "verObj:" + o.id });
  });
  var orden = { aportacion: 0, cargo: 1, foto: 2, meta: 3 };
  return l.sort(function (a, b) { return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : orden[a.tipo] - orden[b.tipo]; });
}
/* Archivo de calendario con esas fechas (todo el día, aviso a las 9:00). El identificador es estable: reimportar no duplica. */
function icsAgenda(S, l, sello) {
  var t = function (x) { return String(x).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); };
  var f = function (iso) { return iso.replace(/-/g, ""); };
  var out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//M1M0NEY//ES", "CALSCALE:GREGORIAN"];
  l.filter(function (e) { return !e.enCalendario; }).forEach(function (e) {
    var tit = "M1M0NEY · " + e.titulo;
    out.push("BEGIN:VEVENT", "UID:m1m0ney-" + e.id + "@m1m0ney", "DTSTAMP:" + sello, "DTSTART;VALUE=DATE:" + f(e.fecha), "DTEND;VALUE=DATE:" + f(masDias(e.fecha, 1)),
      "SUMMARY:" + t(tit), "DESCRIPTION:" + t(e.sub + (e.importe ? " · " + dinero(e.importe, S.settings.base, 2) : "")),
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + t(tit), "TRIGGER:PT9H", "END:VALARM", "END:VEVENT");
  });
  out.push("END:VCALENDAR");
  return out.join("\r\n");
}
if (typeof module !== "undefined") {
  Object.assign(module.exports, { agendaMes: agendaMes, icsAgenda: icsAgenda, masDias: masDias });
}

/* ---------- 2.16 · Probar sin tocar: vender, que caiga, el futuro, meses de vida y borrador de la renta. Nada de esto guarda datos. ---------- */
function filasDeHoy(S) { return filasCorte(S, estadoAlDia(S)); }
function simularVenta(S, posId, importe, hoy) {
  hoy = hoy || hoyISO();
  var p = porId(S.posiciones, posId), e = estadoAlDia(S);
  if (!p || !e || !e.v[posId]) return null;
  var val = e.v[posId].val, x = Math.max(0, Math.min(Math.round(importe), val)), antes = totales(S, e).val;
  var com = x > 0 ? comisionPropuesta(p, "venta", x) || 0 : 0;
  var gan = x > 0 ? Math.round(gananciaPropuesta(S, posId, x, 0, hoy) - com) : 0;
  var est = impuestoEstimado(S, posId, x, gan, hoy);
  return { pos: p, vale: val, importe: x, ganancia: gan, impuesto: est.importe, regla: est.regla, tributa: est.tributa, comision: com, llega: x - com - est.importe, antes: antes, despues: antes - com - est.importe };
}
function simularCaida(S, pct) {
  var filas = filasDeHoy(S), antes = 0, invertido = 0;
  filas.forEach(function (r) { antes += r.val; if (!esParado(S, r.pos)) invertido += r.val; });
  var pierde = Math.round(invertido * pct / 100);
  return { pct: pct, antes: antes, invertido: invertido, parado: antes - invertido, pierde: pierde, despues: antes - pierde, totalPct: antes > 0 ? pierde / antes * 100 : 0 };
}
/* Lo invertido crece con cada rentabilidad y recibe lo que metes; el dinero parado se queda como está. */
function maquinaTiempo(S, anios, aportMes) {
  var c = simularCaida(S, 0), r = S.settings.rentab || {};
  var esc = [["prudente", r.prudente != null ? r.prudente : 3], ["media", r.media != null ? r.media : 5], ["optimista", r.optimista != null ? r.optimista : 7]];
  return { hoy: c.antes, parado: c.parado, invertido: c.invertido, puesto: c.antes + aportMes * 12 * anios, escenarios: esc.map(function (x) {
    var serie = proyectar(c.invertido, aportMes, x[1], anios).map(function (v) { return v + c.parado; });
    return { id: x[0], pct: x[1], serie: serie, valor: serie[serie.length - 1] };
  }) };
}
/* Meses que podrías vivir vendiéndolo todo (menos comisiones y Hacienda) al ritmo de tu gasto. El plan de pensiones no cuenta. */
function mesesDeVida(S) {
  var e = estadoAlDia(S), gasto = S.settings.gastoMensual;
  if (!e) return null;
  var libre = { date: e.date, fx: e.fx, v: {} }, pension = 0, parado = 0;
  filasCorte(S, e).forEach(function (r) {
    var regla = reglaDe(S, r.pos);
    if (regla && regla.clase === "fijo") { pension += r.val; return; }
    libre.v[r.pos.id] = e.v[r.pos.id]; if (esParado(S, r.pos)) parado += r.val;
  });
  var bruto = totales(S, libre).val, hac = impuestoLatente(S, libre).total, com = comisionSalida(S, libre), neto = bruto - hac - com;
  return { gasto: gasto, bruto: bruto, hacienda: hac, comision: com, neto: neto, parado: parado, pension: pension,
    meses: gasto > 0 ? Math.max(0, Math.floor(neto / gasto)) : null, mesesParado: gasto > 0 ? Math.floor(parado / gasto) : null };
}
/* Lo que hay que copiar al hacer la renta, agrupado por posición. */
function borradorRenta(S, anio) {
  var gr = gananciasRealizadas(S, anio), ventas = {}, rescates = {}, orden = [];
  gr.ventas.forEach(function (m) {
    var id = m.kind === "move" ? m.counterId : m.posId, p = porId(S.posiciones, id), regla = reglaMov(S, m);
    var fijo = regla && regla.clase === "fijo", grupo = fijo ? rescates : ventas;
    if (!grupo[id]) { grupo[id] = { posId: id, nombre: p ? p.name : "—", n: 0, importe: 0, coste: 0, ganancia: 0, retenido: 0, sinUnidades: 0, exento: !!(regla && regla.clase === "exento") }; orden.push(grupo[id]); }
    var g = grupo[id]; g.n++; g.importe += m.amount; g.ganancia += m.gain || 0; g.coste += m.amount - (m.gain || 0);
    if (m.taxManual) g.retenido += m.tax || 0;
    if (!(m.kind === "move" ? m.unitsSrc : m.units)) g.sinUnidades++;
  });
  var cobros = {};
  (gr.rendimientos.lista || []).forEach(function (i) {
    var k = i.posId || "f:" + i.sourceId, p = i.posId && porId(S.posiciones, i.posId), f = porId(S.fuentes, i.sourceId);
    if (!cobros[k]) cobros[k] = { nombre: p ? p.name : f ? f.nombre : "Cobros", bruto: 0, retenido: 0, neto: 0 };
    var b = brutoIngreso(i); cobros[k].bruto += b; cobros[k].neto += i.net || 0; cobros[k].retenido += Math.max(0, b - (i.net || 0));
  });
  var lista = function (o) { return Object.keys(o).map(function (k) { return o[k]; }).sort(function (a, b) { return a.nombre < b.nombre ? -1 : 1; }); };
  return { anio: String(anio), ventas: lista(ventas).filter(function (v) { return !v.exento; }), rescates: lista(rescates), cobros: lista(cobros), impuesto: gr.impuesto, retenido: gr.retenido };
}
function csvRenta(S, b) {
  var n = function (c) { return (c / 100).toFixed(2).replace(".", ","); }, q = function (t) { return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  var l = [["Borrador para la renta " + b.anio, "estimaciones de M1M0NEY"], []];
  if (b.ventas.length) { l.push(["Ventas", "Nº", "Valor de venta", "Valor de compra", "Ganancia o pérdida"]); b.ventas.forEach(function (v) { l.push([v.nombre, String(v.n), n(v.importe), n(v.coste), n(v.ganancia)]); }); l.push([]); }
  if (b.cobros.length) { l.push(["Dividendos e intereses", "Bruto", "Retenido", "Neto"]); b.cobros.forEach(function (v) { l.push([v.nombre, n(v.bruto), n(v.retenido), n(v.neto)]); }); l.push([]); }
  if (b.rescates.length) { l.push(["Planes de pensiones rescatados", "Nº", "Rescatado"]); b.rescates.forEach(function (v) { l.push([v.nombre, String(v.n), n(v.importe)]); }); l.push([]); }
  return l.map(function (f) { return f.map(q).join(";"); }).join("\r\n");
}
if (typeof module !== "undefined") {
  Object.assign(module.exports, { simularVenta: simularVenta, simularCaida: simularCaida, maquinaTiempo: maquinaTiempo, mesesDeVida: mesesDeVida, borradorRenta: borradorRenta, csvRenta: csvRenta });
}

/* ---------- 2.17 · Copiloto 2 y 3: de dónde sale, tu camino y pregúntale. Solo lee; no guarda nada. ---------- */
/* Lo que sería tuyo si hoy lo vendieras todo, pieza a pieza: vale − comisiones − Hacienda (por regla). */
function datosSale(S) {
  var e = estadoAlDia(S); if (!e) return null;
  var filas = filasVisibles(S, e), t = totales(S, e), lat = impuestoLatente(S, e), com = comisionSalida(S, e);
  var coms = filasCorte(S, e).filter(function (r) { return !esParado(S, r.pos) && r.val > 0; }).map(function (r) { return { nombre: r.pos.name, cent: comisionPropuesta(r.pos, "venta", r.val) || 0 }; }).filter(function (x) { return x.cent; });
  var reglas = Object.keys(lat.porRegla).map(function (k) {
    var g = lat.porRegla[k];
    var pos = filas.filter(function (r) { var rg = reglaDe(S, r.pos); return rg && rg.id === k && !esParado(S, r.pos); }).map(function (r) { return { id: r.pos.id, nombre: r.pos.name, ben: r.ben, val: r.val }; }).sort(function (a, b) { return Math.abs(b.ben) - Math.abs(a.ben); });
    return { id: k, nombre: g.regla.nombre, clase: g.regla.clase, pct: g.regla.pct || 0, impuesto: g.impuesto, ganancia: g.ganancia, valor: g.valor, pos: pos };
  }).filter(function (x) { return x.impuesto > 0; }).sort(function (a, b) { return b.impuesto - a.impuesto; });
  return { date: e.date, val: t.val, comision: com, coms: coms, reglas: reglas, hacienda: lat.total, neto: t.val - lat.total - com, n: filas.length };
}
/* La meta de dinero que la app sigue: la de todo el patrimonio si la hay; si no, la de fecha más cercana. */
function metaPrincipal(S) {
  var l = (S.objetivos || []).filter(function (o) { return o.clase !== "vida" && !o.repite && !o.logrado && !o.pausa && o.meta > 0; })
    .map(function (o) { return { o: o, p: progresoObjetivo(S, o) }; }).filter(function (x) { return x.p.falta > 0; });
  var clave = function (x) { return [((x.o.fuente || {}).tipo || "total") === "total" && x.o.cuenta !== "aportado" ? 0 : 1, x.p.limite || "9999", -x.p.pct]; };
  l.sort(function (a, b) { var p = clave(a), q = clave(b); return p[0] - q[0] || (p[1] < q[1] ? -1 : p[1] > q[1] ? 1 : 0) || p[2] - q[2]; });
  return l[0] || null;
}
/* Meses y fecha para cubrir lo que falta a un ritmo mensual (sin contar lo que haga el mercado). */
function llegadaA(falta, ritmo, hoy) {
  if (!(ritmo > 0)) return null;
  var meses = Math.ceil(falta / ritmo);
  return meses > 1200 ? null : { meses: meses, fecha: sumarMeses(hoy || hoyISO(), meses) };
}
/* Tu camino: un punto por foto (hasta 36) y el de hoy. val = vale; puesto = aportado; neto = tuyo tras comisiones y Hacienda. */
function caminoSerie(S) {
  var l = cortesOrdenados(S).slice(-36), e = estadoAlDia(S);
  if (e && l.length) { if (e.date === l[l.length - 1].date) l[l.length - 1] = e; else if (e.date > l[l.length - 1].date) l.push(e); }
  return l.map(function (c) { var t = totales(S, c); return { d: c.date, val: t.val, puesto: t.inv, neto: t.val - impuestoLatente(S, c).total - comisionSalida(S, c) }; });
}

if (typeof module !== "undefined") {
  Object.assign(module.exports, { datosSale: datosSale, metaPrincipal: metaPrincipal, llegadaA: llegadaA, caminoSerie: caminoSerie });
}

/* ---------- 2.18 · Entender las cifras: solo lee ---------- */
/* De dónde sale lo de una posición: cuánto vale (y con qué precio), lo aportado y la diferencia. */
function datosPosicion(S, id) {
  var p = porId(S.posiciones, id), e = estadoAlDia(S), v = e && e.v[id]; if (!p || !v) return null;
  var base0 = e.base || e, antes = base0.v[id], ul = ultimaActualizacion(S, id), a = cuentaYahoo(S, p) ? autoDe(S, p, ultimoCorte(S), hoyISO()) : null;
  var movs = e.provisional ? movimientosPendientes(S).filter(function (m) { return m.date <= hoyISO() && (m.posId === id || m.counterId === id); }) : [];
  return { pos: p, val: v.val, inv: v.inv, ben: v.val - v.inv, pct: v.inv > 0 ? (v.val - v.inv) / v.inv * 100 : null, parado: esParado(S, p), foto: base0.date, actualizada: ul,
    invFoto: antes ? antes.inv : 0, movs: movs, deltaInv: v.inv - (antes ? antes.inv : 0), auto: a && !a.falta ? a : null, units: v.units || null };
}
function haceCuanto(iso, ahora) {
  var m = Math.max(0, Math.round(((ahora || Date.now()) - Date.parse(iso)) / 60000));
  if (m < 1) return "ahora mismo"; if (m < 60) return "hace " + m + " min";
  var h = Math.round(m / 60); if (h < 24) return "hace " + h + " h";
  var d = Math.round(h / 24); return "hace " + d + (d === 1 ? " día" : " días");
}
/* La última vez que contestó Yahoo para las que lleva (la más antigua de todas: la que manda). */
function preciosTraidos(S) {
  var at = null, n = 0, sin = 0;
  S.posiciones.forEach(function (p) { if (!p.active || p.candidata || !cuentaYahoo(S, p)) return; n++; var x = precioVivo(p); if (!x || !x.at) { sin++; return; } if (!at || x.at < at) at = x.at; });
  return n ? { at: at, n: n, sin: sin } : null;
}
if (typeof module !== "undefined") {
  Object.assign(module.exports, { datosPosicion: datosPosicion, haceCuanto: haceCuanto, preciosTraidos: preciosTraidos });
}

/* ---------- 2.19 · Comodidad: calendario y lo que toca este mes ---------- */
/* Próxima fecha de un aviso mensual { dia, hora } desde hoy. Del 29 al 31 pasa al 28 para no saltarse meses. */
function proximaMensual(ev, hoy) {
  var d = fechaDe(hoy || hoyISO()), dia = Math.min(ev.dia, 28);
  if (d.getDate() >= dia) { d.setDate(1); d.setMonth(d.getMonth() + 1); } d.setDate(dia);
  return hoyISO(d);
}
function icsMensual(ev, sello, hoy) {
  var t = function (x) { return String(x).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); };
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//M1M0NEY//ES", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", "UID:m1m0ney-" + ev.uid + "@m1m0ney", "DTSTAMP:" + sello,
    "DTSTART:" + proximaMensual(ev, hoy).replace(/-/g, "") + "T" + ev.hora.replace(":", "") + "00", "DURATION:PT10M", "RRULE:FREQ=MONTHLY;BYMONTHDAY=" + Math.min(ev.dia, 28),
    "SUMMARY:" + t(ev.titulo), "DESCRIPTION:" + t(ev.desc), "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + t(ev.titulo), "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}
function enlaceCalendario(cual, ev, zona, hoy) {
  var f = proximaMensual(ev, hoy), h = ev.hora.split(":"), fin = ("0" + h[0]).slice(-2) + ":" + ("0" + (Number(h[1]) + 10)).slice(-2), e = encodeURIComponent;
  if (cual === "google") return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + e(ev.titulo) + "&details=" + e(ev.desc) + "&dates=" + f.replace(/-/g, "") + "T" + ev.hora.replace(":", "") + "00/" + f.replace(/-/g, "") + "T" + fin.replace(":", "") + "00&ctz=" + e(zona) + "&recur=" + e("RRULE:FREQ=MONTHLY;BYMONTHDAY=" + Math.min(ev.dia, 28));
  return "https://outlook.live.com/calendar/0/deeplink/compose?path=/calendar/action/compose&rru=addevent&subject=" + e(ev.titulo) + "&body=" + e(ev.desc) + "&startdt=" + f + "T" + ev.hora + ":00&enddt=" + f + "T" + fin + ":00";
}
/* Lo que pide un objetivo de dinero este mes: { pide, metido, falta } en céntimos, o null si no tiene ritmo que cumplir.
   Con fecha: lo que faltaba el día 1 repartido entre los meses que quedan. «Cada mes»: su propia cifra. */
function tocaEsteMes(S, o, hoy) {
  hoy = hoy || hoyISO();
  if (!o || o.clase === "vida" || o.pausa || (o.logrado && !o.repite)) return null;
  var dia1 = hoy.slice(0, 8) + "01", p = progresoObjetivo(S, o);
  if (o.repite === "mes") return o.meta > 0 ? { pide: o.meta, metido: p.actual, falta: Math.max(0, o.meta - p.actual) } : null;
  if (o.repite || !p.limite || p.limite <= hoy || !(p.falta > 0) || usoObjetivo(o) === "manual") return null;
  var metido = Math.max(0, flujoObjetivo(S, o, dia1, hoy)), uc = ultimoCorte(S);
  var yaContado = uc && uc.date >= dia1 ? Math.max(0, flujoObjetivo(S, o, dia1, uc.date)) : 0; /* la foto de este mes ya trae lo metido */
  var pide = Math.round((p.falta + yaContado) / Math.max(1, mesesEntre(dia1, p.limite)));
  return { pide: pide, metido: metido, falta: Math.max(0, pide - metido) };
}
/* De dónde a dónde apuntar para un objetivo: la última pareja que usaste para él o, si no hay, lo que más vale de lo suyo. */
function destinoObjetivo(S, o) {
  var e = estadoAlDia(S), suyas = S.posiciones.filter(function (p) { return p.active && !p.candidata && !p.practica && enFuente(S, o, p) && !(o.repite && esParado(S, p)); });
  if (!suyas.length) return null;
  var es = function (id) { return suyas.some(function (p) { return p.id === id; }); }, viva = function (id) { var p = porId(S.posiciones, id); return p && p.active; };
  var ult = S.movimientos.filter(function (m) { return (m.kind === "buy" || m.kind === "in") && es(m.posId) && (!m.counterId || viva(m.counterId)); }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.createdAt || "") < (b.createdAt || "") ? 1 : -1; })[0];
  if (ult) return { hacia: ult.posId, desde: ult.counterId || null };
  var val = function (p) { return e && e.v[p.id] ? e.v[p.id].val : 0; };
  var h = suyas.slice().sort(function (a, b) { return val(b) - val(a); })[0];
  var d = S.posiciones.filter(function (p) { return p.active && !p.practica && p.id !== h.id && esParado(S, p); }).sort(function (a, b) { return val(b) - val(a); })[0];
  return { hacia: h.id, desde: d && !esParado(S, h) ? d.id : null };
}
if (typeof module !== "undefined") {
  Object.assign(module.exports, { proximaMensual: proximaMensual, icsMensual: icsMensual, enlaceCalendario: enlaceCalendario, tocaEsteMes: tocaEsteMes, destinoObjetivo: destinoObjetivo });
}

/* ---------- 2.20 · Cruzar gráficos: 2 o 3 series en el mismo periodo. Solo lee. ----------
   El rendimiento es el de Comparar › Rendimiento (serie() con su índice sin aportaciones). */
function cruzarSerie(S, f, desde, hasta) {
  var pts = serie(S, { fuente: f, desde: desde, hasta: hasta }).puntos, v = pts.filter(Boolean);
  var r = { puntos: pts, vivos: v, inicio: null, fin: null, cambio: null, cambioPct: null, rend: null, mejor: null, peor: null, caida: null };
  if (!v.length) return r;
  var a = v[0], b = v[v.length - 1];
  r.inicio = a.vale; r.fin = b.vale;
  if (v.length < 2) return r;
  r.cambio = b.vale - a.vale; r.cambioPct = a.vale > 0 ? (b.vale / a.vale - 1) * 100 : null; r.rend = b.rend;
  for (var k = 1; k < pts.length; k++) {
    var p = pts[k - 1], q = pts[k];
    if (!p || !q || !(p.vale > 0) || p.indice == null || q.indice == null || !(p.indice > 0)) continue; /* recién abierta o a cero: ese mes no cuenta */
    var m = { pct: (q.indice / p.indice - 1) * 100, fecha: q.fecha };
    if (!r.mejor || m.pct > r.mejor.pct) r.mejor = m; if (!r.peor || m.pct < r.peor.pct) r.peor = m;
  }
  r.caida = caidaMaxima(v);
  return r;
}
/* Tendencias que Joan dibujó en una serie (en valor o en precio), de la más antigua a la más reciente. */
function tendenciasDe(S, clave) {
  var out = [];
  ["valor", "precio"].forEach(function (modo) { ((S.dibujos || {})[clave + "|" + modo] || []).forEach(function (o) { if (o.tipo === "tendencia" && o.b && o.a.t !== o.b.t) out.push({ id: o.id, modo: modo, t0: Math.min(o.a.t, o.b.t), t1: Math.max(o.a.t, o.b.t), o: o, n: out.length }); }); });
  return out.sort(function (a, b) { var x = momentoDib(a.id), y = momentoDib(b.id); return x - y || a.n - b.n; });
}
/* El id de cada dibujo empieza por la hora en que se hizo (uid): sirve para saber cuál es el más reciente. */
function momentoDib(id) { var m = String(id).match(/^d_?-?([a-z0-9]{7,9})/); var t = m ? parseInt(m[1].slice(0, 8), 36) : 0; return t > 1.4e12 && t < 4e12 ? t : 0; }
/* Índice de la serie en una fecha: el de la foto o, entre dos fotos, en línea recta. null fuera de la serie. */
function indiceEn(vivos, t) {
  var prev = null, T = function (p) { return Date.parse(p.fecha); };
  for (var i = 0; i < vivos.length; i++) {
    var p = vivos[i]; if (p.indice == null) { prev = null; continue; }
    if (T(p) === t) return p.indice;
    if (T(p) > t) return prev ? prev.indice + (p.indice - prev.indice) * (t - T(prev)) / (T(p) - T(prev)) : null;
    prev = p;
  }
  return null;
}
/* Ritmo de una tendencia sobre el rendimiento: { total, anual, t0, t1, recortada } en %, o null si no toca el periodo. */
function medirTendencia(vivos, t0, t1) {
  var con = vivos.filter(function (p) { return p.indice != null; }); if (con.length < 2) return null;
  var ini = Date.parse(con[0].fecha), fin = Date.parse(con[con.length - 1].fecha), a = Math.max(t0, ini), b = Math.min(t1, fin);
  if (!(b - a >= 864e5)) return null;
  var ia = indiceEn(vivos, a), ib = indiceEn(vivos, b); if (!(ia > 0) || ib == null) return null;
  var x = ib / ia, dias = (b - a) / 864e5;
  return { total: (x - 1) * 100, anual: x > 0 ? (Math.pow(x, 365.25 / dias) - 1) * 100 : -100, t0: a, t1: b, recortada: a - t0 > 864e5 || t1 - b > 864e5 };
}
/* Primera foto del periodo en la que ya existen todas las series: de ahí salen todas en «Superpuestas». */
function inicioComun(series) {
  var d = null;
  series.forEach(function (s) { var p = s.vivos.filter(function (x) { return x.vale > 0; })[0]; if (!p) d = "9999-12-31"; else if (!d || p.fecha > d) d = p.fecha; });
  return d === "9999-12-31" ? null : d;
}
if (typeof module !== "undefined") {
  Object.assign(module.exports, { cruzarSerie: cruzarSerie, tendenciasDe: tendenciasDe, indiceEn: indiceEn, medirTendencia: medirTendencia, inicioComun: inicioComun });
}

/* ---------- 2.28 · Cuentas nuevas: solo leen ---------- */
/* La mayor caída del índice (sin contar lo que metes): cuándo empezó, dónde tocó fondo y cuándo se recuperó. */
function mayorCaida(puntos) {
  var l = (puntos || []).filter(function (p) { return p && p.indice != null; }), max = null, r = null;
  l.forEach(function (p, k) { if (!max || p.indice > max.indice) max = p; var d = p.indice / max.indice - 1; if (d < -1e-9 && (!r || d < r.d)) r = { d: d, pico: max.fecha, valle: p.fecha, alto: max.indice, k: k }; });
  if (!r) return null;
  var v = l.slice(r.k + 1).filter(function (p) { return p.indice >= r.alto; })[0], ult = l[l.length - 1];
  return { pct: r.d * 100, pico: r.pico, valle: r.valle, vuelve: v ? v.fecha : null, meses: Math.max(1, Math.round(mesesEntre(r.valle, v ? v.fecha : ult.fecha))), falta: v ? 0 : (r.alto / ult.indice - 1) * 100 };
}
/* Lo que tus comisiones te restarían en unos años, con la rentabilidad media de Ajustes y lo que metes ahora.
   Dos cuentas iguales, una con comisiones y otra sin ellas: la diferencia es lo que pagas más lo que ese dinero dejaría de crecer. */
function costeComisiones(S, posId, anios) {
  var e = estadoAlDia(S), hoy = hoyISO(), hace = masDias(hoy, -365), R = (S.settings.rentab || {}).media, rent = R == null ? 5 : R; anios = anios || 10;
  var out = { anios: anios, rent: rent, sin: 0, con: 0, coste: 0, pagado: 0, filas: [] }; if (!e) return out;
  S.posiciones.forEach(function (p) {
    if (posId ? p.id !== posId : esPractica(S, p)) return; if (!p.active || p.candidata || !p.com || esParado(S, p)) return;
    var c = p.com, v0 = e.v[p.id] ? e.v[p.id].val : 0, cp = S.movimientos.filter(function (m) { return m.posId === p.id && (m.kind === "buy" || m.kind === "in" || m.kind === "move") && m.date > hace && m.date <= hoy; });
    var alAnio = cp.reduce(function (a, m) { return a + m.amount; }, 0), n = cp.length, r = Math.pow(1 + rent / 100, 1 / 12) - 1, porMes = alAnio / 12, comMes = n ? (calcComision(c.compra, alAnio / n) || 0) * n / 12 : 0;
    if (!v0 && !alAnio) return;
    var a = v0, b = v0, pag = 0;
    for (var k = 1; k <= anios * 12; k++) {
      a = a * (1 + r) + porMes; var ter = b * (c.ter || 0) / 1200; b = b * (1 + r) - ter + porMes - comMes; pag += ter + comMes;
      if (c.cargo && c.cargo.cada && k % c.cargo.cada === 0) { var g = Math.max(c.cargo.min || 0, (c.cargo.fijo || 0) + b * (c.cargo.pct || 0) / 100 * c.cargo.cada / 12); b -= g; pag += g; }
    }
    var sale = calcComision(c.venta, Math.max(0, b)) || 0; b = Math.max(0, b - sale); pag += sale;
    var x = { pos: p, sin: Math.round(a), con: Math.round(b), coste: Math.round(a) - Math.round(b), pagado: Math.round(pag) }; if (x.coste < 1) return;
    out.sin += x.sin; out.con += x.con; out.coste += x.coste; out.pagado += x.pagado; out.filas.push(x);
  });
  out.filas.sort(function (x, y) { return y.coste - x.coste; }); return out;
}
/* Hace un año, con lo que tenías, lo que metías y tu rentabilidad media, ¿qué habrías esperado hoy? Y lo que hay.
   La diferencia se parte en dos que suman: lo que metiste de más o de menos y lo que hizo el mercado de más o de menos. */
function esperadoContraReal(S) {
  var uc = estadoAlDia(S), cs = cortesOrdenados(S); if (!uc || cs.length < 2) return null;
  var meta = masDias(uc.date, -365), a = cs.filter(function (c) { return c.date <= uc.date && Math.abs(diasEntre(c.date, meta)) <= 62; }).sort(function (x, y) { return Math.abs(diasEntre(x.date, meta)) - Math.abs(diasEntre(y.date, meta)); })[0]; if (!a) return null;
  var meses = Math.max(1, Math.round(mesesEntre(a.date, uc.date))), antes = cs.filter(function (c) { return c.date <= masDias(a.date, -80) && c.date >= masDias(a.date, -400); })[0], R = (S.settings.rentab || {}).media, rent = R == null ? 5 : R;
  var ch = cambioEntre(S, a, uc), ritmo = antes ? Math.round(cambioEntre(S, antes, a).tuyo / Math.max(1, mesesEntre(antes.date, a.date))) : Math.round(ch.tuyo / meses);
  var inv = 0; filasCorte(S, a).forEach(function (r) { if (!esParado(S, r.pos)) inv += r.val; });
  var q = Math.pow(1 + rent / 100, 1 / 12) - 1, v = inv; for (var k = 0; k < meses; k++) v = v * (1 + q) + Math.max(0, ritmo);
  var crece = Math.round(v - inv - Math.max(0, ritmo) * meses), v0 = totales(S, a).val, tuyo = ritmo * meses, esperado = v0 + tuyo + crece, real = totales(S, uc).val;
  return { desde: a.date, meses: meses, rent: rent, ritmo: ritmo, conRitmo: !!antes, antes: v0, esperado: esperado, real: real, dif: real - esperado, difTuyo: ch.tuyo - tuyo, difMercado: ch.mercado - crece };
}
/* Dónde deberías ir hoy para llegar a tu fecha a paso constante, desde que creaste el objetivo. */
function deberiaIr(S, o, hoy) {
  hoy = hoy || hoyISO(); var lim = fechaLimite(o); if (o.clase !== "dinero" || o.repite || o.logrado || o.pausa || !(o.meta > 0) || !lim || !o.creado) return null;
  var ini = o.creado.slice(0, 10), total = diasEntre(ini, lim), van = diasEntre(ini, hoy); if (total < 14 || van < 7 || hoy > lim) return null;
  var uso = usoObjetivo(o), v0 = 0;
  if (uso === "manual") { var m = ((o.fuente || {}).manual || []).slice().sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; })[0]; v0 = m && m.fecha <= ini ? m.importe || 0 : 0; }
  else if ((o.fuente || {}).tipo !== "apartados") { var c = cortesOrdenados(S).filter(function (x) { return x.date <= ini; }).pop(); if (c) filasCorte(S, c, true).forEach(function (r) { if (enFuente(S, o, r.pos)) v0 += o.cuenta === "aportado" ? r.inv : r.val; }); }
  if (v0 >= o.meta) return null; var val = Math.round(v0 + (o.meta - v0) * van / total), act = progresoObjetivo(S, o).actual;
  return { val: val, pct: val / o.meta * 100, dif: act - val, desde: ini, v0: v0 };
}
/* «¿Y si aporto X más al mes?»: cuándo llegas y cuántos meses ganas. Sin contar lo que haga el mercado. */
function conMasAlMes(p, extra, hoy) {
  var ya = llegadaA(p.falta, p.media || 0, hoy), con = llegadaA(p.falta, (p.media || 0) + extra, hoy); if (!con) return null;
  return { fecha: con.fecha, meses: con.meses, gana: ya ? ya.meses - con.meses : null };
}
if (typeof module !== "undefined") {
  Object.assign(module.exports, { esSuma: esSuma, teclaEn: teclaEn, parseNum: parseNum, parseUnidades: parseUnidades, centBuf: centBuf, mayorCaida: mayorCaida, costeComisiones: costeComisiones, esperadoContraReal: esperadoContraReal, deberiaIr: deberiaIr, conMasAlMes: conMasAlMes, codigoMercado: codigoMercado, fuentePrecio: fuentePrecio });
}
