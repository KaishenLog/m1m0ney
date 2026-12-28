/* =========================================================================
   M1M0NEY 2 · copia y mudanza en CSV legibles
   Un ZIP con un CSV por tabla (formato Excel español: «;» y coma decimal,
   UTF-8 con BOM), una carpeta fotos/ y un LEEME.txt. Sin DOM: se prueba con Node.
   Los CSV son la fuente de verdad al restaurar: lo que ves es lo que se importa.
   ========================================================================= */

var CSV_SEP = ";";
var MARCA_COPIA = "M1M0NEY 2";

/* ---------- CSV ---------- */

function csvCelda(v) {
  if (v == null) return "";
  var s = String(v);
  return /[;"\n\r]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function csvTexto(cabecera, filas) {
  return "﻿" + [cabecera].concat(filas).map(function (f) { return f.map(csvCelda).join(CSV_SEP); }).join("\r\n") + "\r\n";
}
/* Lee un CSV tolerante: «;» o «,» (lo detecta en la cabecera), comillas, BOM y saltos de Windows. */
function csvLeer(texto) {
  texto = String(texto || "").replace(/^﻿/, "");
  var primera = texto.split(/\r?\n/)[0] || "";
  var sep = (primera.split(";").length >= primera.split(",").length) ? ";" : ",";
  var filas = [], fila = [], celda = "", comillas = false;
  for (var i = 0; i < texto.length; i++) {
    var c = texto[i];
    if (comillas) {
      if (c === '"') { if (texto[i + 1] === '"') { celda += '"'; i++; } else comillas = false; }
      else celda += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(celda); celda = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      fila.push(celda); celda = "";
      if (fila.some(function (x) { return x !== ""; })) filas.push(fila);
      fila = [];
    } else celda += c;
  }
  if (celda !== "" || fila.length) { fila.push(celda); if (fila.some(function (x) { return x !== ""; })) filas.push(fila); }
  if (!filas.length) return [];
  var cab = filas[0].map(function (h) { return h.trim(); });
  return filas.slice(1).map(function (f) {
    var o = {}; cab.forEach(function (h, k) { o[h] = (f[k] || "").trim(); }); return o;
  });
}

/* Números con coma decimal y sin separador de miles: así Excel en español los entiende como números. */
var _fCsv = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
var _fCsvN = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 8, useGrouping: false });
function cEuros(cent) { return cent == null ? "" : _fCsv.format(cent / 100); }
function cNum(n) { return n == null || n === "" ? "" : _fCsvN.format(n); }
function cSiNo(b) { return b ? "sí" : "no"; }
function lCent(s) { return s === "" || s == null ? null : aCent(s); }
function lNum(s) { return s === "" || s == null ? null : parseNum(s); }
function lSiNo(s) { return /^(s[ií]|si|yes|true|1|x)$/i.test(String(s || "").trim()); }
/* Excel puede haber reescrito las fechas como 31/01/2026: se aceptan ambas. */
function lFecha(s) {
  s = String(s || "").trim();
  var m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if (m) { var y = m[3].length === 2 ? "20" + m[3] : m[3]; return y + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0"); }
  return s.slice(0, 10);
}

/* ---------- Exportar ---------- */

var NOMBRE_MOV = { in: "Metí dinero", out: "Saqué dinero", buy: "Compré", sell: "Vendí", move: "Moví de A a B" };
function claseMov(txt) {
  txt = String(txt || "").toLowerCase();
  for (var k in NOMBRE_MOV) if (NOMBRE_MOV[k].toLowerCase() === txt || k === txt) return k;
  if (/vend/.test(txt)) return "sell"; if (/compr/.test(txt)) return "buy"; if (/sac|retir/.test(txt)) return "out";
  if (/mov|trasp/.test(txt)) return "move"; return "in";
}

/* Devuelve [{nombre, texto}] con todos los CSV, en el orden en que conviene leerlos. */
function exportarCSVs(S) {
  var nombre = function (lista, id) { var x = porId(lista, id); return x ? (x.nombre || x.name) : ""; };
  var archivos = [];
  var cs = cortesOrdenados(S);

  archivos.push({ nombre: "01 resumen.csv", texto: csvTexto(
    ["Fecha", "Patrimonio €", "Aportado €", "Beneficio €", "Rentabilidad %", "Nota"],
    cs.map(function (c) { var t = totales(S, c); return [c.date, cEuros(t.val), cEuros(t.inv), cEuros(t.ben), cNum(Math.round(t.rate * 100) / 100), c.note || ""]; })) });

  var ucP = ultimoCorte(S);
  archivos.push({ nombre: "02 posiciones.csv", texto: csvTexto(
    ["Nombre", "Tipo", "Proveedor", "Moneda", "Activa", "Candidata", "Valor hoy €", "Aportado €", "Tributa como", "Regla fiscal", "Descripción", "Motivo de inversión", "Precio de compra", "Unidades", "Icono", "Forma", "Color", "Fotos", "Se actualiza", "Motivo revisado", "De práctica", "id", "tipo_id", "proveedor_id", "Comisiones"],
    S.posiciones.map(function (p) {
      /* «Valor hoy», «Aportado» y «Tributa como» son solo para leer: al restaurar se recalculan. «Regla fiscal» vacía = la de su tipo. */
      var e = ucP && ucP.v[p.id], rg = reglaDe(S, p);
      return [p.name, nombre(S.tipos, p.tipoId), nombre(S.proveedores, p.providerId), p.currency || S.settings.base, cSiNo(p.active), cSiNo(p.candidata),
        e ? cEuros(e.val) : "", e ? cEuros(e.inv) : "", rg ? rg.nombre + (p.regla ? "" : " (la de su tipo)") : "",
        p.regla || "", p.desc || "", p.motivo || "", cEuros(p.precio), cNum(p.units), p.icono || "", p.forma || "", p.color || "",
        (p.fotos || []).join(" "), p.cada ? (CADA.filter(function (y) { return y[0] === p.cada; })[0] || ["", p.cada])[1] : "", p.motivoRevisado || "", cSiNo(!!p.practica), p.id, p.tipoId || "", p.providerId || "", p.com ? JSON.stringify(p.com) : ""];
    })) });

  var filasCortes = [];
  cs.forEach(function (c) {
    Object.keys(c.v).forEach(function (pid) {
      var e = c.v[pid], p = porId(S.posiciones, pid);
      var mon = (p && p.currency) || S.settings.base;
      filasCortes.push([c.date, p ? p.name : pid, mon, cEuros(e.nat != null ? e.nat : e.val), cNum(e.rate || (mon === S.settings.base ? 1 : null)),
        cEuros(e.val), cEuros(e.inv), cNum(e.units), cEuros(e.unitPrice), cSiNo(e.stale), c.note || "", c.id, pid, c.createdAt || ""]);
    });
  });
  archivos.push({ nombre: "03 cortes.csv", texto: csvTexto(
    ["Fecha", "Posición", "Moneda", "Valor en su moneda", "Cambio", "Valor €", "Aportado €", "Unidades", "Precio por unidad", "Sin actualizar", "Nota del corte", "corte_id", "posicion_id", "creado"], filasCortes) });

  archivos.push({ nombre: "04 movimientos.csv", texto: csvTexto(
    ["Fecha", "Qué", "Posición", "Contrapartida", "Importe €", "Moneda", "Importe en su moneda", "Unidades", "Ganancia €", "Nota", "Tributa", "Hacienda €", "Hacienda corregida a mano", "Traspaso entre fondos", "Participaciones que salen", "Objetivo", "Objetivo del que sale", "Ajuste del apartado", "id", "posicion_id", "contrapartida_id", "creado", "Comisión €", "Es una comisión", "comision_de_id"],
    S.movimientos.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).map(function (m) {
      return [m.date, NOMBRE_MOV[m.kind], nombre(S.posiciones, m.posId), nombre(S.posiciones, m.counterId), cEuros(m.amount), m.currency || S.settings.base,
        cEuros(m.nat), cNum(m.units), cEuros(m.gain), m.note || "", m.tributa == null ? "" : cSiNo(m.tributa), cEuros(m.tax), m.taxManual ? "sí" : "", m.traspaso == null ? "" : cSiNo(m.traspaso), cNum(m.unitsSrc), m.objetivoId || "", m.objetivoSale || "", (m.objDelta || m.objSaleDelta) ? JSON.stringify({ e: m.objDelta || 0, s: m.objSaleDelta || 0 }) : "", m.id, m.posId || "", m.counterId || "", m.createdAt || "", cEuros(m.fee), m.cargo ? "sí" : "", m.comPos || ""];
    })) });

  archivos.push({ nombre: "05 ingresos.csv", texto: csvTexto(
    ["Fecha", "Fuente", "Neto €", "Bruto €", "Retención %", "Moneda", "Neto en su moneda", "Nota", "Posición", "id", "fuente_id", "posicion_id"],
    S.ingresos.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).map(function (i) {
      return [i.date, nombre(S.fuentes, i.sourceId), cEuros(i.net), cEuros(i.gross), cNum(i.ret), i.currency || S.settings.base, cEuros(i.natNet), i.note || "", nombre(S.posiciones, i.posId), i.id, i.sourceId || "", i.posId || ""];
    })) });

  archivos.push({ nombre: "06 tipos.csv", texto: csvTexto(
    ["Nombre", "Familia", "Dinero parado", "Riesgo 1-5", "Regla fiscal", "Icono", "Forma", "Color", "Se traspasa", "id", "familia_id"],
    S.tipos.map(function (t) { return [t.nombre, nombre(S.familias, t.familiaId), cSiNo(t.parado), t.riesgo || "", t.regla || "", t.icono || "", t.forma || "", t.color || "", t.traspaso == null ? "" : cSiNo(t.traspaso), t.id, t.familiaId || ""]; })) });
  archivos.push({ nombre: "07 familias.csv", texto: csvTexto(["Nombre", "Color", "id"], S.familias.map(function (f) { return [f.nombre, f.color || "", f.id]; })) });
  archivos.push({ nombre: "08 proveedores.csv", texto: csvTexto(["Nombre", "Clase", "Icono", "Color", "id"],
    S.proveedores.map(function (p) { return [p.nombre, p.clase || "", p.icono || "", p.color || "", p.id]; })) });
  archivos.push({ nombre: "09 fuentes de ingreso.csv", texto: csvTexto(["Nombre", "Icono", "Rendimiento del ahorro", "id"], S.fuentes.map(function (f) { return [f.nombre, f.icono || "", f.ahorro == null ? "" : cSiNo(f.ahorro), f.id]; })) });
  archivos.push({ nombre: "10 aportaciones rápidas.csv", texto: csvTexto(["Nombre", "Posición", "Contrapartida", "Importe €", "id", "posicion_id", "contrapartida_id", "Día del mes", "Desde", "meses", "Comisión €"],
    S.plantillas.map(function (t) { return [t.nombre || "", nombre(S.posiciones, t.posId), nombre(S.posiciones, t.counterId), cEuros(t.amount), t.id, t.posId || "", t.counterId || "", t.dia || "", t.desde || "", t.meses ? JSON.stringify(t.meses) : "", cEuros(t.fee)]; })) });

  var filasFisc = [];
  S.perfiles.forEach(function (pf) {
    pf.reglas.forEach(function (r) {
      filasFisc.push([pf.pais, pf.organismo || "", pf.impuesto || "", pf.vigenteDesde, cSiNo(pf.id === S.settings.perfilActivo), r.nombre, r.clase,
        r.clase === "fijo" ? cNum(r.pct) : "", r.clase === "tramos" ? r.tramos.map(function (t) { return (t.hasta == null ? "resto" : cNum(t.hasta)) + ":" + cNum(t.pct); }).join(" | ") : "",
        cSiNo(pf.normas && pf.normas.traspasoConservaCoste), cSiNo(pf.usado), pf.id, r.id]);
    });
  });
  archivos.push({ nombre: "11 fiscalidad.csv", texto: csvTexto(
    ["País", "Organismo", "Impuesto", "Vigente desde", "Activo", "Regla", "Clase", "Porcentaje fijo", "Tramos (hasta:%)", "Traspaso conserva coste", "Usado", "perfil_id", "regla_id"], filasFisc) });

  var st = S.settings, filasAj = [
    ["Moneda base", st.base], ["Monedas activas", st.monedas.join(" ")],
    ["Días para avisar de un valor viejo", st.avisoDias], ["Tema", st.tema], ["Reducir animaciones", cSiNo(st.reducirMovimiento)],
    ["Inflación anual %", cNum(st.inflacion)], ["Gasto mensual aproximado €", st.gastoMensual == null ? "" : cEuros(st.gastoMensual)],
    ["Rentabilidad prudente %", cNum(st.rentab.prudente)], ["Rentabilidad media %", cNum(st.rentab.media)], ["Rentabilidad optimista %", cNum(st.rentab.optimista)],
    ["Sonidos", cSiNo(st.sonidos)], ["Fondo", st.fondo || "sydney"],
    ["Primer arranque hecho", cSiNo(S.onboarded)], ["Creada", S.createdAt], ["Guardada", S.updatedAt],
    ["Última copia", new Date().toISOString()] /* este archivo ES una copia: al restaurarlo, es la última */
  ];
  Object.keys(st.fx).forEach(function (m) { filasAj.push(["Cambio " + m, cNum(st.fx[m].rate) + " · " + (st.fx[m].date || "") + " · " + (st.fx[m].origen || "")]); });
  filasAj.push(["Nombre", st.nombre || ""], ["Vibración", cSiNo(st.vibracion !== false)], ["Sonido de la entrada", cSiNo(st.sonidoEntrada !== false)], ["Zona horaria", st.zona || ""], ["Recordatorio", st.recordatorio ? st.recordatorio.dia + " · " + st.recordatorio.hora : ""], ["Cinemática vista", st.entradaVista || ""], ["Tamaño del texto", st.texto || ""], ["Novedades vistas", st.novedadesVista || ""]);
  if (st.fondoMias && Object.keys(st.fondoMias).length) filasAj.push(["datos:fondoMias", JSON.stringify(st.fondoMias)]);
  /* Lo decorativo del lienzo y el planificador viajan como texto estructurado: no tienen sentido en una hoja de cálculo. */
  ["planes", "areas", "lienzo", "trazos", "mezclas"].forEach(function (k) { if ((S[k] || []).length) filasAj.push(["datos:" + k, JSON.stringify(S[k])]); });
  if (st.cruzar) filasAj.push(["datos:cruzar", JSON.stringify(st.cruzar)]);
  if (S.gastos && Object.keys(S.gastos).length) filasAj.push(["datos:gastos", JSON.stringify(S.gastos)]);
  if (st.patio) filasAj.push(["datos:patio", JSON.stringify(st.patio)]);
  var merc = {}; S.posiciones.forEach(function (p) { if (p.mercado) merc[p.id] = p.mercado; });
  if (Object.keys(merc).length) filasAj.push(["datos:mercado", JSON.stringify(merc)]);
  var cuen = {}; S.posiciones.forEach(function (p) { if (p.cuenta === "mano") cuen[p.id] = "mano"; });
  if (Object.keys(cuen).length) filasAj.push(["datos:cuenta", JSON.stringify(cuen)]);
  if (st.puente) filasAj.push(["datos:puente", JSON.stringify(st.puente)]);
  if (S.dibujos && Object.keys(S.dibujos).length) filasAj.push(["datos:dibujos", JSON.stringify(S.dibujos)]);
  archivos.push({ nombre: "12 ajustes.csv", texto: csvTexto(["Ajuste", "Valor"], filasAj) });

  var fuenteTxt = function (o) {
    var f = o.fuente || { tipo: "total" };
    if (f.tipo === "total") return "Todo el patrimonio";
    if (f.tipo === "manual") return "A mano";
    if (f.tipo === "apartados") return "apartados: " + (f.partes || []).map(function (pt) { return nombre(S.posiciones, pt.posId) + " " + (pt.modo === "porcentaje" ? cNum(pt.valor) + " %" : cEuros(pt.valor) + " €"); }).join(" | ");
    var lista = { tipo: S.tipos, familia: S.familias, proveedor: S.proveedores, posiciones: S.posiciones }[f.tipo] || [];
    return f.tipo + ": " + (f.ids || []).map(function (id) { return nombre(lista, id); }).join(" | ");
  };
  archivos.push({ nombre: "13 objetivos.csv", texto: csvTexto(["Objetivo", "Emoji", "Clase", "Meta €", "Cuenta", "Fuente", "Plazo", "Fecha límite", "Se repite", "Por qué", "Pasos", "Logrado el", "Valor logrado €", "En pausa", "Creado", "id", "datos"],
    S.objetivos.map(function (o) {
      var etq = function (lista, v) { var x = lista.filter(function (y) { return y[0] === (v || ""); })[0]; return x ? x[1] : v || ""; };
      return [o.titulo, o.emoji || "", o.clase, o.clase === "dinero" ? cEuros(o.meta) : "", o.clase === "dinero" ? (o.cuenta === "aportado" ? "lo aportado" : "lo que vale") : "", o.clase === "dinero" ? fuenteTxt(o) : "",
        etq(PLAZOS, o.plazo || "sin"), o.fecha || "", o.repite ? etq(REPITE, o.repite) : "", o.porque || "",
        (o.pasos || []).map(function (p) { return (p.hecho ? "[x] " : "[ ] ") + p.t; }).join(" | "), o.logrado ? o.logrado.fecha : "", o.logrado && o.clase === "dinero" ? cEuros(o.logrado.valor) : "", cSiNo(o.pausa), o.creado || "", o.id,
        JSON.stringify({ fuente: o.fuente, pasos: o.pasos, periodos: o.periodos, lienzo: o.lienzo, fotos: o.fotos, color: o.color })];
    })) });
  var bit = []; S.objetivos.forEach(function (o) { (o.bitacora || []).forEach(function (b) { bit.push([b.f, o.titulo, b.t, o.id]); }); });
  archivos.push({ nombre: "14 bitácora.csv", texto: csvTexto(["Fecha", "Objetivo", "Nota", "objetivo_id"], bit) });
  archivos.push({ nombre: "15 ideas.csv", texto: csvTexto(["Idea", "Emoji", "Etapa", "Nota", "Qué es", "Coste", "Tiempo", "Primer paso", "A favor", "En contra", "Inversión inicial €", "Coste mensual €", "Ventas mensuales €", "Crecimiento anual %", "Creada", "Tocada", "Archivada", "id", "datos"],
    S.ideas.map(function (d) {
      var sm = d.sim || {};
      return [d.titulo, d.emoji || "", d.etapa, d.nota || "", d.que || "", d.coste || "", d.tiempo || "", d.paso || "", (d.pros || []).join(" | "), (d.contras || []).join(" | "),
        d.sim ? cEuros(sm.ini) : "", d.sim ? cEuros(sm.mens) : "", d.sim ? cEuros(sm.ventas) : "", d.sim ? cNum(sm.crec) : "", d.creada || "", d.tocada || "", cSiNo(d.archivada), d.id,
        JSON.stringify({ fotos: d.fotos, objetivoId: d.objetivoId })];
    })) });
  return archivos;
}

function leemeTexto(S, conFotos) {
  var t = totales(S, ultimoCorte(S));
  return [
    MARCA_COPIA + " · copia del " + fechaLarga(hoyISO()),
    "",
    "Patrimonio en el último corte: " + sinIncognito(function () { return dinero(t.val, S.settings.base, 2); }),
    S.posiciones.length + " posiciones, " + S.cortes.length + " cortes, " + S.movimientos.length + " movimientos, " + S.ingresos.length + " ingresos.",
    conFotos ? "Incluye las fotos (carpeta fotos)." : "Copia ligera: sin fotos.",
    "",
    "Cada archivo .csv se abre con Excel, Numbers o Google Sheets.",
    "Formato: separador «;», coma decimal, fechas año-mes-día.",
    "",
    "01 resumen         Tu patrimonio en cada corte. Solo para leer: se recalcula al restaurar.",
    "02 posiciones      Qué tienes, dónde, en qué moneda y por qué.",
    "03 cortes          Lo que valía cada posición en cada corte.",
    "04 movimientos     Entradas, retiradas, compras, ventas y traspasos.",
    "05 ingresos        Todo el dinero que entra.",
    "06–10              Tu estructura: tipos, familias, proveedores, fuentes y aportaciones rápidas.",
    "11 fiscalidad      Tu perfil fiscal: país, reglas y tramos.",
    "12 ajustes         Moneda, cambios y preferencias.",
    "13 objetivos       Tus metas de dinero y de vida, con su plazo y su porqué.",
    "14 bitácora        Lo que has ido apuntando de cada objetivo.",
    "15 ideas           El cuaderno de Imagine.",
    "",
    "Las columnas con «id» enlazan unas tablas con otras. Si editas a mano, no las toques.",
    "Para restaurar: M1M0NEY 2 → Ajustes → Recibir mudanza o restaurar copia → elige este .zip."
  ].join("\r\n");
}

/* ---------- Importar ---------- */

/* archivos = { "02 posiciones.csv": texto, ... } (se aceptan sin el número delante). */
function normalizar(x) { return String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim(); }
function importarCSVs(archivos) {
  /* Los ids acaban dentro de atributos HTML: un archivo editado a mano no puede colar comillas ni etiquetas. */
  var limpiarIds = function (filas) {
    (filas || []).forEach(function (r) { Object.keys(r).forEach(function (c) { if ((c === "id" || /_id$/.test(c)) && r[c]) r[c] = String(r[c]).replace(/[^\w.\-]/g, "_").slice(0, 64); }); });
    return filas;
  };
  var busca = function (clave) {
    for (var k in archivos) if (k.toLowerCase().replace(/^.*\//, "").replace(/^\d+\s*/, "") === clave) return limpiarIds(csvLeer(archivos[k]));
    return null;
  };
  var pos = busca("posiciones.csv");
  if (!pos) throw new Error("Falta posiciones.csv: no parece una copia de M1M0NEY 2");
  var S = estadoVacio(); S.onboarded = true;
  var aj = {}; (busca("ajustes.csv") || []).forEach(function (r) { aj[r["Ajuste"]] = r["Valor"]; });
  var st = S.settings;
  if (aj["Moneda base"]) st.base = aj["Moneda base"];
  if (aj["Monedas activas"]) st.monedas = aj["Monedas activas"].split(/\s+/).filter(Boolean);
  if (aj["Días para avisar de un valor viejo"]) st.avisoDias = parseNum(aj["Días para avisar de un valor viejo"]);
  if (aj["Tema"]) st.tema = aj["Tema"];
  st.reducirMovimiento = lSiNo(aj["Reducir animaciones"]);
  st.sonidos = lSiNo(aj["Sonidos"]);
  if (aj["Fondo"]) st.fondo = aj["Fondo"];
  if (aj["Última copia"]) S.lastBackup = aj["Última copia"];
  if (aj["Inflación anual %"]) st.inflacion = parseNum(aj["Inflación anual %"]);
  st.gastoMensual = lCent(aj["Gasto mensual aproximado €"]);
  if (aj["Rentabilidad prudente %"]) st.rentab = { prudente: parseNum(aj["Rentabilidad prudente %"]), media: parseNum(aj["Rentabilidad media %"]), optimista: parseNum(aj["Rentabilidad optimista %"]) };
  if (aj["Creada"]) S.createdAt = aj["Creada"];
  if (aj["Guardada"]) S.updatedAt = aj["Guardada"];
  Object.keys(aj).forEach(function (k) {
    var m = k.match(/^Cambio ([A-Z]{3})$/);
    if (m) { var p = aj[k].split("·").map(function (x) { return x.trim(); }); st.fx[m[1]] = { rate: parseNum(p[0]), date: p[1] || null, origen: p[2] || "tecleado" }; }
    var d = k.match(/^datos:(\w+)$/);
    if (d) { try { S[d[1]] = JSON.parse(aj[k]); } catch (e) {} }
  });

  S.familias = (busca("familias.csv") || []).map(function (r) { return { id: r.id || uid("f"), nombre: r["Nombre"], color: lNum(r["Color"]) || 0 }; });
  S.tipos = (busca("tipos.csv") || []).map(function (r) {
    var t = { id: r.id || uid("t"), nombre: r["Nombre"], familiaId: r.familia_id || null, parado: lSiNo(r["Dinero parado"]), riesgo: lNum(r["Riesgo 1-5"]) || 3,
      regla: r["Regla fiscal"] || null, icono: r["Icono"] || null, forma: r["Forma"] || null, color: lNum(r["Color"]) || 0 };
    if (r["Se traspasa"]) t.traspaso = lSiNo(r["Se traspasa"]);
    return t;
  });
  S.proveedores = (busca("proveedores.csv") || []).map(function (r) { return { id: r.id || uid("pr"), nombre: r["Nombre"], clase: r["Clase"] || "Otro", icono: r["Icono"] || "edificio", color: lNum(r["Color"]) || 0 }; });
  S.fuentes = (busca("fuentes de ingreso.csv") || []).map(function (r) { var f = { id: r.id || uid("fi"), nombre: r["Nombre"], icono: r["Icono"] || "ingreso" }; if (r["Rendimiento del ahorro"]) f.ahorro = lSiNo(r["Rendimiento del ahorro"]); return f; });
  S.posiciones = pos.map(function (r) {
    return { id: r.id || uid("p"), name: r["Nombre"], tipoId: r.tipo_id || null, providerId: r.proveedor_id || null, currency: r["Moneda"] || st.base,
      active: lSiNo(r["Activa"]), candidata: lSiNo(r["Candidata"]), regla: r["Regla fiscal"] || null, desc: r["Descripción"] || "", motivo: r["Motivo de inversión"] || "",
      precio: lCent(r["Precio de compra"]), units: lNum(r["Unidades"]), icono: r["Icono"] || null, forma: r["Forma"] || null, color: lNum(r["Color"]) || null,
      fotos: (r["Fotos"] || "").split(/\s+/).filter(Boolean), practica: lSiNo(r["De práctica"] || "") };
  }).map(function (p, k) { var t = normalizar(pos[k]["Se actualiza"]), c = (CADA.filter(function (y) { return y[0] === t || normalizar(y[1]) === t; })[0] || [])[0]; if (c && c !== "mes") p.cada = c; if (pos[k]["Motivo revisado"]) p.motivoRevisado = lFecha(pos[k]["Motivo revisado"]); return p; });
  S.posiciones.forEach(function (p, k) { if (pos[k]["Comisiones"]) try { var c = limpiarCom(JSON.parse(pos[k]["Comisiones"])); if (c) p.com = c; } catch (e) {} });
  var cortes = {};
  (busca("cortes.csv") || []).forEach(function (r) {
    var id = r.corte_id || ("c-" + lFecha(r["Fecha"]));
    if (!cortes[id]) cortes[id] = { id: id, date: lFecha(r["Fecha"]), createdAt: r.creado || (lFecha(r["Fecha"]) + "T12:00:00.000Z"), note: r["Nota del corte"] || null, fx: {}, v: {} };
    var e = { val: lCent(r["Valor €"]) || 0, inv: lCent(r["Aportado €"]) || 0, nat: lCent(r["Valor en su moneda"]) };
    var rate = lNum(r["Cambio"]);
    if (r["Moneda"] && r["Moneda"] !== st.base && rate) { e.rate = rate; cortes[id].fx[r["Moneda"]] = rate; }
    if (r["Unidades"]) e.units = lNum(r["Unidades"]);
    if (r["Precio por unidad"]) e.unitPrice = lCent(r["Precio por unidad"]);
    if (lSiNo(r["Sin actualizar"])) e.stale = true;
    cortes[id].v[r.posicion_id] = e;
  });
  S.cortes = Object.keys(cortes).map(function (k) { return cortes[k]; });
  S.movimientos = (busca("movimientos.csv") || []).map(function (r) {
    var m = { id: r.id || uid("m"), date: lFecha(r["Fecha"]), createdAt: r.creado || (lFecha(r["Fecha"]) + "T12:00:00.000Z"), kind: claseMov(r["Qué"]),
      amount: lCent(r["Importe €"]) || 0, currency: r["Moneda"] || st.base, nat: lCent(r["Importe en su moneda"]), posId: r.posicion_id || null,
      counterId: r.contrapartida_id || null, units: lNum(r["Unidades"]), gain: lCent(r["Ganancia €"]), note: r["Nota"] || "" };
    if (r["Tributa"]) m.tributa = lSiNo(r["Tributa"]);
    if (r["Hacienda €"]) m.tax = lCent(r["Hacienda €"]);
    if (lSiNo(r["Hacienda corregida a mano"])) m.taxManual = true;
    if (r["Traspaso entre fondos"]) m.traspaso = lSiNo(r["Traspaso entre fondos"]);
    if (r["Comisión €"]) m.fee = lCent(r["Comisión €"]);
    if (lSiNo(r["Es una comisión"] || "")) { m.cargo = true; if (r.comision_de_id) m.comPos = r.comision_de_id; }
    if (r["Participaciones que salen"]) m.unitsSrc = lNum(r["Participaciones que salen"]);
    if (r["Objetivo"]) m.objetivoId = r["Objetivo"];
    if (r["Objetivo del que sale"]) m.objetivoSale = r["Objetivo del que sale"];
    if (r["Ajuste del apartado"]) { try { var aj = JSON.parse(r["Ajuste del apartado"]); m.objDelta = aj.e || 0; m.objSaleDelta = aj.s || 0; } catch (e) {} }
    return m;
  });
  S.ingresos = (busca("ingresos.csv") || []).map(function (r) {
    var i = { id: r.id || uid("i"), date: lFecha(r["Fecha"]), sourceId: r.fuente_id || null, net: lCent(r["Neto €"]) || 0, gross: lCent(r["Bruto €"]),
      ret: lNum(r["Retención %"]), currency: r["Moneda"] || st.base, natNet: lCent(r["Neto en su moneda"]), note: r["Nota"] || "" };
    if (r.posicion_id) i.posId = r.posicion_id;
    return i;
  });
  S.plantillas = (busca("aportaciones rápidas.csv") || []).map(function (r) {
    var pl = { id: r.id || uid("pl"), nombre: r["Nombre"], posId: r.posicion_id || null, counterId: r.contrapartida_id || null, amount: lCent(r["Importe €"]) || 0 };
    if (parseInt(r["Día del mes"], 10) >= 1) pl.dia = parseInt(r["Día del mes"], 10);
    if (r["Desde"]) pl.desde = lFecha(r["Desde"]) || undefined;
    if (r.meses) try { pl.meses = JSON.parse(r.meses); } catch (e) {}
    if (r["Comisión €"]) pl.fee = lCent(r["Comisión €"]);
    return pl;
  });
  var perfiles = {};
  (busca("fiscalidad.csv") || []).forEach(function (r) {
    var id = r.perfil_id || uid("fp");
    if (!perfiles[id]) perfiles[id] = { id: id, pais: r["País"], organismo: r["Organismo"], impuesto: r["Impuesto"], vigenteDesde: lFecha(r["Vigente desde"]) || "1900-01-01",
      reglas: [], normas: { traspasoConservaCoste: lSiNo(r["Traspaso conserva coste"]) } };
    if (lSiNo(r["Usado"])) perfiles[id].usado = true;
    if (lSiNo(r["Activo"])) st.perfilActivo = id;
    var regla = { id: r.regla_id || uid("r"), nombre: r["Regla"], clase: r["Clase"] || "exento" };
    if (regla.clase === "fijo") regla.pct = parseNum(r["Porcentaje fijo"]);
    if (regla.clase === "tramos") regla.tramos = String(r["Tramos (hasta:%)"] || "").split("|").map(function (t) {
      var p = t.split(":"); return { hasta: /resto/i.test(p[0]) ? null : parseNum(p[0]), pct: parseNum(p[1]) };
    }).filter(function (t) { return t.pct || t.hasta === null; });
    perfiles[id].reglas.push(regla);
  });
  if (Object.keys(perfiles).length) S.perfiles = Object.keys(perfiles).map(function (k) { return perfiles[k]; });
  if (aj["Nombre"]) st.nombre = aj["Nombre"];
  if (aj["Vibración"]) st.vibracion = lSiNo(aj["Vibración"]);
  if (aj["Sonido de la entrada"]) st.sonidoEntrada = lSiNo(aj["Sonido de la entrada"]);
  if (aj["Zona horaria"]) st.zona = aj["Zona horaria"];
  if (aj["Recordatorio"]) { var rc = aj["Recordatorio"].split("·").map(function (x) { return x.trim(); }); st.recordatorio = { dia: parseNum(rc[0]), hora: rc[1] || "20:00" }; }
  if (aj["Tamaño del texto"]) st.texto = aj["Tamaño del texto"];
  if (aj["Novedades vistas"]) st.novedadesVista = aj["Novedades vistas"];
  if (aj["Cinemática vista"]) st.entradaVista = aj["Cinemática vista"];
  if (aj["datos:fondoMias"]) { try { st.fondoMias = JSON.parse(aj["datos:fondoMias"]); } catch (e) {} delete S.fondoMias; }
  if (aj["datos:cruzar"]) { try { st.cruzar = JSON.parse(aj["datos:cruzar"]); } catch (e) {} delete S.cruzar; }
  if (aj["datos:patio"]) { try { st.patio = JSON.parse(aj["datos:patio"]); } catch (e) {} delete S.patio; }
  if (aj["datos:puente"]) { try { st.puente = JSON.parse(aj["datos:puente"]); } catch (e) {} delete S.puente; }
  if (aj["datos:mercado"]) { try { var mm = JSON.parse(aj["datos:mercado"]); S.posiciones.forEach(function (p) { if (mm[p.id]) p.mercado = mm[p.id]; }); } catch (e) {} delete S.mercado; }
  if (aj["datos:cuenta"]) { try { var cc = JSON.parse(aj["datos:cuenta"]); S.posiciones.forEach(function (p) { if (cc[p.id] === "mano") p.cuenta = "mano"; }); } catch (e) {} }
  var objs = busca("objetivos.csv");
  if (objs) {
    var bits = {}; (busca("bitácora.csv") || busca("bitacora.csv") || []).forEach(function (r) { (bits[r.objetivo_id] = bits[r.objetivo_id] || []).push({ f: lFecha(r["Fecha"]) || r["Fecha"], t: r["Nota"] }); });
    S.objetivos = objs.map(function (r) {
      var dx = {}; try { dx = JSON.parse(r.datos || "{}"); } catch (e) {}
      var cod = function (lista, v) { v = String(v || "").trim(); var x = lista.filter(function (y) { return y[0] === v || normalizar(y[1]) === normalizar(v); })[0]; return x ? x[0] : v; };
      var o = { id: r.id || uid("o"), titulo: r["Objetivo"], emoji: r["Emoji"] || "🎯", clase: r["Clase"] === "vida" ? "vida" : "dinero", meta: lCent(r["Meta €"]) || 0,
        cuenta: /puesto|aportado/i.test(r["Cuenta"] || "") ? "aportado" : "valor",
        fuente: dx.fuente || { tipo: "total" }, plazo: cod(PLAZOS, r["Plazo"]) || "sin", fecha: lFecha(r["Fecha límite"]) || null, repite: cod(REPITE, r["Se repite"]) || null, porque: r["Por qué"] || "",
        pasos: dx.pasos || (r["Pasos"] ? r["Pasos"].split("|").map(function (t) { t = t.trim(); return { id: uid("p"), t: t.replace(/^\[[x ]\]\s*/, ""), hecho: /^\[x\]/.test(t) }; }) : []),
        periodos: dx.periodos || {}, lienzo: dx.lienzo, fotos: dx.fotos || [], color: dx.color, pausa: lSiNo(r["En pausa"]), creado: r["Creado"] || null, bitacora: bits[r.id] || [] };
      if (r["Logrado el"]) o.logrado = { fecha: lFecha(r["Logrado el"]) || r["Logrado el"], valor: lCent(r["Valor logrado €"]) || 0 };
      return o;
    });
  }
  var ids = busca("ideas.csv");
  if (ids) S.ideas = ids.map(function (r) {
    var dx = {}; try { dx = JSON.parse(r.datos || "{}"); } catch (e) {}
    var conSim = r["Inversión inicial €"] !== "" || r["Coste mensual €"] !== "" || r["Ventas mensuales €"] !== "";
    var lista = function (t) { return t ? t.split("|").map(function (x) { return x.trim(); }).filter(Boolean) : []; };
    return { id: r.id || uid("i"), titulo: r["Idea"], emoji: r["Emoji"] || "💡", etapa: r["Etapa"] || "semilla", nota: r["Nota"] || "", que: r["Qué es"] || "", coste: r["Coste"] || "", tiempo: r["Tiempo"] || "",
      paso: r["Primer paso"] || "", pros: lista(r["A favor"]), contras: lista(r["En contra"]),
      sim: conSim ? { ini: lCent(r["Inversión inicial €"]) || 0, mens: lCent(r["Coste mensual €"]) || 0, ventas: lCent(r["Ventas mensuales €"]) || 0, crec: lNum(r["Crecimiento anual %"]) || 0 } : null,
      creada: r["Creada"] || null, tocada: r["Tocada"] || null, archivada: lSiNo(r["Archivada"]), fotos: dx.fotos || [], objetivoId: dx.objetivoId || null };
  });
  return sanear(S);
}

/* ---------- ZIP sin dependencias ---------- */

var _crcTabla = null;
function crc32(bytes) {
  if (!_crcTabla) { _crcTabla = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; _crcTabla[n] = c >>> 0; } }
  var crc = 0xFFFFFFFF;
  for (var i = 0; i < bytes.length; i++) crc = _crcTabla[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function utf8(s) { return new TextEncoder().encode(s); }

/* entradas = [{nombre, bytes: Uint8Array}] → Uint8Array del ZIP (método «store»: sin comprimir, legible por cualquier sistema). */
function crearZip(entradas) {
  var partes = [], central = [], offset = 0;
  var d = new Date(), hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
      dia = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  entradas.forEach(function (e) {
    var nom = utf8(e.nombre), crc = crc32(e.bytes), n = e.bytes.length;
    var h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, hora, true); h.setUint16(12, dia, true); h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true);
    h.setUint16(26, nom.length, true); h.setUint16(28, 0, true);
    partes.push(new Uint8Array(h.buffer), nom, e.bytes);
    var c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, hora, true); c.setUint16(14, dia, true); c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true);
    c.setUint16(28, nom.length, true); c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), nom);
    offset += 30 + nom.length + n;
  });
  var tamCentral = central.reduce(function (a, x) { return a + x.length; }, 0);
  var fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, entradas.length, true); fin.setUint16(10, entradas.length, true);
  fin.setUint32(12, tamCentral, true); fin.setUint32(16, offset, true);
  var todo = partes.concat(central, [new Uint8Array(fin.buffer)]);
  var out = new Uint8Array(todo.reduce(function (a, x) { return a + x.length; }, 0)), p = 0;
  todo.forEach(function (x) { out.set(x, p); p += x.length; });
  return out;
}

/* Lee un ZIP: entradas sin comprimir o con «deflate» (por si lo vuelves a comprimir con el ordenador). */
async function leerZip(bytes) {
  var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), fin = -1;
  for (var i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error("El archivo no es un ZIP válido");
  var n = dv.getUint16(fin + 10, true), p = dv.getUint32(fin + 16, true), out = {};
  for (var k = 0; k < n; k++) {
    var metodo = dv.getUint16(p + 10, true), comp = dv.getUint32(p + 20, true), ln = dv.getUint16(p + 28, true),
        lx = dv.getUint16(p + 30, true), lc = dv.getUint16(p + 32, true), loc = dv.getUint32(p + 42, true);
    var nombre = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + ln));
    var ini = loc + 30 + dv.getUint16(loc + 26, true) + dv.getUint16(loc + 28, true);
    var datos = bytes.subarray(ini, ini + comp);
    if (metodo === 8) {
      var ds = new DecompressionStream("deflate-raw");
      datos = new Uint8Array(await new Response(new Blob([datos]).stream().pipeThrough(ds)).arrayBuffer());
    } else if (metodo !== 0) throw new Error("Compresión no soportada en " + nombre);
    if (!/\/$/.test(nombre) && !/(^|\/)(__MACOSX|\.)/.test(nombre)) out[nombre] = datos;
    p += 46 + ln + lx + lc;
  }
  return out;
}

/* ZIP de copia. fotos = {id: {bytes, ext}} o null para la copia ligera. */
function zipCopia(S, fotos) {
  var e = [{ nombre: "LEEME.txt", bytes: utf8("﻿" + leemeTexto(S, !!fotos)) }];
  exportarCSVs(S).forEach(function (a) { e.push({ nombre: a.nombre, bytes: utf8(a.texto) }); });
  if (fotos) Object.keys(fotos).forEach(function (id) { e.push({ nombre: "fotos/" + id + "." + fotos[id].ext, bytes: fotos[id].bytes }); });
  return crearZip(e);
}
/* Del ZIP leído: estado + fotos {id: {bytes, ext}}. */
function desdeZip(entradas) {
  var csv = {}, fotos = {};
  Object.keys(entradas).forEach(function (k) {
    if (/\.csv$/i.test(k)) csv[k] = new TextDecoder().decode(entradas[k]);
    var m = k.match(/(?:^|\/)fotos\/([^\/]+)\.(\w+)$/);
    if (m) fotos[m[1]] = { bytes: entradas[k], ext: m[2] };
  });
  return { estado: importarCSVs(csv), fotos: fotos };
}

if (typeof module !== "undefined") {
  module.exports.exportarCSVs = exportarCSVs; module.exports.importarCSVs = importarCSVs; module.exports.csvLeer = csvLeer;
  module.exports.zipCopia = zipCopia; module.exports.leerZip = leerZip; module.exports.desdeZip = desdeZip; module.exports.lFecha = lFecha;
}
