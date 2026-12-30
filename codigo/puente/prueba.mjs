/* Prueba del puente con Yahoo de verdad (Node 18+): cp worker.js worker.mjs && node prueba.mjs
   Llama a responder() como lo haría Cloudflare, con el origen de la app. */
import { responder, precioPlan } from "./worker.mjs";
const ORIGEN = "https://kaishenlog.github.io";
const env = { CLAVE: "prueba" };
let mal = 0;
const ok = (n, c, d) => { console.log((c ? "✓ " : "✗ ") + n + (d ? " · " + JSON.stringify(d).slice(0, 300) : "")); if (!c) mal++; };
const pide = async (ruta, cab) => {
  const r = await responder(new Request("https://puente.ejemplo.workers.dev" + ruta, { headers: Object.assign({ Origin: ORIGEN, "X-Clave": "prueba" }, cab || {}) }), env);
  return { estado: r.status, cors: r.headers.get("Access-Control-Allow-Origin"), j: await r.json() };
};
let r = await pide("/");
ok("1 · responde quién es", r.estado === 200 && r.j.nombre === "puente-m1m0ney" && r.cors === ORIGEN, r.j);
r = await pide("/buscar?q=IE00B03HCZ61");
const v = (r.j.resultados || [])[0] || {};
ok("2 · el ISIN del Vanguard Global da su fondo en euros con precio y fecha", r.estado === 200 && v.s === "0P00000RQC.F" && v.m === "EUR" && v.p > 10 && /^\d{4}-\d\d-\d\d$/.test(v.f), v);
r = await pide("/buscar?q=IE00B4L5Y983");
ok("3 · un ETF con varios mercados devuelve varias opciones, entre ellas una en euros", r.estado === 200 && r.j.resultados.length >= 2 && r.j.resultados.some((x) => x.m === "EUR"), r.j.resultados.map((x) => [x.s, x.m, x.x]));
r = await pide("/precios?s=0P00000RQC.F,BTC-EUR,AAPL,NOEXISTE123");
const P = r.j.precios || {};
ok("4 · precios de un fondo, bitcoin y una acción, cada uno con su moneda", P["0P00000RQC.F"] && P["0P00000RQC.F"].m === "EUR" && P["BTC-EUR"] && P["BTC-EUR"].m === "EUR" && P.AAPL && P.AAPL.m === "USD", P);
ok("5 · un código que no existe vuelve con su error, sin tumbar los demás", P.NOEXISTE123 && P.NOEXISTE123.error, P.NOEXISTE123);
r = await pide("/precios?s=IWDA.L");
ok("6 · las cotizaciones en peniques se pasan a libras (o vienen en otra moneda)", r.j.precios["IWDA.L"] && r.j.precios["IWDA.L"].m !== "GBp", r.j.precios["IWDA.L"]);
r = await pide("/", { "X-Clave": "otra" });
ok("7 · sin la clave correcta, no contesta", r.estado === 401, r.j);
r = await pide("/", { Origin: "https://otra-web.example" });
ok("8 · desde otra web, no contesta", r.estado === 403 && !r.cors, r.j);
r = await pide("/precios?s=" + Array(31).fill("AAPL").join(","));
ok("9 · como mucho 30 códigos por petición", r.estado === 400, r.j);
r = await pide("/precios?s=AAPL;DROP");
ok("10 · rechaza códigos con caracteres raros", r.estado === 400, r.j);
r = await pide("/buscar?q=n5138");
ok("11 · un plan de pensiones por su código de la DGS", r.j.resultados.length === 1 && r.j.resultados[0].s === "N5138" && r.j.resultados[0].m === "EUR" && r.j.resultados[0].p > 5 && /INDEXA/i.test(r.j.resultados[0].n), r.j.resultados);
r = await pide("/buscar?q=N9999");
ok("12 · un código que no existe no devuelve nada", r.estado === 200 && r.j.resultados.length === 0, r.j);
r = await pide("/precios?s=N5394,0P00000RQC.F,N9999");
ok("13 · planes y fondos en la misma petición", r.j.precios.N5394.p > 5 && r.j.precios["0P00000RQC.F"].p > 5 && r.j.precios.N9999.error, r.j.precios);
{ const x = await precioPlan("N5138", (u, o) => /quefondos/.test(u) ? Promise.resolve(new Response("", { status: 503 })) : fetch(u, o)), y = await precioPlan("N5138");
  ok("14 · si QueFondos falla, lo da Finect y se parecen", x.x === "Finect" && Math.abs(x.p / y.p - 1) < .03, [x, y]); }
console.log(mal ? mal + " mal" : "todo bien");
process.exit(mal ? 1 : 0);
