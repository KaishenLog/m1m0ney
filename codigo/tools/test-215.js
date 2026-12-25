/* 2.15 · Guardián de cifras, agenda del próximo mes. node tools/test-215.js */
"use strict";
const C = require("../src/core.js");
let fallos = 0, ok = 0;
function igual(n, r, e) { if (JSON.stringify(r) === JSON.stringify(e)) { ok++; return; } fallos++; console.log("✗ " + n + "\n   esperado " + JSON.stringify(e) + "\n   obtenido " + JSON.stringify(r)); }
const tipo = (a, b, m) => { const s = C.sospechaCifra(a, b, m); return s && s.tipo; };
igual("cero de más", tipo(1000000, 100000), "cero");
igual("cero de menos", tipo(10000, 100000), "cero");
igual("coma movida", tipo(10000000, 100000), "coma");
igual("5 veces", tipo(500000, 100000), "salto");
igual("subida normal", tipo(115000, 100000), null);
igual("diferencia pequeña aunque sea 10 veces", tipo(1000, 100), null);
igual("a cero desde mucho", tipo(0, 500000), "cero");
igual("a cero desde poco", tipo(0, 5000), null);
igual("sin referencia", tipo(100000, 0), null);
const f = (iso) => { const s = C.sospechaFecha(iso, "2026-12-25"); return s && s.titulo; };
igual("hoy", f("2026-12-25"), null);
igual("mañana", f("2026-12-26"), null);
igual("futuro", f("2027-12-20"), "La fecha es del futuro");
igual("año mal puesto", f("2024-12-20"), "¿El año es 2024?");
igual("hace 14 meses", f("2025-10-01"), "Es de hace más de un año");
igual("hace un año justo", f("2025-12-25"), null);

function base() {
  const S = C.estadoVacio();
  S.familias = [{ id: "rv", nombre: "RV" }, { id: "liq", nombre: "Liq" }];
  S.tipos = [{ id: "fon", nombre: "Fondos", familiaId: "rv", regla: "ahorro" }, { id: "cta", nombre: "Cuenta", familiaId: "liq", parado: true, regla: "exento" }];
  S.posiciones = [{ id: "f", name: "Fondo; uno", tipoId: "fon", currency: "EUR", active: true, fotos: [] }, { id: "b", name: "Banco", tipoId: "cta", currency: "EUR", active: true, fotos: [] }];
  S.fuentes = [{ id: "nom", nombre: "Nómina" }];
  S.cortes.push({ id: "c1", date: "2026-11-30", createdAt: "2026-11-30T21:00:00Z", fx: {}, v: { f: { val: 1000000, inv: 900000, nat: 1000000 }, b: { val: 500000, inv: 500000, nat: 500000 } } });
  return S;
}
let S = base();
igual("primer movimiento normal", C.sospechasMovimiento(S, { posId: "f", kind: "buy", amount: 300000, date: "2026-12-25" }, "2026-12-25").length, 0);
igual("primer movimiento mayor que todo", C.sospechasMovimiento(S, { posId: "f", kind: "buy", amount: 3000000, date: "2026-12-25" }, "2026-12-25").map(x => x.titulo), ["Es más que todo tu patrimonio"]);
["2026-09-05", "2026-10-05", "2026-11-05"].forEach((d, i) => S.movimientos.push({ id: "m" + i, kind: "buy", posId: "f", amount: 30000, date: d, createdAt: d }));
igual("300 € como siempre", C.sospechasMovimiento(S, { posId: "f", kind: "buy", amount: 30000, date: "2026-12-05" }, "2026-12-25").length, 0);
igual("3.000 € donde van 300", C.sospechasMovimiento(S, { posId: "f", kind: "buy", amount: 300000, date: "2026-12-05" }, "2026-12-25").map(x => x.titulo), ["¿Un cero de más?"]);
igual("al editar no se compara consigo", C.sospechasMovimiento(S, { id: "m0", posId: "f", kind: "buy", amount: 30000, date: "2026-09-05" }, "2026-12-25").length, 0);
[260000, 262000, 258000].forEach((n, i) => S.ingresos.push({ id: "i" + i, sourceId: "nom", net: n, date: "2026-11-0" + (i + 1) }));
igual("nómina normal", C.sospechasIngreso(S, { sourceId: "nom", net: 270000, date: "2026-12-24" }, "2026-12-25").length, 0);
igual("nómina con un cero de más", C.sospechasIngreso(S, { sourceId: "nom", net: 2600000, date: "2026-12-24" }, "2026-12-25").map(x => x.titulo), ["¿Un cero de más?"]);

/* Agenda */
S = base();
S.settings.recordatorio = null;
S.plantillas = [{ id: "p1", posId: "f", counterId: "b", amount: 30000, dia: 5 }];
S.posiciones[0].com = { cargo: { cada: 3, fijo: 600, pct: 0, desde: "2026-10-10" } };
S.objetivos = [{ id: "o1", clase: "dinero", titulo: "Coche", meta: 2000000, fecha: "2027-01-20", fuente: { tipo: "todo" } }];
let a = C.agendaMes(S, "2026-12-25", 31);
igual("fechas y orden", a.map(e => [e.fecha, e.tipo]), [["2027-01-01", "foto"], ["2027-01-05", "aportacion"], ["2027-01-10", "cargo"], ["2027-01-20", "meta"]]);
igual("foto de diciembre", a[0].titulo, "Foto de diciembre");
S.movimientos.push({ id: "x", kind: "buy", posId: "f", counterId: "b", amount: 30000, date: "2027-01-02", createdAt: "x" });
igual("aportación ya apuntada no sale", C.agendaMes(S, "2026-12-25", 31).some(e => e.tipo === "aportacion"), false);
S.movimientos.pop();
S.cortes.push({ id: "c2", date: "2026-12-24", createdAt: "2026-12-24T10:00:00Z", fx: {}, v: S.cortes[0].v });
igual("con la foto de diciembre hecha no se repite", C.agendaMes(S, "2026-12-25", 31).some(e => e.tipo === "foto"), false);
const ics = C.icsAgenda(S, C.agendaMes(S, "2026-12-25", 31), "20261225T000000Z");
igual("un evento por fecha", (ics.match(/BEGIN:VEVENT/g) || []).length, 3);
igual("fecha de todo el día", ics.includes("DTSTART;VALUE=DATE:20270105\r\nDTEND;VALUE=DATE:20270106"), true);
igual("punto y coma escapado", ics.includes("Aportación a Fondo\\; uno"), true);
igual("identificador estable", ics.includes("UID:m1m0ney-apo-p1-2027-01@m1m0ney"), true);
S.settings.recordatorio = { dia: 28, hora: "20:00" }; S.cortes.pop();
igual("la foto que ya avisa tu calendario no se duplica", /UID:m1m0ney-foto/.test(C.icsAgenda(S, C.agendaMes(S, "2026-12-25", 31), "x")), false);
console.log(fallos ? "FALLOS " + fallos : "OK " + ok + "/" + ok);
process.exit(fallos ? 1 : 0);
