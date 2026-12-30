/* M1M0NEY · puente de precios de mercado (Cloudflare Worker, gratis).
 *
 * La app le pregunta por códigos (ISIN o ticker) y el puente se los pregunta a Yahoo Finance, que no deja que
 * una web lo llame directamente. Los planes de pensiones no están en Yahoo con su código de la DGS (N5138): para
 * esos pregunta a QueFondos y, si falla, a Finect. Nunca recibe importes ni participaciones, y no guarda nada.
 *
 *   GET /buscar?q=IE00B03HCZ61     → { ok, resultados: [{ s, n, x, t, p, m, f }] }  (hasta 6 mercados)
 *   GET /precios?s=0P00000RQC.F,BTC-EUR → { ok, precios: { "0P00000RQC.F": { p, m, f, n }, "BTC-EUR": { error } } }
 *   GET /                          → { ok, nombre: "puente-m1m0ney", version }
 *
 *   s = símbolo de Yahoo · n = nombre · x = mercado · t = clase (fondo, ETF, acción, cripto)
 *   p = último precio (número, en su moneda) · m = moneda (EUR, USD, GBP…) · f = fecha del precio (AAAA-MM-DD)
 *
 * Variables opcionales del Worker (Settings › Variables):
 *   CLAVE    si se pone, la app tiene que enviar la misma palabra en la cabecera X-Clave.
 *   ORIGENES direcciones que pueden usarlo, separadas por comas. Por defecto, la app publicada.
 */
const VERSION = "2.28.1";
const ORIGEN_APP = "https://kaishenlog.github.io";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const CLASES = { MUTUALFUND: "fondo", ETF: "ETF", EQUITY: "acción", CRYPTOCURRENCY: "cripto", INDEX: "índice", CURRENCY: "divisa", FUTURE: "futuro" };
const MAX = 30;

function origenes(env) {
  return (env && env.ORIGENES ? String(env.ORIGENES).split(",") : [ORIGEN_APP]).map((o) => o.trim()).filter(Boolean);
}
function cabeceras(origen, env) {
  const h = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", Vary: "Origin" };
  if (origen && origenes(env).indexOf(origen) >= 0) {
    h["Access-Control-Allow-Origin"] = origen;
    h["Access-Control-Allow-Methods"] = "GET, OPTIONS";
    h["Access-Control-Allow-Headers"] = "X-Clave";
    h["Access-Control-Max-Age"] = "86400";
  }
  return h;
}
function json(datos, estado, origen, env) {
  return new Response(JSON.stringify(datos), { status: estado || 200, headers: cabeceras(origen, env) });
}
function codigoValido(c) { return /^[A-Za-z0-9.^=\-]{1,24}$/.test(c); }
function fechaISO(seg) { return seg ? new Date(seg * 1000).toISOString().slice(0, 10) : null; }

async function yahoo(url, f) {
  const r = await (f || fetch)(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!r.ok) throw new Error("Yahoo respondió " + r.status);
  return r.json();
}

/* 2.28.1 · Planes de pensiones, por su código de la DGS: «N» y cuatro cifras. */
export function esPlan(s) { return /^N\d{4}$/i.test(s); }
const ENT = { aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Ntilde: "Ñ", amp: "&", quot: '"', nbsp: " " };
function limpio(t) { return String(t || "").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&(\w+);/g, (m, k) => ENT[k] || " ").replace(/\s+/g, " ").trim(); }
async function pagina(url, f) {
  const r = await (f || fetch)(url, { headers: { "User-Agent": UA, Accept: "text/html", "Accept-Language": "es-ES,es" } });
  if (!r.ok) throw new Error("respondió " + r.status);
  return r.text();
}
async function planQueFondos(s, f) {
  const t = await pagina("https://www.quefondos.com/es/planes/ficha/index.html?isin=" + s, f);
  const tit = limpio((t.match(/<title>([\s\S]*?)<\/title>/) || [])[1]);
  const v = t.match(/Valor liquidativo:[\s\S]{0,120}?>\s*([\d.]+,\d+)\s*([A-Z]{3})/), d = t.match(/>Fecha:[\s\S]{0,120}?(\d\d)\/(\d\d)\/(\d{4})/);
  if (!v || !d || tit.indexOf("(" + s + ")") < 0) return null; /* la ficha de un código que no existe viene vacía */
  return { p: parseFloat(v[1].replace(/\./g, "").replace(",", ".")), m: v[2], f: d[3] + "-" + d[2] + "-" + d[1], n: tit.split(" (" + s + ")")[0], x: "QueFondos" };
}
async function planFinect(s, f) {
  const t = await pagina("https://www.finect.com/planes-pensiones/" + s, f);
  const v = t.match(/lastQuote\\?":\{\\?"datetime\\?":\\?"(\d{4}-\d\d-\d\d)[^{}]*?price\\?":([\d.]+)/), m = t.match(/"priceCurrency":"([A-Z]{3})"/), tit = limpio((t.match(/<title>([\s\S]*?)<\/title>/) || [])[1]);
  if (!v || !m || t.indexOf(s) < 0) return null;
  return { p: parseFloat(v[2]), m: m[1], f: v[1], n: tit.split(/ [-|·] /).filter((x) => x !== s)[0] || s, x: "Finect" };
}
export async function precioPlan(s, f) {
  s = s.toUpperCase(); let r = null, fallo = "";
  try { r = await planQueFondos(s, f); } catch (e) { fallo = "QueFondos " + e.message; }
  if (!r && fallo) r = await planFinect(s, f);
  if (!r || !(r.p > 0)) throw new Error("Sin datos de ese plan");
  return r;
}

/* Precio de un símbolo: el último cierre con su fecha. Las cotizaciones en peniques (GBp) se pasan a libras. */
export async function precio(s, f) {
  if (esPlan(s)) return precioPlan(s, f);
  const j = await yahoo("https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(s) + "?range=10d&interval=1d", f);
  const res = j && j.chart && j.chart.result && j.chart.result[0];
  if (!res || !res.meta) throw new Error("Sin datos");
  const m = res.meta, ts = res.timestamp || [], cierres = (((res.indicators || {}).quote || [])[0] || {}).close || [];
  let p = m.regularMarketPrice, t = m.regularMarketTime;
  if (p == null) { for (let i = cierres.length - 1; i >= 0; i--) if (cierres[i] != null) { p = cierres[i]; t = ts[i]; break; } }
  if (p == null || !isFinite(p)) throw new Error("Sin precio");
  let mon = m.currency || null;
  if (mon === "GBp" || mon === "GBX") { p = p / 100; mon = "GBP"; }
  if (mon === "ZAc") { p = p / 100; mon = "ZAR"; }
  if (mon === "ILA") { p = p / 100; mon = "ILS"; }
  return { p: Math.round(p * 1e6) / 1e6, m: mon, f: fechaISO(t), n: m.longName || m.shortName || s, x: m.fullExchangeName || m.exchangeName || "" };
}

export async function buscar(q, f) {
  if (esPlan(q)) {
    try { const r = await precioPlan(q, f); return [Object.assign({ s: q.toUpperCase(), t: "plan de pensiones" }, r)]; }
    catch (e) { if (/Sin datos/.test(e.message)) return []; throw e; }
  }
  const j = await yahoo("https://query2.finance.yahoo.com/v1/finance/search?q=" + encodeURIComponent(q) + "&quotesCount=6&newsCount=0&listsCount=0", f);
  let qs = (j && j.quotes || []).filter((x) => x && x.symbol);
  /* Un ISIN suele dar un solo mercado (IWDA.L, en dólares): se busca también por su raíz para ver los demás (IWDA.AS, en euros). */
  if (/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(q) && qs.length && qs.length < 4 && qs[0].symbol.indexOf(".") > 0 && qs[0].quoteType !== "MUTUALFUND") {
    try {
      const raiz = qs[0].symbol.split(".")[0];
      const j2 = await yahoo("https://query2.finance.yahoo.com/v1/finance/search?q=" + encodeURIComponent(raiz) + "&quotesCount=10&newsCount=0&listsCount=0", f);
      const vistos = {}; qs.forEach((x) => { vistos[x.symbol] = 1; });
      (j2 && j2.quotes || []).forEach((x) => { if (x && x.symbol && !vistos[x.symbol] && x.symbol.split(".")[0] === raiz) { vistos[x.symbol] = 1; qs.push(x); } });
    } catch (e) { /* con el primer resultado basta */ }
  }
  qs = qs.slice(0, 6);
  const out = await Promise.all(qs.map(async (x) => {
    const base = { s: x.symbol, n: x.longname || x.shortname || x.symbol, x: x.exchDisp || x.exchange || "", t: CLASES[x.quoteType] || (x.quoteType || "").toLowerCase() };
    try { const pr = await precio(x.symbol, f); return Object.assign(base, { p: pr.p, m: pr.m, f: pr.f, n: pr.n && pr.n !== x.symbol ? pr.n : base.n }); }
    catch (e) { return base; }
  }));
  return out;
}

export async function responder(req, env, f) {
  const url = new URL(req.url), origen = req.headers.get("Origin") || "";
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cabeceras(origen, env) });
  if (req.method !== "GET") return json({ ok: false, error: "Solo GET" }, 405, origen, env);
  if (origen && origenes(env).indexOf(origen) < 0) return json({ ok: false, error: "Origen no permitido" }, 403, origen, env);
  if (env && env.CLAVE && req.headers.get("X-Clave") !== env.CLAVE) return json({ ok: false, error: "Clave incorrecta" }, 401, origen, env);
  try {
    if (url.pathname === "/" || url.pathname === "") return json({ ok: true, nombre: "puente-m1m0ney", version: VERSION }, 200, origen, env);
    if (url.pathname === "/buscar") {
      const q = (url.searchParams.get("q") || "").trim();
      if (!q || q.length > 40) return json({ ok: false, error: "Falta el código" }, 400, origen, env);
      return json({ ok: true, resultados: await buscar(q, f) }, 200, origen, env);
    }
    if (url.pathname === "/precios") {
      const lista = (url.searchParams.get("s") || "").split(",").map((x) => x.trim()).filter(Boolean);
      if (!lista.length || lista.length > MAX || !lista.every(codigoValido)) return json({ ok: false, error: "Códigos no válidos" }, 400, origen, env);
      const precios = {};
      await Promise.all(lista.map(async (s) => {
        try { precios[s] = await precio(s, f); } catch (e) { precios[s] = { error: String(e.message || e) }; }
      }));
      return json({ ok: true, precios: precios }, 200, origen, env);
    }
    return json({ ok: false, error: "No existe" }, 404, origen, env);
  } catch (e) {
    return json({ ok: false, error: "La fuente de precios no ha contestado: " + String(e.message || e) }, 502, origen, env);
  }
}

export default { fetch: (req, env) => responder(req, env) };
