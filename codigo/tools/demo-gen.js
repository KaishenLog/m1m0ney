"use strict";
const C = require("/home/claude/v2fix/src/core.js");
let seed = +(process.env.SEED || 20261124); const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const cent = (e) => Math.round(e * 100);
const S = C.estadoVacio(); S.onboarded = true;
S.createdAt = "2024-01-31T19:00:00.000Z";
const F = (id, nombre, color) => ({ id, nombre, color });
S.familias = [F("f-rv", "Renta variable", 7), F("f-rf", "Renta fija", 3), F("f-liq", "Liquidez", 5), F("f-alt", "Alternativos", 1)];
S.tipos = [
  { id: "t-cta", nombre: "Cuenta", familiaId: "f-liq", color: 5, icono: "banco", forma: "cuadrado", riesgo: 1, parado: true, regla: "exento" },
  { id: "t-idx", nombre: "Fondos indexados", familiaId: "f-rv", color: 2, icono: "grafica", forma: "circulo", riesgo: 3, parado: false, regla: "ahorro" },
  { id: "t-acc", nombre: "Acciones", familiaId: "f-rv", color: 6, icono: "velas", forma: "hexagono", riesgo: 4, parado: false, regla: "ahorro" },
  { id: "t-rf", nombre: "Letras y bonos", familiaId: "f-rf", color: 3, icono: "escudo", forma: "cuadrado", riesgo: 2, parado: false, regla: "ahorro" },
  { id: "t-pp", nombre: "Plan de pensiones", familiaId: "f-rf", color: 11, icono: "hucha", forma: "gota", riesgo: 2, parado: false, regla: "pension" },
  { id: "t-cri", nombre: "Cripto", familiaId: "f-alt", color: 1, icono: "moneda", forma: "rombo", riesgo: 5, parado: false, regla: "ahorro" },
  { id: "t-oro", nombre: "Oro", familiaId: "f-alt", color: 9, icono: "lingote", forma: "rombo", riesgo: 3, parado: false, regla: "ahorro" }
];
S.proveedores = [
  { id: "pr-banco", nombre: "Mi banco", clase: "Banco", color: 5, icono: "edificio" },
  { id: "pr-broker", nombre: "Mi bróker", clase: "Bróker", color: 7, icono: "edificio" },
  { id: "pr-exch", nombre: "Exchange", clase: "Exchange", color: 1, icono: "edificio" },
  { id: "pr-pens", nombre: "Gestora de pensiones", clase: "Plan de pensiones", color: 11, icono: "edificio" },
  { id: "pr-aus", nombre: "Banco australiano", clase: "Banco", color: 3, icono: "edificio" },
  { id: "pr-tesoro", nombre: "Tesoro Público", clase: "Otro", color: 9, icono: "edificio" }
];
S.fuentes = [{ id: "fi-nom", nombre: "Nómina", icono: "maletin" }, { id: "fi-div", nombre: "Dividendos e intereses", icono: "moneda" },
  { id: "fi-ven", nombre: "Venta de algo", icono: "etiqueta" }, { id: "fi-reg", nombre: "Regalo", icono: "regalo" }, { id: "fi-pro", nombre: "Cuenta propia", icono: "herramienta" }];
const P = (o) => Object.assign({ desc: "", motivo: "", icono: null, forma: null, fotos: [], candidata: false, active: true, currency: "EUR", regla: null, createdAt: "2024-01-31T18:00:00.000Z" }, o);
S.posiciones = [
  P({ id: "p-nom", name: "Cuenta nómina", tipoId: "t-cta", providerId: "pr-banco", desc: "Cuenta del día a día. Aquí entra la nómina.", motivo: "Liquidez para el mes" }),
  /* 2.4 · 7.2: una posición de práctica, con valores mensuales desde enero de 2026 */
  P({ id: "p-sim", name: "Simulador del bróker", tipoId: "t-idx", providerId: "pr-broker", practica: true, desc: "Cartera de práctica para probar ideas sin dinero real.", motivo: "Aprender antes de meter dinero de verdad", createdAt: "2026-01-31T18:00:00.000Z" }),
  /* 2.5 · fase 7: el «índice propio» para Comparar, una posición de práctica que sigue al MSCI World */
  P({ id: "p-ref", name: "MSCI World · referencia", tipoId: "t-idx", providerId: "pr-broker", practica: true, desc: "Lo que haría el índice sin aportaciones: 10.000 € de enero de 2024.", motivo: "Compararme con el mercado en Comparar", createdAt: "2024-01-31T18:00:00.000Z" }),
  P({ id: "p-rem", name: "Cuenta remunerada", tipoId: "t-cta", providerId: "pr-banco", desc: "Remunerada al 2,5 % TAE.", motivo: "Colchón de emergencia: 6 meses de gastos" }),
  P({ id: "p-msci", name: "MSCI World", tipoId: "t-idx", providerId: "pr-broker", desc: "Fondo indexado global de acumulación. ISIN de ejemplo.", motivo: "Para dentro de 20 años, sin tocar", precio: null }),
  P({ id: "p-sp", name: "S&P 500", tipoId: "t-idx", providerId: "pr-broker", desc: "Fondo indexado a las 500 mayores de EE. UU.", motivo: "Crecimiento a largo plazo" }),
  P({ id: "p-pp", name: "Plan de pensiones", tipoId: "t-pp", providerId: "pr-pens", desc: "Plan indexado de la gestora.", motivo: "Jubilación y desgravar en la renta" }),
  P({ id: "p-etf", name: "ETF S&P 500 (dólares)", tipoId: "t-acc", providerId: "pr-broker", currency: "USD", desc: "ETF cotizado en Nueva York.", motivo: "Tener algo en dólares", createdAt: "2024-06-28T18:00:00.000Z" }),
  P({ id: "p-btc", name: "Bitcoin", tipoId: "t-cri", providerId: "pr-exch", desc: "En el exchange, con autenticación en dos pasos.", motivo: "Apuesta pequeña: si va a cero, no pasa nada", createdAt: "2024-03-15T18:00:00.000Z" }),
  P({ id: "p-eth", name: "Ethereum", tipoId: "t-cri", providerId: "pr-exch", desc: "", motivo: "Diversificar dentro de cripto", createdAt: "2024-05-10T18:00:00.000Z" }),
  P({ id: "p-let", name: "Letras del Tesoro a 6 meses", tipoId: "t-rf", providerId: "pr-tesoro", desc: "Compradas en la subasta de enero de 2025.", motivo: "Aparcar dinero sin riesgo", createdAt: "2025-01-14T18:00:00.000Z" }),
  P({ id: "p-aus", name: "Cuenta en Australia", tipoId: "t-cta", providerId: "pr-aus", currency: "AUD", desc: "Abierta durante el viaje de trabajo.", motivo: "Gastos cuando vuelva a Australia", createdAt: "2025-02-27T18:00:00.000Z" }),
  P({ id: "p-oro", name: "Fondo de oro", tipoId: "t-oro", providerId: "pr-broker", candidata: true, motivo: "Candidata: protección si todo cae", createdAt: "2026-06-01T18:00:00.000Z" })
];
S.plantillas = [
  { id: "pl-msci", nombre: "Aportación mensual MSCI", posId: "p-msci", counterId: "p-nom", amount: 30000 },
  { id: "pl-sp", nombre: "Aportación mensual S&P", posId: "p-sp", counterId: "p-nom", amount: 10000 },
  { id: "pl-pp", nombre: "Plan de pensiones", posId: "p-pp", counterId: "p-nom", amount: 10000 }
];
// Meses de corte: fin de mes de 2024-01 a 2026-10
const meses = []; for (let y = 2024; y <= 2026; y++) for (let m = 1; m <= 12; m++) { if (y === 2026 && m > 10) break; const d = new Date(Date.UTC(y, m, 0)); meses.push(d.toISOString().slice(0, 10)); }
let mov = 0; const M = (date, kind, posId, amountEur, o) => { S.movimientos.push(Object.assign({ id: "m-" + (++mov), date, createdAt: date + "T10:" + String(mov % 60).padStart(2, "0") + ":00.000Z", kind, amount: cent(amountEur), currency: "EUR", nat: null, posId, counterId: null, units: null, gain: null, note: "" }, o || {})); };
let ing = 0; const I = (date, src, net, gross, ret, note) => S.ingresos.push({ id: "i-" + (++ing), date, sourceId: src, net: cent(net), gross: gross ? cent(gross) : null, ret: ret == null ? null : ret, currency: "EUR", note: note || "" });
// Estado de mercado
const st = { msciP: 48, msciU: 250, nom: 3200, rem: 18000, msci: 12000, sp: 4000, pp: 9000, etfU: 0, etfP: 545, btcU: 0, btcP: 60000, ethU: 0, ethP: 3000, let: 0, aud: 0 };
let usd = 1.09, audR = 1.64;
S.cortes = [];
meses.forEach((fin, k) => {
  const ym = fin.slice(0, 7), y = +fin.slice(0, 4), mo = +fin.slice(5, 7);
  const d10 = ym + "-05", d15 = ym + "-15", d28 = ym + "-27";
  if (k > 0) {
    // Ingresos
    const neto = y >= 2026 ? 2600 : 2450, bruto = y >= 2026 ? 3620 : 3400;
    I(ym + "-28", "fi-nom", neto, bruto, 18, MESES_TXT(mo));
    if (mo === 6 || mo === 12) I(ym + "-20", "fi-nom", neto, bruto, 18, "Paga extra");
    if (mo % 3 === 0) I(ym + "-10", "fi-div", +(18 + rnd() * 20).toFixed(2), null, 19, "Intereses de la cuenta remunerada");
    // Aportaciones mensuales desde la cuenta nómina
    M(d10, "buy", "p-msci", 300, { counterId: "p-nom", units: +(300 / st.msciP).toFixed(4), note: k % 6 === 1 ? "Aportación mensual" : "" }); st.msciU += +(300 / st.msciP).toFixed(4);
    M(d10, "buy", "p-sp", 100, { counterId: "p-nom" });
    M(d10, "buy", "p-pp", 100, { counterId: "p-nom" });
    st.msci += 300; st.sp += 100; st.pp += 100; st.nom -= 500;
    if ([7, 10, 13, 16, 19, 22, 25, 28, 31].includes(k)) { // compra trimestral de 1 participación del ETF
      const nat = st.etfP; M(d15, "buy", "p-etf", nat / usd, { counterId: "p-nom", currency: "USD", nat: cent(nat), units: 1, note: "Compra trimestral" }); st.etfU += 1; st.nom -= nat / usd;
    }
  }
  if (ym === "2024-03") { M("2024-03-15", "buy", "p-btc", 4000, { counterId: "p-rem", units: 0.085, note: "Primera compra de bitcoin" }); st.btcU = 0.085; st.btcP = 4000 / 0.085; st.rem -= 4000; }
  if (ym === "2024-05") { M("2024-05-10", "buy", "p-eth", 3500, { counterId: "p-rem", units: 1.2 }); st.ethU = 1.2; st.ethP = 3500 / 1.2; st.rem -= 3500; }
  if (ym === "2024-06") { const nat = 5 * 545; M("2024-06-28", "buy", "p-etf", nat / usd, { counterId: "p-rem", currency: "USD", nat: cent(nat), units: 5, note: "Abro posición en dólares" }); st.etfU = 5; st.etfP = 545; st.rem -= nat / usd; }
  if (ym === "2024-12") { M("2024-12-26", "in", "p-msci", 1000, { units: +(1000 / st.msciP).toFixed(4), note: "Regalo de Navidad: directo al fondo" }); st.msciU += +(1000 / st.msciP).toFixed(4); st.msci += 1000; I("2024-12-25", "fi-reg", 1000, null, null, "Regalo de Navidad"); }
  if (ym === "2025-01") { M("2025-01-14", "buy", "p-let", 3000, { counterId: "p-rem", note: "Subasta de enero" }); st.let = 3000; st.rem -= 3000; }
  if (ym === "2025-03") { // venta parcial de ethereum
    const imp = 0.45 * st.ethP; const cm = C.costeMedio(S, "p-eth", "2025-03-20"); const gain = Math.round(imp * 100 - cm.medio * 0.45);
    M("2025-03-20", "sell", "p-eth", imp, { counterId: "p-rem", units: 0.45, gain, note: "Recojo beneficios" }); st.ethU -= 0.45; st.rem += imp;
  }
  if (ym === "2025-05") I("2025-05-18", "fi-ven", 600, null, null, "Bici vieja");
  if (ym === "2025-07") { M("2025-07-15", "sell", "p-let", 3075, { counterId: "p-rem", gain: 7500, note: "Vencimiento de las letras" }); st.let = 0; st.rem += 3075; }
  if (ym === "2025-09") { M("2025-09-12", "move", "p-msci", 2000, { counterId: "p-sp", units: +(2000 / st.msciP).toFixed(4), note: "Traspaso entre fondos: no tributa" }); st.msciU += +(2000 / st.msciP).toFixed(4); st.msci += 2000; st.sp -= 2000; }
  if (ym === "2025-10") I("2025-10-30", "fi-pro", 850, 1000, 15, "Trabajo de consultoría");
  if (k > 0 && mo % 3 === 2 && st.nom > 6500 && ym !== "2026-02") { M(ym + "-20", "move", "p-rem", 1500, { counterId: "p-nom", note: "Sobrante al colchón" }); st.rem += 1500; st.nom -= 1500; }
  if (ym === "2026-03") { M("2026-03-18", "move", "p-rem", 2000, { counterId: "p-nom", note: "Paso el sobrante al colchón" }); st.rem += 2000; st.nom -= 2000; }
  if (ym === "2026-08") { M("2026-08-02", "out", "p-rem", 1500, { note: "Viaje a Japón" }); st.rem -= 1500; }
  // Mercado del mes
  if (k > 0) {
    const fM = 1 + 0.0075 + 0.032 * gauss(); st.msci *= fM; st.msciP *= fM; st.sp *= 1 + 0.008 + 0.038 * gauss(); st.pp *= 1 + 0.004 + 0.015 * gauss();
    st.etfP *= 1 + 0.008 + 0.038 * gauss(); st.btcP *= 1 + 0.02 + 0.14 * gauss(); st.ethP *= 1 + 0.015 + 0.17 * gauss();
    st.rem *= 1 + 0.025 / 12; if (st.let) st.let *= 1 + 0.03 / 12;
    st.nom += (y >= 2026 ? 2600 : 2450) - 1500 + 120 * gauss(); if (mo === 6 || mo === 12) st.nom += 1200;
    usd = Math.min(1.16, Math.max(1.02, usd + 0.012 * gauss())); audR = Math.min(1.75, Math.max(1.55, audR + 0.02 * gauss()));
  }
  if (ym === "2025-02") st.aud = 4950;
  if (st.aud && ym > "2025-02") st.aud = st.aud * (1 + 0.004 / 12) - (ym === "2025-11" ? 450 : 0);
  // Corte del mes
  const rt = (x) => +x.toFixed(4);
  S.settings.monedas = ["EUR", "USD", "AUD"];
  S.settings.fx = { USD: { rate: rt(usd), date: fin, origen: "tecleado" }, AUD: { rate: rt(audR), date: fin, origen: "tecleado" } };
  const E = {}, put = (id, eur, extra) => { E[id] = Object.assign({ nat: cent(eur) }, extra || {}); };
  put("p-nom", st.nom); put("p-rem", st.rem); put("p-msci", st.msci, { units: +st.msciU.toFixed(4), unitPrice: cent(st.msciP) }); put("p-sp", st.sp); put("p-pp", st.pp);
  if (k === 0) { E["p-msci"].inv = cent(10500); E["p-sp"].inv = cent(3800); E["p-pp"].inv = cent(8200); }
  if (st.etfU) E["p-etf"] = { nat: Math.round(cent(st.etfP) * st.etfU), unitPrice: cent(st.etfP), units: st.etfU, rate: rt(usd) };
  if (st.btcU) E["p-btc"] = { nat: Math.round(cent(st.btcP) * st.btcU), unitPrice: cent(st.btcP), units: st.btcU };
  if (st.ethU) E["p-eth"] = { nat: Math.round(cent(st.ethP) * st.ethU), unitPrice: cent(st.ethP), units: +st.ethU.toFixed(4) };
  if (ym >= "2026-01") { const ix = (+ym.slice(0, 4) - 2026) * 12 + (+ym.slice(5, 7) - 1); put("p-sim", 10000 + ix * 222 + (ix % 3 === 1 ? 60 : 0), ix === 0 ? { inv: cent(10000) } : {}); }
  put("p-ref", 10000 * st.msciP / 48, k === 0 ? { inv: cent(10000) } : {});
  if (st.let) put("p-let", st.let);
  if (ym === "2025-07") E["p-let"] = { nat: 0 };
  if (st.aud) E["p-aus"] = { nat: cent(st.aud), rate: rt(audR) };
  if (fin === meses[meses.length - 1]) delete E["p-eth"]; // último corte: Ethereum sin actualizar
  const c = C.construirCorte(S, fin, E, { createdAt: fin + "T20:30:00.000Z" });
  if (ym > "2025-07") delete c.v["p-let"];
  S.cortes.push(c);
});
S.posiciones.find(p => p.id === "p-let").active = false;
S.posiciones.find(p => p.id === "p-btc").units = 0.085;
S.posiciones.find(p => p.id === "p-eth").units = 0.75;
S.posiciones.find(p => p.id === "p-etf").units = S.cortes[S.cortes.length - 1].v["p-etf"].units;
S.settings.gastoMensual = cent(1850); S.settings.inflacion = 2.5;
S.lastBackup = "2026-09-30T21:00:00.000Z";
S.updatedAt = "2026-11-02T19:00:00.000Z";

/* ---------- Objetivos, lienzo e ideas (v2 completa) ---------- */
S.settings.nombre = "Joan";
const OB = (o) => Object.assign({ clase: "dinero", cuenta: "valor", fuente: { tipo: "total", ids: [] }, plazo: "sin", fecha: null, repite: null, porque: "", pasos: [], periodos: {}, bitacora: [], fotos: [], color: 0, pausa: false }, o);
const pasos = (lista, hechos, fechas) => lista.map((t, i) => ({ id: "ps-" + t.slice(0, 6).replace(/\W/g, "") + i, t, hecho: i < hechos, fecha: i < hechos ? (fechas[i] || null) : null }));
const semanas = {}; ["2026-S47", "2026-S46", "2026-S45", "2026-S43", "2026-S42"].forEach(k => semanas[k] = "2026-11-01");
S.objetivos = [
  OB({ id: "o-col", titulo: "Colchón de 12 meses", emoji: "🛟", fuente: { tipo: "posiciones", ids: ["p-rem"] }, meta: cent(22200), color: 2, creado: "2025-03-01",
    porque: "Dormir tranquilo pase lo que pase en el trabajo.", lienzo: { x: 18, y: 480, w: 150, rot: -1.5, z: 6 }, bitacora: [{ f: "2026-10-31", t: "Corte de octubre: 11,1 de 12 meses." }] }),
  OB({ id: "o-jap", titulo: "Viaje a Japón", emoji: "🗾", clase: "vida", fecha: "2027-09-30", plazo: "largo", color: 0, creado: "2026-10-02", fotos: ["lugar:lauterbrunnen-alba"],
    pasos: pasos(["Pedir las vacaciones", "Mirar vuelos", "Reservar el ryokan", "Sacar el JR Pass", "Ahorrar 5.000 €"], 2, ["2026-10-05", "2026-11-14"]),
    porque: "Ver los cerezos con mamá antes de que cumpla 70.", lienzo: { x: 18, y: 110, w: 262, rot: -2, z: 3 },
    bitacora: [{ f: "2026-11-14", t: "Precio de vuelos mirado: 1.100 € ida y vuelta." }, { f: "2026-10-05", t: "Vacaciones de abril pedidas." }] }),
  OB({ id: "o-pat", titulo: "Título de patrón", emoji: "⛵", clase: "vida", fecha: "2027-06-30", plazo: "largo", color: 2, creado: "2026-09-01", fotos: ["lugar:santorini-dia"],
    pasos: pasos(["Matrícula", "Módulo de seguridad", "Prácticas de radio", "Prácticas de navegación", "Examen teórico", "Examen práctico", "Pedir el título"], 4, ["2026-09-05", "2026-10-10", "2026-10-24", "2026-11-20"]),
    porque: "Navegar solo por el Mediterráneo un verano entero.", lienzo: { x: 184, y: 700, w: 188, rot: 2.5, z: 5 },
    bitacora: [{ f: "2026-11-20", t: "Aprobado el módulo de seguridad." }, { f: "2026-09-05", t: "Matrícula pagada: 480 €." }] }),
  OB({ id: "o-piso", titulo: "Entrada del piso", emoji: "🏡", fuente: { tipo: "familia", ids: ["f-rv"] }, meta: cent(80000), fecha: "2028-10-31", plazo: "largo", color: 1, creado: "2025-11-01", fotos: ["lugar:manhattan-tarde"],
    porque: "Un piso con terraza donde quepan los amigos.", lienzo: { x: 18, y: 910, w: 222, rot: -2, z: 7 }, bitacora: [{ f: "2026-11-01", t: "Visito dos pisos en Gràcia." }] }),
  OB({ id: "o-bus", titulo: "Buceo avanzado", emoji: "🤿", clase: "vida", color: 3, creado: "2026-07-01", fotos: ["lugar:sydney-noche"],
    pasos: pasos(["Primera inmersión a 18 m", "Inmersión nocturna", "Inmersión profunda a 30 m", "Navegación", "Pecio"], 1, ["2026-07-08"]),
    porque: "Bajar a 30 metros y ver mantas de verdad.", lienzo: { x: 196, y: 1140, w: 172, rot: 3, z: 9 }, bitacora: [{ f: "2026-07-08", t: "Primera inmersión en Tossa: 18 m." }] }),
  OB({ id: "o-150", titulo: "150.000 € de patrimonio", emoji: "🚀", meta: cent(150000), color: 0, creado: "2026-07-01", porque: "El siguiente gran número.", lienzo: { x: 30, y: 1150, w: 150, rot: -2, z: 8 } }),
  OB({ id: "o-mes", titulo: "Invertir 500 € cada mes", emoji: "💶", meta: cent(500), repite: "mes", color: 2, creado: "2025-01-01", porque: "Sin excusas: primero me pago a mí.", lienzo: { x: 196, y: 470, w: 176, rot: 3, z: 4 } }),
  OB({ id: "o-run", titulo: "Correr 3 días por semana", emoji: "🏃", clase: "vida", repite: "semana", periodos: semanas, color: 3, creado: "2026-09-15", porque: "Llegar a los 60 subiendo montañas.", lienzo: { x: 196, y: 1350, w: 160, rot: -3, z: 10 } }),
  OB({ id: "o-50k", titulo: "Primeros 50.000 €", emoji: "🎯", meta: cent(50000), color: 0, creado: "2024-01-01", logrado: { fecha: "2024-06-30", valor: cent(51552) }, porque: "Demostrarme que podía.", lienzo: { x: 30, y: 1580, w: 150, rot: 2, z: 11 } }),
  OB({ id: "o-6m", titulo: "Colchón de 6 meses", emoji: "🛟", fuente: { tipo: "posiciones", ids: ["p-rem"] }, meta: cent(11100), color: 2, creado: "2024-01-01", logrado: { fecha: "2025-02-28", valor: cent(12840) }, porque: "El primer escalón de tranquilidad.", lienzo: { x: 40, y: 1790, w: 140, rot: -2, z: 12 } }),
  OB({ id: "o-aus", titulo: "Viaje de trabajo a Australia", emoji: "🇦🇺", clase: "vida", color: 1, creado: "2024-10-01", pasos: pasos(["Visado", "Vuelos", "Cuenta allí"], 3, ["2024-11-02", "2024-12-10", "2025-02-27"]), logrado: { fecha: "2025-03-10", valor: 0 }, porque: "Ver el puerto de Sídney al amanecer.", lienzo: { x: 210, y: 1580, w: 150, rot: 3, z: 13 }, fotos: ["lugar:sydney-alba"] }),
  OB({ id: "o-lib", titulo: "Leer 12 libros en 2025", emoji: "📚", clase: "vida", plazo: "anio", fecha: "2025-12-31", color: 4, creado: "2025-01-02", pasos: pasos(["Enero–marzo: 3", "Abril–junio: 3", "Julio–septiembre: 3", "Octubre–diciembre: 3"], 4, ["2025-03-30", "2025-06-28", "2025-09-29", "2025-12-20"]), logrado: { fecha: "2025-12-20", valor: 0 }, porque: "Menos pantalla, más historias.", lienzo: { x: 40, y: 1990, w: 140, rot: 1, z: 14 } }),
  /* 2.4 · 7.2: un apartado (Japón, 3.000 € de Cuenta remunerada), un objetivo conectado a la práctica y uno a mano */
  OB({ id: "o-jap-d", titulo: "Dinero para Japón", emoji: "🗾", fuente: { tipo: "apartados", partes: [{ posId: "p-rem", modo: "importe", valor: cent(3000) }] }, meta: cent(5000), fecha: "2027-03-31", plazo: "largo", color: 0, creado: "2026-10-02",
    porque: "Que el viaje no salga del colchón.", lienzo: { x: 20, y: 1700, w: 170, rot: -2, z: 12 } }),
  OB({ id: "o-sim", titulo: "Simulador a 15.000 €", emoji: "🧪", fuente: { tipo: "posiciones", ids: ["p-sim"] }, meta: cent(15000), color: 4, creado: "2026-01-31",
    porque: "Si la práctica funciona, paso a dinero real.", lienzo: { x: 200, y: 1700, w: 170, rot: 2, z: 12 } }),
  OB({ id: "o-hucha", titulo: "Hucha de casa", emoji: "🐷", fuente: { tipo: "manual", ids: [], manual: [{ fecha: "2026-11-01", importe: cent(640), nota: "" }] }, meta: cent(1000), color: 3, creado: "2026-06-01",
    porque: "Monedas y billetes que van cayendo.", lienzo: { x: 110, y: 1900, w: 160, rot: -1, z: 12 } }),
  OB({ id: "o-cien", titulo: "100.000 € de patrimonio", emoji: "💯", meta: cent(100000), color: 1, creado: "2025-01-01", logrado: { fecha: "2026-06-30", valor: cent(100458) }, porque: "Seis cifras.", lienzo: { x: 210, y: 1790, w: 150, rot: -2, z: 15 } })
];
S.lienzo = [
  { id: "d-tit", t: "titulo", x: 22, y: 24, w: 300, rot: 0, z: 1, texto: "Mis próximos 3 años", sub: "Arrastra, dibuja, pega · ⋯ para tamaño y giro" },
  { id: "d-e1", t: "emoji", x: 300, y: 118, tam: 40, rot: 10, z: 2, emoji: "✨" },
  { id: "d-e2", t: "emoji", x: 322, y: 222, tam: 36, rot: -6, z: 2, emoji: "🌊" },
  { id: "d-n1", t: "nota", x: 286, y: 300, w: 96, rot: -3, z: 4, texto: "Cada mes 500 €. Sin excusas.", tinte: "rgba(255,194,122,.32)" },
  { id: "d-f1", t: "foto", x: 256, y: 930, w: 118, rot: 4, z: 7, texto: "Santorini 2027", foto: "lugar:santorini-tarde" },
  { id: "d-e3", t: "emoji", x: 80, y: 1330, tam: 42, rot: 0, z: 9, emoji: "💪" },
  { id: "d-n2", t: "nota", x: 20, y: 1500, w: 170, rot: 2, z: 11, texto: "Lo que ya he conseguido 👇", tinte: "rgba(168,255,207,.26)" }
];
S.trazos = [
  { c: 1, p: [[290, 166], [306, 150], [330, 146], [352, 158], [360, 182], [348, 204], [322, 212], [298, 202], [288, 182]] },
  { c: 2, p: [[150, 1110], [166, 1130], [182, 1138], [198, 1136]] }
];
const ID = (o) => Object.assign({ etapa: "semilla", nota: "", que: "", coste: "", tiempo: "", paso: "", pros: [], contras: [], sim: null, fotos: [], archivada: false, objetivoId: null }, o);
S.ideas = [
  ID({ id: "i-van", titulo: "Furgo camper para recorrer Europa", emoji: "🚐", etapa: "explorando", fotos: ["lugar:lauterbrunnen-dia"], que: "Una camper camperizada a mano para pasar los veranos en ruta: Noruega, Picos, Dolomitas.", coste: "15.000 €", tiempo: "6 meses", paso: "Mirar 3 furgos de segunda mano", pros: ["Libertad total", "Se revende bien"], contras: ["Retrasa el piso", "Aparcar en ciudad"], nota: "Con placa solar y ducha exterior.", sim: { ini: cent(15000), mens: cent(150), ventas: cent(120), crec: 0 }, creada: "2026-03-10", tocada: "2026-11-02" }),
  ID({ id: "i-vin", titulo: "Abrir una vinoteca pequeña", emoji: "🍷", que: "Un local con catas los jueves y vinos de pequeños productores.", coste: "40.000 €", tiempo: "2 años", paso: "Hablar con Marta, que ya tiene una", pros: ["Me encanta", "Comunidad"], contras: ["Riesgo alto", "Horarios"], nota: "Catas los jueves, vinos de pequeños productores.", sim: { ini: cent(40000), mens: cent(2800), ventas: cent(3200), crec: 8 }, creada: "2026-08-20", tocada: "2026-10-28" }),
  ID({ id: "i-sab", titulo: "Año sabático dando la vuelta al mundo", emoji: "🌏", etapa: "explorando", fotos: ["lugar:sydney-tarde"], que: "Un año sin reloj: Sudamérica, Japón, Indonesia. Antes de los 40.", coste: "24.000 €", tiempo: "12 meses", paso: "Preguntar en el trabajo por la excedencia", pros: ["Una vez en la vida", "Perspectiva"], contras: ["Un año sin aportar", "Volver a empezar"], sim: { ini: cent(24000), mens: 0, ventas: 0, crec: 0 }, creada: "2025-11-15", tocada: "2026-09-30" }),
  ID({ id: "i-gui", titulo: "Aprender guitarra y tocar en un bar", emoji: "🎸", etapa: "lista", que: "Tocar tres canciones enteras delante de amigos.", coste: "600 €", tiempo: "1 año", paso: "Clase de prueba el sábado", pros: ["Barato", "Desconecto"], contras: ["Constancia"], nota: "Tres canciones enteras.", sim: { ini: cent(600), mens: cent(30), ventas: 0, crec: 0 }, creada: "2026-06-01", tocada: "2026-11-18" }),
  ID({ id: "i-isl", titulo: "Casa en una isla griega a los 60", emoji: "🏝️", fotos: ["lugar:santorini-alba"], que: "Una casa blanca pequeña con vistas al mar para pasar los inviernos suaves.", coste: "180.000 €", tiempo: "25 años", paso: "Viaje de reconocimiento a las Cícladas", pros: ["Sueño de siempre"], contras: ["Lejos de la familia", "Mucho dinero"], sim: { ini: cent(180000), mens: cent(300), ventas: cent(900), crec: 3 }, creada: "2026-07-12", tocada: "2026-08-02" }),
  ID({ id: "i-app", titulo: "App para enseñar finanzas a niños", emoji: "🤖", que: "Un juego de ahorro con metas visuales para niños de 8 a 12 años.", coste: "3.000 €", tiempo: "1 año", paso: "Bocetos en papel con mis sobrinos", pros: ["Útil", "Aprendo a programar"], contras: ["Tiempo libre"], nota: "Como M1M0NEY, pero para peques.", sim: { ini: cent(3000), mens: cent(50), ventas: cent(150), crec: 40 }, creada: "2026-10-01", tocada: "2026-10-20" }),
  ID({ id: "i-jap", titulo: "Aprender japonés", emoji: "🇯🇵", que: "Poder pedir en un izakaya sin señalar la carta.", coste: "400 €", tiempo: "2 años", paso: "Probar una app 15 minutos al día", pros: ["Para el viaje"], contras: ["Muy difícil"], creada: "2026-03-01", tocada: "2026-05-02" }),
  ID({ id: "i-que", titulo: "Hacer quesos en casa", emoji: "🧀", archivada: true, que: "Curados caseros.", coste: "400 €", tiempo: "3 meses", pros: ["Curioso"], contras: ["Espacio", "Olor"], creada: "2025-12-01", tocada: "2026-02-10" }),
  ID({ id: "i-aus", titulo: "Volver a trabajar a Australia", emoji: "🦘", etapa: "objetivo", objetivoId: "o-aus", que: "Unos meses en la oficina de Sídney.", creada: "2024-08-01", tocada: "2024-10-01" })
];
S.planes = [{ id: "pl-1", objetivo: { "f-rv": 55, "f-rf": 15, "f-liq": 20, "f-alt": 10 }, modo: "aportar", aportacion: 50000, dentro: { "f-rv": { modo: "mio", pesos: { "p-msci": 70, "p-sp": 20, "p-etf": 10 } } } }];
S.settings.recordatorio = { dia: 1, hora: "20:00" };
function MESES_TXT(m) { return ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"][m - 1]; }
C.sanear(S);
const fs = require("fs"); if (!process.env.QUIET) fs.writeFileSync("demo.json", JSON.stringify(S));
const ord = C.cortesOrdenados(S), u = ord[ord.length - 1], t = C.totales(S, u);
console.log("cortes", ord.length, "mov", S.movimientos.length, "ing", S.ingresos.length, "bytes", JSON.stringify(S).length);
console.log("último", u.date, "val", t.val / 100, "inv", t.inv / 100, "ben", t.ben / 100, "rent", t.rate.toFixed(1));
console.log("primero", C.totales(S, ord[0]).val / 100, C.totales(S, ord[0]).inv / 100);
console.log(C.agrupar(S, u, "familia").map(g => g.grupo.nombre + " " + g.peso.toFixed(1) + "%").join(" | "));
Object.entries(u.v).forEach(([k, v]) => console.log("  ", k, v.val / 100, v.inv / 100, v.units || "", v.stale ? "STALE" : ""));
console.log("impuesto latente", C.impuestoLatente(S, u).total / 100, "· realizadas 2025", C.gananciasRealizadas(S, "2025").ganancia / 100);
const neg = []; ord.forEach(c => Object.entries(c.v).forEach(([k, v]) => { if (v.inv < 0 || v.val < 0) neg.push(c.date + " " + k); })); console.log("negativos", neg);
console.log("racha", C.racha(S), "lo próximo", JSON.stringify(C.loProximo(S)));
