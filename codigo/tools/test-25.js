/* 2.5 · fase 1: motor de series con los ejemplos de la especificación (sección 3). node tools/test-25.js */
"use strict";
const C = require("../src/core.js");
let fallos = 0, ok = 0;
function igual(n, r, e) { if (JSON.stringify(r) === JSON.stringify(e)) { ok++; return; } fallos++; console.log("✗ " + n + "\n   esperado " + JSON.stringify(e) + "\n   obtenido " + JSON.stringify(r)); }
const r2 = x => Math.round(x * 100) / 100;
function base() {
  const S = C.estadoVacio();
  S.familias = [{ id: "rv", nombre: "RV" }, { id: "liq", nombre: "Liq" }];
  S.tipos = [{ id: "fon", nombre: "Fondos", familiaId: "rv", regla: "ahorro" }, { id: "cta", nombre: "Cuenta", familiaId: "liq", parado: true, regla: "exento" }];
  S.posiciones = [{ id: "f", name: "F", tipoId: "fon", currency: "EUR", active: true, fotos: [] }, { id: "b", name: "B", tipoId: "cta", currency: "EUR", active: true, fotos: [] },
    { id: "sim", name: "Sim", tipoId: "fon", currency: "EUR", active: true, fotos: [], practica: true }];
  return S;
}
const corte = (S, id, date, v) => S.cortes.push({ id, date, createdAt: date + "T21:00:00Z", fx: {}, v });
/* 1 · Índice sin aportaciones: vale 1.000, metes 500, vale 1.600 → +10 % */
(function () {
  const S = base();
  corte(S, "c1", "2026-01-31", { f: { val: 100000, inv: 100000 } });
  S.movimientos.push({ id: "m", kind: "in", posId: "f", counterId: null, amount: 50000, date: "2026-02-10", createdAt: "2026-02-10T10:00:00Z" });
  corte(S, "c2", "2026-02-28", { f: { val: 160000, inv: 150000 } });
  const s = C.serie(S, { fuente: { tipo: "posicion", id: "f" }, modo: "rendimiento" });
  igual("+10 % sin contar lo que metiste", r2(s.puntos[1].rend), 10);
  igual("vale / pusiste / mercado", [s.puntos[1].vale, s.puntos[1].pusiste, s.puntos[1].mercado], [160000, 150000, 10000]);
})();
/* 2 · Solo metes 500 y vale 1.500 → 0 % (índice plano) */
(function () {
  const S = base();
  corte(S, "c1", "2026-01-31", { f: { val: 100000, inv: 100000 } });
  S.movimientos.push({ id: "m", kind: "in", posId: "f", counterId: null, amount: 50000, date: "2026-02-10", createdAt: "2026-02-10T10:00:00Z" });
  corte(S, "c2", "2026-02-28", { f: { val: 150000, inv: 150000 } });
  igual("índice plano", r2(C.serie(S, { fuente: { tipo: "posicion", id: "f" } }).puntos[1].rend), 0);
})();
/* 3 · Caída máxima 1,00 → 1,20 → 1,08 → 1,25 = −10 % */
(function () {
  const pts = [1, 1.2, 1.08, 1.25].map((I, k) => ({ fecha: "2026-0" + (k + 1) + "-28", indice: I }));
  const c = C.caidaMaxima(pts);
  igual("caída máxima −10 %", [r2(c.pct), c.fecha], [-10, "2026-03-28"]);
})();
/* 4 · Dentro de un grupo, mover entre sus posiciones no es aportación */
(function () {
  const S = base();
  corte(S, "c1", "2026-01-31", { f: { val: 100000, inv: 100000 }, b: { val: 100000, inv: 100000 } });
  S.movimientos.push({ id: "m", kind: "buy", posId: "f", counterId: "b", amount: 50000, date: "2026-02-10", createdAt: "2026-02-10T10:00:00Z" });
  corte(S, "c2", "2026-02-28", { f: { val: 160000, inv: 150000 }, b: { val: 50000, inv: 50000 } });
  igual("total: la compra se anula; +5 % de mercado", r2(C.serie(S, { fuente: { tipo: "total" } }).puntos[1].rend), 5);
  igual("familia RV: la compra cuenta como entrada → +10 %", r2(C.serie(S, { fuente: { tipo: "familia", id: "rv" } }).puntos[1].rend), 10);
})();
/* 5 · Hueco: sin valor en una foto, el punto es null */
(function () {
  const S = base();
  corte(S, "c1", "2026-01-31", { f: { val: 100000, inv: 100000 } });
  corte(S, "c2", "2026-02-28", { b: { val: 5000, inv: 5000 } });
  corte(S, "c3", "2026-03-31", { f: { val: 110000, inv: 100000 } });
  const s = C.serie(S, { fuente: { tipo: "posicion", id: "f" } });
  igual("hueco null, nunca 0", [s.puntos[1], s.puntos[2].rend], [null, 0]);
})();
/* 6 · Años: base 80.000 (pusiste 70.000); octubre 95.000 (82.000) → +15.000 = 12.000 tuyo + 3.000 mercado */
(function () {
  const S = base();
  corte(S, "c0", "2025-12-31", { f: { val: 8000000, inv: 7000000 } });
  corte(S, "c1", "2026-10-31", { f: { val: 9500000, inv: 8200000 } });
  const a = C.serieAnio(S, 2026), p = a.puntos[0];
  igual("años: cambio, tuyo, mercado", [p.cambio, p.tuyo, p.mercado], [1500000, 1200000, 300000]);
  igual("tuyo + mercado = cambio", p.tuyo + p.mercado, p.cambio);
  igual("base = última foto del año anterior", a.base, "2025-12-31");
})();
/* 7 · Peso: suma 100 % por foto, sin práctica */
(function () {
  const S = base();
  corte(S, "c1", "2026-01-31", { f: { val: 70000, inv: 60000 }, b: { val: 30000, inv: 30000 }, sim: { val: 999999, inv: 1 } });
  const w = ["rv", "liq"].map(id => C.serie(S, { fuente: { tipo: "familia", id }, modo: "peso" }).puntos[0].peso);
  igual("pesos 70 + 30 = 100", [r2(w[0]), r2(w[1]), r2(w[0] + w[1])], [70, 30, 100]);
  igual("la práctica solo cuenta si es la fuente", C.serie(S, { fuente: { tipo: "posicion", id: "sim" } }).puntos[0].vale, 999999);
})();
/* 8 · Dinero parado: plano en 0 % salvo intereses apuntados */
(function () {
  const S = base(); S.fuentes = [{ id: "div", nombre: "Intereses", ahorro: true }];
  corte(S, "c1", "2026-01-31", { b: { val: 100000, inv: 100000 } });
  corte(S, "c2", "2026-02-28", { b: { val: 250000, inv: 250000 } });
  const s0 = C.serie(S, { fuente: { tipo: "posicion", id: "b" } });
  igual("parado sin intereses: 0 % y marca plana", [r2(s0.puntos[1].rend), s0.plana], [0, true]);
  S.ingresos.push({ id: "i", sourceId: "div", posId: "b", net: 1000, gross: 1000, date: "2026-02-15" });
  igual("con 10 € de intereses sobre 1.000 €: +1 %", r2(C.serie(S, { fuente: { tipo: "posicion", id: "b" } }).puntos[1].rend), 1);
})();
/* 9 · Inflación y TIR de tramo corto */
(function () {
  igual("inflación 2,5 % en 12 meses", r2(C.inflacionAcumulada(2.5, 12)), 2.5);
  const S = base(); corte(S, "c1", "2026-01-31", { f: { val: 100000, inv: 100000 } }); corte(S, "c2", "2026-03-15", { f: { val: 110000, inv: 100000 } });
  igual("menos de 3 meses: «necesito 3 meses»", C.tirTramo(S, "2026-01-31", "2026-03-15"), null);
})();
console.log((fallos ? "✗ " : "✓ ") + ok + " pruebas bien, " + fallos + " mal");
process.exit(fallos ? 1 : 0);
