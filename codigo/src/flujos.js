/* =========================================================================
   M1M0NEY 2 · flujos a pantalla completa, fotos, copias y arranque
   ========================================================================= */

/* ---------- Fotos (IndexedDB) ---------- */

var DB_FOTOS = "m1m0ney2-fotos", _db = null, _urls = {};
function db() {
  if (_db) return Promise.resolve(_db);
  return new Promise(function (ok, ko) {
    var r = indexedDB.open(DB_FOTOS, 1);
    r.onupgradeneeded = function () { r.result.createObjectStore("fotos", { keyPath: "id" }); };
    r.onsuccess = function () { _db = r.result; ok(_db); };
    r.onerror = function () { ko(r.error); };
  });
}
function tx(modo, fn) {
  return db().then(function (d) {
    return new Promise(function (ok, ko) {
      var t = d.transaction("fotos", modo), st = t.objectStore("fotos"), res = fn(st);
      t.oncomplete = function () { ok(res && res.result !== undefined ? res.result : res); };
      t.onerror = function () { ko(t.error); };
    });
  });
}
function fotoLeer(id) { return tx("readonly", function (st) { return st.get(id); }); }
function fotoPoner(reg) { return tx("readwrite", function (st) { st.put(reg); }); }
function fotoIds() { return tx("readonly", function (st) { return st.getAllKeys(); }); }
function fotoBorrar(id) { return tx("readwrite", function (st) { st.delete(id); }); }

/* Reduce la foto en el propio móvil: 1.600 px el lado mayor y miniatura de 400 px. */
function lienzoDe(fuente, lado, calidad) {
  var w = fuente.width, h = fuente.height, k = Math.min(1, lado / Math.max(w, h));
  var c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext("2d").drawImage(fuente, 0, 0, c.width, c.height);
  return new Promise(function (ok) {
    c.toBlob(function (b) {
      if (b && b.type === "image/webp") return ok(b);
      c.toBlob(function (j) { ok(j); }, "image/jpeg", calidad); /* Safari no codifica WebP: JPEG */
    }, "image/webp", calidad);
  });
}
function imagenDe(blob) {
  if (window.createImageBitmap) return createImageBitmap(blob, { imageOrientation: "from-image" }).catch(function () { return imgEl(blob); });
  return imgEl(blob);
}
function imgEl(blob) {
  return new Promise(function (ok, ko) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = ko; i.src = URL.createObjectURL(blob); });
}
/* conservar = la foto ya viene reducida (una mudanza): se guarda tal cual, para no perder calidad mudanza tras mudanza. */
function comprimirYGuardar(blob, idFijo, conservar) {
  return imagenDe(blob).then(function (img) {
    return Promise.all([conservar ? Promise.resolve(blob) : lienzoDe(img, 1600, 0.82), lienzoDe(img, 400, 0.78)]).then(function (r) {
      var reg = { id: idFijo || uid("ft"), full: r[0], thumb: r[1], w: img.width, h: img.height, fecha: new Date().toISOString() };
      return fotoPoner(reg).then(function () { return reg.id; });
    });
  });
}
function elegirFotos(cb) {
  var inp = document.createElement("input");
  inp.type = "file"; inp.accept = "image/*"; inp.multiple = true;
  inp.onchange = function () {
    var fs = Array.prototype.slice.call(inp.files || []);
    if (!fs.length) return;
    avisar("Preparando " + fs.length + (fs.length === 1 ? " foto…" : " fotos…"));
    Promise.all(fs.map(function (f) { return comprimirYGuardar(f).catch(function () { return null; }); }))
      .then(function (ids) { ids = ids.filter(Boolean); if (ids.length < fs.length) avisar("Alguna foto no se ha podido leer"); cb(ids); });
  };
  inp.click();
}
function fotoURL(id, tam) {
  var k = id + (tam || "thumb");
  if (_urls[k]) return Promise.resolve(_urls[k]);
  return fotoLeer(id).then(function (r) {
    if (!r) return null;
    _urls[k] = URL.createObjectURL(tam === "full" ? r.full : r.thumb);
    return _urls[k];
  });
}
function cargarMiniaturas(raiz) {
  if (!window.indexedDB) return;
  raiz.querySelectorAll("img[data-foto]").forEach(function (img) {
    if (img.getAttribute("src")) return;
    if (img.dataset.foto.indexOf("lugar:") === 0) { var lp = img.dataset.foto.slice(6).split("-"); if (FONDOS[lp[0]]) img.src = FONDOS[lp[0]][lp[1]]; return; }
    fotoURL(img.dataset.foto, img.dataset.tam).then(function (u) { if (u) img.src = u; else img.closest(".ft, .portada") && img.closest(".ft, .portada").remove(); });
  });
}
function abrirVisor(id) {
  var v = document.createElement("div"); v.id = "visor";
  v.innerHTML = '<img alt=""><button class="icobtn" aria-label="Cerrar">' + icono("cerrar", 20) + "</button>";
  document.body.appendChild(v);
  if (id.indexOf("lugar:") === 0) { var lp = id.slice(6).split("-"); v.querySelector("img").src = FONDOS[lp[0]][lp[1]]; }
  else fotoURL(id, "full").then(function (u) { v.querySelector("img").src = u; });
  v.onclick = function () { v.remove(); };
}
/* Al arrancar, se borran las fotos que ya no usa nadie (ni la copia de deshacer). */
function limpiarFotos() {
  if (!window.indexedDB) return;
  var usadas = {};
  var marca = function (st) { (st.posiciones || []).forEach(function (p) { (p.fotos || []).forEach(function (f) { usadas[f] = 1; }); });
    (st.objetivos || []).concat(st.ideas || []).forEach(function (o) { if (o.fotoPortadaId) usadas[o.fotoPortadaId] = 1; (o.fotos || []).forEach(function (f) { usadas[f] = 1; }); });
    (st.lienzo || []).forEach(function (d) { if (d.foto) usadas[d.foto] = 1; });
    var fm = (st.settings && st.settings.fondoMias) || {}; Object.keys(fm).forEach(function (k) { usadas[fm[k]] = 1; }); };
  marca(S);
  try { var d = localStorage.getItem(KEY_DESHACER); if (d) marca(JSON.parse(d)); } catch (e) {}
  /* Las de las versiones anteriores también se guardan; si no se pueden leer, no se borra nada */
  versionesLista().then(function (l) { l.forEach(function (v) { marca(JSON.parse(v.json)); }); return fotoIds(); }).then(function (ids) { ids.forEach(function (id) { if (!usadas[id]) fotoBorrar(id); }); }).catch(function () {});
}
function fotosUsadas() {
  var ids = [], pon = function (f) { if (f && f.indexOf("lugar:") !== 0 && ids.indexOf(f) < 0) ids.push(f); };
  S.posiciones.concat(S.objetivos, S.ideas).forEach(function (p) { (p.fotos || []).forEach(pon); });
  S.lienzo.forEach(function (d) { pon(d.foto); });
  Object.keys(S.settings.fondoMias || {}).forEach(function (k) { pon(S.settings.fondoMias[k]); });
  return ids;
}

/* ---------- Flujo genérico a pantalla completa ---------- */

function abrirFlujo(html, op) {
  var f = $("#flujo"); f.hidden = false; f.innerHTML = html; ponerUnidades(f); document.body.classList.add("con-flujo"); ARENA.pintar();
  f.onclick = function (e) { var b = e.target.closest("[data-f]"); if (b && op.alAccion) op.alAccion(b.dataset.f, b, e); };
  f.oninput = function (e) { if (op.alCambiar) op.alCambiar(e); };
  document.body.style.overflow = "hidden";
}
function cerrarFlujo() { var f = $("#flujo"); f.hidden = true; f.innerHTML = ""; f.classList.remove("fm", "ap"); document.body.classList.remove("con-flujo"); document.body.style.overflow = ""; document.onkeydown = teclasGlobales; ARENA.pintar(); }

/* ---------- Foto del mes: una posición por pantalla [2.4 · fase 4 · C2, M3–M7, A2] ----------
   Sin introducción: va directo a la primera posición. Orden por proveedor (para abrir cada app del banco una vez),
   después las que no tienen proveedor y al final las de práctica. Antes de la primera posición en otra moneda,
   un paso propio para el cambio de hoy. Cierre con «Revisa antes de guardar» y, al guardar, tres tiempos. */

var _corteActual = null;
/* 2.12 · La foto a medias se guarda aparte (no viaja en copias) y al volver sigue donde estaba. */
var KEY_FOTO = "m1m0ney2.foto";
function leerBorradorFoto() {
  try {
    var b = JSON.parse(localStorage.getItem(KEY_FOTO) || "null"), uc = ultimoCorte(S);
    if (!b || !b.entradas || b.base !== (uc ? uc.id : "") || Date.now() - b.at > 7 * 864e5) return null;
    return b;
  } catch (e) { return null; }
}
function borrarBorradorFoto() { try { localStorage.removeItem(KEY_FOTO); } catch (e) {} }
function flujoCorte(soloIds) {
  if (!S.posiciones.some(function (p) { return p.active && !p.candidata; })) return avisar("Primero añade una posición");
  var F = { fecha: hoyISO(), i: 0, entradas: {}, mano: {}, autos: [], buf: "", fase: "valor", atras: false, todas: false, practica: true, fx: {}, fxOk: {}, fxOrigen: {}, post: null, llevo: {}, vida: {} };
  var umbral = function () { var u = S.settings.umbralAviso || {}; return { inv: u.inv > 0 ? u.inv : 15, parado: u.parado > 0 ? u.parado : 50 }; };
  var natDe = function (c) { return c ? (c.nat != null ? c.nat : c.val) : null; };
  var monDe = function (r) { return r.pos.currency || base(); };
  var con = function (cent, mon, dec) { return (cent >= 0 ? "+" : "−") + dinero(Math.abs(cent), mon, dec == null ? 2 : dec); };
  function ordenar(filas) {
    var val = function (r) { return r.anterior ? r.anterior.val : 0; }, porVal = function (a, b) { return val(b) - val(a); };
    var prac = filas.filter(function (r) { return esPractica(S, r.pos); }), resto = filas.filter(function (r) { return !esPractica(S, r.pos); });
    var grupos = {}, orden = [];
    resto.forEach(function (r) { var k = r.pos.providerId && porId(S.proveedores, r.pos.providerId) ? r.pos.providerId : ""; if (!grupos[k]) { grupos[k] = []; orden.push(k); } grupos[k].push(r); });
    var suma = function (k) { return grupos[k].reduce(function (a, r) { return a + val(r); }, 0); };
    var out = [];
    orden.filter(function (k) { return k; }).sort(function (a, b) { return suma(b) - suma(a); }).forEach(function (k) { out = out.concat(grupos[k].sort(porVal)); });
    if (grupos[""]) out = out.concat(grupos[""].sort(porVal));
    return out.concat(prac.sort(porVal));
  }
  function cargarFilas() {
    var actual = F.pasos && F.pasos[F.i] ? F.pasos[F.i] : null;
    var todas = propuestaCorte(S, F.fecha).filter(function (r) { return !soloIds || soloIds.indexOf(r.pos.id) >= 0; });
    if (!F.practica && !soloIds) todas = todas.filter(function (r) { return !esPractica(S, r.pos); });
    /* 2.10.1 · Las que lleva Yahoo se apuntan solas (participaciones × su último precio) y no se preguntan. */
    var prevA = cortePrevioA(S, F.fecha);
    F.autos = [];
    todas = todas.filter(function (r) {
      var a = F.mano[r.pos.id] ? null : autoDe(S, r.pos, prevA, F.fecha);
      if (a && !a.falta) { F.autos.push({ r: r, a: a }); F.entradas[r.pos.id] = { nat: a.nat, units: a.units, unitPrice: a.unitPrice, auto: true }; return false; }
      if (F.entradas[r.pos.id] && F.entradas[r.pos.id].auto) delete F.entradas[r.pos.id];
      return true;
    });
    /* Las trimestrales o anuales a las que no les toca se quedan como estaban (se pueden incluir desde «Lista»). */
    F.saltadas = soloIds || F.todas ? [] : todas.filter(function (r) { return !tocaActualizar(S, r, F.fecha); });
    F.filas = ordenar(todas.filter(function (r) { return F.saltadas.indexOf(r) < 0; }));
    if (!F.filas.length && todas.length && !F.autos.length) { F.filas = ordenar(todas); F.saltadas = []; }
    F.pasos = []; var pedidas = {};
    F.filas.forEach(function (r) {
      var m = r.pos.currency;
      if (m && m !== base() && !pedidas[m]) { pedidas[m] = 1; F.pasos.push({ t: "fx", m: m }); }
      F.pasos.push({ t: "pos", r: r });
    });
    if (actual) {
      var j = -1;
      F.pasos.forEach(function (s, k) { if (j < 0 && (actual.t === "fx" ? s.t === "fx" && s.m === actual.m : s.t === "pos" && s.r.pos.id === actual.r.pos.id)) j = k; });
      F.i = j >= 0 ? j : Math.min(F.i, F.pasos.length);
    }
  }
  var borrador = soloIds ? null : leerBorradorFoto();
  if (borrador) {
    ["fecha", "entradas", "mano", "fx", "fxOk", "fxOrigen", "practica", "todas"].forEach(function (k) { if (borrador[k] !== undefined) F[k] = borrador[k]; });
  }
  F.hist = [];
  cargarFilas();
  if (borrador) {
    var k0 = -1; F.pasos.forEach(function (s, k) { if (k0 < 0 && (borrador.en ? s.t === "pos" && s.r.pos.id === borrador.en : borrador.fxEn && s.t === "fx" && s.m === borrador.fxEn)) k0 = k; });
    F.i = k0 >= 0 ? k0 : borrador.fin ? F.pasos.length : 0;
  }
  function tecleadas() { return Object.keys(F.entradas).filter(function (id) { return !F.entradas[id].auto; }); }
  function guardarBorrador() {
    if (soloIds || F.post) return;
    var ent = {}; tecleadas().forEach(function (id) { ent[id] = F.entradas[id]; });
    if (!Object.keys(ent).length) return borrarBorradorFoto();
    var uc = ultimoCorte(S), aqui = paso();
    try { localStorage.setItem(KEY_FOTO, JSON.stringify({ base: uc ? uc.id : "", at: Date.now(), fecha: F.fecha, entradas: ent, mano: F.mano, fx: F.fx, fxOk: F.fxOk, fxOrigen: F.fxOrigen, en: aqui && aqui.t === "pos" ? aqui.r.pos.id : null, fxEn: aqui && aqui.t === "fx" ? aqui.m : null, fin: !aqui, practica: F.practica, todas: F.todas })); } catch (e) {}
  }
  /* «Deshacer»: la última cifra vuelve a como estaba y se enseña otra vez. */
  function recordar() { var r = filaActual(); if (!r) return; var e = F.entradas[r.pos.id]; F.hist.push({ id: r.pos.id, antes: e ? JSON.parse(JSON.stringify(e)) : null }); }
  function deshacerUltima() {
    var h = F.hist.pop(); if (!h) return;
    if (h.antes) F.entradas[h.id] = h.antes; else delete F.entradas[h.id];
    F.atras = true; F.corte = null; irPos(h.id);
  }
  var paso = function () { return F.i < F.pasos.length ? F.pasos[F.i] : null; };
  /* 2.10 · Precios de mercado: se piden una vez al abrir la foto (solo los códigos) y se proponen en cada posición. */
  _corteActual = F; F.mercado = {}; F.mercadoEstado = null;
  (function () {
    var conCod = S.posiciones.filter(function (p) { return p.active && p.mercado && p.mercado.s; });
    if (!puenteConf() || !conCod.length) return;
    F.mercadoEstado = "cargando";
    var alLlegar = function () {
      if (_corteActual !== F || $("#flujo").hidden || !$("#flujo").classList.contains("fm")) return;
      /* La que tienes en pantalla se queda en pantalla aunque ahora pueda llevarla Yahoo. */
      var r0 = filaActual(); if (r0 && cuentaYahoo(S, r0.pos)) F.mano[r0.pos.id] = true;
      if (!F.post) { F.corte = null; cargarFilas(); if (!paso() && !F.post) return pintarF(); }
      if ($("#flujo .ct-cuerpo")) { if (!document.querySelector('#flujo .ct-cuerpo input:focus') && cabeCorta() && !Array.prototype.some.call(document.querySelectorAll("#flujo .ct-cuerpo input"), function (i) { return i.value; })) pintarCorta(); return; }
      var r = filaActual();
      if (r && F.fase === "valor" && !F.buf && !F.entradas[r.pos.id]) prefijar();
      if (r && F.fase === "valor") pintarF();
    };
    preciosDe(conCod).then(function (m) {
      F.mercado = m; F.mercadoEstado = "ok"; guardarPreciosVivos(m);
      var n = Object.keys(m).filter(function (k) { return !m[k].error; }).length;
      if (n < conCod.length) avisar(n ? "Precios de mercado: " + n + " de " + conCod.length + ". Los demás, tecléalos" : "Hoy no hay precios de mercado: tecléalos como siempre");
      alLlegar();
    }, function (e) { F.mercadoEstado = "error"; F.mercadoError = e.message; avisar("Sin precios de mercado: " + e.message + ". Tecléalos como siempre"); alLlegar(); });
  })();
  /* El precio de mercado vale para esta posición si es de su moneda, tiene participaciones y es de cerca de la fecha de la foto. */
  function mercadoDe(r) {
    var x = F.mercado && F.mercado[r.pos.id]; if (!x || x.error) return null;
    var mon = monDe(r); x.otraMoneda = !!(x.m && x.m !== mon); x.viejo = x.f ? Math.abs(diasEntre(x.f, F.fecha)) : 0; return x;
  }
  function mercadoUsable(r) { var x = mercadoDe(r); return x && !x.otraMoneda && porUnidad(r) && x.viejo <= 10 ? x : null; }
  function textoBufMercado(x) { return centTexto(x.precio).replace(/\./g, ""); }
  function lineaMercado(r) {
    if (!r.pos.mercado || F.fase !== "valor") return "";
    var aviso = r.pos.cuenta === "mano" ? '<div class="fm-mercado">' + icono("editar", 14) + "<span>A mano: vale lo que teclees. " + fuentePrecio(r.pos) + " solo te propone el precio</span></div>" :
      cuentaYahoo(S, r.pos) && F.mercadoEstado !== "cargando" && !mercadoUsable(r) ? '<div class="fm-mercado aviso">' + icono("rayo", 14) + "<span>La lleva " + fuentePrecio(r.pos) + ", pero hoy " + (porUnidad(r) ? "no hay precio" : "faltan tus participaciones") + ": tecléalo tú esta vez</span></div>" : "";
    return aviso + lineaMercadoPrecio(r);
  }
  function lineaMercadoPrecio(r) {
    if (F.mercadoEstado === "cargando") return '<div class="fm-mercado" role="status">' + icono("rayo", 14) + "<span>Trayendo el precio de mercado…</span></div>";
    var x = mercadoDe(r), mon = monDe(r);
    if (!x) return F.mercadoEstado ? '<div class="fm-mercado">' + icono("rayo", 14) + "<span>Sin precio de mercado hoy. Tecléalo como siempre</span></div>" : "";
    if (x.otraMoneda) return '<div class="fm-mercado aviso">' + icono("aviso", 14) + "<span>El mercado da " + esc(textoPrecioMercado(x, mon)) + " (" + esc(x.m) + ") y esta posición está en " + esc(mon) + ". Revisa su código en la ficha</span></div>";
    if (!porUnidad(r)) return '<div class="fm-mercado">' + icono("rayo", 14) + "<span>Mercado: " + esc(dinero(x.precio, x.m || mon, 2)) + " por participación" + esc(x.f ? " (" + fechaCorta(x.f) + ")" : "") + ". Pon tus participaciones para usarlo</span></div>";
    var usado = F.buf === textoBufMercado(x);
    var viejo = x.viejo > 10 ? " · de hace " + x.viejo + " días" : "";
    return usado ? '<div class="fm-mercado ok" role="status">' + icono("rayo", 14) + "<span>Precio de mercado del " + esc(fechaCorta(x.f || F.fecha)) + " · " + fuentePrecio(r.pos) + ". Guárdalo o teclea otro</span></div>" :
      '<button type="button" class="chip fm-mercado-chip" data-f="chip:mercado">' + icono("rayo", 14) + 'Mercado <span class="num">' + esc(dinero(x.precio, mon, 2)) + "</span>" + esc(x.f ? " · " + fechaCorta(x.f) : "") + esc(viejo) + "</button>";
  }
  var filaActual = function () { var s = paso(); return s && s.t === "pos" ? s.r : null; };
  function porUnidad(r) { return r.unidades > 0 && !r.modoTotal; }
  function decimales() { return F.fase === "unidades" || F.fase === "fx" ? 6 : 2; }
  /* Lo tecleado, en céntimos de la moneda de la posición (con participaciones: precio × participaciones). */
  function tecleado(r) {
    if (!F.buf || !r) return null;
    var v = centBuf(F.buf); if (F.fase === "valor" && porUnidad(r)) v = Math.round(v * r.unidades); return v;
  }
  /* Fuera de lo normal: se compara con lo propuesto con tus movimientos, no con el valor anterior a secas. */
  function fueraDeUmbral(r, v) {
    var ref = r.natSugerido; if (v == null || !r.anterior || !(ref > 0)) return false;
    var q = v / ref; if (q >= 10 || q <= 0.1) return true;
    var u = umbral(); return Math.abs(v - ref) / ref > (r.parado ? u.parado : u.inv) / 100;
  }
  function conAviso(r) { var e = F.entradas[r.pos.id]; return !!e && !e.saltada && e.nat != null && fueraDeUmbral(r, e.nat); }
  function pctCambio(r, v) { var ref = r.natSugerido; return ref > 0 ? (v - ref) / ref * 100 : null; }
  function pctTxt(p) { return (p >= 0 ? "+" : "−") + Math.abs(p).toFixed(1).replace(".", ",") + " %"; }

  /* Cabecera: × · «Foto de noviembre · 3 de 9» con una barra segmentada · «Lista» */
  function cab() {
    var cur = filaActual(), n = -1;
    var segs = F.filas.map(function (r, k) {
      var e = F.entradas[r.pos.id], st = e && !e.saltada ? (conAviso(r) ? "aviso" : "hecha") : "pend";
      if (r === cur) { st = "actual"; n = k; }
      return '<i class="fm-s-' + st + '"></i>';
    }).join("");
    var titulo = (soloIds ? "Actualizar valor" : "Foto de " + mesDeFoto(F.fecha)) + (n >= 0 ? " · " + (n + 1) + " de " + F.filas.length : paso() && paso().t === "fx" ? " · cambio de hoy" : "");
    return '<div class="fm-cab"><button class="icobtn" data-f="salir" aria-label="Salir">' + icono("cerrar", 18) + "</button>" +
      '<div class="fm-tit"><b>' + esc(titulo) + '</b><div class="fm-segs" aria-hidden="true">' + segs + "</div></div>" +
      (soloIds || F.post ? '<span class="fm-hueco"></span>' : '<button type="button" class="fm-lista" data-f="lista">Lista</button>') + "</div>";
  }
  function teclado() {
    return tecladoSumas(F.fase === "fx");
  }
  function figura(sufijo) {
    return cifraTecleada(F.buf, sufijo);
  }
  function sufijoActual(r) {
    if (F.fase === "unidades") return "part.";
    if (F.fase === "fx") return paso().m;
    var mon = F.fase === "aportado" ? base() : monDe(r);
    return (MONEDAS[mon] || {}).simbolo || mon;
  }
  /* Botón principal: dice lo que va a pasar [M3] */
  function textoPrincipal(r) {
    if (F.fase === "fx") { var m = paso().m, ult = cambioActual(S, m); return F.buf ? "Usar " + F.buf + " ›" : ult ? "Igual que el último ›" : "Pon el cambio"; }
    if (F.fase === "unidades") return F.buf ? "Usar estas ›" : "Dejarlas ›";
    if (F.fase === "aportado") return F.buf ? "Guardar " + eur(aCent(F.buf)) + " ›" : "Lo mismo que vale ›";
    if (F.buf) return "Guardar " + dinero(tecleado(r), monDe(r), 0) + " ›";
    if (r.anterior) return r.natSugerido !== natDe(r.anterior) ? "Con tus movimientos ›" : "Igual que antes ›";
    return r.inv > 0 ? "Lo que entró ›" : "No la tengo aún ›";
  }
  function difTxt(r) {
    var v = tecleado(r); if (v == null || !r.anterior || F.fase !== "valor") return "";
    var d = v - r.natSugerido, p = pctCambio(r, v), prev = cortePrevioA(S, F.fecha), mon = monDe(r);
    var conMovs = r.natSugerido !== natDe(r.anterior);
    return con(d, mon) + (p != null ? " · " + pctTxt(p) : "") + (conMovs ? " frente a lo esperado con tus movimientos" : prev ? " frente al " + fechaCorta(prev.date) : "");
  }
  function avisoTxt(r) {
    var v = tecleado(r); if (F.fase !== "valor" || !fueraDeUmbral(r, v)) return "";
    var t = ((tipoDe(S, r.pos) || {}).nombre || "posición").toLowerCase();
    var s = sospechaTecleada(r);
    return '<div class="fm-aviso" role="status">' + icono("aviso", 18) + "<span>" + (s ? esc(s.titulo) + " Míralo antes de seguir." : "Es mucho para un mes en " + esc(t) + ". ¿Falta una cifra? Si es correcto, sigue sin más.") + "</span></div>";
  }
  /* Participaciones [4.3]: la cuenta no se enseña hasta que hay cifra; con cifra, en dos líneas. */
  /* 2.15 · Lo tecleado frente a lo esperado: un cero de más o la coma movida se preguntan antes de seguir. */
  function sospechaTecleada(r) {
    if (!F.buf) return null;
    var mon = monDe(r), s = null, v;
    if (F.fase === "valor") {
      v = tecleado(r); var ref = r.anterior || r.inv > 0 ? r.natSugerido : null;
      s = sospechaCifra(v, ref, 50000);
      if (s) s.detalle = r.pos.name + (porUnidad(r) ? ": con ese precio valdría " : ": pones ") + dinero(v, mon, 2) + " y lo esperado era " + dinero(ref, mon, 2) + ".";
    } else if (F.fase === "unidades" && r.unidades > 0) {
      v = parseUnidades(F.buf); s = v > 0 ? sospechaCifra(v * 1e6, r.unidades * 1e6, 1) : null;
      if (s) s.detalle = r.pos.name + ": pones " + numTexto(v) + " participaciones y tenías " + numTexto(r.unidades) + ".";
    } else if (F.fase === "aportado") {
      var en = F.entradas[r.pos.id], vale = en && en.nat != null ? aBase(en.nat, en.rate || 1) : null;
      v = aCent(F.buf); s = sospechaCifra(v, vale, 50000);
      if (s) s.detalle = "Como aportado pones " + dinero(v, base(), 2) + " y vale hoy " + dinero(vale, base(), 2) + ".";
    }
    if (s) s.clave = r.pos.id + "|" + F.fase + "|" + F.buf;
    return s;
  }
  function cuentaUds(r) {
    if (F.fase !== "valor" || !F.buf) return "";
    var mon = monDe(r), v = aCent(F.buf), lineas = [];
    if (porUnidad(r)) { var tot = Math.round(v * r.unidades); lineas.push(numTexto(r.unidades) + " participaciones × " + dinero(v, mon, 2) + " = " + dinero(tot, mon, 2)); v = tot; }
    if (mon !== base()) { var rate = F.fx[mon] || cambioActual(S, mon); if (rate) lineas.push("= " + eur(aBase(v, rate), 2) + " al " + numTexto(rate)); }
    return lineas.map(function (l) { return "<div>" + esc(l) + "</div>"; }).join("");
  }
  function pantallaPos() {
    var r = filaActual(), p = r.pos, mon = monDe(r), prov = porId(S.proveedores, p.providerId), t = tipoDe(S, p);
    var aport = F.fase === "aportado", fUds = F.fase === "unidades", conUnidades = !aport && !fUds && porUnidad(r);
    var antNat = natDe(r.anterior), conMovs = !!r.anterior && r.natSugerido !== antNat, conEntradas = !r.anterior && r.inv > 0;
    var grupo = "";
    if (esPractica(S, p)) grupo = "De práctica";
    else if (prov) { var g = F.filas.filter(function (x) { return x.pos.providerId === p.providerId && !esPractica(S, x.pos); }); if (g.length > 1) grupo = prov.nombre + " · " + (g.indexOf(r) + 1) + " de " + g.length; }
    var etiqueta = fUds ? "¿Cuántas participaciones tienes?" : aport ? "¿Cuánto has puesto en total" + (mon !== base() ? ", en " + base() : "") + "?" : conUnidades ? "Precio por participación hoy" : "¿Cuánto vale hoy?";
    var lineaUds = conUnidades ? '<div class="anterior uds">' + (r.unidadesCambio && r.unidadesAntes != null ?
        'Participaciones: <span class="num">' + numTexto(r.unidadesAntes) + " " + (r.unidadesCambio > 0 ? "+ " : "− ") + numTexto(Math.abs(r.unidadesCambio)) + " = " + numTexto(r.unidades) + "</span> <small>" + (r.unidadesEstimadas ? "≈ estimadas: algún movimiento no tenía participaciones. Corrígelas con lo que dice tu banco" : "por tus movimientos") + "</small>" :
        'Participaciones: <span class="num">' + numTexto(r.unidades) + "</span>") + ' · <button type="button" class="textlink" data-f="uds">Corregir</button></div>' :
      (!aport && !fUds && r.unidades > 0 ? '<div class="anterior uds">Participaciones: <span class="num">' + numTexto(r.unidades) + '</span> · <button type="button" class="textlink" data-f="modoTotal">Escribir el precio</button></div>' : "");
    var ref = "";
    if (aport) ref = '<div class="anterior">Lo que pagaste o metiste, sumado. Vale hoy <span class="num">' + dinero(F.entradas[p.id].nat, mon, 2) + "</span></div>";
    else if (fUds) ref = '<div class="anterior">Las que te dice tu banco o bróker hoy</div>';
    else if (!r.anterior) ref = '<div class="anterior">' + (conEntradas ? "Primera vez que la apuntas. Le han entrado <span class=\"num\">" + dinero(r.natSugerido, mon, 2) + "</span>" : "Primera vez que la apuntas") + "</div>";
    /* Chips de referencia: rellenan la cifra al tocarlos */
    var chips = "";
    if (!aport && !fUds && r.anterior) {
      if (conUnidades) { if (r.anterior.unitPrice) chips = '<button type="button" class="chip" data-f="chip:precio">Antes <span class="num">' + dinero(r.anterior.unitPrice, mon, 2) + "</span> / part.</button>"; }
      else chips = '<button type="button" class="chip" data-f="chip:antes">Antes <span class="num">' + dinero(antNat, mon, 2) + "</span></button>" +
        (conMovs ? '<button type="button" class="chip" data-f="chip:mov">Con tus movimientos <span class="num">' + dinero(r.natSugerido, mon, 2) + "</span></button>" : "");
    }
    var primero = F.i === 0 && F.fase === "valor";
    var abajo = '<div class="fm-acciones"><button type="button" class="fm-atras" data-f="atras" aria-label="Anterior"' + (primero ? " disabled" : "") + ">" + icono("atras", 20) + "</button>" +
      (!aport && !fUds ? '<button type="button" class="btn" data-f="saltar">Saltar</button>' : '<span></span>') +
      '<button type="button" class="btn prim" data-f="sig" id="fmPrim">' + textoPrincipal(r) + "</button></div>";
    var primeraPos = -1; F.pasos.some(function (x, k) { if (x.t === "pos") { primeraPos = k; return true; } return false; });
    return cab() + '<div class="fm-cuerpo"><div class="paso fm-pos' + (F.atras ? " atras" : "") + '">' +
      (F.i === primeraPos && F.fase === "valor" ? preparadaHTML(F.autos, F.filas.length) : "") +
      (grupo ? '<div class="fm-grupo">' + esc(grupo) + "</div>" : "") +
      '<div class="fm-id">' + identidadPos(p).replace("width:40px;height:40px", "width:48px;height:48px").replace(/width="40" height="40"/, 'width="48" height="48"') +
      '<div><h3>' + esc(p.name) + '</h3><div class="donde">' + esc([t && t.nombre, prov && prov.nombre].filter(Boolean).join(" · ") || (mon !== base() ? "en " + mon : "")) + "</div></div></div>" +
      '<div class="k fm-et">' + etiqueta + "</div>" +
      '<div class="pantalla-num fm-num" id="pantalla" title="Mantén pulsado para pegar">' + figura(sufijoActual(r)) + "</div>" +
      '<div class="fm-dif" id="fmDif">' + esc(difTxt(r)) + "</div>" +
      '<div class="fm-cuenta" id="conv">' + cuentaUds(r) + "</div>" +
      '<div id="fmAviso">' + avisoTxt(r) + "</div>" + ref + lineaUds + '<div id="fmMercado">' + lineaMercado(r) + "</div>" +
      (chips ? '<div class="fm-chips">' + chips + "</div>" : "") + (!aport && !fUds && !esPractica(S, p) ? lineaEventos(r) : "") +
      (F.hist.length && !aport && !fUds ? '<button type="button" class="textlink fm-deshacer" data-f="deshacer">' + icono("atras", 14) + "Deshacer la última cifra</button>" : "") + "</div></div>" +
      '<div class="fm-pie">' + teclado() + abajo + "</div>";
  }
  /* 2.7 · «¿Ha pasado algo?»: lo que entró o salió de esta posición desde la foto anterior, y el botón para apuntar más */
  function eventosDe(posId) {
    var prev = cortePrevioA(S, F.fecha), desde = prev ? prev.date : "";
    var movs = S.movimientos.filter(function (m) { return m.date > desde && m.date <= F.fecha && (m.posId === posId || m.counterId === posId); });
    var ings = (S.ingresos || []).filter(function (i) { return i.posId === posId && i.date > desde && i.date <= F.fecha; });
    return { movs: movs, ings: ings, desde: desde };
  }
  function lineaEventos(r) {
    var ev = eventosDe(r.pos.id), n = ev.movs.length + ev.ings.length;
    var resumen = ev.movs.map(function (m) {
      var entra = m.posId === r.pos.id ? !(m.kind === "sell" || m.kind === "out") : (m.kind === "sell" || m.kind === "out");
      return (entra ? "+" : "−") + eur(m.amount) + " " + MOV[m.kind].corto.toLowerCase();
    }).concat(ev.ings.map(function (i) { return "+" + eur(i.net) + " " + (r.parado ? "intereses" : "dividendo"); }));
    return '<button type="button" class="fm-evento" data-f="evento">' + icono("rayo", 16) + '<span class="txt"><strong>¿Ha pasado algo?</strong><small>' +
      (n ? esc("Ya apuntado: " + resumen.slice(0, 2).join(" · ") + (n > 2 ? " · y " + (n - 2) + " más" : "")) : r.parado ? "Metiste o sacaste dinero, o cobraste intereses" : "Compraste, vendiste, metiste o sacaste dinero, o cobraste un dividendo") +
      "</small></span>" + icono("adelante", 16) + "</button>";
  }
  function hojaEvento(r) {
    var p = r.pos, inv = !r.parado, ev = eventosDe(p.id);
    var cuentas = S.posiciones.filter(function (q) { return q.active && esParado(S, q) && !q.practica && q.id !== p.id; });
    var op = function (id, ic, t, s) { return '<button type="button" class="fila" data-h="ev:' + id + '">' + insignia(ic, "circulo", 0, 36) + '<span class="txt"><strong>' + t + "</strong><small>" + s + "</small></span>" + icono("adelante", 16) + "</button>"; };
    var lista = op("entro", "entro", inv ? "Metí dinero nuevo" : "Me entró dinero", "De fuera · tu aportado sube") +
      (inv && cuentas.length ? op("compre", "comprar", "Compré desde una cuenta", "Tu aportado no cambia") : "") +
      (inv && cuentas.length ? op("vendi", "vender", "Vendí", "A una cuenta · con su ganancia") : "") +
      op("salio", "salio", "Saqué dinero", "Fuera de tus cosas · tu aportado baja") +
      op("ingreso", "ingreso", inv ? "Cobré un dividendo" : "Cobré intereses", "Rendimiento del ahorro · Hacienda");
    var ya = ev.movs.length + ev.ings.length ? '<div class="k" style="margin:16px 2px 8px">Ya apuntado desde la foto anterior</div><div class="panel lista">' +
      ev.movs.map(function (m) { return '<div class="fila"><span class="txt"><strong>' + esc(MOV[m.kind].corto) + '</strong><small>' + esc(fechaCorta(m.date)) + "</small></span><span class=\"der num\">" + eur(m.amount, 2) + "</span></div>"; }).join("") +
      ev.ings.map(function (i) { return '<div class="fila"><span class="txt"><strong>' + (r.parado ? "Intereses" : "Dividendo") + '</strong><small>' + esc(fechaCorta(i.date)) + "</small></span><span class=\"der num\">" + eur(i.net, 2) + "</span></div>"; }).join("") + "</div>" : "";
    abrirHoja(p.name, '<p class="flujo-sub" style="margin-top:0">Además de subir o bajar, ¿qué pasó desde la foto anterior?</p><div class="panel lista">' + lista + "</div>" + ya +
      '<p class="tiny" style="margin:12px 2px 0">Se apunta como un movimiento de verdad, con fecha del día de la foto (se puede cambiar). Al volver, la foto ya lo tiene en cuenta.</p>', {
      alAccion: function (a) {
        if (a.indexOf("ev:") !== 0) return;
        var k = a.slice(3), prev = cortePrevioA(S, F.fecha);
        var base0 = { fecha: F.fecha, fechaMax: F.fecha, fechaMin: prev ? prev.date : null, volver: volverDeEvento };
        cerrarHoja();
        if (k === "entro") return flujoMovimiento("in", Object.assign(base0, { verbo: "entro", hacia: p.id }));
        if (k === "salio") return flujoMovimiento("out", Object.assign(base0, { verbo: "salio", desde: p.id }));
        if (k === "compre") return flujoMovimiento(null, Object.assign(base0, { verbo: "movi", hacia: p.id, desde: (cuentas[0] || {}).id }));
        if (k === "vendi") return flujoMovimiento(null, Object.assign(base0, { verbo: "movi", desde: p.id, hacia: (cuentas[0] || {}).id }));
        if (k === "ingreso") {
          var fu = (S.fuentes || []).filter(function (f) { return f.ahorro; })[0] || (S.fuentes || [])[0];
          return setTimeout(function () { hojaIngreso(null, { date: F.fecha, sourceId: fu ? fu.id : null, posId: p.id, net: null, gross: null, ret: null, currency: p.currency || base(), note: "" }, function () { volverDeEvento(true); }); }, 280);
        }
      }
    });
  }
  /* Vuelta a la foto: se recalcula lo propuesto con lo nuevo y se sigue en la misma posición */
  function volverDeEvento(guardado) {
    if (guardado) { F.corte = null; cargarFilas(); var r = filaActual(); if (r && F.entradas[r.pos.id] && !F.buf) delete F.entradas[r.pos.id]; }
    F.fase = "valor"; pintarF(); document.onkeydown = teclasCorte; montarGestosCorte();
  }
  function pantallaFx() {
    var m = paso().m, ult = S.settings.fx[m];
    return cab() + '<div class="fm-cuerpo"><div class="paso fm-pos' + (F.atras ? " atras" : "") + '">' +
      '<div class="fm-id">' + insignia("moneda", "circulo", 7, 48) + '<div><h3>Cambio de hoy</h3><div class="donde">Para las posiciones en ' + esc(m) + "</div></div></div>" +
      '<div class="k fm-et">1 ' + esc(base()) + " = ? " + esc(m) + "</div>" +
      '<div class="pantalla-num fm-num" id="pantalla">' + figura(m) + "</div>" +
      '<div class="fm-dif">' + (ult ? "Último: " + esc(numTexto(ult.rate)) + " · " + esc(fecha(ult.date)) : "Aún no tienes ningún cambio guardado") + "</div>" +
      '<div class="fm-chips"><button type="button" class="chip" data-f="sugerirFx">' + icono("globo", 16) + "Sugerir el de hoy</button></div></div></div>" +
      '<div class="fm-pie">' + teclado() + '<div class="fm-acciones"><button type="button" class="fm-atras" data-f="atras" aria-label="Anterior"' + (F.i === 0 ? " disabled" : "") + ">" + icono("atras", 20) + '</button><span></span>' +
      '<button type="button" class="btn prim" data-f="sig" id="fmPrim">' + textoPrincipal(null) + "</button></div></div>";
  }
  function calcular() {
    var corte = construirCorte(S, F.fecha, F.entradas, { fxForzado: F.fx });
    var antes = cortePrevioA(S, F.fecha), tA = totales(S, antes), tN = totales(S, corte);
    var tuyo = antes ? cambioEntre(S, antes, corte).tuyo : tN.inv, divisa = 0;
    F.filas.forEach(function (r) {
      var mon = r.pos.currency; if (!mon || mon === base() || !r.anterior || !r.anterior.rate) return;
      var rN = corte.v[r.pos.id] && corte.v[r.pos.id].rate;
      if (rN) divisa += aBase(natDe(r.anterior), rN) - aBase(natDe(r.anterior), r.anterior.rate);
    });
    var max = cortesOrdenados(S).reduce(function (a, c) { return Math.max(a, totales(S, c).val); }, 0);
    F.corte = corte;
    return { corte: corte, antes: antes, tA: tA, tN: tN, tuyo: tuyo, divisa: divisa, mercado: (tN.val - tA.val) - tuyo - divisa, maximo: !!antes && max > 0 && tN.val > max };
  }
  /* Efecto en objetivos (mejora aprobada): se simula la foto sobre el estado actual. */
  function efecto(corte) {
    var objs = S.objetivos.filter(function (o) { return o.clase === "dinero" && !o.logrado && !o.pausa; }), a = {}, cambios = [], rr = 0;
    objs.forEach(function (o) { a[o.id] = progresoObjetivo(S, o).pct; });
    S.cortes.push(corte);
    try { objs.forEach(function (o) { var d = progresoObjetivo(S, o).pct; if (Math.round(d) !== Math.round(a[o.id])) cambios.push(esc(tituloVisible(o.titulo)) + ' <span class="num">' + Math.round(a[o.id]) + " % → " + Math.round(d) + " %</span>"); }); rr = racha(S); }
    finally { S.cortes.pop(); }
    var partes = cambios.slice(0, 2); if (rr >= 2) partes.push("racha de " + rr + " meses");
    return partes.length ? "Al guardar: " + partes.join(" · ") : "";
  }
  function partesHtml(x) {
    return '<div class="fm-partes"><div><span class="k"><i class="pt-tuyo"></i>Tuyo</span><b class="num ' + sgn(x.tuyo) + '">' + eurS(x.tuyo) + "</b></div>" +
      '<div><span class="k"><i class="pt-mercado"></i>Mercado</span><b class="num ' + sgn(x.mercado) + '">' + eurS(x.mercado) + "</b></div>" +
      '<div><span class="k"><i class="pt-divisa"></i>Divisa</span><b class="num ' + sgn(x.divisa) + '">' + eurS(x.divisa) + "</b></div></div>";
  }
  function cierre() {
    var x = calcular(); F.res = x;
    var fm = fechaCorta(F.fecha).toUpperCase(), revisa = [];
    F.filas.forEach(function (r) {
      var e = F.entradas[r.pos.id], mon = monDe(r);
      if (conAviso(r)) {
        var mesAnt = x.antes ? MESES_L[fechaDe(x.antes.date).getMonth()] : "la foto anterior";
        revisa.push('<div class="fm-rev"><div><b>' + esc(r.pos.name) + ' · <span class="num">' + pctTxt(pctCambio(r, e.nat)) + "</span></b><small>Has escrito " + dinero(e.nat, mon, 0) + "; en " + esc(mesAnt) + " valía " + dinero(natDe(r.anterior), mon, 0) + ". ¿Una errata?</small></div>" +
          '<button type="button" class="btn" data-f="ir:' + r.pos.id + '">Corregir</button></div>');
      } else if ((!e || e.saltada) && r.anterior) {
        revisa.push('<div class="fm-rev"><div><b>' + esc(r.pos.name) + "</b><small>Se queda con " + dinero(natDe(r.anterior), mon, 0) + " del " + fechaCorta(x.antes ? x.antes.date : F.fecha) + ", marcada «sin actualizar»</small></div>" +
          '<button type="button" class="btn" data-f="ir:' + r.pos.id + '">Apuntar</button></div>');
      }
    });
    var ef = efecto(x.corte);
    var autos = F.autos.length ? '<div class="k fm-rev-t">Automáticas · ' + fuentesPrecio(F.autos.map(function (z) { return z.r.pos; })) + " · " + F.autos.length + '</div><div class="fm-revs fm-autos">' + F.autos.map(function (z) {
      var mon = monDe(z.r);
      return '<div class="fm-rev"><div><b>' + esc(z.r.pos.name) + ' · <span class="num">' + dinero(z.a.nat, mon, 2) + "</span></b><small>" + esc(numTexto(z.a.units) + " × " + precioTxt(z.a.unitPrice, mon) + (z.a.f ? " · precio del " + fechaCorta(z.a.f) : "")) + "</small></div>" +
        '<button type="button" class="btn" data-f="mano:' + z.r.pos.id + '">A mano</button></div>';
    }).join("") + '</div><p class="tiny fm-nota">Se ajustan solas con su último precio. «A mano» te deja teclear esta vez.</p>' : "";
    return cab() + '<div class="fm-cuerpo arriba"><div class="paso cierre fm-cierre">' +
      '<div class="k">' + (soloIds ? "Actualizar valor" : "Foto de " + mesDeFoto(F.fecha)) + " · " + esc(fm) + "</div>" +
      '<div class="cifra-grande" id="cifraCierre">' + cifraPartida(x.tN.val) + "</div>" +
      (x.antes ? '<div class="frase quiet"><b class="num ' + sgn(x.tN.val - x.tA.val) + '">' + eurS(x.tN.val - x.tA.val) + "</b> desde la foto del " + fechaCorta(x.antes.date) + "</div>" + partesHtml(x)
        : '<p class="flujo-sub" style="margin-top:12px">Tu primera foto. Aportado: ' + eur(x.tN.inv) + ". A partir de la próxima verás cuánto cambia y por qué.</p>") +
      (x.maximo ? '<p><span class="etiqueta neutra">Máximo histórico</span></p>' : "") +
      (revisa.length ? '<div class="k fm-rev-t">Revisa antes de guardar · ' + revisa.length + '</div><div class="fm-revs">' + revisa.join("") + "</div>" +
        '<p class="tiny fm-nota">Si todo es correcto, guarda: ese cambio contará como mercado.</p>' : "") +
      autos + (ef ? '<p class="fm-efecto">' + ef + "</p>" : "") +
      '<button class="btn prim ancho hap-exito" data-f="guardar">' + icono("check", 18) + "Guardar la foto</button>" +
      (F.filas.length ? '<button class="btn ancho" data-f="revisar" style="margin-top:10px">Revisar una a una</button>' : "") + "</div></div>";
  }
  /* 2.15 · Resumen del mes: el objetivo que más se ha acercado (o, si ninguno, el que va más adelantado). */
  function metaDelMes(metas) {
    metas.forEach(function (m) { m.b = progresoObjetivo(S, m.o); m.d = m.b.actual - m.a.actual; });
    metas.sort(function (a, b) { return (b.d > 0 ? b.d : 0) - (a.d > 0 ? a.d : 0) || b.b.pct - a.b.pct; });
    return metas[0] || null;
  }
  function frasePartes(x) {
    var total = x.tN.val - x.tA.val;
    if (total >= 0) {
      if (x.mercado > 0 && x.mercado > x.tuyo) return "Este mes el mercado ha puesto más que tú.";
      if (x.mercado < 0) return "Lo que has puesto ha compensado lo que se ha llevado el mercado.";
      return x.tuyo > 0 ? "La mayor parte la has puesto tú." : "Sin grandes cambios.";
    }
    if (x.mercado < 0 && x.mercado <= x.tuyo) return "La bajada viene sobre todo del mercado.";
    return x.tuyo < 0 ? "La bajada es sobre todo dinero que ha salido." : "La bajada viene de la divisa.";
  }
  function resumenMes(x, rr) {
    var total = x.tN.val - x.tA.val, pct = x.tA.val > 0 ? total / x.tA.val * 100 : null;
    var filas = [["Tuyo", "tuyo", x.tuyo], ["Mercado", "mercado", x.mercado], ["Divisa", "divisa", x.divisa]].filter(function (f) { return f[1] !== "divisa" || f[2]; });
    var mayor = Math.max.apply(null, filas.map(function (f) { return Math.abs(f[2]); }).concat([1]));
    var h = '<div class="rs-tarjeta" style="--i:0"><div class="k">' + (total >= 0 ? "Cuánto has subido" : "Cuánto has bajado") + "</div>" +
      '<div class="cifra-grande" id="cifraPost" data-de="' + x.tA.val + '" data-a="' + x.tN.val + '">' + cifraPartida(x.tN.val) + "</div>" +
      '<p><b class="num ' + sgn(total) + '">' + eurS(total) + "</b>" + (pct != null ? ' <span class="num">(' + pctTxt(pct) + ")</span>" : "") + " desde la foto del " + fechaCorta(x.antes.date) + "</p></div>";
    h += '<div class="rs-tarjeta" style="--i:1"><div class="k">Lo tuyo y el mercado</div>' + filas.map(function (f) {
      return '<div class="rs-fila"><span><i class="pt-' + f[1] + '"></i>' + f[0] + '</span><span class="rs-pista"><i class="rs-' + f[1] + '" style="width:' + Math.max(f[2] ? 3 : 0, Math.round(Math.abs(f[2]) / mayor * 100)) + '%"></i></span><b class="num ' + sgn(f[2]) + '">' + eurS(f[2]) + "</b></div>";
    }).join("") + '<p class="rs-frase">' + frasePartes(x) + "</p></div>";
    var m = F.meta;
    if (m && m.b.meta) {
      var a = Math.round(m.a.pct), b = Math.round(m.b.pct), color = colorObj(m.o);
      h += '<div class="rs-tarjeta" style="--i:2"><div class="k">Tu objetivo</div><div class="rs-meta-t">' + esc((m.o.emoji ? m.o.emoji + " " : "") + tituloVisible(m.o.titulo)) + "</div>" +
        '<p>' + (m.d > 0 ? '<b class="num pos">' + eur(m.d) + "</b> más cerca" : m.d < 0 ? '<b class="num neg">' + eur(-m.d) + "</b> más lejos que con la foto anterior" : "Igual de cerca que antes") + "</p>" +
        '<div class="rs-meta" role="img" aria-label="De ' + a + " a " + b + ' por ciento"><i style="--de:' + Math.min(m.a.pct, 100).toFixed(1) + "%;--a:" + Math.min(m.b.pct, 100).toFixed(1) + "%;background:" + color + '"></i></div>' +
        '<p class="tiny"><span class="num">' + a + " % → " + b + " %</span>" + (m.b.falta > 0 ? " · faltan " + eur(m.b.falta) : " · ¡conseguido!") + "</p></div>";
    }
    return cab() + '<div class="fm-cuerpo arriba"><div class="paso fm-post rs">' +
      '<h2 class="flujo-titulo">Resumen de ' + mesDeFoto(F.fecha) + "</h2>" + h +
      (rr >= 2 ? '<div class="fm-racha">' + icono("racha", 20) + '<span><b class="num">' + rr + "</b> meses seguidos con tu foto</span></div>" : "") +
      (x.maximo ? '<p><span class="etiqueta neutra">Máximo histórico</span></p>' : "") +
      '<button class="btn prim ancho" data-f="seguir" style="margin-top:16px">Seguir</button></div></div>';
  }
  /* Después de guardar: tres tiempos [M5] */
  function celebracion() {
    var x = F.res, rr = racha(S);
    if (x.antes && !soloIds) return resumenMes(x, rr);
    return cab() + '<div class="fm-cuerpo"><div class="paso cierre fm-post">' +
      '<div class="fm-hecho">' + icono("check", 30) + "</div>" +
      '<h2 class="flujo-titulo">Foto de ' + mesDeFoto(F.fecha) + " guardada</h2>" +
      '<div class="cifra-grande" id="cifraPost" data-de="' + x.tA.val + '" data-a="' + x.tN.val + '">' + cifraPartida(x.tN.val) + "</div>" +
      (x.antes ? partesHtml(x) : "") +
      (rr >= 2 ? '<div class="fm-racha">' + icono("racha", 20) + '<span><b class="num">' + rr + "</b> meses seguidos con tu foto</span></div>" : "") +
      (x.maximo ? '<p><span class="etiqueta neutra">Máximo histórico</span></p>' : "") +
      '<button class="btn prim ancho" data-f="seguir" style="margin-top:20px">Seguir</button></div></div>';
  }
  function avancePendiente() {
    var vida = S.objetivos.filter(function (o) { return o.clase === "vida" && !o.logrado && !o.pausa && (!o.repite || o.repite === "mes"); }).slice(0, 3);
    var mano = S.objetivos.filter(function (o) { return o.clase !== "vida" && !o.logrado && !o.pausa && usoObjetivo(o) === "manual"; });
    return { vida: vida, mano: mano, hay: vida.length || mano.length || (F.logros || []).length };
  }
  function avance() {
    var a = avancePendiente(), h = "";
    if ((F.logros || []).length) h += '<button type="button" class="nota logro-nota" data-f="logro">🌟 <b>' + esc(F.logros[0].titulo) + "</b> ya está logrado. Celebrarlo</button>";
    if (a.vida.length) h += '<div class="panel lista">' + a.vida.map(function (o) {
      var st = F.vida[o.id];
      return '<div class="fila"><span class="emo-fila">' + esc(o.emoji || "🌱") + '</span><span class="txt"><strong>' + esc(tituloVisible(o.titulo)) + "</strong><small>" + esc(textosObjetivo(o).sub) + "</small></span>" +
        (st ? '<span class="tiny">' + (st === "si" ? "✓ en su bitácora" : "este mes no") + "</span>" : '<span class="botones"><button type="button" class="chip" data-f="vida:si:' + o.id + '">Sí</button><button type="button" class="chip" data-f="vida:no:' + o.id + '">Este mes no</button></span>') + "</div>";
    }).join("") + "</div>";
    if (a.mano.length) h += a.mano.map(function (o) {
      var hecho = F.llevo[o.id];
      return '<div class="fm-llevo"><div class="txt"><strong>¿Cuánto llevas en ' + esc(tituloVisible(o.titulo)) + "?</strong><small>Ahora: " + eur(llevaManual(o)) + "</small></div>" +
        (hecho ? '<span class="tiny">' + (hecho === "igual" ? "✓ igual" : "✓ " + eur(hecho)) + "</span>" :
          '<input type="text" inputmode="decimal" name="llevo_' + o.id + '" placeholder="' + esc(centTexto(llevaManual(o))) + '" aria-label="Lo que llevas en ' + esc(tituloVisible(o.titulo)) + '"><button type="button" class="chip" data-f="llevoIgual:' + o.id + '">Igual</button>') + "</div>";
    }).join("");
    return cab() + '<div class="fm-cuerpo arriba"><div class="paso fm-post">' +
      '<h2 class="flujo-titulo">¿Avanzaste este mes?</h2><p class="tiny" style="margin:0 2px 14px">Un toque por objetivo. «Este mes no» no cuenta en contra.</p>' + h +
      '<button class="btn prim ancho" data-f="seguirAvance" style="margin-top:18px">Seguir</button><button class="btn ancho" data-f="saltarAvance" style="margin-top:10px">Saltar</button></div></div>';
  }
  function copiaPaso() {
    var prox = proximoRecordatorio();
    return cab() + '<div class="fm-cuerpo"><div class="paso cierre fm-post">' +
      '<div class="fm-hecho">' + icono("compartir", 28) + "</div>" +
      '<h2 class="flujo-titulo">Guarda la copia ligera</h2><p class="flujo-sub">Pesa poco y protege tus datos si pierdes el móvil.</p>' +
      '<button class="btn prim ancho" data-f="copia">' + icono("compartir", 18) + "Guarda la copia ligera</button>" +
      '<button class="btn ancho" data-f="salir" style="margin-top:10px">Ahora no</button>' +
      (prox ? '<p class="tiny" style="margin-top:16px">Próximo: ' + esc(prox) + "</p>" : '<button type="button" class="textlink" data-f="recordatorio" style="margin-top:16px">Poner un recordatorio mensual</button>') + "</div></div>";
  }
  function pintarF() {
    var html = F.post === "celebra" ? celebracion() : F.post === "avance" ? avance() : F.post === "copia" ? copiaPaso() :
      !paso() ? cierre() : paso().t === "fx" ? pantallaFx() : pantallaPos();
    abrirFlujo(html, { alAccion: accion, alCambiar: function () {} });
    $("#flujo").classList.toggle("fm", true);
    guardarBorrador();
    F.atras = false;
    if (!paso() && !F.post) { var c = $("#cifraCierre"); if (c) c.classList.add("destello"); }
    if (F.post === "celebra") contarPost();
  }
  function contarPost() {
    var el = $("#cifraPost"); if (!el) return;
    var de = Number(el.dataset.de), a = Number(el.dataset.a);
    if (de === a || S.settings.reducirMovimiento || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var t0 = performance.now(), D = 700;
    (function pasoC(ahora) { var k = Math.min(1, (ahora - t0) / D), e = 1 - Math.pow(1 - k, 3); if (!document.body.contains(el)) return; el.innerHTML = cifraPartida(Math.round(de + (a - de) * e)); if (k < 1) requestAnimationFrame(pasoC); else el.classList.add("destello"); })(t0);
  }
  function refrescar() {
    var r = filaActual(), pa = $("#pantalla"); if (!pa) return;
    pa.innerHTML = figura(F.fase === "fx" ? paso().m : sufijoActual(r));
    var pr = $("#fmPrim"); if (pr) pr.textContent = textoPrincipal(r);
    if (F.fase === "fx" || !r) return;
    var d = $("#fmDif"); if (d) d.textContent = difTxt(r);
    var c = $("#conv"); if (c) c.innerHTML = cuentaUds(r);
    var av = $("#fmAviso"); if (av) av.innerHTML = avisoTxt(r);
    var mk = $("#fmMercado"); if (mk) mk.innerHTML = lineaMercado(r);
  }
  function prefijar() {
    var s = paso(); F.buf = "";
    if (!s) return;
    if (s.t === "fx") { F.fase = "fx"; if (F.fxOk[s.m]) F.buf = numTexto(F.fx[s.m]).replace(/\./g, ""); return; }
    if (F.fase === "fx") F.fase = "valor";
    var r = s.r, e = F.entradas[r.pos.id];
    if (F.fase === "aportado") F.buf = e && e.inv != null ? centTexto(e.inv).replace(/\./g, "") : "";
    else if (e && !e.saltada && e.nat != null) F.buf = porUnidad(r) && e.unitPrice != null ? centTexto(e.unitPrice).replace(/\./g, "") : centTexto(e.nat).replace(/\./g, "");
    else if (!e && F.fase === "valor") { var xm = mercadoUsable(r); if (xm) F.buf = textoBufMercado(xm); }
  }
  function guardarActual(nat) {
    var r = filaActual(), mon = monDe(r);
    var e = { nat: nat, rate: mon !== base() ? (F.fx[mon] || cambioActual(S, mon)) : undefined };
    if (porUnidad(r) && F.fase === "valor" && F.buf) { e.unitPrice = centBuf(F.buf); e.units = r.unidades; e.nat = Math.round(e.unitPrice * r.unidades); }
    F.entradas[r.pos.id] = Object.assign(F.entradas[r.pos.id] || {}, e, { saltada: false });
  }
  function siguiente() { F.fase = "valor"; F.i++; prefijar(); pintarF(); }
  function avanzar() {
    var r = filaActual();
    if (F.fase === "valor" && !r.anterior && !r.parado && !F.entradas[r.pos.id].saltada) { F.fase = "aportado"; prefijar(); return pintarF(); }
    siguiente();
  }
  function irPos(posId) {
    var j = -1; F.pasos.forEach(function (s, k) { if (j < 0 && s.t === "pos" && s.r.pos.id === posId) j = k; });
    if (j < 0) return; F.i = j; F.fase = "valor"; F.post = null; prefijar(); pintarF();
  }
  function pegar() {
    var poner = function (txt) {
      var m = String(txt || "").match(/-?\d[\d.,'\s]*\d|\d/);
      var v = m ? parseNum(m[0].replace(/[\s']/g, "")) : NaN;
      if (!(v >= 0) || !isFinite(v)) return avisar("No he encontrado una cifra en lo copiado");
      F.buf = centTexto(Math.round(v * 100)).replace(/\./g, "").replace(/^0,00$/, "");
      refrescar();
    };
    if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(poner).catch(function () { avisar("No he podido leer lo copiado"); });
    else avisar("Este navegador no deja leer lo copiado");
  }
  function confirmarFx() {
    var m = paso().m, ult = cambioActual(S, m), v = F.buf ? parseNum(F.buf) : ult;
    if (!(v > 0)) return avisar("Pon el cambio de " + m + " para seguir");
    F.fx[m] = v; F.fxOk[m] = true;
    var prev = S.settings.fx[m];
    if (!prev || prev.rate !== v) { S.settings.fx[m] = { rate: v, date: F.fecha, origen: F.fxOrigen[m] || "tecleado" }; guardar(); }
    siguiente();
  }
  function hojaLista() {
    var grupos = [], idx = {};
    F.filas.forEach(function (r) {
      var k = esPractica(S, r.pos) ? "__p" : r.pos.providerId && porId(S.proveedores, r.pos.providerId) ? r.pos.providerId : "__s";
      if (!(k in idx)) { idx[k] = grupos.length; grupos.push({ k: k, filas: [] }); } grupos[idx[k]].filas.push(r);
    });
    var estado = function (r) {
      var e = F.entradas[r.pos.id];
      if (conAviso(r)) return '<span class="fm-est aviso">con aviso</span>';
      if (e && !e.saltada) return '<span class="fm-est hecha">✓ <span class="num">' + dinero(e.nat, monDe(r), 0) + "</span></span>";
      if (e && e.saltada) return '<span class="fm-est">saltada</span>';
      return '<span class="fm-est">pendiente</span>';
    };
    var inter = function (accion, titulo, sub, on) { return '<button type="button" class="ajuste" data-h="' + accion + '"><span class="txt"><strong>' + titulo + "</strong>" + (sub ? "<small>" + sub + "</small>" : "") + '</span><span class="interruptor" role="switch" aria-checked="' + !!on + '"><span class="pista"></span></span></button>'; };
    var cuerpo = campo("Fecha de la foto", '<input type="date" name="fechaFoto" value="' + F.fecha + '" max="' + hoyISO() + '">') +
      grupos.map(function (g) {
        var nom = g.k === "__p" ? "De práctica" : g.k === "__s" ? "Sin proveedor" : porId(S.proveedores, g.k).nombre;
        return '<div class="k" style="margin:16px 2px 8px">' + esc(nom) + '</div><div class="panel lista">' + g.filas.map(function (r) {
          return '<button type="button" class="fila" data-h="ir:' + r.pos.id + '">' + identidadPos(r.pos) + '<span class="txt"><strong>' + esc(r.pos.name) + "</strong></span>" + estado(r) + "</button>";
        }).join("") + "</div>";
      }).join("") +
      '<div class="panel lista" style="margin-top:16px">' + inter("todas", "Incluir las que no tocan hoy", "Las trimestrales y anuales", F.todas) + inter("practica", "Incluir las de práctica", "No cuentan en tu patrimonio", F.practica) + "</div>";
    abrirHoja("Lista", cuerpo, {
      alAccion: function (a) {
        if (a.indexOf("ir:") === 0) { cerrarHoja(); return irPos(a.slice(3)); }
        if (a === "todas") { F.todas = !F.todas; cargarFilas(); prefijar(); pintarF(); return hojaLista(); }
        if (a === "practica") { F.practica = !F.practica; cargarFilas(); prefijar(); pintarF(); return hojaLista(); }
      },
      alCambiar: function (e) { if (e.target.name === "fechaFoto" && e.target.value && e.target.value <= hoyISO()) { F.fecha = e.target.value; cargarFilas(); prefijar(); pintarF(); } }
    });
  }
  function accion(a, el) {
    if (a === "salir") {
      if (!F.post && !soloIds && tecleadas().length) { guardarBorrador(); avisar("Guardada a medias: al volver sigues donde estabas"); }
      else if (!F.post && soloIds && tecleadas().length) {
        /* Sin diálogos del navegador: un segundo toque en la × confirma. */
        if (!F.armado) { F.armado = true; setTimeout(function () { F.armado = false; }, 3000); return avisar("Toca otra vez la × para salir sin guardar"); }
      }
      cerrarFlujo(); return pintar();
    }
    if (a === "lista") return hojaLista();
    if (a === "deshacer") return deshacerUltima();
    if (a === "recordatorio") return hojaRecordatorio(function () { pintarF(); });
    if (a === "pegar") { var b = $("#flujo .fm-pegar"); if (b) b.remove(); return pegar(); }
    if (a.indexOf("k:") === 0) return tecla(a.slice(2));
    if (a.indexOf("ir:") === 0) return irPos(a.slice(3));
    if (a.indexOf("mano:") === 0) { var idm = a.slice(5); F.mano[idm] = true; delete F.entradas[idm]; F.corte = null; cargarFilas(); return irPos(idm); }
    if (a === "sugerirFx") {
      var m = paso().m, falso = { querySelector: function () { return { set value(v) { F.buf = String(v).replace(/\./g, ""); refrescar(); }, get value() { return F.buf; }, dataset: { set origen(o) { F.fxOrigen[m] = o; } } }; } };
      return sugerirCambio(m, falso, el);
    }
    if (a.indexOf("vida:") === 0) {
      var pv = a.split(":"), ov = porId(S.objetivos, pv[2]);
      if (ov) { F.vida[ov.id] = pv[1]; if (pv[1] === "si") { ov.bitacora = ov.bitacora || []; ov.bitacora.unshift({ f: hoyISO(), t: "Avancé en " + MESES_L[new Date().getMonth()] + " (foto del mes)" }); if (ov.repite === "mes") { ov.periodos = ov.periodos || {}; ov.periodos[periodo("mes")] = hoyISO(); } guardar(); } }
      return pintarF();
    }
    if (a.indexOf("llevoIgual:") === 0) { F.llevo[a.slice(11)] = "igual"; return pintarF(); }
    if (a === "logro") { var lo = F.logros.shift(); return celebrarLogro(lo); }
    if (a === "seguir") { F.post = avancePendiente().hay ? "avance" : "copia"; return pintarF(); }
    if (a === "seguirAvance" || a === "saltarAvance") {
      if (a === "seguirAvance") {
        var cambios = [];
        $("#flujo").querySelectorAll('input[name^="llevo_"]').forEach(function (inp) {
          var id = inp.name.slice(6), o = porId(S.objetivos, id); if (!o || !inp.value.trim()) return;
          var v = Math.max(0, aCent(inp.value)); if (v === llevaManual(o)) return;
          cambios.push([o, v]);
        });
        if (cambios.length) {
          cambiar(function () { cambios.forEach(function (c) { var o = c[0]; o.fuente.manual = (o.fuente.manual || []).concat([{ fecha: hoyISO(), importe: c[1], nota: "" }]); o.bitacora = o.bitacora || []; o.bitacora.unshift({ f: hoyISO(), t: "Llevo " + eur(c[1]) }); }); }, "Actualizado");
          var nuevos = revisarLogros(S); if (nuevos.length) { guardar(); F.logros = (F.logros || []).concat(nuevos); }
        }
      }
      F.post = "copia"; return pintarF();
    }
    if (a === "copia") { cerrarFlujo(); pintar(); return guardarCopia(false); }
    if (a === "revisar") { F.i = 0; F.fase = "valor"; prefijar(); return pintarF(); }
    if (a === "guardar") {
      if (!F.corte) calcular();
      var corte = F.corte;
      corte.createdAt = new Date().toISOString();
      var metas = S.objetivos.filter(function (o) { return o.clase === "dinero" && !o.logrado && !o.pausa && !o.repite; }).map(function (o) { return { o: o, a: progresoObjetivo(S, o) }; });
      sonarMomento("foto"); borrarBorradorFoto(); cambiar(function () { S.cortes.push(corte); }, "Foto guardada"); vibrar("exito");
      F.meta = metaDelMes(metas);
      F.logros = revisarLogros(S); if (F.logros.length) guardar();
      F.post = "celebra"; return pintarF();
    }
    if (a === "atras") {
      if (F.fase === "unidades") return accion("udsCancelar");
      F.atras = true;
      if (F.fase === "aportado") { F.fase = "valor"; prefijar(); return pintarF(); }
      if (F.i > 0) { F.i--; F.fase = "valor"; prefijar(); return pintarF(); }
      return;
    }
    if (F.fase === "fx") { if (a === "sig") return confirmarFx(); return; }
    var r = filaActual(); if (!r) return;
    var mon = monDe(r), antNat = natDe(r.anterior);
    if (a === "evento") return hojaEvento(r);
    if (a === "chip:antes") { F.buf = centTexto(antNat).replace(/\./g, ""); return refrescar(); }
    if (a === "chip:mov") { F.buf = centTexto(r.natSugerido).replace(/\./g, ""); return refrescar(); }
    if (a === "chip:precio") { F.buf = centTexto(r.anterior.unitPrice).replace(/\./g, ""); return refrescar(); }
    if (a === "chip:mercado") { var xm = mercadoDe(r); if (xm) F.buf = textoBufMercado(xm); return refrescar(); }
    if (a === "saltar") { recordar(); F.entradas[r.pos.id] = { saltada: true }; return siguiente(); }
    if (a === "modoTotal") { r.modoTotal = !r.modoTotal; F.buf = ""; delete (F.entradas[r.pos.id] || {}).unitPrice; return pintarF(); }
    if (a === "uds") { F.fase = "unidades"; F.bufValor = F.buf; F.buf = numTexto(r.unidades).replace(/\./g, ""); return pintarF(); }
    if (a === "udsCancelar") { F.fase = "valor"; F.buf = F.bufValor || ""; return pintarF(); }
    if (a !== "sig") return;
    var raro = sospechaTecleada(r);
    if (raro && F.okCifra !== raro.clave) return hojaGuardian([raro], function () { F.okCifra = raro.clave; accion("sig"); });
    if (F.fase === "unidades") {
      var u = parseUnidades(F.buf || "0");
      if (u > 0) { r.unidades = u; r.unidadesCambio = 0; r.unidadesAntes = null; F.entradas[r.pos.id] = Object.assign(F.entradas[r.pos.id] || {}, { units: u }); }
      F.fase = "valor"; F.buf = F.bufValor || ""; return pintarF();
    }
    if (F.fase === "valor") recordar();
    if (F.fase === "aportado") {
      /* El aportado se pregunta y se guarda en la moneda base: es lo que salió de tu bolsillo. */
      var en = F.entradas[r.pos.id];
      en.inv = F.buf ? centBuf(F.buf) : aBase(en.nat, en.rate || 1);
      return siguiente();
    }
    if (!F.buf) {
      if (r.anterior) {
        if (r.natSugerido !== antNat) {
          /* Lo de antes más lo que entró o salió con tus movimientos (del banco al fondo: el banco ya baja). */
          if (porUnidad(r) && r.anterior.unitPrice) { F.buf = centTexto(r.anterior.unitPrice).replace(/\./g, ""); guardarActual(null); }
          else { F.entradas[r.pos.id] = Object.assign(F.entradas[r.pos.id] || {}, { nat: r.natSugerido, rate: mon !== base() ? (F.fx[mon] || cambioActual(S, mon)) : undefined, saltada: false }); delete F.entradas[r.pos.id].unitPrice; }
          F.entradas[r.pos.id].inv = r.inv; return avanzar();
        }
        /* «Igual que antes» es exactamente lo de la foto anterior. */
        F.entradas[r.pos.id] = Object.assign(F.entradas[r.pos.id] || {}, { nat: antNat, rate: mon !== base() ? (F.fx[mon] || cambioActual(S, mon)) : undefined, saltada: false });
        delete F.entradas[r.pos.id].unitPrice; return avanzar();
      }
      if (r.inv > 0) { F.entradas[r.pos.id] = { nat: r.natSugerido, rate: mon !== base() ? (F.fx[mon] || cambioActual(S, mon)) : undefined, saltada: false, inv: r.inv }; return siguiente(); }
      F.entradas[r.pos.id] = { saltada: true }; return siguiente();
    }
    guardarActual(centBuf(F.buf)); return avanzar();
  }
  function tecla(k) {
    vibrar("ligero");
    F.buf = teclaEn(F.buf, k, decimales(), 13, F.fase === "fx");
    refrescar();
  }
  /* Teclado físico */
  function teclasCorte(e) {
    if ($("#flujo").hidden || !$("#hoja").hidden) return;
    if (paso() && !F.post) {
      if (/^[0-9]$/.test(e.key)) { tecla(e.key); e.preventDefault(); }
      else if (e.key === "," || e.key === ".") { tecla(","); e.preventDefault(); }
      else if (e.key === "+" || e.key === "-") { tecla(e.key === "+" ? "+" : "−"); e.preventDefault(); }
      else if (e.key === "Backspace") { tecla("⌫"); e.preventDefault(); }
      else if (e.key === "Enter") { accion("sig"); e.preventDefault(); }
    }
    if (e.key === "Escape") accion("salir");
  }
  document.onkeydown = teclasCorte;
  /* Gestos: deslizar a la derecha = atrás; a la izquierda = botón principal, solo si hay cifra tecleada (fuera del teclado).
     Mantener ⌫ borra todo; mantener la cifra enseña «Pegar». */
  var x0 = null, yIni = 0, tIni = 0, largo = null;
  function montarGestosCorte() {
  var fl = $("#flujo");
  fl.ontouchstart = function (e) {
    if (!fl.classList.contains("fm")) { x0 = null; return; }
    if (e.touches.length > 1 || e.target.closest(".teclado, input, .fm-acciones, .fm-cab")) { x0 = null; return; }
    x0 = e.touches[0].clientX; yIni = e.touches[0].clientY; tIni = Date.now();
  };
  fl.ontouchend = function (e) {
    if (x0 == null || !paso() || F.post) return;
    var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - yIni; x0 = null;
    if (Math.abs(dx) < 80 || Math.abs(dx) < Math.abs(dy) * 2.5 || Date.now() - tIni > 600) return;
    if (dx > 0) accion("atras"); else if (F.buf) accion("sig");
  };
  fl.onpointerdown = function (e) {
    clearTimeout(largo);
    if (!fl.classList.contains("fm")) return;
    var borrar = e.target.closest('[data-f="k:⌫"]'), cifra = e.target.closest("#pantalla");
    if (!borrar && !cifra) return;
    largo = setTimeout(function () {
      if (borrar) { F.buf = ""; refrescar(); F.borradoLargo = Date.now(); return; }
      if (F.fase === "unidades") return;
      var vieja = fl.querySelector(".fm-pegar"); if (vieja) vieja.remove();
      var b = document.createElement("button"); b.type = "button"; b.className = "fm-pegar"; b.dataset.f = "pegar"; b.textContent = "Pegar";
      cifra.parentNode.insertBefore(b, cifra);
      setTimeout(function () { if (b.parentNode) b.remove(); }, 4000);
    }, 500);
  };
  fl.onpointerup = fl.onpointercancel = fl.onpointerleave = function () { clearTimeout(largo); };
  }
  /* ---------- 2.23 · Foto corta: con 3 cifras o menos por poner, todas en una pantalla ---------- */
  function faltanCorta() { return F.filas.filter(function (r) { return !F.entradas[r.pos.id]; }); }
  function cabeCorta() { var l = faltanCorta(); return !F.unaAuna && l.length > 0 && l.length <= 3 && !F.pasos.some(function (s) { return s.t === "fx" && !F.fxOk[s.m]; }) && l.every(function (r) { return r.anterior && !porUnidad(r) && !r.pos.mercado; }) && !(soloIds && l.length === 1); }
  function pintarCorta() {
    var l = faltanCorta(), hechas = F.filas.length + F.autos.length - l.length, tot = F.filas.length + F.autos.length;
    var filas = l.map(function (r) { var mon = monDe(r); return '<label class="ct-fila">' + identidadPos(r.pos) + '<span class="txt"><strong>' + esc(r.pos.name) + "</strong><small>" + (r.natSugerido !== natDe(r.anterior) ? "Con tus movimientos " : "Antes ") + dinero(r.natSugerido, mon, 2) + '</small></span><span class="ct-campo"><input type="text" inputmode="decimal" autocomplete="off" name="ct:' + r.pos.id + '" aria-label="Cuánto vale ' + esc(r.pos.name) + '" placeholder="Igual"><i>' + esc((MONEDAS[mon] || {}).simbolo || mon) + "</i></span></label>"; }).join("");
    abrirFlujo('<div class="fm-cab"><button class="icobtn" data-f="salir" aria-label="Salir">' + icono("cerrar", 18) + '</button><div class="fm-tit"><b>' + esc(soloIds ? "Actualizar valor" : "Foto de " + mesDeFoto(F.fecha)) + '</b></div><span class="fm-hueco"></span></div><div class="ct-cuerpo"><div class="ad-aro">' + arena("avance", { f: tot ? hechas / tot : 0 }, { k: "avance", principal: true, clase: "ar-todo" }) + '<b class="num">' + hechas + " de " + tot + '</b></div><h1 class="flujo-titulo">' + (l.length === 1 ? "Falta una cifra" : "Faltan " + l.length + " cifras") + '</h1><p class="flujo-sub">Deja en blanco lo que siga igual.</p><div class="panel lista">' + filas + '</div></div><div class="fm-pie"><button type="button" class="btn prim ancho" data-f="ctListo">Listo</button><button type="button" class="textlink" data-f="ctUna">Prefiero una a una</button></div>', { alAccion: accionCorta, alCambiar: function () {} });
    $("#flujo").classList.toggle("fm", true);
  }
  function accionCorta(a) {
    if (a === "salir") return accion("salir");
    if (a === "ctUna") { F.unaAuna = true; prefijar(); return pintarF(); }
    if (a !== "ctListo") return; var l = faltanCorta(), mal = null;
    var leidas = l.map(function (r) { var i = document.querySelector('#flujo [name="ct:' + r.pos.id + '"]'), t = i.value.trim(), limpio = t.replace(/\s|€/g, ""); if (t && !esSuma(limpio) && !/^-?[\d.]*(,\d{0,2})?$/.test(limpio)) mal = mal || i; return t ? aCent(limpio) : r.natSugerido; });
    if (mal) { mal.focus(); return avisar("Escribe la cifra como 1.808,50"); }
    var sube = l.filter(function (r, k) { return document.querySelector('#flujo [name="ct:' + r.pos.id + '"]').value.trim() && fueraDeUmbral(r, leidas[k]); })[0];
    var clave = JSON.stringify(leidas); if (sube && F.ctOk !== clave) { F.ctOk = clave; var ii = document.querySelector('#flujo [name="ct:' + sube.pos.id + '"]'); ii.closest(".ct-fila").classList.add("aviso"); ii.focus(); return avisar(sube.pos.name + " cambia mucho. Si es correcto, pulsa Listo otra vez"); }
    l.forEach(function (r, k) { var mon = monDe(r); F.entradas[r.pos.id] = { nat: leidas[k], rate: mon !== base() ? (F.fx[mon] || cambioActual(S, mon)) : undefined, saltada: false }; });
    F.i = F.pasos.length; vibrar("exito"); pintarF();
  }
  montarGestosCorte();
  prefijar();
  if (cabeCorta()) pintarCorta(); else pintarF();
  if (borrador) avisar(F.fecha === hoyISO() ? "Sigues donde estabas" : "Sigues la foto del " + fechaCorta(F.fecha), function () { borrarBorradorFoto(); cerrarFlujo(); flujoCorte(); }, "Empezar de nuevo");
}

/* ---------- Primer arranque ---------- */

function flujoBienvenida() {
  var paso = 0, provs = [], tiposSel = {}, monedas = { EUR: true }, t0 = Date.now(), primera = { nombre: "", tipoId: null, provId: null, mon: "EUR", valor: "", fx: "" };
  SUGERENCIAS.tipos.forEach(function (t) { tiposSel[t.nombre] = true; });
  var hayV1 = false; try { hayV1 = !!localStorage.getItem(KEY_V1); } catch (e) {}
  function cuerpo() {
    if (paso === 0) return '<div class="flujo-cuerpo" style="text-align:center"><div class="paso bienvenida">' +
      '<div style="height:60px"></div>' +
      '<div class="marca-c">M1M0NEY</div><h1 class="flujo-titulo" style="margin-top:10px">Cuánto tienes, hacia dónde vas y qué podrías hacer.</h1>' +
      '<div class="rasgos">' + [["patrimonio", "Tu patrimonio, claro.", "En euros, dólares o lo que tengas, con y sin Hacienda."], ["objetivos", "Objetivos con imagen.", "De dinero y de vida, que avanzan solos."], ["imagine", "Un sitio para tus ideas.", "Las locas también, hasta que maduren."]].map(function (r, k) {
        return '<div class="rasgo" style="--i:' + k + '">' + icono(r[0], 22) + "<span><b>" + r[1] + "</b><small>" + r[2] + "</small></span></div>"; }).join("") + "</div>" +
      '<p class="tiny" style="display:flex;gap:6px;justify-content:center;align-items:center;margin:8px 0 20px">' + icono("candado", 14) + "Tus datos no salen de este móvil. Sin cuentas ni nube.</p>" +
      '<button class="btn prim ancho" data-f="cero">Empezar de cero</button>' +
      (hayV1 ? '<button class="btn ancho" data-f="v1local" style="margin-top:10px">Traer mi copia de M1M0NEY 1</button>' : "") +
      '<button class="btn ancho" data-f="archivo" style="margin-top:10px">Tengo una copia o mudanza</button></div></div>';
    if (paso === 1) return '<div class="flujo-cuerpo arriba"><div class="paso">' +
      '<div class="k">Paso 1 de 3</div><h1 class="flujo-titulo">¿Dónde tienes tu dinero?</h1>' +
      '<p class="flujo-sub">Escribe tus bancos, brókers o apps con el nombre que quieras. Ninguna marca viene puesta.</p>' +
      '<div style="display:flex;gap:8px"><label class="campo" style="flex:1;margin:0"><input name="prov" placeholder="Nombre" maxlength="40" enterkeyhint="done"></label><button class="btn" data-f="addProv">' + icono("mas", 18) + "</button></div>" +
      '<div class="tiny" style="margin:12px 2px 0">O toca para ir rápido</div><div class="chips" style="margin-top:6px;flex-wrap:wrap">' + SUGERENCIAS.proveedores.map(function (n) { return '<button class="chip sug" data-f="sugProv:' + esc(n) + '">' + esc(n) + "</button>"; }).join("") + "</div>" +
      '<div class="panel lista" style="margin-top:6px">' + (provs.length ? provs.map(function (p, k) {
        return '<div class="fila">' + insignia("edificio", "cuadrado", (k % NCOLORES) + 1, 34) + '<span class="txt"><strong>' + esc(p) + '</strong></span><button class="icobtn" data-f="quitaProv:' + k + '" aria-label="Quitar">' + icono("cerrar", 16) + "</button></div>";
      }).join("") : '<div class="fila tiny">Aún ninguno</div>') + "</div>" +
      '<div class="k" style="margin:22px 2px 6px">Monedas</div><p class="tiny" style="margin:0 2px 8px">Todo se suma en euros. Activa las otras monedas en las que tengas algo.</p><div class="chips" style="flex-wrap:wrap">' +
      Object.keys(MONEDAS).map(function (m) { return '<button class="chip ' + (monedas[m] ? "on" : "") + '" data-f="mon:' + m + '">' + MONEDAS[m].simbolo + " " + m + (m === "EUR" ? " · base" : "") + "</button>"; }).join("") + "</div>" +
      '<button class="btn prim ancho" data-f="sig" style="margin-top:22px">Siguiente</button><button class="btn ancho" data-f="sig" style="margin-top:10px">Lo haré después</button></div></div>';
    if (paso === 2) return '<div class="flujo-cuerpo arriba"><div class="paso">' +
      '<div class="k">Paso 2 de 3</div><h1 class="flujo-titulo">¿Qué tipo de cosas tienes?</h1>' +
      '<p class="flujo-sub">Te propongo estos. Quédate con los que te sirvan; podrás renombrarlos, crear los tuyos y decidir en qué familia va cada uno.</p>' +
      '<div class="panel lista">' + SUGERENCIAS.tipos.map(function (t) {
        return '<button class="fila" data-f="tipo:' + esc(t.nombre) + '">' + insignia(t.icono, t.forma, t.color, 38) + '<span class="txt"><strong>' + esc(t.nombre) + "</strong><small>" + esc(t.familia) + (t.parado ? " · dinero parado" : "") + "</small></span>" +
          '<span class="interruptor" role="switch" aria-checked="' + !!tiposSel[t.nombre] + '"><span class="pista"></span></span></button>';
      }).join("") + '</div><p class="tiny" style="margin:10px 2px">Si pones el oro en renta fija, la app lo trata como renta fija: la clasificación es tuya.</p>' +
      '<button class="btn prim ancho" data-f="fin" style="margin-top:14px">Siguiente</button></div></div>';
    if (paso === 3) {
      var mons = S.settings.monedas;
      return '<div class="flujo-cuerpo arriba"><div class="paso">' +
        '<div class="k">Paso 3 de 3</div><h1 class="flujo-titulo">Apunta lo primero que tienes</h1><p class="flujo-sub">Solo una cosa y lo que vale hoy. Lo demás, cuando quieras.</p>' +
        '<label class="campo"><span>Nombre</span><input name="pNombre" value="' + esc(primera.nombre) + '" placeholder="Cuenta nómina, Fondo indexado…" maxlength="60"></label>' +
        '<div class="campo"><span>Tipo</span><div class="selector">' + S.tipos.map(function (t) { return '<button type="button" data-f="pTipo:' + t.id + '" class="' + (primera.tipoId === t.id ? "on" : "") + '">' + insignia(t.icono, t.forma, t.color, 22) + esc(t.nombre) + "</button>"; }).join("") + "</div></div>" +
        (S.proveedores.length ? '<div class="campo"><span>Dónde</span><div class="selector">' + S.proveedores.map(function (p) { return '<button type="button" data-f="pProv:' + p.id + '" class="' + (primera.provId === p.id ? "on" : "") + '">' + esc(p.nombre) + "</button>"; }).join("") + "</div></div>" : "") +
        (mons.length > 1 ? '<div class="campo"><span>Moneda</span><div class="selector">' + mons.map(function (m) { return '<button type="button" data-f="pMon:' + m + '" class="' + (primera.mon === m ? "on" : "") + '">' + m + "</button>"; }).join("") + "</div></div>" : "") +
        '<label class="campo"><span>Lo que vale hoy' + (primera.mon !== base() ? " en " + primera.mon : "") + '</span><input class="importe" name="pValor" type="text" inputmode="decimal" value="' + esc(primera.valor) + '" placeholder="0,00"></label>' +
        (primera.mon !== base() ? '<label class="campo"><span>Cambio de hoy: 1 ' + base() + " en " + primera.mon + '</span><input name="pFx" type="text" inputmode="decimal" value="' + esc(primera.fx) + '" placeholder="1,08"></label>' : "") +
        '<button class="btn prim ancho" data-f="guardarPrimera" style="margin-top:14px">Guardar</button><button class="btn ancho" data-f="despues" style="margin-top:10px">Lo haré después</button></div></div>';
    }
    var t = totales(S, ultimoCorte(S)), seg = Math.round((Date.now() - t0) / 1000), p0 = S.posiciones[0];
    return '<div class="flujo-cuerpo" style="text-align:center"><div class="paso cierre"><div class="k">Tu patrimonio, hoy</div><div class="cifra-grande destello">' + cifraPartida(t.val) + "</div>" +
      '<p class="flujo-sub">Ya está: <b>' + esc(p0 ? p0.name : "") + "</b> es lo primero de tu mapa.</p><p class=\"flujo-sub\">Ahora añade el resto cuando te apetezca. El mes que viene haremos juntos tu primera foto mensual.</p>" +
      '<p class="tiny"><b class="num">' + (seg < 60 ? seg + " s" : Math.floor(seg / 60) + " min " + (seg % 60) + " s") + "</b> desde que abriste la app.</p>" +
      '<button class="btn prim ancho" data-f="inicio">Ir a Inicio</button></div></div>';
  }
  function pintarB() { abrirFlujo((paso && paso < 4 ? '<div class="flujo-cab"><button class="icobtn" data-f="atras" aria-label="Atrás">' + icono("atras", 18) + '</button><div class="prog"><i style="width:' + Math.round(paso / 3 * 100) + '%"></i></div></div>' : "") + cuerpo(), { alAccion: accion, alCambiar: cambio }); }
  function cambio(e) { var n = e.target.name; if (n === "pNombre") primera.nombre = e.target.value; if (n === "pValor") primera.valor = e.target.value; if (n === "pFx") primera.fx = e.target.value; }
  function addProv(n) { n = (n || "").trim(); if (n && provs.indexOf(n) < 0) provs.push(n); pintarB(); var i = $('#flujo [name="prov"]'); if (i) i.focus(); }
  function terminar() { S.onboarded = true; guardar(); cerrarFlujo(); pintar(true); }
  function accion(a) {
    if (a === "cero") { paso = 1; return pintarB(); }
    if (a === "archivo") { return recibirArchivo(); }
    if (a === "v1local") {
      try { return previsualizarImport({ tipo: "v1", datos: JSON.parse(localStorage.getItem(KEY_V1)) }); } catch (e) { return avisar("No se han podido leer los datos de la v1"); }
    }
    if (a === "atras") { if (paso === 3) return avisar("Tu estructura ya está creada: puedes cambiarla en Ajustes"); paso--; return pintarB(); }
    if (a === "addProv") return addProv($('#flujo [name="prov"]').value);
    if (a.indexOf("sugProv:") === 0) return addProv(a.slice(8));
    if (a.indexOf("quitaProv:") === 0) { provs.splice(Number(a.slice(10)), 1); return pintarB(); }
    if (a.indexOf("mon:") === 0) { var m = a.slice(4); if (m !== "EUR") monedas[m] = !monedas[m]; return pintarB(); }
    if (a === "sig") { paso = 2; return pintarB(); }
    if (a.indexOf("tipo:") === 0) { var n = a.slice(5); tiposSel[n] = !tiposSel[n]; return pintarB(); }
    if (a === "fin") {
      S.proveedores = provs.map(function (n, k) { return { id: uid("pr"), nombre: n, clase: /bróker|broker/i.test(n) ? "Bróker" : /exchange/i.test(n) ? "Exchange" : /pensi/i.test(n) ? "Plan de pensiones" : "Banco", color: (k % NCOLORES) + 1, icono: "edificio" }; });
      S.settings.monedas = Object.keys(monedas).filter(function (k) { return monedas[k]; });
      var fams = {}; S.familias = []; S.tipos = [];
      SUGERENCIAS.tipos.filter(function (t) { return tiposSel[t.nombre]; }).forEach(function (t) {
        if (!fams[t.familia]) { var fs = SUGERENCIAS.familias.filter(function (f) { return f.nombre === t.familia; })[0]; fams[t.familia] = { id: uid("f"), nombre: t.familia, color: fs ? fs.color : 0 }; S.familias.push(fams[t.familia]); }
        S.tipos.push({ id: uid("t"), nombre: t.nombre, familiaId: fams[t.familia].id, color: t.color, icono: t.icono, forma: t.forma, riesgo: t.riesgo, parado: !!t.parado, regla: t.regla });
      });
      /* Renta fija existe aunque no se marque ningún tipo suyo: es la familia que más se usa en el planificador. */
      SUGERENCIAS.familias.forEach(function (f) { if (!fams[f.nombre]) S.familias.push({ id: uid("f"), nombre: f.nombre, color: f.color }); });
      S.fuentes = SUGERENCIAS.fuentes.map(function (f) { return { id: uid("fi"), nombre: f.nombre, icono: f.icono }; });
      primera.tipoId = (S.tipos[0] || {}).id || null; primera.provId = (S.proveedores[0] || {}).id || null;
      guardar(); paso = 3; return pintarB();
    }
    if (a.indexOf("pTipo:") === 0) { primera.tipoId = a.slice(6); return pintarB(); }
    if (a.indexOf("pProv:") === 0) { primera.provId = primera.provId === a.slice(6) ? null : a.slice(6); return pintarB(); }
    if (a.indexOf("pMon:") === 0) { primera.mon = a.slice(5); return pintarB(); }
    if (a === "despues") return terminar();
    if (a === "guardarPrimera") {
      if (!primera.nombre.trim()) return avisar("Ponle un nombre");
      var nat = aCent(primera.valor || "0"); if (!nat) return avisar("Escribe lo que vale hoy");
      var rate = null;
      if (primera.mon !== base()) { rate = parseNum(primera.fx); if (!(rate > 0)) return avisar("Pon el cambio de " + primera.mon); S.settings.fx[primera.mon] = { rate: rate, date: hoyISO(), origen: "tecleado" }; }
      var p = { id: uid("p"), name: primera.nombre.trim(), tipoId: primera.tipoId, providerId: primera.provId, currency: primera.mon, fotos: [], active: true, createdAt: new Date().toISOString() };
      S.posiciones.push(p);
      var e = {}; e[p.id] = { nat: nat, rate: rate || undefined, inv: aBase(nat, rate || 1) };
      var c = construirCorte(S, hoyISO(), e, {}); c.createdAt = new Date().toISOString(); S.cortes.push(c);
      S.onboarded = true; guardar(); paso = 4; return pintarB();
    }
    if (a === "inicio") return terminar();
  }
  document.onkeydown = function (e) { if (e.key === "Enter" && paso === 1 && document.activeElement && document.activeElement.name === "prov") { e.preventDefault(); addProv(document.activeElement.value); } };
  pintarB();
}

/* ---------- Copias y mudanza ---------- */

function guardarCopia(conFotos) {
  avisar(conFotos ? "Preparando la mudanza…" : "Preparando la copia…");
  var ids = conFotos ? fotosUsadas() : [];
  Promise.all(ids.map(function (id) {
    return fotoLeer(id).then(function (r) {
      if (!r) return null;
      return r.full.arrayBuffer().then(function (b) { return { id: id, bytes: new Uint8Array(b), ext: /png/.test(r.full.type) ? "png" : /webp/.test(r.full.type) ? "webp" : "jpg" }; });
    });
  })).then(function (lista) {
    var fotos = null;
    if (conFotos) { fotos = {}; lista.filter(Boolean).forEach(function (f) { fotos[f.id] = { bytes: f.bytes, ext: f.ext }; }); }
    var zip = zipCopia(S, fotos);
    var nombre = "M1M0NEY " + (conFotos ? "mudanza " : "copia ") + hoyISO() + ".zip";
    var archivo = new File([zip], nombre, { type: "application/zip" });
    var mb = (zip.length / 1048576);
    return comprobarCopia(zip, fotos ? Object.keys(fotos).length : 0).then(function (cc) {
    ocultarAviso();
    abrirHoja(conFotos ? "Mudanza lista" : "Copia lista",
      '<div class="vacio" style="padding:8px 0 4px"><div class="ilus">' + icono(conFotos ? "avion" : "compartir", 34) + "</div><h3>" + esc(nombre) + "</h3>" +
      "<p>" + (mb < 0.1 ? Math.max(1, Math.round(zip.length / 1024)) + " KB" : mb.toFixed(1).replace(".", ",") + " MB") + (conFotos ? " · " + Object.keys(fotos).length + (Object.keys(fotos).length === 1 ? " foto" : " fotos") : " · sin fotos") +
      ". Dentro van tus datos en tablas CSV que se abren con Excel, Numbers o Google Sheets.</p></div>" +
      (cc.ok ? '<div class="nota copia-ok">' + icono("check", 16) + "<span>Comprobada: la he vuelto a abrir y están tus " + S.posiciones.length + " posiciones, " + S.cortes.length + " fotos del mes y " + S.movimientos.length + " movimientos, con las mismas cifras.</span></div>" : '<div class="nota mal"><b>Esta copia no ha vuelto igual:</b> ' + esc(cc.mal.join(", ")) + ". Guárdala si quieres, pero no borres nada y avísame.</div>") +
      (conFotos ? '<div class="nota">En el móvil nuevo: abre la app, instálala en la pantalla de inicio y toca «Tengo una copia o mudanza». El cerrojo se configura de nuevo allí.</div>' : "") +
      '<div class="nota aviso">' + icono("candado", 16) + " El archivo lleva todo tu patrimonio. Al enviarlo sale de este móvil y queda en manos de esa app. Para guardarlo, mejor envíatelo a ti mismo o a tu nube.</div>" +
      (conFotos && mb > 50 ? '<div class="nota aviso">Pesa más de 50 MB: puede que WhatsApp o el correo no la acepten. AirDrop o Drive sí.</div>' : "") +
      '<div class="botonera">' + (navigator.canShare && navigator.canShare({ files: [archivo] }) ? '<button type="button" class="btn prim" data-h="compartir">' + icono("compartir", 18) + "Enviar</button>" : "") +
      '<button type="button" class="btn" data-h="descargar">' + icono("descargar", 18) + "Descargar</button></div>", {
      alAccion: function (a) {
        if (a === "compartir") {
          navigator.share({ files: [archivo], title: nombre }).then(hecho).catch(function (e) { if (e && e.name !== "AbortError") avisar("No se ha podido compartir. Prueba «Descargar»"); });
        }
        if (a === "descargar") descargarArchivo(nombre, archivo, hecho);
      }
    });
    function hecho() { S.lastBackup = new Date().toISOString(); guardar(); cerrarHoja(); pintar(); avisar(conFotos ? "Mudanza enviada" : "Copia guardada"); }
    });
  }).catch(function () { avisar("No se ha podido preparar el archivo"); });
}

/* Descargar un archivo generado en el móvil. */
function descargarArchivo(nombre, archivo, hecho) {
  var u = URL.createObjectURL(archivo), l = document.createElement("a");
  l.href = u; l.download = nombre; document.body.appendChild(l); l.click(); l.remove();
  setTimeout(function () { URL.revokeObjectURL(u); }, 30000); if (hecho) hecho();
}
function compartirODescargar(nombre, archivo, hecho) {
  if (navigator.canShare && navigator.canShare({ files: [archivo] })) navigator.share({ files: [archivo], title: nombre }).then(hecho).catch(function (e) { if (e && e.name !== "AbortError") descargarArchivo(nombre, archivo, hecho); });
  else descargarArchivo(nombre, archivo, hecho);
}

/* Recordatorio mensual: una web gratuita no puede enviar notificaciones; tu calendario sí. 2.19: Google, Outlook o cualquier otro (comodidad.js). */
function hojaRecordatorio(alTerminar) {
  var r = S.settings.recordatorio || { dia: 1, hora: "20:00" };
  abrirHoja("Recordatorio mensual", '<p class="flujo-sub" style="margin-top:0">¿Qué día del mes hacemos la foto?</p>' +
    selector("dia", [1, 5, 10, 15, 20, 25, 28].map(function (n) { return { v: n, t: "Día " + n }; }), r.dia) +
    campo("Hora", selector("hora", ["09:00", "13:00", "20:00", "22:00"].map(function (h) { return { v: h, t: h }; }), r.hora)) +
    '<div class="nota">Una app web gratuita no puede enviarte notificaciones: te avisa tu calendario, cada mes. El evento solo te recuerda abrir M1M0NEY. Además, la app te lo recuerda en «Lo próximo».</div>' +
    botonesCalendario() + (S.settings.recordatorio ? '<button type="button" class="textlink" data-h="quitar" style="margin-top:14px">Quitar el recordatorio de la app</button><p class="tiny" style="margin:2px">El evento se borra en tu calendario.</p>' : ""), {
    alAccion: function (a, el, form) {
      if (a === "quitar") { S.settings.recordatorio = null; guardar(); cerrarHoja(); pintar(); if (alTerminar) alTerminar(); return; }
      if (a.indexOf("cal:") !== 0) return;
      var v = leerForm(form), rec = { dia: Number(v.dia || 1), hora: v.hora || "20:00" };
      S.settings.recordatorio = rec; guardar();
      ponerEnCalendario(a.slice(4), eventoFoto(rec));
      cerrarHoja(); pintar(); if (alTerminar) alTerminar();
    }
  });
}
function proximoRecordatorio() {
  var r = S.settings.recordatorio; if (!r) return null;
  var d = fechaDe(hoyISO()); if (d.getDate() >= r.dia) d.setMonth(d.getMonth() + 1); d.setDate(Math.min(r.dia, 28));
  return fechaLarga(hoyISO(d)) + " a las " + r.hora;
}

function recibirArchivo() {
  var inp = document.createElement("input"); inp.type = "file";
  inp.onchange = function () {
    var f = inp.files && inp.files[0]; if (!f) return;
    f.arrayBuffer().then(function (buf) {
      var b = new Uint8Array(buf);
      if (b[0] === 0x50 && b[1] === 0x4b) return leerZip(b).then(function (e) { var r = desdeZip(e); previsualizarImport({ tipo: "zip", datos: r.estado, fotos: r.fotos, nombre: f.name }); });
      var j = JSON.parse(new TextDecoder().decode(b).replace(/^﻿/, ""));
      if (j && Array.isArray(j.positions) && Array.isArray(j.snapshots)) return previsualizarImport({ tipo: "v1", datos: j, nombre: f.name });
      throw new Error("formato");
    }).catch(function () { avisar("Ese archivo está dañado o no es una copia de M1M0NEY. No he cambiado nada"); });
  };
  inp.click();
}

/* Resumen antes de sustituir: qué trae, de cuándo es y si es más antiguo que lo que hay. */
function previsualizarImport(imp) {
  var N, comprobacion = "";
  try {
    if (imp.tipo === "v1") {
      N = sanear(desdeV1(imp.datos));
      var dif = compararConV1(imp.datos, N);
      comprobacion = dif.length ? '<div class="nota mal">' + dif.length + " fotos no cuadran con la v1. No sigas y avísame.</div>" :
        '<div class="nota">Comprobado: los ' + N.cortes.length + " fotos dan el mismo patrimonio y aportado que en la v1, al céntimo.</div>";
    } else N = imp.datos;
  } catch (e) { return avisar("Ese archivo está dañado o no es una copia de M1M0NEY. No he cambiado nada"); }
  var t = totales(N, ultimoCorte(N));
  var hayDatos = S.posiciones.length || S.cortes.length;
  var ver = imp.tipo === "version", pierde = ver ? perdidasDesde(N) : [], masViejo = !ver && hayDatos && N.updatedAt && S.updatedAt && N.updatedAt < S.updatedAt;
  var nf = imp.fotos ? Object.keys(imp.fotos).length : 0;
  var cuerpo = '<div class="panel"><table class="tabla">' +
    [["Patrimonio de la última foto", eur(t.val)], ["Posiciones", N.posiciones.length], ["Fotos del mes", N.cortes.length], ["Movimientos", N.movimientos.length], ["Ingresos", N.ingresos.length], ["Imágenes", ver ? "las del móvil" : nf],
     ["Guardada", N.updatedAt ? fecha(N.updatedAt) : "—"]].map(function (r) { return "<tr><td>" + r[0] + '</td><td class="num">' + r[1] + "</td></tr>"; }).join("") + "</table></div>" +
    comprobacion +
    (masViejo ? '<div class="nota mal"><b>Ojo:</b> este archivo es más antiguo (' + fecha(N.updatedAt) + ") que lo que hay en este móvil (" + fecha(S.updatedAt) + "). Si sigues, perderás lo posterior.</div>" : "") +
    (ver ? '<div class="nota aviso">' + icono("aviso", 16) + "<span>" + (pierde.length ? "Desde entonces has añadido " + pierde.join(", ") + ", y se quitan." : "No quita nada de lo que has añadido después, pero sí deshace lo que hayas corregido o borrado.") + " Lo de ahora queda guardado en «Versiones anteriores».</span></div>" : "") +
    (hayDatos ? '<p class="tiny">Sustituye todo lo de este móvil. Podrás deshacerlo justo después.</p>' : "") +
    botonera(ver ? "Volver a esta" : hayDatos ? "Sustituir" : "Traer mis datos");
  cerrarFlujo();
  abrirHoja(imp.tipo === "v1" ? "Datos de M1M0NEY 1" : ver ? "Como estaba el " + fecha(imp.cuando) : "Restaurar copia", cuerpo, {
    alEnviar: function () {
      var antes = JSON.stringify(S);
      try { localStorage.setItem(KEY_DESHACER, antes); } catch (e) {}
      soltarCopiaDeshacer(); if (hayDatos) versionAhora(ver ? "de volver atrás" : "de restaurar una copia");
      var fin = function () {
        S = N; S.onboarded = true; guardar(); cerrarHoja(); pintar(true);
        avisar("Datos restaurados", hayDatos ? function () { S = sanear(JSON.parse(antes)); guardar(); pintar(); avisar("Deshecho"); } : null);
      };
      if (!nf) return fin();
      avisar("Guardando " + nf + " fotos…");
      var mime = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" };
      Promise.all(Object.keys(imp.fotos).map(function (id) {
        var f = imp.fotos[id]; return comprimirYGuardar(new Blob([f.bytes], { type: mime[f.ext] || "image/jpeg" }), id, true).catch(function () { return null; });
      })).then(fin);
    }
  });
}

/* El menú del «+» es el abanico (arrastre.js). */
/* ---------- Apuntar un movimiento en cuatro pasos: qué, dónde, cuánto, confirmar ---------- */

/* ---------- Apuntar: tres verbos [2.4 · fase 5 · A3, A6, C3] ----------
   La primera pregunta ya no es el tipo contable: «Entró», «Salió» o «Moví dinero». La app deduce el tipo interno
   (in, out, buy, sell, move) por «desde» y «hacia». En el libro se siguen viendo Compra, Venta, Traspaso, Entrada y Retirada. */
var VERBOS = {
  entro: { titulo: "Entró dinero", ic: "entro" },
  salio: { titulo: "Salió dinero", ic: "salio" },
  movi: { titulo: "Moví dinero", ic: "movi" }
};
function flujoMovimiento(kind, pre) {
  if (!S.posiciones.some(function (p) { return p.active; })) return avisar("Primero añade una posición");
  pre = pre || {};
  var parado = function (p) { return esParado(S, p); };
  var verbo = pre.verbo || (kind === "in" ? "entro" : kind === "out" ? "salio" : kind ? "movi" : "movi");
  var M = { verbo: verbo, desde: null, hacia: null, buf: "", campo: "imp", units: "", unitsSrc: "", tax: "", precio: "", impAuto: false, udsAuto: false, fecha: pre.fecha || hoyISO(), nota: "",
    conUds: false, conTax: false, traspaso: undefined, tributa: undefined, objetivoId: "", objetivoSale: "", ingreso: false, fuenteId: null, paso: "main", total: null, cerrar: false,
    fee: "", conFee: false, feeDentro: false };
  var ult = (S.settings.ultimoPar || {})[verbo] || {};
  var vale = function (id) { var p = id && porId(S.posiciones, id); return p && p.active ? id : null; };
  M.desde = vale(ult.desde); M.hacia = vale(ult.hacia);
  if (pre.posId) {
    var pp = porId(S.posiciones, pre.posId);
    if (verbo === "salio") M.desde = pre.posId;
    else if (verbo === "entro") M.hacia = pre.posId;
    else { /* «Vender» desde la ficha de una inversión: de esa posición a tu dinero parado */
      M.desde = pre.posId;
      if (!M.hacia || M.hacia === pre.posId || !parado(porId(S.posiciones, M.hacia)) || !!porId(S.posiciones, M.hacia).practica !== !!pp.practica)
        M.hacia = (S.posiciones.filter(function (p) { return p.active && p.id !== pre.posId && parado(p) && !!p.practica === !!pp.practica; })[0] || {}).id || null;
    }
    if (pre.buf) M.buf = pre.buf; if (pre.total) { M.total = pre.total; M.cerrar = true; }
    if (pre.units > 0) { M.units = String(pre.units).replace(".", ","); M.unitsSrc = M.units; }
  }
  if (pre.buf && !pre.posId) M.buf = pre.buf;
  M.prop = {}; M.tocado = {}; M.cadaMes = false;
  if (pre.fee > 0) { M.fee = centTexto(pre.fee).replace(/\./g, ""); M.tocado.fee = true; }
  if (pre.desde !== undefined) M.desde = vale(pre.desde);
  if (pre.hacia !== undefined) M.hacia = vale(pre.hacia);
  if (M.desde && M.desde === M.hacia) M.hacia = null;
  if (pre.objetivoId) M.objetivoId = pre.objetivoId;
  var hoy = estadoAlDia(S);
  var disponible = function (id) { var e = hoy && hoy.v[id]; return e ? e.val : 0; };
  /* Tipo interno deducido de «desde» y «hacia» */
  function derivar() {
    var d = M.desde && porId(S.posiciones, M.desde), h = M.hacia && porId(S.posiciones, M.hacia);
    if (M.verbo === "entro") { M.kind = "in"; M.posId = M.hacia; M.counterId = null; }
    else if (M.verbo === "salio") { M.kind = "out"; M.posId = M.desde; M.counterId = null; }
    else if (d && h) {
      if (parado(d) && !parado(h)) { M.kind = "buy"; M.posId = h.id; M.counterId = d.id; }
      else if (!parado(d) && parado(h)) { M.kind = "sell"; M.posId = d.id; M.counterId = h.id; }
      else { M.kind = "move"; M.posId = h.id; M.counterId = d.id; }
    } else { M.kind = null; M.posId = null; M.counterId = null; }
    return M.kind;
  }
  var listo = function () { return !!derivar() && !!M.posId; };
  var posP = function () { return M.posId && porId(S.posiciones, M.posId); };
  var monP = function () { var p = posP(); return (p && p.currency) || base(); };
  /* Qué pinta Hacienda: ventas y retiradas de inversiones, y mover desde una inversión (traspaso entre fondos no tributa). */
  function infoHacienda() {
    var q = posP(), c = M.counterId ? porId(S.posiciones, M.counterId) : null;
    var mon = (q && q.currency) || base(), rate = mon !== base() ? cambioActual(S, mon) : 1, enBase = aBase(centBuf(M.buf), rate || 1);
    var moveInv = M.kind === "move" && c && !parado(c);
    var normas = perfilActivo(S).normas || {};
    var traspasable = !!(moveInv && !parado(q) && normas.traspasoConservaCoste !== false);
    if (traspasable && M.traspaso === undefined) M.traspaso = traspasoPorDefecto(c);
    var esTr = traspasable && !!M.traspaso;
    var gid = moveInv ? c.id : M.posId;
    var conGanancia = ((M.kind === "sell" || M.kind === "out") && q && !parado(q)) || (moveInv && !esTr);
    var uG = moveInv ? (M.unitsSrc ? parseUnidades(M.unitsSrc) : 0) : (M.units ? parseUnidades(M.units) : 0);
    var fd = feeDescontada();
    var g = (conGanancia || moveInv) && gid ? gananciaPropuesta(S, gid, enBase, uG, M.fecha) - (conGanancia && !esTr ? fd : 0) : null;
    return { traspasable: traspasable, esTr: esTr, conGanancia: !!conGanancia, moveInv: !!moveInv, gid: gid, g: g, enBase: enBase, uG: uG, fd: fd, exacta: gid ? gananciaExacta(S, gid, uG, M.fecha) : false };
  }
  /* ---------- 2.13 · Comisión ---------- */
  /* Solo en movimientos que tocan una inversión: de cuenta a cuenta no se pregunta. */
  function feeAplica() {
    if (!M.kind || !M.posId) return false;
    var q = porId(S.posiciones, M.posId), c = M.counterId && porId(S.posiciones, M.counterId);
    return !!((q && !parado(q)) || (c && !parado(c)));
  }
  /* ¿Se paga aparte (sale de una cuenta o de fuera) o se descuenta de lo que llega? */
  function feePagaAparte() { return pagaAparte(S, { kind: M.kind, posId: M.posId, counterId: M.counterId || null }); }
  function feeCent() { return feeAplica() ? aCent(M.fee || "0") : 0; }
  function feeDescontada() {
    if (!feeAplica() || feePagaAparte()) return 0;
    var q = porId(S.posiciones, M.posId), c = M.counterId && porId(S.posiciones, M.counterId);
    return M.kind === "sell" || M.kind === "out" || (M.kind === "move" && q && parado(q) && c && !parado(c)) ? feeCent() : 0;
  }
  function importeBase() {
    var mon = monP(), nat = centBuf(M.buf);
    return mon !== base() ? aBase(nat, cambioActual(S, mon) || 1) : nat;
  }
  /* Lo que dicen las reglas de las fichas para este importe; null si no hay ninguna. */
  function feeSegunFicha(imp) {
    var q = porId(S.posiciones, M.posId), c = M.counterId && porId(S.posiciones, M.counterId), t = null;
    var suma = function (x) { if (x != null) t = (t || 0) + x; };
    if (M.kind === "sell" || M.kind === "out") suma(q && !parado(q) ? comisionPropuesta(q, "venta", imp) : null);
    else {
      if (q && !parado(q)) suma(comisionPropuesta(q, "compra", imp));
      if (M.kind === "move" && c && !parado(c) && !(M.traspaso === undefined ? traspasoPorDefecto(c) && !parado(q) : M.traspaso)) suma(comisionPropuesta(c, "venta", imp));
    }
    return t;
  }
  function filaFee() {
    var h = campoTecla("fee", "Comisión", M.fee ? M.fee + " " + ((MONEDAS[base()] || {}).simbolo || base()) : "",
      M.prop.fee ? "Según las comisiones de la ficha. Pon la de tu bróker si es otra." : "Lo que te cobran por esta operación. Vacío o 0: nada.");
    if (feePagaAparte() && feeCent() > 0)
      h += '<button type="button" class="ajuste ap-cada" data-f="feeDentro"><span class="txt"><strong>Va dentro del importe</strong><small>' +
        (M.feeDentro ? "Se invierte el importe menos la comisión" : "Se cobra aparte del importe") + '</small></span><span class="interruptor" role="switch" aria-checked="' + !!M.feeDentro + '"><span class="pista"></span></span></button>';
    return h;
  }
  function chipTipo(inf) {
    var d = M.desde && porId(S.posiciones, M.desde), h = M.hacia && porId(S.posiciones, M.hacia);
    if (M.kind === "in") return "Dinero nuevo · tu aportado sube";
    if (M.kind === "out") return d && !parado(d) ? "Sale de tus cosas · tu aportado baja lo que costó" : "Sale de tus cosas · tu aportado baja";
    if (M.kind === "buy") return "Es una compra · tu aportado no cambia: el dinero solo se mueve";
    if (M.kind === "sell") return "Es una venta";
    if (M.kind === "move") return d && h && parado(d) && parado(h) ? "Es un traspaso entre cuentas" : inf.traspasable && !inf.esTr ? "Es vender y comprar · tributa la ganancia" : "Es un traspaso";
    return "";
  }
  function filaPos(rol, id) {
    var p = id && porId(S.posiciones, id), et = rol === "desde" ? "Desde" : "Hacia";
    if (!p) return '<button type="button" class="ap-fila vacia" data-f="elegir:' + rol + '"><span class="k">' + et + "</span><span class=\"ap-nombre\">Elegir…</span>" + icono("adelante", 16) + "</button>";
    var t = tipoDe(S, p), prov = porId(S.proveedores, p.providerId);
    var sub = parado(p) ? eur(disponible(p.id), 2) + " disponibles" : [t && t.nombre, prov && prov.nombre].filter(Boolean).join(" · ");
    return '<button type="button" class="ap-fila" data-f="elegir:' + rol + '"><span class="k">' + et + "</span>" + identidadPos(p) + '<span class="txt"><strong>' + esc(p.name) + "</strong><small>" + esc(sub) + "</small></span>" + icono("adelante", 16) + "</button>";
  }
  /* «Repetir»: el último movimiento de este verbo y las aportaciones rápidas */
  function repetir() {
    var kinds = { entro: ["in"], salio: ["out"], movi: ["buy", "sell", "move"] }[M.verbo], chips = [];
    var ultimo = S.movimientos.filter(function (m) { return kinds.indexOf(m.kind) >= 0 && porId(S.posiciones, m.posId); })
      .sort(function (a, b) { return (b.createdAt || b.date) < (a.createdAt || a.date) ? -1 : 1; })[0];
    if (ultimo) {
      var par = desdeHaciaDe(ultimo), nat = ultimo.nat != null ? ultimo.nat : ultimo.amount, pm = porId(S.posiciones, ultimo.posId);
      chips.push('<button type="button" class="chip" data-f="rep:m:' + ultimo.id + '">' + icono("repetir", 14) + dinero(nat, ultimo.currency || base(), 0) + " " + (M.verbo === "salio" ? "de " : "a ") + esc((porId(S.posiciones, par.hacia || par.desde) || pm).name) + "</button>");
    }
    S.plantillas.forEach(function (pl) {
      if (!porId(S.posiciones, pl.posId)) return;
      if ((M.verbo === "entro" && !pl.counterId) || (M.verbo === "movi" && pl.counterId))
        chips.push('<button type="button" class="chip" data-f="rep:p:' + pl.id + '">' + eur(pl.amount, 0) + " a " + esc(porId(S.posiciones, pl.posId).name) + (pl.nombre ? " · " + esc(pl.nombre) : "") + "</button>");
    });
    return chips.length ? '<div class="ap-repetir"' + (M.buf ? " hidden" : "") + '><span class="k">Repetir</span><div class="ap-chips">' + chips.join("") + "</div></div>" : "";
  }
  function desdeHaciaDe(m) {
    if (m.kind === "in") return { hacia: m.posId };
    if (m.kind === "out") return { desde: m.posId };
    if (m.kind === "sell") return { desde: m.posId, hacia: m.counterId };
    return { desde: m.counterId, hacia: m.posId };
  }
  function figura() {
    return cifraTecleada(M.buf, (MONEDAS[monP()] || {}).simbolo || monP());
  }
  function bajoCifra() {
    var mon = monP(), nat = centBuf(M.buf), rate = mon !== base() ? cambioActual(S, mon) : 1, enBase = aBase(nat, rate || 1), lineas = [];
    if (mon !== base()) lineas.push(rate ? "= " + eur(enBase, 2) + " al " + numTexto(rate) : "Falta el cambio de " + mon + ": ponlo en Ajustes › Dinero e impuestos › Monedas");
    if (M.impAuto && M.units && M.precio) lineas.push("Calculado: " + M.units + " participaciones × " + M.precio + " " + ((MONEDAS[mon] || {}).simbolo || mon));
    var origen = M.verbo === "entro" ? null : M.desde && porId(S.posiciones, M.desde);
    var fc = listo() && feeAplica() ? feeCent() : 0, sale = fc && feePagaAparte() && !M.feeDentro ? enBase + fc : enBase;
    if (fc && feePagaAparte()) lineas.push((M.feeDentro ? "Se invierten " + eur(Math.max(0, enBase - fc), 2) : "Pagas " + eur(sale, 2)) + " · comisión " + eur(fc, 2));
    else if (fc) lineas.push("Te llegan " + eur(Math.max(0, enBase - fc), 2) + " · comisión " + eur(fc, 2));
    if (origen && parado(origen)) lineas.push("Quedan " + eur(disponible(origen.id) - sale, 2) + " en " + origen.name);
    return lineas.map(function (l) { return "<div>" + esc(l) + "</div>"; }).join("");
  }
  function campoTecla(nombre, etiqueta, valor, ayuda) {
    var esProp = M.prop[{ uds: "units", udsSrc: "unitsSrc", fee: "fee" }[nombre]] && valor;
    if (esProp) { etiqueta += ' <em class="chip-prop">propuesta</em>'; if (nombre !== "fee") ayuda = "Importe ÷ último precio. Pon la cifra de tu bróker si es otra."; }
    return '<button type="button" class="ap-campo' + (M.campo === nombre ? " on" : "") + '" data-f="campo:' + nombre + '"><span class="k">' + etiqueta + '</span><span class="num">' + (valor ? esc(valor) : '<span class="quiet">' + (udsObligatorias() && (nombre === "uds" || nombre === "udsSrc") ? "Hacen falta" : "Opcional") + "</span>") + (M.campo === nombre ? '<span class="cursor"></span>' : "") + "</span>" +
      (ayuda ? "<small>" + ayuda + "</small>" : "") + "</button>";
  }
  /* Precio por participación (opcional): con dos de los tres datos (importe, participaciones, precio) se calcula el tercero. */
  function campoPrecio() {
    var u = M.units ? parseUnidades(M.units) : 0, nat = centBuf(M.buf), mon = monP();
    var pista = !M.precio && u > 0 && nat > 0 ? "≈ " + dinero(Math.round(nat / u), mon, 2) + " cada una, con el importe y las participaciones" : M.paso === "venta" ? "Opcional. Con el precio, calculo las participaciones." : "Opcional. Con dos de los tres datos (importe, participaciones y precio) calculo el tercero.";
    return campoTecla("precio", "Precio por participación", M.precio ? M.precio + " " + ((MONEDAS[mon] || {}).simbolo || mon) : "", pista);
  }
  function udsTexto(u) { return String(+u.toFixed(6)).replace(".", ","); }
  function recalcular(nombre) {
    var u = M.units ? parseUnidades(M.units) : 0, pr = M.precio ? parseNum(M.precio) : 0, nat = centBuf(M.buf);
    if (nombre === "imp") M.impAuto = false;
    if (nombre === "uds") M.udsAuto = false;
    if (!(pr > 0)) { if (M.impAuto && nombre !== "imp") { M.buf = ""; M.impAuto = false; } if (M.udsAuto && nombre !== "uds") { M.units = ""; M.udsAuto = false; } return; }
    var udsPuestas = u > 0 && !M.udsAuto, impPuesto = nat > 0 && !M.impAuto;
    if (nombre !== "imp" && udsPuestas && (!impPuesto || nombre === "precio" && M.impAuto) && M.paso !== "venta") { M.buf = centTexto(Math.round(pr * u * 100)).replace(/\./g, ""); M.impAuto = true; return; }
    if (nat > 0 && (!udsPuestas || nombre === "imp" && M.udsAuto)) { M.units = udsTexto(nat / 100 / pr); M.udsAuto = true; }
  }
  /* 2.12 · Participaciones propuestas con el precio de mercado (importe ÷ precio). Solo si el precio es de cerca de la fecha;
     en cuanto tecleas en el campo, manda lo tuyo. */
  function proponer() {
    var hayKind = listo();
    if (!M.tocado.fee) {
      var imp = hayKind && feeAplica() ? importeBase() : 0, fx = imp > 0 ? feeSegunFicha(imp) : null;
      if (fx != null && M.feeDentro && feePagaAparte()) fx = feeSegunFicha(Math.max(0, imp - fx));
      if (fx > 0) { M.fee = centTexto(fx).replace(/\./g, ""); M.prop.fee = true; } else if (M.prop.fee) { M.fee = ""; delete M.prop.fee; }
    }
    [["units", hayKind ? posP() : null], ["unitsSrc", hayKind && M.kind === "move" ? porId(S.posiciones, M.counterId) : null]].forEach(function (c) {
      var k = c[0], q = c[1];
      if (M.tocado[k] || M.precio || (M[k] && !M.prop[k])) return;
      var v = "", x = q && porParticipaciones(S, q) && precioVivo(q), mon = q && (q.currency || base());
      var nat = centBuf(M.buf), de = monP();
      if (M.feeDentro && feeAplica() && feePagaAparte()) nat = Math.max(0, nat - (de !== base() ? Math.round(feeCent() * (cambioActual(S, de) || 1)) : feeCent()));
      var enBase = de !== base() ? aBase(nat, cambioActual(S, de) || 1) : nat;
      if (x && nat > 0 && (!x.m || x.m === mon) && (!x.f || Math.abs(diasEntre(x.f, M.fecha)) <= 10)) {
        var enSu = mon === de ? nat : mon === base() ? enBase : Math.round(enBase / (cambioActual(S, mon) || 1));
        var u = enSu / centFino(x.p);
        var sale = k === "unitsSrc" || M.kind === "sell" || M.kind === "out";
        if (sale) { var tengo = unidadesEn(S, q.id, ultimoCorte(S), hoyISO()).unidades; if (tengo > 0 && u > tengo * 0.99) u = tengo; }
        v = udsTexto(Math.round(u * 1e4) / 1e4); M.prop[k] = x.p;
      }
      if (v) M[k] = v; else if (M.prop[k]) { M[k] = ""; delete M.prop[k]; }
    });
  }
  function lineaPropuesta() {
    var l = [];
    if (M.prop.units && M.units) l.push([M.units, posP()]);
    if (M.prop.unitsSrc && M.unitsSrc && M.kind === "move") l.push([M.unitsSrc, porId(S.posiciones, M.counterId)]);
    return l.map(function (z) {
      var k = z[1] === posP() ? "uds" : "udsSrc";
      return '<p class="ap-propuesta">' + icono("rayo", 14) + "<span><b class=\"num\">" + esc(z[0]) + "</b> participaciones · propuesta con el precio de mercado</span>" +
        '<button type="button" class="textlink" data-f="campo:' + k + '">Corregir</button></p>';
    }).join("");
  }
  function udsObligatorias() {
    if (!M.kind || !M.posId) return false;
    var q = porId(S.posiciones, M.posId), c = M.counterId && porId(S.posiciones, M.counterId);
    if (M.kind === "sell" || M.kind === "out") return porParticipaciones(S, q);
    return porParticipaciones(S, q) || (M.kind === "move" && porParticipaciones(S, c));
  }
  function camposUdsMain() {
    var q = posP(), c = M.counterId && porId(S.posiciones, M.counterId), inf = infoHacienda(), h = "";
    if (!q) return "";
    if ((M.kind === "in" || M.kind === "buy") && !parado(q)) h += campoTecla("uds", "Participaciones que compras", M.units, M.udsAuto ? "Calculadas con el importe y el precio." : "Apúntalas y tus ventas saldrán exactas.") + campoPrecio();
    if (M.kind === "move") {
      if (c && !parado(c) && !inf.conGanancia) h += campoTecla("udsSrc", "Participaciones que salen de " + esc(c.name), M.unitsSrc);
      if (!parado(q)) h += campoTecla("uds", "Participaciones que entran en " + esc(q.name), M.units, inf.esTr ? "En un traspaso, conservan la fecha y el coste de las que salen." : "");
    }
    return h;
  }
  function objetivosPosibles() {
    if (!M.kind) return { para: [], sale: [] };
    var destino = M.kind === "sell" || M.kind === "out" ? null : M.posId;
    var origen = M.kind === "sell" || M.kind === "out" ? M.posId : (M.kind === "buy" || M.kind === "move") ? M.counterId : null;
    var reservas = objetivosReserva(S);
    return { para: destino ? reservas.filter(function (o) { return idsFuente(o).indexOf(destino) >= 0; }) : [],
      sale: origen ? reservas.filter(function (o) { return partesFuente(o).some(function (pt) { return pt.posId === origen && pt.modo !== "porcentaje"; }); }) : [] };
  }
  function construir() {
    var p = posP(), mon = monP(), nat = centBuf(M.buf), rate = mon !== base() ? cambioActual(S, mon) : 1, amount = aBase(nat, rate || 1);
    var units = M.units ? parseUnidades(M.units) : null, unitsSrc = M.unitsSrc ? parseUnidades(M.unitsSrc) : null;
    var fc = feeCent();
    if (fc && M.feeDentro && feePagaAparte() && fc < amount) { amount -= fc; nat = mon !== base() ? Math.round(amount * (rate || 1)) : amount; }
    var x = { id: uid("m"), createdAt: new Date().toISOString(), kind: M.kind, posId: M.posId, counterId: M.counterId || null, amount: amount, currency: mon, nat: mon !== base() ? nat : null,
      date: M.fecha, units: units, note: (M.nota || "").trim(), gain: M.kind === "sell" ? gananciaPropuesta(S, M.posId, amount, units || 0, M.fecha) : null };
    var inf = infoHacienda();
    if (M.kind === "move" && unitsSrc > 0 && inf.moveInv) x.unitsSrc = unitsSrc;
    if (inf.moveInv) x.gain = inf.g;
    if (inf.traspasable) x.traspaso = inf.esTr;
    if (fc) x.fee = fc;
    if (inf.conGanancia) {
      x.gain = gananciaPropuesta(S, inf.gid, amount, inf.uG || 0, M.fecha) - (inf.esTr ? 0 : inf.fd);
      if (M.tributa === undefined) M.tributa = impuestoEstimado(S, inf.gid, amount, x.gain, M.fecha).tributa;
      x.tributa = !!M.tributa;
      if (x.tributa) { var manual = String(M.tax || "").trim(); x.tax = manual ? aCent(manual) : impuestoEstimado(S, inf.gid, amount, x.gain, M.fecha).importe; x.taxManual = !!manual; }
      else { x.tax = 0; x.taxManual = false; }
    }
    if (M.objetivoId) x.objetivoId = M.objetivoId;
    if (M.objetivoSale) x.objetivoSale = M.objetivoSale;
    return x;
  }
  /* Efecto en objetivos (mejora aprobada): se simula el movimiento sobre el estado actual. Tono neutro. */
  function efecto() {
    if (!listo() || !centBuf(M.buf)) return "";
    var objs = S.objetivos.filter(function (o) { return o.clase === "dinero" && !o.logrado && !o.pausa; }), a = {}, out = [];
    objs.forEach(function (o) { a[o.id] = progresoObjetivo(S, o).pct; });
    var x = construir();
    S.movimientos.push(x); aplicarMovObjetivo(S, x, 1);
    try { objs.forEach(function (o) { var d = progresoObjetivo(S, o).pct; if (Math.round(d) !== Math.round(a[o.id])) out.push(esc(tituloVisible(o.titulo)) + ': <span class="num">' + Math.round(a[o.id]) + " % → " + Math.round(d) + " %</span>"); }); }
    finally { aplicarMovObjetivo(S, x, -1); S.movimientos.pop(); }
    return out.slice(0, 2).join(" · ");
  }
  function fechaChip() { var ayer = hoyISO(new Date(Date.now() - 864e5)); return M.fecha === hoyISO() ? "Hoy" : M.fecha === ayer ? "Ayer" : fechaCorta(M.fecha) + (M.fecha.slice(0, 4) !== hoyISO().slice(0, 4) ? " " + M.fecha.slice(0, 4) : ""); }
  /* 2.12 · Fechas rápidas: Hoy, Ayer, el día de la última foto u otra. */
  function yaPeriodica() { return S.plantillas.some(function (pl) { return pl.dia && pl.posId === M.posId && (pl.counterId || null) === (M.counterId || null); }); }
  function chipsFecha() {
    if (pre.fechaMax) return '<button type="button" class="chip" data-f="fecha">' + icono("reloj", 14) + esc(fechaChip()) + " ▾</button>";
    var hoyI = hoyISO(), ayer = hoyISO(new Date(Date.now() - 864e5)), uc = ultimoCorte(S), l = [["Hoy", hoyI], ["Ayer", ayer]];
    if (uc && uc.date !== hoyI && uc.date !== ayer) l.push(["Última foto · " + fechaCorta(uc.date), uc.date]);
    var suelta = !l.some(function (x) { return x[1] === M.fecha; });
    return '<div class="ap-fechas" role="group" aria-label="Fecha">' + l.map(function (x) {
      return '<button type="button" class="chip' + (M.fecha === x[1] ? " on" : "") + '" aria-pressed="' + (M.fecha === x[1]) + '" data-f="dia:' + x[1] + '">' + esc(x[0]) + "</button>";
    }).join("") + '<button type="button" class="chip' + (suelta ? " on" : "") + '" data-f="fecha">' + icono("reloj", 14) + (suelta ? esc(fechaChip()) : "Otra") + "</button></div>";
  }
  function cab(titulo) {
    return '<div class="fm-cab"><button class="icobtn" data-f="salir" aria-label="Cerrar">' + icono("cerrar", 18) + '</button><div class="fm-tit"><b>' + esc(titulo) + '</b></div><span class="fm-hueco"></span></div>';
  }
  function pantallaMain() {
    listo(); var inf = M.kind ? infoHacienda() : {};
    var tarjeta = '<div class="ap-tarjeta">' + (M.verbo !== "entro" ? filaPos("desde", M.desde) : "") +
      (M.verbo === "movi" ? '<button type="button" class="ap-cambiar" data-f="intercambiar" aria-label="Intercambiar desde y hacia">' + icono("repetir", 18) + "</button>" : "") +
      (M.verbo !== "salio" ? filaPos("hacia", M.hacia) : "") + "</div>";
    var chip = M.kind ? '<div class="ap-tipo"><span class="chip-tipo">' + esc(chipTipo(inf)) + "</span>" +
      (inf.traspasable ? '<button type="button" class="interruptor ap-tr" role="switch" aria-checked="' + !!inf.esTr + '" data-f="traspaso"><span>' + (inf.esTr ? "Traspaso" : "Vender y comprar") + '</span><span class="pista"></span></button>' : "") + "</div>" : "";
    var ob = objetivosPosibles(), fuentes = S.fuentes.filter(function (f) { return !esFuenteAhorro(S, f.id); });
    /* 2.10.2 · Si alguna de las dos va por participaciones, sus campos salen abiertos: hacen falta. */
    if (udsObligatorias()) M.conUds = true;
    var opciones = '<div class="ap-chips ap-opciones">' +
      chipsFecha() +
      '<button type="button" class="chip' + (M.nota ? " on" : "") + '" data-f="nota">' + icono("editar", 14) + (M.nota ? esc(M.nota.slice(0, 18)) + (M.nota.length > 18 ? "…" : "") : "Nota") + "</button>" +
      (camposUdsMain() && !M.conUds ? '<button type="button" class="chip" data-f="conUds">+ Participaciones y precio</button>' : "") +
      (M.kind && feeAplica() && !M.conFee && !M.fee ? '<button type="button" class="chip" data-f="conFee">+ Comisión</button>' : "") +
      (ob.para.length || ob.sale.length ? '<button type="button" class="chip' + (M.objetivoId || M.objetivoSale ? " on" : "") + '" data-f="objetivo">' + icono("diana", 14) + (M.objetivoId || M.objetivoSale ? esc((porId(S.objetivos, M.objetivoId || M.objetivoSale) || {}).titulo || "Objetivo") : "¿Para un objetivo?") + "</button>" : "") + "</div>" +
      (M.verbo === "entro" ? '<button type="button" class="ajuste ap-ingreso" data-f="ingreso"><span class="txt"><strong>Es un ingreso</strong><small>Nómina, alquiler…</small></span><span class="interruptor" role="switch" aria-checked="' + !!M.ingreso + '"><span class="pista"></span></span></button>' +
        (M.ingreso ? '<div class="ap-chips">' + fuentes.map(function (f) { return '<button type="button" class="chip' + (M.fuenteId === f.id ? " on" : "") + '" data-f="fuente:' + f.id + '">' + icono(f.icono || "ingreso", 14) + esc(f.nombre) + "</button>"; }).join("") + "</div>" : "") : "") +
      (M.conUds ? camposUdsMain() : "") +
      (M.kind && feeAplica() && (M.conFee || M.fee) ? filaFee() : "") +
      (!pre.alGuardar && !pre.volver && (M.kind === "buy" || M.kind === "in") && !M.ingreso && !yaPeriodica() ?
        '<button type="button" class="ajuste ap-cada" data-f="cadaMes"><span class="txt"><strong>Cada mes</strong><small>El día ' + Number(M.fecha.slice(8)) + ' te preguntaré si la has hecho</small></span><span class="interruptor" role="switch" aria-checked="' + !!M.cadaMes + '"><span class="pista"></span></span></button>' : "") +
      (M.total ? '<label class="check-fila"><input type="checkbox" name="cerrarPos"' + (M.cerrar ? " checked" : "") + "><span>Ya no la tengo: cerrar la posición después</span></label>" : "");
    var ef = efecto(), conHac = M.kind && inf.conGanancia;
    var prim = !M.kind ? "Elige " + (M.verbo === "movi" ? "desde y hacia" : M.verbo === "entro" ? "hacia dónde" : "desde dónde") : conHac ? "Seguir ›" : M.buf ? "Apuntar " + dinero(centBuf(M.buf), monP(), 0) : "Apuntar";
    return cab(VERBOS[M.verbo].titulo) + '<div class="fm-cuerpo arriba ap-cuerpo"><div class="paso">' + tarjeta + chip + repetir() +
      '<div class="pantalla-num fm-num ap-num' + (M.campo === "imp" ? " on" : "") + '" id="pantalla" data-f="campo:imp">' + figura() + "</div>" +
      '<div class="fm-cuenta" id="conv">' + bajoCifra() + "</div>" + opciones + "</div></div>" +
      '<div class="fm-pie">' + (lineaPropuesta() || (ef ? '<p class="fm-efecto ap-efecto">' + ef + "</p>" : "")) + tecladoHtml() +
      '<button type="button" class="btn prim ancho' + (conHac ? "" : " hap-exito") + '" data-f="principal" id="apPrim">' + prim + "</button></div>";
  }
  function tecladoHtml() {
    return tecladoSumas();
  }
  /* «Revisa la venta» [A6] */
  function pantallaVenta() {
    listo(); var inf = infoHacienda(), q = posP(), c = M.counterId && porId(S.posiciones, M.counterId);
    var src = inf.moveInv ? c : q, mon = monP(), nat = centBuf(M.buf), enBase = inf.enBase;
    var udsCampo = inf.moveInv ? "udsSrc" : "uds", udsVal = inf.moveInv ? M.unitsSrc : M.units;
    var tiene = unidadesEn(S, src.id, ultimoCorte(S), M.fecha).unidades;
    var est = impuestoEstimado(S, inf.gid, enBase, inf.g, M.fecha);
    if (M.tributa === undefined) M.tributa = est.tributa;
    var coste = Math.max(0, enBase - inf.fd - inf.g);
    var destino = M.kind === "out" ? null : (M.kind === "sell" ? c : q);
    var resumen = "De " + src.name + " → " + (destino ? "a " + destino.name : "fuera de tus cosas");
    var aportado = M.kind === "out" ? "tu aportado baja " + eur(coste) : M.kind === "sell" ? "tu aportado baja " + eur(coste) + " y " + destino.name + " sube " + eur(enBase - inf.fd) : q.name + " empieza con " + eur(enBase) + " de coste y la ganancia de " + src.name + " tributa";
    var h = cab("Revisa la venta") + '<div class="fm-cuerpo arriba ap-cuerpo"><div class="paso ap-venta">' +
      '<p class="quiet ap-de">' + esc(resumen) + '</p><div class="cifra-grande">' + cifraPartida(nat).replace(/€/g, esc((MONEDAS[mon] || {}).simbolo || mon)) + '</div><span class="chip-tipo">' + esc(chipTipo(inf)) + "</span>" +
      (!parado(src) ? '<div class="ap-card"><div class="k">Participaciones que vendes</div>' + campoTecla(udsCampo, "Cuántas", udsVal, tiene > 0 ? "de " + numTexto(tiene) + " que tienes" : "") +
        (!inf.moveInv ? campoPrecio() : "") +
        '<p class="tiny">Con ellas la ganancia sale exacta: salen primero las más antiguas, como lo calcula Hacienda.</p></div>' : "") +
      '<div class="ap-card">' + (M.conFee || M.fee ? filaFee() : '<button type="button" class="textlink" data-f="conFee">+ Comisión</button>') + "</div>" +
      '<div class="ap-card"><div class="barra-l"><b>Ganancia y Hacienda</b><button type="button" class="interruptor" role="switch" aria-checked="' + !!M.tributa + '" data-f="tributa"><span>Tributa</span><span class="pista"></span></button></div>' +
      '<div class="hac-filas"><div><span>Te costaron</span><b class="num">' + eur(coste, 2) + '</b></div><div><span>Ganancia · ' + (inf.exacta ? "exacta" : "estimada") + '</span><b class="num ' + sgn(inf.g) + '">' + eurS(inf.g, 2) + "</b></div>" +
      (M.tributa ? '<div><span>Se llevaría Hacienda <span class="etiqueta neutra">estimación</span></span><b class="num">≈ ' + eur(est.importe, 2) + "</b></div>" : "") + "</div>" +
      (M.tributa ? (M.conTax ? campoTecla("tax", "Lo que retuvo el banco, en " + base(), M.tax, M.tax ? "Usarás esta cifra, no la estimación." : "") : '<button type="button" class="textlink" data-f="conTax">Escribir lo que retuvo el banco</button>') +
        '<p class="tiny" style="margin:6px 0 0">' + notaEstimacion(est) + "</p>" : '<p class="tiny" style="margin:6px 0 0">No tributa: no contará en tus impuestos del año.' + (est.tributa ? " Ojo: según su regla, esta posición sí tributaría." : "") + "</p>") + "</div>" +
      '<p class="ap-linea">Al apuntarla: ' + esc(aportado) + ".</p>" +
      '<div class="ap-chips ap-opciones"><button type="button" class="chip" data-f="fecha">' + icono("reloj", 14) + esc(fechaChip()) + ' ▾</button><button type="button" class="chip' + (M.nota ? " on" : "") + '" data-f="nota">' + icono("editar", 14) + (M.nota ? esc(M.nota.slice(0, 18)) : "Nota") + "</button></div>" +
      "</div></div>" +
      '<div class="fm-pie">' + (M.campo && M.campo !== "imp" ? tecladoHtml() : "") +
      '<div class="fm-acciones ap-acc"><button type="button" class="fm-atras" data-f="atras" aria-label="Volver">' + icono("atras", 20) + '</button><span></span><button type="button" class="btn prim hap-exito" data-f="apuntar">Apuntar venta</button></div></div>';
    return h;
  }
  function pintarM() {
    proponer();
    var y = $("#flujo") && $("#flujo").querySelector(".fm-cuerpo") ? $("#flujo").querySelector(".fm-cuerpo").scrollTop : 0;
    abrirFlujo(M.paso === "venta" ? pantallaVenta() : pantallaMain(), { alAccion: accion, alCambiar: cambio });
    var f = $("#flujo"); f.classList.add("ap"); f.dataset.prop = Object.keys(M.prop).map(function (k) { return k + M[k]; }).join("|");
    var cu = f.querySelector(".fm-cuerpo"); if (cu && pintarM._mantener) cu.scrollTop = y; pintarM._mantener = false;
  }
  function refrescar() {
    if (M.paso !== "main" || M.campo !== "imp") { pintarM._mantener = true; return pintarM(); }
    proponer();
    /* Si la propuesta aparece o cambia, la pantalla se vuelve a montar para que los campos la enseñen. */
    var antes = $("#flujo").dataset.prop || "", ahora = Object.keys(M.prop).map(function (k) { return k + M[k]; }).join("|");
    if (antes !== ahora) { pintarM._mantener = true; return pintarM(); }
    var pa = $("#pantalla"); if (pa) pa.innerHTML = figura();
    var cv = $("#conv"); if (cv) cv.innerHTML = bajoCifra();
    var rp = $("#flujo .ap-repetir"); if (rp) rp.hidden = !!M.buf;
    listo(); var inf = M.kind ? infoHacienda() : {}, conHac = M.kind && inf.conGanancia;
    var pr = $("#apPrim"); if (pr) pr.textContent = !M.kind ? pr.textContent : conHac ? "Seguir ›" : M.buf ? "Apuntar " + dinero(centBuf(M.buf), monP(), 0) : "Apuntar";
    var ef = $("#flujo .ap-propuesta") ? "" : efecto(), pe = $("#flujo .ap-efecto"), pie = $("#flujo .fm-pie");
    if (ef) { if (!pe) { pe = document.createElement("p"); pe.className = "fm-efecto ap-efecto"; pie.insertBefore(pe, pie.firstChild); } pe.innerHTML = ef; } else if (pe) pe.remove();
  }
  function tecla(k) {
    vibrar("ligero");
    var nombre = M.campo || "imp", clave = { imp: "buf", uds: "units", udsSrc: "unitsSrc", tax: "tax", precio: "precio", fee: "fee" }[nombre], v = M[clave] || "", maxDec = nombre === "uds" || nombre === "udsSrc" ? 6 : nombre === "precio" ? 4 : 2;
    if (clave === "units" || clave === "unitsSrc" || clave === "fee") { if (M.prop[clave]) { v = ""; delete M.prop[clave]; } M.tocado[clave] = true; }
    /* Si tecleas el precio, las propuestas dejan paso a tu precio. */
    if (nombre === "precio") Object.keys(M.prop).forEach(function (k) { if (k !== "fee") { M[k] = ""; delete M.prop[k]; } });
    v = teclaEn(v, k, maxDec, 12);
    M[clave] = v; if (nombre === "imp" || nombre === "uds" || nombre === "precio") recalcular(nombre); refrescar();
  }
  function elegirPos(rol) {
    var otroId = rol === "desde" ? M.hacia : M.desde, otro = otroId && porId(S.posiciones, otroId);
    var base0 = S.posiciones.filter(function (p) { return p.active && p.id !== otroId && (M.verbo !== "movi" || !otro || !!p.practica === !!otro.practica); });
    var render = function (q) {
      q = (q || "").trim().toLowerCase();
      var lista = base0.filter(function (p) { return !q || p.name.toLowerCase().indexOf(q) >= 0; });
      var reales = lista.filter(function (p) { return !p.practica; }), prac = lista.filter(function (p) { return p.practica; });
      var grupos = [];
      S.tipos.forEach(function (t) { var g = reales.filter(function (p) { return p.tipoId === t.id; }); if (g.length) grupos.push([t.nombre, g]); });
      var sinTipo = reales.filter(function (p) { return !porId(S.tipos, p.tipoId); }); if (sinTipo.length) grupos.push(["Sin tipo", sinTipo]);
      if (prac.length) grupos.push(["De práctica", prac]);
      var fila = function (p) { var e = hoy && hoy.v[p.id]; return '<button type="button" class="fila" data-h="elegir:' + p.id + '">' + identidadPos(p) + '<span class="txt"><strong>' + esc(p.name) + "</strong>" + (parado(p) ? "<small>" + eur(disponible(p.id), 2) + " disponibles</small>" : "") + "</span>" + (e && !parado(p) ? '<span class="der num">' + eur(e.val) + "</span>" : "") + "</button>"; };
      return grupos.map(function (g) { return '<div class="k" style="margin:14px 2px 8px">' + esc(g[0]) + '</div><div class="panel lista">' + g[1].map(fila).join("") + "</div>"; }).join("") +
        (lista.length ? "" : '<p class="quiet" style="margin:14px 2px">Nada con ese nombre.</p>') +
        '<div class="panel lista" style="margin-top:14px"><button type="button" class="fila" data-h="nueva"><span class="insignia" style="width:40px;height:40px;display:grid;place-items:center">' + icono("mas", 20) + '</span><span class="txt"><strong>Nueva posición</strong><small>Solo nombre y tipo; el resto, luego</small></span></button></div>';
    };
    abrirHoja(rol === "desde" ? "¿Desde dónde?" : "¿Hacia dónde?", '<label class="campo"><input name="q" type="search" placeholder="Buscar" autocomplete="off" aria-label="Buscar posición"></label><div id="apSel">' + render("") + "</div>", {
      alCambiar: function (e) { if (e.target.name === "q") $("#apSel").innerHTML = render(e.target.value); },
      alAccion: function (a) {
        if (a.indexOf("elegir:") === 0) { M[rol] = a.slice(7); cerrarHoja(); M.traspaso = undefined; M.tributa = undefined; M.objetivoId = ""; M.objetivoSale = ""; return pintarM(); }
        if (a === "nueva") return nuevaPosMinima(rol, otro);
      }
    });
  }
  function nuevaPosMinima(rol, otro) {
    abrirHoja("Nueva posición", campo("Nombre", texto("name", "", "Cuenta, fondo, cripto…")) +
      campo("Tipo", selector("tipoId", S.tipos.map(function (t) { return { v: t.id, t: t.nombre }; }), (S.tipos[0] || {}).id || "")) + botonera("Guardar y elegir"), {
      volver: true, foco: '[name="name"]',
      alAccion: function (a) { if (a === "__volver") elegirPos(rol); },
      alEnviar: function (f, form) {
        var nom = (f.name || "").trim(); if (!nom) return avisarCampo("name", "Ponle un nombre");
        if (!f.tipoId) return avisarCampo("tipoId", "Elige un tipo");
        var x = { id: uid("p"), createdAt: new Date().toISOString(), name: nom, tipoId: f.tipoId, providerId: null, currency: base(), precio: null, units: null, motivo: "", desc: "", cada: null, regla: null,
          icono: null, forma: null, color: null, candidata: false, practica: !!(otro && otro.practica && M.verbo === "movi"), active: true, fotos: [] };
        cerrarHoja(); cambiar(function () { S.posiciones.push(x); }, "Posición añadida: " + nom);
        M[rol] = x.id; pintarM();
      }
    });
  }
  function hojaFechaMov() {
    if (pre.fechaMax) {
      var dMin = pre.fechaMin ? hoyISO(new Date(fechaDe(pre.fechaMin).getTime() + 864e5)) : "";
      var dentro = function (v) { return v && v <= pre.fechaMax && (!pre.fechaMin || v > pre.fechaMin); };
      abrirHoja("¿Cuándo fue?", '<div class="panel lista"><button type="button" class="fila" data-h="f:' + pre.fechaMax + '"><span class="txt"><strong>El día de la foto</strong><small>' + esc(fechaLarga(pre.fechaMax)) + "</small></span></button></div>" +
        campo("Otro día", '<input type="date" name="otro" value="' + M.fecha + '" max="' + pre.fechaMax + '"' + (dMin ? ' min="' + dMin + '"' : "") + ">",
          pre.fechaMin ? "Entre el día después de la foto anterior (" + esc(fechaCorta(pre.fechaMin)) + ") y el de esta. Lo de antes ya está en la foto anterior." : "Hasta el día de la foto."), {
        alAccion: function (a) { if (a.indexOf("f:") === 0) { M.fecha = a.slice(2); cerrarHoja(); pintarM._mantener = true; pintarM(); } },
        alCambiar: function (e) { if (e.target.name !== "otro" || !e.target.value) return; if (!dentro(e.target.value)) return avisar("Esa fecha cae fuera de esta foto"); M.fecha = e.target.value; cerrarHoja(); pintarM._mantener = true; pintarM(); }
      });
      return;
    }
    var ayer = hoyISO(new Date(Date.now() - 864e5));
    abrirHoja("¿Cuándo fue?", '<div class="panel lista">' + [["hoy", "Hoy", hoyISO()], ["ayer", "Ayer", ayer]].map(function (x) { return '<button type="button" class="fila" data-h="f:' + x[2] + '"><span class="txt"><strong>' + x[1] + "</strong><small>" + fecha(x[2]) + "</small></span>" + (M.fecha === x[2] ? icono("check", 18) : "") + "</button>"; }).join("") + "</div>" +
      campo("Otro día", '<input type="date" name="otro" value="' + M.fecha + '" max="' + hoyISO() + '">'), {
      alAccion: function (a) { if (a.indexOf("f:") === 0) { M.fecha = a.slice(2); cerrarHoja(); pintarM._mantener = true; pintarM(); } },
      alCambiar: function (e) { if (e.target.name === "otro" && e.target.value && e.target.value <= hoyISO()) { M.fecha = e.target.value; cerrarHoja(); pintarM._mantener = true; pintarM(); } }
    });
  }
  function hojaNotaMov() {
    abrirHoja("Nota", campo("¿Por qué lo hiciste?", '<input name="nota" value="' + esc(M.nota) + '" maxlength="140" placeholder="' + ({ movi: "Aprovecho la caída tras resultados", entro: "Aportación de cada mes" }[M.verbo] || "Opcional") + '">') + botonera("Listo"), {
      foco: '[name="nota"]', alEnviar: function (f) { M.nota = (f.nota || "").trim(); cerrarHoja(); pintarM._mantener = true; pintarM(); }
    });
  }
  function hojaObjetivoMov() {
    var ob = objetivosPosibles(), fila = function (o, k, on) { return '<button type="button" class="fila" data-h="' + k + ":" + o.id + '"><span class="emo-fila">' + esc(o.emoji || "🎯") + '</span><span class="txt"><strong>' + esc(tituloVisible(o.titulo)) + "</strong></span>" + (on ? icono("check", 18) : "") + "</button>"; };
    abrirHoja("¿Para un objetivo?", (ob.para.length ? '<div class="k" style="margin:4px 2px 8px">Sube lo apartado para</div><div class="panel lista">' + ob.para.map(function (o) { return fila(o, "para", M.objetivoId === o.id); }).join("") + "</div>" : "") +
      (ob.sale.length ? '<div class="k" style="margin:14px 2px 8px">Sale de lo apartado para</div><div class="panel lista">' + ob.sale.map(function (o) { return fila(o, "sale", M.objetivoSale === o.id); }).join("") + "</div>" : "") +
      '<button type="button" class="btn ancho" data-h="ninguno" style="margin-top:14px">Ninguno</button>', {
      alAccion: function (a) {
        if (a === "ninguno") { M.objetivoId = ""; M.objetivoSale = ""; }
        else if (a.indexOf("para:") === 0) M.objetivoId = M.objetivoId === a.slice(5) ? "" : a.slice(5);
        else if (a.indexOf("sale:") === 0) M.objetivoSale = M.objetivoSale === a.slice(5) ? "" : a.slice(5);
        else return;
        cerrarHoja(); pintarM._mantener = true; pintarM();
      }
    });
  }
  function validar() {
    if (!listo()) { avisar(M.verbo === "movi" ? "Elige desde dónde y hacia dónde" : M.verbo === "entro" ? "Elige hacia dónde entró" : "Elige de dónde salió"); return false; }
    if (!centBuf(M.buf)) { M.campo = "imp"; refrescar(); avisar("Escribe el importe"); return false; }
    var mon = monP(); if (mon !== base() && !cambioActual(S, mon)) { avisar("Falta el cambio de " + mon + ": ponlo en Ajustes › Dinero e impuestos › Monedas"); return false; }
    var d = M.desde && porId(S.posiciones, M.desde), h = M.hacia && porId(S.posiciones, M.hacia);
    if (M.verbo === "movi" && d && h && !!d.practica !== !!h.practica) { avisar("No se puede mover dinero entre una posición de práctica y una real"); return false; }
    return true;
  }
  function apuntar() {
    if (!validar()) return;
    var x = construir(), p = posP(), cerrarla = M.total && M.cerrar, ing = null;
    if (M.ingreso && M.kind === "in") ing = { id: uid("i"), sourceId: M.fuenteId, net: x.amount, natNet: x.nat, currency: x.currency, date: x.date, gross: null, ret: null, note: x.note || "" };
    var par = M.verbo === "entro" ? { hacia: M.hacia } : M.verbo === "salio" ? { desde: M.desde } : { desde: M.desde, hacia: M.hacia };
    var guardarlo = function (xx, entrada) {
      if (!pre.volver) cerrarFlujo(); vibrar("exito");
      if (xx.traspaso != null) recordarTraspaso(porId(S.posiciones, xx.counterId), xx.traspaso);
      cambiar(function () {
        if (entrada) S.movimientos.push(entrada); S.movimientos.push(xx); aplicarMovObjetivo(S, xx, 1);
        if (ing) S.ingresos.push(ing);
        if (pre.alGuardar) pre.alGuardar(xx);
        if (M.cadaMes && (xx.kind === "buy" || xx.kind === "in") && !yaPeriodica()) {
          var meses = {}; meses[xx.date.slice(0, 7)] = "hecha";
          S.plantillas.push({ id: uid("pl"), nombre: "", posId: xx.posId, counterId: xx.counterId || null, amount: xx.amount, dia: Number(xx.date.slice(8)), desde: hoyISO(), meses: meses, fee: xx.fee || undefined });
        }
        if (cerrarla) p.active = false;
        S.settings.ultimoPar = S.settings.ultimoPar || {}; S.settings.ultimoPar[M.verbo] = par;
      }, (entrada ? "Entrada y " + MOV[xx.kind].apuntado.toLowerCase() : MOV[xx.kind].apuntado) + (ing ? " · y el ingreso" : "") + (cerrarla ? " · posición cerrada: " + p.name : ""), !!pre.volver);
      var nuevos = revisarLogros(S); if (nuevos.length) guardar();
      if (pre.volver) return pre.volver(true);
      arenaDe(xx.kind === "in" ? "entro" : xx.kind === "out" ? "salio" : "movi");
      if (nuevos.length) celebrarLogro(nuevos[0]);
    };
    /* 2.10.2 · Nunca mezclar: una posición que va por participaciones no admite un movimiento sin ellas. */
    var fp = faltanParticipaciones(S, x);
    if (fp) {
      vibrar("ligero");
      /* El teclado salta solo al campo que falta. */
      M.campo = x.kind === "move" && fp.lado === "salen" ? "udsSrc" : "uds"; M.conUds = true;
      if (typeof pintarM === "function") { pintarM._mantener = true; pintarM(); }
      return avisar("En " + fp.pos.name + " todo va con participaciones: pon cuántas " + fp.lado);
    }
    /* Nunca en negativo: si no hay bastante, se pregunta qué hacer. */
    var prob = comprobarSaldo(S, x);
    if (prob) return hojaSaldo(prob, x, guardarlo, !!pre.volver);
    /* 2.15 · Guardián: después de los avisos que impiden guardar, el que solo pregunta. */
    var raro = sospechasMovimiento(S, x), clave = JSON.stringify(raro);
    if (raro.length && M.okCifra !== clave) return hojaGuardian(raro, function () { M.okCifra = clave; apuntar(); });
    guardarlo(x);
  }
  function cambio(e) { if (e.target.name === "cerrarPos") M.cerrar = e.target.checked; }
  function accion(a, el) {
    if (a === "salir") { if (pre.volver) return pre.volver(false); cerrarFlujo(); return pintar(); }
    if (a === "pegar") { var bp = $("#flujo .fm-pegar"); if (bp) bp.remove(); return pegarImporte(); }
    if (a.indexOf("k:") === 0) return tecla(a.slice(2));
    if (a.indexOf("campo:") === 0) { M.campo = a.slice(6); pintarM._mantener = true; return pintarM(); }
    if (a.indexOf("elegir:") === 0) return elegirPos(a.slice(7));
    if (a === "intercambiar") { var t = M.desde; M.desde = M.hacia; M.hacia = t; M.traspaso = undefined; M.tributa = undefined; M.objetivoId = ""; M.objetivoSale = ""; return pintarM(); }
    if (a === "traspaso") { M.traspaso = !M.traspaso; M.tributa = undefined; vibrar("ligero"); pintarM._mantener = true; return pintarM(); }
    if (a === "tributa") { M.tributa = !M.tributa; vibrar("ligero"); pintarM._mantener = true; return pintarM(); }
    if (a === "conTax") { M.conTax = true; M.campo = "tax"; pintarM._mantener = true; return pintarM(); }
    if (a === "conFee") { M.conFee = true; M.campo = "fee"; pintarM._mantener = true; return pintarM(); }
    if (a === "feeDentro") { M.feeDentro = !M.feeDentro; pintarM._mantener = true; return pintarM(); }
    if (a === "conUds") { M.conUds = true; derivar(); M.campo = M.kind === "move" && M.counterId && !parado(porId(S.posiciones, M.counterId)) && !infoHacienda().conGanancia ? "udsSrc" : "uds"; pintarM._mantener = true; return pintarM(); }
    if (a === "fecha") return hojaFechaMov();
    if (a.indexOf("dia:") === 0) { M.fecha = a.slice(4); vibrar("ligero"); pintarM._mantener = true; return pintarM(); }
    if (a === "cadaMes") { M.cadaMes = !M.cadaMes; vibrar("ligero"); pintarM._mantener = true; return pintarM(); }
    if (a === "nota") return hojaNotaMov();
    if (a === "objetivo") return hojaObjetivoMov();
    if (a === "ingreso") { M.ingreso = !M.ingreso; if (M.ingreso && !M.fuenteId) M.fuenteId = (S.fuentes.filter(function (f) { return !esFuenteAhorro(S, f.id); })[0] || {}).id || null; vibrar("ligero"); pintarM(); var cu = $("#flujo .fm-cuerpo"); if (cu && M.ingreso) cu.scrollTop = cu.scrollHeight; return; }
    if (a.indexOf("fuente:") === 0) { M.fuenteId = a.slice(7); pintarM._mantener = true; return pintarM(); }
    if (a.indexOf("rep:") === 0) {
      var pz = a.split(":");
      if (pz[1] === "m") { var mv = porId(S.movimientos, pz[2]); if (!mv) return; var par = desdeHaciaDe(mv); M.desde = vale(par.desde) || (M.verbo === "entro" ? null : M.desde); M.hacia = vale(par.hacia) || (M.verbo === "salio" ? null : M.hacia); M.buf = centTexto(mv.nat != null ? mv.nat : mv.amount).replace(/\./g, ""); }
      else { var pl = porId(S.plantillas, pz[2]); if (!pl) return; M.hacia = vale(pl.posId); if (pl.counterId) M.desde = vale(pl.counterId); M.buf = centTexto(pl.amount).replace(/\./g, ""); }
      M.traspaso = undefined; M.tributa = undefined; M.campo = "imp"; return pintarM();
    }
    if (a === "principal") {
      if (!validar()) return;
      if (infoHacienda().conGanancia) { M.paso = "venta"; M.campo = null; return pintarM(); }
      return apuntar();
    }
    if (a === "atras") { M.paso = "main"; M.campo = "imp"; return pintarM(); }
    if (a === "apuntar") return apuntar();
  }
  function pegarImporte() {
    var poner = function (txt) {
      var m = String(txt || "").match(/-?\d[\d.,'\s]*\d|\d/), v = m ? parseNum(m[0].replace(/[\s']/g, "")) : NaN;
      if (!(v >= 0) || !isFinite(v)) return avisar("No he encontrado una cifra en lo copiado");
      M.buf = centTexto(Math.round(v * 100)).replace(/\./g, "").replace(/^0,00$/, ""); M.campo = "imp"; refrescar();
    };
    if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(poner).catch(function () { avisar("No he podido leer lo copiado"); });
    else avisar("Este navegador no deja leer lo copiado");
  }
  document.onkeydown = function (e) {
    if ($("#flujo").hidden || !$("#hoja").hidden) return;
    if (M.campo) {
      if (/^[0-9]$/.test(e.key)) { tecla(e.key); e.preventDefault(); } else if (e.key === "," || e.key === ".") { tecla(","); e.preventDefault(); }
      else if (e.key === "+" || e.key === "-") { tecla(e.key === "+" ? "+" : "−"); e.preventDefault(); }
      else if (e.key === "Backspace") { tecla("⌫"); e.preventDefault(); } else if (e.key === "Enter") { accion(M.paso === "venta" ? "apuntar" : "principal"); e.preventDefault(); }
    }
    if (e.key === "Escape") accion("salir");
  };
  /* Mantener ⌫ borra todo; mantener la cifra enseña «Pegar» */
  var fl = $("#flujo"), largo = null;
  fl.onpointerdown = function (e) {
    clearTimeout(largo);
    if (!fl.classList.contains("ap")) return;
    var borrar = e.target.closest('[data-f="k:⌫"]'), cifra = e.target.closest("#pantalla");
    if (!borrar && !cifra) return;
    largo = setTimeout(function () {
      if (borrar) { var clave = { imp: "buf", uds: "units", udsSrc: "unitsSrc", tax: "tax", precio: "precio" }[M.campo || "imp"]; M[clave] = ""; if (clave !== "unitsSrc" && clave !== "tax") recalcular(M.campo || "imp"); return refrescar(); }
      var vieja = fl.querySelector(".fm-pegar"); if (vieja) vieja.remove();
      var b = document.createElement("button"); b.type = "button"; b.className = "fm-pegar"; b.dataset.f = "pegar"; b.textContent = "Pegar";
      cifra.parentNode.insertBefore(b, cifra); setTimeout(function () { if (b.parentNode) b.remove(); }, 4000);
    }, 500);
  };
  fl.onpointerup = fl.onpointercancel = fl.onpointerleave = function () { clearTimeout(largo); };
  fl.ontouchstart = fl.ontouchend = null;
  pintarM();
}

/* ---------- Eventos ---------- */

/* 2.12 · Aportación periódica: confirmar, cambiar la cantidad o saltar el mes. */
function datosAportacion(plId) {
  var x = aportacionesPendientes(S).filter(function (z) { return z.pl.id === plId; })[0]; if (!x) return null;
  var p = porId(S.posiciones, x.pl.posId), mon = p.currency || base(), rate = mon !== base() ? cambioActual(S, mon) || 1 : 1;
  return { pl: x.pl, p: p, fecha: x.fecha, mes: x.fecha.slice(0, 7), mon: mon, nat: mon !== base() ? Math.round(x.pl.amount / rate) : x.pl.amount };
}
function abrirAportacion(d, conImporte) {
  var pl = d.pl;
  flujoMovimiento(pl.counterId ? "buy" : "in", { verbo: pl.counterId ? "movi" : "entro", desde: pl.counterId || null, hacia: pl.posId, fecha: d.fecha, fee: pl.fee,
    buf: conImporte ? centTexto(d.nat).replace(/\./g, "") : "", alGuardar: function () { responderAportacion(S, pl.id, d.mes, "hecha"); } });
}
function aportacionHecha(plId) {
  var d = datosAportacion(plId); if (!d) return pintar();
  /* Con participaciones hay que verlas antes de guardar: se abre ya rellenado. */
  var origen = d.pl.counterId && porId(S.posiciones, d.pl.counterId);
  if (porParticipaciones(S, d.p) || (origen && porParticipaciones(S, origen))) return abrirAportacion(d, true);
  var x = { id: uid("m"), createdAt: new Date().toISOString(), date: d.fecha, kind: d.pl.counterId ? (esParado(S, origen) && !esParado(S, d.p) ? "buy" : "move") : "in",
    posId: d.pl.posId, counterId: d.pl.counterId || null, amount: d.pl.amount, currency: d.mon, nat: d.mon !== base() ? d.nat : null, units: null, gain: null, note: d.pl.nombre || "" };
  if (d.pl.fee > 0) x.fee = d.pl.fee;
  /* 2.26 · Si después del día de la aportación ya hiciste una foto tecleando lo que vale, ese valor ya la contaba:
     el movimiento queda antes de la foto y solo sube lo aportado. Las que lleva Yahoo siguen igual: su foto no la conocía. */
  var uc = ultimoCorte(S), yaEsta = !!(uc && d.fecha <= uc.date && uc.v[d.p.id] && !uc.v[d.p.id].stale && !cuentaYahoo(S, d.p) && (!origen || (esParado(S, origen) && uc.v[origen.id] && !uc.v[origen.id].stale)));
  if (yaEsta) x.createdAt = d.fecha + "T00:00:00.000Z"; var sube = yaEsta && !esParado(S, d.p) ? x.amount + comisionDe(x) : 0;
  var aFoto = function (c) { var e = S.cortes.filter(function (q) { return q.id === uc.id; })[0]; if (e && e.v[d.p.id]) e.v[d.p.id].inv = Math.max(0, e.v[d.p.id].inv + c); };
  var guardarlo = function (xx, entrada) {
    var ids = [xx.id].concat(entrada ? [entrada.id] : []);
    cambiar(function () { if (entrada) S.movimientos.push(entrada); S.movimientos.push(xx); if (sube) aFoto(sube); responderAportacion(S, d.pl.id, d.mes, "hecha"); }, null, true);
    var nuevos = revisarLogros(S); if (nuevos.length) guardar();
    pintar(); vibrar("exito");
    avisar("Apuntada: " + eur(xx.amount, 2) + " a " + d.p.name + (xx.fee ? " · comisión " + eur(xx.fee, 2) : "") + (yaEsta ? ". Tu foto del " + fechaCorta(uc.date) + " ya la contaba" : ""), function () {
      cambiar(function () { S.movimientos = S.movimientos.filter(function (m) { return ids.indexOf(m.id) < 0; }); if (sube) aFoto(-sube); responderAportacion(S, d.pl.id, d.mes, null); }, "Deshecho");
    });
    if (nuevos.length) celebrarLogro(nuevos[0]);
  };
  var prob = yaEsta ? null : comprobarSaldo(S, x);
  if (prob) return hojaSaldo(prob, x, guardarlo);
  guardarlo(x);
}
function aportacionNo(plId) {
  var d = datosAportacion(plId); if (!d) return pintar();
  cambiar(function () { responderAportacion(S, plId, d.mes, "no"); }, null, true); pintar();
  avisar("Este mes no. El que viene te vuelvo a preguntar", function () { cambiar(function () { responderAportacion(S, plId, d.mes, null); }, "Deshecho"); });
}
function hojaAportacion(plId) {
  var d = datosAportacion(plId); if (!d) return pintar();
  abrirHoja("Tu aportación", '<p class="flujo-sub" style="margin-top:0">' + eur(d.pl.amount, 2) + " a <b>" + esc(d.p.name) + "</b> · día " + d.pl.dia + "</p>" + botonesAportacion(plId, "data-h"), {
    alAccion: function (a) { irTarea(a); }
  });
}
/* 2.12 · Asistente: los puntos de partida pendientes, uno por pantalla. */
function asistentePartidas(hechas, saltadas) {
  saltadas = saltadas || {}; hechas = hechas || 0;
  var l = partidasPendientes(S).filter(function (p) { return !saltadas[p.id]; });
  if (!l.length) { cerrarHoja(); pintar(); return avisar(hechas ? (hechas === 1 ? "Punto de partida fijado" : hechas + " puntos de partida fijados") : "No queda ninguno pendiente"); }
  var p = l[0];
  hojaPartida(p, null, { n: hechas + Object.keys(saltadas).length + 1, total: hechas + Object.keys(saltadas).length + l.length,
    hecho: function () { asistentePartidas(hechas + 1, saltadas); }, saltar: function () { saltadas[p.id] = true; asistentePartidas(hechas, saltadas); } });
}
/* 2.13 · Cobros periódicos (custodia, mantenimiento) desde «Lo próximo». */
function datosCargo(posId) { return cargosPendientes(S).filter(function (x) { return x.pos.id === posId; })[0] || null; }
function apuntarCargo(x, importe) {
  var m = { id: uid("m"), createdAt: new Date().toISOString(), date: x.fecha, kind: "out", cargo: true, comPos: x.pos.id, posId: x.de.id, counterId: null, amount: importe, currency: base(), nat: null, units: null, gain: null, note: "Comisión de " + x.pos.name };
  var mon = x.de.currency || base(); if (mon !== base()) { var rt = cambioActual(S, mon) || 1; m.currency = mon; m.nat = Math.round(importe * rt); }
  /* Si desde que tocaba ya hiciste una foto, tu saldo de la foto ya la descontaba: no se resta otra vez. */
  var uc = ultimoCorte(S); if (uc && x.fecha <= uc.date) m.createdAt = x.fecha + "T00:00:00.000Z";
  var prob = m.createdAt.slice(0, 10) === x.fecha && uc && x.fecha <= uc.date ? null : comprobarSaldo(S, m);
  var guardarlo = function (xx, entrada) {
    var ids = [xx.id].concat(entrada ? [entrada.id] : []);
    cambiar(function () { if (entrada) S.movimientos.push(entrada); S.movimientos.push(xx); responderCargo(S, x.pos.id, x.fecha, xx.id); }, null, true); pintar();
    avisar("Apuntada la comisión: " + eur(xx.amount, 2), function () {
      cambiar(function () { S.movimientos = S.movimientos.filter(function (y) { return ids.indexOf(y.id) < 0; }); responderCargo(S, x.pos.id, x.fecha, null); }, "Deshecho");
    });
  };
  if (prob) return hojaSaldo(prob, m, guardarlo);
  guardarlo(m);
}
function cargoOk(posId) { var x = datosCargo(posId); if (!x) return pintar(); apuntarCargo(x, x.importe); }
function cargoOtra(posId) {
  var x = datosCargo(posId); if (!x) return pintar();
  abrirHoja("¿Cuánto te cobraron?", campo("Comisión de " + x.pos.name, importe("amount", x.importe), "Desde " + x.de.name) + botonera("Apuntar"), {
    foco: '[name="amount"]',
    alEnviar: function (f) { var c = aCent(f.amount); if (!c) return avisarCampo("amount", "Escribe el importe"); cerrarHoja(); apuntarCargo(x, c); }
  });
}
function cargoNo(posId) {
  var x = datosCargo(posId); if (!x) return pintar();
  cambiar(function () { responderCargo(S, posId, x.fecha, "no"); }, null, true); pintar();
  avisar("Anotado: esta vez no", function () { cambiar(function () { responderCargo(S, posId, x.fecha, null); }, "Deshecho"); });
}
function hojaCargo(posId) {
  var x = datosCargo(posId); if (!x) return pintar();
  abrirHoja("Comisión periódica", '<p class="flujo-sub" style="margin-top:0">≈ ' + eur(x.importe, 2) + " por <b>" + esc(x.pos.name) + "</b> · desde " + esc(x.de.name) + "</p>" + botonesCargo(posId, "data-h"), {
    alAccion: function (a) { irTarea(a); }
  });
}
var ACC = {
  cargoSi: hojaCargo, cargoOk: cargoOk, cargoOtra: cargoOtra, cargoNo: cargoNo,
  apoSi: hojaAportacion, apoOk: aportacionHecha, apoOtra: function (id) { var d = datosAportacion(id); if (d) abrirAportacion(d, false); }, apoNo: aportacionNo,
  partidas: function () { asistentePartidas(); }, proximoTodo: hojaProximo,
  tab: function (x) { irA(x); }, rueda: function () { abrirRuedaFija(); },
  sub: function (x) { ACC_EXTRA.pagina(x); },
  agrupar: function (x) { ui.agrupar = x; pintar(); },
  hacienda: function () { ui.hacienda = !ui.hacienda; pintar(); },
  otrasMonedas: hojaOtrasMonedas, que: hojaQue,
  nuevaPos: function () { hojaPosicion(null); }, verPos: hojaVerPos,
  corte: function () { flujoCorte(); },
  copia: function () { guardarCopia(false); }, mudanza: function () { guardarCopia(true); }, recibir: recibirArchivo,
  monedas: function () { hojaMonedas(); }, perfiles: hojaPerfiles, parametros: hojaParametros, tema: hojaTema, fondo: function () { hojaFondo(); },
  proximoMes: function () { hojaProximoMes(); },
  movimiento: function () { S.settings.reducirMovimiento = !S.settings.reducirMovimiento; guardar(); pintar(); },
  sonidoEntrada: function () { S.settings.sonidoEntrada = S.settings.sonidoEntrada === false; guardar(); pintar(); if (S.settings.sonidoEntrada) sonarMomento("foto"); },
  contraste: function () { S.settings.contraste = !S.settings.contraste; guardar(); pintar(); vibrar("ligero"); },
  vibracion: function () { S.settings.vibracion = S.settings.vibracion === false; guardar(); pintar(); vibrar("ligero"); },
  vaciar: hojaVaciar, borrarTodo: hojaBorrarTodo, cortes: function () { hojaCortes(); }, lista: hojaLista, plantillas: hojaPlantillas, plantilla: usarPlantilla,
  mov: function (k) { flujoMovimiento(k || null); }, editMov: function (id) { hojaMovimiento(null, porId(S.movimientos, id)); },
  nuevoIng: function () { hojaIngreso(null); }, editIng: function (id) { hojaIngreso(porId(S.ingresos, id)); },
  anioIng: function (y) { ui.anioIng = y; pintar(); },
  recordatorio: function () { hojaRecordatorio(); }, nombre: hojaNombre
};
Object.assign(ACC, ACC_EXTRA);

document.addEventListener("click", function (e) {
  var h = e.target.closest("#hoja [data-h]");
  if (h) {
    var a = h.dataset.h, form = $("#hoja form");
    if (a === "__cerrar") return cerrarHoja();
    if (a.indexOf("sel:") === 0) { var p = a.split(":"); marcarSelector(p[1], p.slice(2).join(":")); }
    if (hojaActual && hojaActual.alAccion) hojaActual.alAccion(a, h, form);
    return;
  }
  var b = e.target.closest("[data-a]");
  if (b && !b.closest("#hoja")) {
    var partes = b.dataset.a.split(":"), fn = ACC[partes[0]];
    if (fn) fn(partes.slice(1).join(":"), b);
  }
});
function teclasGlobales(e) { if (e.key === "Escape" && hojaActual) cerrarHoja(); }

/* Hoja que sigue al dedo: hacia abajo baja contigo y se cierra si pasas el umbral o la sueltas rápido;
   hacia arriba cuesta cada vez más, como un muelle, hasta que no da más. Al soltar vuelve a su sitio. */
/* Barras deslizantes (planificador, tamaño, giro, simulador): con el dedo, un toque suelto sobre la barra
   no cambia el valor (en Android salta al punto tocado, y pasa al desplazar la hoja). Hay que arrastrarla. */
function guardaBarras() {
  var b = null;
  document.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" || !e.target.matches || !e.target.matches("input[type=range]")) { b = null; return; }
    b = { el: e.target, v0: e.target.value, x: e.clientX, movido: false };
  }, true);
  document.addEventListener("pointermove", function (e) { if (b && Math.abs(e.clientX - b.x) > 6) b.movido = true; }, true);
  var fin = function () {
    if (!b) return; var x = b; b = null;
    if (!x.movido && x.el.value !== x.v0) { x.el.value = x.v0; x.el.dispatchEvent(new Event("input", { bubbles: true })); x.el.dispatchEvent(new Event("change", { bubbles: true })); }
  };
  document.addEventListener("pointerup", fin, true);
  document.addEventListener("pointercancel", fin, true);
}
/* No hay bastante: ni el banco puede quedar en negativo ni se puede vender más de lo que hay.
   Opciones: apuntar solo lo que hay, decir que entró dinero (en una cuenta) o actualizar su valor (en una inversión). */
function hojaSaldo(prob, x, guardarlo, enFoto) {
  var n = prob.pos.name, partes = prob.tipo === "participaciones";
  var txtDisp = partes ? numTexto(prob.disponible) + " participaciones" : eur(prob.disponible, 2);
  var cuerpo = '<p>' + (prob.tipo === "dinero" ? "En <b>" + esc(n) + "</b> solo hay <b class=\"num\">" + txtDisp + "</b> y quieres sacar <b class=\"num\">" + eur(prob.pide, 2) + "</b>. Una cuenta no puede quedar en negativo." :
      prob.tipo === "valor" ? "<b>" + esc(n) + "</b> vale <b class=\"num\">" + txtDisp + "</b> según tu última foto y tus movimientos, y quieres sacar <b class=\"num\">" + eur(prob.pide, 2) + "</b>." :
      "De <b>" + esc(n) + "</b> tienes <b class=\"num\">" + txtDisp + "</b> y quieres sacar <b class=\"num\">" + numTexto(prob.pide) + "</b>.") + "</p>" +
    '<p class="tiny">Cuenta con tu última foto y lo que has apuntado después.</p><div class="botones-col">' +
    /* 2.4 · 5.4 [C3]: el principal es siempre «Cambiar el importe»; lo demás, secundario. */
    '<button type="button" class="btn prim ancho" data-h="__cerrar">Cambiar el importe</button>' +
    (prob.disponible > 0 ? '<button type="button" class="btn ancho" data-h="ajustar">Apuntar solo ' + (partes ? numTexto(prob.disponible) + " participaciones" : eur(prob.disponible, 2)) + "</button>" : "") +
    (prob.tipo === "valor" && enFoto ? '<button type="button" class="btn ancho" data-h="igualFoto">Ha subido: apuntarlo y poner lo que vale en la foto</button>' :
      prob.tipo !== "dinero" && !enFoto ? '<button type="button" class="btn ancho" data-h="actualizar">' + (partes ? "Corregir sus participaciones" : "Ha subido: actualizar lo que vale") + "</button>" : "") +
    (prob.tipo === "dinero" ? '<button type="button" class="textlink" data-h="entroConf" style="margin-top:6px">Me entró dinero: apuntar la entrada…</button>' : "") + "</div>";
  abrirHoja("No hay bastante", cuerpo, {
    alAccion: function (a) {
      if (a === "ajustar") {
        cerrarHoja();
        if (partes) { var f = prob.disponible / prob.pide; if (x.kind === "move") x.unitsSrc = prob.disponible; else x.units = prob.disponible; x.amount = Math.round(x.amount * f); if (x.nat != null) x.nat = Math.round(x.nat * f); }
        else { var f2 = prob.disponible / x.amount; x.amount = prob.disponible; if (x.nat != null) x.nat = Math.round(x.nat * f2); if (x.gain != null) x.gain = Math.round(x.gain * f2); if (x.tax != null && !x.taxManual) x.tax = Math.round(x.tax * f2); }
        return guardarlo(x);
      }
      if (a === "entroConf") return abrirHoja("¿Apuntar la entrada?", '<p>Se apuntará una entrada de <b class="num">' + eur(prob.falta, 2) + "</b> en <b>" + esc(n) + "</b>.</p>" +
        '<div class="botonera"><button type="button" class="btn" data-h="cancelar">Cancelar</button><button type="button" class="btn prim" data-h="entro">Apuntar entrada</button></div>', { alAccion: function (a2) { if (a2 === "cancelar") return hojaSaldo(prob, x, guardarlo, enFoto); if (a2 === "entro") { cerrarHoja(); var ent2 = { id: uid("m"), createdAt: new Date(Date.parse(x.createdAt || new Date().toISOString()) - 1).toISOString(), date: x.date, kind: "in", posId: prob.posId, counterId: null, amount: prob.falta, currency: base(), nat: null, units: null, gain: null, note: "Entrada para cubrir: " + (x.note || MOV[x.kind].corto.toLowerCase()) }; return guardarlo(x, ent2); } } });
      if (a === "entro") {
        cerrarHoja();
        var ent = { id: uid("m"), createdAt: new Date(Date.parse(x.createdAt || new Date().toISOString()) - 1).toISOString(), date: x.date, kind: "in", posId: prob.posId, counterId: null,
          amount: prob.falta, currency: base(), nat: null, units: null, gain: null, note: "Entrada para cubrir: " + (x.note || MOV[x.kind].corto.toLowerCase()) };
        return guardarlo(x, ent);
      }
      if (a === "igualFoto") { cerrarHoja(); return guardarlo(x); }
      if (a === "actualizar") { cerrarHoja(); cerrarFlujo(); avisar("Actualiza " + n + " y vuelve a apuntar el movimiento"); return flujoCorte([prob.posId]); }
    }
  });
}

/* ¿La ventana de la app llega al borde de abajo de la pantalla? En algunas versiones de iOS, la app instalada
   no llega (iOS se queda la franja de la raya de inicio). Se mide y la barra se coloca en consecuencia. */
function medirPieIOS() {
  var inst = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone;
  var vertical = window.innerHeight > window.innerWidth, hueco = inst && vertical && screen.height ? screen.height - window.innerHeight : 0;
  document.documentElement.classList.toggle("ios-reservado", hueco > 20 && hueco < 140);
}
window.addEventListener("resize", medirPieIOS);
window.addEventListener("orientationchange", function () { setTimeout(medirPieIOS, 300); });
function arrastreHoja() {
  var h = $("#hoja"), y0 = null, t0 = 0, d = 0, activo = false;
  /* Si ya has escrito algo en la hoja, deslizar el contenido hacia abajo no la cierra (perderías lo escrito):
     solo se cierra desde el asa de arriba o con Cancelar. */
  /* Solo cuenta en hojas con botón de guardar: las que guardan al momento (tamaño, giro, notas del lienzo) no tienen nada que perder. */
  h.addEventListener("input", function (e) { if (e.target.matches("input:not([type=range]):not([type=search]), textarea, select") && h.querySelector("button[type=submit]")) h.dataset.sucio = "1"; });
  h.addEventListener("touchstart", function (e) {
    if (e.touches.length > 1 || e.target.closest("input[type=range], .tablero, textarea, #cmSvg")) return;
    var enCab = e.target.closest(".asa, .hoja-cab");
    if (!enCab && (h.scrollTop > 0 || h.dataset.sucio)) return;
    y0 = e.touches[0].clientY; t0 = Date.now(); d = 0; activo = !!enCab;
  }, { passive: true });
  h.addEventListener("touchmove", function (e) {
    if (y0 == null) return;
    var dy = e.touches[0].clientY - y0;
    if (!activo) { if (dy > 6 && h.scrollTop <= 0) { activo = true; y0 = e.touches[0].clientY; dy = 0; } else if (dy < -6) { y0 = null; return; } else return; }
    d = dy > 0 ? dy * 0.92 : -Math.min(26, 26 * (1 - Math.exp(dy / 90)));
    h.style.transition = "none"; h.style.transform = "translateY(" + d + "px)";
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  h.addEventListener("touchend", function () {
    if (y0 == null) return;
    var v = d / Math.max(1, Date.now() - t0);
    h.style.transition = ""; y0 = null;
    if (activo && (d > 120 || (d > 40 && v > 0.6))) { h.style.transform = ""; cerrarHoja(); }
    else h.style.transform = "";
    activo = false; d = 0;
  });
}

/* ---------- Arranque ---------- */

function arrancar() {
  S = cargar();
  aplicarTema();
  /* Tocar fuera de una hoja con algo escrito no la cierra: avisa, y la ✕ o Cancelar sí la cierran. */
  $("#velo").onclick = function () { if (Date.now() - (window._hojaAbiertaEn || 0) < 450) return; /* el clic del mismo toque que abrió la hoja no la cierra */ if ($("#hoja").dataset.sucio) { vibrar("ligero"); return avisar("Tienes algo sin guardar. Para salir sin guardar, toca la ✕"); } cerrarHoja(); };
  montarVolverAjustes(); montarDeslizarPestanas(); montarBordes(); montarDeslizFilas(); montarFoco(); montarPasoFichas(); montarSumas(); montarAtras();
  montarArrastre();
  document.onkeydown = teclasGlobales;
  /* Deslizar la hoja hacia abajo la cierra */
  arrastreHoja();
  guardaBarras();
  medirPieIOS();

  var carga = $("#carga"), frio = !sessionStorage.getItem("m1m0ney2.sesion");
  sessionStorage.setItem("m1m0ney2.sesion", "1");
  /* Primero la animación (con «Toca para entrar» si hace falta para el sonido) y después el cerrojo. */
  var conLlave = !!cerrojoConf();
  var motivo = motivoCinematica();
  var mostrar = function () {
    $("#app").hidden = false;
    if (!S) { S = estadoVacio(); }
    aplicarTexto();
    var alturaAntes = S.onboarded ? recordarDonde() : (_dondeListo = true, null); /* 2.19 · vuelve a donde estabas */
    var seguir = function () { if (!S.onboarded) flujoBienvenida(); else { pintar(true); volverDonde(alturaAntes); alturaAntes = null; } };
    /* 1,5 s de carga con el logo (desde que se abre la app) y luego la animación o, sin ella, el cerrojo. */
    /* Cinemática: 1,5 s de logo y la animación. El resto de aperturas: logo 0,3 s y fundido de 300 ms [A10]. */
    secuenciaEntrada(motivo, seguir, (motivo ? 1500 : 300) - (window.performance ? performance.now() : 0));
    try { localStorage.setItem("m1m0ney2.ultimaApertura", hoyISO()); } catch (e) {}
    setTimeout(function () { carga.remove(); }, 50);
    /* Tras recargar ya no hay «Deshacer» posible: la copia interna de vaciar o restaurar sobra. */
    try { localStorage.removeItem(KEY_DESHACER); } catch (e) {}
    limpiarFotos();
    if (S.onboarded && revisarLogros(S).length) guardar();
    setTimeout(function () { refrescarPreciosVivos(true); }, 900);
    if (window._datosRescatados) setTimeout(function () { avisar("No pude leer tus datos guardados. Los he apartado intactos; restaura tu última copia en Ajustes › Copias y datos › Copia"); }, 1200);
  };
  vigilarCerrojo(); vigilarHapticos(); vigilarSelects(); montarToqueLargo();
  /* Entrada corta (0,25 s) los días normales; la cinemática, solo la primera vez, tras una actualización o el día de un logro. */
  mostrar();

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  if ("serviceWorker" in navigator && window.isSecureContext) navigator.serviceWorker.register("sw.js").catch(function () {});
  /* El cielo y el tema siguen a la hora sin recargar */
  var ultimaFranja = franja().id;
  setInterval(function () { if (franja().id !== ultimaFranja && $("#flujo").hidden) { ultimaFranja = franja().id; pintar(); } }, 60000);
  window.addEventListener("storage", function (e) { if (e.key === KEY && e.newValue) { S = sanear(JSON.parse(e.newValue)); pintar(); } });
}
if (typeof window !== "undefined" && typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrancar); else arrancar();
}
