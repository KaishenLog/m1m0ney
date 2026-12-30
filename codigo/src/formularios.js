/* =========================================================================
   M1M0NEY 2 · hojas y formularios
   ========================================================================= */

var hojaActual = null;

function abrirHoja(titulo, cuerpo, op) {
  op = op || {};
  var h = $("#hoja"), velo = $("#velo");
  h.dataset.sucio = op.sucio ? "1" : ""; window._hojaAbiertaEn = Date.now();
  /* Una hoja abierta encima de un paso a paso (p. ej. «No hay bastante») tiene que quedar por delante de él. */
  var sobreFlujo = !$("#flujo").hidden, sobrePatio = !!document.getElementById("patio"); h.style.zIndex = sobrePatio ? "52" : sobreFlujo ? "46" : ""; velo.style.zIndex = sobrePatio ? "51" : sobreFlujo ? "45" : "";
  h.innerHTML = '<div class="asa"></div><div class="hoja-cab">' + (op.volver ? '<button type="button" class="icobtn" data-h="__volver" aria-label="Volver">' + icono("atras", 18) + "</button>" : "") +
    "<h2>" + esc(titulo) + '</h2><button type="button" class="icobtn" data-h="__cerrar" aria-label="Cerrar">' + icono("cerrar", 18) + "</button></div>" +
    '<form novalidate autocomplete="off">' + cuerpo + "</form>";
  hojaActual = op;
  h.hidden = false; velo.hidden = false;
  requestAnimationFrame(function () { h.classList.add("on"); velo.classList.add("on"); });
  h.scrollTop = 0;
  ponerUnidades(h);
  var form = h.querySelector("form");
  /* Un solo envío: si la hoja ya se está cerrando (o la ha sustituido otra), el segundo toque de un doble toque no guarda otra vez. */
  form.onsubmit = function (e) { e.preventDefault(); if (hojaActual !== op || !h.classList.contains("on")) return; if (op.alEnviar) op.alEnviar(leerForm(form), form); };
  form.oninput = function (e) { if (op.alCambiar) op.alCambiar(e, form); };
  cargarMiniaturas(h); ARENA.pintar();
  var ap = desplazador(), my = ap.scrollTop + ap.clientHeight / 2; ["#cielo", "#vista"].forEach(function (s) { var e = $(s); e.style.transformOrigin = "50% " + (my - e.offsetTop) + "px"; }); if (ARENA.capa()) ARENA.capa().style.transformOrigin = "50% " + (my - ARENA.capa().offsetTop) + "px";
  document.body.classList.add("con-hoja"); /* C12 · el fondo se aleja */
  if (op.foco) { var f = h.querySelector(op.foco); if (f) setTimeout(function () { f.focus(); }, 280); }
}
function cerrarHoja() {
  var h = $("#hoja"), velo = $("#velo");
  h.classList.remove("on"); velo.classList.remove("on");
  hojaActual = null; document.body.classList.remove("con-hoja");
  setTimeout(function () { if (!hojaActual) { h.hidden = true; velo.hidden = true; h.innerHTML = ""; ARENA.pintar(); h.style.zIndex = ""; velo.style.zIndex = ""; } }, 260);
}
/* Guardar una edición buscando el registro por su id (no por el objeto: si los datos se recargaron con la hoja abierta, el objeto ya no es el mismo). */
function reemplazarPorId(lista, id, x) { x.id = x.id || id; var i = lista.findIndex(function (y) { return y.id === id; }); if (i >= 0) lista[i] = x; else lista.push(x); }
function leerForm(form) {
  var o = {};
  Array.prototype.forEach.call(form.elements, function (el) {
    if (!el.name) return;
    if (el.type === "checkbox") o[el.name] = el.checked;
    else if (el.type === "radio") { if (el.checked) o[el.name] = el.value; }
    else o[el.name] = el.value;
  });
  form.querySelectorAll("[data-valor]").forEach(function (g) { o[g.dataset.nombre] = g.dataset.valor; });
  return o;
}

/* Piezas de formulario */
function campo(etiqueta, dentro, ayuda) { return '<label class="campo"><span>' + etiqueta + "</span>" + dentro + (ayuda ? "<small>" + ayuda + "</small>" : "") + "</label>"; }
function texto(nombre, valor, ph, extra) { return '<input name="' + nombre + '" value="' + esc(valor || "") + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : "") + (extra || "") + ">"; }
function importe(nombre, cent, ph, mon) {
  return '<input class="importe" name="' + nombre + '" type="text" inputmode="decimal" value="' + esc(cent == null ? "" : centTexto(cent)) + '" placeholder="' + (ph || "0,00") + '"' + (mon && mon !== base() ? ' data-unidad="' + esc((MONEDAS[mon] || {}).simbolo || mon) + '"' : "") + ">";
}
/* Cada campo dice en qué se escribe: euros (o la moneda de la posición), participaciones o %. */
var CAMPOS_PARTICIPACIONES = ["units", "unitsSrc", "unidadesMov", "unidadesSrc"];
function ponerUnidades(raiz) {
  if (!raiz) return;
  raiz.querySelectorAll("input.importe:not(.sim-v), input[name]").forEach(function (i) {
    if (i.parentNode.classList.contains("con-unidad") || i.type === "range" || i.type === "checkbox" || i.type === "date" || i.type === "search") return;
    var u = i.dataset.unidad || (i.classList.contains("importe") && !i.classList.contains("sim-v") ? ((MONEDAS[base()] || {}).simbolo || base()) : CAMPOS_PARTICIPACIONES.indexOf(i.name) >= 0 ? "part." : i.name === "ret" ? "%" : "");
    if (!u) return;
    var w = document.createElement("span"); w.className = "con-unidad";
    i.parentNode.insertBefore(w, i); w.appendChild(i);
    var s = document.createElement("span"); s.className = "unidad"; s.textContent = u; s.setAttribute("aria-hidden", "true"); w.appendChild(s);
  });
}
function numero(nombre, v, ph) { return '<input name="' + nombre + '" type="text" inputmode="decimal" value="' + esc(v == null ? "" : numTexto(v)) + '" placeholder="' + (ph || "") + '">'; }
function fechaIn(nombre, v) { return '<input name="' + nombre + '" type="date" value="' + esc(v || hoyISO()) + '">'; }
/* Selector de chips: valor guardado en data-valor del contenedor. */
function selector(nombre, opciones, valor, extra) {
  return '<div class="selector" data-nombre="' + nombre + '" data-valor="' + esc(valor == null ? "" : valor) + '">' + opciones.map(function (o) {
    return '<button type="button" data-h="sel:' + nombre + ":" + esc(o.v) + '" class="' + (String(o.v) === String(valor) ? "on" : "") + '">' + (o.ic || "") + esc(o.t) + "</button>";
  }).join("") + (extra || "") + "</div>";
}
function selectorPos(nombre, valor, filtro, nulo) {
  var l = S.posiciones.filter(function (p) { return (p.active || p.id === valor) && (!filtro || filtro(p)); });
  return '<select name="' + nombre + '">' + (nulo ? '<option value="">' + esc(nulo) + "</option>" : "") + l.map(function (p) {
    return '<option value="' + p.id + '"' + (p.id === valor ? " selected" : "") + ">" + esc(p.name) + (p.currency && p.currency !== base() ? " · " + p.currency : "") + "</option>";
  }).join("") + "</select>";
}
function paleta(nombre, valor) {
  var h = '<div class="paleta" data-nombre="' + nombre + '" data-valor="' + (valor || "") + '">';
  for (var i = 1; i <= NCOLORES; i++) h += '<button type="button" data-h="sel:' + nombre + ":" + i + '" class="' + (Number(valor) === i ? "on" : "") + '" style="background:var(--c' + i + ')" aria-label="Color ' + i + '"></button>';
  return h + "</div>";
}
function rejillaIconos(nombre, valor) {
  return '<div class="rejilla-iconos" data-nombre="' + nombre + '" data-valor="' + (valor || "") + '">' + ICONOS_ELEGIBLES.map(function (n) {
    return '<button type="button" data-h="sel:' + nombre + ":" + n + '" class="' + (valor === n ? "on" : "") + '" aria-label="' + n + '">' + icono(n, 22) + "</button>";
  }).join("") + "</div>";
}
function formas(nombre, valor, color, ic) {
  return selector(nombre, FORMAS.map(function (f) { return { v: f, t: "", ic: insignia(ic || "punto", f, color || 0, 30) }; }), valor || "");
}
function botonera(prim, secundario, exito) {
  return '<div class="botonera">' + (secundario || '<button type="button" class="btn" data-h="__cerrar">Cancelar</button>') + '<button type="submit" class="btn prim' + (exito ? " hap-exito" : "") + '">' + prim + "</button></div>";
}
/* Clic en un chip de selector: marca y guarda el valor (sin repintar la hoja). */
function marcarSelector(nombre, valor) {
  var g = $('#hoja [data-nombre="' + nombre + '"]'); if (!g) return;
  g.dataset.valor = valor;
  g.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.dataset.h === "sel:" + nombre + ":" + valor); });
}

/* ---------- Posición ---------- */

function hojaPosicion(p, borrador) {
  var nuevo = !p;
  var d = borrador || (p ? clone(p) : { name: "", tipoId: (S.tipos[0] || {}).id, providerId: null, currency: base(), fotos: [], active: true });
  var perfil = perfilActivo(S);
  var tipos = S.tipos.map(function (t) { return { v: t.id, t: t.nombre, ic: insignia(t.icono, t.forma, t.color, 22) }; });
  var cuerpo = campo("¿Qué es?", texto("name", d.name, "Fondo indexado, cuenta del banco, bitcoin…", ' required maxlength="60"')) +
    campo("Tipo", selector("tipoId", tipos, d.tipoId, '<button type="button" data-h="nuevoTipo">' + icono("mas", 16) + "Nuevo tipo</button>")) +
    '<details class="mas-campos"' + (nuevo && !borrador ? "" : " open") + "><summary>Más detalles (opcional)</summary>" +
    campo("Dónde está", selector("providerId", [{ v: "", t: "Sin indicar" }].concat(S.proveedores.map(function (x) { return { v: x.id, t: x.nombre }; })), d.providerId || "",
      '<button type="button" data-h="nuevoProv">' + icono("mas", 16) + "Nuevo</button>")) +
    campo("Moneda", selector("currency", S.settings.monedas.map(function (m) { return { v: m, t: m }; }), d.currency || base(),
      '<button type="button" data-h="monedas">' + icono("mas", 16) + "Otra</button>")) +
    campo("¿Cada cuánto la actualizas?", selector("cada", CADA.map(function (c) { return { v: c[0], t: c[1] }; }), d.cada || "mes"), "Las que cambian poco (un plan de pensiones, un depósito) se las salta la foto del mes hasta que les toque") +
    campoMercado(d) + campoCuenta(d) + camposCompra(d, p) +
    campo("Por qué la tienes", '<textarea name="motivo" placeholder="Ej.: para dentro de 20 años, sin tocar">' + esc(d.motivo || "") + "</textarea>", "Te lo recordará al vender y en la revisión anual") +
    campo("Descripción", '<textarea name="desc" placeholder="ISIN, condiciones, notas…">' + esc(d.desc || "") + "</textarea>") +
    campo("Tributa", '<select name="regla"><option value="">Como su tipo</option>' + perfil.reglas.map(function (r) {
      return '<option value="' + r.id + '"' + (d.regla === r.id ? " selected" : "") + ">" + esc(r.nombre) + "</option>";
    }).join("") + "</select>", "Cómo calcula " + esc(perfil.organismo || "Hacienda") + " lo que se llevaría") +
    campo("Icono propio", rejillaIconos("icono", d.icono), "Si no eliges, usa el de su tipo") +
    campo("Forma", formas("forma", d.forma, d.color || (porId(S.tipos, d.tipoId) || {}).color, d.icono || (porId(S.tipos, d.tipoId) || {}).icono)) +
    campo("Color", paleta("color", d.color)) +
    '<label class="campo" style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="candidata"' + (d.candidata ? " checked" : "") + ' style="width:22px;height:22px;min-height:0"><span style="margin:0">Aún no la tengo: es una candidata</span></label>' +
    '<label class="campo" style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="practica"' + (d.practica ? " checked" : "") + ' style="width:22px;height:22px;min-height:0"><span style="margin:0">De práctica: no cuenta en mi patrimonio</span></label>' +
    "</details>" +
    campo("Fotos", bloqueFotos(d.fotos), "El contrato, la finca, el reloj… Se guardan solo en este móvil") +
    botonera(nuevo ? "Añadir" : "Guardar", nuevo ? null : '<button type="button" class="btn peligro" data-h="borrar">' + icono("borrar", 18) + "</button>");

  abrirHoja(nuevo ? "Nueva posición" : "Editar posición", cuerpo, {
    foco: nuevo ? 'input[name="name"]' : null,
    alAccion: function (a, el, form) {
      var x = Object.assign(d, leerPos(form)); x._compra = true;
      if (a === "nuevoTipo") return hojaTipo(null, function () { hojaPosicion(p, x); });
      if (a === "nuevoProv") return hojaProveedor(null, function () { hojaPosicion(p, x); });
      if (a === "monedas") return hojaMonedas(function () { hojaPosicion(p, x); });
      if (a === "foto+") return elegirFotos(function (ids) { x.fotos = (x.fotos || []).concat(ids); hojaPosicion(p, x); });
      if (a.indexOf("fotox:") === 0) { x.fotos = x.fotos.filter(function (f) { return f !== a.slice(6); }); return hojaPosicion(p, x); }
      if (a === "borrar") return borrarPosicion(p);
      if (a === "mercado") return hojaBuscarMercado(x, function () { hojaPosicion(p, x); });
      if (a === "mercadoX") { delete x.mercado; delete x.cuenta; return hojaPosicion(p, x); }
      if (a.indexOf("sel:cuenta:") === 0) { x._okPrecio = false; return hojaPosicion(p, x); }
    },
    alEnviar: function (f, form) {
      var x = Object.assign(d, leerPos(form));
      if (!x.name.trim()) return avisarCampo("name", "Ponle un nombre");
      if (!x.tipoId) return avisarCampo("tipoId", "Elige un tipo, o crea uno");
      var cu = revisarCompra(p, x, form); if (cu.error) return cu.campo ? avisarCampo(cu.campo, cu.error) : avisar(cu.error);
      cerrarHoja();
      cambiar(function () {
        x.name = x.name.trim();
        delete x._okPrecio; delete x._compra; delete x._precioTxt; delete x._unitsTxt; if (x.cuenta !== "mano") delete x.cuenta;
        if (nuevo) { x.id = uid("p"); x.createdAt = new Date().toISOString(); S.posiciones.push(x); }
        else reemplazarPorId(S.posiciones, p.id, x);
        if (x.currency !== base() && S.settings.monedas.indexOf(x.currency) < 0) S.settings.monedas.push(x.currency);
        if (cu.aplicar) cu.aplicar(x);
      }, nuevo ? "Posición añadida: " + x.name : cu.mensaje || "Guardado");
    }
  });
  if (!nuevo) porPartes($("#hoja form"), p.id);
}
/* Si a una parte escondida le falta algo, se enseña antes de avisar */
function mostrarParte(el) { var c = el.closest(".campo"), d = el.closest(".dos"); [c, d].forEach(function (x) { if (x) x.hidden = false; }); var p = c && c.querySelector(":scope > .pp-fila"); if (p) p.click(); }
/* 2.27 · Editar por partes: lo que ya está puesto, en una línea que se abre al tocarla; lo vacío, detrás de «Añadir».
   Los campos siguen todos en el formulario: solo cambia lo que se ve. */
var _partes = {}; /* qué has abierto en esta edición; se olvida al cerrar */
function porPartes(form, clave) {
  if (!form) return; if (_partes.id !== clave || !hojaActual) _partes = { id: clave, ab: {} };
  var det = form.querySelector(".mas-campos"), anade = [], caja = document.createElement("div"); if (det) { det.open = true; det.classList.add("sin-cabecera"); }
  var vacio = function (c) {
    var g = c.querySelector("[data-valor]"), t = c.querySelectorAll("input:not([type=checkbox]), textarea, select"), k = c.querySelector("input[type=checkbox]");
    if (k) return !k.checked; if (c.querySelector(".fotos")) return !c.querySelector(".ft"); if (g && g.dataset.valor) return false;
    return Array.prototype.every.call(t, function (x) { return !String(x.value || "").trim() && x.placeholder !== "Hacen falta"; });
  };
  var dice = function (g) { var b = g.querySelector("button.on"); return b ? (b.textContent.trim() || (b.innerHTML.indexOf("<svg") >= 0 || g.classList.contains("paleta") ? b.outerHTML.replace(/<button[^>]*style="([^"]*)"[^>]*>.*<\/button>/, '<i class="pp-color" style="$1"></i>').replace(/<\/?button[^>]*>/g, "") : "")) : "Sin elegir"; };
  Array.prototype.forEach.call(form.querySelectorAll(".campo"), function (c, n) {
    var et = c.querySelector(":scope > span"), nombre = et ? et.textContent.trim() : "", g = c.querySelector(":scope > [data-nombre]"), k = nombre || "c" + n; if (!nombre || c.querySelector('[name="name"]')) return;
    /* Precio y participaciones van juntos: o los dos, o ninguno */
    var dos = c.closest(".dos"); if (dos) { if (c !== dos.querySelector(".campo") || Array.prototype.some.call(dos.querySelectorAll(".campo"), function (x) { return !vacio(x); })) return; c = dos; k = "compra"; nombre = "Precio y participaciones"; }
    if (vacio(c) && !_partes.ab[k]) { c.hidden = true; anade.push([k, nombre.replace(/^De práctica.*/, "Es de práctica").replace(/^Aún no la tengo.*/, "Aún no la tengo"), c]); return; }
    if (g && !_partes.ab[k]) {
      var b = document.createElement("button"); b.type = "button"; b.className = "pp-fila"; b.innerHTML = "<span>" + esc(nombre) + "</span><b>" + (/^(<|&)/.test(dice(g)) ? dice(g) : esc(dice(g))) + "</b>" + icono("adelante", 16); b.setAttribute("aria-expanded", "false");
      c.classList.add("pp-plegado"); c.insertBefore(b, c.firstChild);
      b.onclick = function () { _partes.ab[k] = 1; c.classList.remove("pp-plegado"); c.classList.add("entra"); b.remove(); };
    }
  });
  if (!anade.length) return;
  caja.className = "campo pp-anade"; caja.innerHTML = '<span>Añadir</span><div class="selector">' + anade.map(function (x, i) { return '<button type="button" data-pp="' + i + '">' + icono("mas", 14) + esc(x[1]) + "</button>"; }).join("") + "</div>";
  form.insertBefore(caja, form.querySelector(".botonera"));
  caja.onclick = function (e) {
    var b = e.target.closest("[data-pp]"); if (!b) return; e.stopPropagation(); var x = anade[+b.dataset.pp], c = x[2]; _partes.ab[x[0]] = 1; c.hidden = false; c.classList.add("entra"); b.remove(); if (!caja.querySelector("[data-pp]")) caja.remove();
    var k = c.querySelector("input[type=checkbox]"), i = c.querySelector("textarea, input:not([type=checkbox])"); if (k) { k.checked = true; $("#hoja").dataset.sucio = "1"; } else if (i) i.focus({ preventScroll: true });
    c.scrollIntoView({ block: "center", behavior: quieto() ? "auto" : "smooth" });
  };
}
/* ---------- 2.13 · Comisiones de una posición ----------
   Reglas de compra y venta (fijo, %, mínimo y máximo), cobro periódico (custodia, mantenimiento) y el coste del fondo,
   que ya va en su precio y solo se enseña. Las plantillas de brókers son sugerencias: se pueden cambiar o ignorar. */
var PLANTILLAS_COM = [
  { id: "nada", t: "Sin comisiones", c: {}, v: {} },
  { id: "tr", t: "Trade Republic · 1 €", c: { fijo: 100 }, v: { fijo: 100 } },
  { id: "myetf", t: "MyInvestor ETF · 0,12 %", c: { pct: 0.12, min: 100, max: 2500 }, v: { pct: 0.12, min: 100, max: 2500 } },
  { id: "myacc", t: "MyInvestor acciones · 0,12 %", c: { pct: 0.12, min: 300, max: 2500 }, v: { pct: 0.12, min: 300, max: 2500 } },
  { id: "open", t: "Openbank · 1 €", c: { fijo: 100 }, v: { fijo: 100 } },
  { id: "degiro", t: "DEGIRO ETF · 1 €", c: { fijo: 100 }, v: { fijo: 100 } }
];
var CADA_COBRO = [["0", "Nunca"], ["1", "Mes"], ["3", "Trimestre"], ["6", "Semestre"], ["12", "Año"]];
function reglaTexto(r) {
  if (!r) return "nada";
  var l = [];
  if (r.fijo) l.push(eur(r.fijo, 2));
  if (r.pct) l.push(numTexto(r.pct) + " %");
  var t = l.join(" + ");
  if (r.min) t += (t ? " · " : "") + "mín. " + eur(r.min, 2);
  if (r.max) t += " · máx. " + eur(r.max, 2);
  return t || "nada";
}
function resumenComisiones(p, e) {
  var c = p.com || {}, filas = [], pagadas = comisionesEntre(S, null, null, p.id);
  if (c.compra || c.venta) filas.push(["Al comprar", reglaTexto(c.compra)], ["Al vender", reglaTexto(c.venta)]);
  if (c.cargo) filas.push(["Cobro periódico", reglaTexto(c.cargo).replace("%", "% al año") + " · cada " + (CADA_COBRO.filter(function (x) { return x[0] === String(c.cargo.cada); })[0] || ["", ""])[1].toLowerCase()]);
  if (c.ter) filas.push(["Coste del fondo o plan", numTexto(c.ter) + " % al año" + (e && e.val ? " · ≈ " + eur(Math.round(e.val * c.ter / 100)) : "")]);
  if (pagadas) filas.push(["Pagadas hasta hoy", eur(pagadas, 2)]);
  var c10 = p.com ? costeComisiones(S, p.id, 10) : null; if (c10 && c10.coste > 0) filas.push(["En diez años, te restarían", "≈ " + eur(c10.coste)]);
  return '<div class="panel pad">' + (filas.length ? '<div class="hac-filas">' + filas.map(function (f) { return "<div><span>" + f[0] + '</span><b class="num">' + f[1] + "</b></div>"; }).join("") + "</div>" : '<p class="quiet" style="margin:0 0 6px">Sin comisiones apuntadas.</p>') +
    (c.ter ? '<p class="tiny" style="margin:6px 0 0">El coste del fondo ya está descontado en su precio: la app no lo resta otra vez.</p>' : "") +
    '<button type="button" class="textlink" data-h="comisiones">' + (p.com ? "Cambiar comisiones" : "Añadir comisiones") + "</button></div>";
}
/* Las demás del mismo sitio y del mismo tipo, para no repetirlo una a una. */
function hermanasCom(p) {
  return p.providerId ? S.posiciones.filter(function (x) { return x !== p && x.active && x.providerId === p.providerId && x.tipoId === p.tipoId; }) : [];
}
function hojaComisiones(p, borrador) {
  var c = borrador || clone(p.com || {}), parado = esParado(S, p);
  var campoPct = function (n, v) { return '<input name="' + n + '" type="text" inputmode="decimal" value="' + esc(v ? numTexto(v) : "") + '" placeholder="0">'; };
  var campoEur = function (n, v) { return '<input class="importe" name="' + n + '" type="text" inputmode="decimal" value="' + esc(v ? centTexto(v) : "") + '" placeholder="0">'; };
  var regla = function (pre, r) {
    r = r || {};
    return '<div class="dos">' + campo("Fijo en €", campoEur(pre + "fijo", r.fijo)) + campo("% del importe", campoPct(pre + "pct", r.pct)) + "</div>" +
      '<div class="dos">' + campo("Mínimo en €", campoEur(pre + "min", r.min)) + campo("Máximo en €", campoEur(pre + "max", r.max)) + "</div>";
  };
  var g = c.cargo || {}, herm = hermanasCom(p), prov = porId(S.proveedores, p.providerId);
  var cuentas = S.posiciones.filter(function (x) { return x.active && esParado(S, x); });
  var cuerpo = (parado ? "" : '<div class="k" style="margin:0 2px 6px">Partir de una</div><div class="ap-chips" style="margin-bottom:6px">' + PLANTILLAS_COM.map(function (x) { return '<button type="button" class="chip" data-h="plcom:' + x.id + '">' + esc(x.t) + "</button>"; }).join("") + "</div>" +
      '<p class="tiny" style="margin:0 2px 14px">Revisadas en diciembre de 2026. Comprueba la tuya en tu contrato: cambian.</p>' +
      '<div class="k" style="margin:0 2px 6px">Al comprar</div>' + regla("c_", c.compra) +
      '<div class="k" style="margin:6px 2px 6px">Al vender</div>' + regla("v_", c.venta)) +
    '<div class="k" style="margin:6px 2px 6px">Cobro periódico (custodia, mantenimiento)</div>' +
    campo("Cada cuánto", selector("cada", CADA_COBRO.map(function (x) { return { v: x[0], t: x[1] }; }), String(g.cada || 0)), "Te preguntaré cuando toque para apuntarlo") +
    (g.cada ? '<div class="dos">' + campo("Fijo por cobro", campoEur("g_fijo", g.fijo)) + campo("% al año", campoPct("g_pct", g.pct)) + "</div>" +
      '<div class="dos">' + campo("Mínimo por cobro", campoEur("g_min", g.min)) + campo("Primer cobro", fechaIn("g_desde", g.desde || hoyISO())) + "</div>" +
      (cuentas.length ? campo("Lo cobran de", selectorPos("g_de", g.de || (parado ? p.id : (cuentas.filter(function (x) { return x.providerId && x.providerId === p.providerId; })[0] || {}).id || ""), function (x) { return esParado(S, x); }, "De esta misma posición")) : "") : "") +
    (parado ? "" : campo("Coste del fondo o plan, % al año (opcional)", campoPct("ter", c.ter), "Gestión y depósito. Ya va descontado en el precio: solo para que lo veas")) +
    (herm.length ? '<label class="check-fila"><input type="checkbox" name="hermanas"><span>Poner lo mismo en las otras ' + herm.length + " de " + esc(prov ? prov.nombre : "este sitio") + " del mismo tipo</span></label>" : "") +
    botonera("Guardar");
  var leer = function (form) {
    var f = leerForm(form), num = function (n) { return f[n] ? parseNum(f[n]) : 0; }, cen = function (n) { return f[n] ? Math.max(0, aCent(f[n])) : 0; };
    var x = { compra: { fijo: cen("c_fijo"), pct: num("c_pct"), min: cen("c_min"), max: cen("c_max") }, venta: { fijo: cen("v_fijo"), pct: num("v_pct"), min: cen("v_min"), max: cen("v_max") }, ter: num("ter") };
    var cada = Number(f.cada || 0);
    if (cada) x.cargo = { cada: cada, fijo: cen("g_fijo"), pct: num("g_pct"), min: cen("g_min"), desde: f.g_desde || g.desde || hoyISO(), de: f.g_de === undefined ? g.de : f.g_de || null, hechas: g.hechas };
    if (parado) { delete x.compra; delete x.venta; delete x.ter; }
    return { x: x, hermanas: f.hermanas };
  };
  abrirHoja("Comisiones · " + p.name, cuerpo, {
    volver: true,
    alAccion: function (a, el, form) {
      if (a === "__volver") return hojaVerPos(p.id);
      if (a.indexOf("plcom:") === 0) {
        var pl = PLANTILLAS_COM.filter(function (z) { return z.id === a.slice(6); })[0], cur = leer(form).x;
        cur.compra = clone(pl.c); cur.venta = clone(pl.v); return hojaComisiones(p, cur);
      }
      if (a.indexOf("sel:cada:") === 0) { var y = leer(form).x, n = Number(a.slice(9)); y.cargo = n ? Object.assign(y.cargo || { desde: g.desde || hoyISO() }, { cada: n }) : null; return hojaComisiones(p, y); }
    },
    alEnviar: function (f, form) {
      var r = leer(form), com = limpiarCom(r.x);
      if (r.x.cargo && !(com && com.cargo)) return avisarCampo("g_fijo", "Pon cuánto te cobran cada vez (fijo o %)");
      var lista = [p].concat(r.hermanas ? herm : []);
      cerrarHoja();
      cambiar(function () {
        lista.forEach(function (z) {
          var copia = com ? clone(com) : null;
          /* El cobro periódico es de cada cuenta: a las hermanas solo les llegan compra, venta y coste. */
          if (copia && z !== p) { delete copia.cargo; if (z.com && z.com.cargo) copia.cargo = z.com.cargo; }
          if (copia && Object.keys(copia).length) z.com = copia; else delete z.com;
        });
      }, lista.length > 1 ? "Comisiones guardadas en " + lista.length + " posiciones" : "Comisiones guardadas");
      hojaVerPos(p.id);
    }
  });
}
/* ---------- 2.10.1 · Quién lleva la cuenta: Yahoo o a mano ---------- */
function tipoParado(d) { var t = porId(S.tipos, d.tipoId); return !!(t && t.parado); }
function campoCuenta(d) {
  if (!d.mercado || !d.mercado.s || tipoParado(d)) return "";
  var v = d.cuenta === "mano" ? "mano" : "yahoo";
  return campo("¿Quién lleva la cuenta?", selector("cuenta", [{ v: "yahoo", t: fuentePrecio(d) }, { v: "mano", t: "A mano" }], v),
    v === "yahoo" ? "Automático: vale tus participaciones × su último precio y se ajusta solo cada vez que abres la app. Lo aportado sale de tu precio medio de compra" :
      "Tú tecleas su valor en la foto del mes; el precio de " + fuentePrecio(d) + " solo se te propone");
}
/* Estado de compra de una posición existente: participaciones y precio medio de hoy, y si hay conflicto con las fotos. */
function compraHoy(p) {
  if (!p) return null;
  var hoyE = estadoAlDia(S), uc = ultimoCorte(S);
  if (!uc || !uc.v[p.id] || !hoyE || !hoyE.v[p.id] || esParado(S, p)) return null;
  var e = hoyE.v[p.id], ud = e.units > 0 ? e.units : (unidadesEn(S, p.id, uc, hoyISO()).unidades || null);
  return { e: e, units: ud, medio: ud ? precioMedio(S, p, hoyE) : null, conflicto: conflictoCuenta(S, p, hoyE) };
}
function porUdsBorrador(d, p) { return !tipoParado(d) && (d.units > 0 || (p ? porParticipaciones(S, p) : false)); }
function camposCompra(d, p) {
  var yahoo = (d.mercado && d.mercado.s && d.cuenta !== "mano" && !tipoParado(d)) || porUdsBorrador(d, p);
  var ch = yahoo ? compraHoy(p) : null, mon = d.currency || base();
  var vPrecio = d._precioTxt != null && d._compra ? d._precioTxt : ch && !ch.conflicto && ch.medio != null ? precioCampo(ch.medio) : d.precio != null ? precioCampo(d.precio) : "";
  var vUds = d._unitsTxt != null && d._compra ? d._unitsTxt : ch && ch.units ? numTexto(ch.units).replace(/\./g, "") : d.units != null ? numTexto(d.units).replace(/\./g, "") : "";
  var inPrecio = '<input class="importe" name="precio" type="text" inputmode="decimal" value="' + esc(vPrecio) + '" placeholder="0,00"' + (mon !== base() ? ' data-unidad="' + esc((MONEDAS[mon] || {}).simbolo || mon) + '"' : "") + ">";
  var inUds = '<input name="units" type="text" inputmode="decimal" value="' + esc(vUds) + '" placeholder="' + (yahoo ? "Hacen falta" : "Opcional") + '">';
  var aviso = "";
  var mz = p ? mezclaDe(S, p) : null;
  if (mz) aviso = '<div class="nota aviso">' + icono("aviso", 16) + " Hay cifras mezcladas" + (ch && ch.conflicto ? ": con este precio pagaste " + eur(ch.conflicto.ficha, 2) + " y tus fotos dicen " + eur(ch.conflicto.fotos, 2) : "") +
    ". Pon aquí participaciones y precio medio como dice tu bróker hoy y será tu punto de partida: desde ahí todo irá con participaciones. Si no los tocas, todo se queda como está.</div>";
  return '<div class="dos">' + campo(yahoo ? "Precio medio de compra" : "Precio de compra", inPrecio, yahoo ? (ch ? "Lo aportado ÷ tus participaciones. Cámbialo y cambia lo aportado" : "Tu coste medio por participación") : "Lo que pagaste, en su moneda") +
    campo("Participaciones", inUds, yahoo && ch ? "Las de hoy, con tus movimientos" : "Acciones, participaciones…") + "</div>" + aviso;
}
/* Antes de guardar: validar que Yahoo pueda llevarla y preparar los cambios de aportado y participaciones. */
function revisarCompra(p, x, form) {
  var f = leerForm(form), yahoo = x.mercado && x.mercado.s && x.cuenta !== "mano" && !tipoParado(x);
  if (!x.mercado) delete x.cuenta;
  if (x.cuenta !== "mano") delete x.cuenta;
  var porUds = yahoo || porUdsBorrador(x, p);
  /* Participaciones y precio medio van juntos: uno sin el otro sería mezclar. */
  if (!yahoo && !tipoParado(x) && f.precio && !f.units && !(p && porParticipaciones(S, p))) return { campo: "units", error: "Con precio de compra, pon también tus participaciones (o deja los dos vacíos)" };
  if (!porUds) return {};
  var mon = x.currency || base();
  if (x.mercado.m && x.mercado.m !== mon) return { error: fuentePrecio(x) + " la da en " + x.mercado.m + " y la posición está en " + mon + ". Elige otro mercado o «A mano»" };
  var ch = compraHoy(p);
  var uds = f.units ? parseUnidades(f.units) : null;
  if (yahoo && !(uds > 0) && !(ch && ch.units > 0)) return { campo: "units", error: "Para que la lleve " + fuentePrecio(x) + ", pon tus participaciones (o elige «A mano»)" };
  var precio = f.precio ? aCentFino(f.precio) : null;
  /* Tope contra erratas: un precio de compra muy lejos del de mercado se confirma con un segundo toque. */
  var vivo = precioVivo(x);
  if (precio > 0 && vivo && (!vivo.m || vivo.m === mon) && !x._okPrecio) {
    var q = precio / centFino(vivo.p);
    if (q > 4 || q < 0.25) { x._okPrecio = true; return { campo: "precio", error: "¿Seguro? Pones " + precioTxt(precio, mon) + " por participación y hoy cotiza a " + precioTxt(centFino(vivo.p), mon) + ". Si es correcto, pulsa Guardar otra vez" }; }
  }
  if (!ch) return {}; /* sin foto todavía: precio y participaciones de la ficha valen para la primera */
  if (!(ch.units > 0)) return {};
  var udsCambian = uds > 0 && Math.abs(uds - ch.units) > 1e-6;
  var precioOriginal = !ch.conflicto && ch.medio != null ? precioCampo(ch.medio) : p.precio != null ? precioCampo(p.precio) : "";
  var precioCambia = precio > 0 && String(f.precio).replace(/\./g, "").trim() !== precioOriginal;
  var conflictoSigue = ch.conflicto && !precioCambia;
  return {
    mensaje: precioCambia || udsCambian ? "Guardado: " + (udsCambian ? "participaciones " + numTexto(uds) : "") + (udsCambian && precioCambia ? " · " : "") + (precioCambia ? "precio medio " + precioTxt(precio, mon) : "") : null,
    aplicar: function (pos) {
      pos.units = uds > 0 ? uds : pos.units;
      if (udsCambian) fijarUnidades(S, pos.id, uds);
      var u = uds > 0 ? uds : ch.units;
      if (precioCambia) fijarPartida(S, pos.id, u, precio); /* participaciones y precio confirmados: punto de partida */ else if (conflictoSigue) pos.precio = p.precio;
      else delete pos.precio; /* desde ahora, el precio medio sale de lo aportado */
    }
  };
}
/* 2.10.2 · Punto de partida: participaciones y precio medio como dice el bróker hoy. Una pregunta, una pantalla. */
function hojaPartida(p, volver, serie) {
  var hoyE = estadoAlDia(S), e = hoyE && hoyE.v[p.id], mz = mezclaDe(S, p, hoyE), mon = p.currency || base();
  var u = e && e.units > 0 ? e.units : (unidadesEn(S, p.id, ultimoCorte(S), hoyISO()).unidades || p.units || null);
  var medioFotos = u && e && e.inv > 0 ? precioMedio(S, p, hoyE) : null, cf = mz && mz.conflicto;
  var chips = (cf ? '<button type="button" class="chip" data-h="pre:' + cf.precio + '">Tu ficha <span class="num">' + esc(precioTxt(cf.precio, mon)) + "</span></button>" : "") +
    (medioFotos ? '<button type="button" class="chip" data-h="pre:' + medioFotos + '">Tus fotos <span class="num">' + esc(precioTxt(medioFotos, mon)) + "</span></button>" : "");
  var cuerpo = '<p class="flujo-sub" style="margin-top:0">Pon lo que dice tu bróker de <b>' + esc(p.name) + "</b> hoy. Lo aportado pasará a participaciones × precio medio; el patrimonio no cambia.</p>" +
    (mz && mz.sinUds.length ? '<p class="tiny">' + (mz.sinUds.length === 1 ? "Un movimiento anterior no tiene" : mz.sinUds.length + " movimientos anteriores no tienen") + " participaciones: se quedan como están en tu historial. Desde aquí, cada movimiento las llevará.</p>" : "") +
    '<div class="dos">' + campo("Participaciones", '<input name="units" type="text" inputmode="decimal" value="' + esc(u ? numTexto(u).replace(/\./g, "") : "") + '">', "Las que tienes hoy") +
    campo("Precio medio de compra", '<input class="importe" name="precio" type="text" inputmode="decimal" value="' + esc(cf ? precioCampo(cf.precio) : medioFotos ? precioCampo(medioFotos) : "") + '" placeholder="0,00">', "Lo que te costó cada una, de media") + "</div>" +
    (chips ? '<div class="fm-chips" style="margin:-4px 0 12px">' + chips + "</div>" : "") +
    '<p class="tiny num" id="partidaCuenta"></p>' + botonera(serie && serie.n < serie.total ? "Fijar y seguir" : "Fijar punto de partida") +
    (serie ? '<button type="button" class="textlink partida-saltar" data-h="saltar">Saltar esta</button>' : "");
  var cuenta = function (form) {
    var f = leerForm(form), uu = f.units ? parseUnidades(f.units) : 0, pr = f.precio ? aCentFino(f.precio) : 0, el = $("#partidaCuenta"); if (!el) return;
    el.textContent = uu > 0 && pr > 0 ? "Aportado: " + numTexto(uu) + " × " + precioTxt(pr, mon) + " = " + dinero(Math.round(uu * pr), mon, 2) + (e ? " (ahora " + eur(e.inv, 2) + ")" : "") : "";
  };
  var okPrecio = false;
  abrirHoja(serie && serie.total > 1 ? "Punto de partida · " + serie.n + " de " + serie.total : "Punto de partida", cuerpo, {
    volver: volver || null,
    alAccion: function (a, el, form) {
      if (a === "__volver" && volver) return volver();
      if (a === "saltar" && serie) return serie.saltar();
      if (a.indexOf("pre:") === 0) { form.querySelector('[name="precio"]').value = precioCampo(Number(a.slice(4))); return cuenta(form); }
    },
    alCambiar: function (ev) { cuenta(ev.target.form); },
    alEnviar: function (f, form) {
      var uu = f.units ? parseUnidades(f.units) : 0, pr = f.precio ? aCentFino(f.precio) : 0;
      if (!(uu > 0)) return avisarCampo("units", "Pon tus participaciones de hoy");
      if (!(pr > 0)) return avisarCampo("precio", "Pon tu precio medio de compra");
      var vivo = precioVivo(p);
      if (vivo && (!vivo.m || vivo.m === mon) && !okPrecio) { var q = pr / centFino(vivo.p); if (q > 4 || q < 0.25) { okPrecio = true; return avisarCampo("precio", "¿Seguro? Pones " + precioTxt(pr, mon) + " y hoy cotiza a " + precioTxt(centFino(vivo.p), mon) + ". Si es correcto, pulsa otra vez"); } }
      cerrarHoja();
      cambiar(function () { fijarPartida(S, p.id, uu, pr); }, "Punto de partida de " + p.name + ": " + numTexto(uu) + " × " + precioTxt(pr, mon));
      if (volver) setTimeout(volver, 300);
      if (serie) setTimeout(serie.hecho, 300);
    }
  });
  setTimeout(function () { var fm = $("#hoja form"); if (fm) cuenta(fm); }, 0);
}
function leerPos(form) {
  var f = leerForm(form);
  return { name: f.name, tipoId: f.tipoId || null, providerId: f.providerId || null, currency: f.currency || base(),
    precio: f.precio ? Math.max(0, aCentFino(f.precio)) : null, units: f.units ? parseUnidades(f.units) : null, motivo: f.motivo, desc: f.desc, cada: f.cada && f.cada !== "mes" ? f.cada : null,
    cuenta: f.cuenta === "mano" ? "mano" : undefined, _precioTxt: f.precio || "", _unitsTxt: f.units || "",
    regla: f.regla || null, icono: f.icono || null, forma: f.forma || null,
    color: f.color ? Number(f.color) : null, candidata: !!f.candidata, practica: !!f.practica };
}
function bloqueFotos(ids) {
  return '<div class="fotos">' + (ids || []).map(function (id) {
    return '<div class="ft"><img data-foto="' + id + '" alt=""><button type="button" class="x" data-h="fotox:' + id + '" aria-label="Quitar foto">' + icono("cerrar", 14) + "</button></div>";
  }).join("") + '<button type="button" class="add" data-h="foto+" aria-label="Añadir foto">' + icono("foto", 24) + "</button></div>";
}
function borrarPosicion(p, seguro) {
  var usada = S.cortes.some(function (c) { return c.v[p.id]; }) || S.movimientos.some(function (m) { return m.posId === p.id || m.counterId === p.id; });
  /* Cerrar una posición que aún vale algo la saca del patrimonio desde la próxima foto: avisa primero. */
  var uc = ultimoCorte(S), vale = uc && uc.v[p.id] ? uc.v[p.id].val : 0;
  if (usada && vale > 0 && !seguro) {
    return abrirHoja("¿Cerrar " + p.name + "?", '<p>Según tu última foto aún vale <b class="num">' + eur(vale) + "</b>. Si la cierras, ese dinero dejará de contar en tu patrimonio desde la próxima foto.</p>" +
      '<p class="tiny">Si la vendiste o la moviste, apúntalo antes con «Vender o deshacer»: así el dinero llega a su sitio y Hacienda lo sabe.</p>' +
      '<div class="botonera"><button type="button" class="btn" data-h="vender">Vender o deshacer</button><button type="button" class="btn peligro" data-h="cerrar">Cerrar igualmente</button></div>', {
      alAccion: function (a) {
        if (a === "cerrar") return borrarPosicion(p, true);
        if (a === "vender") { cerrarHoja(); return flujoMovimiento(esParado(S, p) ? "out" : "sell", { posId: p.id, buf: centTexto(vale).replace(/\./g, ""), total: vale }); }
      } });
  }
  cerrarHoja();
  if (usada) cambiar(function () { p.active = false; }, "Posición cerrada: " + p.name + ". Su historia se conserva");
  else cambiar(function () { S.posiciones = S.posiciones.filter(function (x) { return x !== p; }); S.plantillas = S.plantillas.filter(function (t) { return t.posId !== p.id; }); }, "Posición borrada: " + p.name);
}

/* «7.948 € libres · 12.000 € para 2 objetivos» y el aviso si lo apartado no cabe. */
function textoApartados(posId) {
  var rep = repartoReservas(S, ultimoCorte(S)), x = rep.pos[posId]; if (!x || !x.objetivos.length) return null;
  var para = x.apartado + x.entera, n = x.objetivos.length;
  var pos = porId(S.posiciones, posId);
  return { texto: eur(x.libre) + " libres · " + eur(para) + " para " + n + (n === 1 ? " objetivo" : " objetivos"),
    exceso: x.exceso ? "Has apartado " + eur(x.importes) + " pero " + (pos ? pos.name : "esta posición") + " tiene " + eur(x.val) + ". Tus objetivos cuentan la parte proporcional." : "" };
}
function hojaVerPos(id) {
  var p = porId(S.posiciones, id); if (!p) return;
  var uc = estadoAlDia(S), e = uc && uc.v[p.id], t = tipoDe(S, p), prov = porId(S.proveedores, p.providerId);
  var regla = reglaDe(S, p);
  var cs = cortesOrdenados(S).filter(function (c) { return c.v[p.id]; });
  var udsP = esParado(S, p) ? null : unidadesEn(S, p.id, uc, hoyISO());
  function cabUds() {
    if (!udsP || !(udsP.unidades > 0)) return "";
    var medio = e && e.inv > 0 ? precioMedio(S, p, uc) : null, ax = cuentaYahoo(S, p) ? autoDe(S, p, ultimoCorte(S), hoyISO()) : null;
    if (ax && ax.falta) ax = null;
    return '<div class="tiny num ficha-uds">' + numTexto(udsP.unidades) + " participaciones" + (ax ? " × " + precioTxt(centFino(ax.p), p.currency || base()) : "") + (medio ? " · coste medio " + precioTxt(medio, p.currency || base()) : "") + "</div>";
  }
  /* 2.10.1 · Quién lleva la cuenta, y el aviso si la ficha y las fotos no cuadran */
  function bloqueCuenta() {
    var ci = cuentaInfo(S, p, uc); if (!ci || !p.active) return "";
    var h = '<div class="nota cuenta-nota' + (ci.falta ? " aviso" : "") + '">' + icono(ci.yahoo ? "rayo" : "editar", 16) + '<span>' + esc(ci.texto) + '</span>' +
      (p.mercado && p.mercado.s ? '<button type="button" class="textlink" data-h="cuenta">' + (ci.yahoo ? "Llevarla a mano" : "Que la lleve " + fuentePrecio(p)) + "</button>" : "") + "</div>";
    var mz = mezclaDe(S, p, uc), cf = mz && mz.conflicto, mon = p.currency || base();
    if (mz) h += '<div class="nota aviso conflicto-cuenta">' + icono("aviso", 16) + "<div><b>Hay cifras con participaciones y sin ellas.</b> " +
      (mz.sinUds.length ? (mz.sinUds.length === 1 ? "Un movimiento no las tiene" : mz.sinUds.length + " movimientos no las tienen") + (cf ? ", y " : ". ") : "") +
      (cf ? (mz.sinUds.length ? "t" : "T") + "u ficha dice " + numTexto(cf.units) + " × " + esc(precioTxt(cf.precio, mon)) + " = <b class=\"num\">" + eur(cf.ficha, 2) + "</b> y tus fotos, <b class=\"num\">" + eur(cf.fotos, 2) + "</b>. " : "") +
      "Fija una vez tu punto de partida con lo que dice tu bróker y desde ahí todo irá con participaciones." +
      '<div class="botones" style="margin-top:8px"><button type="button" class="btn prim" data-h="partida">Fijar punto de partida</button></div></div></div>';
    return h;
  }
  var cuerpo = '<div style="display:flex;gap:14px;align-items:center;margin-bottom:16px">' + identidadPos(p) + '<div><div class="tiny">' +
    esc([t && t.nombre, prov && prov.nombre, p.currency !== base() ? p.currency : null].filter(Boolean).join(" · ")) + "</div>" +
    (e ? (esParado(S, p) ? '<div class="cifra" style="font-size:26px;font-weight:600">' + eur(e.val) + "</div>" : "") + (p.currency !== base() && e.nat != null ? '<div class="tiny num">' + dinero(e.nat, p.currency, 2) + " · cambio " + numTexto(e.rate) + "</div>" : "") : '<div class="quiet">Sin valor todavía</div>') + cabUds() + "</div>" +
    '<button type="button" class="icobtn ficha-mas" data-h="mas" aria-label="Más opciones">' + icono("puntos", 18) + "</button></div>";
  var gana = e ? e.val - e.inv : 0;
  if (e && e.val > 0 && !esParado(S, p)) cuerpo = '<div class="ficha-pieza">' + arena("pieza", { partes: gana >= 0 ? [[19, e.val - gana], [18, gana]] : [[19, e.val], [17, -gana]] }, { k: "pieza", principal: true, clase: "ar-pieza" }) + '<div><span><i style="background:' + ARENA_CSS[19] + '"></i>Aportado <b class="num">' + eur(e.inv) + '</b></span><span><i style="background:' + ARENA_CSS[gana < 0 ? 17 : 18] + '"></i>' + (gana < 0 ? "Has perdido" : "Ha ganado") + ' <b class="num">' + eur(Math.abs(gana)) + "</b></span></div></div>" + cuerpo;
  cuerpo = (e ? comoVaHTML(p.id) : "") + cuerpo; /* 2.18 · lo primero, «¿cómo va?» */
  cuerpo += bloqueCuenta();
  if (p.practica) cuerpo += '<div class="nota">' + '<span class="etiqueta practica">práctica</span> No cuenta en tu patrimonio, ni en Hacienda, ni en el reparto. Solo se sigue aquí. Úsala como referencia en Comparar.</div>';
  var resAp = textoApartados(p.id);
  if (resAp) cuerpo += '<p class="tiny" style="margin:-6px 2px 12px">' + esc(resAp.texto) + "</p>" + (resAp.exceso ? '<div class="nota aviso">' + icono("aviso", 16) + " " + esc(resAp.exceso) + "</div>" : "");
  if (p.fotos && p.fotos.length) cuerpo += '<div class="portada"><img data-foto="' + p.fotos[0] + '" data-tam="full" data-h="visor:' + p.fotos[0] + '" alt=""></div>';
  if (udsP && udsP.unidades > 0 && udsP.cambio) cuerpo += '<p class="tiny" style="margin:-4px 2px 12px">Tienes <b class="num">' + numTexto(udsP.unidades) + "</b> participaciones" + (udsP.cambio ? " (" + numTexto(udsP.antes) + " en la última foto " + (udsP.cambio > 0 ? "+ " : "− ") + numTexto(Math.abs(udsP.cambio)) + " de tus movimientos" + (udsP.estimadas ? ", alguno estimado por no tener participaciones" : "") + ")" : "") + ".</p>";
  if (e && e.stale) cuerpo += '<div class="nota aviso">No se actualizó en la última foto: el valor es el de la foto anterior.</div>';
  if (e && !esParado(S, p)) cuerpo += bloqueAnios(p.id) + bloqueCompras(p.id);
  if (p.motivo) cuerpo += bloque("Por qué la tienes", '<div class="panel pad">' + esc(p.motivo) + "</div>");
  if (p.desc) cuerpo += bloque("Descripción", '<div class="panel pad quiet">' + esc(p.desc) + "</div>");
  if (!esParado(S, p) || p.com) cuerpo += bloque("Comisiones", resumenComisiones(p, e));
  if (cs.length > 1) cuerpo += bloque("Evolución", '<div class="panel pad">' + graficoPeque(cs.map(function (c) { return { d: c.date, v: c.v[p.id].val, i: esParado(S, p) ? c.v[p.id].val : c.v[p.id].inv || 0 }; }), "ev-pos-" + p.id, "posicion:" + p.id, "Evolución de " + p.name) + '<div class="ficha-cmp"><button type="button" class="textlink" data-hudcmp="pos:' + esc(p.id) + '">Comparar con…</button></div></div>', hudBoton("posicion:" + p.id, "la evolución de " + p.name));
  if (p.fotos && p.fotos.length > 1) cuerpo += bloque("Fotos", '<div class="fotos">' + p.fotos.map(function (f) { return '<div class="ft"><img data-foto="' + f + '" data-h="visor:' + f + '" alt=""></div>'; }).join("") + "</div>");
  var movs = S.movimientos.filter(function (m) { return m.posId === p.id || m.counterId === p.id; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  if (movs.length) cuerpo += bloque("Movimientos", '<div class="panel lista">' + movs.slice(0, 8).map(function (m) {
    return '<div class="fila" role="button" tabindex="0" data-h="mov:' + m.id + '"><span class="txt"><strong>' + movCorto(m) + (m.counterId === p.id ? (m.kind === "sell" ? " · entró aquí" : " · salió de aquí") : "") + "</strong><small>" + fecha(m.date) + (comisionDe(m) ? " · comisión " + eur(comisionDe(m), 2) : "") + '</small></span><span class="der num">' + eur(m.amount, 2) + "</span></div>";
  }).join("") + "</div>" + (movs.length > 8 ? '<button type="button" class="textlink" data-h="movTodos">Ver los ' + movs.length + "</button>" : ""), '<button type="button" class="textlink" data-h="limpiar">Limpiar</button>');
  cuerpo += '<p class="tiny">Tributa: ' + esc(regla ? regla.nombre : "sin regla en el perfil actual") + "</p>";
  var puedeVender = p.active && !p.candidata && e && e.val > 0;
  if (p.active && !p.candidata && !p.practica) cuerpo += pieFicha(p.id);
  cuerpo += '<div class="ficha-barra"><button type="button" class="btn" data-h="editar">' + icono("editar", 18) + "Editar</button>" +
    '<button type="button" class="btn prim" data-h="actualizar">' + icono("fotoMes", 18) + "Actualizar</button>" +
    (puedeVender ? '<button type="button" class="btn" data-h="vender">' + icono(esParado(S, p) ? "sacar" : "vender", 18) + (esParado(S, p) ? "Sacar" : "Vender") + "</button>" :
      !p.active ? '<button type="button" class="btn" data-h="reabrir">Volver a tenerla</button>' : "") + "</div>";
  abrirHoja(p.name, cuerpo, {
    ficha: p.id,
    alAccion: function (a) {
      if (a.indexOf("ficha:") === 0) { var otra = a.slice(6), vf = vecinasFicha(p.id); return pasarFicha(otra, vf && vf.antes && vf.antes.id === otra ? -1 : 1); }
      if (a === "deposicion") return hojaDePosicion(p.id);
      if (a === "comprasTodas") { ui.comprasTodas = p.id; return hojaVerPos(p.id); }
      if (a === "limpiar") return hojaLimpiarMovs(p.id);
      if (a === "movTodos") { cerrarHoja(); ui.libro = { tipos: [], pos: p.id, fechas: "todo", q: "" }; ui.libroTope = 40; irA("patrimonio"); return ACC_EXTRA.pagina("movimientos"); }
      if (a.indexOf("mov:") === 0) { var mv = porId(S.movimientos, a.slice(4)); return mv && hojaMovimiento(null, mv); }
      if (a === "editar") return hojaPosicion(p);
      if (a === "comisiones") return hojaComisiones(p);
      if (a === "cuenta") {
        if (cuentaYahoo(S, p)) return cambiar(function () { p.cuenta = "mano"; }, p.name + ": la llevas tú, a mano") || hojaVerPos(p.id);
        var mon = p.currency || base(), u = udsP && udsP.unidades;
        if (p.mercado.m && p.mercado.m !== mon) return avisar(fuentePrecio(p) + " la da en " + p.mercado.m + " y la posición está en " + mon + ". Cambia su código en Editar");
        if (!(u > 0)) { avisar("Para que la lleve " + fuentePrecio(p) + ", pon tus participaciones"); return hojaPosicion(p); }
        cambiar(function () { delete p.cuenta; }, p.name + ": la lleva " + fuentePrecio(p));
        return hojaVerPos(p.id);
      }
      if (a === "partida") return hojaPartida(p, function () { hojaVerPos(p.id); });
      if (a === "actualizar") { cerrarHoja(); return flujoCorte([p.id]); }
      if (a === "vender") { cerrarHoja(); var nat = e.nat != null ? e.nat : e.val; return flujoMovimiento(esParado(S, p) ? "out" : "sell", { posId: p.id, buf: centTexto(nat).replace(/\./g, ""), total: nat, units: e.units || null }); }
      if (a === "reabrir") { cerrarHoja(); return cambiar(function () { p.active = true; }, "Posición activa de nuevo: " + p.name); }
      if (a === "mas") {
        var ultimo = S.movimientos.filter(function (m) { return m.posId === p.id || m.counterId === p.id; }).sort(function (x, y) { return (x.createdAt || x.date) < (y.createdAt || y.date) ? 1 : -1; })[0];
        return abrirHoja(p.name, '<div class="panel lista">' +
          (ultimo ? '<button type="button" class="fila" data-h="deshacerUlt"><span class="txt"><strong>Deshacer el último</strong><small>' + esc(movCorto(ultimo) + " · " + fecha(ultimo.date) + " · " + eur(ultimo.amount, 2)) + "</small></span></button>" : '<div class="fila tiny">No hay movimientos que deshacer</div>') +
          '<button type="button" class="fila" data-h="editar"><span class="txt"><strong>Editar</strong></span></button></div>', {
          volver: true,
          alAccion: function (a2) {
            if (a2 === "__volver") return hojaVerPos(p.id);
            if (a2 === "editar") return hojaPosicion(p);
            if (a2 === "deshacerUlt" && ultimo) { cerrarHoja(); arenaDe("deshacer"); cambiar(function () { aplicarMovObjetivo(S, ultimo, -1); S.movimientos = S.movimientos.filter(function (m) { return m.id !== ultimo.id; }); }, "Movimiento deshecho: " + MOV[ultimo.kind].corto.toLowerCase()); }
          }
        });
      }
      if (a.indexOf("visor:") === 0) return abrirVisor(a.slice(6));
    }
  });
}
/* ---------- 2.28.1 · Limpiar los movimientos de una posición: todos o los que elijas ---------- */
function movsDePos(S, id) { return S.movimientos.filter(function (m) { return m.posId === id || m.counterId === id || (m.cargo && m.comPos === id); }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.createdAt || "") < (b.createdAt || "") ? 1 : -1; }); }
function quitarMovs(S, ids) { S.movimientos.forEach(function (m) { if (ids[m.id]) aplicarMovObjetivo(S, m, -1); }); S.movimientos = S.movimientos.filter(function (m) { return !ids[m.id]; }); }
/* Qué cambia hoy al quitarlos: se prueba en una copia, con la misma cuenta que al borrar */
function efectoLimpiar(S, ids, id) {
  var N = clone(S); quitarMovs(N, ids); try { asentarCuentas(N); } catch (e) {}
  var a = estadoAlDia(S), b = enRonda(function () { return estadoAlDia(N); }), v = function (e, i) { return e && e.v[i] ? e.v[i] : { val: 0, inv: 0 }; };
  return { va: totales(S, a).val, vb: totales(N, b).val, pa: v(a, id), pb: v(b, id), otras: S.posiciones.filter(function (p) { return p.id !== id && v(a, p.id).val !== v(b, p.id).val; }).map(function (p) { return { pos: p, a: v(a, p.id).val, b: v(b, p.id).val }; }) };
}
function hojaLimpiarMovs(id) {
  var p = porId(S.posiciones, id), l = p ? movsDePos(S, id) : [], si = {}; if (!l.length) return avisar("No hay movimientos que limpiar");
  var sin = porParticipaciones(S, p) ? movsSinParticipaciones(S, p) : [], n = function () { return Object.keys(si).length; };
  function nombre(m) { var o = porId(S.posiciones, m.posId === id ? m.counterId : m.posId), t = m.cargo ? "Comisión" : movCorto(m); return t + (o ? (m.cargo ? " · " : m.posId === id ? (m.kind === "sell" ? " · hacia " : " · desde ") : m.kind === "sell" ? " · de " : " · para ") + o.name : ""); }
  function pie() {
    if (!n()) return '<p class="tiny" style="margin:0 2px">Marca los que estén mal. Para corregir uno en vez de borrarlo, tócalo en la ficha.</p>';
    var e = efectoLimpiar(S, si, id), f = function (t, a, b) { return '<div class="fila"><span class="txt"><strong>' + esc(t) + '</strong><small class="num">' + (a === b ? "No cambia" : eur(a, 2) + " → " + eur(b, 2)) + '</small></span><span class="der num ' + sgn(b - a) + '">' + (a === b ? "" : eurS(b - a, 2)) + "</span></div>"; };
    return '<div class="k" style="margin:0 2px 8px">Si los borras, hoy</div><div class="panel lista">' + f("Tu patrimonio", e.va, e.vb) + f(p.name + ", valor", e.pa.val, e.pb.val) + (esParado(S, p) ? "" : f(p.name + ", aportado", e.pa.inv, e.pb.inv)) + e.otras.map(function (o) { return f(o.pos.name, o.a, o.b); }).join("") + "</div>" +
      '<p class="tiny">Tus fotos del mes no se tocan: lo que ya guardaron, se queda. ' + (!esParado(S, p) ? "Si después no cuadra con tu bróker, pon en «Editar» sus participaciones y su precio medio." : "") + "</p>";
  }
  function cuerpo() {
    var c = n(); return '<div class="chips mini envuelve" style="margin-bottom:12px"><button type="button" class="chip' + (c === l.length ? " on" : "") + '" data-h="todos">Todos · ' + l.length + "</button>" + (sin.length && sin.length < l.length ? '<button type="button" class="chip" data-h="sin">Sin participaciones · ' + sin.length + "</button>" : "") + (c ? '<button type="button" class="chip" data-h="ninguno">Ninguno</button>' : "") + "</div>" +
      '<div class="panel lista limpia-lista">' + l.map(function (m) { return '<button type="button" class="fila" role="checkbox" aria-checked="' + !!si[m.id] + '" data-h="m:' + m.id + '"><span class="ex-caja">' + (si[m.id] ? icono("check", 16) : "") + '</span><span class="txt"><strong>' + esc(nombre(m)) + "</strong><small>" + fecha(m.date) + (m.units ? " · " + numTexto(m.units) + " part." : "") + (m.note ? " · " + esc(m.note) : "") + '</small></span><span class="der num">' + eur(m.amount, 2) + "</span></button>"; }).join("") + '</div><div id="limpiaPie" style="margin-top:16px" aria-live="polite">' + pie() + "</div>" +
      '<div class="botonera"><button type="button" class="btn peligro" data-h="borrar"' + (c ? "" : " disabled") + ">" + icono("borrar", 18) + (c ? "Borrar " + (c === l.length ? "todos" : c) : "Borrar") + "</button></div>";
  }
  function pinta(a) { var y = $("#hoja").scrollTop, z = document.querySelector(".limpia-lista").scrollTop; $("#limCuerpo").innerHTML = cuerpo(); document.querySelector(".limpia-lista").scrollTop = z; $("#hoja").scrollTop = y; var b = document.querySelector('#hoja [data-h="' + a + '"]'); if (b) b.focus({ preventScroll: true }); }
  abrirHoja("Limpiar movimientos", '<p class="flujo-sub" style="margin-top:0">' + esc(p.name) + '</p><div id="limCuerpo">' + cuerpo() + "</div>", {
    volver: true,
    alAccion: function (a) {
      if (a === "__volver") return hojaVerPos(id);
      if (a === "todos") l.forEach(function (m) { si[m.id] = 1; }); else if (a === "ninguno") si = {}; else if (a === "sin") { si = {}; sin.forEach(function (m) { si[m.id] = 1; }); }
      else if (a.indexOf("m:") === 0) { var k = a.slice(2); if (si[k]) delete si[k]; else si[k] = 1; }
      else if (a === "borrar" && n()) {
        var c = n(); cerrarHoja(); arenaDe("deshacer"); versionAhora("de limpiar movimientos");
        return cambiar(function () { quitarMovs(S, si); }, c === 1 ? "Movimiento borrado" : c + " movimientos borrados");
      } else return;
      pinta(a);
    }
  });
}
/* ---------- Estructura: tipos, familias, proveedores, fuentes ---------- */

function hojaTipo(t, alTerminar) {
  var nuevo = !t, d = t ? clone(t) : { nombre: "", familiaId: (S.familias[0] || {}).id || null, color: 2, icono: "grafica", forma: "circulo", riesgo: 3, parado: false, regla: "ahorro" };
  var perfil = perfilActivo(S);
  var cuerpo = campo("Nombre", texto("nombre", d.nombre, "Fondos indexados, cripto, oro…", ' maxlength="40"')) +
    campo("Familia", selector("familiaId", [{ v: "", t: "Ninguna" }].concat(S.familias.map(function (f) { return { v: f.id, t: f.nombre }; })), d.familiaId || ""), "La usa el planificador: qué cuenta como renta fija, variable…") +
    '<label class="campo" style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="parado"' + (d.parado ? " checked" : "") + ' style="width:22px;height:22px;min-height:0"><span style="margin:0">Es dinero parado (cuentas, efectivo): nunca da beneficio</span></label>' +
    campo("Riesgo", selector("riesgo", [1, 2, 3, 4, 5].map(function (n) { return { v: n, t: String(n) }; }), d.riesgo), "1 = casi no se mueve · 5 = puede caer mucho") +
    campo("Tributa", '<select name="regla">' + perfil.reglas.map(function (r) { return '<option value="' + r.id + '"' + (d.regla === r.id ? " selected" : "") + ">" + esc(r.nombre) + "</option>"; }).join("") + "</select>") +
    campo("Icono", rejillaIconos("icono", d.icono)) + campo("Forma", formas("forma", d.forma, d.color, d.icono)) + campo("Color", paleta("color", d.color)) +
    botonera(nuevo ? "Crear tipo" : "Guardar", nuevo ? null : '<button type="button" class="btn peligro" data-h="borrar">' + icono("borrar", 18) + "</button>");
  abrirHoja(nuevo ? "Nuevo tipo" : "Editar tipo", cuerpo, {
    volver: !!alTerminar,
    foco: nuevo ? '[name="nombre"]' : null,
    alAccion: function (a) {
      if (a === "__volver") return alTerminar();
      if (a === "borrar") return borrarConDestino("tipo", t);
    },
    alEnviar: function (f) {
      if (!f.nombre.trim()) return avisarCampo("nombre", "Ponle un nombre");
      var x = Object.assign(d, { nombre: f.nombre.trim(), familiaId: f.familiaId || null, parado: !!f.parado, riesgo: Number(f.riesgo) || 3, regla: f.regla, icono: f.icono || "punto", forma: f.forma || "circulo", color: Number(f.color) || 0 });
      if (nuevo) { x.id = uid("t"); S.tipos.push(x); } else reemplazarPorId(S.tipos, t.id, x);
      sanear(S); guardar();
      if (alTerminar) return alTerminar(x);
      cerrarHoja(); pintar(); hojaLista("tipos");
    }
  });
}
function hojaFamilia(fm, alTerminar) {
  var nuevo = !fm, d = fm ? clone(fm) : { nombre: "", color: 7 };
  abrirHoja(nuevo ? "Nueva familia" : "Editar familia",
    campo("Nombre", texto("nombre", d.nombre, "Renta fija, renta variable…", ' maxlength="40"'), "Agrupa tipos. Tú decides qué es cada cosa: si pones el oro en renta fija, así lo tratará la app.") +
    campo("Color", paleta("color", d.color)) + botonera(nuevo ? "Crear" : "Guardar", nuevo ? null : '<button type="button" class="btn peligro" data-h="borrar">' + icono("borrar", 18) + "</button>"), {
    foco: nuevo ? '[name="nombre"]' : null,
    alAccion: function (a) { if (a === "borrar") borrarConDestino("familia", fm); },
    alEnviar: function (f) {
      if (!f.nombre.trim()) return avisarCampo("nombre", "Ponle un nombre");
      var x = Object.assign(d, { nombre: f.nombre.trim(), color: Number(f.color) || 0 });
      if (nuevo) { x.id = uid("f"); S.familias.push(x); } else reemplazarPorId(S.familias, fm.id, x);
      guardar(); if (alTerminar) return alTerminar(x); cerrarHoja(); pintar(); hojaLista("familias");
    }
  });
}
function hojaProveedor(pr, alTerminar) {
  var nuevo = !pr, d = pr ? clone(pr) : { nombre: "", clase: "Banco", color: 7, icono: "edificio" };
  abrirHoja(nuevo ? "Nuevo proveedor" : "Editar proveedor",
    campo("Nombre", texto("nombre", d.nombre, "El nombre de tu banco, bróker, exchange…", ' maxlength="40"')) +
    campo("Qué es", selector("clase", CLASES_PROVEEDOR.map(function (c) { return { v: c, t: c }; }), d.clase)) +
    campo("Color", paleta("color", d.color)) +
    botonera(nuevo ? "Crear" : "Guardar", nuevo ? null : '<button type="button" class="btn peligro" data-h="borrar">' + icono("borrar", 18) + "</button>"), {
    volver: !!alTerminar, foco: nuevo ? '[name="nombre"]' : null,
    alAccion: function (a) {
      if (a === "__volver") return alTerminar();
      if (a === "borrar") {
        var n = S.posiciones.filter(function (p) { return p.providerId === pr.id; }).length;
        if (n) return avisar("Tiene " + n + " posiciones. Muévelas antes de borrarlo");
        cerrarHoja(); cambiar(function () { S.proveedores = S.proveedores.filter(function (x) { return x !== pr; }); }, "Proveedor borrado: " + pr.nombre);
      }
    },
    alEnviar: function (f) {
      if (!f.nombre.trim()) return avisarCampo("nombre", "Ponle un nombre");
      var x = Object.assign(d, { nombre: f.nombre.trim(), clase: f.clase, color: Number(f.color) || 0 });
      if (nuevo) { x.id = uid("pr"); S.proveedores.push(x); } else reemplazarPorId(S.proveedores, pr.id, x);
      guardar(); if (alTerminar) return alTerminar(x); cerrarHoja(); pintar(); hojaLista("proveedores");
    }
  });
}
function hojaFuente(fu, alTerminar) {
  var nuevo = !fu, d = fu ? clone(fu) : { nombre: "", icono: "ingreso" };
  abrirHoja(nuevo ? "Nueva fuente" : "Editar fuente",
    campo("Nombre", texto("nombre", d.nombre, "Nómina, trabajos por tu cuenta, alquiler…", ' maxlength="40"')) + campo("Icono", rejillaIconos("icono", d.icono)) +
    '<label class="check-fila"><input type="checkbox" name="ahorro"' + (d.ahorro ? " checked" : "") + "><span>Son dividendos, intereses o cupones (rendimientos del ahorro: cuentan para Hacienda y como mercado)</span></label>" +
    botonera(nuevo ? "Crear" : "Guardar", nuevo ? null : '<button type="button" class="btn peligro" data-h="borrar">' + icono("borrar", 18) + "</button>"), {
    volver: !!alTerminar, foco: nuevo ? '[name="nombre"]' : null,
    alAccion: function (a) {
      if (a === "__volver") return alTerminar();
      if (a === "borrar") { cerrarHoja(); cambiar(function () { S.fuentes = S.fuentes.filter(function (x) { return x !== fu; }); S.ingresos.forEach(function (i) { if (i.sourceId === fu.id) i.sourceId = null; }); }, "Fuente borrada: " + fu.nombre); }
    },
    alEnviar: function (f) {
      if (!f.nombre.trim()) return avisarCampo("nombre", "Ponle un nombre");
      var x = Object.assign(d, { nombre: f.nombre.trim(), icono: f.icono || "ingreso", ahorro: !!f.ahorro });
      if (nuevo) { x.id = uid("fi"); S.fuentes.push(x); } else reemplazarPorId(S.fuentes, fu.id, x);
      guardar(); if (alTerminar) return alTerminar(x); cerrarHoja(); pintar(); hojaLista("fuentes");
    }
  });
}

/* Revisión anual del motivo de una posición: ¿sigue valiendo lo que te llevó a tenerla? */
function hojaMotivo(id) {
  var p = porId(S.posiciones, id); if (!p) return;
  var uc = ultimoCorte(S), e = uc && uc.v[p.id];
  var cuerpo = '<div class="k">Hace un año escribiste</div><p class="porque grande">«' + esc(p.motivo) + "»</p>" +
    (e ? '<div class="figs">' + fig("Vale", eur(e.val), "en tu última foto", null) + (esParado(S, p) ? "" : fig("Beneficio", '<span class="' + sgn(e.val - e.inv) + '">' + eurS(e.val - e.inv) + "</span>", e.inv ? pctSigno((e.val - e.inv) / e.inv * 100) : "", null)) + "</div>" : "") +
    '<p class="flujo-sub">¿Sigue valiendo?</p>' +
    '<button type="button" class="btn prim ancho" data-h="sigue">Sí, sigue valiendo</button>' +
    '<button type="button" class="btn ancho" style="margin-top:10px" data-h="cambiar">Ha cambiado: lo reescribo</button>' +
    (e && e.val > 0 ? '<button type="button" class="btn ancho" style="margin-top:10px" data-h="vender">Ya no: vender o deshacer</button>' : "") +
    '<p class="tiny" style="margin-top:12px">Una vez al año, sin prisa. La app no opina: solo te recuerda lo que tú decidiste.</p>';
  abrirHoja(p.name, cuerpo, {
    alAccion: function (a) {
      if (a === "sigue") { cerrarHoja(); return cambiar(function () { p.motivoRevisado = hoyISO(); }, "Motivo revisado · hasta dentro de un año"); }
      if (a === "cambiar") { p.motivoRevisado = hoyISO(); guardar(); return hojaPosicion(p); }
      if (a === "vender") { cerrarHoja(); var nat = e.nat != null ? e.nat : e.val; return flujoMovimiento(esParado(S, p) ? "out" : "sell", { posId: p.id, buf: centTexto(nat).replace(/\./g, ""), total: nat, units: e.units || null }); }
    }
  });
}
ACC_EXTRA.motivo = function (id) { hojaMotivo(id); };

/* Borrar un tipo o familia en uso: hay que decir a dónde va lo suyo. El patrimonio no se mueve. */
function borrarConDestino(clase, obj) {
  var esTipo = clase === "tipo";
  var usados = esTipo ? S.posiciones.filter(function (p) { return p.tipoId === obj.id; }).length : S.tipos.filter(function (t) { return t.familiaId === obj.id; }).length;
  var hacer = function (destino) {
    cerrarHoja();
    /* sanear aplica al momento la regla del dinero parado: lo que ves es lo que verás al recargar */
    cambiar(function () { if (esTipo) borrarTipo(S, obj.id, destino); else borrarFamilia(S, obj.id, destino); sanear(S); }, (esTipo ? "Tipo borrado: " : "Familia borrada: ") + obj.nombre + ". Tu patrimonio no ha cambiado");
  };
  if (!usados) return hacer(null);
  var otros = (esTipo ? S.tipos : S.familias).filter(function (x) { return x !== obj; });
  if (esTipo && !otros.length) return avisar("Crea antes otro tipo al que pasar sus posiciones");
  /* Por defecto, un tipo de la misma clase: pasar inversiones a «dinero parado» cambiaría su beneficio. */
  var parecido = esTipo ? (otros.filter(function (x) { return !!x.parado === !!obj.parado; })[0] || otros[0]) : null;
  var avisoParado = function (id) {
    var d = porId(S.tipos, id);
    return esTipo && d && !!d.parado !== !!obj.parado ? (d.parado ? "«" + esc(d.nombre) + "» es dinero parado: sus posiciones dejarán de mostrar beneficio (aportado = valor). El patrimonio no cambia." :
      "«" + esc(d.nombre) + "» no es dinero parado: el aportado de esas posiciones se quedará en su valor de hoy.") : "";
  };
  abrirHoja("¿A dónde pasan?", '<p class="quiet">' + esc(obj.nombre) + " tiene " + usados + (esTipo ? " posiciones" : " tipos") + ". Elige a qué " + clase + " pasan. Tu patrimonio no cambia.</p>" +
    campo(esTipo ? "Tipo" : "Familia", selector("destino", (esTipo ? [] : [{ v: "", t: "Ninguna" }]).concat(otros.map(function (x) { return { v: x.id, t: x.nombre }; })), esTipo ? parecido.id : "")) +
    '<div class="nota aviso" id="avParado"' + (avisoParado(parecido && parecido.id) ? "" : " hidden") + ">" + avisoParado(parecido && parecido.id) + "</div>" +
    botonera("Borrar y pasar"), {
    alAccion: function (a) {
      if (a.indexOf("sel:destino:") === 0) { var t = avisoParado(a.slice(12)), n = $("#avParado"); n.innerHTML = t; n.hidden = !t; }
    },
    alEnviar: function (f) { hacer(f.destino || null); }
  });
}

function hojaLista(cual) {
  var conf = {
    tipos: { titulo: "Tipos de inversión", lista: S.tipos, editar: hojaTipo, sub: function (t) { var f = porId(S.familias, t.familiaId); return [f && f.nombre, t.parado ? "dinero parado" : "riesgo " + (t.riesgo || 3)].filter(Boolean).join(" · "); }, ins: function (t) { return insignia(t.icono, t.forma, t.color, 36); } },
    familias: { titulo: "Familias", lista: S.familias, editar: hojaFamilia, sub: function (f) { return S.tipos.filter(function (t) { return t.familiaId === f.id; }).map(function (t) { return t.nombre; }).join(", ") || "sin tipos"; }, ins: function (f) { return insignia("planeta", "circulo", f.color, 36); } },
    proveedores: { titulo: "Proveedores", lista: S.proveedores, editar: hojaProveedor, sub: function (p) { return p.clase + " · " + S.posiciones.filter(function (x) { return x.providerId === p.id; }).length + " posiciones"; }, ins: function (p) { return insignia(p.icono || "edificio", "cuadrado", p.color, 36); } },
    fuentes: { titulo: "Fuentes de ingreso", lista: S.fuentes, editar: hojaFuente, sub: function () { return ""; }, ins: function (f) { return insignia(f.icono, "circulo", 7, 36); } }
  }[cual];
  var cuerpo = (conf.lista.length ? '<div class="panel lista">' + conf.lista.map(function (x) {
    return '<button type="button" class="fila" data-h="ed:' + x.id + '">' + conf.ins(x) + '<span class="txt"><strong>' + esc(x.nombre) + "</strong><small>" + esc(conf.sub(x)) + "</small></span>" + icono("adelante", 18) + "</button>";
  }).join("") + "</div>" : '<p class="quiet">Aún no hay ninguno.</p>') +
    '<button type="button" class="btn ancho" style="margin-top:14px" data-h="nuevo">' + icono("mas", 18) + "Añadir</button>";
  abrirHoja(conf.titulo, cuerpo, {
    alAccion: function (a) {
      if (a === "nuevo") return conf.editar(null);
      if (a.indexOf("ed:") === 0) return conf.editar(porId(conf.lista, a.slice(3)));
    }
  });
}

/* ---------- Movimientos ---------- */

function hojaMovimiento(kind, m, pre) {
  var nuevo = !m;
  /* Al editar, lo cambiado en la hoja (pre) manda sobre lo guardado: antes cambiar la posición o el tipo al editar no hacía nada. */
  var d = Object.assign(m ? clone(m) : { kind: kind || "buy", date: hoyISO(), posId: null, counterId: null, amount: null, units: null, note: "" }, pre || {});
  if (kind) d.kind = kind;
  if (!S.posiciones.some(function (p) { return p.active; })) return avisar("Primero añade una posición");
  var parado = function (p) { return esParado(S, p); };
  var kinds = Object.keys(MOV).map(function (k) { return { v: k, t: MOV[k].nombre, ic: icono(MOV[k].ic, 16) }; });
  var posSel = d.posId || (S.posiciones.filter(function (p) { return p.active && !parado(p); })[0] || S.posiciones.filter(function (p) { return p.active; })[0]).id;
  var pos = porId(S.posiciones, posSel), mon = pos.currency || base();
  var counterDef = d.counterId != null ? d.counterId : ((S.posiciones.filter(function (p) { return p.active && parado(p); })[0] || {}).id || "");
  var etiquetas = { buy: "¿De dónde sale el dinero?", sell: "¿A dónde va el dinero?", move: "¿Desde dónde?" };
  var natValor = d.nat != null ? d.nat : (d.amount != null ? deBase(d.amount, cambioActual(S, mon) || 1) : null);
  /* Mover desde una inversión: o es un traspaso entre fondos (no tributa, conserva el coste) o es vender y comprar (tributa). */
  var srcMov = d.kind === "move" && counterDef ? porId(S.posiciones, counterDef) : null;
  var moveInv = !!(srcMov && !parado(srcMov));
  var traspasable = moveInv && !parado(pos) && perfilActivo(S).normas && perfilActivo(S).normas.traspasoConservaCoste !== false;
  var esTr = traspasable && (d.traspaso != null ? !!d.traspaso : traspasoPorDefecto(srcMov));
  var cargo = !!(d.cargo && d.kind === "out");
  var conGanancia = !cargo && (d.kind === "sell" || (d.kind === "out" && !parado(pos)) || (moveInv && !esTr));
  var cuentaMov = counterDef && porId(S.posiciones, counterDef);
  var conFee = !cargo && (!parado(pos) || (etiquetas[d.kind] && cuentaMov && !parado(cuentaMov)));
  var posGan = moveInv ? srcMov : pos;
  var cuerpo = (cargo ? '<div class="nota">' + icono("moneda", 16) + " Es una comisión" + (d.comPos && porId(S.posiciones, d.comPos) ? " de " + esc(porId(S.posiciones, d.comPos).name) : "") + ": no cuenta como dinero que sacas.</div>" : "") +
    campo("Qué hiciste", selector("kind", kinds, d.kind)) +
    campo(d.kind === "move" ? "¿Hacia dónde?" : "Posición", selectorPos("posId", posSel)) +
    campo("Importe" + (mon !== base() ? " en " + mon : ""), importe("amount", natValor, null, mon), mon !== base() ? '<span id="conv"></span>' : "") +
    (etiquetas[d.kind] ? campo(etiquetas[d.kind], selectorPos("counterId", counterDef, function (p) { return p.id !== posSel && !!p.practica === !!pos.practica; }, d.kind === "buy" ? "Dinero nuevo de fuera" : d.kind === "sell" ? "Sale fuera de tus posiciones" : "Dinero nuevo de fuera"),
      d.kind === "buy" ? "Si sale de tu cuenta, el aportado no cambia: solo se mueve. Si es dinero nuevo, aumenta." : "") : "") +
    (traspasable ? campo("¿Es un traspaso entre fondos?", selector("traspaso", [{ v: "si", t: "Traspaso" }, { v: "no", t: "Vender y comprar" }], esTr ? "si" : "no"),
      esTr ? "No paga impuestos ahora: el coste pasa al destino y Hacienda cobra cuando vendas." : "Un ETF o una acción no se pueden traspasar: es vender (tributa) y comprar.") : "") +
    (conGanancia ? campo("Ganancia", importe("gain", d.gain), gananciaExacta(S, posGan.id, (moveInv ? d.unitsSrc : d.units) || 0, d.date, m && m.id) ? "Exacta por FIFO (salen primero las más antiguas). Corrígela si tu banco dice otra cifra" : "Estimada: apunta las participaciones para que salga exacta, o escribe la de tu banco") : "") +
    (conGanancia ? campoHacienda(d, posGan, m && m.id) : "") +
    camposObjetivoMov(d, posSel, counterDef) +
    (conFee ? campo("Comisión", importe("fee", d.fee || null), "Lo que te cobraron, en " + base() + ". Vacío: nada") : "") +
    campo("Fecha", fechaIn("date", d.date)) +
    '<details class="mas-campos"' + (d.units || d.unitsSrc || d.note ? " open" : "") + "><summary>Participaciones y nota</summary>" +
    (moveInv ? campo("Participaciones que salen", numero("unitsSrc", d.unitsSrc, "Opcional"), "Con ellas, la ganancia sale exacta por FIFO") : "") +
    campo(d.kind === "move" ? "Participaciones que entran" : "Participaciones", numero("units", d.units, "Opcional"), d.kind === "move" ? (esTr ? "En un traspaso conservan la fecha y el coste de las que salen" : "") : "Con ellas, las ventas salen exactas por FIFO, como las calcula Hacienda") +
    campo("Nota", texto("note", d.note, "Opcional")) + "</details>" +
    botonera(nuevo ? "Apuntar" : "Guardar", nuevo ? null : '<button type="button" class="btn peligro" data-h="borrar">' + icono("borrar", 18) + "</button>");
  abrirHoja(nuevo ? "Apuntar movimiento" : "Editar movimiento", cuerpo, {
    foco: nuevo ? '[name="amount"]' : null,
    alAccion: function (a, el, form) {
      var f = leerForm(form);
      if (a.indexOf("sel:traspaso:") === 0) return hojaMovimiento(d.kind, m, { posId: f.posId, counterId: f.counterId || null, amount: aBase(aCent(f.amount), cambioActual(S, mon) || 1), nat: null, date: f.date, note: f.note, units: f.units ? parseUnidades(f.units) : null, traspaso: a.slice(13) === "si", gain: null });
      if (a.indexOf("sel:kind:") === 0) { var k = a.slice(9); return hojaMovimiento(k, m, { posId: f.posId, amount: aBase(aCent(f.amount), cambioActual(S, mon) || 1), nat: null, date: f.date, note: f.note, units: f.units ? parseUnidades(f.units) : null, gain: null }); }
      if (a === "borrar") { cerrarHoja(); cambiar(function () { var viejo = porId(S.movimientos, m.id); if (viejo) aplicarMovObjetivo(S, viejo, -1); S.movimientos = S.movimientos.filter(function (x) { return x.id !== m.id; }); }, "Movimiento borrado"); }
    },
    alCambiar: function (e, form) {
      var f = leerForm(form);
      if (e.target.name === "posId" || (e.target.name === "counterId" && d.kind === "move")) {
        return hojaMovimiento(d.kind, m, { posId: f.posId, amount: e.target.name === "posId" ? null : aBase(aCent(f.amount), cambioActual(S, mon) || 1), nat: null, date: f.date, note: f.note, counterId: f.counterId || null, gain: null });
      }
      var rate = cambioActual(S, mon);
      var conv = form.querySelector("#conv");
      if (conv) conv.textContent = rate ? "= " + eur(aBase(aCent(f.amount), rate), 2) + " al cambio " + numTexto(rate) : "Falta el cambio de " + mon + ": ponlo en Ajustes › Dinero e impuestos › Monedas";
      var g = form.querySelector('[name="gain"]');
      if (g && (e.target.name === "amount" || e.target.name === "units" || e.target.name === "unitsSrc" || e.target.name === "fee")) {
        var imp = aBase(aCent(f.amount), rate || 1);
        var gid = moveInv ? f.counterId : f.posId;
        var uG = moveInv ? (f.unitsSrc ? parseUnidades(f.unitsSrc) : 0) : (f.units ? parseUnidades(f.units) : 0);
        var fe = f.fee ? aCent(f.fee) : 0, fv = d.kind === "sell" || d.kind === "out" || (d.kind === "move" && parado(pos) && moveInv) ? fe : 0;
        g.value = centTexto(gananciaPropuesta(S, gid, imp, uG, f.date, m && m.id) - fv);
        var tx = form.querySelector('[name="tax"]'); if (tx) tx.placeholder = centTexto(impuestoEstimado(S, gid, imp, aCent(g.value), f.date, m && m.id).importe) + " (estimado)";
      }
    },
    alEnviar: function (f, form) {
      var rate = cambioActual(S, mon);
      if (mon !== base() && !rate) return avisar("Falta el cambio de " + mon + ": ponlo en Ajustes › Dinero e impuestos › Monedas");
      var nat = aCent(f.amount);
      if (!nat) { return avisarCampo("amount", String(f.amount || "").trim() ? "No entiendo ese importe. Escríbelo así: 1.808,50" : "Escribe el importe"); }
      var x = Object.assign(d, { kind: d.kind, posId: f.posId, counterId: etiquetas[d.kind] ? (f.counterId || null) : null, amount: aBase(nat, rate || 1),
        currency: mon, nat: mon !== base() ? nat : null, date: f.date || hoyISO(), units: f.units ? parseUnidades(f.units) : null, note: (f.note || "").trim(),
        gain: null });
      var fee = conFee && f.fee ? Math.max(0, aCent(f.fee)) : 0; if (fee) x.fee = fee; else delete x.fee;
      if (d.kind !== "out") { delete x.cargo; delete x.comPos; }
      /* Si se descuenta de lo que llega, la ganancia es neta de la comisión. */
      var fd = fee && !pagaAparte(S, x) && (x.kind === "sell" || x.kind === "out" || (x.kind === "move" && x.posId && parado(porId(S.posiciones, x.posId)))) ? fee : 0;
      var gid = moveInv ? x.counterId : x.posId;
      /* En un traspaso guardamos igualmente la ganancia: es lo que dice qué parte es coste y viaja al fondo nuevo. */
      if (moveInv && f.unitsSrc) x.unitsSrc = parseUnidades(f.unitsSrc); else delete x.unitsSrc;
      /* 2.10.2 · Nunca mezclar: si la posición va por participaciones, el movimiento las lleva (los antiguos sin ellas se pueden retocar). */
      var fp = faltanParticipaciones(S, x);
      if (fp && !(m && !(m.units > 0) && !(m.unitsSrc > 0))) { return avisarCampo(moveInv && fp.lado === "salen" ? "unitsSrc" : "units", "En " + fp.pos.name + " todo va con participaciones: pon cuántas " + fp.lado); }
      var uG2 = moveInv ? (x.unitsSrc || 0) : (x.units || 0);
      if (conGanancia || (moveInv && esTr)) x.gain = !f.gain ? gananciaPropuesta(S, gid, x.amount, uG2, x.date, m && m.id) - (esTr ? 0 : fd) : aCent(f.gain);
      if (d.kind === "move") { if (traspasable) { x.traspaso = esTr; recordarTraspaso(srcMov, esTr); } else delete x.traspaso; }
      if (conGanancia && f.tributa) {
        x.tributa = f.tributa === "si";
        var manual = String(f.tax || "").trim();
        x.taxManual = x.tributa && !!manual;
        x.tax = !x.tributa ? 0 : manual ? aCent(manual) : impuestoEstimado(S, gid, x.amount, x.gain, x.date, m && m.id).importe;
      } else { delete x.tributa; delete x.tax; delete x.taxManual; }
      if (!(x.amount > 0)) return avisarCampo("amount", "El importe tiene que ser mayor que 0");
      if (x.counterId && esPractica(S, x.counterId) !== esPractica(S, x.posId)) return avisarCampo("counterId", "No se puede mover dinero entre una posición de práctica y una real");
      if (f.objetivoId) x.objetivoId = f.objetivoId; else delete x.objetivoId;
      if (f.objetivoSale) x.objetivoSale = f.objetivoSale; else delete x.objetivoSale;
      delete x.objDelta; delete x.objSaleDelta;
      var guardarlo = function (xx, entrada) {
        cerrarHoja();
        cambiar(function () {
          if (entrada) S.movimientos.push(entrada);
          if (!nuevo) { var viejo = porId(S.movimientos, m.id); if (viejo) aplicarMovObjetivo(S, viejo, -1); } /* al editar, primero se deshace lo que apartó */
          aplicarMovObjetivo(S, xx, 1);
          if (nuevo) { xx.id = uid("m"); xx.createdAt = xx.createdAt || new Date().toISOString(); S.movimientos.push(xx); }
          else S.movimientos[S.movimientos.findIndex(function (y) { return y.id === m.id; })] = xx;
        }, nuevo ? MOV[xx.kind].apuntado : "Guardado");
      };
      /* Nunca en negativo (también al editar: sin contar el propio movimiento). */
      var prob = comprobarSaldo(S, x, m && m.id);
      if (prob) return hojaSaldo(prob, x, guardarlo);
      if (frenarEnHoja(form, sospechasMovimiento(S, m ? Object.assign({}, x, { id: m.id }) : x))) return; /* 2.15 · Guardián */
      guardarlo(x);
    }
  });
}
/* «¿Para un objetivo?» (lo que entra en una posición con reservas) y «¿Sale de lo apartado para…?» (lo que sale de un apartado en euros). */
function camposObjetivoMov(d, posSel, counterDef) {
  var destino = d.kind === "sell" || d.kind === "out" ? null : posSel;
  var origen = d.kind === "sell" || d.kind === "out" ? posSel : (d.kind === "buy" || d.kind === "move") ? counterDef : null;
  var reservas = objetivosReserva(S);
  var para = destino ? reservas.filter(function (o) { return idsFuente(o).indexOf(destino) >= 0; }) : [];
  var sale = origen ? reservas.filter(function (o) { return partesFuente(o).some(function (pt) { return pt.posId === origen && pt.modo !== "porcentaje"; }); }) : [];
  var sel = function (nombre, lista, valor) { return '<select name="' + nombre + '"><option value="">Ninguno</option>' + lista.map(function (o) { return '<option value="' + o.id + '"' + (o.id === valor ? " selected" : "") + ">" + esc((o.emoji ? o.emoji + " " : "") + o.titulo) + "</option>"; }).join("") + "</select>"; };
  return (para.length ? campo("¿Para un objetivo?", sel("objetivoId", para, d.objetivoId), "Si tiene una parte apartada en euros, esa parte sube lo que apuntes") : "") +
    (sale.length ? campo("¿Sale de lo apartado para…?", sel("objetivoSale", sale, d.objetivoSale), "La parte apartada baja lo que sale (nunca por debajo de 0)") : "");
}
/* Hacienda en una venta o retirada: estimado según la regla de la posición, se puede corregir o marcar como «no tributa». */
/* ¿Se suele traspasar desde este tipo? Lo que Joan eligió la última vez; si nunca eligió, sí para fondos y planes. */
function traspasoPorDefecto(pos) {
  var t = tipoDe(S, pos); if (!t) return true;
  if (t.traspaso != null) return !!t.traspaso;
  return !/etf|acci|cripto|bitcoin|cotiz/i.test(t.nombre || "");
}
function recordarTraspaso(pos, v) { var t = tipoDe(S, pos); if (t) t.traspaso = !!v; }
/* Explica de dónde sale la estimación, en una frase. */
function notaEstimacion(est) {
  if (!est || !est.regla) return "Estimación.";
  if (est.regla.clase === "fijo") return "Estimado al " + numTexto(est.regla.pct || 0) + " % de lo rescatado: un rescate del plan suma a tu nómina y paga a tu tipo marginal (ajústalo en Ajustes › Dinero e impuestos › País y fiscalidad).";
  if (est.regla.clase === "tramos") return "Hacienda aplica los tramos al total del año" + (est.otros || est.rcm ? ": ya llevas " + [est.otros ? eurS(est.otros) + " de ventas" : "", est.rcm ? eur(est.rcm) + " de dividendos e intereses" : ""].filter(Boolean).join(" y ") : "") +
    (est.pendientes ? " y " + eur(est.pendientes) + " de pérdidas de años anteriores por compensar" : "") + ".";
  return "Estimado con la regla «" + esc(est.regla.nombre) + "».";
}
function campoHacienda(d, pos, excluirId) {
  var est = impuestoEstimado(S, pos.id, d.amount || 0, d.gain || 0, d.date, excluirId);
  var trib = d.tributa != null ? d.tributa : est.tributa;
  return '<div class="hacienda panel pad" style="margin-bottom:14px"><div class="barra-l"><b>Hacienda</b>' + selector("tributa", [{ v: "si", t: "Tributa" }, { v: "no", t: "No tributa" }], trib ? "si" : "no") + "</div>" +
    '<label class="campo" style="margin:10px 0 4px"><span>Lo que se lleva Hacienda, en ' + base() + '</span><input class="importe" name="tax" type="text" inputmode="decimal" value="' + (d.taxManual ? esc(centTexto(d.tax)) : "") + '" placeholder="' + centTexto(est.importe) + ' (estimado)"></label>' +
    '<p class="tiny" style="margin:0">Estimado: <b class="num">' + eur(est.importe, 2) + "</b>. " + notaEstimacion(est) + " Déjalo vacío para usar la estimación; escribe la cifra si te retuvieron otra.</p></div>";
}
function usarPlantilla(id) {
  var pl = porId(S.plantillas, id); if (!pl) return;
  var p = porId(S.posiciones, pl.posId); if (!p) return avisar("Esa posición ya no existe");
  var x = { id: uid("m"), createdAt: new Date().toISOString(), date: hoyISO(), kind: "buy", amount: pl.amount, currency: base(), nat: null,
    posId: pl.posId, counterId: pl.counterId || null, units: null, gain: null, note: pl.nombre || "" };
  if (pl.fee > 0) x.fee = pl.fee;
  var guardarlo = function (xx, entrada) { cambiar(function () { if (entrada) S.movimientos.push(entrada); S.movimientos.push(xx); }, eur(xx.amount, 2) + " a " + p.name); };
  var prob = comprobarSaldo(S, x); /* tampoco una aportación rápida puede dejar la cuenta en negativo */
  if (prob) return hojaSaldo(prob, x, guardarlo);
  guardarlo(x);
}
function hojaPlantillas() {
  var cuerpo = (S.plantillas.length ? '<div class="panel lista">' + S.plantillas.map(function (pl) {
    var p = porId(S.posiciones, pl.posId);
    return '<button type="button" class="fila" data-h="ed:' + pl.id + '"><span class="txt"><strong>' + esc(pl.nombre || (p && p.name) || "Aportación") + "</strong><small>" + esc(p ? p.name : "—") + (pl.dia ? " · cada mes, día " + pl.dia : "") + '</small></span><span class="der num">' + eur(pl.amount, 2) + "</span></button>";
  }).join("") + "</div>" : '<p class="quiet">Una aportación rápida es una compra que repites (300 € al indexado cada mes). Se apunta con un toque.</p>') +
    '<button type="button" class="btn ancho" style="margin-top:14px" data-h="nuevo">' + icono("mas", 18) + "Nueva aportación rápida</button>";
  abrirHoja("Aportaciones rápidas", cuerpo, { alAccion: function (a) { if (a === "nuevo") hojaPlantilla(null); if (a.indexOf("ed:") === 0) hojaPlantilla(porId(S.plantillas, a.slice(3))); } });
}
function hojaPlantilla(pl) {
  var nuevo = !pl, d = pl ? clone(pl) : { nombre: "", posId: null, counterId: null, amount: null };
  if (!S.posiciones.length) return avisar("Primero añade una posición");
  abrirHoja(nuevo ? "Nueva aportación rápida" : "Editar aportación",
    campo("Nombre", texto("nombre", d.nombre, "Indexado mensual")) + campo("Posición", selectorPos("posId", d.posId)) +
    campo("¿De dónde sale?", selectorPos("counterId", d.counterId, null, "Dinero nuevo de fuera")) + campo("Importe", importe("amount", d.amount)) +
    campo("Comisión de cada vez (opcional)", importe("fee", d.fee || null), "Muchos planes de inversión no cobran nada") +
    campo("¿Cada mes? Di qué día", '<input name="dia" type="text" inputmode="numeric" maxlength="2" placeholder="5" value="' + esc(d.dia || "") + '">', "Ese día te preguntaré si la has hecho. Vacío: solo se apunta cuando tú quieras.") +
    (pl && pl.dia ? '<button type="button" class="textlink" data-h="cal" style="margin:-4px 2px 10px">Avísame en mi calendario ›</button>' : "") +
    botonera(nuevo ? "Crear" : "Guardar", nuevo ? null : '<button type="button" class="btn peligro" data-h="borrar">' + icono("borrar", 18) + "</button>"), {
    volver: true,
    alAccion: function (a) {
      if (a === "__volver") return hojaPlantillas();
      if (a === "cal") return hojaCalendarioAportacion(pl);
      if (a === "borrar") { S.plantillas = S.plantillas.filter(function (x) { return x !== pl; }); guardar(); pintar(); hojaPlantillas(); }
    },
    alEnviar: function (f) {
      var x = Object.assign(d, { nombre: f.nombre.trim(), posId: f.posId, counterId: f.counterId || null, amount: Math.max(0, aCent(f.amount)) });
      if (f.fee && aCent(f.fee) > 0) x.fee = aCent(f.fee); else delete x.fee;
      if (!x.amount) return avisarCampo("amount", "Pon un importe");
      var dd = f.dia ? parseInt(f.dia, 10) : null;
      if (f.dia && !(dd >= 1 && dd <= 31)) return avisarCampo("dia", "El día del mes va del 1 al 31");
      if (dd !== (pl && pl.dia || null)) { if (dd) { x.dia = dd; x.desde = hoyISO(); } else { delete x.dia; delete x.desde; } }
      if (nuevo) { x.id = uid("pl"); S.plantillas.push(x); } else reemplazarPorId(S.plantillas, pl.id, x);
      guardar(); pintar(); hojaPlantillas();
    }
  });
}

/* ---------- Ingresos ---------- */

function hojaIngreso(i, borrador, despues) {
  var nuevo = !i, d = borrador || (i ? clone(i) : { date: hoyISO(), sourceId: (S.fuentes[0] || {}).id || null, net: null, gross: null, ret: null, currency: base(), note: "" });
  var ahorro = esFuenteAhorro(S, d.sourceId);
  var cuerpo = campo("De dónde viene", selector("sourceId", S.fuentes.map(function (f) { return { v: f.id, t: f.nombre, ic: icono(f.icono, 16) }; }), d.sourceId,
      '<button type="button" data-h="nuevaFuente">' + icono("mas", 16) + "Nueva</button>")) +
    (ahorro ?
      /* Dividendos e intereses: lo que cuenta para Hacienda es el bruto; la retención ya la pagaste. */
      '<div class="dos">' + campo("Bruto", importe("gross", d.gross)) + campo("Retención %", numero("ret", d.ret != null ? d.ret : 19, "19")) + "</div>" +
      campo("Lo que te llegó (neto)", importe("net", d.currency !== base() && d.natNet ? d.natNet : d.net), "Si lo dejas vacío, lo calculo con el bruto y la retención") +
      campo("¿De qué posición?", selectorPos("posId", d.posId || "", null, "No lo sé / de varias"), "Si sale de una inversión, cuenta en su rentabilidad") +
      '<p class="tiny">Cuenta en tu declaración (base del ahorro) y en «mercado», no como dinero tuyo: lo ganó tu dinero.</p>'
      : campo("Lo que te llegó (neto)", importe("net", d.currency !== base() && d.natNet ? d.natNet : d.net))) +
    campo("Fecha", fechaIn("date", d.date)) +
    '<details class="mas-campos"><summary>' + (ahorro ? "Moneda y nota" : "Bruto, retención, moneda y nota") + "</summary>" +
    (ahorro ? "" : '<div class="dos">' + campo("Bruto", importe("gross", d.gross)) + campo("Retención %", numero("ret", d.ret, "15")) + "</div>") +
    campo("Moneda", selector("currency", S.settings.monedas.map(function (m) { return { v: m, t: m }; }), d.currency || base())) +
    campo("Nota", texto("note", d.note, "Opcional")) + "</details>" +
    (ahorro ? "" : '<p class="tiny">Un ingreso no cambia tu patrimonio: sirve para ver qué parte de lo que entra inviertes.</p>') +
    botonera(nuevo ? "Apuntar" : "Guardar", nuevo ? null : '<button type="button" class="btn peligro" data-h="borrar">' + icono("borrar", 18) + "</button>");
  abrirHoja(nuevo ? "Apuntar ingreso" : "Editar ingreso", cuerpo, {
    foco: nuevo ? '[name="net"]' : null,
    alAccion: function (a, el, form) {
      if (a.indexOf("sel:sourceId:") === 0) { var y0 = Object.assign(d, leerForm(form)); y0.sourceId = a.slice(13); y0.net = y0.net ? aCent(y0.net) : null; y0.gross = y0.gross ? aCent(y0.gross) : null; y0.ret = y0.ret ? parseNum(y0.ret) : null; return hojaIngreso(i, y0, despues); }
      if (a === "nuevaFuente") { var x = Object.assign(d, leerForm(form)); x.net = aCent(x.net); x.gross = x.gross ? aCent(x.gross) : null; return hojaFuente(null, function (f) { if (f) x.sourceId = f.id; hojaIngreso(i, x, despues); }); }
      if (a === "borrar") { cerrarHoja(); cambiar(function () { S.ingresos = S.ingresos.filter(function (y) { return y.id !== i.id; }); }, "Ingreso borrado"); }
    },
    alEnviar: function (f, form) {
      var mon = f.currency || base(), rate = cambioActual(S, mon);
      if (!rate) return avisar("Falta el cambio de " + mon);
      var nat = aCent(f.net), ah = esFuenteAhorro(S, f.sourceId), retP = f.ret ? parseNum(f.ret) : 0, bruto = f.gross ? aCent(f.gross) : null;
      if (retP < 0 || retP >= 100) return avisarCampo("ret", "La retención va de 0 a 99 %");
      if (bruto != null && bruto < 0) return avisarCampo("gross", "El bruto tiene que ser mayor que 0");
      if (!nat && ah && bruto) nat = Math.round(bruto * (1 - retP / 100));
      if (!nat) { return avisarCampo(ah ? "gross" : "net", ah ? "Escribe el bruto o lo que te llegó" : "Escribe cuánto te llegó"); }
      if (nat < 0) return avisarCampo("net", "El importe tiene que ser mayor que 0");
      if (bruto != null && bruto > 0 && nat > bruto) return avisarCampo("net", "Lo que te llegó no puede ser más que el bruto");
      var x = Object.assign(d, { sourceId: f.sourceId || null, net: aBase(nat, rate), natNet: mon !== base() ? nat : null, currency: mon, date: f.date || hoyISO(),
        gross: f.gross ? Math.max(0, aBase(aCent(f.gross), rate)) : null, ret: f.ret ? parseNum(f.ret) : null, note: (f.note || "").trim() });
      if (ah && f.posId) x.posId = f.posId; else delete x.posId;
      if (frenarEnHoja(form, sospechasIngreso(S, x))) return;
      if (nuevo) { x.id = uid("i"); S.ingresos.push(x); } else S.ingresos[S.ingresos.findIndex(function (y) { return y.id === i.id; })] = x;
      guardar(); pintar();
      if (!nuevo || ah || despues) { cerrarHoja(); avisar(ah ? "Apuntado · cuenta en tu declaración de " + x.date.slice(0, 4) : nuevo ? "Ingreso apuntado" : "Guardado"); if (despues) despues(x); return; }
      abrirHoja("¿Inviertes parte?", '<p class="quiet">Apuntado: ' + eur(x.net, 2) + ". Si metes parte en tus inversiones, apúntalo ahora y sumará a tu aportado.</p>" +
        '<div class="botonera"><button type="button" class="btn" data-h="__cerrar">Ahora no</button><button type="button" class="btn prim" data-h="si">Sí, meto dinero</button></div>', {
        alAccion: function (a) { if (a === "si") hojaMovimiento("in", null, { date: x.date }); }
      });
    }
  });
}

/* ---------- Monedas: cambio manual con sugerencia opcional ---------- */

var FX_SERVICIO = "https://api.frankfurter.dev/v1/latest";  /* una sola constante: si el servicio cambia, se cambia aquí */

function hojaMonedas(alTerminar) {
  var st = S.settings;
  var cuerpo = '<p class="quiet">Tu moneda base es <b>' + base() + "</b>: todo se suma en ella. Para cada moneda, el cambio es lo que vale 1 " + base() + ".</p>" +
    st.monedas.filter(function (m) { return m !== base(); }).map(function (m) {
      var f = st.fx[m] || {};
      return '<div class="panel pad" style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b>' + m + ' <span class="tiny">' + esc((MONEDAS[m] || {}).nombre || "") + "</span></b>" +
        '<button type="button" class="textlink" data-h="quitar:' + m + '">Quitar</button></div>' +
        campo("1 " + base() + " =", '<input name="fx_' + m + '" type="text" inputmode="decimal" value="' + esc(f.rate ? numTexto(f.rate) : "") + '" placeholder="1,08">',
          f.rate ? (f.origen === "sugerido" ? "Sugerido" : "Tecleado") + " el " + fecha(f.date) : "Sin cambio todavía") +
        '<button type="button" class="btn peq" data-h="sugerir:' + m + '">' + icono("globo", 16) + "Sugerir el de hoy</button></div>";
    }).join("") +
    campo("Añadir moneda", selector("nueva", Object.keys(MONEDAS).filter(function (m) { return st.monedas.indexOf(m) < 0; }).map(function (m) { return { v: m, t: m }; }), "")) +
    '<p class="tiny">«Sugerir» pregunta al Banco Central Europeo (vía Frankfurter) solo al tocarlo, escribe el cambio en el campo y tú decides si lo guardas. No envía ninguna cifra tuya. Sin conexión, teclea el cambio.</p>' +
    '<p class="tiny">Cambiar la moneda base llegará con un asistente que reconvierte tu historia; hoy es ' + base() + ".</p>" + botonera("Guardar");
  abrirHoja("Monedas y cambio", cuerpo, {
    volver: !!alTerminar,
    alAccion: function (a, el, form) {
      if (a === "__volver") return alTerminar();
      if (a.indexOf("sel:nueva:") === 0) { guardarFx(form, true); st.monedas.push(a.slice(10)); guardar(); return hojaMonedas(alTerminar); }
      if (a.indexOf("quitar:") === 0) {
        var m = a.slice(7);
        if (S.posiciones.some(function (p) { return p.currency === m; })) return avisar("Hay posiciones en " + m + ": no se puede quitar");
        st.monedas = st.monedas.filter(function (x) { return x !== m; }); guardar(); return hojaMonedas(alTerminar);
      }
      if (a.indexOf("sugerir:") === 0) return sugerirCambio(a.slice(8), form, el);
    },
    alEnviar: function (f, form) { if (guardarFx(form)) { if (alTerminar) return alTerminar(); cerrarHoja(); pintar(); avisar("Cambios guardados"); } }
  });
}
function guardarFx(form, callado) {
  var st = S.settings, ok = true;
  st.monedas.forEach(function (m) {
    if (m === base()) return;
    var inp = form.querySelector('[name="fx_' + m + '"]'); if (!inp || !inp.value.trim()) return;
    var r = parseNum(inp.value);
    if (!(r > 0)) { ok = false; if (!callado) avisar("El cambio de " + m + " no es un número válido"); return; }
    var prev = st.fx[m];
    if (!prev || prev.rate !== r) st.fx[m] = { rate: r, date: hoyISO(), origen: inp.dataset.origen === "sugerido" ? "sugerido" : "tecleado" };
  });
  if (ok) guardar();
  return ok;
}
/* Solo rellena el campo. Defensas: 5 s de espera máxima, solo números, aviso si cambia más de un 10 %. */
function sugerirCambio(m, form, boton) {
  var inp = form.querySelector('[name="fx_' + m + '"]');
  if (!navigator.onLine) return avisar("Sin conexión: teclea el cambio a mano");
  boton.disabled = true; boton.lastChild.textContent = "Preguntando…";
  var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  var t = setTimeout(function () { if (ctl) ctl.abort(); }, 5000);
  fetch(FX_SERVICIO + "?base=" + encodeURIComponent(base()) + "&symbols=" + encodeURIComponent(m), { signal: ctl && ctl.signal, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(function (j) {
      var r = j && j.rates && Number(j.rates[m]);
      if (!(r > 0 && r < 100000)) throw new Error("respuesta sin número");
      var prev = S.settings.fx[m] && S.settings.fx[m].rate;
      inp.value = numTexto(r); inp.dataset.origen = "sugerido";
      var dif = prev ? Math.abs(r - prev) / prev : 0;
      avisar(dif > 0.10 ? "Ojo: difiere un " + Math.round(dif * 100) + " % del último. Revísalo antes de guardar" : "Cambio del " + (j.date ? fecha(j.date) : "día") + " sugerido. Pulsa Guardar si te vale");
    })
    .catch(function () { avisar("No se ha podido obtener. Teclea el cambio a mano"); })
    .then(function () { clearTimeout(t); boton.disabled = false; boton.lastChild.textContent = "Sugerir el de hoy"; });
}

/* ---------- País y fiscalidad ---------- */

function hojaPerfiles() {
  var act = perfilActivo(S);
  var cuerpo = '<div class="panel lista">' + S.perfiles.map(function (pf) {
    return '<button type="button" class="fila" data-h="ed:' + pf.id + '">' + insignia("escudo", "cuadrado", pf.id === act.id ? 7 : 0, 36) +
      '<span class="txt"><strong>' + esc(pf.pais) + (pf.id === act.id ? ' <span class="etiqueta neutra">activo</span>' : "") + "</strong><small>" +
      esc(pf.organismo + " · " + pf.reglas.length + " reglas · desde " + (pf.vigenteDesde === "1900-01-01" ? "siempre" : fecha(pf.vigenteDesde))) + "</small></span>" + icono("adelante", 18) + "</button>";
  }).join("") + "</div>" +
    '<button type="button" class="btn ancho" style="margin-top:14px" data-h="duplicar">' + icono("mas", 18) + "Crear perfil para otro país</button>" +
    '<p class="tiny">La app solo trae las reglas de España, que puedes verificar. Para otro país, crea un perfil a partir de una copia y pon sus reglas. Toda cifra fiscal es una estimación.</p>';
  abrirHoja("País y fiscalidad", cuerpo, {
    alAccion: function (a) {
      if (a === "duplicar") { var c = clone(act); c.id = uid("fp"); c.pais = "Nuevo país"; c.vigenteDesde = hoyISO(); S.perfiles.push(c); guardar(); return hojaPerfil(c); }
      if (a.indexOf("ed:") === 0) return hojaPerfil(porId(S.perfiles, a.slice(3)));
    }
  });
}
function hojaPerfil(pf) {
  var activo = perfilActivo(S).id === pf.id;
  var reglas = pf.reglas.map(function (r, k) {
    var extra = r.clase === "fijo" ? campo("Porcentaje sobre lo rescatado", numero("pct_" + k, r.pct, "25"), "El rescate de un plan de pensiones suma a tu nómina: pon tu tipo marginal del IRPF") :
      r.clase === "tramos" ? campo("Tramos (hasta € : %)", '<textarea name="tr_' + k + '">' + esc(r.tramos.map(function (t) { return (t.hasta == null ? "resto" : numTexto(t.hasta)) + " : " + numTexto(t.pct); }).join("\n")) + "</textarea>", "Una línea por tramo. La última: «resto : 30»") : "";
    return '<div class="panel pad" style="margin-bottom:10px">' + campo("Regla", texto("rn_" + k, r.nombre)) +
      campo("Cómo calcula", '<select name="rc_' + k + '"><option value="exento"' + (r.clase === "exento" ? " selected" : "") + '>Sin impuesto</option><option value="tramos"' + (r.clase === "tramos" ? " selected" : "") + '>Por tramos sobre la ganancia</option><option value="fijo"' + (r.clase === "fijo" ? " selected" : "") + ">Porcentaje fijo sobre lo rescatado</option></select>") + extra + "</div>";
  }).join("");
  var cuerpo = '<div class="dos">' + campo("País", texto("pais", pf.pais)) + campo("Vigente desde", '<input name="vigenteDesde" type="date" value="' + (pf.vigenteDesde === "1900-01-01" ? "" : esc(pf.vigenteDesde)) + '">', "Vacío = desde siempre") + "</div>" +
    '<div class="dos">' + campo("Organismo", texto("organismo", pf.organismo, "Hacienda")) + campo("Impuesto", texto("impuesto", pf.impuesto, "IRPF")) + "</div>" +
    '<label class="campo" style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="traspaso"' + (pf.normas && pf.normas.traspasoConservaCoste ? " checked" : "") + ' style="width:22px;height:22px;min-height:0"><span style="margin:0">Un traspaso entre fondos no tributa y conserva el coste</span></label>' +
    "<h3 style=\"font-size:15px;margin:18px 0 10px\">Reglas</h3>" + reglas +
    '<button type="button" class="btn peq" data-h="regla+">' + icono("mas", 16) + "Añadir regla</button>" +
    botonera("Guardar", activo ? null : '<button type="button" class="btn" data-h="activar">Activar</button>');
  abrirHoja(pf.pais, cuerpo, {
    volver: true,
    alAccion: function (a, el, form) {
      if (a === "__volver") return hojaPerfiles();
      if (a === "regla+") { leerPerfil(pf, form); pf.reglas.push({ id: uid("r"), nombre: "Nueva regla", clase: "exento" }); return hojaPerfil(pf); }
      if (a === "activar") { leerPerfil(pf, form); return activarPerfil(pf); }
    },
    alCambiar: function (e, form) { if (/^rc_/.test(e.target.name)) { leerPerfil(pf, form); hojaPerfil(pf); } },
    alEnviar: function (f, form) { leerPerfil(pf, form); guardar(); pintar(); hojaPerfiles(); avisar("Perfil guardado"); }
  });
}
function leerPerfil(pf, form) {
  var f = leerForm(form);
  pf.pais = f.pais || pf.pais; pf.organismo = f.organismo; pf.impuesto = f.impuesto;
  pf.vigenteDesde = f.vigenteDesde || "1900-01-01"; pf.normas = { traspasoConservaCoste: !!f.traspaso };
  pf.reglas.forEach(function (r, k) {
    if (f["rn_" + k] != null) r.nombre = f["rn_" + k];
    var clase = f["rc_" + k] || r.clase;
    if (clase !== r.clase) { r.clase = clase; if (clase === "fijo") r.pct = r.pct || 20; if (clase === "tramos") r.tramos = r.tramos || [{ hasta: null, pct: 20 }]; }
    else if (clase === "fijo") r.pct = parseNum(f["pct_" + k]);
    else if (clase === "tramos" && f["tr_" + k] != null) r.tramos = f["tr_" + k].split(/\n/).map(function (l) {
      var p = l.split(":"); if (p.length < 2) return null;
      return { hasta: /resto/i.test(p[0]) ? null : parseNum(p[0]), pct: parseNum(p[1]) };
    }).filter(Boolean);
  });
}
/* Activar otro perfil: si a alguna posición le falta su regla allí, se elige antes. */
function activarPerfil(pf) {
  var huerf = reglasHuerfanas(S, pf);
  pf.usado = true; perfilActivo(S).usado = true;
  if (!huerf.length) { S.settings.perfilActivo = pf.id; guardar(); pintar(); hojaPerfiles(); return avisar("Ahora usas el perfil de " + pf.pais); }
  abrirHoja("Asigna una regla", '<p class="quiet">Estas posiciones usan reglas que no existen en «' + esc(pf.pais) + '». Elige cuál aplicarles. Tu patrimonio bruto no cambia.</p>' +
    huerf.map(function (p) { return campo(esc(p.name), '<select name="r_' + p.id + '">' + pf.reglas.map(function (r) { return '<option value="' + r.id + '">' + esc(r.nombre) + "</option>"; }).join("") + "</select>"); }).join("") +
    botonera("Activar perfil"), {
    alEnviar: function (f) {
      cerrarHoja();
      cambiar(function () { huerf.forEach(function (p) { p.regla = f["r_" + p.id]; }); S.settings.perfilActivo = pf.id; }, "Ahora usas el perfil de " + pf.pais);
    }
  });
}

/* ---------- Parámetros, tema, explicaciones ---------- */

function hojaParametros() {
  var st = S.settings;
  abrirHoja("Parámetros de análisis",
    '<div class="dos">' + campo("Inflación anual %", numero("inflacion", st.inflacion)) + campo("Avisar a los … días", numero("avisoDias", st.avisoDias)) + "</div>" +
    campo("Gasto mensual aproximado", importe("gasto", st.gastoMensual), "Un solo número, para calcular cuántos meses aguantas. No es un control de gastos") +
    '<div class="dos">' + campo("Prudente %", numero("prud", st.rentab.prudente)) + campo("Media %", numero("media", st.rentab.media)) + "</div>" +
    campo("Optimista %", numero("opt", st.rentab.optimista), "Para las proyecciones") +
    '<div class="dos">' + campo("Avisar si cambia más de · inversiones %", numero("uInv", (st.umbralAviso || {}).inv || 15)) + campo("… dinero parado %", numero("uPar", (st.umbralAviso || {}).parado || 50)) + "</div>" +
    '<p class="tiny" style="margin:-4px 2px 12px">En la foto del mes, una cifra que cambia más que esto en un mes sale con aviso. Siempre avisa si se multiplica o se divide por 10.</p>' +
    campo("Compra mínima", importe("compraMin", st.compraMinima || 5000), "El plan del mes no propone compras más pequeñas, y como mucho 3 al mes") + botonera("Guardar"), {
    alEnviar: function (f) {
      cerrarHoja();
      cambiar(function () {
        st.inflacion = parseNum(f.inflacion); st.avisoDias = Math.max(1, Math.round(parseNum(f.avisoDias)) || 35);
        st.gastoMensual = f.gasto ? Math.max(0, aCent(f.gasto)) : null;
        st.rentab = { prudente: parseNum(f.prud), media: parseNum(f.media), optimista: parseNum(f.opt) };
        st.compraMinima = f.compraMin ? Math.max(100, aCent(f.compraMin)) : 5000;
        st.umbralAviso = { inv: parseNum(f.uInv) > 0 ? parseNum(f.uInv) : 15, parado: parseNum(f.uPar) > 0 ? parseNum(f.uPar) : 50 };
      }, "Parámetros guardados");
    }
  });
}
function hojaTema() {
  abrirHoja("Tema", '<div class="panel lista">' + [["hora", "Según la hora", "Claro de día, oscuro al atardecer y de noche"], ["claro", "Siempre claro", ""], ["oscuro", "Siempre oscuro", ""]].map(function (o) {
    return '<button type="button" class="fila" data-h="t:' + o[0] + '"><span class="txt"><strong>' + o[1] + "</strong><small>" + o[2] + "</small></span>" + (S.settings.tema === o[0] ? icono("check", 20) : "") + "</button>";
  }).join("") + "</div>", { alAccion: function (a) { S.settings.tema = a.slice(2); guardar(); cerrarHoja(); pintar(); } });
}
function hojaQue(k) { var e = EXPLICA[k]; if (e) abrirHoja(e[0], '<p style="font-size:16px;line-height:1.55">' + e[1] + '</p>' + nombreFinanciero(e) + '<button type="button" class="btn ancho" data-h="__cerrar">Entendido</button>'); }
function hojaOtrasMonedas() {
  var t = totales(S, ultimoCorte(S));
  var otras = S.settings.monedas.filter(function (m) { return m !== base() && cambioActual(S, m); });
  if (!otras.length) return;
  abrirHoja("En otras monedas", '<div class="panel lista">' + otras.map(function (m) {
    return '<div class="fila"><span class="txt"><strong>' + m + "</strong><small>cambio " + numTexto(cambioActual(S, m)) + '</small></span><span class="der num">' + dinero(deBase(t.val, cambioActual(S, m)), m) + "</span></div>";
  }).join("") + "</div>");
}
function hojaVaciar() {
  abrirHoja("Vaciar todos los datos", '<div class="nota mal">Se borran posiciones, fotos del mes, movimientos, ingresos y tu estructura de este móvil. Podrás deshacerlo justo después; y después, desde «Versiones anteriores». Para no dejar rastro, usa «Borrar todo».</div>' +
    '<div class="botonera"><button type="button" class="btn" data-h="copia">Guardar copia</button><button type="button" class="btn peligro" data-h="vaciar">Vaciar</button></div>', {
    alAccion: function (a) {
      if (a === "copia") return guardarCopia(false);
      if (a === "vaciar") {
        versionAhora("de vaciar");
        try { localStorage.setItem(KEY_DESHACER, JSON.stringify(S)); } catch (e) {}
        cerrarHoja(); cambiar(function () { S = estadoVacio(); S.onboarded = true; }, "Datos vaciados");
        soltarCopiaDeshacer();
      }
    }
  });
}

/* La copia de «Deshacer» de vaciar o restaurar solo vive lo que dura el aviso: después se borra,
   y con ella las fotos que ya nadie usa. Vaciar debe dejar el móvil vacío de verdad. */
var _soltarT = null;
function soltarCopiaDeshacer() {
  clearTimeout(_soltarT);
  _soltarT = setTimeout(function () { try { localStorage.removeItem(KEY_DESHACER); } catch (e) {} limpiarFotos(); }, 7000);
}

function hojaBorrarTodo() {
  abrirHoja("Borrar todo de este móvil", '<div class="nota mal"><b>Esto no se puede deshacer.</b> Se borran tus datos, tus fotos y las copias internas de la v2 en este móvil. Las copias que hayas guardado fuera y la v1 no se tocan.</div>' +
    '<div class="botonera"><button type="button" class="btn" data-h="copia">Guardar copia antes</button><button type="button" class="btn peligro" data-h="borrarTodo">Borrar todo</button></div>', {
    alAccion: function (a) {
      if (a === "copia") return guardarCopia(false);
      if (a === "borrarTodo") {
        try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf("m1m0ney2.") === 0) localStorage.removeItem(k); }); } catch (e) {}
        try { sessionStorage.clear(); } catch (e) {}
        var fin = function () { location.reload(); };
        try { indexedDB.deleteDatabase(DB_VERSIONES); } catch (e) {}
        try { var r = indexedDB.deleteDatabase(DB_FOTOS); r.onsuccess = r.onerror = r.onblocked = fin; setTimeout(fin, 1500); } catch (e) { fin(); }
      }
    }
  });
}

/* ---------- Cortes: ver, corregir y borrar ---------- */
function hojaCortes() {
  var cs = cortesOrdenados(S).slice().reverse();
  if (!cs.length) return avisar("Aún no hay fotos");
  abrirHoja("Tus fotos", '<div class="panel lista">' + cs.map(function (c) {
    var t = totales(S, c);
    return '<button type="button" class="fila" data-h="ver:' + c.id + '">' + insignia("corte", "cuadrado", 7, 36) + '<span class="txt"><strong>' + fecha(c.date) + "</strong><small>" +
      Object.keys(c.v).length + " posiciones · aportado " + eur(t.inv) + '</small></span><span class="der"><span class="num">' + eur(t.val) + "</span></span></button>";
  }).join("") + '</div><p class="tiny">Toca uno para corregir un valor mal tecleado o borrarlo.</p>', {
    alAccion: function (a) { if (a.indexOf("ver:") === 0) hojaCorte(porId(S.cortes, a.slice(4))); }
  });
}
function hojaCorte(c) {
  if (!c) return;
  var filas = S.posiciones.filter(function (p) { return c.v[p.id]; });
  var cuerpo = '<p class="tiny">Foto del ' + fechaLarga(c.date) + ". Corrige lo que salió mal: el resto de fotos no cambia.</p>" + filas.map(function (p) {
    var e = c.v[p.id], mon = p.currency || base(), parado = esParado(S, p);
    var nat = e.nat != null ? e.nat : e.val;
    return '<div class="panel pad" style="margin-bottom:10px"><strong>' + esc(p.name) + "</strong>" +
      '<div class="dos">' + campo("Valor" + (mon !== base() ? " en " + mon : ""), importe("v_" + p.id, nat), e.units ? numTexto(e.units) + " participaciones" : (e.rate ? "Cambio " + numTexto(e.rate) : "")) +
      (parado ? campo("Aportado", '<input type="text" disabled value="El mismo valor">', "Dinero parado") : campo("Aportado (" + base() + ")", importe("i_" + p.id, e.inv))) + "</div></div>";
  }).join("") + '<div id="fotoCambio" aria-live="polite"></div>' + botonera("Guardar", '<button type="button" class="btn peligro" data-h="borrar">' + icono("borrar", 18) + "Borrar</button>");
  abrirHoja("Corregir foto", cuerpo, {
    alCambiar: function (e, form) { var d = $("#fotoCambio"); if (d) d.innerHTML = antesYDespues(c, leerForm(form)); },
    volver: true,
    alAccion: function (a) {
      if (a === "__volver") return hojaCortes();
      if (a === "borrar") { cerrarHoja(); cambiar(function () { S.cortes = S.cortes.filter(function (x) { return x.id !== c.id; }); }, "Foto del " + fecha(c.date) + " borrado"); }
    },
    alEnviar: function (f) {
      cerrarHoja();
      cambiar(function () { corregirFoto(S, porId(S.cortes, c.id), f); }, "Foto corregida");
    }
  });
}
function corregirFoto(S, c, f) {
  S.posiciones.forEach(function (p) {
    var e = c.v[p.id]; if (!e || f["v_" + p.id] == null) return; var mon = p.currency || S.settings.base;
    var nat = Math.max(0, aCent(f["v_" + p.id])), rate = mon !== S.settings.base ? (e.rate || cambioActual(S, mon) || 1) : 1;
    var antes = e.nat != null ? e.nat : e.val;
    e.nat = nat; e.val = aBase(nat, rate);
    e.inv = esParado(S, p) ? e.val : Math.max(0, aCent(f["i_" + p.id])); /* nada en negativo */
    if (e.units) e.unitPrice = Math.round(nat / e.units);
    if (nat !== antes) delete e.stale;
  });
}
/* 2.28 · Qué cambia si guardas la corrección: se prueba en una copia, con la misma cuenta que al guardar */
function antesYDespues(c, f) {
  var N = clone(S), n = porId(N.cortes, c.id); corregirFoto(N, n, f); var a = totales(S, c), b = totales(N, n), fila = function (t, x, y) { return x === y ? "" : '<div class="fila"><span class="txt"><strong>' + t + '</strong><small class="num">' + eur(x, 2) + " → " + eur(y, 2) + '</small></span><span class="der num ' + sgn(y - x) + '">' + eurS(y - x, 2) + "</span></div>"; };
  var q = S.posiciones.filter(function (p) { var x = c.v[p.id], y = n.v[p.id]; return x && (x.val !== y.val || (!esParado(S, p) && x.inv !== y.inv)); }); if (!q.length) return "";
  var ha = estadoAlDia(S), hb = enRonda(function () { return estadoAlDia(N); }), va = totales(S, ha).val, vb = totales(N, hb).val;
  return '<div class="k" style="margin:16px 2px 8px">Si guardas, esa foto cambia</div><div class="panel lista antes-despues">' + fila("Patrimonio", a.val, b.val) + fila("Aportado", a.inv, b.inv) + fila("Beneficio", a.ben, b.ben) + "</div>" +
    '<p class="tiny">' + (q.length === 1 ? "Cambia " + esc(q[0].name) : "Cambian " + q.length + " posiciones") + ". Tu patrimonio de hoy " + (va === vb ? "no cambia." : 'pasa de <b class="num">' + eur(va, 2) + '</b> a <b class="num">' + eur(vb, 2) + "</b>.") + "</p>";
}

/* ---------- Fondo (diseño 15 · Ajustes) ---------- */
function hojaFondo() {
  var f = franja(), mias = S.settings.fondoMias || {};
  var FR = [["alba", "Alba", "amanecer"], ["dia", "Día", "dia"], ["tarde", "Tarde", "atardecer"], ["noche", "Noche", "noche"]];
  var h = ui.probarHora;
  var sol = null; try { sol = solHoy(); } catch (e) {}
  var lugarTxt = sol ? (sol.lugar.fuente === "ubicacion" ? "tu ubicación" : nombreZona(sol.lugar.zona)) : "";
  var cuerpo = '<p class="tiny" style="margin:0 2px 12px">La foto cubre toda la pantalla y cambia sola con el sol: ' +
    (sol && !sol.polar ? "hoy, en " + esc(lugarTxt) + ", sale a las <b class=\"num\">" + horaMin(sol.sale) + "</b> y se pone a las <b class=\"num\">" + horaMin(sol.pone) + "</b>. Alba alrededor de la salida, tarde alrededor de la puesta. Se calcula en el móvil, sin conexión."
      : sol && sol.polar ? "hoy, en " + esc(lugarTxt) + ", " + (sol.polar === "dia" ? "el sol no se pone." : "el sol no sale.")
      : "no sé dónde estás, así que uso horas fijas: alba de 6 a 9, día de 9 a 18, tarde de 18 a 21 y noche de 21 a 6.") + "</p>" +
    '<div class="lugares cinco">' + LUGARES.map(function (l) {
      var on = (S.settings.fondo || "sydney") === l[0];
      return '<button type="button" class="lugar' + (on ? " on" : "") + '" data-h="lugar:' + l[0] + '" aria-pressed="' + on + '"><span class="img" style="background-image:' + fondoCielo(f, l[0]) + '"></span>' + esc(l[1]) + "</button>";
    }).join("") + '<button type="button" class="lugar' + (S.settings.fondo === "mias" ? " on" : "") + '" data-h="lugar:mias"><span class="img mias">' + (mias[FRANJA_FOTO[f.id]] ? '<img data-foto="' + mias[FRANJA_FOTO[f.id]] + '" alt="">' : icono("foto", 26)) + "</span>Tus fotos</button></div>";
  if (S.settings.fondo === "mias") cuerpo += bloque("Tus fotos", '<p class="tiny" style="margin:0 2px 10px">Una foto por momento del día. Vertical, con cielo despejado arriba. Se guardan solo en este móvil y viajan en la mudanza. Si falta alguna, uso Sídney.</p><div class="fotos-franja">' + FR.map(function (x) {
    return '<button type="button" data-h="mia:' + x[0] + '" class="ff">' + (mias[x[0]] ? '<img data-foto="' + mias[x[0]] + '" alt="">' : '<span class="img" style="background-image:' + fondoCielo({ id: x[2] }, "sydney") + ';opacity:.45"></span>') + "<small>" + x[1] + "</small></button>";
  }).join("") + "</div>");
  cuerpo += bloque("Probar la hora", '<div class="panel pad"><div class="barra-l"><span>' + (h == null ? "Ahora: " + horaCielo() + " h" : "Probando: " + h + " h") + '</span>' + (h == null ? "" : '<button type="button" class="textlink" data-h="ahora">Volver a ahora</button>') + "</div>" +
    '<input type="range" name="hora" min="0" max="23" value="' + (h == null ? horaCielo() : h) + '" aria-label="Hora para probar"><div class="tiny" style="display:flex;justify-content:space-between"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div></div>');
  cuerpo += bloque("El cielo sigue la hora de", selector("zona", [{ v: "", t: "Este móvil" }].concat(ZONAS.map(function (z) { return { v: z[0], t: z[1] }; })), S.settings.zona || "") +
    '<p class="tiny" style="margin:4px 2px">' + (S.settings.zona ? "Útil si vives en un sitio y tu móvil marca otra hora. Ahora allí son las " + horaCielo() + " h." : "Lo normal: el cielo sigue la hora de tu móvil, y su zona horaria dice más o menos dónde estás.") + "</p>");
  var g = solGuardado(), afinada = sol && sol.lugar.fuente === "ubicacion";
  cuerpo += bloque("Afinar el sol", '<p class="tiny" style="margin:0 2px 10px">Con la zona horaria, el sol puede ir unos 30 minutos desviado según dónde vivas dentro de ella. Si quieres, el móvil lee una vez tu ubicación (funciona sin conexión), la redondea a unos 10 km y la guarda solo aquí: no viaja en copias ni mudanzas.' +
    (g && !afinada ? " Ahora estás en otra zona horaria, así que uso la de tu zona." : "") + "</p>" +
    (g ? '<div class="botonera"><button type="button" class="btn" data-h="afinar">Volver a leer</button><button type="button" class="btn" data-h="quitarUbic">Quitar mi ubicación</button></div>'
       : '<button type="button" class="btn ancho" data-h="afinar">' + icono("globo", 18) + "Usar mi ubicación</button>"));
  abrirHoja("Fondo y hora", cuerpo, {
    alCambiar: function (e) { if (e.target.name === "hora") { ui.probarHora = Number(e.target.value); aplicarTema(); pintar(); var y = $("#hoja").scrollTop; hojaFondo(); $("#hoja").scrollTop = y; } },
    alAccion: function (a) {
      var y = $("#hoja").scrollTop;
      if (a.indexOf("lugar:") === 0) { S.settings.fondo = a.slice(6); guardar(); aplicarTema(); pintar(); hojaFondo(); }
      if (a === "ahora") { ui.probarHora = null; aplicarTema(); pintar(); hojaFondo(); }
      if (a === "afinar") { afinarUbicacion(function (ok, msg) { avisar(ok ? "Ubicación guardada en este móvil" : msg); aplicarTema(); pintar(); hojaFondo(); }); return; }
      if (a === "quitarUbic") { quitarUbicacion(); avisar("Ubicación quitada"); aplicarTema(); pintar(); hojaFondo(); return; }
      if (a.indexOf("sel:zona:") === 0) { S.settings.zona = a.slice(9) || null; guardar(); aplicarTema(); pintar(); hojaFondo(); }
      if (a.indexOf("mia:") === 0) { var k = a.slice(4); return elegirFotos(function (ids) { if (!ids[0]) return; S.settings.fondoMias = Object.assign({}, S.settings.fondoMias, (function () { var o = {}; o[k] = ids[0]; return o; })()); guardar(); aplicarTema(); pintar(); hojaFondo();
        /* 2.4: la opacidad de la lente se calcula para cada foto propia, sin conexión. */
        fotoURL(ids[0], "full").then(function (u) { if (!u) return; alfaDeFoto(u, k === "alba" || k === "dia").then(function (a) { if (a == null) return; S.settings.fondoAlfa = Object.assign({}, S.settings.fondoAlfa); S.settings.fondoAlfa[k] = a; guardar(); aplicarTema(); }); }); }); }
      $("#hoja").scrollTop = y;
    }
  });
}
function hojaNombre() {
  abrirHoja("Cómo te llamo", campo("Tu nombre", texto("nombre", S.settings.nombre, "Joan", ' maxlength="30" autocomplete="given-name"'), "Solo para saludarte. Se queda en este móvil.") + botonera("Guardar"), {
    foco: '[name="nombre"]',
    alEnviar: function (v) { S.settings.nombre = (v.nombre || "").trim(); guardar(); cerrarHoja(); pintar(); }
  });
}

/* ---------- 2.27 · Desplegables propios ----------
   El <select> sigue guardando el valor (los formularios no cambian); encima, un botón de la app abre la lista. */
function vestirSelects(raiz) {
  raiz.querySelectorAll("select:not(.desp-ok)").forEach(function (s) {
    s.classList.add("desp-ok"); s.tabIndex = -1; s.setAttribute("aria-hidden", "true");
    var c = document.createElement("span"), b = document.createElement("button"), et = s.getAttribute("aria-label") || ((s.closest(".campo") || document.createElement("i")).querySelector("span") || {}).textContent || "Elegir"; c.className = "desp"; s.parentNode.insertBefore(c, s); c.appendChild(s); b.type = "button"; b.className = "desp-btn"; b.setAttribute("aria-haspopup", "listbox");
    var pon = function () { var o = s.options[s.selectedIndex]; b.innerHTML = "<span>" + esc(o ? o.textContent : "Elegir") + "</span>" + icono("adelante", 16); b.setAttribute("aria-label", et.trim() + ": " + (o ? o.textContent : "sin elegir")); b.disabled = s.disabled; };
    pon(); c.appendChild(b); s.addEventListener("change", pon); s.addEventListener("input", pon);
    b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); pon(); abrirDesplegable(s, et.trim(), b); };
  });
}
function abrirDesplegable(s, titulo, boton) {
  var v = document.createElement("div"), fuera = false; v.id = "desp"; v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true"); v.setAttribute("aria-label", titulo);
  v.innerHTML = '<div class="desp-caja"><div class="k">' + esc(titulo) + '</div><div class="desp-lista" role="listbox" aria-label="' + esc(titulo) + '">' + Array.prototype.map.call(s.options, function (o, k) {
    return '<button type="button" role="option" aria-selected="' + (k === s.selectedIndex) + '" data-k="' + k + '"' + (o.disabled ? " disabled" : "") + "><span>" + esc(o.textContent) + "</span>" + (k === s.selectedIndex ? icono("check", 18) : "") + "</button>"; }).join("") + "</div></div>";
  document.body.appendChild(v);
  var cierra = function () { if (fuera) return; fuera = true; v.classList.remove("on"); document.removeEventListener("keydown", tecla, true); setTimeout(function () { v.remove(); }, quieto() ? 0 : 240); if (boton.isConnected) boton.focus({ preventScroll: true }); };
  var tecla = function (e) {
    var l = Array.prototype.slice.call(v.querySelectorAll("[data-k]:not([disabled])")), i = l.indexOf(document.activeElement);
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cierra(); }
    else if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Tab") { e.preventDefault(); var n = l[(i + (e.key === "ArrowUp" || (e.key === "Tab" && e.shiftKey) ? -1 : 1) + l.length) % l.length]; if (n) n.focus(); }
  };
  v.onclick = function (e) {
    e.stopPropagation(); var b = e.target.closest("[data-k]"); if (!b) { if (!e.target.closest(".desp-caja")) cierra(); return; }
    var k = +b.dataset.k, cambia = k !== s.selectedIndex; cierra(); if (!cambia) return;
    s.selectedIndex = k; ["input", "change"].forEach(function (t) { s.dispatchEvent(new Event(t, { bubbles: true })); });
  };
  document.addEventListener("keydown", tecla, true); void v.offsetWidth; v.classList.add("on");
  var act = v.querySelector('[aria-selected="true"]') || v.querySelector("[data-k]"); if (act) { act.focus({ preventScroll: true }); act.scrollIntoView({ block: "center" }); }
}
function vigilarSelects() {
  var pend = false; new MutationObserver(function () { if (pend) return; pend = true; Promise.resolve().then(function () { pend = false; vestirSelects(document.body); }); }).observe(document.body, { childList: true, subtree: true });
  vestirSelects(document.body);
}
