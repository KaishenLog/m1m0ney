/* 2.20 · Cruzar: las cuentas, con series de cifras conocidas. */
const C = require("../src/core.js"), demo = require("/home/claude/demo/demo.json");
let b = 0, m = 0; const ok = (n, c, d) => { c ? b++ : (m++, console.log("✗ " + n, JSON.stringify(d))); }, casi = (a, x, e) => a != null && Math.abs(a - x) < (e || 0.05);
const T = (s) => Date.parse(s);
function base() {
  const S = C.estadoVacio(); S.tipos = [{ id: "ti", nombre: "Fondo", familiaId: "f1", parado: false, regla: "ahorro" }, { id: "tc", nombre: "Cuenta", familiaId: "f2", parado: true }];
  S.familias = [{ id: "f1", nombre: "RV" }, { id: "f2", nombre: "Liq" }]; S.fuentes = [{ id: "int", nombre: "Intereses", ahorro: true }];
  S.posiciones = [["a", "ti"], ["b", "ti"], ["c", "tc"]].map(x => ({ id: x[0], name: x[0], tipoId: x[1], currency: "EUR", active: true, fotos: [] }));
  const F = ["2025-01-31", "2025-02-28", "2025-03-31", "2025-04-30"];
  const foto = (i, v) => ({ id: "k" + i, date: F[i], createdAt: F[i] + "T20:00:00Z", v: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, { val: x[0], inv: x[1], nat: x[0], rate: 1 }])) });
  /* a: 1.000 → 1.100 (+10 %) → mete 500, vale 1.545 (−5 %) → 1.854 (+20 %). c: nómina ahorrada. b: nace en marzo */
  S.cortes = [foto(0, { a: [100000, 100000], c: [50000, 50000] }), foto(1, { a: [110000, 100000], c: [80000, 80000] }), foto(2, { a: [154500, 150000], b: [20000, 20000], c: [60000, 60000] }), foto(3, { a: [185400, 150000], b: [10000, 20000], c: [60100, 60100] })];
  S.movimientos = [{ id: "m1", kind: "buy", posId: "a", counterId: "c", amount: 50000, date: "2025-03-10", createdAt: "2025-03-10T10:00:00Z" }, { id: "m2", kind: "buy", posId: "b", counterId: "c", amount: 20000, date: "2025-03-11", createdAt: "2025-03-11T10:00:00Z" }];
  S.ingresos = [{ id: "i1", sourceId: "int", posId: "c", net: 100, date: "2025-04-10" }];
  return S;
}
const S = base(), a = C.cruzarSerie(S, { tipo: "posicion", id: "a" });
ok("inicio, fin y cambio", a.inicio === 100000 && a.fin === 185400 && a.cambio === 85400 && casi(a.cambioPct, 85.4), a);
ok("rendimiento = 1,10 × 0,95 × 1,20 − 1 = 25,4 %", casi(a.rend, 25.4), a.rend);
ok("mejor y peor mes", casi(a.mejor.pct, 20) && a.mejor.fecha === "2025-04-30" && casi(a.peor.pct, -5) && a.peor.fecha === "2025-03-31", [a.mejor, a.peor]);
ok("mayor caída −5 %", casi(a.caida.pct, -5) && a.caida.fecha === "2025-03-31", a.caida);
const bb = C.cruzarSerie(S, { tipo: "posicion", id: "b" }); ok("serie que nace tarde: empieza en su primera foto", bb.vivos.length === 2 && bb.puntos[0] === null && casi(bb.rend, -50), bb.rend);
const t = C.cruzarSerie(S, { tipo: "total" });
/* total: +100/1500; −55/1900 (a pierde 5 % de 1.100); (309−100+1)/2345 */
const esp = ((1 + 10000 / 150000) * (1 - 5500 / 190000) * (1 + (30900 - 10000 + 100) / 234500) - 1) * 100;
ok("total: lo ahorrado de la nómina no es rendimiento; los intereses sí", casi(t.rend, esp, 0.01), [t.rend, esp]);
ok("dinero parado: solo sus intereses", casi(C.cruzarSerie(S, { tipo: "posicion", id: "c" }).rend, 100 / 60000 * 100, 0.01) && casi(C.cruzarSerie(S, { tipo: "familia", id: "f2" }).rend, 100 / 60000 * 100, 0.01), C.cruzarSerie(S, { tipo: "familia", id: "f2" }).rend);
ok("una sola foto: sin cambio", C.cruzarSerie(S, { tipo: "total" }, "2025-04-01").rend === null);
ok("sin fotos: vacío y sin romperse", C.cruzarSerie(S, { tipo: "posicion", id: "no" }).vivos.length === 0);
/* vendida del todo y vuelta a comprar */
const Z = base(); Z.cortes[1].v.a = { val: 0, inv: 0 }; Z.movimientos.unshift({ id: "m0", kind: "sell", posId: "a", counterId: "c", amount: 110000, gain: 10000, date: "2025-02-10", createdAt: "2025-02-10T10:00:00Z" });
const z = C.cruzarSerie(Z, { tipo: "posicion", id: "a" }); ok("tras quedar a 0, ese mes no cuenta como mejor ni peor", [z.mejor, z.peor].every(x => x && isFinite(x.pct) && x.fecha !== "2025-03-31"), [z.mejor, z.peor]);
const r = C.medirTendencia(a.vivos, T("2025-01-31"), T("2025-04-30")), dias = (T("2025-04-30") - T("2025-01-31")) / 864e5;
ok("tendencia: total y al año", casi(r.total, 25.4) && casi(r.anual, (Math.pow(1.254, 365.25 / dias) - 1) * 100, 0.1) && !r.recortada, r);
const r2 = C.medirTendencia(a.vivos, T("2024-01-31"), T("2025-03-31")); ok("fuera del rango: recortada", r2.recortada && casi(r2.total, 4.5), r2);
ok("no toca el periodo: null", C.medirTendencia(a.vivos, T("2023-01-01"), T("2023-06-01")) === null);
ok("entre dos fotos, en línea recta", casi(C.indiceEn(a.vivos, (T("2025-01-31") + T("2025-02-28")) / 2), 1.05, 0.001));
S.dibujos = { "posicion:a|precio": [{ id: "d-m0000001x", tipo: "tendencia", a: { t: 2, v: 1 }, b: { t: 1, v: 1 } }], "posicion:a|valor": [{ id: "d-m0000009x", tipo: "tendencia", a: { t: 1, v: 1 }, b: { t: 5, v: 1 } }, { id: "d-m0000005x", tipo: "horizontal", a: { t: 1, v: 1 } }] };
const td = C.tendenciasDe(S, "posicion:a"); ok("tendencias en valor y en precio; la última, la más reciente", td.length === 2 && td[1].id === "d-m0000009x" && td[0].t0 === 1, td);
ok("inicio común: cuando existen todas", C.inicioComun([a, bb]) === "2025-03-31" && C.inicioComun([a, { vivos: [] }]) === null);
/* con los datos de ejemplo: el total cuadra con «del mercado» de Inicio, foto a foto */
const cs = demo.cortes.slice().sort((x, y) => x.date < y.date ? -1 : 1); let I = 1; for (let k = 1; k < cs.length; k++) I *= 1 + C.cambioEntre(demo, cs[k - 1], cs[k]).mercado / C.totales(demo, cs[k - 1]).val;
ok("el rendimiento del total cuadra con «del mercado»", casi(C.cruzarSerie(demo, { tipo: "total" }).rend, (I - 1) * 100, 0.3), [C.cruzarSerie(demo, { tipo: "total" }).rend, (I - 1) * 100]);
console.log(b + " bien, " + m + " mal"); process.exit(m ? 1 : 0);
