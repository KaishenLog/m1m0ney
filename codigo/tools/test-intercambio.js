/* Ida y vuelta: estado → ZIP de CSV → estado, sin perder nada. */
"use strict";
const fs = require("fs"), vm = require("vm"), path = require("path");
const src = ["core.js", "intercambio.js"].map(f => fs.readFileSync(path.join(__dirname, "../src", f), "utf8")).join("\n").replace(/if \(typeof module[\s\S]*?\n}\n/g, "");
vm.runInThisContext(src);
let fallos = 0, ok = 0;
const canon = (o) => JSON.stringify(o, (k, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.keys(v).sort().reduce((r, x) => (r[x] = v[x], r), {}) : v);
const igual = (n, a, b) => { if (canon(a) === canon(b)) ok++; else { fallos++; console.log("✗ " + n + "\n  esperado " + JSON.stringify(b).slice(0, 400) + "\n  obtenido " + JSON.stringify(a).slice(0, 400)); } };

const S = estadoVacio(); S.onboarded = true;
S.settings.monedas = ["EUR", "USD"]; S.settings.fx.USD = { rate: 1.0875, date: "2026-11-20", origen: "sugerido" };
S.familias = [{ id: "f1", nombre: "Renta variable", color: 2 }, { id: "f2", nombre: "Liquidez; con «comillas» \"raras\"", color: 5 }];
S.tipos = [{ id: "t1", nombre: "Indexados", familiaId: "f1", parado: false, riesgo: 3, regla: "ahorro", icono: "grafica", forma: "circulo", color: 2 },
           { id: "t2", nombre: "Cuenta", familiaId: "f2", parado: true, riesgo: 1, regla: "exento", icono: "banco", forma: "cuadrado", color: 5 }];
S.proveedores = [{ id: "pr1", nombre: "Mi bróker", clase: "Bróker", icono: "edificio", color: 3 }];
S.fuentes = [{ id: "fi1", nombre: "Nómina", icono: "maletin" }];
S.posiciones = [
  { id: "p1", name: "S&P 500", tipoId: "t1", providerId: "pr1", currency: "EUR", active: true, candidata: false, regla: null, desc: "IE00B5BMR087", motivo: "Largo plazo;\nsin tocar", precio: 100000, units: 12.5, icono: null, forma: null, color: null, fotos: ["ft-a", "ft-b"] },
  { id: "p2", name: "Cuenta", tipoId: "t2", providerId: null, currency: "EUR", active: true, candidata: false, regla: null, desc: "", motivo: "", precio: null, units: null, icono: null, forma: null, color: null, fotos: [] },
  { id: "p3", name: "Apple", tipoId: "t1", providerId: "pr1", currency: "USD", active: true, candidata: false, regla: null, desc: "", motivo: "", precio: null, units: 3, icono: "velas", forma: "hexagono", color: 6, fotos: [] }];
S.cortes = [construirCorte(S, "2026-10-31", { p1: { nat: 1234567, inv: 1100000 }, p2: { nat: 300050 }, p3: { nat: 65432, inv: 50000, units: 3, unitPrice: 21811 } }, { id: "c1", createdAt: "2026-10-31T10:00:00.000Z", note: "Primer corte" })];
S.movimientos = [{ id: "m1", date: "2026-11-05", createdAt: "2026-11-05T09:00:00.000Z", kind: "buy", amount: 30000, currency: "EUR", nat: null, posId: "p1", counterId: "p2", units: 0.25, gain: null, note: "Mensual" },
                 { id: "m2", date: "2026-11-10", createdAt: "2026-11-10T09:00:00.000Z", kind: "sell", amount: 10000, currency: "USD", nat: 10875, posId: "p3", counterId: "p2", units: 0.5, gain: 2000, note: "" }];
S.ingresos = [{ id: "i1", date: "2026-11-01", sourceId: "fi1", net: 210000, gross: 280000, ret: 18.5, currency: "EUR", natNet: null, note: "Noviembre" }];
S.plantillas = [{ id: "pl1", nombre: "Indexado mensual", posId: "p1", counterId: "p2", amount: 30000, fee: 100 }];
S.posiciones[0].com = { compra: { fijo: 100 }, venta: { pct: 0.12, min: 100, max: 2500 }, cargo: { fijo: 500, pct: 0.2, cada: 3, desde: "2026-03-31", de: "p2", hechas: { "2026-09-30": "m9" } }, ter: 0.12 };
S.movimientos[0].fee = 100;
S.movimientos.unshift({ id: "m9", date: "2026-09-30", createdAt: "2026-09-30T00:00:00.000Z", kind: "out", cargo: true, comPos: "p1", posId: "p2", counterId: null, amount: 1200, currency: "EUR", nat: null, units: null, gain: null, note: "Custodia" });
S.planes = [{ id: "pl", dimension: "familia", objetivo: { f1: 70, f2: 30 } }];
S.perfiles.push({ id: "fp-au", pais: "Australia", organismo: "ATO", impuesto: "CGT", vigenteDesde: "2028-07-01", usado: true, reglas: [{ id: "cgt", nombre: "CGT", clase: "fijo", pct: 15 }], normas: { traspasoConservaCoste: false } });
sanear(S);

(async () => {
  const fotos = { "ft-a": { bytes: new Uint8Array([1, 2, 3, 250]), ext: "webp" }, "ft-b": { bytes: new Uint8Array(5000).fill(7), ext: "jpg" } };
  const zip = zipCopia(S, fotos);
  const leido = desdeZip(await leerZip(zip));
  const R = leido.estado;
  const campos = ["familias", "tipos", "proveedores", "fuentes", "posiciones", "cortes", "movimientos", "ingresos", "plantillas", "planes", "perfiles"];
  campos.forEach(k => igual("ida y vuelta: " + k, R[k], S[k]));
  igual("ida y vuelta: ajustes", R.settings, S.settings);
  igual("patrimonio idéntico", totales(R, R.cortes[0]), totales(S, S.cortes[0]));
  igual("fotos", Object.keys(leido.fotos).sort(), ["ft-a", "ft-b"]);
  igual("bytes de foto", Array.from(leido.fotos["ft-a"].bytes), [1, 2, 3, 250]);

  /* Lo que haría Excel al guardar: fechas dd/mm/aaaa, separador coma no; celdas recortadas */
  const csv = exportarCSVs(S);
  const cortes = csv.find(a => /cortes/.test(a.nombre)).texto.replace(/2026-10-31(?=;)/g, "31/10/2026");
  const mapa = {}; csv.forEach(a => mapa[a.nombre] = a.nombre.includes("cortes") ? cortes : a.texto);
  igual("fechas reescritas por Excel", importarCSVs(mapa).cortes[0].date, "2026-10-31");
  /* Lo que se ve: cabecera humana y números con coma */
  const vis = csv.find(a => /posiciones/.test(a.nombre)).texto.split("\r\n");
  igual("cabecera legible", vis[0].slice(1, 41), "Nombre;Tipo;Proveedor;Moneda;Activa;Cand");
  igual("importe con coma", /;1000,00;12,5;/.test(vis[1]), true);
  const res = csv.find(a => /resumen/.test(a.nombre)).texto.split("\r\n")[1];
  igual("resumen", res, "2026-10-31;15947,84;14500,50;1447,34;9,98;Primer corte");
  /* La copia lleva su propia fecha y los sonidos */
  const S2 = JSON.parse(JSON.stringify(S)); S2.settings.sonidos = true; S2.lastBackup = null;
  const m2 = {}; exportarCSVs(S2).forEach(a => m2[a.nombre] = a.texto);
  const R2 = importarCSVs(m2);
  igual("restaurar trae la fecha de la copia", !!R2.lastBackup && Math.abs(Date.parse(R2.lastBackup) - Date.now()) < 60000, true);
  igual("restaurar trae los sonidos", R2.settings.sonidos, true);
  { const S4 = JSON.parse(JSON.stringify(S)); S4.movimientos.push({ id: "mx", date: "2026-11-02", createdAt: "2026-11-02T10:00:00.000Z", kind: "out", amount: 10000, currency: "EUR", nat: null, posId: S4.posiciones[0].id, counterId: null, units: null, gain: 2000, note: "", tributa: true, tax: 380, taxManual: true });
    const m4 = {}; exportarCSVs(S4).forEach(a => m4[a.nombre] = a.texto); const mx = importarCSVs(m4).movimientos.find(m => m.id === "mx");
    igual("retirada con Hacienda corregida", [mx.tributa, mx.tax, mx.taxManual, mx.gain], [true, 380, true, 2000]); }
  /* SCHEMA 2: objetivos, bitácora, ideas, lienzo y trazos de ida y vuelta */
  const S3 = JSON.parse(JSON.stringify(S));
  S3.objetivos = [
    { id: "o1", titulo: "Viaje a Japón; con mamá", emoji: "🗾", clase: "dinero", meta: 500000, cuenta: "valor", fuente: { tipo: "posiciones", ids: [S3.posiciones[0].id] }, plazo: "anio", fecha: "2027-09-30", repite: null,
      porque: "Ver los cerezos", pasos: [], periodos: {}, lienzo: { x: 18, y: 190, w: 262, rot: -2, z: 1 }, fotos: ["ft-a"], color: 1, pausa: false, creado: "2026-10-02",
      bitacora: [{ f: "2026-11-14", t: "Vuelos mirados: 1.100 €" }], logrado: null },
    { id: "o2", titulo: "Título de patrón", emoji: "⛵", clase: "vida", meta: 0, cuenta: "valor", fuente: { tipo: "total" }, plazo: "sin", fecha: null, repite: null, porque: "", pasos: [{ id: "p1", t: "Matrícula", hecho: true }, { id: "p2", t: "Examen", hecho: false }],
      periodos: {}, lienzo: { x: 184, y: 560, w: 188, rot: 2.5, z: 2 }, fotos: [], pausa: false, creado: null, bitacora: [], logrado: { fecha: "2026-11-20", valor: 0 } }];
  S3.ideas = [{ id: "i1", titulo: "Café con libros", emoji: "☕", etapa: "explorando", nota: "En Gràcia", que: "Cafetería", coste: "40.000 €", tiempo: "1 año", paso: "Hablar con Marta",
    pros: ["Me encanta", "Barrio con gente"], contras: ["Horario"], sim: { ini: 4000000, mens: 300000, ventas: 450000, crec: 5 }, creada: "2026-05-01", tocada: "2026-11-01", archivada: false, fotos: [], objetivoId: null }];
  S3.lienzo = [{ id: "e1", t: "emoji", emoji: "✨", x: 296, y: 182, tam: 40, rot: 10, z: 3 }];
  S3.trazos = [{ c: 1, p: [[1, 2], [3, 4]] }];
  S3.settings.zona = "Australia/Sydney"; S3.settings.recordatorio = { dia: 1, hora: "20:00" }; S3.settings.entradaVista = "2.0.0";
  const m3 = {}; exportarCSVs(S3).forEach(a => m3[a.nombre] = a.texto);
  const R3 = importarCSVs(m3);
  const sinLogrado = (l) => l.map(o => { const c = Object.assign({}, o); if (!c.logrado) delete c.logrado; return c; });
  igual("objetivos de ida y vuelta", sinLogrado(R3.objetivos), sinLogrado(S3.objetivos));
  igual("ideas de ida y vuelta", R3.ideas, S3.ideas);
  igual("lienzo y trazos", [R3.lienzo, R3.trazos], [S3.lienzo, S3.trazos]);
  igual("zona, recordatorio y cinemática", [R3.settings.zona, R3.settings.recordatorio, R3.settings.entradaVista], ["Australia/Sydney", { dia: 1, hora: "20:00" }, "2.0.0"]);
  igual("bitácora legible", m3["14 bitácora.csv"].split("\r\n")[1], "2026-11-14;Viaje a Japón; con mamá;Vuelos mirados: 1.100 €;o1".replace("Viaje a Japón; con mamá", '"Viaje a Japón; con mamá"'));
  console.log((fallos ? "✗ " : "✓ ") + ok + " pruebas bien, " + fallos + " mal · ZIP " + zip.length + " bytes");
  process.exit(fallos ? 1 : 0);
})();

/* 2.4 · fase 1: apartados, práctica, a mano y objetivo en movimientos van y vuelven */
(function () {
  const T = JSON.parse(JSON.stringify(S));
  T.posiciones[0].practica = true;
  T.objetivos = (T.objetivos || []).concat([
    { id: "oa", clase: "dinero", titulo: "Japón", emoji: "🗾", meta: 500000, cuenta: "valor", fuente: { tipo: "apartados", partes: [{ posId: T.posiciones[1].id, modo: "importe", valor: 300000 }, { posId: T.posiciones[0].id, modo: "porcentaje", valor: 12.5 }] }, plazo: "sin", fecha: null, repite: null, porque: "", pasos: [], periodos: {}, bitacora: [], fotos: [], lienzo: { x: 1, y: 2, w: 160, rot: 0, z: 1 }, creado: "2026-01-01" },
    { id: "om", clase: "dinero", titulo: "Hucha", emoji: "🐷", meta: 100000, cuenta: "valor", fuente: { tipo: "manual", manual: [{ fecha: "2026-11-01", importe: 64000, nota: "casa" }] }, plazo: "sin", fecha: null, repite: null, porque: "", pasos: [], periodos: {}, bitacora: [], fotos: [], lienzo: { x: 1, y: 2, w: 160, rot: 0, z: 2 }, creado: "2026-01-01" }]);
  if (T.movimientos[0]) { T.movimientos[0].objetivoId = "oa"; T.movimientos[0].objDelta = 5000; }
  const mapa = {}; exportarCSVs(T).forEach(a => mapa[a.nombre] = a.texto);
  const R = importarCSVs(mapa);
  igual("práctica va y vuelve", R.posiciones.map(p => !!p.practica), T.posiciones.map(p => !!p.practica));
  igual("apartados van y vuelven", porId(R.objetivos, "oa").fuente, T.objetivos.find(o => o.id === "oa").fuente);
  igual("a mano va y vuelve", porId(R.objetivos, "om").fuente, T.objetivos.find(o => o.id === "om").fuente);
  if (T.movimientos[0]) igual("objetivo del movimiento va y vuelve", [R.movimientos.find(m => m.id === T.movimientos[0].id).objetivoId, R.movimientos.find(m => m.id === T.movimientos[0].id).objDelta], ["oa", 5000]);
})();
