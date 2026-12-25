/* 2.16 · Probar sin tocar: vender, caída, máquina del tiempo, meses de vida y borrador de la renta. node tools/test-216.js */
"use strict";
const C = require("../src/core.js");
let fallos = 0, ok = 0;
function igual(n, r, e) { if (JSON.stringify(r) === JSON.stringify(e)) { ok++; return; } fallos++; console.log("✗ " + n + "\n   esperado " + JSON.stringify(e) + "\n   obtenido " + JSON.stringify(r)); }
function base() {
  const S = C.estadoVacio();
  S.familias = [{ id: "rv", nombre: "RV" }, { id: "liq", nombre: "Liq" }];
  S.tipos = [{ id: "fon", nombre: "Fondos", familiaId: "rv", regla: "ahorro" }, { id: "pp", nombre: "Plan", familiaId: "rv", regla: "plan" }, { id: "cta", nombre: "Cuenta", familiaId: "liq", parado: true, regla: "exento" }];
  S.posiciones = [{ id: "f", name: "Fondo", tipoId: "fon", currency: "EUR", active: true, fotos: [] }, { id: "p", name: "Pensiones", tipoId: "pp", currency: "EUR", active: true, fotos: [] },
    { id: "b", name: "Banco", tipoId: "cta", currency: "EUR", active: true, fotos: [] }];
  S.fuentes = [{ id: "int", nombre: "Intereses", ahorro: true }];
  S.cortes.push({ id: "c1", date: "2026-11-30", createdAt: "2026-11-30T21:00:00Z", fx: {}, v: { f: { val: 2000000, inv: 1000000, nat: 2000000 }, p: { val: 500000, inv: 400000, nat: 500000 }, b: { val: 1000000, inv: 1000000, nat: 1000000 } } });
  return S;
}
const S = base(), antesJSON = JSON.stringify(S);
S.tipos[1].regla = "pension";
const J = JSON.stringify(S);

const v = C.simularVenta(S, "f", 1000000, "2026-12-25");
igual("vender la mitad: ganancia la mitad", v.ganancia, 500000);
igual("Hacienda al 19 % de 5.000 €", v.impuesto, 95000);
igual("te llega", v.llega, 905000);
igual("patrimonio después", [v.antes, v.despues], [3500000, 3405000]);
igual("no vende más de lo que hay", C.simularVenta(S, "f", 9999999, "2026-12-25").importe, 2000000);

const c = C.simularCaida(S, 20);
igual("caída del 20 % de lo invertido", [c.invertido, c.parado, c.pierde, c.despues], [2500000, 1000000, 500000, 3000000]);

const m = C.maquinaTiempo(S, 10, 0);
igual("el dinero parado no crece", m.escenarios[1].valor - 1000000, C.proyectar(2500000, 0, 5, 10).pop());
igual("a cero años, lo de hoy", C.maquinaTiempo(S, 0, 30000).escenarios.map(e => e.valor), [3500000, 3500000, 3500000]);
igual("puesto = hoy + aportado", C.maquinaTiempo(S, 2, 10000).puesto, 3500000 + 240000);
igual("prudente < media < optimista", m.escenarios[0].valor < m.escenarios[1].valor && m.escenarios[1].valor < m.escenarios[2].valor, true);

S.settings.gastoMensual = 150000;
const mv = C.mesesDeVida(S);
igual("meses de vida sin el plan", [mv.pension, mv.bruto, mv.hacienda, mv.neto, mv.meses, mv.mesesParado], [500000, 3000000, 198000, 2802000, 18, 6]);
S.settings.gastoMensual = null;
igual("sin gasto no inventa", C.mesesDeVida(S).meses, null);
igual("ninguna prueba cambia los datos", JSON.stringify(S), J);

S.movimientos.push({ id: "v1", kind: "sell", posId: "f", counterId: "b", amount: 500000, gain: 250000, units: 10, date: "2026-12-10", createdAt: "a" });
S.movimientos.push({ id: "v2", kind: "sell", posId: "f", counterId: "b", amount: 100000, gain: -20000, date: "2026-12-12", createdAt: "b" });
S.ingresos.push({ id: "i1", sourceId: "int", posId: "b", net: 8100, gross: 10000, ret: 19, date: "2026-06-30" });
const b = C.borradorRenta(S, 2026);
igual("ventas agrupadas", b.ventas.map(x => [x.nombre, x.n, x.importe, x.coste, x.ganancia, x.sinUnidades]), [["Fondo", 2, 600000, 370000, 230000, 1]]);
igual("intereses", b.cobros.map(x => [x.nombre, x.bruto, x.retenido, x.neto]), [["Banco", 10000, 1900, 8100]]);
const csv = C.csvRenta(S, b);
igual("la hoja lleva coma decimal y punto y coma", csv.includes("Fondo;2;6000,00;3700,00;2300,00"), true);
igual("otro año, vacío", [C.borradorRenta(S, 2025).ventas.length, C.borradorRenta(S, 2025).cobros.length], [0, 0]);
console.log(fallos ? "FALLOS " + fallos : "OK " + ok + "/" + ok);
process.exit(fallos ? 1 : 0);
