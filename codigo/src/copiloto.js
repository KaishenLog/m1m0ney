/* =========================================================================
   2.14 · Copiloto: la app llega con el trabajo hecho y solo se anima lo nuevo
   ========================================================================= */

var KEY_VISITA = "m1m0ney2.visita"; /* lo último que viste: solo en este móvil, nunca en copias */
var _cp = null;

function quieto() { return !!(S && S.settings.reducirMovimiento) || matchMedia("(prefers-reduced-motion: reduce)").matches; }
function leerVisita() { try { var x = JSON.parse(localStorage.getItem(KEY_VISITA) || "null"); return x && x.base && x.base.p && x.ult && x.ult.p && x.base.o === S.createdAt ? x : null; } catch (e) { return null; } }
function guardarVisita() { try { localStorage.setItem(KEY_VISITA, JSON.stringify({ base: _cp.base, ult: _cp.ult, visto: _cp.visto, mostrado: _cp.mostrado })); } catch (e) {} }
function idVisto(p) { return p.id + "|" + p.cent; }

/* Lo que Inicio va a enseñar: qué ha cambiado desde tu última visita y cuánto de ello no has visto aún. */
function copilotoInicio() {
  var now = huellaEstado(S);
  if (!_cp || _cp.base.o !== S.createdAt) {
    var g = leerVisita();
    if (g && Date.parse(now.t) - Date.parse(g.ult.t) < 4 * 3600e3) _cp = { base: g.base, visto: g.visto || {}, mostrado: g.mostrado };
    else if (g) _cp = { base: g.ult, visto: {}, mostrado: g.ult.val };
    else _cp = { base: now, visto: {}, mostrado: now.val };
  }
  /* Restaurar, vaciar o importar: lo de antes ya no sirve de referencia. */
  _cp.ult = now;
  var r = cambiosDesde(S, _cp.base, now), partes = partesCambio(r);
  var nuevas = partes.filter(function (p) { return _cp.visto[p.id] !== p.cent; });
  return { r: r, partes: partes, nuevas: nuevas, val: now.val };
}
function cuandoFue(iso) {
  var d = diasEntre(iso, hoyISO());
  return d <= 0 ? "hace un rato" : d === 1 ? "desde ayer" : d < 7 ? "desde hace " + d + " días" : "desde el " + fechaCorta(iso);
}
var COLOR_CAUSA = { "pt-mercado": 18, "pt-comision": 17, "pt-tuyo": 16 };
var ICONO_PARTE = { aportado: "moneda", intereses: "moneda", comisiones: "moneda", cuentas: "banco", nuevas: "mas", quitadas: "cerrar", correcciones: "editar", divisa: "repetir", mercado: "grafica" };
function claseParte(p) { return p.id === "mercado" || p.id === "divisa" ? "pt-mercado" : p.id === "comisiones" ? "pt-comision" : "pt-tuyo"; }

/* El chip bajo la cifra y la tarjeta «Nuevo»: la cifra arranca donde la dejaste. */
function chipCambio(cp) {
  if (!cp.partes.length) return "";
  return '<button type="button" class="chip chip-cambio" data-a="queCambio"><b class="num ' + sgn(cp.r.total) + '">' + (cp.r.total ? eurS(cp.r.total, 2) : "Sin cambio en el total") + "</b> " + cuandoFue(cp.r.desde) + " ›</button>";
}
function tarjetaNuevo(cp) {
  if (!cp.partes.length) return "";
  return '<div class="cp-nuevo" data-a="queCambio" role="button" tabindex="0" aria-label="Qué ha cambiado ' + esc(cuandoFue(cp.r.desde)) + '"><div class="k">Nuevo ' + esc(cuandoFue(cp.r.desde)) + "</div>" +
    cp.partes.map(function (p) {
      var ya = _cp.visto[p.id] === p.cent;
      return '<div class="cp-fila' + (ya || quieto() ? "" : " espera") + '" data-parte="' + p.id + '"><i class="' + claseParte(p) + '"></i><span>' + p.nombre + '</span><b class="num ' + sgn(p.cent) + '">' + eurS(p.cent, 2) + "</b></div>";
    }).join("") + (cp.r.movidos ? '<p class="tiny cp-nota">Además, ' + eur(cp.r.movidos) + " cambiaron de sitio sin cambiar el total.</p>" : "") + "</div>";
}

/* Las cifras que cambian ruedan; las demás no se mueven. */
function rodarCifra(el, de, a) {
  var t = eur(a, 2), v = eur(de, 2);
  if (quieto() || incognito() || t === v) { el.innerHTML = cifraPartida(a); return; }
  while (v.length < t.length) v = " " + v;
  v = v.slice(v.length - t.length);
  var sube = a > de, corte = t.lastIndexOf(","), fin = corte < 0 ? t.length : corte, mon = t.search(/\s?[^\d,.\s−+*-]+$/);
  var trozo = function (i) {
    var n = t[i], o = v[i];
    if (n === o || !/\d/.test(n) || !/[\d\s]/.test(o)) return esc(n);
    var col = sube ? [o, n] : [n, o];
    return '<span class="od"><b>' + esc(n) + '</b><span aria-hidden="true" class="' + (sube ? "od-sube" : "od-baja") + '"><i>' + esc(col[0]) + "</i><i>" + esc(col[1]) + "</i></span></span>";
  };
  var s = "", d = "", m = "";
  for (var i = 0; i < t.length; i++) { if (mon >= 0 && i >= mon) m += trozo(i); else if (i >= fin) d += trozo(i); else s += trozo(i); }
  el.innerHTML = s + (d ? '<span class="dec">' + d + "</span>" : "") + (m ? '<span class="mon">' + m + "</span>" : "");
}
function copilotoMover(cp) {
  var el = $("#cifra"); if (!el) return;
  (_cp.relojes || []).forEach(clearTimeout); _cp.relojes = [];
  var pasos = cp.nuevas, listo = function () {
    cp.partes.forEach(function (p) { _cp.visto[p.id] = p.cent; }); _cp.mostrado = cp.val; guardarVisita();
  };
  if (incognito()) return listo();
  if (quieto() || (_cp.mostrado === cp.val && !pasos.length)) { el.innerHTML = cifraPartida(cp.val); listo(); return; }
  var actual = _cp.mostrado, en = function (ms, fn) { _cp.relojes.push(setTimeout(fn, ms)); };
  var falta = pasos.reduce(function (s, p) { return s + p.cent - (_cp.visto[p.id] || 0); }, 0);
  /* Si los pasos no llevan exactamente al total de hoy (algo cambió entre medias), se va de un salto. */
  if (!pasos.length || actual + falta !== cp.val) { rodarCifra(el, actual, cp.val); pasos.forEach(function (p) { marcaFila(p.id); }); listo(); return; }
  pasos.forEach(function (p, k) {
    var ms = 650 + k * 1100, d = p.cent - (_cp.visto[p.id] || 0);
    /* El dinero nuevo va de su línea a la cifra; lo que se va, sale de ella */
    en(ms, function () { marcaFila(p.id); var f = document.querySelector('.cp-fila[data-parte="' + p.id + '"] i'), c0 = $("#cifra"), k0 = COLOR_CAUSA[claseParte(p)]; if (f && c0 && ui.tab === "inicio") ARENA.chorro(d < 0 ? c0 : f, d < 0 ? f : c0, k0, k0, { lado: d < 0 ? -20 : 20 }); });
    en(ms + 560, function () {
      var c = $("#cifra"); if (!c) return; c.dataset.causa = claseParte(p);
      rodarCifra(c, actual, actual + d); actual += d;
      _cp.visto[p.id] = p.cent; _cp.mostrado = actual; guardarVisita();
    });
  });
  en(650 + pasos.length * 1100 + 500, function () { var c = $("#cifra"); if (c) c.innerHTML = cifraPartida(cp.val); listo(); });
}
function marcaFila(id) { var f = document.querySelector('.cp-fila[data-parte="' + id + '"]'); if (f) f.classList.remove("espera"); }
function cifraAlAbrir(cp) { return quieto() || incognito() ? cp.val : _cp.mostrado; }

/* «Lo que no sé»: cifras viejas que la app está dando por buenas. */
function loQueNoSe(uc) {
  if (!uc) return "";
  var viejas = viejasLista(uc);
  if (!viejas.length) return "";
  var x = viejas[0];
  return '<button type="button" class="cp-nose" data-a="verPos:' + x.p.id + '"><span class="k">Lo que no sé</span><span>' + esc(x.p.name) + " es del " + fechaCorta(x.u) + (viejas.length > 1 ? " (y " + (viejas.length - 1) + " más)" : "") + ". Uso esa cifra hasta que me des otra.</span></button>";
}

/* ---------- Qué ha cambiado: la cascada ---------- */
function referenciasCambio() {
  var l = [], cs = cortesOrdenados(S), dia1 = hoyISO().slice(0, 8) + "01", anio = hoyISO().slice(0, 4);
  if (_cp && _cp.base && _cp.base.val != null) l.push({ id: "visita", nombre: "Última visita", txt: "tu última visita", h: _cp.base });
  var mes = cs.filter(function (c) { return c.date < dia1; }).pop();
  if (mes) l.push({ id: "foto", nombre: "Foto de " + MESES[fechaDe(mes.date).getMonth()], txt: "la foto de " + MESES[fechaDe(mes.date).getMonth()], h: huellaFoto(S, mes) });
  var ene = cs.filter(function (c) { return c.date < anio + "-01-01"; }).pop() || cs.filter(function (c) { return c.date.slice(0, 4) === anio; })[0];
  if (ene && ene !== mes) l.push({ id: "anio", nombre: ene.date < anio + "-01-01" ? "Este año" : "Desde " + mesAnio(ene.date), txt: ene.date < anio + "-01-01" ? "que empezó el año" : "la primera foto del año", h: huellaFoto(S, ene) });
  return l;
}
function cascadaHTML(ref) {
  var r = cambiosDesde(S, ref.h), partes = partesCambio(r);
  var acum = 0, max = 0, min = 0, pasos = partes.map(function (p) { var de = acum; acum += p.cent; max = Math.max(max, acum); min = Math.min(min, acum); return { p: p, de: de, a: acum }; });
  var rango = (max - min) || 1, x = function (v) { return (v - min) / rango * 100; };
  var fila = function (s, k) {
    var izq = x(Math.min(s.de, s.a)), ancho = Math.max(1.2, Math.abs(x(s.a) - x(s.de)));
    return '<div class="cas-fila" style="--k:' + k + '"><div class="cas-txt"><span>' + s.p.nombre + '</span><b class="num ' + sgn(s.p.cent) + '">' + eurS(s.p.cent, 2) + '</b></div><div class="cas-pista"><i class="' + claseParte(s.p) + '" style="left:' + Math.min(izq, 98.8).toFixed(1) + "%;width:" + ancho.toFixed(1) + '%"></i></div></div>';
  };
  var html = '<div class="cas-cab"><div><span class="k">' + (ref.id === "visita" ? "Lo que viste" : "Entonces") + '</span><b class="num">' + eur(r.antes, 2) + '</b></div><div><span class="k">Hoy</span><b class="num">' + eur(r.ahora, 2) + "</b></div></div>";
  if (partes.length) html += arena("separa", { partes: partes.map(function (p) { var c = claseParte(p); return [c === "pt-mercado" ? (p.cent < 0 ? 17 : 18) : c === "pt-comision" ? 15 : 19, Math.abs(p.cent)]; }) }, { k: "cambio", principal: true, clase: "ar-separa" });
  html += partes.length ? '<div class="panel pad cascada">' + pasos.map(fila).join("") + '<div class="cas-fila cas-total" style="--k:' + pasos.length + '"><div class="cas-txt"><span>En total</span><b class="num ' + sgn(r.total) + '">' + eurS(r.total, 2) + "</b></div></div></div>"
    : '<div class="panel pad"><p style="margin:0">Nada ha cambiado el total desde ' + ref.txt + ".</p></div>";
  if (r.movidos) html += '<p class="tiny">' + eur(r.movidos) + " cambiaron de sitio sin cambiar el total.</p>";
  if (r.pendientes) html += '<p class="tiny">Has apuntado ' + eur(r.pendientes, 2) + " de intereses o dividendos: se verán en el total cuando actualices la cuenta donde entraron.</p>";
  if (r.hacAntes || r.hacAhora || r.netoAhora !== r.ahora) html += '<div class="panel pad cas-neto"><span class="k">Si lo vendieras todo</span><div class="cas-txt"><span class="num">' + eur(r.netoAntes) + " → " + eur(r.netoAhora) + '</span><b class="num ' + sgn(r.netoAhora - r.netoAntes) + '">' + eurS(r.netoAhora - r.netoAntes) + '</b></div><p class="tiny" style="margin:6px 0 0">Hacienda se llevaría ≈ ' + eur(r.hacAhora) + " (antes " + eur(r.hacAntes) + "). Es una estimación.</p></div>";
  return html;
}
function hojaCambio(cual) {
  var refs = referenciasCambio(); if (!refs.length) return;
  var ref = refs.filter(function (x) { return x.id === cual; })[0] || refs[0];
  if (!cual && ref.id === "visita" && !partesCambio(cambiosDesde(S, ref.h)).length && refs[1]) ref = refs[1];
  abrirHoja("Qué ha cambiado", '<div class="cas-refs">' + refs.map(function (x) { return '<button type="button" class="chip' + (x.id === ref.id ? " on" : "") + '" data-h="r:' + x.id + '">' + esc(x.nombre) + "</button>"; }).join("") + "</div>" + cascadaHTML(ref),
    { alAccion: function (a) { if (a.indexOf("r:") === 0) hojaCambio(a.slice(2)); } });
}
ACC_EXTRA.queCambio = function () { hojaCambio(); };

/* Las animaciones se paran con la app en segundo plano. */
if (typeof document !== "undefined") document.addEventListener("visibilitychange", function () { document.documentElement.classList.toggle("en-pausa", document.hidden); });

/* ---------- 2.15 · Guardián de cifras ---------- */
function guardianHTML(lista) {
  return lista.map(function (s) { return '<div class="gd-fila">' + icono("aviso", 20) + "<span><b>" + esc(s.titulo) + "</b>" + (s.detalle ? "<small>" + esc(s.detalle) + "</small>" : "") + "</span></div>"; }).join("");
}
/* En los pasos a pantalla completa: una hoja por encima. «Corregir» vuelve a la cifra sin perder nada. */
function hojaGuardian(lista, seguir) {
  vibrar("ligero");
  abrirHoja("¿Seguro?", '<div class="guardian" role="alert">' + guardianHTML(lista) + "</div>" +
    '<div class="botonera"><button type="button" class="btn prim" data-h="__cerrar">Corregir</button><button type="button" class="btn" data-h="si">Sí, es correcto</button></div>', {
    alAccion: function (a) { if (a === "si") { cerrarHoja(); seguir(); } }
  });
}
/* En las hojas con formulario: el aviso aparece sobre el botón y todo lo escrito sigue ahí. Devuelve true si hay que esperar. */
function frenarEnHoja(form, lista) {
  var vieja = form.querySelector(".guardian"), boton = form.querySelector('[type="submit"]');
  if (!lista.length) { if (vieja) vieja.remove(); return false; }
  var clave = JSON.stringify(lista);
  if (form.dataset.okCifra === clave) return Date.now() - Number(form.dataset.okDesde || 0) < 600; /* un doble toque no confirma */
  form.dataset.okCifra = clave; form.dataset.okDesde = Date.now();
  if (vieja) vieja.remove();
  var caja = document.createElement("div"); caja.className = "guardian"; caja.setAttribute("role", "alert");
  caja.innerHTML = guardianHTML(lista) + '<p class="tiny">Corrígelo arriba, o pulsa otra vez para guardarlo así.</p>';
  var bot = form.querySelector(".botonera"); bot.parentNode.insertBefore(caja, bot);
  if (boton) boton.textContent = "Sí, guardar así";
  vibrar("ligero");
  if (caja.scrollIntoView) caja.scrollIntoView({ block: "nearest" });
  return true;
}

/* ---------- 2.15 · Tu próximo mes ---------- */
function filaAgenda(e, attr) {
  var d = fechaDe(e.fecha);
  return '<button type="button" class="pm-fila pm-' + e.tipo + '" ' + attr + '="' + esc(e.accion) + '"><span class="pm-dia"><b class="num">' + d.getDate() + "</b><small>" + MESES_C[d.getMonth()] + '</small></span><span class="pm-punto"></span><span class="pm-txt"><strong>' + esc(tituloVisible(e.titulo)) + "</strong><small>" + esc(e.sub) + '</small></span><span class="pm-imp num">' + (e.importe ? eur(e.importe) : "") + "</span></button>";
}
function bloqueProximoMes() {
  var l = agendaMes(S); if (!l.length) return "";
  return bloque("Tu próximo mes", '<div class="panel pm">' + l.slice(0, 3).map(function (e) { return filaAgenda(e, "data-a"); }).join("") + "</div>",
    '<button type="button" class="textlink" data-a="proximoMes">Ver el mes</button>');
}
function hojaProximoMes() {
  var l = agendaMes(S), mete = l.reduce(function (a, e) { return a + (e.tipo === "aportacion" ? e.importe : 0); }, 0);
  var nuevas = l.filter(function (e) { return !e.enCalendario; }).length;
  abrirHoja("Tu próximo mes", (l.length ? '<p class="flujo-sub" style="margin-top:0">' + (mete ? "Vas a meter <b class=\"num\">" + eur(mete) + "</b> en aportaciones." : "Los próximos 31 días.") + "</p>" +
    '<div class="pm pm-linea">' + l.map(function (e) { return filaAgenda(e, "data-h"); }).join("") + "</div>" : '<p class="quiet">No hay fechas a la vista.</p>') +
    (nuevas ? '<button type="button" class="btn prim ancho" data-h="calendario" style="margin-top:14px">' + icono("reloj", 18) + "Añadir al calendario</button>" +
      '<p class="tiny">Crea un archivo con ' + (nuevas === 1 ? "esta fecha" : "estas " + nuevas + " fechas") + " para el calendario de tu móvil. Si cambias algo aquí, el calendario no se entera: vuelve a añadirlo.</p>" : ""), {
    alAccion: function (a) {
      if (a === "calendario") {
        var sello = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
        var archivo = new File([icsAgenda(S, agendaMes(S), sello)], "M1M0NEY proximo mes.ics", { type: "text/calendar" });
        compartirODescargar(archivo.name, archivo, function () { avisar("Ábrelo para añadirlo a tu calendario"); });
        return;
      }
      irTarea(a);
    }
  });
}
