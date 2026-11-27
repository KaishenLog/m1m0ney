/* Pruebas del núcleo contra cifras calculadas a mano. node tools/test-core.js */
"use strict";
const C = require("../src/core.js");
let fallos = 0, ok = 0;
function igual(nombre, real, esperado) {
  if (JSON.stringify(real) === JSON.stringify(esperado)) { ok++; return; }
  fallos++; console.log("✗ " + nombre + "\n   esperado " + JSON.stringify(esperado) + "\n   obtenido " + JSON.stringify(real));
}

/* --- parseNum y céntimos --- */
igual("coma decimal", C.aCent("1.808,50"), 180850);
igual("sin miles", C.aCent("1808,5"), 180850);
igual("punto decimal", C.aCent("1808.50"), 180850);
igual("miles con punto", C.aCent("1.808"), 180800);
igual("con euro", C.aCent("12 €"), 1200);

/* --- tramos del ahorro --- */
const T = C.perfilEspana().reglas[1].tramos;
igual("tramos 10.000", C.impuestoTramos(1000000, T), 198000);       /* 6000·19% + 4000·21% */
igual("tramos 1.360", C.impuestoTramos(136000, T), 25840);
igual("tramos pérdida", C.impuestoTramos(-5000, T), 0);
igual("tramos 60.000", C.impuestoTramos(6000000, T), 114000 + 924000 + 230000); /* 1140 + 9240 + 2300 */

/* --- escenario completo --- */
const S = C.estadoVacio();
S.settings.monedas = ["EUR", "USD"];
S.settings.fx.USD = { rate: 1.08, date: "2026-01-31", origen: "tecleado" };
S.familias = [{ id: "f-rv", nombre: "Renta variable" }, { id: "f-liq", nombre: "Liquidez" }];
S.tipos = [
  { id: "t-cta", nombre: "Cuenta", familiaId: "f-liq", parado: true, regla: "exento", riesgo: 1 },
  { id: "t-idx", nombre: "Indexados", familiaId: "f-rv", regla: "ahorro", riesgo: 3 },
  { id: "t-acc", nombre: "Acciones", familiaId: "f-rv", regla: "ahorro", riesgo: 4 },
  { id: "t-pen", nombre: "Pensiones", familiaId: "f-rv", regla: "pension", riesgo: 3 }
];
const P = (id, tipoId, currency) => ({ id, name: id, tipoId, currency, active: true, fotos: [] });
S.posiciones = [P("cuenta", "t-cta", "EUR"), P("fondo", "t-idx", "EUR"), P("usa", "t-acc", "USD"), P("plan", "t-pen", "EUR")];

/* Primer corte: se teclea aportado y valor */
const c1 = C.construirCorte(S, "2026-01-31", {
  cuenta: { nat: 500000 }, fondo: { nat: 1100000, inv: 1000000 },
  usa: { nat: 216000, inv: 200000 }, plan: { nat: 300000, inv: 300000 }
}, { createdAt: "2026-01-31T10:00:00Z" });
S.cortes.push(c1);
igual("corte1 USD a EUR", c1.v.usa.val, 200000);
igual("corte1 totales", C.totales(S, c1), { inv: 2000000, val: 2100000, ben: 100000, rate: 5 });

/* Compra: mueve capital de la cuenta al fondo, no lo crea */
S.movimientos.push({ id: "m1", date: "2026-02-10", createdAt: "2026-02-10T09:00:00Z", kind: "buy", amount: 50000, posId: "fondo", counterId: "cuenta" });
const prop = C.propuestaCorte(S, "2026-02-28");
const pf = prop.find(r => r.pos.id === "fondo");
igual("propuesta aportado fondo", pf.inv, 1050000);
igual("propuesta valor sugerido fondo", pf.natSugerido, 1150000);

S.settings.fx.USD = { rate: 1.05, date: "2026-02-28", origen: "tecleado" };
const c2 = C.construirCorte(S, "2026-02-28", {
  cuenta: { nat: 460000 }, fondo: { nat: 1170000 }, usa: { nat: 226800 }, plan: { saltada: true }
}, { createdAt: "2026-02-28T10:00:00Z" });
S.cortes.push(c2);
igual("corte2 cuenta parada inv=val", c2.v.cuenta.inv, 460000);
igual("corte2 usa al cambio nuevo", c2.v.usa.val, 216000);
igual("corte2 plan saltada conserva valor", [c2.v.plan.val, c2.v.plan.stale], [300000, true]);
igual("corte2 totales", C.totales(S, c2).val, 2146000);
igual("corte2 aportado", C.totales(S, c2).inv, 2010000);
(function () { var ch = C.cambioEntre(S, c1, c2); igual("cambio entre cortes", { total: ch.total, aportado: ch.aportado, mercado: ch.mercado }, { total: 46000, aportado: 10000, mercado: 36000 }); })();
igual("el corte 1 no se mueve con el cambio de hoy", C.totales(S, c1).val, 2100000);

/* Hacienda: 1.360 € de ganancia en ahorro → 258,40; pensión 25 % de 3.000 → 750 */
const lat = C.impuestoLatente(S, c2);
igual("impuesto latente", lat.total, 25840 + 75000);

/* Reorganizar no mueve el patrimonio */
const antes = C.totales(S, c2).val;
C.borrarTipo(S, "t-idx", "t-acc");
igual("borrar tipo no mueve patrimonio", C.totales(S, c2).val, antes);
igual("borrar tipo reasigna", S.posiciones.find(p => p.id === "fondo").tipoId, "t-acc");
C.borrarFamilia(S, "f-rv", "f-liq");
igual("borrar familia no mueve patrimonio", C.totales(S, c2).val, antes);

/* Venta sin unidades: coste proporcional. 10 % de 11.700 → coste 1.050, ganancia 120 */
igual("ganancia venta proporcional", C.gananciaPropuesta(S, "fondo", 117000, 0, "2026-03-05"), 12000);

/* Venta con participaciones: FIFO (salen primero las de 100 €): 5 × 100 = 500 de coste, 500 de ganancia */
const S2 = C.estadoVacio();
S2.movimientos = [
  { id: "a", date: "2026-01-01", kind: "buy", amount: 100000, units: 10, posId: "x" },
  { id: "b", date: "2026-02-01", kind: "buy", amount: 200000, units: 10, posId: "x" }
];
igual("coste medio", C.costeMedio(S2, "x").medio, 15000);
igual("ganancia FIFO", C.gananciaPropuesta(S2, "x", 100000, 5, "2026-03-01"), 50000);
igual("FIFO cruza lotes: 15 uds = 1.000 + 5 × 200 = 2.000", C.costeFIFO(S2, "x", 15, "2026-03-01"), 200000);
igual("FIFO sin bastantes lotes", C.costeFIFO(S2, "x", 25, "2026-03-01"), null);

/* Perfil fiscal con vigencia: el pasado usa el suyo */
const S3 = C.estadoVacio();
S3.perfiles.push({ id: "fp-au", pais: "Australia", vigenteDesde: "2027-07-01", usado: true, reglas: [{ id: "cgt", nombre: "CGT", clase: "fijo", pct: 15 }], normas: {} });
igual("perfil vigente antes", C.perfilEn(S3, "2027-01-01").id, "fp-es");
igual("perfil vigente después", C.perfilEn(S3, "2027-08-01").id, "fp-au");
S3.perfiles.push({ id: "fp-x", pais: "Borrador", vigenteDesde: "2027-09-01", reglas: [], normas: {} });
igual("un borrador sin activar no rige", C.perfilEn(S3, "2027-10-01").id, "fp-au");
igual("reglas huérfanas al cambiar", C.reglasHuerfanas(S, S3.perfiles[1]).length, 4);

/* Migración v1 → v2: idéntico al céntimo */
const v1 = {
  version: 4, positions: [
    { id: "p1", name: "Diario", accountId: "a1", cat: "efectivo", risk: "fija", active: true },
    { id: "p2", name: "S&P", accountId: "a2", cat: "fondos", risk: "variable", active: true },
    { id: "p3", name: "Oro", accountId: "a2", cat: "metales", risk: "fija", active: true }],
  cats: [{ id: "efectivo", name: "Efectivo", slot: 5, cash: true }, { id: "fondos", name: "Fondos", slot: 2 }, { id: "metales", name: "Oro", slot: 3 }],
  accounts: [{ id: "a1", name: "Banco", kind: "Banco" }, { id: "a2", name: "Bróker", kind: "Bróker" }],
  snapshots: [
    { id: "s1", date: "2025-07-31", v: { p1: { inv: 1234.56, val: 1234.56 }, p2: { inv: 10000, val: 10987.33 }, p3: { inv: 500.1, val: 488.9 } } },
    { id: "s2", date: "2025-08-31", v: { p1: { inv: 900, val: 900 }, p2: { inv: 10334.56, val: 11500.01 }, p3: { inv: 500.1, val: 520 } } }],
  ops: [{ id: "o1", type: "BUY", date: "2025-08-10", amount: 334.56, positionId: "p2", counterId: "p1" }],
  incomes: [{ id: "i1", ym: "2025-07", gross: 2500, net: 1900, irpf: 15 }],
  templates: [{ id: "t1", positionId: "p2", counterId: "p1", amount: 25, concept: "S&P" }],
  targets: { fondos: { min: 60, max: 70 }, metales: { min: 10, max: 20 } }
};
const M = C.sanear(C.desdeV1(v1));
igual("migración sin diferencias", C.compararConV1(v1, M), []);
igual("migración total s2", C.totales(M, M.cortes[1]).val, 90000 + 1150001 + 52000);
igual("migración familia oro = renta fija", M.familias.find(f => f.id === M.tipos.find(t => t.id === "t-metales").familiaId).nombre, "Renta fija");
igual("migración plan de reparto", M.planes[0].objetivo, { "t-fondos": 65, "t-metales": 15 });
igual("migración ingresos", M.ingresos[0].net, 190000);

/* Ida y vuelta JSON sin pérdidas */
igual("ida y vuelta JSON", C.totales(JSON.parse(JSON.stringify(M)), JSON.parse(JSON.stringify(M)).cortes[1]).val, C.totales(M, M.cortes[1]).val);


/* --- Arreglos del informe del 24 nov 2026 --- */
igual("0.085 es decimal", C.parseNum("0.085"), 0.085);
igual("1.500 siguen siendo miles", C.parseNum("1.500"), 1500);
igual("unidades 0.085", C.parseUnidades("0.085"), 0.085);
igual("unidades 2.5", C.parseUnidades("2.5"), 2.5);
igual("unidades 0,085", C.parseUnidades("0,085"), 0.085);
igual("unidades 1.234,5", C.parseUnidades("1.234,5"), 1234.5);
{
  const RealDate = Date;
  const conFecha = (iso, fn) => { global.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(iso); } static now() { return new RealDate(iso).getTime(); } static parse(x) { return RealDate.parse(x); } }; try { return fn(); } finally { global.Date = RealDate; } };
  const R = C.estadoVacio(); R.cortes = [{ id: "a", date: "2027-01-10", v: {} }, { id: "b", date: "2027-02-10", v: {} }];
  igual("racha el 31 de marzo", conFecha("2027-03-31T10:00:00", () => C.racha(R)), 2);
  igual("racha el 30 de mayo sin abril", conFecha("2027-05-30T10:00:00", () => C.racha(R)), 0);
  R.cortes.push({ id: "c", date: "2027-03-15", v: {} });
  igual("racha el 31 de marzo con marzo", conFecha("2027-03-31T10:00:00", () => C.racha(R)), 3);
  igual("fecha local de un ISO a las 00:30 en Madrid", C.fechaLocal("2026-11-23T23:30:00.000Z"), conFecha("2026-11-24T00:30:00", () => C.fechaLocal("2026-11-23T23:30:00.000Z")));
}
{
  const V = C.estadoVacio(); V.tipos = [{ id: "t", nombre: "F", regla: "ahorro" }];
  V.posiciones = [{ id: "f", name: "Fondo", tipoId: "t", active: true }, { id: "cta", name: "Cuenta", tipoId: "t", active: true }];
  V.cortes = [{ id: "c0", date: "2026-10-01", createdAt: "2026-10-01T10:00:00Z", v: { f: { val: 120000, inv: 100000, nat: 120000 }, cta: { val: 50000, inv: 50000, nat: 50000 } } }];
  const nueva = C.gananciaPropuesta(V, "f", 60000, 0, "2026-10-05");
  V.movimientos = [{ id: "m1", date: "2026-10-05", createdAt: "2026-10-05T10:00:00Z", kind: "sell", amount: 60000, posId: "f", counterId: "cta", gain: nueva }];
  igual("venta nueva: ganancia proporcional", nueva, 10000);
  igual("editar la venta: misma ganancia", C.gananciaPropuesta(V, "f", 60000, 0, "2026-10-05", "m1"), 10000);
}

/* --- SCHEMA 2: objetivos, periodos, ideas y planificador --- */
{
  const RealDate = Date;
  const conFecha = (iso, fn) => { global.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(iso); } static now() { return new RealDate(iso).getTime(); } static parse(x) { return RealDate.parse(x); } }; try { return fn(); } finally { global.Date = RealDate; } };
  igual("periodo mes", C.periodo("mes", "2027-03-31"), "2027-03");
  igual("periodo trimestre", C.periodo("trimestre", "2027-05-02"), "2027-T2");
  igual("periodo semana ISO 1 ene 2027", C.periodo("semana", "2027-01-01"), "2026-S53");
  igual("periodo año", C.periodo("anio", "2027-12-31"), "2027");
  igual("fin de trimestre", C.finDePeriodo("trimestre", "2027-05-02"), "2027-06-30");
  igual("fin de semana (domingo)", C.finDePeriodo("semana", "2026-11-24"), "2026-11-29");
  const O = C.estadoVacio();
  O.familias = [{ id: "rv", nombre: "Variable" }, { id: "liq", nombre: "Liquidez" }];
  O.tipos = [{ id: "tf", nombre: "Fondo", familiaId: "rv" }, { id: "tc", nombre: "Cuenta", familiaId: "liq", parado: true }];
  O.posiciones = [{ id: "f", name: "Fondo", tipoId: "tf", active: true }, { id: "c", name: "Cuenta", tipoId: "tc", active: true }];
  O.cortes = [{ id: "k", date: "2026-11-01", createdAt: "2026-11-01T09:00:00Z", v: { f: { val: 600000, inv: 500000 }, c: { val: 400000, inv: 400000 } } }];
  O.movimientos = [{ id: "m", date: "2026-10-10", kind: "buy", amount: 60000, posId: "f", counterId: "c" }];
  const total = { id: "o1", clase: "dinero", titulo: "Total", meta: 2000000, fuente: { tipo: "total" }, cuenta: "valor", plazo: "sin" };
  const p1 = conFecha("2026-11-24T10:00:00", () => C.progresoObjetivo(O, total));
  igual("objetivo total: lleva", p1.actual, 1000000);
  igual("objetivo total: 50 %", p1.pct, 50);
  igual("objetivo total sin plazo: sin estado", p1.estado, null);
  const liq = { id: "o2", clase: "dinero", meta: 400000, fuente: { tipo: "familia", ids: ["liq"] }, cuenta: "valor" };
  igual("objetivo de familia: lleva la liquidez", conFecha("2026-11-24T10:00:00", () => C.progresoObjetivo(O, liq)).pct, 100);
  const aport = { id: "o3", clase: "dinero", meta: 1000000, fuente: { tipo: "tipo", ids: ["tf"] }, cuenta: "aportado" };
  igual("objetivo por aportado", conFecha("2026-11-24T10:00:00", () => C.progresoObjetivo(O, aport)).actual, 500000);
  O.objetivos = [total, liq];
  const nuevos = conFecha("2026-11-24T10:00:00", () => C.revisarLogros(O));
  igual("se logra el de liquidez", nuevos.map(o => o.id), ["o2"]);
  igual("logrado congela el valor", liq.logrado, { fecha: "2026-11-24", valor: 400000 });
  O.cortes[0].v.c.val = 100000;
  igual("logrado se queda logrado", conFecha("2026-11-25T10:00:00", () => C.progresoObjetivo(O, liq)).estado, "logrado");
  const mensual = { id: "o4", clase: "dinero", meta: 50000, fuente: { tipo: "total" }, repite: "mes" };
  O.movimientos.push({ id: "m2", date: "2026-11-05", kind: "in", amount: 30000, posId: "f" });
  igual("cada mes: cuenta lo invertido este mes", conFecha("2026-11-24T10:00:00", () => C.progresoObjetivo(O, mensual)).actual, 30000);
  const vida = { id: "v", clase: "vida", pasos: [{ t: "a", hecho: true }, { t: "b" }, { t: "c" }, { t: "d", hecho: true }] };
  igual("vida por pasos: 50 %", C.progresoObjetivo(O, vida).pct, 50);
  const conPlazo = { id: "o5", clase: "dinero", meta: 1360000, fuente: { tipo: "total" }, fecha: "2027-11-24" };
  const p5 = conFecha("2026-11-24T10:00:00", () => C.progresoObjetivo(O, conPlazo));
  igual("con fecha: falta", p5.falta, 660000);
  igual("con fecha: necesario al mes ≈ 55.000", Math.abs(p5.necesarioMes - 55000) < 300, true);

  const sim = C.simularIdea({ ini: 300000, mens: 20000, ventas: 50000, crec: 0 }, 1);
  igual("simulación: caja al año", sim.final, -300000 + 12 * 30000);
  igual("simulación: recupera en el mes 10", sim.recupera, 10);
  igual("simulación sin nada", C.simularIdea({}, 1).final, 0);

  const plan = C.planDelMes(O, { objetivo: { rv: 70, liq: 30 }, aportacion: 100000, modo: "aportar" });
  igual("plan suma la aportación", plan.reduce((a, x) => a + x.importe, 0), 100000);
  const plv = C.planDelMes(O, { objetivo: { rv: 70, liq: 30 }, modo: "vender" });
  igual("vender y comprar suma cero", plv.reduce((a, x) => a + x.importe, 0), 0);
}

{
  const P = C.estadoVacio(); P.tipos = [{ id: "t", nombre: "F" }]; P.posiciones = [{ id: "a", name: "A", tipoId: "t", active: true }];
  P.cortes = [{ id: "1", date: "2025-01-01", v: { a: { val: 100000, inv: 100000 } } }, { id: "2", date: "2026-01-01", v: { a: { val: 110000, inv: 100000 } } }];
  igual("TIR de un 10 % en un año", Math.round(C.tirAnual(P)), 10);
  P.cortes.push({ id: "3", date: "2026-01-02", v: { a: { val: 160000, inv: 150000 } } });
  igual("TIR no cambia por meter dinero", Math.round(C.tirAnual(P)), 10);
  igual("proyección sin rentabilidad", C.proyectar(0, 10000, 0, 2), [0, 120000, 240000]);
}
{
  const H = C.estadoVacio();
  H.tipos = [{ id: "tf", nombre: "Fondo", regla: "ahorro" }, { id: "tp", nombre: "Plan", regla: "pension" }, { id: "tc", nombre: "Cuenta", parado: true }];
  H.posiciones = [{ id: "f", name: "F", tipoId: "tf", active: true }, { id: "pp", name: "P", tipoId: "tp", active: true }, { id: "c", name: "C", tipoId: "tc", active: true }];
  const ra = C.impuestoEstimado(H, "f", 500000, 100000, "2026-11-01");
  igual("retirada de un fondo: 19 % de 1.000 €", [ra.importe, ra.tributa], [19000, true]);
  igual("de una cuenta no tributa", C.impuestoEstimado(H, "c", 500000, 0, "2026-11-01").tributa, false);
  H.movimientos = [
    { id: "a", date: "2026-03-01", kind: "sell", amount: 500000, posId: "f", gain: 100000 },
    { id: "b", date: "2026-04-01", kind: "out", amount: 200000, posId: "f", gain: 50000, tax: 12000, taxManual: true },
    { id: "d", date: "2026-05-01", kind: "out", amount: 100000, posId: "f", gain: 20000, tributa: false },
    { id: "e", date: "2026-06-01", kind: "out", amount: 100000, posId: "c" }];
  const gr = C.gananciasRealizadas(H, "2026");
  igual("realizadas: venta + retirada, sin la marcada como no tributa", gr.ganancia, 150000);
  igual("impuesto: estimado de la venta + lo corregido a mano", gr.impuesto, 19000 + 12000);
}
console.log((fallos ? "✗ " : "✓ ") + ok + " pruebas bien, " + fallos + " mal");
process.exit(fallos ? 1 : 0);
