/* Pruebas de la 2.4 · fase 1: apartados, práctica, a mano y compatibilidad. node tools/test-24.js */
"use strict";
const C = require("../src/core.js");
let fallos = 0, ok = 0;
function igual(n, r, e) { if (JSON.stringify(r) === JSON.stringify(e)) { ok++; return; } fallos++; console.log("✗ " + n + "\n   esperado " + JSON.stringify(e) + "\n   obtenido " + JSON.stringify(r)); }
function base() {
  const S = C.estadoVacio();
  S.familias = [{ id: "rv", nombre: "RV" }, { id: "liq", nombre: "Liquidez" }];
  S.tipos = [{ id: "cta", nombre: "Cuenta", familiaId: "liq", parado: true, regla: "exento" }, { id: "fon", nombre: "Fondos", familiaId: "rv", regla: "ahorro" }];
  const P = (id, tipoId, extra) => Object.assign({ id, name: id, tipoId, currency: "EUR", active: true, fotos: [] }, extra || {});
  S.posiciones = [P("rem", "cta"), P("msci", "fon"), P("sim", "fon", { practica: true })];
  S.cortes.push({ id: "c1", date: "2026-10-31", createdAt: "2026-10-31T20:00:00Z", fx: {}, v: { rem: { val: 1994800, inv: 1994800, nat: 1994800 }, msci: { val: 1000000, inv: 800000, nat: 1000000 }, sim: { val: 1200000, inv: 1000000, nat: 1200000 } } });
  return S;
}
const O = (id, fuente, extra) => Object.assign({ id, clase: "dinero", titulo: id, meta: 5000000, cuenta: "valor", fuente, plazo: "sin", repite: null, bitacora: [], fotos: [], periodos: {} }, extra || {});

/* 1 · Sin doble conteo */
(function () {
  const S = base();
  S.objetivos = [O("colchon", { tipo: "posiciones", ids: ["rem"] }), O("japon", { tipo: "apartados", partes: [{ posId: "rem", modo: "importe", valor: 300000 }] }), O("hito", { tipo: "total", ids: [] }, { meta: 15000000 })];
  igual("Colchón cuenta lo que queda", C.progresoObjetivo(S, S.objetivos[0]).actual, 1694800);
  igual("Japón cuenta su apartado", C.progresoObjetivo(S, S.objetivos[1]).actual, 300000);
  igual("el hito mide el patrimonio real (sin práctica)", C.progresoObjetivo(S, S.objetivos[2]).actual, 2994800);
  const r = C.repartoReservas(S, C.ultimoCorte(S)).pos.rem;
  igual("libre en la cuenta: 0 (Colchón la tiene entera)", [r.apartado, r.entera, r.libre], [300000, 1694800, 0]);
  igual("quién la tiene entera", C.duenoEntera(S, "rem").id, "colchon");
})();
/* 2 · Apartado en % sube con el fondo */
(function () {
  const S = base();
  S.objetivos = [O("casa", { tipo: "apartados", partes: [{ posId: "msci", modo: "porcentaje", valor: 20 }] })];
  igual("20 % de 10.000 €", C.progresoObjetivo(S, S.objetivos[0]).actual, 200000);
  S.cortes.push({ id: "c2", date: "2026-11-30", createdAt: "2026-11-30T20:00:00Z", fx: {}, v: { rem: { val: 1994800, inv: 1994800, nat: 1994800 }, msci: { val: 1100000, inv: 800000, nat: 1100000 }, sim: { val: 1200000, inv: 1000000, nat: 1200000 } } });
  igual("20 % de 11.000 €", C.progresoObjetivo(S, S.objetivos[0]).actual, 220000);
})();
/* 3 · Exceso: apartados que no caben se escalan y avisan */
(function () {
  const S = base();
  S.cortes[0].v.rem = { val: 1050000, inv: 1050000, nat: 1050000 };
  S.objetivos = [O("a", { tipo: "apartados", partes: [{ posId: "rem", modo: "importe", valor: 800000 }] }), O("b", { tipo: "apartados", partes: [{ posId: "rem", modo: "importe", valor: 400000 }] })];
  igual("a se escala: 8.000 × 10.500/12.000", C.progresoObjetivo(S, S.objetivos[0]).actual, 700000);
  igual("b se escala: 4.000 × 10.500/12.000", C.progresoObjetivo(S, S.objetivos[1]).actual, 350000);
  const av = C.avisosApartados(S);
  igual("sale el aviso", [av.length, av[0].importes, av[0].val], [1, 1200000, 1050000]);
})();
/* 4 · Práctica: no toca patrimonio, aportado, reparto, impuesto ni TIR */
(function () {
  const S = base(), uc = C.ultimoCorte(S);
  const S2 = base(); S2.posiciones = S2.posiciones.filter(p => p.id !== "sim"); delete S2.cortes[0].v.sim;
  const t1 = C.totales(S, uc), t2 = C.totales(S2, C.ultimoCorte(S2));
  igual("patrimonio y aportado iguales que sin ella", [t1.val, t1.inv], [t2.val, t2.inv]);
  igual("reparto igual", C.agrupar(S, uc, "familia").map(g => [g.grupo.id, g.val]), C.agrupar(S2, C.ultimoCorte(S2), "familia").map(g => [g.grupo.id, g.val]));
  igual("impuesto latente igual", C.impuestoLatente(S, uc).total, C.impuestoLatente(S2, C.ultimoCorte(S2)).total);
  S.movimientos.push({ id: "v1", kind: "sell", posId: "sim", counterId: null, amount: 300000, gain: 50000, date: "2026-11-10", createdAt: "2026-11-10T10:00:00Z", currency: "EUR" });
  igual("una venta de práctica no va a Hacienda", C.gananciasRealizadas(S, "2026").ganancia || 0, 0);
  S.objetivos = [O("sim", { tipo: "posiciones", ids: ["sim"] })];
  igual("un objetivo conectado a ella sí avanza", C.progresoObjetivo(S, S.objetivos[0]).actual, 1200000);
  const S3 = base(); S3.objetivos = []; const tir1 = C.tirAnual(S3); igual("TIR sin cortes suficientes: igual", tir1, C.tirAnual(S2));
})();
/* 5 · A mano: no toca el patrimonio */
(function () {
  const S = base();
  S.objetivos = [O("hucha", { tipo: "manual", manual: [{ fecha: "2026-09-01", importe: 50000, nota: "" }, { fecha: "2026-11-01", importe: 64000, nota: "" }] })];
  igual("lleva el último importe", C.progresoObjetivo(S, S.objetivos[0]).actual, 64000);
  igual("el patrimonio no cambia", C.totales(S, C.ultimoCorte(S)).val, 2994800);
})();
/* 6 · Movimiento marcado para un objetivo con apartado en euros */
(function () {
  const S = base();
  S.objetivos = [O("japon", { tipo: "apartados", partes: [{ posId: "rem", modo: "importe", valor: 300000 }] })];
  const m = { id: "m1", kind: "in", posId: "rem", counterId: null, amount: 50000, objetivoId: "japon", date: "2026-11-05" };
  C.aplicarMovObjetivo(S, m, 1);
  igual("el apartado sube lo apuntado", S.objetivos[0].fuente.partes[0].valor, 350000);
  C.aplicarMovObjetivo(S, m, -1);
  igual("al borrar, vuelve", S.objetivos[0].fuente.partes[0].valor, 300000);
  const s2 = { id: "m2", kind: "out", posId: "rem", amount: 900000, objetivoSale: "japon", date: "2026-11-06" };
  C.aplicarMovObjetivo(S, s2, 1);
  igual("sale de lo apartado, sin bajar de 0", S.objetivos[0].fuente.partes[0].valor, 0);
})();
/* 7 · Migración: copia antigua sin campos nuevos */
(function () {
  const S = C.sanear({ schema: 2, posiciones: [{ id: "x", name: "X" }], objetivos: [{ id: "o", clase: "dinero" }] });
  igual("practica por defecto false", S.posiciones[0].practica, false);
  igual("fuente por defecto total", S.objetivos[0].fuente.tipo, "total");
  igual("esquema 3", S.schema, 3);
})();
console.log((fallos ? "✗ " : "✓ ") + ok + " pruebas bien, " + fallos + " mal");
process.exit(fallos ? 1 : 0);
