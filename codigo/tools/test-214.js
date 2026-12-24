/* 2.14 · Qué ha cambiado: las partes suman siempre el total. node tools/test-214.js */
"use strict";
const C = require("../src/core.js");
let fallos = 0, ok = 0;
function igual(n, r, e) { if (JSON.stringify(r) === JSON.stringify(e)) { ok++; return; } fallos++; console.log("✗ " + n + "\n   esperado " + JSON.stringify(e) + "\n   obtenido " + JSON.stringify(r)); }
function base() {
  const S = C.estadoVacio();
  S.familias = [{ id: "rv", nombre: "RV" }, { id: "liq", nombre: "Liq" }];
  S.tipos = [{ id: "fon", nombre: "Fondos", familiaId: "rv", regla: "ahorro" }, { id: "cta", nombre: "Cuenta", familiaId: "liq", parado: true, regla: "exento" }];
  S.posiciones = [{ id: "f", name: "F", tipoId: "fon", currency: "EUR", active: true, fotos: [] }, { id: "u", name: "U", tipoId: "fon", currency: "USD", active: true, fotos: [] },
    { id: "b", name: "Banco", tipoId: "cta", currency: "EUR", active: true, fotos: [] }];
  S.fuentes = [{ id: "int", nombre: "Intereses", ahorro: true }, { id: "nom", nombre: "Nómina" }];
  S.cortes.push({ id: "c1", date: "2026-10-31", createdAt: "2026-10-31T21:00:00Z", fx: { USD: 1 }, v: { f: { val: 1000000, inv: 900000, nat: 1000000 }, u: { val: 100000, inv: 100000, nat: 100000, rate: 1 }, b: { val: 500000, inv: 500000, nat: 500000 } } });
  return S;
}
let n = 0;
const mov = (S, o) => { n++; const m = Object.assign({ id: "m" + n, date: "2026-11-10", createdAt: "2026-11-10T12:00:0" + (n % 10) + "Z", counterId: null }, o); S.movimientos.push(m); return m; };
const suma = (r) => C.partesCambio(r).reduce((a, x) => a + x.cent, 0);
const partes = (r) => Object.fromEntries(C.partesCambio(r).map((x) => [x.id, x.cent]));
const huella = (S) => C.huellaEstado(S, "2026-11-01T10:00:00Z");

(function () { const S = base(), h = huella(S), r = C.cambiosDesde(S, h); igual("sin cambios no hay partes", [r.total, C.partesCambio(r)], [0, []]); })();
(function () { const S = base(), h = huella(S); mov(S, { kind: "in", posId: "b", amount: 3100 }); const r = C.cambiosDesde(S, h);
  igual("ingresar 31 €: es tuyo", partes(r), { aportado: 3100 }); igual("suma", suma(r), r.total); })();
(function () { const S = base(), h = huella(S); mov(S, { kind: "buy", posId: "f", counterId: "b", amount: 100000 }); const r = C.cambiosDesde(S, h);
  igual("comprar solo mueve el dinero", [r.total, C.partesCambio(r), r.movidos], [0, [], 100000]); })();
(function () { const S = base(), h = huella(S); mov(S, { kind: "buy", posId: "f", counterId: "b", amount: 100000, fee: 100 }); const r = C.cambiosDesde(S, h);
  igual("compra con 1 € de comisión", partes(r), { comisiones: -100 }); igual("suma", suma(r), r.total); })();
(function () { const S = base(), h = huella(S); mov(S, { kind: "out", posId: "b", amount: 5000 }); const r = C.cambiosDesde(S, h);
  igual("sacar 50 €", partes(r), { aportado: -5000 }); })();
(function () { const S = base(), h = huella(S);
  S.ingresos.push({ id: "i1", sourceId: "int", date: "2026-11-05", net: 3100 });
  let r = C.cambiosDesde(S, h); igual("un interés sin foto no sube el total", [r.total, r.pendientes, C.partesCambio(r)], [0, 3100, []]);
  S.cortes.push({ id: "c2", date: "2026-11-30", createdAt: "2026-11-30T21:00:00Z", fx: { USD: 1.25 }, v: { f: { val: 1028200, inv: 900000, nat: 1028200 }, u: { val: 80000, inv: 80000, nat: 100000, rate: 1.25 }, b: { val: 503100, inv: 503100, nat: 503100 } } });
  r = C.cambiosDesde(S, h);
  igual("con la foto: intereses, divisa y mercado", partes(r), { intereses: 3100, divisa: -20000, mercado: 28200 });
  igual("suma", suma(r), r.total); igual("total", r.total, 11300); })();
(function () { const S = base(), m = mov(S, { kind: "in", posId: "b", amount: 3100 }), h = huella(S); S.movimientos = []; const r = C.cambiosDesde(S, h);
  igual("borrar lo visto es una corrección", partes(r), { correcciones: -3100 }); })();
(function () { const S = base(), h = huella(S);
  S.posiciones.push({ id: "z", name: "Z", tipoId: "fon", currency: "EUR", active: true, fotos: [] });
  S.cortes.push({ id: "c2", date: "2026-11-30", createdAt: "2026-11-30T21:00:00Z", fx: {}, v: Object.assign({}, S.cortes[0].v, { z: { val: 70000, inv: 70000, nat: 70000 } }) });
  const r = C.cambiosDesde(S, h); igual("posición nueva", partes(r), { nuevas: 70000 }); })();
(function () { const S = base(), f = C.huellaFoto(S, S.cortes[0]); mov(S, { kind: "in", posId: "b", amount: 3100 }); const r = C.cambiosDesde(S, f);
  igual("desde una foto", partes(r), { aportado: 3100 }); })();
console.log(fallos ? fallos + " fallos, " + ok + " bien" : "OK " + ok + "/" + ok);
process.exit(fallos ? 1 : 0);
