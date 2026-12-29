/* =========================================================================
   2.28 · Moverse y teclear menos
   · Buscar desde cualquier página: en «Dime» (el «+»), lo que escribes también encuentra posiciones, movimientos y ajustes.
   · Ordenar posiciones, y pasar de una ficha a la siguiente deslizando.
   · Sumas y restas en los campos de importe.   · «Atrás» de Android.
   ========================================================================= */

/* ---------- Buscar ---------- */
/* [nombre, acción, otras palabras, dónde está] */
var IR_A = [
  ["Resumen", "irPag:resumen", "reparto anillo familias donde esta", "Patrimonio"], ["Posiciones", "irPag:posiciones", "inversiones cuentas lista", "Patrimonio"], ["Historial", "irPag:movimientos", "movimientos libro compras ventas ingresos nomina", "Patrimonio"],
  ["Reparto", "irLab:reparto", "objetivo desviacion rebalancear", "Laboratorio"], ["Rendimiento", "irLab:rendimiento", "rentabilidad evolucion tir ano a ano", "Laboratorio"], ["Calculadora de interés compuesto", "irLab:calculadora", "proyeccion", "Laboratorio"], ["Hacienda", "irLab:hacienda", "impuestos renta declaracion", "Laboratorio"],
  ["Tu camino", "camino", "caida evolucion", "Inicio"], ["De dónde sale lo tuyo", "sale", "neto impuestos", "Patrimonio"], ["Campo", "campo", "patio arboles plantas", "Patrimonio"], ["Planificador", "plan", "aportaciones reparto", "Patrimonio"], ["Lo que cuestan tus comisiones", "costeCom", "broker diez anos ter", "Laboratorio"],
  ["¿Y si…?", "ysi", "vender caida simular", "Imagine"], ["Máquina del tiempo", "maquina", "futuro proyeccion", "Imagine"], ["Meses de vida", "vida", "gasto aguantar", "Imagine"],
  ["Foto del mes", "corte", "actualizar valores corte", "«+»"], ["Tus fotos del mes", "cortes", "corregir borrar foto antigua", "Patrimonio"],
  ["Guardar o enviar copia", "copia", "backup seguridad", "Ajustes"], ["Mudanza a otro móvil", "mudanza", "cambiar movil", "Ajustes"], ["Versiones anteriores", "versiones", "volver atras recuperar deshacer", "Ajustes"], ["Recibir mudanza o copia", "recibir", "restaurar importar", "Ajustes"],
  ["Tablas para Excel", "excel", "csv exportar sacar hoja calculo", "Ajustes"], ["Informe del año", "informe", "pdf imprimir", "Ajustes"], ["Recordatorio mensual", "recordatorio", "calendario aviso", "Ajustes"],
  ["Cómo te llamo", "nombre", "nombre saludo", "Ajustes"], ["Fondo y hora", "fondo", "cielo paisaje foto lugar", "Ajustes"], ["Tamaño del texto", "texto", "letra grande", "Ajustes"], ["Monedas y cambio", "monedas", "divisa dolar", "Ajustes"], ["País y fiscalidad", "perfiles", "hacienda tramos", "Ajustes"], ["Parámetros de análisis", "parametros", "inflacion rentabilidad gasto", "Ajustes"], ["Precios de mercado", "puente", "yahoo codigo", "Ajustes"],
  ["Familias", "lista:familias", "", "Ajustes"], ["Tipos de inversión", "lista:tipos", "", "Ajustes"], ["Proveedores", "lista:proveedores", "banco broker", "Ajustes"], ["Fuentes de ingreso", "lista:fuentes", "", "Ajustes"], ["Aportaciones rápidas", "plantillas", "repetir cada mes", "Ajustes"], ["Cerrojo", "cerrojo", "pin face id bloqueo", "Ajustes"], ["Novedades", "novedades", "version", "Ajustes"], ["Vaciar o borrar datos", "irAj:copias", "eliminar", "Ajustes"]
];
function buscarTodo(q) {
  var pal = normal(q).trim().split(/\s+/).filter(Boolean); if (!pal.length || pal.join("").length < 2) return [];
  var pesa = function (nombre, resto) { var n = normal(nombre), t = n + " " + n.replace(/[^a-z0-9 ]/g, "") + " " + normal(resto || ""); if (!pal.every(function (p) { return (" " + t).indexOf(" " + p) >= 0 || (p.length > 2 && n.indexOf(p) >= 0); })) return 0; return pal.every(function (p) { return n.indexOf(p) >= 0; }) ? (n.indexOf(pal[0]) === 0 ? 3 : 2) : 1; }, l = [], pon = function (k, x) { if (k) { x.k = k; l.push(x); } };
  var uc = estadoAlDia(S);
  S.posiciones.forEach(function (p) { var e = uc && uc.v[p.id], pr = porId(S.proveedores, p.providerId), t = tipoDe(S, p); pon(pesa(p.name, (pr ? pr.nombre : "") + " " + (t ? t.nombre : "")) * 2, { t: p.name, x: p.active ? [t && t.nombre, pr && pr.nombre].filter(Boolean).join(" · ") : "Ya no la tienes", a: "verPos:" + p.id, pos: p, v: e && p.active ? eur(e.val) : "" }); });
  S.objetivos.forEach(function (o) { pon(pesa(o.titulo) * 1.5, { t: (o.emoji ? o.emoji + " " : "") + tituloVisible(o.titulo), x: "Objetivo", a: "verObj:" + o.id, ic: "objetivos" }); });
  IR_A.forEach(function (x) { pon(pesa(x[0], x[2]), { t: x[0], x: x[3], a: x[1], ic: "adelante" }); });
  l.sort(function (a, b) { return b.k - a.k; }); l = l.slice(0, 6);
  var antes = ui.libro; ui.libro = { tipos: [], pos: "", fechas: "todo", q: q.trim() }; var m = filtrarLibro(); ui.libro = antes;
  if (m.length && q.trim().length > 2) l.push({ t: m.length + (m.length === 1 ? " movimiento" : " movimientos") + " con «" + q.trim() + "»", x: "Historial", a: "buscaMov:" + q.trim(), ic: "movi" });
  return l;
}
function buscaHTML(l) {
  return l.length ? '<div class="k" style="margin:4px 2px 8px">Ir a</div><div class="panel lista busca-res">' + l.map(function (x) { return '<button type="button" class="fila" data-h="bq:' + esc(x.a) + '">' + (x.pos ? identidadPos(x.pos) : insignia(x.ic, "cuadrado", 7, 36)) + '<span class="txt"><strong>' + esc(x.t) + "</strong><small>" + esc(x.x) + "</small></span>" + (x.v ? '<span class="der num">' + x.v + "</span>" : "") + "</button>"; }).join("") + "</div>" : "";
}
ACC_EXTRA.irPag = function (x) { irA("patrimonio"); ACC_EXTRA.pagina(x); };
ACC_EXTRA.irLab = function (x) { irA("patrimonio"); ACC_EXTRA.labIr(x); };
ACC_EXTRA.irAj = function (x) { irA("ajustes"); ACC_EXTRA.aj(x); };
ACC_EXTRA.buscaMov = function (q) { ui.libro = { tipos: [], pos: "", fechas: "todo", q: q }; ui.libroTope = 40; irA("patrimonio"); ACC_EXTRA.pagina("movimientos"); };

/* ---------- Ordenar posiciones ---------- */
var ORDENES = [["tipo", "Por tipo", "Agrupadas, como siempre"], ["valor", "Por valor", "De la que más vale a la que menos"], ["gana", "Por ganancia", "De la que más ha ganado a la que más pierde"], ["anio", "Por este año", "Según lo que rinde cada una este año"], ["nombre", "Por nombre", "De la A a la Z"]];
function ordenPos() { return (ORDENES.filter(function (x) { return x[0] === S.settings.ordenPos; })[0] || ORDENES[0])[0]; }
/* Las posiciones que tienes, en el orden que se ven: [{ t: título del grupo, filas }] */
function posOrdenadas(uc) {
  var o = ordenPos(), an = {}, y = String(new Date().getFullYear());
  var l = S.posiciones.filter(function (p) { return p.active && !p.candidata && !p.practica; }).map(function (p) { var e = uc && uc.v[p.id]; return { pos: p, val: e ? e.val : 0, inv: e ? e.inv : 0, ben: e ? e.val - e.inv : 0, stale: e && e.stale }; }).sort(function (a, b) { return b.val - a.val; });
  if (o === "tipo") { var g = {}, k = []; S.posiciones.forEach(function (p) { if (p.active && !p.candidata && !p.practica) { var t = tipoDe(S, p), i = t ? t.id : "__sin"; if (!g[i]) { g[i] = { t: t ? t.nombre : "Sin tipo", filas: [] }; k.push(i); } } }); l.forEach(function (r) { var t = tipoDe(S, r.pos); g[t ? t.id : "__sin"].filas.push(r); }); return k.map(function (i) { return g[i]; }); }
  if (o === "nombre") l.sort(function (a, b) { return a.pos.name.localeCompare(b.pos.name, "es"); });
  if (o === "gana" || o === "anio") {
    if (o === "anio") l.forEach(function (r) { if (esParado(S, r.pos)) return; var a = rentaAnios(S, r.pos.id)[0]; an[r.pos.id] = r.anio = a && a.anio === y ? a : { pct: null }; });
    var v = function (r) { return esParado(S, r.pos) ? -Infinity : o === "gana" ? r.ben : an[r.pos.id].pct == null ? -1e9 : an[r.pos.id].pct; }; l.sort(function (a, b) { var p = v(a), q = v(b); return p === q ? 0 : q > p ? 1 : -1; });
  }
  return [{ t: { valor: "De más a menos valor", gana: "De más a menos ganancia", anio: "Lo que rinde en " + y, nombre: "Por nombre" }[o], filas: l }];
}
function chipOrden() { return '<div class="orden-fila"><button type="button" class="chip mini" data-a="ordenPos" aria-haspopup="dialog">' + ORDENES.filter(function (x) { return x[0] === ordenPos(); })[0][1] + " ▾</button></div>"; }
ACC_EXTRA.ordenPos = function () {
  abrirHoja("Ordenar posiciones", '<div class="panel lista">' + ORDENES.map(function (x) { return '<button type="button" class="fila" data-h="o:' + x[0] + '"><span class="txt"><strong>' + x[1] + "</strong><small>" + x[2] + "</small></span>" + (ordenPos() === x[0] ? icono("check", 18) : "") + "</button>"; }).join("") + "</div>", { alAccion: function (a) { if (a.indexOf("o:") === 0) { S.settings.ordenPos = a.slice(2); guardar(); cerrarHoja(); pintar(); } } });
};

/* ---------- De una ficha a la siguiente ---------- */
function vecinasFicha(id) { var l = [].concat.apply([], posOrdenadas(estadoAlDia(S)).map(function (g) { return g.filas; })).map(function (r) { return r.pos; }), k = l.map(function (p) { return p.id; }).indexOf(id); return k < 0 || l.length < 2 ? null : { k: k, n: l.length, antes: l[k - 1] || null, sig: l[k + 1] || null }; }
function pieFicha(id) {
  var v = vecinasFicha(id); if (!v) return "";
  var b = function (p, d) { return p ? '<button type="button" class="' + d + '" data-h="ficha:' + p.id + '" aria-label="' + (d === "antes" ? "Anterior: " : "Siguiente: ") + esc(p.name) + '">' + (d === "antes" ? icono("atras", 16) : "") + "<span>" + esc(p.name) + "</span>" + (d === "sig" ? icono("adelante", 16) : "") + "</button>" : "<i></i>"; };
  return '<nav class="ficha-pasa" aria-label="Otras posiciones">' + b(v.antes, "antes") + '<small class="num">' + (v.k + 1) + " de " + v.n + "</small>" + b(v.sig, "sig") + "</nav>";
}
function pasarFicha(id, dir) { hojaVerPos(id); var f = $("#hoja form"); if (f && f.animate && !quieto()) f.animate([{ transform: "translate3d(" + dir * 60 + "px,0,0)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.16,1,.3,1)" }); }
function montarPasoFichas() {
  var h = $("#hoja"), g = null;
  h.addEventListener("touchstart", function (e) {
    g = null; if (e.touches.length !== 1 || !hojaActual || !hojaActual.ficha) return; var t = e.touches[0]; if (t.clientX < 20 || t.clientX > innerWidth - 20 || e.target.closest("input, select, textarea, svg, .graf-mix, .fotos, .chips, .asa, .hoja-cab, .ficha-barra")) return;
    var v = vecinasFicha(hojaActual.ficha); if (v) g = { x: t.clientX, y: t.clientY, t: e.timeStamp, v: v, dx: 0 };
  }, { passive: true });
  h.addEventListener("touchmove", function (e) {
    if (!g) return; var t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.va) { if (Math.abs(dx) + Math.abs(dy) < 12) return; if (Math.abs(dx) < 1.6 * Math.abs(dy) || h.style.transform) { g = null; return; } g.va = true; }
    if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); g.dx = dx; if (quieto()) return; var hay = dx < 0 ? g.v.sig : g.v.antes, f = h.querySelector("form"); f.style.transition = "none"; f.style.transform = "translate3d(" + (hay ? dx : dx / (1 + Math.abs(dx) / 50)) + "px,0,0)";
  }, { passive: false });
  var fin = function (e) {
    if (!g || !g.va) { g = null; return; } var q = g, f = h.querySelector("form"), p = q.dx < 0 ? q.v.sig : q.v.antes; g = null; if (!f) return;
    if (e.type === "touchend" && p && (Math.abs(q.dx) > innerWidth * .28 || Math.abs(q.dx) / Math.max(1, e.timeStamp - q.t) > .45)) { vibrar("ligero"); return pasarFicha(p.id, q.dx < 0 ? 1 : -1); }
    f.style.transition = "transform var(--m-cambio) var(--c-salida)"; f.style.transform = ""; setTimeout(function () { f.style.transition = ""; }, 280);
  };
  h.addEventListener("touchend", fin); h.addEventListener("touchcancel", fin);
}

/* ---------- Sumas en los campos ---------- */
/* El teclado de números del iPhone no trae «+»: mientras escribes un importe, salen dos teclas junto a él y el resultado. */
function montarSumas() {
  var bar = document.createElement("div"), campoS = null; bar.id = "sumas"; bar.hidden = true; bar.innerHTML = '<output class="num" aria-live="polite"></output><button type="button" data-s="+" aria-label="Sumar">+</button><button type="button" data-s="−" aria-label="Restar">−</button>'; document.body.appendChild(bar);
  var vale = function (i) { return i && i.matches && i.matches('input[inputmode="decimal"]:not([disabled])') && (i.classList.contains("importe") || /^ct:/.test(i.name)); };
  var sitio = function () { var v = window.visualViewport, tec = v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0, b = campoS && campoS.closest("#hoja, #flujo"), p = b && b.querySelector(".botonera, .fm-pie"), r = p && p.getBoundingClientRect(); /* sobre el teclado y, si se ve, sobre el botón de guardar */
    bar.style.bottom = Math.max(tec + 10, r && r.height && r.top < innerHeight - tec && r.bottom > innerHeight - tec - 90 ? innerHeight - r.top + 6 : 0) + "px"; };
  var lee = function () { var s = campoS && esSuma(campoS.value); bar.firstChild.textContent = s ? "= " + centTexto(aCent(campoS.value)) : ""; };
  var pon = function (k) { var i = campoS; if (!i) return; var v = i.value.trim(); if (!v) return; if (i.selectionStart != null && i.selectionStart < v.length && i.selectionEnd === i.selectionStart) v = i.value; v = /[+−-]$/.test(v) ? v.slice(0, -1) + k : v.replace(/,$/, "") + k; i.value = v; try { i.setSelectionRange(v.length, v.length); } catch (e) {} i.dispatchEvent(new Event("input", { bubbles: true })); lee(); };
  document.addEventListener("focusin", function (e) { if (!vale(e.target)) return; campoS = e.target; sitio(); lee(); bar.hidden = !(navigator.maxTouchPoints > 0); setTimeout(function () { if (!campoS || bar.hidden) return; sitio(); if (campoS.getBoundingClientRect().bottom > bar.getBoundingClientRect().top - 4) campoS.scrollIntoView({ block: "center" }); }, 350); });
  document.addEventListener("focusout", function (e) { if (e.target !== campoS) return; var i = campoS; campoS = null; bar.hidden = true; if (esSuma(i.value)) { i.value = centTexto(aCent(i.value)); i.dispatchEvent(new Event("input", { bubbles: true })); } });
  document.addEventListener("input", function (e) { if (e.target === campoS) lee(); });
  bar.addEventListener("mousedown", function (e) { e.preventDefault(); }); bar.addEventListener("touchstart", function (e) { e.stopPropagation(); }, { passive: true });
  bar.addEventListener("touchend", function (e) { e.preventDefault(); var b = e.target.closest("[data-s]"); if (b) pon(b.dataset.s); }); bar.addEventListener("click", function (e) { var b = e.target.closest("[data-s]"); if (b) pon(b.dataset.s); });
  if (window.visualViewport) ["resize", "scroll"].forEach(function (k) { visualViewport.addEventListener(k, function () { if (campoS) sitio(); }); });
}
var TECLAS_NUM = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "⌫"], NOMBRE_TECLA = { "⌫": "Borrar (mantén para borrar todo)", ",": "Coma", "+": "Sumar", "−": "Restar" };
function tecladoSumas(sinSuma) {
  var b = function (k, c) { return '<button type="button"' + (c ? ' class="' + c + '"' : "") + ' data-f="k:' + k + '" aria-label="' + (NOMBRE_TECLA[k] || k) + '">' + k + "</button>"; };
  return '<div class="teclado' + (sinSuma ? "" : " con-sumas") + '">' + TECLAS_NUM.map(function (k) { return b(k); }).join("") + (sinSuma ? "" : b("+", "t-op t-mas") + b("−", "t-op t-menos")) + "</div>";
}
/* Lo tecleado, en grande; si es una suma, la cuenta arriba y el resultado debajo */
function cifraTecleada(buf, suf) {
  var f = function (s) { return s.split(",")[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (s.indexOf(",") >= 0 ? "," + s.split(",")[1] : ""); }, cola = ' <span class="quiet fm-suf">' + esc(suf) + "</span>";
  if (/[+−]/.test(buf || "")) return '<small class="fm-suma num">' + buf.split(/([+−])/).map(function (x) { return /[+−]/.test(x) ? " " + x + " " : f(x); }).join("") + '<span class="cursor"></span></small><span>' + f(centTexto(centBuf(buf)).replace(/\./g, "").replace(/,00$/, "")) + "</span>" + cola;
  return '<span class="' + (buf ? "" : "quiet") + '">' + f(buf || "0") + '</span><span class="cursor"></span>' + cola;
}

/* ---------- «Atrás» de Android ---------- */
/* Una entrada de sobra en el historial recoge el botón: cierra lo que haya encima, vuelve a la pantalla anterior y, en Inicio, deja salir.
   Chrome solo cuenta las entradas añadidas después de tocar la página: por eso se pone con el primer toque. */
function atrasSistema() {
  if ($("#cine") || $("#cerrojo") || $("#puerta")) return true;
  var v = $("#visor"); if (v) { var x = v.querySelector("button"); if (x) x.click(); else v.click(); return true; }
  if ($("#patio") && $("#hoja").hidden) { var c = $("#patio").querySelector('[aria-label^="Cerrar"], [data-pt="cerrar"]'); if (c) c.click(); return true; }
  var h = capaEncima(null, -1); if (h) { if (h.cierra) h.cierra(); else { var s = $("#flujo").querySelector('[data-f="salir"]'); if (s) s.click(); } return true; }
  if (_rueda && _rueda.st.abierta) { _rueda.cerrar(); return true; }
  if (viajarLugar(-1)) return true; if (paginaAbierta()) { volverPagina(); return true; } if (ui.tab !== "inicio") { irA("inicio"); return true; }
  return false;
}
function montarAtras() {
  if (!/Android/i.test(navigator.userAgent)) return; var puesta = false, pon = function () { if (!puesta) { puesta = true; history.pushState({ m1: 1 }, ""); } };
  document.addEventListener("pointerup", pon, true); document.addEventListener("keyup", pon, true);
  window.addEventListener("popstate", function () { puesta = false; if (atrasSistema()) pon(); else avisar("Pulsa atrás otra vez para salir"); });
}
