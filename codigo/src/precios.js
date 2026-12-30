/* =========================================================================
   2.10 · Precios de mercado (decisión de Joan, 8 y 17 dic 2026)
   Un puente propio en Cloudflare (codigo/puente/worker.js) pregunta a Yahoo por el último precio de cada código
   (ISIN o ticker). Excepción opcional al invariante 2: apagado de serie, solo viajan los códigos (nunca importes ni
   participaciones) y, si falla, se teclea como siempre. La foto propone el precio; nada se guarda sin «Guardar».
   ========================================================================= */
var PUENTE_TIEMPO = 12000;
function puenteConf() { var p = S.settings.puente; return p && p.on && p.url ? p : null; }
function puenteURL(conf, ruta, q) { return String(conf.url).trim().replace(/\/+$/, "") + ruta + (q ? "?" + q : ""); }
function urlPuenteValida(u) { return /^https:\/\/[a-z0-9.\-]+\.workers\.dev\/?$/i.test(String(u || "").trim()); }
function puentePedir(ruta, q, conf) {
  conf = conf || puenteConf();
  if (!conf) return Promise.reject(new Error("Precios de mercado apagados"));
  var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  var t = setTimeout(function () { if (ctl) ctl.abort(); }, PUENTE_TIEMPO);
  var h = {}; if (conf.clave) h["X-Clave"] = conf.clave;
  return fetch(puenteURL(conf, ruta, q), { headers: h, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", signal: ctl ? ctl.signal : undefined }).then(function (r) {
    clearTimeout(t);
    return r.json().catch(function () { return {}; }).then(function (j) {
      if (r.status === 401) throw new Error("La clave no coincide con la del puente");
      if (!r.ok || !j || !j.ok) throw new Error((j && j.error) || "El puente respondió " + r.status);
      return j;
    });
  }, function (e) { clearTimeout(t); throw new Error(e && e.name === "AbortError" ? "El puente no contesta" : "No se llega al puente: revisa la dirección o la conexión"); });
}
/* Céntimos de un precio con decimales (60,7011 → 6070). */
function centDePrecio(p) { return Math.round(Number(p) * 100); }
/* { posId: { precio (céntimos por participación), p, m, f, n, s } } de las posiciones con código. Pide de 30 en 30. */
function preciosDe(posiciones) {
  var conCod = posiciones.filter(function (p) { return p && p.mercado && p.mercado.s; });
  var simbolos = []; conCod.forEach(function (p) { if (simbolos.indexOf(p.mercado.s) < 0) simbolos.push(p.mercado.s); });
  if (!simbolos.length) return Promise.resolve({});
  var trozos = []; for (var i = 0; i < simbolos.length; i += 30) trozos.push(simbolos.slice(i, i + 30));
  return Promise.all(trozos.map(function (t) { return puentePedir("/precios", "s=" + t.map(encodeURIComponent).join(",")); })).then(function (rs) {
    var todos = {}; rs.forEach(function (j) { Object.assign(todos, j.precios || {}); });
    var out = {};
    conCod.forEach(function (p) {
      var x = todos[p.mercado.s];
      if (!x || x.error || !(Number(x.p) > 0)) { out[p.id] = { error: (x && x.error) || "Sin precio", s: p.mercado.s }; return; }
      out[p.id] = { precio: centDePrecio(x.p), p: Number(x.p), m: x.m || null, f: /^\d{4}-\d\d-\d\d$/.test(x.f || "") ? x.f : null, n: x.n || p.mercado.n || p.mercado.s, s: p.mercado.s };
    });
    return out;
  });
}
/* 2.10.1 · Al abrir la app (y al volver a ella), las que lleva Yahoo traen su último precio. Como mucho, cada 20 minutos. */
var _preciosPedidosEn = 0;
function refrescarPreciosVivos(forzar) {
  if (!S || !puenteConf()) return Promise.resolve(false);
  var lleva = S.posiciones.filter(function (p) { return p.active && cuentaYahoo(S, p); });
  if (!lleva.length || (!forzar && Date.now() - _preciosPedidosEn < 20 * 60000)) return Promise.resolve(false);
  _preciosPedidosEn = Date.now();
  var antes = JSON.stringify(PRECIOS_VIVOS);
  return preciosDe(lleva).then(function (m) {
    guardarPreciosVivos(m);
    var cambia = JSON.stringify(PRECIOS_VIVOS) !== antes;
    if (cambia && $("#flujo").hidden && $("#hoja").hidden) pintar();
    return cambia;
  }, function () { _preciosPedidosEn = Date.now() - 15 * 60000; return false; }); /* sin conexión: se reintenta en 5 minutos */
}
if (typeof document !== "undefined") document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") setTimeout(function () { refrescarPreciosVivos(); }, 400); });
function textoPrecioMercado(x, mon) { return dinero(x.precio, x.m || mon, 2) + (x.f ? " del " + fechaCorta(x.f) : ""); }

/* ---------- Ajustes › Dinero e impuestos › Precios de mercado ---------- */
function hojaPuente(volver) {
  var c = Object.assign({ on: false, url: "", clave: "" }, S.settings.puente || {});
  var n = S.posiciones.filter(function (p) { return p.active && p.mercado && p.mercado.s; }).length;
  var cuerpo = '<p class="flujo-sub" style="margin-top:0">Con esto, la foto del mes te propone el último precio de tus fondos, ETF, acciones, cripto y planes de pensiones. Tú lo confirmas o tecleas otro.</p>' +
    '<button type="button" class="ajuste" data-h="on"><span class="txt"><strong>Traer precios del mercado</strong><small>' + (c.on ? "Encendido" : "Apagado: la app no se conecta a nada") + '</small></span><span class="interruptor" role="switch" aria-checked="' + !!c.on + '"><span class="pista"></span></span></button>' +
    campo("Dirección de tu puente", texto("url", c.url, "https://precios.tu-nombre.workers.dev", ' inputmode="url" autocapitalize="off" spellcheck="false"'), "La de tu Worker de Cloudflare. Termina en .workers.dev") +
    campo("Clave del puente (opcional)", texto("clave", c.clave, "La misma que pusiste en Cloudflare", ' autocapitalize="off" spellcheck="false" maxlength="60"'), "Si tu puente tiene la variable CLAVE") +
    '<div class="botonera"><button type="button" class="btn" data-h="probar">' + icono("rayo", 16) + 'Probar</button><button type="submit" class="btn prim">Guardar</button></div>' +
    '<div id="puenteEstado" class="tiny" role="status" style="margin:10px 2px 0"></div>' +
    '<div class="k" style="margin:18px 2px 8px">Qué viaja</div>' +
    '<p class="tiny" style="margin:0 2px">Solo los códigos (ISIN, ticker o DGS) de tus posiciones, de tu móvil a tu puente y de ahí a Yahoo Finance; los de planes de pensiones, a QueFondos o Finect. Nunca tus importes ni tus participaciones. El puente es tuyo y no guarda nada. ' +
    (n ? n + (n === 1 ? " posición tiene" : " posiciones tienen") + " código." : "Ninguna posición tiene código todavía: se pone en su ficha, en «Más detalles».") + "</p>" +
    '<p class="tiny" style="margin:8px 2px 0">Los fondos dan el valor liquidativo del día anterior o de hace unos días; los ETF y las acciones, con unos 15 minutos de retraso. Si el puente falla, tecleas como siempre.</p>';
  var leer = function (form) { var f = leerForm(form); return { on: c.on, url: String(f.url || "").trim().replace(/\/+$/, ""), clave: String(f.clave || "").trim() }; };
  abrirHoja("Precios de mercado", cuerpo, {
    volver: volver || null,
    alAccion: function (a, el, form) {
      if (a === "__volver" && volver) return volver();
      if (a === "on") { c = Object.assign(c, leer(form), { on: !c.on }); var sw = el.querySelector(".interruptor"); sw.setAttribute("aria-checked", c.on); el.querySelector("small").textContent = c.on ? "Encendido" : "Apagado: la app no se conecta a nada"; return; }
      if (a === "probar") {
        var x = leer(form), est = $("#puenteEstado");
        if (!urlPuenteValida(x.url)) { est.textContent = "La dirección tiene que ser la de tu Worker: https://algo.workers.dev"; return; }
        est.textContent = "Probando…";
        puentePedir("/", "", x).then(function (j) { est.textContent = "Conectado: " + (j.nombre || "puente") + (j.version ? " " + j.version : "") + ". Ya puedes guardar."; },
          function (e) { est.textContent = "No funciona: " + e.message + "."; });
      }
    },
    alEnviar: function (f, form) {
      var x = leer(form);
      if (x.url && !urlPuenteValida(x.url)) return avisarCampo("url", "La dirección tiene que terminar en .workers.dev");
      if (c.on && !x.url) return avisarCampo("url", "Pon la dirección de tu puente");
      cerrarHoja();
      cambiar(function () { S.settings.puente = { on: !!c.on && !!x.url, url: x.url, clave: x.clave }; }, c.on && x.url ? "Precios de mercado encendidos" : "Guardado");
      if (volver) setTimeout(volver, 300);
    }
  });
}
ACC_EXTRA.puente = function () { hojaPuente(); };

/* ---------- Ficha · vincular una posición con su código de mercado ---------- */
var RE_ISIN = /\b[A-Z]{2}[A-Z0-9]{9}\d\b/;
function campoMercado(d) {
  var m = d.mercado;
  var dentro = m && m.s ?
    '<div class="fila-mercado"><span class="txt"><strong>' + esc(m.n || m.s) + "</strong><small>" + esc([m.s, m.x, m.m].filter(Boolean).join(" · ")) + "</small></span>" +
      '<button type="button" class="btn" data-h="mercado">Cambiar</button><button type="button" class="btn" data-h="mercadoX" aria-label="Quitar el código de mercado">' + icono("cerrar", 16) + "</button></div>" :
    '<button type="button" class="btn ancho" data-h="mercado">' + icono("lupa", 16) + "Buscar por ISIN, ticker o DGS</button>";
  var ayuda = !puenteConf() ? "Para que la foto del mes te proponga su precio. Antes, enciende Ajustes › Dinero e impuestos › Precios de mercado" :
    m && m.m && d.currency && m.m !== d.currency ? "Ojo: cotiza en " + esc(m.m) + " y esta posición está en " + esc(d.currency) + ". Elige otro mercado o cambia su moneda" :
    d.cuenta === "mano" ? "La foto del mes te propondrá su último precio" : "Su último precio, para que " + fuentePrecio(d) + " lleve la cuenta (abajo eliges)";
  return '<div class="campo"><span>Precio de mercado</span>' + dentro + "<small>" + ayuda + "</small></div>";
}
function hojaBuscarMercado(d, volver) {
  if (!puenteConf()) return hojaPuente(volver);
  var tx = (String(d.desc || "") + " " + String(d.name || "")).toUpperCase(), q0 = (d.mercado && d.mercado.s) || (tx.match(RE_ISIN) || tx.match(/\bN\d{4}\b/) || [""])[0], buscado = "";
  var resultados = null, error = "";
  function lista() {
    if (error) return '<p class="tiny" role="status">' + esc(error) + "</p>";
    if (!resultados) return "";
    if (!resultados.length) return '<p class="tiny" role="status">' + (/^F\d{4}$/.test(buscado) ? "Ese es el código del fondo de pensiones. Necesito el de tu plan: empieza por N y tiene cuatro cifras." : esPlanDGS(buscado) ? "No encuentro ningún plan con ese código. Compruébalo en tu extracto: es la N y cuatro cifras." : /^\d{4}$/.test(buscado) ? "Si es un plan de pensiones, ponle la N delante: N" + buscado + "." : 'No aparece nada con ese código. Prueba con el ticker (por ejemplo, IWDA.AS) o con el ISIN de 12 letras y números.') + "</p>";
    return '<div class="k" style="margin:14px 2px 8px">' + (resultados.length === 1 && esPlanDGS(resultados[0].s) ? "¿Es este tu plan?" : "Elige el mercado donde lo tienes") + '</div><div class="panel lista">' + resultados.map(function (r, i) {
      var otra = r.m && d.currency && r.m !== d.currency;
      return '<button type="button" class="fila" data-h="elegir:' + i + '"><span class="txt"><strong>' + esc(r.n || r.s) + "</strong><small>" + esc([r.s, r.x, r.t].filter(Boolean).join(" · ")) +
        (otra ? " · <b>en " + esc(r.m) + "</b>" : "") + "</small></span>" +
        (r.p ? '<span class="der num">' + esc(dinero(centDePrecio(r.p), r.m || d.currency || base(), 2)) + (r.f ? "<br><small>" + esc(fechaCorta(r.f)) + "</small>" : "") + "</span>" : "") + "</button>";
    }).join("") + "</div>" +
      (resultados.every(function (r) { return r.m && r.m !== d.currency; }) ? '<p class="tiny" style="margin:8px 2px 0">Ninguno cotiza en ' + esc(d.currency || base()) + ". Si lo compraste en otro mercado, busca su ticker (por ejemplo, IWDA.AS es Ámsterdam, en euros).</p>" : "");
  }
  function pintar(q) {
    abrirHoja("Código de mercado", campo("ISIN, ticker o código DGS", texto("q", q, "IE00B03HCZ61, IWDA.AS, N5138…", ' autocapitalize="characters" spellcheck="false" maxlength="40"'), "El ISIN está en el extracto de tu banco. En un plan de pensiones, usa su código DGS: N y cuatro cifras") +
      '<button type="submit" class="btn prim ancho">' + icono("lupa", 16) + "Buscar</button>" + '<div id="mercadoRes">' + lista() + "</div>", {
      volver: volver, foco: resultados ? null : 'input[name="q"]',
      alAccion: function (a) {
        if (a === "__volver") return volver();
        if (a.indexOf("elegir:") === 0) {
          var r = resultados[Number(a.slice(7))]; if (!r) return;
          d.mercado = { s: r.s, n: String(r.n || r.s).slice(0, 80), m: r.m || null, x: String(r.x || "").slice(0, 30) };
          if (r.p > 0) { var g = {}; g.x = { p: r.p, m: r.m, f: r.f, s: r.s }; guardarPreciosVivos(g); }
          return volver();
        }
      },
      alEnviar: function (f) {
        var q = buscado = codigoMercado(f.q); if (!q) return;
        var res = $("#mercadoRes"); if (res) res.innerHTML = '<p class="tiny" role="status">Buscando…</p>';
        puentePedir("/buscar", "q=" + encodeURIComponent(q)).then(function (j) { resultados = (j.resultados || []).filter(function (r) { return r && r.s; }); error = ""; pintar(q); },
          function (e) { resultados = null; error = "No se ha podido buscar: " + e.message + "."; pintar(q); });
      }
    });
  }
  pintar(q0);
}
