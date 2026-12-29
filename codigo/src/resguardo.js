/* =========================================================================
   2.28 · Resguardo
   · Versiones anteriores: cómo estaban tus datos los últimos tres días en que cambiaste algo, y antes de sustituirlos o vaciarlos.
   · Copia comprobada: al hacerla, se vuelve a abrir y se compara con lo que hay.
   · Tablas para Excel: eliges qué, de cuándo y con qué columnas.
   Las versiones viven en su propia base de datos de este móvil: no viajan en copias y «Borrar todo» se las lleva.
   ========================================================================= */
var DB_VERSIONES = "m1m0ney2-versiones", _dbV = null;
function txVersion(modo, fn) {
  if (!window.indexedDB) return Promise.reject(new Error("sin base"));
  if (!_dbV) _dbV = new Promise(function (ok, mal) { var r = indexedDB.open(DB_VERSIONES, 1); r.onupgradeneeded = function () { r.result.createObjectStore("v", { keyPath: "id" }); }; r.onsuccess = function () { r.result.onversionchange = function () { r.result.close(); _dbV = null; }; ok(r.result); }; r.onerror = function () { _dbV = null; mal(r.error); }; });
  return _dbV.then(function (d) { return new Promise(function (ok, mal) { var t = d.transaction("v", modo), q = fn(t.objectStore("v")); t.oncomplete = function () { ok(q && q.result); }; t.onerror = t.onabort = function () { mal(t.error); }; }); });
}
function versionesLista() { return txVersion("readonly", function (s) { return s.getAll(); }).then(function (l) { return (l || []).sort(function (a, b) { return a.id < b.id ? 1 : -1; }); }); }
/* Lo que cuenta para decidir si dos versiones son la misma: los datos, no los ajustes ni la hora de guardado */
function firmaDatos(st) { var o = Object.assign({}, st); delete o.settings; delete o.updatedAt; delete o.lastBackup; delete o.dibujos; return JSON.stringify(o); }
/* antes: motivo («de vaciar», «de sustituir»…) o vacío si es la del día. Tres del día y dos de antes de un cambio grande. */
function guardarVersion(texto, antes) {
  var st = null; try { st = JSON.parse(texto); } catch (e) {} if (!st || !(st.posiciones || []).length || !st.updatedAt) return Promise.resolve(false);
  var f = firmaDatos(st);
  return versionesLista().then(function (l) {
    var igual = l.filter(function (x) { return x.firma === f && !!x.antes === !!antes; })[0], clase = l.filter(function (x) { return !!x.antes === !!antes && x !== igual; }), sobran = clase.slice((antes ? 2 : 3) - 1);
    return txVersion("readwrite", function (s) { if (igual) s.delete(igual.id); sobran.forEach(function (x) { s.delete(x.id); }); return s.put({ id: st.updatedAt + (antes ? "*" : ""), json: texto, firma: f, antes: antes || "" }); });
  }).then(function () { return true; }).catch(function () { return false; });
}
/* Lo llama guardar() justo antes del primer cambio de cada día */
function versionDelDia(st) {
  if (typeof indexedDB === "undefined" || !st.updatedAt || !(fechaLocal(st.updatedAt) < hoyISO())) return;
  var t = null; try { t = localStorage.getItem(KEY); } catch (e) {} if (t) guardarVersion(t);
}
function versionAhora(antes) { var t = null; try { t = localStorage.getItem(KEY); } catch (e) {} return t ? guardarVersion(t, antes) : Promise.resolve(false); }
function perdidasDesde(N) {
  var falta = function (k) { var hay = {}; (N[k] || []).forEach(function (x) { hay[x.id] = 1; }); return (S[k] || []).filter(function (x) { return !hay[x.id]; }).length; };
  var m = falta("movimientos"), c = falta("cortes"), i = falta("ingresos"), p = falta("posiciones"), o = falta("objetivos");
  return [m ? m + (m === 1 ? " movimiento" : " movimientos") : "", c ? c + (c === 1 ? " foto del mes" : " fotos del mes") : "", i ? i + (i === 1 ? " ingreso" : " ingresos") : "", p ? p + (p === 1 ? " posición" : " posiciones") : "", o ? o + (o === 1 ? " objetivo" : " objetivos") : ""].filter(Boolean);
}
function hojaVersiones() {
  versionesLista().then(function (l) {
    l = l.map(function (x) { try { return { x: x, st: sanear(JSON.parse(x.json)) }; } catch (e) { return null; } }).filter(Boolean);
    abrirHoja("Versiones anteriores", '<p class="flujo-sub" style="margin-top:0">Cómo estaban tus datos los últimos días en que cambiaste algo. Se guardan solas, en este móvil.</p>' +
      (l.length ? '<div class="panel lista">' + l.map(function (v, k) {
        var t = totales(v.st, ultimoCorte(v.st)), d = v.x.id.replace("*", "");
        return '<button type="button" class="fila" data-h="v:' + k + '">' + insignia(v.x.antes ? "aviso" : "reloj", "cuadrado", v.x.antes ? 8 : 7, 36) + '<span class="txt"><strong>' + (v.x.antes ? "Antes " + esc(v.x.antes) : fecha(fechaLocal(d))) + "</strong><small>" + (v.x.antes ? fecha(fechaLocal(d)) + " · " : "") + v.st.posiciones.length + " posiciones · " + v.st.movimientos.length + ' movimientos</small></span><span class="der"><span class="num">' + eur(t.val) + "</span><small>última foto</small></span></button>"; }).join("") + "</div>" :
        '<div class="nota">Aún no hay ninguna. La primera se guarda sola el próximo día que cambies algo.</div>') +
      '<p class="tiny">Guardo las tres últimas. No sustituyen a tu copia: si pierdes el móvil, se pierden con él. Las fotos que hayas borrado pueden no volver.</p>', {
      alAccion: function (a) { if (a.indexOf("v:") !== 0) return; var v = l[+a.slice(2)]; previsualizarImport({ tipo: "version", datos: v.st, cuando: fechaLocal(v.x.id.replace("*", "")) }); }
    });
  }).catch(function () { avisar("Este navegador no deja guardar versiones"); });
}
ACC_EXTRA.versiones = hojaVersiones;

/* ---------- 91 · La copia, comprobada ---------- */
/* Compara lo que hay con lo que sale al abrir la copia. grave: cifras o registros que no vuelven. */
function compararCopia(A, B) {
  var mal = [], suma = function (l, k) { return l.reduce(function (a, x) { return a + (x[k] || 0); }, 0); };
  [["posiciones", "posiciones"], ["cortes", "fotos del mes"], ["movimientos", "movimientos"], ["ingresos", "ingresos"], ["objetivos", "objetivos"], ["ideas", "ideas"], ["tipos", "tipos"], ["familias", "familias"], ["proveedores", "proveedores"]].forEach(function (x) { if ((A[x[0]] || []).length !== (B[x[0]] || []).length) mal.push(x[1]); });
  if (suma(A.movimientos, "amount") !== suma(B.movimientos, "amount")) mal.push("importes de los movimientos"); if (suma(A.ingresos, "net") !== suma(B.ingresos, "net")) mal.push("importes de los ingresos");
  var ca = cortesOrdenados(A), cb = cortesOrdenados(B); if (ca.some(function (c, i) { var t = totales(A, c), u = cb[i] && totales(B, cb[i]); return !u || u.val !== t.val || u.inv !== t.inv; })) mal.push("cifras de las fotos del mes");
  return mal;
}
function comprobarCopia(zip, nFotos) {
  return leerZip(zip).then(function (e) { var r = desdeZip(e), mal = compararCopia(S, sanear(r.estado)); if (Object.keys(r.fotos || {}).length !== nFotos) mal.push("fotos"); return { ok: !mal.length, mal: mal }; }).catch(function () { return { ok: false, mal: ["el archivo entero"] }; });
}

/* ---------- Tablas para Excel ---------- */
var KEY_EXCEL = "m1m0ney2.excel";
function tablasExcel() {
  var nom = function (l, id) { var x = porId(l, id); return x ? x.nombre || x.name : ""; }, B = S.settings.base, en = function (d, r) { return (!r.desde || d >= r.desde) && (!r.hasta || d <= r.hasta); }, pc = function (v) { return v == null || !isFinite(v) ? "" : cNum(Math.round(v * 100) / 100); };
  var cs = cortesOrdenados(S), uc = estadoAlDia(S), real = function (id) { return !esPractica(S, id); }, txt = function (s) { s = String(s || ""); return /^[=+\-@]/.test(s) ? " " + s : s; };
  return [
    { id: "evolucion", ic: "grafica", t: "Tu patrimonio, mes a mes", x: "Una línea por foto", fechas: true, cols: ["Fecha", "Patrimonio €", "Aportado €", "Beneficio €", "Beneficio %", "Cambio €", "Cambio tuyo €", "Cambio del mercado €", "Nota"],
      filas: function (r) { return cs.map(function (c, k) { var t = totales(S, c), ch = k ? cambioEntre(S, cs[k - 1], c) : null; return [c.date, cEuros(t.val), cEuros(t.inv), cEuros(t.ben), pc(t.rate), ch ? cEuros(ch.total) : "", ch ? cEuros(ch.tuyo) : "", ch ? cEuros(ch.mercado) : "", txt(c.note)]; }).filter(function (f) { return en(f[0], r); }); } },
    { id: "posiciones", ic: "patrimonio", t: "Lo que tienes hoy", x: "Una línea por posición", cols: ["Posición", "Familia", "Tipo", "Dónde", "Moneda", "Vale hoy €", "Aportado €", "Ganancia €", "Ganancia %", "% del total", "Participaciones", "Precio medio", "Por qué la tienes"],
      filas: function () { if (!uc) return []; var t = totales(S, uc); return filasVisibles(S, uc).sort(function (a, b) { return b.val - a.val; }).map(function (r) { var p = r.pos, pa = esParado(S, p), pm = pa ? null : precioMedio(S, p, uc), ud = uc.v[p.id] && uc.v[p.id].units; return [txt(p.name), (familiaDe(S, p) || {}).nombre || "", nom(S.tipos, p.tipoId), nom(S.proveedores, p.providerId), p.currency || B, cEuros(r.val), cEuros(r.inv), pa ? "" : cEuros(r.ben), pa || !r.inv ? "" : pc(r.ben / r.inv * 100), pc(t.val ? r.val / t.val * 100 : 0), cNum(ud), pm ? cNum(Math.round(pm * 100) / 10000) : "", txt(p.motivo)]; }); } },
    { id: "detalle", ic: "fotoMes", t: "Cada posición, mes a mes", x: "Lo que valía cada cosa en cada foto", fechas: true, cols: ["Fecha", "Posición", "Valor €", "Aportado €", "Participaciones", "Precio", "Moneda", "Valor en su moneda", "Cambio de moneda"],
      filas: function (r) { var o = []; cs.forEach(function (c) { if (!en(c.date, r)) return; filasVisibles(S, c).forEach(function (f) { var e = c.v[f.pos.id], m = f.pos.currency || B; o.push([c.date, txt(f.pos.name), cEuros(e.val), cEuros(e.inv), cNum(e.units), e.units ? cEuros(e.unitPrice) : "", m, cEuros(e.nat != null ? e.nat : e.val), m === B ? "" : cNum(e.rate)]); }); }); return o; } },
    { id: "movimientos", ic: "movi", t: "Movimientos", x: "Lo que entró, salió, compraste y vendiste", fechas: true, cols: ["Fecha", "Qué", "Posición", "Desde o hacia", "Importe €", "Participaciones", "Comisión €", "Ganancia €", "Hacienda €", "Moneda", "Importe en su moneda", "Nota"],
      filas: function (r) { return S.movimientos.filter(function (m) { return en(m.date, r) && real(m.posId); }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).map(function (m) { return [m.date, movCorto(m), txt(nom(S.posiciones, m.posId)), txt(nom(S.posiciones, m.counterId)), cEuros(m.amount), cNum(m.units), cEuros(m.fee), cEuros(m.gain), cEuros(m.tax), m.currency || B, cEuros(m.nat != null ? m.nat : m.amount), txt(m.note)]; }); } },
    { id: "ingresos", ic: "ingreso", t: "Ingresos", x: "Nómina, dividendos, intereses…", fechas: true, cols: ["Fecha", "Fuente", "Neto €", "Bruto €", "Retención %", "Posición", "Nota"],
      filas: function (r) { return S.ingresos.filter(function (i) { return en(i.date, r); }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).map(function (i) { return [i.date, txt(nom(S.fuentes, i.sourceId)), cEuros(i.net), cEuros(i.gross), cNum(i.ret), txt(nom(S.posiciones, i.posId)), txt(i.note)]; }); } },
    { id: "anios", ic: "estrella", t: "Rentabilidad de cada año", x: "De todo y de cada inversión", fechas: true, cols: ["Año", "Inversión", "Valía al empezar €", "Metido €", "Vale al acabar €", "Ganó €", "Rentabilidad %"],
      filas: function (r) { var o = []; rentaAnios(S).forEach(function (a) { if ((r.desde && a.anio < r.desde.slice(0, 4)) || (r.hasta && a.anio > r.hasta.slice(0, 4))) return; var f = function (n, x) { o.push([a.anio, n, cEuros(x.v0), cEuros(x.neto), cEuros(x.v1), cEuros(x.gana), pc(x.pct)]); }; f("Todas", a); rentaAnioPorPosicion(S, a.anio).filas.forEach(function (x) { f(txt(x.pos.name), x); }); }); return o; } },
    { id: "reparto", ic: "capas", t: "Tu reparto de hoy", x: "Por familia, tipo, sitio, moneda y riesgo", cols: ["Agrupado por", "Grupo", "Vale €", "% del total", "Ganancia €"],
      filas: function () { var o = []; if (uc) ["familia", "tipo", "proveedor", "moneda", "riesgo"].forEach(function (d) { agrupar(S, uc, d).forEach(function (g) { o.push([NOMBRE_DIM[d], txt(g.grupo.nombre), cEuros(g.val), pc(g.peso), cEuros(g.ben)]); }); }); return o; } },
    { id: "objetivos", ic: "objetivos", t: "Objetivos", x: "Cuánto llevas y cuánto falta", cols: ["Objetivo", "Clase", "Llevas €", "Meta €", "%", "Falta €", "Fecha límite", "Necesitas al mes €", "Logrado el"],
      filas: function () { return S.objetivos.map(function (o) { var p = progresoObjetivo(S, o), d = o.clase === "dinero"; return [txt(o.titulo), d ? "Dinero" : "Vida", d ? cEuros(p.actual) : "", d ? cEuros(p.meta) : "", pc(p.pct), d ? cEuros(p.falta) : "", p.limite || "", p.necesarioMes != null ? cEuros(p.necesarioMes) : "", o.logrado ? o.logrado.fecha : ""]; }); } }
  ];
}
function excelConf() {
  if (ui.excel) return ui.excel; var c = null; try { c = JSON.parse(localStorage.getItem(KEY_EXCEL) || "null"); } catch (e) {}
  if (!c || typeof c !== "object" || !c.si) c = { si: { evolucion: 1, posiciones: 1, movimientos: 1 }, no: {}, cuando: "todo" }; c.no = c.no || {}; return ui.excel = c;
}
function guardarExcelConf() { try { localStorage.setItem(KEY_EXCEL, JSON.stringify(ui.excel)); } catch (e) {} }
function rangoExcel(c) { return c.cuando === "todo" ? {} : c.cuando === "fechas" ? { desde: c.desde || "", hasta: c.hasta || "" } : { desde: c.cuando + "-01-01", hasta: c.cuando + "-12-31" }; }
/* Los archivos elegidos: uno por tabla, con solo sus columnas */
function archivosExcel() {
  var c = excelConf(), r = rangoExcel(c), cola = !tablaConFecha(c) || c.cuando === "todo" ? "" : c.cuando === "fechas" ? " " + (r.desde || "inicio") + " a " + (r.hasta || hoyISO()) : " " + c.cuando;
  return tablasExcel().filter(function (t) { return c.si[t.id]; }).map(function (t) {
    var ver = t.cols.map(function (x, k) { return k; }).filter(function (k) { return !(c.no[t.id] || {})[k]; }), filas = sinIncognito(function () { return t.filas(t.fechas ? r : {}); });
    return { nombre: t.t + (t.fechas ? cola : "") + ".csv", n: filas.length, texto: csvTexto(ver.map(function (k) { return t.cols[k]; }), filas.map(function (f) { return ver.map(function (k) { return f[k]; }); })) };
  });
}
function tablaConFecha(c) { return tablasExcel().some(function (t) { return t.fechas && c.si[t.id]; }); }
function hojaExcel() {
  var c = excelConf(), ab = null;
  if (!S.posiciones.length) return avisar("Aún no hay nada que sacar");
  var anios = {}; S.cortes.concat(S.movimientos, S.ingresos).forEach(function (x) { anios[x.date.slice(0, 4)] = 1; }); anios = Object.keys(anios).sort().reverse(); if (/^\d{4}$/.test(c.cuando) && anios.indexOf(c.cuando) < 0) c.cuando = "todo";
  function cuerpo() {
    var r = rangoExcel(c), T = tablasExcel(), n = T.filter(function (t) { return c.si[t.id]; }).length;
    return '<div class="k" style="margin:0 2px 8px">Qué quieres sacar</div><div class="panel lista ex-lista">' + T.map(function (t) {
      var si = !!c.si[t.id], no = c.no[t.id] || {}, q = t.cols.filter(function (x, k) { return !no[k]; }).length, f = si ? t.filas(t.fechas ? r : {}).length : 0;
      return '<div class="ex-una"><button type="button" class="fila" role="checkbox" aria-checked="' + si + '" data-h="t:' + t.id + '"><span class="ex-caja">' + (si ? icono("check", 16) : "") + '</span><span class="txt"><strong>' + t.t + "</strong><small>" + (si ? f + (f === 1 ? " fila" : " filas") : t.x) + "</small></span></button>" +
        (si ? '<button type="button" class="textlink ex-cols" data-h="c:' + t.id + '" aria-expanded="' + (ab === t.id) + '">' + (q === t.cols.length ? "Columnas" : q + " de " + t.cols.length + " columnas") + "</button>" : "") +
        (si && ab === t.id ? '<div class="ap-chips ex-chips">' + t.cols.map(function (x, k) { return '<button type="button" class="chip mini' + (no[k] ? "" : " on") + '" aria-pressed="' + !no[k] + '" data-h="k:' + t.id + ":" + k + '">' + x + "</button>"; }).join("") + "</div>" : "") + "</div>"; }).join("") + "</div>" +
      (tablaConFecha(c) ? '<div class="k" style="margin:16px 2px 8px">De cuándo</div><div class="chips" style="flex-wrap:wrap">' + [["todo", "Todo"]].concat(anios.map(function (y) { return [y, y]; }), [["fechas", "Entre dos fechas"]]).map(function (x) { return '<button type="button" class="chip' + (c.cuando === x[0] ? " on" : "") + '" data-h="q:' + x[0] + '">' + x[1] + "</button>"; }).join("") + "</div>" +
        (c.cuando === "fechas" ? '<div class="dos" style="margin-top:12px">' + campo("Desde", '<input type="date" name="desde" value="' + esc(c.desde || "") + '">') + campo("Hasta", '<input type="date" name="hasta" value="' + esc(c.hasta || "") + '">') + "</div>" : "") : "") +
      '<p class="tiny" style="margin:14px 2px 0">' + (n ? (n === 1 ? "Sale un archivo CSV" : "Salen " + n + " archivos CSV, uno por tabla") + ". Se abren con Excel, Numbers o Google Sheets." : "Marca al menos una tabla.") + " Llevan tus cifras reales y las posiciones de práctica no cuentan.</p>" +
      '<div class="botonera">' + (puedeCompartirCSV() ? '<button type="button" class="btn prim" data-h="enviar"' + (n ? "" : " disabled") + ">" + icono("compartir", 18) + "Enviar</button>" : "") + '<button type="button" class="btn' + (puedeCompartirCSV() ? "" : " prim") + '" data-h="bajar"' + (n ? "" : " disabled") + ">" + icono("descargar", 18) + "Descargar</button></div>";
  }
  function pinta() { var h = $("#exCuerpo"), y = $("#hoja").scrollTop; if (!h) return; guardarExcelConf(); h.innerHTML = cuerpo(); $("#hoja").scrollTop = y; }
  abrirHoja("Tablas para Excel", '<div id="exCuerpo">' + cuerpo() + "</div>", {
    alAccion: function (a, el) {
      var p = a.split(":"); if (p[0] === "t") { if (c.si[p[1]]) { delete c.si[p[1]]; if (ab === p[1]) ab = null; } else c.si[p[1]] = 1; } else if (p[0] === "c") ab = ab === p[1] ? null : p[1]; else if (p[0] === "q") c.cuando = p[1];
      else if (p[0] === "k") { var t = tablasExcel().filter(function (x) { return x.id === p[1]; })[0], no = c.no[p[1]] = c.no[p[1]] || {}; if (no[p[2]]) delete no[p[2]]; else { if (t.cols.length - Object.keys(no).length <= 1) return avisar("Deja al menos una columna"); no[p[2]] = 1; } }
      else if (p[0] === "enviar" || p[0] === "bajar") return sacarExcel(p[0] === "enviar"); else return;
      pinta(); var b = document.querySelector('#hoja [data-h="' + a + '"]'); if (b) b.focus({ preventScroll: true });
    },
    alCambiar: function (e) { if (e.target.name === "desde" || e.target.name === "hasta") { c[e.target.name] = e.target.value; clearTimeout(hojaExcel.t); hojaExcel.t = setTimeout(function () { var y = document.activeElement; if (!y || y.type !== "date") pinta(); else guardarExcelConf(); }, 600); } }
  });
}
function puedeCompartirCSV() { try { return !!(navigator.canShare && navigator.canShare({ files: [new File(["a"], "a.csv", { type: "text/csv" })] })); } catch (e) { return false; } }
function sacarExcel(enviar) {
  var c = excelConf(); if (c.cuando === "fechas" && c.desde && c.hasta && c.desde > c.hasta) return avisar("La fecha de inicio va después de la del final");
  var l = archivosExcel(); if (!l.length) return; if (!l.some(function (x) { return x.n; })) return avisar("No hay nada en esas fechas");
  var fs = l.map(function (x) { return new File([x.texto], x.nombre, { type: "text/csv" }); }), hecho = function () { avisar(l.length === 1 ? "Tabla lista" : l.length + " tablas listas"); };
  if (enviar) return navigator.share({ files: fs, title: "M1M0NEY · tablas" }).then(hecho).catch(function (e) { if (e && e.name !== "AbortError") avisar("No se ha podido enviar. Prueba «Descargar»"); });
  if (fs.length === 1) return descargarArchivo(l[0].nombre, fs[0], hecho);
  var n = "M1M0NEY tablas " + hoyISO() + ".zip"; descargarArchivo(n, new File([crearZip(l.map(function (x) { return { nombre: x.nombre, bytes: utf8(x.texto) }; }))], n, { type: "application/zip" }), hecho);
}
ACC_EXTRA.excel = hojaExcel;
