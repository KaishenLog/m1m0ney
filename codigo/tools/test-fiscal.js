/* Pruebas de los arreglos de la auditoría 2.0.3 y de cómo cobra Hacienda. node tools/test-fiscal.js
   Cada cifra esperada está calculada a mano en el comentario. */
"use strict";
const C = require("../src/core.js");
let fallos = 0, ok = 0;
function igual(nombre, real, esperado) {
  if (JSON.stringify(real) === JSON.stringify(esperado)) { ok++; return; }
  fallos++; console.log("✗ " + nombre + "\n   esperado " + JSON.stringify(esperado) + "\n   obtenido " + JSON.stringify(real));
}
function base() {
  const S = C.estadoVacio();
  S.familias = [{ id: "rv", nombre: "Renta variable" }, { id: "liq", nombre: "Liquidez" }];
  S.tipos = [
    { id: "cta", nombre: "Cuenta", familiaId: "liq", parado: true, regla: "exento" },
    { id: "fon", nombre: "Fondos", familiaId: "rv", regla: "ahorro" },
    { id: "etf", nombre: "ETF", familiaId: "rv", regla: "ahorro" },
    { id: "pp", nombre: "Plan de pensiones", familiaId: "rv", regla: "pension" }];
  const P = (id, tipoId) => ({ id, name: id, tipoId, currency: "EUR", active: true, fotos: [] });
  S.posiciones = [P("banco", "cta"), P("f1", "fon"), P("f2", "fon"), P("e1", "etf"), P("plan", "pp")];
  return S;
}
const corte = (S, fecha, nats, creado) => { const c = C.construirCorte(S, fecha, Object.fromEntries(Object.entries(nats).map(([k, v]) => [k, { nat: v }])), { createdAt: creado || fecha + "T21:00:00.000Z" }); S.cortes.push(c); return c; };
const mov = (S, o) => { S.movimientos.push(Object.assign({ id: "m" + S.movimientos.length, currency: "EUR", nat: null, units: null, gain: null, counterId: null }, o)); };

/* 1 · Movimiento con fecha atrasada apuntado después de la foto: entra en la siguiente.
   Foto 31-10 (f1 vale 6.000, aportado 5.000). El 3-11 Joan apunta una compra de 1.000 fechada el 20-10.
   Antes: el aportado del próximo corte seguía en 5.000 para siempre. Ahora: 6.000. */
(function () {
  const S = base();
  S.cortes.push({ id: "c0", date: "2026-09-30", createdAt: "2026-09-30T21:00:00.000Z", fx: {}, v: { banco: { val: 1000000, inv: 1000000, nat: 1000000 }, f1: { val: 500000, inv: 500000, nat: 500000 } } });
  const c1 = corte(S, "2026-10-31", { banco: 1000000, f1: 600000 });
  mov(S, { date: "2026-10-20", createdAt: "2026-11-03T09:00:00.000Z", kind: "buy", amount: 100000, posId: "f1", counterId: "banco" });
  const p = C.propuestaCorte(S, "2026-11-30").find(r => r.pos.id === "f1");
  igual("atrasado: entra en el próximo corte", p.inv, 600000);
  igual("atrasado: sale como pendiente", C.movimientosPendientes(S).length, 1);
  /* Importación: createdAt sintético del mismo día que su fecha → no se cuenta dos veces */
  const S2 = base();
  S2.cortes.push({ id: "c1", date: "2026-10-31", createdAt: "2026-10-31T12:00:00.000Z", fx: {}, v: { f1: { val: 600000, inv: 600000, nat: 600000 } } });
  mov(S2, { date: "2026-10-20", createdAt: "2026-10-20T12:00:00.000Z", kind: "buy", amount: 100000, posId: "f1", counterId: null });
  igual("importado: no se cuenta dos veces", C.propuestaCorte(S2, "2026-11-30").find(r => r.pos.id === "f1").inv, 600000);
  void c1;
})();

/* 2 · Traspaso entre fondos conserva el coste; un ETF no puede traspasar y tributa.
   f1: aportado 7.000, vale 10.000. Mueve 5.000 (la mitad): coste 3.500, ganancia 1.500. */
(function () {
  const S = base();
  corte(S, "2026-01-31", { banco: 100000, f1: 1000000 });
  S.cortes[0].v.f1.inv = 700000;
  mov(S, { date: "2026-02-10", createdAt: "2026-02-10T10:00:00.000Z", kind: "move", amount: 500000, posId: "f2", counterId: "f1", gain: 150000, traspaso: true });
  let p = C.propuestaCorte(S, "2026-02-28");
  igual("traspaso: origen pierde el coste", p.find(r => r.pos.id === "f1").inv, 350000);
  igual("traspaso: destino hereda el coste", p.find(r => r.pos.id === "f2").inv, 350000);
  igual("traspaso: no tributa", C.gananciasRealizadas(S, "2026").ganancia, 0);
  /* Mismo movimiento sin ser traspaso (ETF): coste nuevo = importe y la ganancia tributa */
  S.movimientos[0].traspaso = false; S.movimientos[0].posId = "e1";
  p = C.propuestaCorte(S, "2026-02-28");
  igual("no traspaso: destino empieza con el importe", p.find(r => r.pos.id === "e1").inv, 500000);
  igual("no traspaso: tributa la ganancia", C.gananciasRealizadas(S, "2026").ganancia, 150000);
  igual("no traspaso: impuesto 1.500·19 %", C.gananciasRealizadas(S, "2026").impuesto, 28500);
  /* A una cuenta parada nunca es traspaso, aunque venga marcado */
  S.movimientos[0].traspaso = true; S.movimientos[0].posId = "banco";
  igual("a la cuenta: es un reembolso", C.esTraspaso(S, S.movimientos[0]), false);
})();

/* 3 · Posición cerrada: deja de entrar en las fotos nuevas.
   Vende todo e1 (vale 7.140) al banco y la cierra. Antes: el corte siguiente arrastraba +7.140. */
(function () {
  const S = base();
  corte(S, "2026-01-31", { banco: 100000, e1: 714000 });
  mov(S, { date: "2026-02-10", createdAt: "2026-02-10T10:00:00.000Z", kind: "sell", amount: 714000, posId: "e1", counterId: "banco", gain: 14000 });
  S.posiciones.find(p => p.id === "e1").active = false;
  const c = corte(S, "2026-02-28", { banco: 814000 });
  igual("cerrada: no entra en el corte", c.v.e1 === undefined, true);
  igual("cerrada: patrimonio sin doble cuenta", C.totales(S, c).val, 814000);
})();

/* 4 · «Saqué dinero» de una inversión quita el coste, no el importe.
   f1 aportado 6.000 vale 8.000. Saca 2.000: coste 1.500, ganancia 500. Aportado queda en 4.500 (antes 4.000). */
(function () {
  const S = base();
  corte(S, "2026-01-31", { f1: 800000 }); S.cortes[0].v.f1.inv = 600000;
  mov(S, { date: "2026-02-10", createdAt: "2026-02-10T10:00:00.000Z", kind: "out", amount: 200000, posId: "f1", gain: 50000 });
  igual("retirada: quita el coste", C.propuestaCorte(S, "2026-02-28").find(r => r.pos.id === "f1").inv, 450000);
  const c2 = corte(S, "2026-02-28", { f1: 600000 });
  const ch = C.cambioEntre(S, S.cortes[0], c2);
  /* Valor 8.000 → 6.000 (−2.000). Salieron 2.000 de tu bolsillo; el mercado, 0. */
  igual("retirada: tuyo = −importe", ch.tuyo, -200000);
  igual("retirada: mercado 0", ch.mercado, 0);
})();

/* 5 · Vender a la cuenta: la ganancia es del mercado, no tuya.
   f1 aportado 5.000 vale 6.000; banco 1.000. Vende todo (6.000) al banco; el mercado no se mueve.
   Antes: «1.000 € tuyos». Ahora: 0 tuyos, 0 mercado. */
(function () {
  const S = base();
  corte(S, "2026-01-31", { banco: 100000, f1: 600000 }); S.cortes[0].v.f1.inv = 500000;
  mov(S, { date: "2026-02-10", createdAt: "2026-02-10T10:00:00.000Z", kind: "sell", amount: 600000, posId: "f1", counterId: "banco", gain: 100000 });
  const c2 = corte(S, "2026-02-28", { banco: 700000, f1: 0 });
  const ch = C.cambioEntre(S, S.cortes[0], c2);
  igual("venta a la cuenta: tuyo 0", ch.tuyo, 0);
  igual("venta a la cuenta: mercado 0", ch.mercado, 0);
})();

/* 6 · TIR de lo invertido: 10.000 que pasan a 11.000 en un año exacto sin aportar → 10 %.
   La nómina que entra en la cuenta no cuenta. */
(function () {
  const S = base();
  corte(S, "2026-01-01", { banco: 100000, f1: 1000000 });
  corte(S, "2027-01-01", { banco: 900000, f1: 1100000 });
  const t = C.tirAnual(S);
  igual("TIR 10 % sin contar la cuenta", Math.round(t * 10) / 10, 10);
})();

/* 7 · Hacienda suma el año: dos ventas de 5.000 de ganancia.
   Primera: 5.000·19 % = 950. Segunda: tramos(10.000) − tramos(5.000) = 1.980 − 950 = 1.030. */
(function () {
  const S = base();
  mov(S, { id: "v1", date: "2026-03-01", createdAt: "2026-03-01T10:00:00Z", kind: "sell", amount: 1000000, posId: "f1", counterId: "banco", gain: 500000 });
  igual("segunda venta del año paga al 21 %", C.impuestoEstimado(S, "f2", 1000000, 500000, "2026-06-01").importe, 103000);
  igual("año siguiente vuelve al 19 %", C.impuestoEstimado(S, "f2", 1000000, 500000, "2027-06-01").importe, 95000);
  igual("editando la propia venta no se cuenta dos veces", C.impuestoEstimado(S, "f1", 1000000, 500000, "2026-03-01", "v1").importe, 95000);
})();

/* 8 · Pérdidas: compensan en el año y se arrastran 4 años.
   2026: pierde 3.000. 2027: gana 5.000 → paga sobre 2.000 = 380. 2031 ya no compensa una pérdida de 2026. */
(function () {
  const S = base();
  mov(S, { date: "2026-05-01", createdAt: "2026-05-01T10:00:00Z", kind: "sell", amount: 700000, posId: "f1", counterId: "banco", gain: -300000 });
  igual("pérdida pendiente en 2027", C.perdidasPendientes(S, "2027").total, 300000);
  igual("venta 2027 con pérdida compensada", C.impuestoEstimado(S, "f2", 1000000, 500000, "2027-06-01").importe, 38000);
  igual("pérdida aún vale en 2030", C.perdidasPendientes(S, "2030").total, 300000);
  igual("pérdida caducada en 2031", C.perdidasPendientes(S, "2031").total, 0);
  mov(S, { date: "2027-06-01", createdAt: "2027-06-01T10:00:00Z", kind: "sell", amount: 1000000, posId: "f2", counterId: "banco", gain: 500000 });
  const g = C.gananciasRealizadas(S, "2027");
  igual("declaración 2027: compensado", g.porRegla.ahorro.compensado, 300000);
  igual("declaración 2027: impuesto", g.impuesto, 38000);
  igual("pérdida consumida en 2028", C.perdidasPendientes(S, "2028").total, 0);
  /* Una venta marcada como «no tributa» no cuenta */
  S.movimientos[1].tributa = false;
  igual("no tributa no cuenta", C.gananciasRealizadas(S, "2027").ganancia, 0);
})();

/* 9 · Plan de pensiones: porcentaje sobre lo rescatado, no sobre la ganancia. 3.000 · 25 % = 750 */
(function () {
  const S = base();
  igual("rescate del plan", C.impuestoEstimado(S, "plan", 300000, 50000, "2026-06-01").importe, 75000);
})();

/* 10 · Reorganizar sigue sin mover el patrimonio con todo lo nuevo */
(function () {
  const S = base();
  const c = corte(S, "2026-01-31", { banco: 123456, f1: 654321, e1: 111111 });
  const antes = C.totales(S, c).val;
  C.borrarTipo(S, "etf", "fon"); S.posiciones[1].name = "Otro nombre";
  igual("reorganizar no mueve", C.totales(S, c).val, antes);
})();

/* 11 · Tu año: 10.000 → 12.000 con 1.000 aportados → 1.000 tuyos y 1.000 de mercado */
(function () {
  const S = base();
  corte(S, "2026-12-31", { f1: 1000000 });
  mov(S, { date: "2027-03-01", createdAt: "2027-03-01T10:00:00Z", kind: "buy", amount: 100000, posId: "f1" });
  corte(S, "2027-06-30", { f1: 1150000 });
  corte(S, "2027-12-31", { f1: 1200000 });
  const R = C.resumenAnio(S, "2027");
  igual("tu año: tuyo", R.tuyo, 100000);
  igual("tu año: mercado", R.mercado, 100000);
  igual("tu año: fotos", R.fotos, 2);
  igual("tu año: invertido", R.invertido, 100000);
  igual("tu año sin fotos", C.resumenAnio(S, "2030"), null);
})();

/* 12 · Fotos de primeros de mes retratan el mes anterior; importes en formato inglés */
igual("foto del 3 de noviembre es de octubre", C.mesDeFoto("2026-11-03"), "octubre");
igual("foto del 30 de noviembre es de noviembre", C.mesDeFoto("2026-11-30"), "noviembre");
igual("formato inglés pegado", C.aCent("1,234.56"), 123456);
igual("1e5 no cuela", C.aCent("1e5"), 0);

/* 13 · Objetivo vencido y objetivo mensual que no baja de 0 */
(function () {
  const S = base();
  S.objetivos = [{ id: "o1", clase: "dinero", titulo: "Coche", meta: 1000000, fuente: { tipo: "total" }, fecha: "2020-01-31", plazo: "largo" },
                 { id: "o2", clase: "dinero", titulo: "600 al mes", meta: 60000, fuente: { tipo: "total" }, repite: "mes" }];
  corte(S, "2020-01-01", { f1: 100000 });
  igual("vencido", C.progresoObjetivo(S, S.objetivos[0]).estado, "vencido");
  const hoy = new Date(); const d = hoy.getFullYear() + "-" + String(hoy.getMonth() + 1).padStart(2, "0") + "-01";
  mov(S, { date: d, createdAt: d + "T10:00:00Z", kind: "sell", amount: 90000, posId: "f1", counterId: "banco", gain: 0 });
  igual("objetivo mensual no negativo", C.progresoObjetivo(S, S.objetivos[1]).actual, 0);
})();

/* 14 · FIFO con traspaso: la antigüedad y el coste viajan al fondo nuevo.
   f1: 10 part. por 1.000 € (2020) y 10 por 2.000 € (2022). Traspaso 2023 de 10 part. (las de 2020) → 50 part. de f2.
   Vender 25 part. de f2 por 900 €: coste 500 (la mitad del lote de 2020) → ganancia 400. */
(function () {
  const S = base();
  mov(S, { date: "2020-01-10", createdAt: "2020-01-10T10:00:00Z", kind: "buy", amount: 100000, units: 10, posId: "f1", counterId: "banco" });
  mov(S, { date: "2022-01-10", createdAt: "2022-01-10T10:00:00Z", kind: "buy", amount: 200000, units: 10, posId: "f1", counterId: "banco" });
  mov(S, { date: "2023-01-10", createdAt: "2023-01-10T10:00:00Z", kind: "move", amount: 150000, unitsSrc: 10, units: 50, posId: "f2", counterId: "f1", traspaso: true, gain: 50000 });
  igual("FIFO tras traspaso: lote del fondo nuevo con fecha de 2020", C.lotes(S, "f2", "2023-12-31").map(l => [l.d, l.u, l.c]), [["2020-01-10", 50, 100000]]);
  igual("FIFO: al origen le queda el lote de 2022", C.lotes(S, "f1", "2023-12-31").map(l => [l.d, l.u, l.c]), [["2022-01-10", 10, 200000]]);
  igual("FIFO: venta en el fondo nuevo", C.gananciaPropuesta(S, "f2", 90000, 25, "2024-01-10"), 40000);
  igual("FIFO: ganancia del traspaso propuesta con participaciones", C.gananciaPropuesta(S, "f1", 150000, 10, "2023-01-10", S.movimientos[2].id), 50000);
})();
/* 15 · Posición que empieza con una foto: lote inicial de esa foto. 10 part., aportado 1.000. Vende 5 por 800 → ganancia 300 */
(function () {
  const S = base();
  S.cortes.push({ id: "c0", date: "2026-01-31", createdAt: "2026-01-31T20:00:00Z", fx: {}, v: { f1: { val: 120000, inv: 100000, nat: 120000, units: 10 } } });
  igual("lote inicial desde la foto", C.gananciaPropuesta(S, "f1", 80000, 5, "2026-03-01"), 30000);
  igual("exacta con participaciones", C.gananciaExacta(S, "f1", 5, "2026-03-01"), true);
  igual("estimada sin participaciones", C.gananciaExacta(S, "f1", 0, "2026-03-01"), false);
})();

/* 16 · Dividendos e intereses en la base del ahorro, con la regla del 25 % y el arrastre. */
(function () {
  const S = base();
  S.fuentes = [{ id: "div", nombre: "Dividendos e intereses", ahorro: true }, { id: "nom", nombre: "Nómina" }];
  const ing = (date, gross, ret, posId) => S.ingresos.push({ id: "i" + S.ingresos.length, date, sourceId: "div", gross, ret, net: Math.round(gross * (1 - ret / 100)), currency: "EUR", posId });
  /* 2026: solo 1.000 de dividendos con 19 % retenido → cuota 190, retenido 190, a pagar 0 */
  ing("2026-06-01", 100000, 19, "f1");
  S.ingresos.push({ id: "n1", date: "2026-06-01", sourceId: "nom", net: 200000, currency: "EUR" });
  let g = C.gananciasRealizadas(S, "2026");
  igual("dividendos: cuota", g.impuesto, 19000); igual("dividendos: retenido", g.retenido, 19000); igual("dividendos: a pagar", g.aPagar, 0);
  /* 2027: ventas −2.000 y dividendos 4.000 → compensa 1.000 (25 %) → base 3.000 → 570; se arrastran 1.000 */
  mov(S, { date: "2027-03-01", createdAt: "2027-03-01T10:00:00Z", kind: "sell", amount: 300000, posId: "f1", counterId: "banco", gain: -200000 });
  ing("2027-06-01", 400000, 19, "f1");
  const c27 = C.compensacionAhorro(S, "2027");
  igual("25 %: cruzada", c27.cruzada, 100000); igual("25 %: base", c27.base, 300000); igual("25 %: se arrastra", c27.perdidaNueva, 100000);
  igual("25 %: cuota", C.gananciasRealizadas(S, "2027").impuesto, 57000);
  /* 2028: ventas +500 y dividendos 2.000 → los 1.000 arrastrados: 500 contra la venta, 500 (25 % de 2.000) contra dividendos → base 1.500 → 285 */
  mov(S, { date: "2028-03-01", createdAt: "2028-03-01T10:00:00Z", kind: "sell", amount: 100000, posId: "f2", counterId: "banco", gain: 50000 });
  ing("2028-06-01", 200000, 19, "f1");
  igual("arrastre: base 2028", C.compensacionAhorro(S, "2028").base, 150000);
  igual("arrastre: cuota 2028", C.gananciasRealizadas(S, "2028").impuesto, 28500);
  igual("arrastre consumido", C.perdidasPendientes(S, "2029").total, 0);
  /* Una venta en 2028 con dividendos ya en el año: paga lo que añade */
  igual("venta marginal con dividendos", C.impuestoEstimado(S, "f2", 100000, 100000, "2028-09-01").importe, 19000);
})();
/* 17 · Intereses de la cuenta: son mercado, no tuyos. Dividendo de una inversión: cuenta en la rentabilidad. */
(function () {
  const S = base();
  S.fuentes = [{ id: "div", nombre: "Intereses", ahorro: true }];
  corte(S, "2026-01-01", { banco: 100000, f1: 1000000 });
  S.ingresos.push({ id: "i1", date: "2026-06-30", sourceId: "div", net: 10000, gross: null, ret: null, currency: "EUR", posId: "banco" });
  S.ingresos.push({ id: "i2", date: "2026-12-01", sourceId: "div", net: 40500, gross: 50000, ret: 19, currency: "EUR", posId: "f1" });
  const c2 = corte(S, "2027-01-01", { banco: 150500, f1: 1000000 });
  const ch = C.cambioEntre(S, S.cortes[0], c2);
  igual("intereses y dividendos: tuyo 0", ch.tuyo, 0);
  igual("intereses y dividendos: mercado = lo cobrado", ch.mercado, 50500);
  /* lo invertido: 10.000 que siguen valiendo 10.000 y pagan 500 brutos → 5 % */
  igual("TIR con dividendo", Math.round(C.tirAnual(S) * 10) / 10, 5);
})();

/* 18 · Trimestrales: la foto mensual las salta hasta que les toca, salvo que les entre dinero. Motivo: revisión al año. */
(function () {
  const S = base();
  S.posiciones.find(p => p.id === "plan").cada = "trimestre";
  S.posiciones.find(p => p.id === "f1").motivo = "Para dentro de 20 años";
  S.posiciones.find(p => p.id === "f1").createdAt = "2025-01-10T10:00:00Z";
  corte(S, "2026-01-31", { banco: 100000, plan: 500000, f1: 100000 });
  const fila = (fecha) => C.propuestaCorte(S, fecha).find(r => r.pos.id === "plan");
  igual("trimestral: en febrero no toca", C.tocaActualizar(S, fila("2026-02-28"), "2026-02-28"), false);
  igual("trimestral: en abril sí", C.tocaActualizar(S, fila("2026-04-30"), "2026-04-30"), true);
  mov(S, { date: "2026-02-05", createdAt: "2026-02-05T10:00:00Z", kind: "buy", amount: 10000, posId: "plan", counterId: "banco" });
  igual("trimestral con aportación: toca", C.tocaActualizar(S, fila("2026-02-28"), "2026-02-28"), true);
  igual("motivo por revisar tras un año", C.motivoPorRevisar(S, "2026-02-01").pos.id, "f1");
  S.posiciones.find(p => p.id === "f1").motivoRevisado = "2026-02-01";
  igual("motivo revisado: hasta dentro de un año", C.motivoPorRevisar(S, "2026-06-01"), null);
})();

/* 19 · La foto suma las participaciones de tus movimientos. Foto: 10 part. a 100 €. Después: compra 5, vende 3,
   traspasa 4 a f2 (entran 20). Próxima foto: f1 = 10 + 5 − 3 − 4 = 8; f2 = 20. Sugerencia de f1 = 8 × 100 € = 800 €. */
(function () {
  const S = base();
  S.cortes.push({ id: "c0", date: "2026-01-31", createdAt: "2026-01-31T20:00:00Z", fx: {}, v: { f1: { val: 100000, inv: 100000, nat: 100000, units: 10, unitPrice: 10000 } } });
  mov(S, { date: "2026-01-20", createdAt: "2026-01-20T10:00:00Z", kind: "buy", amount: 50000, units: 5, posId: "f1" }); /* ya estaba en la foto: no suma */
  mov(S, { date: "2026-02-05", createdAt: "2026-02-05T10:00:00Z", kind: "buy", amount: 50000, units: 5, posId: "f1", counterId: "banco" });
  mov(S, { date: "2026-02-10", createdAt: "2026-02-10T10:00:00Z", kind: "sell", amount: 30000, units: 3, posId: "f1", counterId: "banco", gain: 0 });
  mov(S, { date: "2026-02-15", createdAt: "2026-02-15T10:00:00Z", kind: "move", amount: 40000, unitsSrc: 4, units: 20, posId: "f2", counterId: "f1", traspaso: true, gain: 0 });
  const p = C.propuestaCorte(S, "2026-02-28"), f = id => p.find(r => r.pos.id === id);
  igual("foto: participaciones de f1", f("f1").unidades, 8);
  igual("foto: cambio por movimientos", f("f1").unidadesCambio, -2);
  igual("foto: participaciones de f2 (nueva)", f("f2").unidades, 20);
  igual("foto: sugerencia con el precio anterior", f("f1").natSugerido, 80000);
  /* Tecleando el total (sin precio por participación), las participaciones siguen viajando */
  const c = C.construirCorte(S, "2026-02-28", { f1: { nat: 85000 }, f2: { nat: 40000 } }, { createdAt: "2026-02-28T20:00:00Z" });
  igual("foto: guarda las participaciones aunque tecleases el total", [c.v.f1.units, c.v.f2.units], [8, 20]);
})();

/* 20 · Corregir las participaciones en una foto reescala los lotes FIFO: 10 part. por 1.000 €; la foto siguiente
   dice 12 (lo que dice el banco). Vender 6 por 900 → coste 500 (la mitad del lote), ganancia 400. */
(function () {
  const S = base();
  S.cortes.push({ id: "c0", date: "2026-01-31", createdAt: "2026-01-31T20:00:00Z", fx: {}, v: { f1: { val: 100000, inv: 100000, nat: 100000, units: 10 } } });
  S.cortes.push({ id: "c1", date: "2026-02-28", createdAt: "2026-02-28T20:00:00Z", fx: {}, v: { f1: { val: 110000, inv: 100000, nat: 110000, units: 12 } } });
  igual("corrección: lotes reescalados", C.lotes(S, "f1", "2026-03-31").map(l => [Math.round(l.u * 1e6) / 1e6, l.c]), [[12, 100000]]);
  igual("corrección: venta tras corregir", C.gananciaPropuesta(S, "f1", 90000, 6, "2026-03-10"), 40000);
  /* Una compra con fecha de febrero apuntada después de la foto de febrero no se pierde en el ajuste */
  mov(S, { date: "2026-02-20", createdAt: "2026-03-02T10:00:00Z", kind: "buy", amount: 20000, units: 2, posId: "f1", counterId: "banco" });
  igual("corrección con compra apuntada tarde", Math.round(C.lotes(S, "f1", "2026-03-31").reduce((a, l) => a + l.u, 0) * 1e6) / 1e6, 14);
})();

/* 21 · Del banco a un fondo: el banco baja y el fondo sube al momento, sin esperar a la foto. Patrimonio igual. */
(function () {
  const S = base();
  S.cortes.push({ id: "c0", date: "2026-01-31", createdAt: "2026-01-31T20:00:00Z", fx: {}, v: { banco: { val: 50000, inv: 50000, nat: 50000 }, f1: { val: 100000, inv: 100000, nat: 100000 } } });
  mov(S, { date: "2026-02-05", createdAt: "2026-02-05T10:00:00Z", kind: "buy", amount: 20000, posId: "f1", counterId: "banco" });
  const hoy = C.estadoAlDia(S);
  igual("al día: el banco baja", hoy.v.banco.val, 30000);
  igual("al día: el fondo sube", hoy.v.f1.val, 120000);
  igual("al día: aportado del fondo", hoy.v.f1.inv, 120000);
  igual("al día: patrimonio igual", C.totales(S, hoy).val, 150000);
  igual("al día: es provisional", [hoy.provisional, hoy.pendientes], [true, 1]);
  igual("foto: el banco propone su saldo menos lo que salió", C.propuestaCorte(S, "2026-02-28").find(r => r.pos.id === "banco").natSugerido, 30000);
  /* Venta del fondo a la cuenta: el banco recibe el importe */
  mov(S, { date: "2026-02-10", createdAt: "2026-02-10T10:00:00Z", kind: "sell", amount: 60000, posId: "f1", counterId: "banco", gain: 10000 });
  const h2 = C.estadoAlDia(S);
  igual("al día tras vender: banco", h2.v.banco.val, 90000);
  igual("al día tras vender: fondo", h2.v.f1.val, 60000);
  igual("al día tras vender: patrimonio igual", C.totales(S, h2).val, 150000);
  igual("sin movimientos nuevos es la foto", C.estadoAlDia(Object.assign(base(), { cortes: S.cortes.slice(0, 1) })).provisional, undefined);
})();

/* 22 · Nunca en negativo: banco con 500 €, comprar 700 desde el banco no cabe (faltan 200); 300 sí. */
(function () {
  const S = base();
  S.cortes.push({ id: "c0", date: "2026-01-31", createdAt: "2026-01-31T20:00:00Z", fx: {}, v: { banco: { val: 50000, inv: 50000, nat: 50000 }, f1: { val: 100000, inv: 90000, nat: 100000, units: 10 } } });
  const x = { kind: "buy", posId: "f1", counterId: "banco", amount: 70000, date: "2026-02-05" };
  const pr = C.comprobarSaldo(S, x);
  igual("negativo: no cabe", pr && [pr.tipo, pr.disponible, pr.falta], ["dinero", 50000, 20000]);
  igual("negativo: 300 sí cabe", C.comprobarSaldo(S, Object.assign({}, x, { amount: 30000 })), null);
  mov(S, { id: "b1", date: "2026-02-05", createdAt: "2026-02-05T10:00:00Z", kind: "buy", amount: 30000, posId: "f1", counterId: "banco" });
  igual("negativo: tras gastar 300 ya no caben otros 300", C.comprobarSaldo(S, Object.assign({}, x, { amount: 30000 })).falta, 10000);
  igual("negativo: al editar no se cuenta a sí mismo", C.comprobarSaldo(S, Object.assign({}, x, { amount: 40000 }), "b1"), null);
  igual("vender más de lo que vale", C.comprobarSaldo(S, { kind: "sell", posId: "f1", counterId: "banco", amount: 200000 }).tipo, "valor");
  /* La compra de 300 € sin participaciones se estima a 1.000 €/participación de la foto: 10 + 3 = 13.
     Con participaciones estimadas manda la cifra de tu banco: no se bloquea (2.3.2). */
  igual("estimadas: vender 14 no se bloquea", C.comprobarSaldo(S, { kind: "sell", posId: "f1", counterId: "banco", amount: 10000, units: 14 }), null);
  const S0 = base(); S0.cortes.push(S.cortes[0]);
  igual("sin estimar: vender más participaciones de las que hay se bloquea", C.comprobarSaldo(S0, { kind: "sell", posId: "f1", counterId: "banco", amount: 10000, units: 11 }).tipo, "participaciones");
  igual("sin estimar: 10 participaciones sí caben", C.comprobarSaldo(S0, { kind: "sell", posId: "f1", counterId: "banco", amount: 10000, units: 10 }), null);
  igual("dinero nuevo de fuera no se comprueba", C.comprobarSaldo(S, { kind: "buy", posId: "f1", counterId: null, amount: 9999999 }), null);
})();

/* 23 · FIFO con movimientos mezclados: unos con participaciones y otros sin ellas.
   Foto 31-01: f1 vale 10.000 con 100 participaciones (100 €/part.), aportado 9.000.
   05-02 compra 2.000 € con 20 participaciones. 05-03 compra 1.100 € SIN participaciones.
   Antes: esa compra no creaba lote y sus 1.100 € desaparecían del coste FIFO. Ahora se estima a 100 €/part.
   (el precio más cercano anterior, el de la compra de febrero) = 11 participaciones.
   Foto 30-04: el banco dice 130 participaciones, valen 14.300 (110 €/part.). Los lotes se reescalan a 130
   y lo pagado no cambia: el coste de todo sigue siendo 9.000 + 2.000 + 1.100 = 12.100. */
(function () {
  const S = base();
  S.cortes.push({ id: "c0", date: "2026-01-31", createdAt: "2026-01-31T21:00:00Z", fx: {}, v: { banco: { val: 5000000, inv: 5000000, nat: 5000000 }, f1: { val: 1000000, inv: 900000, nat: 1000000, units: 100 } } });
  mov(S, { id: "b1", date: "2026-02-05", createdAt: "2026-02-05T10:00:00Z", kind: "buy", amount: 200000, units: 20, posId: "f1", counterId: "banco" });
  mov(S, { id: "b2", date: "2026-03-05", createdAt: "2026-03-05T10:00:00Z", kind: "buy", amount: 110000, posId: "f1", counterId: "banco" });
  igual("mezcla: la foto propone 131 participaciones (11 estimadas)", [C.unidadesEn(S, "f1", S.cortes[0], "2026-04-30").unidades, C.unidadesEn(S, "f1", S.cortes[0], "2026-04-30").estimadas], [131, true]);
  S.cortes.push({ id: "c1", date: "2026-04-30", createdAt: "2026-04-30T21:00:00Z", fx: {}, v: { banco: { val: 4690000, inv: 4690000, nat: 4690000 }, f1: { val: 1430000, inv: 1210000, nat: 1430000, units: 130 } } });
  igual("mezcla: lo pagado entero sigue en los lotes", C.costeFIFO(S, "f1", 130, "2026-05-01"), 1210000);
  igual("mezcla: los lotes suman lo que dice el banco", Math.round(C.lotes(S, "f1", "2026-05-01").reduce((a, x) => a + x.u, 0) * 1e6) / 1e6, 130);
  /* Venta de 1.320 € SIN participaciones en mayo: 1.320 / 110 = 12 participaciones estimadas.
     FIFO: salen del lote inicial (100 part. reescaladas a 99,236641 por 9.000 €): 12 × 9.000 / 99,236641 = 1.088,31 €. Ganancia 231,69 €. */
  const g = C.gananciaPropuesta(S, "f1", 132000, 0, "2026-05-10");
  igual("mezcla: venta sin participaciones usa FIFO estimado", g, 132000 - Math.round(900000 * 12 / (100 * 130 / 131)));
  igual("mezcla: y avisa de que es estimada", C.gananciaExacta(S, "f1", 0, "2026-05-10"), false);
  mov(S, { id: "s1", date: "2026-05-10", createdAt: "2026-05-10T10:00:00Z", kind: "sell", amount: 132000, gain: g, posId: "f1", counterId: "banco" });
  /* Antes: la venta sin participaciones no sacaba coste de los lotes y el coste se contaba dos veces. */
  igual("mezcla: tras vender, quedan 118 participaciones", Math.round(C.lotes(S, "f1", "2026-05-11").reduce((a, x) => a + x.u, 0) * 1e6) / 1e6, 118);
  igual("mezcla: coste vendido + coste que queda = lo pagado", (132000 - g) + C.costeFIFO(S, "f1", 118, "2026-05-11"), 1210000);
  /* Una posición sin participaciones en ninguna parte sigue con la estimación proporcional de siempre. */
  igual("sin participaciones nunca: sin lotes", C.lotes(S, "f2", "2026-05-11").length, 0);
})();

/* 24 · Números y copias dañadas (2.3.2) */
(function () {
  igual("«1,000,000» son un millón", C.parseNum("1,000,000"), 1000000);
  igual("«1,000» sigue siendo uno coma cero", C.parseNum("1,000"), 1);
  igual("«12,345» sigue siendo decimal", C.parseNum("12,345"), 12.345);
  const S = C.sanear({ cortes: [{ id: "c", date: "2026-01-01", v: { p: { val: "abc", inv: "500" } } }], posiciones: [{ id: "p", name: "P" }] });
  igual("copia con importes de texto: el total es un número", C.totales(S, C.ultimoCorte(S)).val, 0);
  igual("copia con importes de texto: «500» se lee 500", S.cortes[0].v.p.inv, 500);
  let err = null; try { C.sanear({ posiciones: "x", cortes: [null, { v: null }] }); } catch (e) { err = e.message; } igual("copia con listas rotas no revienta", err, null);
  err = null; try { C.sanear("texto"); } catch (e) { err = e.message; } igual("lo que no es una copia da «formato»", err, "formato");
})();

console.log((fallos ? "✗ " : "✓ ") + ok + " pruebas bien, " + fallos + " mal");
process.exit(fallos ? 1 : 0);
