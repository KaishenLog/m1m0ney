/* 2.13 · Comisiones: cifras concretas. node tools/test-213.js */
"use strict";
const C = require("../src/core.js");
let fallos = 0, ok = 0;
function igual(n, r, e) { if (JSON.stringify(r) === JSON.stringify(e)) { ok++; return; } fallos++; console.log("✗ " + n + "\n   esperado " + JSON.stringify(e) + "\n   obtenido " + JSON.stringify(r)); }
function base() {
  const S = C.estadoVacio();
  S.familias = [{ id: "rv", nombre: "RV" }, { id: "liq", nombre: "Liq" }];
  S.tipos = [{ id: "fon", nombre: "Fondos", familiaId: "rv", regla: "ahorro" }, { id: "cta", nombre: "Cuenta", familiaId: "liq", parado: true, regla: "exento" }];
  S.posiciones = [{ id: "f", name: "F", tipoId: "fon", currency: "EUR", active: true, fotos: [] }, { id: "g", name: "G", tipoId: "fon", currency: "EUR", active: true, fotos: [] },
    { id: "b", name: "Banco", tipoId: "cta", currency: "EUR", active: true, fotos: [] }];
  S.cortes.push({ id: "c1", date: "2026-10-31", createdAt: "2026-10-31T21:00:00Z", fx: {}, v: { f: { val: 1000000, inv: 900000 }, g: { val: 0, inv: 0 }, b: { val: 1000000, inv: 1000000 } } });
  return S;
}
let n = 0;
const mov = (S, o) => { n++; const m = Object.assign({ id: "m" + n, date: "2026-11-10", createdAt: "2026-11-10T1" + (n % 10) + ":00:00Z", counterId: null }, o); S.movimientos.push(m); return m; };
const foto = (S) => { const e = C.estadoAlDia(S), t = C.totales(S, e); return { b: e.v.b.val, f: [e.v.f.val, e.v.f.inv], g: e.v.g ? [e.v.g.val, e.v.g.inv] : null, val: t.val, inv: t.inv }; };
const cambio = (S) => { const c = C.cambioEntre(S, S.cortes[0], C.estadoAlDia(S)); return [c.total, c.tuyo, c.mercado]; };

/* 0 · Configurar una comisión no mueve nada */
(function () {
  const S = base(); const antes = foto(S);
  S.posiciones[0].com = { compra: { fijo: 100 }, venta: { pct: 0.12, min: 100, max: 2500 }, cargo: { pct: 0.2, cada: 3, desde: "2026-01-01" }, ter: 0.12 };
  igual("configurar no mueve el patrimonio", foto(S), antes);
})();
/* 1 · Compra de 1.000 € desde el banco con 1 € de comisión */
(function () {
  const S = base(); mov(S, { kind: "buy", posId: "f", counterId: "b", amount: 100000, fee: 100 });
  igual("banco paga 1.001, fondo vale +1.000 y aportado +1.001", foto(S), { b: 899900, f: [1100000, 1000100], g: [0, 0], val: 1999900, inv: 1900000 });
  igual("lo tuyo no cambia; el mercado −1 €", cambio(S), [-100, 0, -100]);
  igual("el banco necesita 1.001", C.comprobarSaldo(S, { kind: "buy", posId: "f", counterId: "b", amount: 999900, fee: 200 }, "m1") !== null, true);
})();
/* 2 · Dinero nuevo 500 € con 2 € de comisión */
(function () {
  const S = base(); mov(S, { kind: "in", posId: "f", amount: 50000, fee: 200 });
  igual("fondo +500, aportado +502", foto(S).f, [1050000, 950200]);
  igual("aportaste 502, mercado −2", cambio(S), [50000, 50200, -200]);
})();
/* 3 · Venta de 5.000 € (mitad) con 1 € al banco */
(function () {
  const S = base();
  const g = C.gananciaPropuesta(S, "f", 500000, 0, "2026-11-10") - 100;
  igual("ganancia neta de comisión 500 − 1", g, 49900);
  mov(S, { kind: "sell", posId: "f", counterId: "b", amount: 500000, fee: 100, gain: g });
  igual("banco +4.999; fondo 5.000 con aportado 4.500", foto(S), { b: 1499900, f: [500000, 450000], g: [0, 0], val: 1999900, inv: 1949900 });
  igual("vender no es dinero tuyo: mercado −1", cambio(S), [-100, 0, -100]);
})();
/* 4 · Retirada fuera con comisión */
(function () {
  const S = base(); const g = C.gananciaPropuesta(S, "f", 500000, 0, "2026-11-10") - 300;
  mov(S, { kind: "out", posId: "f", amount: 500000, fee: 300, gain: g });
  igual("sacas 4.997 (tuyo) y el mercado −3", cambio(S), [-500000, -499700, -300]);
})();
/* 5 · Traspaso entre fondos con 3 € de comisión */
(function () {
  const S = base(); mov(S, { kind: "move", posId: "g", counterId: "f", amount: 100000, fee: 300, traspaso: true, gain: 10000 });
  const x = foto(S);
  igual("F baja 1.000, G recibe 997 con el coste", [x.f, x.g], [[900000, 810000], [99700, 90000]]);
  igual("lo tuyo no cambia, mercado −3", cambio(S), [-300, 0, -300]);
})();
/* 6 · Custodia 12 € desde el banco */
(function () {
  const S = base(); mov(S, { kind: "out", posId: "b", amount: 1200, cargo: true, comPos: "f", gain: null });
  igual("banco −12; el fondo ni se entera", foto(S), { b: 998800, f: [1000000, 900000], g: [0, 0], val: 1998800, inv: 1898800 });
  igual("no es dinero que sacas: mercado −12", cambio(S), [-1200, 0, -1200]);
  igual("no tributa ni es venta", [C.esRealizacion ? C.esRealizacion(S, S.movimientos[0]) : false, C.aniosConVentas(S)], [false, []]);
  igual("sale en el total de comisiones", C.comisionesEntre(S, null, "2026-12-31"), 1200);
})();
/* 7 · Custodia cobrada del propio fondo: baja su valor, no su aportado */
(function () {
  const S = base(); mov(S, { kind: "out", posId: "f", amount: 1500, cargo: true, comPos: "f", gain: null });
  igual("fondo −15 en valor", foto(S).f, [998500, 900000]);
  igual("mercado −15", cambio(S), [-1500, 0, -1500]);
})();
/* 8 · Regla: fijo + % con mínimo y máximo */
(function () {
  const r = { pct: 0.12, min: 100, max: 2500 };
  igual("mínimo 1 €", C.calcComision(r, 50000), 100);
  igual("0,12 % de 10.000 = 12 €", C.calcComision(r, 1000000), 1200);
  igual("máximo 25 €", C.calcComision(r, 5000000), 2500);
  igual("sin regla", C.calcComision({}, 1000), null);
})();
/* 9 · Coste FIFO: la comisión de compra es coste */
(function () {
  const S = base(); S.cortes[0].v.g = { val: 0, inv: 0 };
  mov(S, { kind: "buy", posId: "g", counterId: "b", amount: 100000, units: 10, fee: 100 });
  igual("coste de las 10 participaciones 1.001", C.costeFIFO(S, "g", 10, "2026-11-30"), 100100);
})();
/* 10 · Cobros periódicos */
(function () {
  const S = base(); S.posiciones[0].com = { cargo: { pct: 0.2, cada: 3, desde: "2026-03-31", de: "b" } };
  const p = C.cargosPendientes(S, "2026-12-24");
  igual("toca el último trimestre, 0,2 % anual de 10.000 = 5 €", [p.length, p[0].fecha, p[0].importe, p[0].de.id], [1, "2026-09-30", 500, "b"]);
  C.responderCargo(S, "f", "2026-09-30", "no");
  igual("respondido ya no sale", C.cargosPendientes(S, "2026-12-24").length, 0);
  igual("y en diciembre vuelve", C.cargosPendientes(S, "2026-12-31")[0].fecha, "2026-12-31");
  mov(S, { kind: "out", posId: "b", amount: 500, cargo: true, comPos: "f", date: "2026-12-31", createdAt: "2026-12-31T10:00:00Z" });
  igual("si ya lo apuntaste, no pregunta", C.cargosPendientes(S, "2026-12-31").length, 0);
})();
/* 11 · Sanear */
(function () {
  const c = C.limpiarCom({ compra: { pct: "0.12", fijo: -3, min: 100 }, venta: {}, cargo: { fijo: 799, cada: 2, desde: "2026-01-01" }, ter: "x" });
  igual("limpia lo roto", c, { compra: { pct: 0.12, min: 100 } });
  const S = base(); mov(S, { kind: "buy", posId: "f", counterId: "b", amount: 1000, fee: "0", cargo: true });
  C.sanear(S); igual("fee 0 y cargo en una compra se quitan", [S.movimientos[0].fee, S.movimientos[0].cargo], [undefined, undefined]);
})();
/* 12 · Salida: lo que costaría vender hoy */
(function () {
  const S = base(); S.posiciones[0].com = { venta: { fijo: 100 } };
  igual("1 € por vender el fondo", C.comisionSalida(S, C.estadoAlDia(S)), 100);
})();
console.log(ok + " bien, " + fallos + " mal");
process.exit(fallos ? 1 : 0);
