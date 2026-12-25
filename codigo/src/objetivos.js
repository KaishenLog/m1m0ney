/* =========================================================================
   M1M0NEY 2 · Objetivos: lienzo libre y progreso (pantallas 10 y 11)
   Los objetivos leen del patrimonio y nunca copian cifras, salvo el valor del día en que se logran.
   ========================================================================= */

var COLOR_OBJ = ["#8fe3ff", "#ffc27a", "#a8ffcf", "#ff9fc8", "#ffffff"];
var NOMBRE_COLOR = ["azul", "ámbar", "verde", "rosa", "blanco"];
var MESES_C = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
var MESES_L = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
function mesAnio(iso) { var p = iso.split("-"); return MESES_C[+p[1] - 1] + " " + p[0]; }
function mesAnioL(iso) { var p = iso.split("-"); return MESES_L[+p[1] - 1] + " de " + p[0]; }
function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")"; }
function colorObj(o) { return COLOR_OBJ[o.color == null ? 0 : o.color] || COLOR_OBJ[0]; }

/* ---------- Emojis: categorías con palabras para buscar ---------- */
var EMOJI_CATS = [
  ["🕘", "Recientes", ""],
  ["😀", "Caras", "😀 sonrisa feliz|😄 alegre contento|😁 sonrisa|😂 risa reir|🥹 emocion emocionado|😊 feliz|😍 amor enamorado|🥰 cariño amor|😎 guay gafas chulo|🤩 wow estrellas|🥳 fiesta celebrar cumpleaños|😌 tranquilo calma paz|🤔 pensar duda|😤 decidido fuerza|😴 dormir sueño|🤯 alucinar mente|😇 angel bueno|🙃 al reves|😬 nervios|🥶 frio|🥵 calor|🤗 abrazo"],
  ["👍", "Gestos y amor", "👍 ok bien si|👏 aplauso bravo|💪 fuerza musculo gimnasio|🙏 gracias por favor|🤝 trato acuerdo socio|✌️ paz victoria|🙌 celebrar bien|👀 mirar ojos|🧠 cerebro aprender mente|❤️ corazon amor rojo|🧡 corazon naranja|💛 corazon amarillo|💚 corazon verde|💙 corazon azul|💜 corazon morado|🤍 corazon blanco|💔 roto|💕 amor corazones"],
  ["🌊", "Naturaleza", "🌱 brote semilla crecer|🌿 hoja planta|🌳 arbol|🌸 flor cerezo japon|🌻 girasol|🍀 suerte trebol|🌊 mar ola oceano|🏔️ montaña nieve|🌋 volcan|🏝️ isla playa|☀️ sol verano|🌙 luna noche|⭐ estrella|✨ brillo magia|🔥 fuego racha|🌈 arcoiris|❄️ nieve invierno|🐠 pez tropical|🐢 tortuga|🦈 tiburon|🐬 delfin|🐋 ballena|🐙 pulpo|🐕 perro|🐈 gato|🐾 huella mascota|🦋 mariposa"],
  ["🍣", "Comida", "🍣 sushi japon|🍜 ramen|🍕 pizza italia|🍷 vino|🥂 brindis celebrar|🍾 champan|☕ cafe|🍰 tarta|🥑 aguacate|🍎 manzana salud|🥗 ensalada sano|🍔 hamburguesa|🥘 paella|🍦 helado"],
  ["🏃", "Actividades", "🏃 correr running maraton|🚴 bici ciclismo|🏊 nadar piscina|🤿 bucear buceo submarinismo|🏄 surf|⛷️ esqui|🧗 escalar|🧘 yoga meditar|🏋️ pesas gimnasio|⚽ futbol|🎾 tenis|🏓 pingpong|⛳ golf|🎯 objetivo diana meta|🏆 trofeo ganar|🥇 medalla primero|🎮 videojuegos|🎸 guitarra musica|🎹 piano|🎨 arte pintar|📸 foto camara|🎬 cine pelicula|📚 libros leer|✍️ escribir"],
  ["✈️", "Viajes", "✈️ avion viajar vuelo|🗾 japon|🗽 nueva york|🗼 torre paris|🏯 castillo japon|⛵ velero navegar barco patron|🚤 lancha|🛥️ yate|🚗 coche|🏍️ moto|🚐 furgoneta camper|🏕️ camping|🧳 maleta|🗺️ mapa|🧭 brujula rumbo|🏠 casa|🏡 hogar piso jardin|🏢 oficina edificio|🏖️ playa vacaciones|🌍 mundo|🚆 tren|🛳️ crucero"],
  ["💰", "Dinero y cosas", "💰 dinero bolsa|💶 euro billete|💵 dolar|💳 tarjeta|🏦 banco|📈 subir grafica crecer|📉 bajar caida|🪙 moneda|💎 diamante|🐷 hucha ahorro cerdito|⌛ tiempo|⏰ reloj alarma|📅 calendario fecha|🔑 llave casa|🎁 regalo|💡 idea|🚀 cohete lanzar negocio|🛟 salvavidas colchon|🧰 herramientas|💼 trabajo maletin|🎓 graduacion estudios|💍 anillo boda pareja|👶 bebe hijos|📱 movil|💻 ordenador"],
  ["✅", "Símbolos", "✅ hecho listo|❌ no cancelado|⚠️ aviso cuidado|❗ importante|❓ pregunta|💯 cien perfecto|🔝 top|🆕 nuevo|⏳ espera|♾️ infinito|🔒 seguro candado|📌 chincheta|🏁 meta bandera final|➡️ flecha siguiente|🔁 repetir cada mes|⭕ circulo"],
  ["🇪🇸", "Banderas", "🇪🇸 españa|🇯🇵 japon|🇮🇩 indonesia raja ampat|🇮🇸 islandia|🇺🇸 estados unidos eeuu|🇮🇹 italia|🇫🇷 francia|🇵🇹 portugal|🇬🇷 grecia|🇲🇽 mexico|🇦🇺 australia|🇳🇴 noruega|🇹🇭 tailandia|🇨🇷 costa rica"]
];
var _emojis = null;
function listaEmojis() {
  if (_emojis) return _emojis;
  _emojis = [];
  EMOJI_CATS.forEach(function (c, ci) { if (c[2]) c[2].split("|").forEach(function (x) { var i = x.indexOf(" "); _emojis.push({ e: x.slice(0, i), k: x.slice(i + 1), cat: ci }); }); });
  return _emojis;
}
function normal(x) { return String(x).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
/* Lo que el usuario teclea con el teclado de emojis del móvil, separado en emojis enteros (banderas y familias incluidas). */
function sacarEmojis(txt) {
  var seg = typeof Intl !== "undefined" && Intl.Segmenter ? Array.from(new Intl.Segmenter("es", { granularity: "grapheme" }).segment(txt), function (g) { return g.segment; }) : Array.from(txt);
  return seg.filter(function (g) { return /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g); });
}
function recientesEmoji() { try { return JSON.parse(localStorage.getItem("m1m0ney2.emojis") || "null") || ["✨", "🌊", "⛵", "🤿", "🗾", "🏡", "💪", "🎯", "🚀", "📚", "🏃", "🎉"]; } catch (e) { return ["✨", "🎯"]; } }
function usarEmoji(e) { var r = [e].concat(recientesEmoji().filter(function (x) { return x !== e; })).slice(0, 24); try { localStorage.setItem("m1m0ney2.emojis", JSON.stringify(r)); } catch (x) {} }

/* ---------- Textos de un objetivo ---------- */

function textosObjetivo(o) {
  var p = progresoObjetivo(S, o), t = { p: p, pct: Math.round(p.pct), sub: "", lleva: "", meta: "", ritmo: "", estado: p.estado };
  var lim = p.limite ? " · " + mesAnio(p.limite) : "";
  if (o.clase === "vida") {
    if (o.repite) {
      t.sub = (REPITE.filter(function (r) { return r[0] === o.repite; })[0] || ["", ""])[1] + (p.pct ? " · hecho" : " · pendiente");
      t.lleva = p.pct ? "Hecho" : "Pendiente"; t.meta = periodoTexto(o.repite);
      var racha = rachaVida(o); t.ritmo = racha > 1 ? racha + " seguidos" : "Márcalo cuando lo hagas";
    } else {
      t.sub = (o.logrado ? "Logrado el " + fecha(o.logrado.fecha) : p.meta ? p.actual + " de " + p.meta + " pasos" : "Sin pasos todavía") + (o.logrado ? "" : lim);
      t.lleva = p.actual + (p.actual === 1 ? " paso" : " pasos"); t.meta = "de " + p.meta;
      var sig = (o.pasos || []).filter(function (x) { return !x.hecho; })[0];
      t.ritmo = o.logrado ? "Logrado" : p.estado === "vencido" ? "Pasó la fecha: alárgala, cámbiala o déjalo en pausa" : sig ? "Siguiente paso: " + sig.t : p.meta ? "Todos los pasos hechos" : "Añade los pasos para verlo avanzar";
    }
    return t;
  }
  t.lleva = eur(p.actual); t.meta = "de " + eur(p.meta);
  if (o.logrado && !o.repite) { t.sub = "Logrado el " + fecha(o.logrado.fecha); t.ritmo = "Logrado con " + eur(o.logrado.valor); return t; }
  if (o.repite) {
    t.sub = periodoTexto(o.repite) + ": " + eur(p.actual) + " de " + eur(p.meta);
    t.ritmo = p.pct >= 100 ? "Cumplido este periodo" : "Faltan " + eur(p.falta) + " " + periodoTexto(o.repite).toLowerCase();
    return t;
  }
  t.sub = (p.falta > 0 ? "faltan " + eur(p.falta) : "meta alcanzada") + lim;
  var fu = fuenteTexto(o);
  if (p.estado === "vencido") t.ritmo = "Pasó la fecha: alárgala, cámbiala o déjalo en pausa";
  else if (p.necesarioMes != null && p.falta > 0) t.ritmo = "Necesitas " + eur(p.necesarioMes) + "/mes · " + ({ "en camino": "vas en camino", justo: "vas justo", atrasado: "vas por detrás" }[p.estado] || "");
  else if (p.llegada) t.ritmo = "A tu ritmo llegas en " + mesAnioL(p.llegada);
  else t.ritmo = "Conectado a " + fu + " · avanza solo";
  return t;
}
function periodoTexto(rep) { return { dia: "Hoy", semana: "Esta semana", mes: "Este mes", trimestre: "Este trimestre", anio: "Este año" }[rep] || ""; }
function rachaVida(o) {
  var n = 0, d = fechaDe(hoyISO()), paso = { dia: 1, semana: 7 }[o.repite];
  if (!o.periodos) return 0;
  for (var k = 0; k < 400; k++) {
    var clave = periodo(o.repite, hoyISO(d));
    if (o.periodos[clave]) n++; else if (k > 0) break;
    if (paso) d.setDate(d.getDate() - paso); else { d.setDate(1); d.setMonth(d.getMonth() - ({ mes: 1, trimestre: 3, anio: 12 }[o.repite] || 1)); }
  }
  return n;
}
function fuenteTexto(o) {
  var f = o.fuente || { tipo: "total" };
  if (f.tipo === "total") return "todo tu patrimonio";
  if (f.tipo === "manual") return "lo que llevas a mano";
  if (f.tipo === "apartados") return (f.partes || []).map(function (pt) { var x = porId(S.posiciones, pt.posId); return (pt.modo === "porcentaje" ? numTexto(pt.valor) + " % de " : eur(pt.valor) + " de ") + (x ? x.name : "una posición"); }).join(" y ") || "nada todavía";
  var lista = { tipo: S.tipos, familia: S.familias, proveedor: S.proveedores, posiciones: S.posiciones }[f.tipo] || [];
  var n = (f.ids || []).map(function (id) { var x = porId(lista, id); return x ? x.nombre || x.name : null; }).filter(Boolean);
  return n.length ? n.slice(0, 2).join(" y ") + (n.length > 2 ? " y " + (n.length - 2) + " más" : "") : "nada todavía";
}
function anilloObj(pct, color, tam, clase) {
  var fin = 100 - Math.max(0, Math.min(100, pct));
  return '<span class="anillo-obj" style="width:' + tam + "px;height:" + tam + 'px"><svg viewBox="0 0 36 36" width="' + tam + '" height="' + tam + '" aria-hidden="true">' +
    '<circle cx="18" cy="18" r="15.9" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="3.4"/>' +
    '<circle class="' + (clase || "traza-anillo") + '" cx="18" cy="18" r="15.9" fill="none" stroke="' + color + '" stroke-width="3.4" stroke-linecap="round" pathLength="100" style="--fin:' + fin + '"/></svg>' +
    '<b class="num" style="font-size:' + Math.round(tam * 0.27) + 'px">' + Math.round(pct) + "%</b></span>";
}
function fotoSrcAttr(id, tam) {
  if (!id) return "";
  if (id.indexOf("lugar:") === 0) { var p = id.slice(6).split("-"); var u = FONDOS[p[0]] && FONDOS[p[0]][p[1]]; return u ? ' src="' + u + '"' : ""; }
  return ' data-foto="' + id + '"' + (tam ? ' data-tam="' + tam + '"' : "");
}

/* ---------- Vista ---------- */

ui.subObj = null; ui.editarTablero = false; ui.herr = "mover"; ui.colorTrazo = 0; ui.busca = ""; ui.catEmoji = 1;

VISTAS.objetivos = function () {
  /* 2.4 · 6.3 [A4]: «Lista | Tablero», a elegir; se recuerda la última vista (la primera vez, Lista). «Tu cielo» guarda los logros. */
  if (!ui.subObj) ui.subObj = S.settings.vistaObj === "tablero" ? "tablero" : "lista";
  if (ui.subObj === "lienzo") ui.subObj = "tablero"; if (ui.subObj === "progreso") ui.subObj = "cielo";
  if (ui.subObj === "cielo") return { cielo: '<button type="button" class="volver-inicio" data-a="subObj:' + (S.settings.vistaObj || "lista") + '">' + icono("atras", 18) + 'Objetivos</button><div class="k">Tu cielo</div><div class="cielo-titulo">Lo que ya lograste</div>', html: vistaProgreso() };
  var cielo = '<div class="k">Objetivos</div><div class="cielo-titulo">¿Cuánto me falta?</div>' +
    '<div class="obj-cab"><div class="seg2" role="tablist"><button class="' + (ui.subObj === "lista" ? "on" : "") + '" data-a="subObj:lista">Lista</button><button class="' + (ui.subObj === "tablero" ? "on" : "") + '" data-a="subObj:tablero">Tablero</button></div>' +
    (ui.subObj === "tablero" && (S.objetivos.length || S.lienzo.length) ? '<button type="button" class="chip' + (ui.editarTablero ? " on" : "") + '" data-a="editarTablero">' + (ui.editarTablero ? "Listo" : "Editar") + "</button>" : "") + "</div>";
  if (!S.objetivos.length && !S.lienzo.length) return { cielo: cielo, html: vacioObjetivos() };
  if (ui.subObj === "lista") return { cielo: cielo, html: vistaListaObj() };
  return { cielo: cielo, html: vistaLienzo(), despues: montarLienzo, lienzo: true, sinFab: true };
};
/* Lista: «Tu cielo» y secciones por plazo, con filas de 72 px */
function vistaListaObj() {
  var logr = S.objetivos.filter(function (o) { return o.logrado && !o.repite; }).sort(function (a, b) { return a.logrado.fecha < b.logrado.fecha ? 1 : -1; });
  var html = "";
  if (logr.length) {
    var u = logr[0], hash = function (s0, k) { var h = 0; for (var i = 0; i < s0.length; i++) h = (h * 31 + s0.charCodeAt(i) + k) | 0; return Math.abs(h); };
    var pts = logr.slice(0, 7).map(function (o) { return [6 + hash(o.id, 1) % 52, 6 + hash(o.id, 7) % 28]; });
    html += '<button type="button" class="cielo-card" data-a="subObj:cielo"><svg viewBox="0 0 64 40" width="64" height="40" aria-hidden="true">' +
      pts.map(function (q, i) { return (i ? '<line x1="' + pts[i - 1][0] + '" y1="' + pts[i - 1][1] + '" x2="' + q[0] + '" y2="' + q[1] + '"/>' : "") + '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="1.8"/>'; }).join("") + "</svg>" +
      '<span class="txt"><strong>Tu cielo: ' + logr.length + (logr.length === 1 ? " logro" : " logros") + "</strong><small>El último, " + esc(u.clase === "dinero" ? eur(u.logrado.valor) : u.titulo) + " · " + fechaCorta(u.logrado.fecha) + "</small></span>" + icono("adelante", 18, "chev") + "</button>";
  }
  var activos = S.objetivos.filter(function (o) { return !o.logrado || o.repite; });
  var hoy = hoyISO(), en12 = hoyISO(new Date(fechaDe(hoy).getFullYear() + 1, fechaDe(hoy).getMonth(), fechaDe(hoy).getDate()));
  var G = { anio: [], luego: [], sin: [], pausa: [] };
  activos.forEach(function (o) {
    if (o.pausa) return G.pausa.push(o);
    var l = fechaLimite(o);
    if (o.repite || (l && l <= en12)) G.anio.push(o); else if (l) G.luego.push(o); else G.sin.push(o);
  });
  [["anio", "Este año"], ["luego", "Más adelante"], ["sin", "Sin plazo"], ["pausa", "En pausa"]].forEach(function (g) {
    if (G[g[0]].length) html += bloque(g[1], '<div class="panel lista">' + G[g[0]].map(filaObjLista).join("") + "</div>");
  });
  html += '<button class="btn ancho" data-a="nuevoObj" style="margin-top:6px">' + icono("mas", 18) + "Nuevo objetivo</button>";
  return html;
}
var ESTADO_TXT = { "en camino": "en camino", justo: "justo", atrasado: "⚠ atrasado", vencido: "vencido" };
function filaObjLista(o) {
  var t = textosObjetivo(o), p = t.p, c = colorObj(o), foto = (o.fotos || [])[0], linea = t.sub;
  if (o.clase === "vida" && !o.repite) { var sig = (o.pasos || []).filter(function (x) { return !x.hecho; })[0]; if (sig) linea = "siguiente: " + sig.t + (p.limite ? " · " + mesAnio(p.limite) : ""); }
  else if (o.clase !== "vida" && !o.repite) {
    if (p.necesarioMes != null && p.falta > 0) linea = "necesitas " + eur(p.necesarioMes) + "/mes y vas a " + eur(p.media || 0);
    else if (p.falta > 0) linea = "te faltan " + eur(p.falta) + (p.llegada ? " · llegas en " + MESES[fechaDe(p.llegada).getMonth()] : "");
  }
  var frac = o.clase === "vida" && !o.repite && p.meta, colorBarra = { "en camino": "var(--positivo)", justo: "var(--aviso)", atrasado: "var(--negativo)", vencido: "var(--negativo)" }[p.estado] || c;
  return '<button type="button" class="fila obj-fila" data-a="verObj:' + o.id + '"><span class="obj-mini" style="background:' + rgba(c, 0.2) + '">' + (foto ? "<img" + fotoSrcAttr(foto) + ' alt="">' : esc(o.emoji || "🎯")) + "</span>" +
    '<span class="txt"><strong>' + esc(tituloVisible(o.titulo)) + etiquetasObj(o) + "</strong><small>" + esc(linea) + '</small><span class="obj-barra"><i style="width:' + Math.min(100, t.pct) + "%;background:" + colorBarra + '"></i></span></span>' +
    '<span class="der"><span class="num">' + (frac ? p.actual + "/" + p.meta : t.pct + " %") + "</span>" + (p.estado && ESTADO_TXT[p.estado] ? '<span class="chip-estado estado-' + p.estado.replace(" ", "-") + '">' + ESTADO_TXT[p.estado] + "</span>" : "") + "</span></button>";
}
function vacioObjetivos() {
  return '<div class="fantasmas">' +
    '<div class="fantasma" style="left:6%;top:10px;width:58%;transform:rotate(-2deg)"><span>🗾</span><i></i><i class="c"></i></div>' +
    '<div class="fantasma" style="right:4%;top:70px;width:34%;transform:rotate(3deg)"><span>🛟</span><i></i></div>' +
    '<div class="fantasma" style="left:16%;top:200px;width:44%;transform:rotate(1.5deg)"><span>⛵</span><i></i><i class="c"></i></div></div>' +
    '<div class="vacio-txt"><h3>Pon aquí lo que quieres conseguir</h3><p>Un viaje, un colchón de seis meses, aprender a bucear. Los de dinero avanzan solos con tu patrimonio; los de vida, con los pasos que marques.</p>' + ejemploVacio("10.000 € en indexados para " + (Number(hoyISO().slice(0, 4)) + 2)) +
    '<button class="btn prim" data-a="nuevoObj">' + icono("mas", 18) + "Crear</button>" +
    '<p class="tiny" style="margin-top:14px">Sin plazo si no quieres: ponle fecha solo si te ayuda.</p></div>';
}

/* ---------- Lienzo ---------- */

function tamCard(w) {
  var k = Math.max(0.72, Math.min(1.7, w / 200));
  return { fh: Math.round(w * 0.56), es: Math.round(26 * k), rs: Math.round(38 * Math.min(1.45, k)), ts: Math.max(13, Math.round(14 * Math.min(1.5, Math.max(0.95, k)))),
    ss: Math.max(13, Math.round(11.5 * Math.min(1.25, Math.max(1, k)) * 10) / 10), rad: Math.round(24 * Math.min(1.3, k)), radi: Math.round(18 * Math.min(1.3, k)), pb: Math.round(12 * Math.min(1.3, k)) };
}
function htmlCard(o, i) {
  var L = o.lienzo, w = L.w || 180, z = tamCard(w), t = textosObjetivo(o), c = colorObj(o), foto = (o.fotos || [])[0];
  var cab = foto ? '<div class="cab-foto" style="height:' + z.fh + "px;border-radius:" + z.radi + 'px"><img' + fotoSrcAttr(foto) + ' alt="" draggable="false" style="object-position:' + (o.fp || "50% 50%") + '"><span style="font-size:' + z.es + 'px">' + esc(o.emoji || "🎯") + "</span></div>" :
    '<div class="cab-emoji" style="height:' + z.fh + "px;border-radius:" + z.radi + "px;font-size:" + z.es + "px;background:" + rgba(c, 0.2) + '">' + esc(o.emoji || "🎯") + "</div>";
  var html = '<div class="item card' + (o.logrado && !o.repite ? " logrado" : "") + (o.pausa ? " pausa" : "") + '" data-id="' + o.id + '" data-k="obj" style="--i:' + i + ";left:" + L.x + "px;top:" + L.y + "px;width:" + w + "px;transform:rotate(" + giro(L.rot) + "deg);z-index:" + (L.z || 1) + '">' +
    '<div class="vidrio" style="border-radius:' + z.rad + "px;padding:8px 8px " + z.pb + 'px">' +
    '<button type="button" class="puntos" data-menu="' + o.id + '" aria-label="Opciones de ' + esc(tituloVisible(o.titulo)) + '">' + icono("puntos", 16) + "</button>" + cab +
    '<div class="fila-card">' + anilloObj(t.pct, c, z.rs) + '<div class="txt"><strong style="font-size:' + z.ts + 'px">' + esc(tituloVisible(o.titulo)) + '</strong>' + (etiquetasObj(o) ? '<span class="etq-card">' + etiquetasObj(o) + "</span>" : "") + '<small style="font-size:' + z.ss + 'px">' + esc(t.sub) + "</small></div></div>";
  if (w >= 236) html += '<div class="mas-card" style="font-size:' + z.ss + 'px"><div class="barra-l"><span class="num"><b>' + esc(t.lleva) + '</b></span><span class="num">' + esc(t.meta) + '</span></div><span class="barra"><i style="width:' + t.pct + "%;background:" + c + ";box-shadow:0 0 10px " + c + '"></i></span>' +
    (o.porque ? '<p class="porque">«' + esc(o.porque) + "»</p>" : "") + "</div>";
  if (w >= 296) {
    var b = (o.bitacora || [])[0];
    html += '<div class="xl-card" style="font-size:' + z.ss + 'px"><span style="color:' + c + '">' + icono("subir", 14) + esc(t.ritmo) + "</span>" + (b ? '<span class="t2"><b class="num">' + fechaCorta(b.f) + "</b> · " + esc(b.t) + "</span>" : "") + "</div>";
  }
  return html + "</div></div>";
}
function giro(r) { return Math.max(-5, Math.min(5, r || 0)); } /* giro limitado a ±5° [6.3] */
function fechaCorta(iso) { var p = iso.split("-"); return +p[2] + " " + MESES_C[+p[1] - 1]; }
function htmlDeco(d, i) {
  var st = "--i:" + i + ";left:" + d.x + "px;top:" + d.y + "px;transform:rotate(" + giro(d.rot) + "deg);z-index:" + (d.z || 1) + ";";
  var menu = '<button type="button" class="puntos chico" data-menu="' + d.id + '" aria-label="Opciones">' + icono("puntos", 14) + "</button>";
  if (d.t === "emoji") return '<div class="item emoji" data-id="' + d.id + '" data-k="deco" style="' + st + "font-size:" + (d.tam || 42) + 'px">' + esc(d.emoji) + "</div>";
  if (d.t === "titulo") return '<div class="item titulo" data-id="' + d.id + '" data-k="deco" style="' + st + "width:" + (d.w || 260) + 'px"><strong>' + esc(d.texto) + "</strong>" + (d.sub ? "<span>" + esc(d.sub) + "</span>" : "") + "</div>";
  if (d.t === "nota") return '<div class="item nota-l" data-id="' + d.id + '" data-k="deco" style="' + st + "width:" + (d.w || 150) + 'px"><div style="background:' + (d.tinte || "rgba(143,227,255,.28)") + '"><span>' + esc(d.texto) + "</span>" + menu + "</div></div>";
  if (d.t === "foto") return '<div class="item polaroid" data-id="' + d.id + '" data-k="deco" style="' + st + "width:" + (d.w || 150) + 'px"><div><div class="img" style="height:' + Math.round((d.w || 150) * 0.72) + 'px">' +
    (d.foto ? "<img" + fotoSrcAttr(d.foto) + ' alt="" draggable="false">' : '<span class="tiny">Toca ⋯ para poner tu foto</span>') + "</div><span>" + esc(d.texto || "") + "</span>" + menu + "</div></div>";
  return "";
}
function caminoTrazo(t) { return "M" + t.p.map(function (q) { return q[0] + " " + q[1]; }).join(" L"); }
function vistaLienzo() {
  var items = S.objetivos.filter(function (o) { return !o.logrado || o.repite; }).map(function (o) { return { o: o, z: o.lienzo.z || 1, alto: o.lienzo.y + (o.lienzo.w || 180) * 0.56 + 120 }; })
    .concat(S.lienzo.map(function (d) { return { d: d, z: d.z || 1, alto: d.y + (d.w || d.tam || 60) + 40 }; }));
  var alto = Math.max(window.innerHeight - 160, items.reduce(function (a, x) { return Math.max(a, x.alto); }, 0) + 260);
  var html = "";
  var anio = new Date().getFullYear(), mes = new Date().getMonth();
  if ((mes === 11 || mes === 0) && !ui.ritualVisto) {
    var y = mes === 11 ? anio + 1 : anio;
    html += '<button type="button" class="ritual" data-a="ritual:' + y + '"><span>✨</span><span><b>Tus objetivos de ' + y + "</b><small>Elige qué quieres conseguir este año. Sin obligación.</small></span>" + icono("adelante", 18) + "</button>";
  }
  html += '<div class="tablero' + (ui.herr === "dibujar" ? " dibujando" : "") + '" id="tablero" style="height:' + Math.round(alto) + 'px">' +
    '<svg class="trazos" id="trazos" width="100%" height="100%" aria-hidden="true">' + S.trazos.map(function (t) {
      return '<path d="' + caminoTrazo(t) + '" stroke="' + COLOR_OBJ[t.c || 0] + '"/>';
    }).join("") + "</svg>" +
    items.sort(function (a, b) { return a.z - b.z; }).map(function (x, i) { return x.o ? htmlCard(x.o, i) : htmlDeco(x.d, i); }).join("") + "</div>";
  if (ui.editarTablero) html += barraHerramientas();
  var nl = S.objetivos.filter(function (o) { return o.logrado && !o.repite; }).length;
  if (nl) html += '<button type="button" class="btn ancho" data-a="subObj:cielo" style="margin-top:14px">' + icono("estrella", 18) + "Tu cielo · " + nl + (nl === 1 ? " logro" : " logros") + "</button>";
  return html;
}
function barraHerramientas() {
  var h = ui.herr, b = function (id, ic, n) { return '<button type="button" class="herr ' + (h === id ? "on" : "") + '" data-a="herr:' + id + '" aria-label="' + n + '" aria-pressed="' + (h === id) + '">' + ic + "</button>"; };
  var bandeja = "";
  if (h === "emoji") bandeja = bandejaEmojis();
  if (h === "dibujar") bandeja = '<div class="bandeja-colores">' + COLOR_OBJ.map(function (c, i) {
    return '<button type="button" data-a="colorTrazo:' + i + '" aria-label="Color ' + NOMBRE_COLOR[i] + '" style="background:' + c + ";box-shadow:" + (ui.colorTrazo === i ? "0 0 0 3px #04060a,0 0 0 5px " + c : "inset 0 1px 0 rgba(255,255,255,.4)") + '"></button>';
  }).join("") + '<span class="sep"></span><button type="button" class="textlink" data-a="deshacerTrazo">' + icono("deshacer", 16) + " Deshacer</button><span class=\"tiny\">Dibuja con el dedo</span></div>";
  return '<div class="herramientas">' + (bandeja ? '<div class="bandeja on">' + bandeja + "</div>" : "") +
    '<div class="barra-herr">' + b("mover", icono("mano", 20), "Mover") + b("emoji", '<span style="font-size:20px">😊</span>', "Emojis") + b("dibujar", icono("lapiz", 20), "Dibujar") +
    '<button type="button" class="herr" data-a="nuevaDeco:nota" aria-label="Nota">' + icono("texto", 20) + "</button>" +
    '<button type="button" class="herr" data-a="nuevaDeco:foto" aria-label="Foto">' + icono("foto", 20) + "</button>" +
    '<button type="button" class="herr" data-a="nuevoObj" aria-label="Nuevo objetivo">' + icono("objetivos", 20) + "</button></div></div>";
}
function bandejaEmojis() {
  var todos = listaEmojis(), q = normal(ui.busca.trim()), tecleados = sacarEmojis(ui.busca), lista, titulo;
  if (q && !tecleados.length) { lista = todos.filter(function (x) { return normal(x.k).split(" ").some(function (w) { return w.indexOf(q) === 0; }); }).map(function (x) { return x.e; }); titulo = lista.length + (lista.length === 1 ? " resultado" : " resultados"); }
  else if (ui.catEmoji === 0) { lista = recientesEmoji(); titulo = "Recientes"; }
  else { lista = todos.filter(function (x) { return x.cat === ui.catEmoji; }).map(function (x) { return x.e; }); titulo = EMOJI_CATS[ui.catEmoji][1]; }
  var nombre = function (e) { var f = todos.filter(function (x) { return x.e === e; })[0]; return f ? f.k.split(" ")[0] : e; };
  return '<div class="busca-emoji"><input id="buscaEmoji" type="search" placeholder="Busca: mar, viaje, casa… o teclea emojis" value="' + esc(ui.busca) + '" autocomplete="off" enterkeyhint="done">' +
    (tecleados.length ? '<button type="button" class="btn mini prim" data-a="pegarTecleados">Pegar ' + esc(tecleados.slice(0, 3).join("")) + "</button>" : "") + "</div>" +
    ((!q || tecleados.length) ? '<div class="cats-emoji">' + EMOJI_CATS.map(function (c, i) { return '<button type="button" class="' + (ui.catEmoji === i ? "on" : "") + '" data-a="catEmoji:' + i + '" aria-label="' + c[1] + '">' + c[0] + "</button>"; }).join("") + "</div>" : "") +
    '<div class="tiny" style="margin:6px 4px">' + esc(titulo) + "</div>" +
    (lista.length ? '<div class="rejilla-emoji">' + lista.map(function (e) { return '<button type="button" data-a="pegarEmoji:' + e + '" aria-label="' + esc(nombre(e)) + '">' + e + "</button>"; }).join("") + "</div>" :
      '<p class="tiny" style="padding:8px 4px">Nada con «' + esc(ui.busca) + '». Prueba otra palabra o escríbelo con el teclado de emojis del móvil.</p>');
}
function refrescarBandeja() {
  var b = $(".herramientas .bandeja"); if (!b) return;
  var foco = document.activeElement && document.activeElement.id === "buscaEmoji", pos = foco ? document.activeElement.selectionStart : 0;
  b.innerHTML = bandejaEmojis();
  enlazarBusca();
  if (foco) { var i = $("#buscaEmoji"); i.focus(); try { i.setSelectionRange(pos, pos); } catch (e) {} }
}
function enlazarBusca() {
  var i = $("#buscaEmoji"); if (!i) return;
  i.oninput = function () { ui.busca = i.value; refrescarBandeja(); };
  i.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); var t = sacarEmojis(ui.busca); if (t.length) pegarEmojis(t); else i.blur(); } };
}
function siguienteZ() { return S.objetivos.concat(S.lienzo).reduce(function (a, x) { return Math.max(a, (x.lienzo ? x.lienzo.z : x.z) || 0); }, 0) + 1; }
function sitioLibre() { var y = desplazador().scrollTop + 120 + Math.round(Math.random() * 160); return { x: 40 + Math.round(Math.random() * Math.max(40, Math.min(window.innerWidth, 430) - 220)), y: Math.max(20, y - 200) }; }
function pegarEmojis(es) {
  es.forEach(function (e, k) { var s = sitioLibre(); S.lienzo.push({ id: uid("d"), t: "emoji", emoji: e, tam: 42, x: s.x + k * 14, y: s.y + k * 10, rot: Math.round(Math.random() * 16 - 8), z: siguienteZ() }); usarEmoji(e); });
  ui.busca = ""; ui.herr = "mover"; guardar(); pintar();
}

/* Arrastrar, tocar y dibujar. Se mueve el elemento sin repintar; al soltar se guarda. */
var ESPERA_COGER = 300; /* ms con el dedo quieto para coger un objetivo del lienzo */
function montarLienzo() {
  var tab = $("#tablero"); if (!tab) return;
  enlazarBusca();
  var drag = null, trazo = null;
  var pos = function (e) { var r = tab.getBoundingClientRect(); return [Math.round(e.clientX - r.left), Math.round(e.clientY - r.top)]; };
  var datoDe = function (el) { return el.dataset.k === "obj" ? porId(S.objetivos, el.dataset.id) : porId(S.lienzo, el.dataset.id); };
  tab.onpointerdown = function (e) {
    if (e.button > 0) return;
    if (ui.herr === "dibujar") {
      var p = pos(e); trazo = { c: ui.colorTrazo, p: [p] };
      var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("stroke", COLOR_OBJ[trazo.c]); $("#trazos").appendChild(path); trazo.el = path;
      tab.setPointerCapture(e.pointerId); e.preventDefault(); return;
    }
    if (e.target.closest(".puntos")) return;
    var it = e.target.closest(".item"); if (!it) return;
    var d = datoDe(it); if (!d) return;
    var L = it.dataset.k === "obj" ? d.lienzo : d, p0 = pos(e);
    /* Con el dedo hay que mantenerlo un momento para cogerlo: así, deslizar para bajar la pantalla nunca
       mueve un objetivo por error. Con ratón se arrastra al momento. */
    var tactil = e.pointerType !== "mouse", edita = !!ui.editarTablero;
    drag = { el: it, d: d, L: L, sx: p0[0], sy: p0[1], ox: L.x, oy: L.y, movido: false, id: e.pointerId, cogido: !tactil && edita, t0: Date.now() };
    if (tactil && edita) {
      drag.timer = setTimeout(function () {
        if (!drag || drag.el !== it) return;
        drag.cogido = true; it.classList.add("cogido", "levantado");
        try { tab.setPointerCapture(drag.id); } catch (x) {}
      }, ESPERA_COGER);
    } else if (edita) it.classList.add("cogido");
  };
  /* Si el dedo se mueve antes de tiempo, es que quiere desplazar la pantalla: se suelta sin hacer nada. */
  var cancelarEspera = function () { if (drag && !drag.cogido) { clearTimeout(drag.timer); drag.desplaza = true; } };
  tab.onpointermove = function (e) {
    if (trazo) { var p = pos(e), u = trazo.p[trazo.p.length - 1]; if (Math.abs(p[0] - u[0]) + Math.abs(p[1] - u[1]) < 3) return; trazo.p.push(p); trazo.el.setAttribute("d", caminoTrazo(trazo)); return; }
    if (!drag || e.pointerId !== drag.id) return;
    var q = pos(e), dx = q[0] - drag.sx, dy = q[1] - drag.sy;
    if (!drag.cogido) { if (Math.abs(dx) + Math.abs(dy) > 8) cancelarEspera(); return; }
    if (!drag.movido && Math.abs(dx) + Math.abs(dy) > 6) { drag.movido = true; try { tab.setPointerCapture(e.pointerId); } catch (x) {} }
    if (drag.movido) { e.preventDefault(); drag.el.style.left = Math.max(-40, drag.ox + dx) + "px"; drag.el.style.top = Math.max(0, drag.oy + dy) + "px"; }
  };
  /* Una vez cogido, la pantalla no se desplaza: el dedo mueve el objetivo. */
  tab.addEventListener("touchmove", function (e) { if (drag && drag.cogido && e.cancelable) e.preventDefault(); }, { passive: false });
  var soltar = function () {
    if (trazo) { if (trazo.p.length > 1) { S.trazos.push({ c: trazo.c, p: trazo.p }); guardar(); } else trazo.el.remove(); trazo = null; return; }
    if (!drag) return;
    var d = drag; drag = null; clearTimeout(d.timer); d.el.classList.remove("cogido", "levantado");
    if (d.movido) { d.L.x = parseInt(d.el.style.left, 10); d.L.y = parseInt(d.el.style.top, 10); d.L.z = siguienteZ(); d.el.style.zIndex = d.L.z; guardar(); return; }
    if (d.desplaza || (d.cogido && Date.now() - d.t0 >= ESPERA_COGER)) return; /* desplazó la pantalla, o lo cogió y lo dejó donde estaba */
    if (d.el.dataset.k === "obj") hojaDetalleObjetivo(d.d.id); else hojaEditarItem(d.d.id);
  };
  tab.onpointerup = soltar; tab.onpointercancel = function () { if (drag) { clearTimeout(drag.timer); drag.el.style.left = drag.ox + "px"; drag.el.style.top = drag.oy + "px"; drag.el.classList.remove("cogido", "levantado"); drag = null; } if (trazo) { trazo.el.remove(); trazo = null; } };
  tab.onclick = function (e) { var m = e.target.closest("[data-menu]"); if (m) { e.stopPropagation(); hojaEditarItem(m.dataset.menu); } };
}

/* ⋯ : tamaño, giro, al frente, abrir y quitar. Los cambios se ven al momento sobre el lienzo. */
var RANGOS = { card: [140, 340, "w", [["S", 150], ["M", 200], ["L", 260], ["XL", 330]]], foto: [100, 260, "w", [["S", 110], ["M", 150], ["L", 200], ["XL", 250]]],
  nota: [80, 240, "w", [["S", 92], ["M", 140], ["L", 190], ["XL", 236]]], emoji: [24, 96, "tam", [["S", 30], ["M", 42], ["L", 62], ["XL", 88]]], titulo: [140, 340, "w", [["M", 220], ["L", 300]]] };
function hojaEditarItem(id) {
  var o = porId(S.objetivos, id), d = o ? o.lienzo : porId(S.lienzo, id); if (!d) return;
  var t = o ? "card" : d.t, R = RANGOS[t], campoT = R[2], val = d[campoT] || R[3][1][1];
  var nombre = o ? o.titulo : { emoji: "Emoji", nota: "Nota", foto: "Foto", titulo: "Título" }[t];
  var cerca = function (v) { return R[3].reduce(function (a, z) { return Math.abs(z[1] - v) < Math.abs(a[1] - v) ? z : a; }, R[3][0])[0]; };
  var cuerpo = (t === "nota" || t === "titulo" ? campo(t === "nota" ? "Texto" : "Título", '<textarea name="texto" rows="2">' + esc(d.texto || "") + "</textarea>") : "") +
    (t === "foto" ? campo("Pie de foto", texto("texto", d.texto, "Raja Ampat")) + '<div class="botonera" style="margin:0 0 14px"><button type="button" class="btn" data-h="foto">' + icono("foto", 18) + (d.foto ? "Cambiar foto" : "Poner foto") + "</button></div>" : "") +
    (t === "nota" ? campo("Color", '<div class="selector" data-nombre="tinte" data-valor="' + esc(d.tinte || "") + '">' + COLOR_OBJ.map(function (c) { var v = rgba(c, 0.28); return '<button type="button" data-h="tinte:' + v + '" style="width:40px;height:40px;border-radius:20px;background:' + v + ";box-shadow:" + (d.tinte === v ? "0 0 0 2px #fff" : "none") + '" aria-label="Color"></button>'; }).join("") + "</div>") : "") +
    '<div class="k">Tamaño</div><div class="presets" id="presets">' + R[3].map(function (z) { return '<button type="button" data-h="tam:' + z[1] + '" class="' + (z[0] === cerca(val) ? "on" : "") + '">' + z[0] + "</button>"; }).join("") + "</div>" +
    '<input type="range" name="tam" min="' + R[0] + '" max="' + R[1] + '" value="' + val + '" aria-label="Tamaño">' +
    '<div class="k" style="margin-top:16px">Rotación <span class="num" id="rotTxt">' + rotTxt(d.rot || 0) + "</span></div>" +
    '<div class="giro"><button type="button" class="icobtn" data-h="rot:-5" aria-label="Girar a la izquierda">↺</button><input type="range" name="rot" min="-5" max="5" value="' + giro(d.rot) + '" aria-label="Rotación"><button type="button" class="icobtn" data-h="rot:5" aria-label="Girar a la derecha">↻</button><button type="button" class="chip" data-h="recto">Recto</button></div>' +
    '<div class="acciones-item">' + (o ? '<button type="button" class="btn" data-h="abrir">' + icono("ojo", 18) + "Abrir</button>" : "") +
    '<button type="button" class="btn" data-h="frente">' + icono("subir", 18) + "Al frente</button>" +
    '<button type="button" class="btn peligro" data-h="quitar">' + icono("borrar", 18) + (o ? "Borrar" : "Quitar") + "</button></div>";
  var el = function () { return $('#tablero .item[data-id="' + id + '"]'); };
  var aplicar = function () {
    var e = el(); if (!e) return;
    d.rot = giro(d.rot); e.style.transform = "rotate(" + d.rot + "deg)";
    if (t === "emoji") e.style.fontSize = d.tam + "px";
    else { e.style.width = d.w + "px"; if (t === "card") { e.outerHTML = htmlCard(o, 0); } if (t === "foto") { var im = e.querySelector(".img"); if (im) im.style.height = Math.round(d.w * 0.72) + "px"; } }
    var rt = $("#rotTxt"); if (rt) rt.textContent = rotTxt(d.rot || 0);
    var ps = $("#presets"); if (ps) ps.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.textContent === cerca(d[campoT])); });
  };
  abrirHoja(nombre, cuerpo, {
    alCambiar: function (e) {
      var n = e.target.name;
      if (n === "tam") { d[campoT] = Number(e.target.value); aplicar(); }
      if (n === "rot") { d.rot = Number(e.target.value); aplicar(); }
      if (n === "texto") { d.texto = e.target.value; var e2 = el(); if (e2) { var s2 = e2.querySelector("span, strong"); if (s2) s2.textContent = d.texto; } }
      guardarPronto();
    },
    alAccion: function (a, b, form) {
      if (a.indexOf("tam:") === 0) { d[campoT] = Number(a.slice(4)); form.tam.value = d[campoT]; aplicar(); guardarPronto(); }
      if (a.indexOf("rot:") === 0) { d.rot = Math.max(-20, Math.min(20, (d.rot || 0) + Number(a.slice(4)))); form.rot.value = d.rot; aplicar(); guardarPronto(); }
      if (a === "recto") { d.rot = 0; form.rot.value = 0; aplicar(); guardarPronto(); }
      if (a.indexOf("tinte:") === 0) { d.tinte = a.slice(6); guardar(); pintar(); hojaEditarItem(id); }
      if (a === "foto") elegirFotos(function (ids) { if (ids[0]) { d.foto = ids[0]; guardar(); pintar(); cerrarHoja(); } });
      if (a === "frente") { d.z = siguienteZ(); guardar(); cerrarHoja(); pintar(); }
      if (a === "abrir") { cerrarHoja(); setTimeout(function () { hojaDetalleObjetivo(id); }, 280); }
      if (a === "quitar") {
        cerrarHoja();
        if (o) cambiar(function () { S.objetivos = S.objetivos.filter(function (x) { return x.id !== id; }); S.ideas.forEach(function (i) { if (i.objetivoId === id) i.objetivoId = null; }); }, "Objetivo borrado");
        else cambiar(function () { S.lienzo = S.lienzo.filter(function (x) { return x.id !== id; }); }, "Quitado del lienzo");
      }
    }
  });
}
function rotTxt(r) { return (r > 0 ? "+" : r < 0 ? "−" : "") + Math.abs(r) + "°"; }
var _gT = null;
function guardarPronto() { clearTimeout(_gT); _gT = setTimeout(guardar, 400); }

/* ---------- Detalle de un objetivo ---------- */

function hojaDetalleObjetivo(id) {
  var o = porId(S.objetivos, id); if (!o) return;
  var t = textosObjetivo(o), c = colorObj(o), foto = (o.fotos || [])[0], p = t.p;
  var cuerpo = (foto ? '<div class="portada"><img' + fotoSrcAttr(foto, "full") + ' alt="" style="object-position:' + (o.fp || "50% 50%") + '"><span class="emoji-portada">' + esc(o.emoji || "🎯") + "</span></div>" : "") +
    '<div class="det-cab">' + anilloObj(t.pct, c, 76) + '<div><div class="k">' + (o.clase === "vida" ? "Objetivo de vida" : "Objetivo de dinero") + (o.repite ? " · se repite" : "") + "</div>" +
    '<div class="det-sub">' + esc(t.sub) + "</div>" + etiquetasObj(o) + (o.pausa ? '<span class="etiqueta neutra">En pausa</span>' : "") + (t.estado && !o.logrado ? ' <span class="etiqueta estado-' + t.estado.replace(" ", "-") + '">' + t.estado + "</span>" : "") + "</div></div>";
  if (o.clase === "dinero") {
    cuerpo += '<div class="panel pad"><div class="barra-l"><span class="num"><b>' + esc(t.lleva) + '</b></span><span class="num t2">' + esc(t.meta) + '</span></div><span class="barra"><i style="width:' + t.pct + "%;background:" + c + '"></i></span>' +
      '<p class="ritmo" style="color:' + c + '">' + icono("subir", 14) + esc(t.ritmo) + "</p>" +
      (usoObjetivo(o) === "manual" ? '<p class="tiny">Cuenta ' + esc(fuenteTexto(o)) + ". No suma en tu patrimonio: lo actualizas tú.</p>" + '<button type="button" class="btn ancho" data-h="llevo" style="margin-top:8px">' + icono("editar", 18) + "Actualizar lo que llevo</button></div>" :
      '<p class="tiny">Cuenta ' + (o.cuenta === "aportado" ? "lo aportado" : "lo que vale") + " en " + esc(fuenteTexto(o)) + (o.repite ? ": el dinero que pasa a inversiones en el periodo." : ". Avanza solo con cada foto.") + "</p>" +
      (!o.repite && hudFuenteObjetivo(o) && S.cortes.length > 1 ? '<div class="det-hud">' + hudBoton("obj:" + o.id, "este objetivo en el gráfico") + "</div>" : "") + "</div>");
    avisosApartados(S).forEach(function (av) {
      if (av.conflicto && av.objetivo.id === o.id) cuerpo += '<div class="nota aviso">' + icono("aviso", 16) + " " + esc(av.pos.name) + " ya es entera para " + esc(av.de.titulo) + ". Este objetivo no cuenta nada de ella: edítalo y aparta una parte.</div>";
      else if (!av.conflicto && av.objetivos.indexOf(o.id) >= 0) cuerpo += '<div class="nota aviso">' + icono("aviso", 16) + " Has apartado " + eur(av.importes) + " pero " + esc(av.pos.name) + " tiene " + eur(av.val) + ". Tus objetivos cuentan la parte proporcional.</div>";
    });
    if (!o.logrado && !o.repite && p.falta > 0) {
      var opciones = [6, 12, 24].map(function (m) { return '<div><span class="k">' + m + ' meses</span><b class="num">' + eur(Math.ceil(p.falta / m)) + "</b><small>al mes</small></div>"; }).join("");
      cuerpo += bloque("¿Cuánto me falta?", '<div class="partes tres">' + opciones + "</div>");
    }
  } else if (o.repite) {
    var hecho = o.periodos && o.periodos[p.clave];
    cuerpo += '<button type="button" class="btn ancho ' + (hecho ? "" : "prim") + '" data-h="marcarPeriodo">' + icono("check", 18) + (hecho ? "Hecho " + periodoTexto(o.repite).toLowerCase() + " · deshacer" : "Lo he hecho " + periodoTexto(o.repite).toLowerCase()) + "</button>" +
      (rachaVida(o) > 1 ? '<p class="tiny" style="text-align:center">🔥 ' + rachaVida(o) + " seguidos</p>" : "");
  } else {
    cuerpo += bloque("Pasos", '<div class="panel lista">' + (o.pasos || []).map(function (s, k) {
      return '<button type="button" class="paso-obj' + (s.hecho ? " hecho" : "") + '" data-h="paso:' + k + '"><span class="caja">' + (s.hecho ? icono("check", 16) : "") + "</span><span>" + esc(s.t) + "</span>" + (s.fecha ? '<small class="num">' + fechaCorta(s.fecha) + "</small>" : "") + "</button>";
    }).join("") + '<div class="nuevo-paso"><input name="nuevoPaso" placeholder="Añadir un paso" enterkeyhint="done"><button type="button" class="icobtn" data-h="addPaso" aria-label="Añadir paso">' + icono("mas", 18) + "</button></div></div>");
  }
  if (p.estado === "vencido") cuerpo += '<div class="nota vencido-nota"><b>La fecha era ' + mesAnioL(p.limite) + ".</b> No pasa nada: decide qué hacer con él." +
    '<div class="botones" style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn prim" data-h="alargar">6 meses más</button><button type="button" class="btn" data-h="editar">Cambiar</button><button type="button" class="btn" data-h="pausa">Pausar</button></div></div>';
  if (o.porque) cuerpo += bloque("Por qué", '<p class="porque grande">«' + esc(o.porque) + "»</p>");
  cuerpo += bloque("Bitácora", '<div class="panel lista">' + '<div class="nuevo-paso"><input name="nuevaBit" placeholder="Apunta cómo va: «miré vuelos, 1.100 €»" enterkeyhint="done"><button type="button" class="icobtn" data-h="addBit" aria-label="Apuntar">' + icono("mas", 18) + "</button></div>" +
    (o.bitacora || []).map(function (b, k) { return '<div class="bit"><b class="num">' + fechaCorta(b.f) + "</b><span>" + esc(b.t) + '</span><button type="button" class="icobtn mini" data-h="borraBit:' + k + '" aria-label="Borrar nota">' + icono("cerrar", 14) + "</button></div>"; }).join("") + "</div>");
  if (o.logrado && !o.repite) cuerpo += '<div class="nota">🌟 Logrado el ' + fecha(o.logrado.fecha) + (o.clase === "dinero" ? " con " + eur(o.logrado.valor) : "") + ". Logrado se queda logrado: si después el mercado baja, el logro no se borra.</div>";
  cuerpo += '<div class="acciones-item"><button type="button" class="btn" data-h="editar">' + icono("editar", 18) + "Editar</button>" +
    (o.logrado && !o.repite ? '<button type="button" class="btn" data-h="reabrir">Reabrir</button>' : '<button type="button" class="btn" data-h="pausa">' + (o.pausa ? "Reanudar" : "Pausar") + "</button>") +
    (o.clase === "vida" && !o.repite && !o.logrado ? '<button type="button" class="btn prim hap-exito" data-h="lograr">' + icono("estrella", 18) + "Logrado</button>" : "") + "</div>";
  abrirHoja((o.emoji ? o.emoji + " " : "") + o.titulo, cuerpo, {
    alAccion: function (a, b, form) {
      if (a === "editar") return hojaFormObjetivo(o);
      if (a === "llevo") return abrirHoja("¿Cuánto llevas?", campo("Lo que llevas ahora", importe("llevo", llevaManual(o), "640"), "Se guarda con la fecha de hoy en la bitácora") + botonera("Guardar"), {
        volver: true, foco: '[name="llevo"]',
        alAccion: function (a2) { if (a2 === "__volver") hojaDetalleObjetivo(id); },
        alEnviar: function (v2) {
          var nuevoV = Math.max(0, aCent(v2.llevo || "0"));
          cambiar(function () { o.fuente.manual = (o.fuente.manual || []).concat([{ fecha: hoyISO(), importe: nuevoV, nota: "" }]); o.bitacora = o.bitacora || []; o.bitacora.unshift({ f: hoyISO(), t: "Llevo " + eur(nuevoV) }); }, "Actualizado");
          var nuevos = revisarLogros(S); if (nuevos.length) { guardar(); return celebrarLogro(nuevos[0]); }
          hojaDetalleObjetivo(id);
        } });
      if (a === "alargar") { var d6 = fechaDe(sumarMeses(hoyISO(), 6)), nf = hoyISO(new Date(d6.getFullYear(), d6.getMonth() + 1, 0)); /* fin de mes, dentro de 6 meses */
        cambiar(function () { o.fecha = nf; o.plazo = "largo"; }, "Nueva fecha: " + mesAnioL(nf)); return hojaDetalleObjetivo(id); }
      if (a === "pausa") { cambiar(function () { o.pausa = !o.pausa; }, o.pausa ? "En pausa" : "Reanudado"); return hojaDetalleObjetivo(id); }
      if (a === "reabrir") { cambiar(function () { delete o.logrado; }, "Objetivo reabierto"); return hojaDetalleObjetivo(id); }
      if (a === "lograr") { cerrarHoja(); return celebrarLogro(o, function () { o.logrado = { fecha: hoyISO(), valor: 0 }; }); }
      if (a === "marcarPeriodo") { o.periodos = o.periodos || {}; if (o.periodos[p.clave]) delete o.periodos[p.clave]; else o.periodos[p.clave] = hoyISO(); guardar(); pintar(); return hojaDetalleObjetivo(id); }
      if (a.indexOf("paso:") === 0) {
        var s = o.pasos[+a.slice(5)]; s.hecho = !s.hecho; s.fecha = s.hecho ? hoyISO() : null; guardar(); pintar();
        if (o.pasos.length && o.pasos.every(function (x) { return x.hecho; }) && !o.logrado) { cerrarHoja(); return celebrarLogro(o, function () { o.logrado = { fecha: hoyISO(), valor: 0 }; }); }
        return hojaDetalleObjetivo(id);
      }
      if (a === "addPaso") { var v = form.nuevoPaso.value.trim(); if (!v) return; o.pasos.push({ id: uid("p"), t: v, hecho: false }); guardar(); pintar(); return hojaDetalleObjetivo(id); }
      if (a === "addBit") { var w = form.nuevaBit.value.trim(); if (!w) return; o.bitacora.unshift({ f: hoyISO(), t: w }); guardar(); pintar(); return hojaDetalleObjetivo(id); }
      if (a.indexOf("borraBit:") === 0) { o.bitacora.splice(+a.slice(9), 1); guardar(); return hojaDetalleObjetivo(id); }
    },
    alEnviar: function (v, form) {
      if (document.activeElement === form.nuevoPaso) return hojaActual.alAccion("addPaso", null, form);
      if (document.activeElement === form.nuevaBit) return hojaActual.alAccion("addBit", null, form);
    }
  });
}

/* ---------- Crear y editar ---------- */

var EMOJIS_RAPIDOS = ["🎯", "✈️", "🏡", "🛟", "🚗", "🎓", "💍", "👶", "⛵", "🤿", "🏃", "📚", "💰", "🚀", "🌍", "🎸"];
function hojaFormObjetivo(o, borrador) {
  var nuevo = !o;
  var d = borrador || (o ? clone(o) : { clase: "dinero", titulo: "", emoji: "🎯", meta: null, cuenta: "valor", fuente: { tipo: "total", ids: [] }, plazo: "sin", fecha: null, repite: null, porque: "", pasos: [], color: 0, fotos: [] });
  if (!d.fuente) d.fuente = { tipo: "total", ids: [] };
  var listaFuente = { tipo: S.tipos, familia: S.familias, proveedor: S.proveedores, posiciones: S.posiciones.filter(function (p) { return p.active || p.candidata; }) }[d.fuente.tipo] || [];
  var cuerpo = selector("clase", [{ v: "dinero", t: "💶 De dinero" }, { v: "vida", t: "🌱 De vida" }], d.clase) +
    '<p class="tiny" style="margin:-4px 2px 14px">' + (d.clase === "dinero" ? "Avanza solo con tu patrimonio: no tienes que apuntar nada." : "Avanza con los pasos que marques, o cada vez que lo hagas.") + "</p>" +
    '<div class="fila-emoji">' + campo("Emoji", '<input name="emoji" class="emoji-in" value="' + esc(d.emoji || "") + '" maxlength="8" aria-label="Emoji">') + campo("Qué quieres conseguir", texto("titulo", d.titulo, d.clase === "dinero" ? "Viaje a Japón" : "Sacarme el título de patrón")) + "</div>" +
    '<div class="emojis-rapidos">' + EMOJIS_RAPIDOS.map(function (e) { return '<button type="button" data-h="emo:' + e + '">' + e + "</button>"; }).join("") + "</div>";
  if (d.clase === "dinero") {
    var ft = d.fuente.tipo, fsel = ft === "familia" || ft === "tipo" || ft === "proveedor" ? "grupo" : ft;
    var FUENTES = [{ v: "total", t: "Todo mi patrimonio" }, { v: "grupo", t: "Familia, tipo o proveedor" }, { v: "posiciones", t: "Posiciones enteras" }];
    if (!d.repite) FUENTES.push({ v: "apartados", t: "Una parte de una posición" }, { v: "manual", t: "Lo llevo a mano" });
    var marca = function (x) { return esc(x.nombre || x.name) + (x.practica ? " · práctica" : ""); };
    cuerpo += campo("Meta", importe("meta", d.meta, "5.000"), d.repite ? "Cada periodo: lo que quieres invertir" : "La cifra a la que quieres llegar") +
      campo("¿De dónde sale?", selector("fuenteSel", FUENTES, fsel));
    if (fsel === "grupo") cuerpo += selector("fuenteTipo", [{ v: "familia", t: "Familias" }, { v: "tipo", t: "Tipos" }, { v: "proveedor", t: "Proveedores" }], ft);
    if (fsel === "grupo" || fsel === "posiciones") cuerpo += '<div class="multi">' + (listaFuente.length ? listaFuente.map(function (x) {
        var on = (d.fuente.ids || []).indexOf(x.id) >= 0;
        return '<button type="button" class="chip ' + (on ? "on" : "") + '" data-h="fid:' + x.id + '">' + marca(x) + "</button>";
      }).join("") : '<span class="tiny">Aún no tienes ninguna. Créalas en Ajustes.</span>') + "</div>";
    if (fsel === "apartados") {
      var pt = (d.fuente.partes || [])[0] || {}, posAp = S.posiciones.filter(function (x) { return x.active || x.id === pt.posId; });
      var pAp = porId(S.posiciones, pt.posId) || posAp[0], li = pAp ? libreParaApartar(S, pAp.id, o && o.id) : null;
      var modo = pt.modo || (pAp && esParado(S, pAp) ? "importe" : "porcentaje");
      cuerpo += campo("Posición", '<select name="apPos">' + posAp.map(function (x) { return '<option value="' + x.id + '"' + (pAp && x.id === pAp.id ? " selected" : "") + ">" + marca(x) + "</option>"; }).join("") + "</select>") +
        selector("apModo", [{ v: "importe", t: "En euros" }, { v: "porcentaje", t: "En %" }], modo) +
        campo(modo === "porcentaje" ? "Qué parte" : "Cuánto apartas", modo === "porcentaje" ? numero("apValor", pt.modo === "porcentaje" ? pt.valor : null, "20") : importe("apValor", pt.modo !== "porcentaje" ? pt.valor : null, "3.000"),
          li ? "Libres: " + eur(li.libre) + " de " + eur(li.val) + (modo === "porcentaje" ? ". En % sube y baja con el mercado" : ". En euros se queda fijo") : "");
    }
    if (fsel === "manual") cuerpo += campo("Lo que llevas ahora", importe("llevo", d._llevo != null ? d._llevo : llevaManual(d), "640"), "Efectivo, lo que te guarda alguien, lo que te deben. No cuenta en tu patrimonio");
    cuerpo += d.repite || fsel === "manual" ? "" : campo("Con", selector("cuenta", [{ v: "valor", t: "Lo que vale" }, { v: "aportado", t: "Lo aportado" }], d.cuenta));
  } else if (!d.repite) {
    cuerpo += campo("Pasos (uno por línea)", '<textarea name="pasos" rows="4" placeholder="Matrícula&#10;Módulo de seguridad&#10;Examen teórico">' + esc((d.pasos || []).map(function (p) { return p.t; }).join("\n")) + "</textarea>", "Opcional. Al marcar el último, se celebra el logro.");
  }
  cuerpo += campo("¿Para cuándo?", selector("plazo", PLAZOS.map(function (p) { return { v: p[0], t: p[1] }; }), d.plazo || "sin"), "Sin plazo también vale. Ponle fecha solo si te ayuda.") +
    (d.plazo === "largo" || d.fecha ? campo("Fecha (opcional)", '<input name="fecha" type="date" value="' + esc(d.fecha || "") + '">') : "") +
    campo("¿Se repite?", selector("repite", REPITE.map(function (r) { return { v: r[0], t: r[1] }; }), d.repite || "")) +
    campo("Por qué lo quieres", '<textarea name="porque" rows="2" placeholder="Ver los cerezos con mamá antes de que cumpla 70.">' + esc(d.porque || "") + "</textarea>", "Lo verás cada vez que lo abras") +
    campo("Color", '<div class="selector" data-nombre="color" data-valor="' + (d.color || 0) + '">' + COLOR_OBJ.map(function (c, i) { return '<button type="button" data-h="sel:color:' + i + '" class="' + ((d.color || 0) === i ? "on" : "") + '" style="width:40px;height:40px;border-radius:20px;padding:0;background:' + c + '" aria-label="' + NOMBRE_COLOR[i] + '"></button>'; }).join("") + "</div>") +
    campo("Foto", bloqueFotos(d.fotos) + '<div class="lugares-mini">' + LUGARES.map(function (l) { return '<button type="button" data-h="fotoLugar:' + l[0] + '" style="background-image:url(' + fotoLugar(l[0], franja()) + ')" aria-label="Usar ' + l[1] + '"></button>'; }).join("") + "</div>", "Una tuya o uno de los paisajes de la app") +
    botonera(nuevo ? "Crear objetivo" : "Guardar", nuevo ? null : '<button type="button" class="btn" data-h="__cerrar">Cancelar</button>');
  var leer = function (form) {
    var v = leerForm(form);
    d.clase = v.clase || d.clase; d.titulo = v.titulo || ""; d.emoji = sacarEmojis(v.emoji || "")[0] || (v.emoji || "").trim().slice(0, 2) || "🎯"; d.porque = v.porque || "";
    d.plazo = v.plazo || "sin"; d.repite = v.repite || null; d.color = Number(v.color || 0); d.fecha = v.fecha || (d.plazo === "largo" ? d.fecha : null) || null;
    if (form.meta) d.meta = Math.max(0, aCent(v.meta || "0"));
    if (v.fuenteSel) {
      if (v.fuenteSel === "grupo") d.fuente.tipo = /^(familia|tipo|proveedor)$/.test(v.fuenteTipo || d.fuente.tipo) ? (v.fuenteTipo || d.fuente.tipo) : "familia";
      else d.fuente.tipo = v.fuenteSel;
      if (d.fuente.tipo === "apartados") {
        var modoAp = v.apModo || "importe", posAp = v.apPos || ((d.fuente.partes || [])[0] || {}).posId;
        var resto = (d.fuente.partes || []).slice(1);
        d.fuente.partes = posAp ? [{ posId: posAp, modo: modoAp, valor: modoAp === "porcentaje" ? Math.min(100, Math.max(0, Math.round(parseNum(v.apValor) * 100) / 100)) : Math.max(0, aCent(v.apValor || "0")) }].concat(resto) : [];
        d.fuente.ids = [];
      }
      if (d.fuente.tipo === "manual") { d._llevo = Math.max(0, aCent(v.llevo || "0")); if (!Array.isArray(d.fuente.manual)) d.fuente.manual = []; }
    }
    if (v.cuenta) d.cuenta = v.cuenta;
    if (form.pasos) { var ant = d.pasos || []; d.pasos = v.pasos.split("\n").map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { var y = ant.filter(function (p) { return p.t === x; })[0]; return y || { id: uid("p"), t: x, hecho: false }; }); }
    return d;
  };
  abrirHoja(nuevo ? "Nuevo objetivo" : "Editar objetivo", cuerpo, {
    foco: nuevo ? '[name="titulo"]' : null,
    alCambiar: function (e, form) { if (e.target.name === "apPos") { leer(form); if (d.fuente.partes && d.fuente.partes[0]) { d.fuente.partes[0].valor = null; d.fuente.partes[0].modo = esParado(S, porId(S.posiciones, e.target.value)) ? "importe" : "porcentaje"; } hojaFormObjetivo(o, d); } },
    alAccion: function (a, b, form) {
      if (a.indexOf("sel:clase:") === 0 || a.indexOf("sel:fuenteTipo:") === 0 || a.indexOf("sel:fuenteSel:") === 0 || a.indexOf("sel:apModo:") === 0 || a.indexOf("sel:plazo:") === 0 || a.indexOf("sel:repite:") === 0) {
        var antesT = d.fuente.tipo; leer(form);
        if (a.indexOf("sel:fuenteTipo:") === 0 || (a.indexOf("sel:fuenteSel:") === 0 && antesT !== d.fuente.tipo)) d.fuente.ids = [];
        if (a.indexOf("sel:apModo:") === 0 && d.fuente.partes && d.fuente.partes[0]) d.fuente.partes[0].valor = null;
        if (d.repite && (d.fuente.tipo === "apartados" || d.fuente.tipo === "manual")) d.fuente = { tipo: "total", ids: [] };
        return hojaFormObjetivo(o, d);
      }
      if (a.indexOf("emo:") === 0) { form.emoji.value = a.slice(4); return; }
      if (a.indexOf("fid:") === 0) { var k = a.slice(4), ids = d.fuente.ids || (d.fuente.ids = []); var i = ids.indexOf(k); if (i >= 0) ids.splice(i, 1); else ids.push(k); b.classList.toggle("on"); return; }
      if (a === "foto+") return elegirFotos(function (ids) { leer(form); d.fotos = ids.concat(d.fotos || []).slice(0, 4); hojaFormObjetivo(o, d); });
      if (a.indexOf("fotox:") === 0) { leer(form); d.fotos = d.fotos.filter(function (f) { return f !== a.slice(6); }); return hojaFormObjetivo(o, d); }
      if (a.indexOf("fotoLugar:") === 0) { leer(form); d.fotos = ["lugar:" + a.slice(10) + "-" + FRANJA_FOTO[franja().id]].concat((d.fotos || []).filter(function (f) { return f.indexOf("lugar:") !== 0; })).slice(0, 4); return hojaFormObjetivo(o, d); }
    },
    alEnviar: function (v, form) {
      leer(form);
      if (!d.titulo.trim()) return avisarCampo("titulo", "Ponle un nombre");
      if (d.clase === "dinero" && !(d.meta > 0)) return avisarCampo("meta", "Pon la meta en euros");
      if (d.clase === "dinero") {
        var ftp = d.fuente.tipo;
        if (/^(familia|tipo|proveedor|posiciones)$/.test(ftp) && !(d.fuente.ids || []).length) return avisar("Elige de dónde sale");
        if (ftp === "posiciones") {
          var practicas = d.fuente.ids.map(function (id) { return esPractica(S, id); });
          if (practicas.some(Boolean) && !practicas.every(Boolean)) return avisar("No mezcles posiciones de práctica y reales en el mismo objetivo");
          if (!d.repite) for (var q = 0; q < d.fuente.ids.length; q++) {
            var dueno = duenoEntera(S, d.fuente.ids[q], o && o.id), px = porId(S.posiciones, d.fuente.ids[q]);
            if (dueno && px) return abrirHoja("Ya está entera para otro objetivo", '<p>' + esc(px.name) + " ya es entera para " + esc(tituloVisible(dueno.titulo)) + ". ¿Apartas una parte?</p>" +
              '<div class="botonera"><button type="button" class="btn" data-h="__cerrar">Cancelar</button><button type="button" class="btn prim" data-h="apartar">Apartar una parte</button></div>', {
              alAccion: function (a2) { if (a2 === "apartar") { d.fuente = { tipo: "apartados", ids: [], partes: [{ posId: px.id, modo: esParado(S, px) ? "importe" : "porcentaje", valor: null }] }; hojaFormObjetivo(o, d); } } });
          }
        }
        if (ftp === "apartados") {
          var pa = (d.fuente.partes || [])[0];
          if (!pa || !pa.posId || !(pa.valor > 0)) return avisar(pa && pa.modo === "porcentaje" ? "Escribe qué parte (%)" : "Escribe cuánto apartas");
          var lib = libreParaApartar(S, pa.posId, o && o.id), quiere = pa.modo === "porcentaje" ? Math.round(lib.val * pa.valor / 100) : pa.valor;
          if (quiere > lib.libre) {
            pa.valor = pa.modo === "porcentaje" ? (lib.val ? Math.floor(lib.libre / lib.val * 10000) / 100 : 0) : lib.libre;
            avisar("Solo quedan " + eur(lib.libre) + " libres"); return hojaFormObjetivo(o, d);
          }
        }
        if (ftp === "manual") {
          var antesLl = llevaManual(d);
          if (nuevo || d._llevo !== antesLl) d.fuente.manual = (d.fuente.manual || []).concat([{ fecha: hoyISO(), importe: d._llevo || 0, nota: "" }]);
        }
        delete d._llevo;
      }
      if (d.clase === "vida") { d.meta = 0; }
      cerrarHoja();
      if (nuevo) {
        var s = sitioLibre();
        d.id = uid("o"); d.creado = hoyISO(); d.bitacora = []; d.periodos = {};
        d.lienzo = { x: s.x, y: s.y, w: d.fotos && d.fotos.length ? 200 : 170, rot: Math.round(Math.random() * 6 - 3), z: siguienteZ() };
        ui.tab = "objetivos"; ui.subObj = "tablero";
        var idea = d._idea ? porId(S.ideas, d._idea) : null; delete d._idea;
        cambiar(function () { S.objetivos.push(d); if (idea) { idea.etapa = "objetivo"; idea.objetivoId = d.id; idea.tocada = hoyISO(); } }, idea ? "Tu idea ya es un objetivo" : "Objetivo creado");
      } else cambiar(function () { Object.assign(o, d); if (o.repite || o.clase === "vida") { if (o.logrado && o.repite) delete o.logrado; } }, "Objetivo guardado");
      var nuevos = revisarLogros(S); if (nuevos.length) { guardar(); celebrarLogro(nuevos[0]); }
    }
  });
}

/* ---------- Logro: un momento con motivo ---------- */

function celebrarLogro(o, antes) {
  if (antes) { antes(); guardar(); pintar(); }
  try { localStorage.setItem("m1m0ney2.logroDia", hoyISO()); } catch (e) {}
  vibrar("logro"); sonarMomento("logro");
  var reducir = S.settings.reducirMovimiento || matchMedia("(prefers-reduced-motion: reduce)").matches;
  var html = '<div class="logro"><div class="estrellas">' + (reducir ? "" : Array.from({ length: 18 }, function (_, i) { return '<i style="--a:' + (i * 20) + "deg;--d:" + (60 + (i % 3) * 30) + 'px"></i>'; }).join("")) + "</div>" +
    '<div class="logro-emoji">' + esc(o.emoji || "🌟") + '</div><div class="k">Objetivo logrado</div><h1>' + esc(tituloVisible(o.titulo)) + "</h1>" +
    (o.porque ? '<p class="porque grande">«' + esc(o.porque) + "»</p>" : "") +
    (o.logrado && o.clase === "dinero" ? '<p class="num" style="font-size:22px">' + eur(o.logrado.valor) + "</p>" : "") +
    (o.creado ? '<p class="tiny">Empezaste el ' + fecha(o.creado) + " · " + (function () { var m = Math.max(0, Math.round((fechaDe(hoyISO()) - fechaDe(o.creado.slice(0, 10))) / 2.63e9)); return m < 1 ? "menos de un mes" : m === 1 ? "1 mes" : m + " meses"; })() + "</p>" : "") +
    '<p class="tiny">Logrado se queda logrado. Lo verás como una estrella en tu cielo.</p>' +
    '<button class="btn prim ancho" data-f="cielo">Ver mi cielo</button><button class="btn ancho" data-f="salir" style="margin-top:10px">Seguir</button></div>';
  abrirFlujo(html, { alAccion: function (a) { cerrarFlujo(); if (a === "cielo") { ui.tab = "objetivos"; ui.subObj = "cielo"; } pintar(true); } });
}

/* ---------- Progreso y logros (pantalla 11) ---------- */

function vistaProgreso() {
  var logrados = S.objetivos.filter(function (o) { return o.logrado && !o.repite; }).sort(function (a, b) { return a.logrado.fecha < b.logrado.fecha ? 1 : -1; });
  var marcha = S.objetivos.filter(function (o) { return (!o.logrado || o.repite) && !o.pausa; });
  var pausa = S.objetivos.filter(function (o) { return o.pausa && !o.logrado; });
  var sel = porId(logrados, ui.estrella) || logrados[0];
  var hash = function (s, k) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i) + k) | 0; return Math.abs(h); };
  var estrellas = logrados.map(function (o) { return { o: o, x: 8 + hash(o.id, 1) % 84, y: 10 + hash(o.id, 7) % 70 }; });
  var lineas = estrellas.slice().sort(function (a, b) { return a.o.logrado.fecha < b.o.logrado.fecha ? -1 : 1; });
  var html = '<section class="cielo-logros panel">' +
    '<div class="k">Tu cielo</div><h3>' + (logrados.length ? logrados.length + (logrados.length === 1 ? " logro cumplido" : " logros cumplidos") : "Aún sin estrellas") + "</h3>" +
    '<p class="tiny">' + (logrados.length ? "Cada estrella es un objetivo logrado. Tócalas." : "Cuando logres tu primer objetivo, aparecerá aquí su estrella.") + "</p>" +
    '<div class="constelacion"><svg viewBox="0 0 100 90" preserveAspectRatio="none" aria-hidden="true">' +
    lineas.map(function (e, i) { return i ? '<line x1="' + lineas[i - 1].x + '" y1="' + lineas[i - 1].y + '" x2="' + e.x + '" y2="' + e.y + '"/>' : ""; }).join("") + "</svg>" +
    estrellas.map(function (e, i) { return '<button type="button" class="estrella' + (sel && sel.id === e.o.id ? " on" : "") + '" data-a="estrella:' + e.o.id + '" style="left:' + e.x + "%;top:" + (e.y / 90 * 100) + "%;--i:" + i + '" aria-label="' + esc(e.o.titulo) + '"><i></i></button>'; }).join("") +
    "</div>" + (sel ? '<div class="sel-estrella"><span class="emo">' + esc(sel.emoji || "🌟") + "</span><div><b>" + esc(tituloVisible(sel.titulo)) + '</b><small class="num">' + fecha(sel.logrado.fecha) + (sel.clase === "dinero" ? " · " + eur(sel.logrado.valor) : "") + "</small>" + (sel.porque ? '<small class="porque">«' + esc(sel.porque) + "»</small>" : "") + "</div></div>" : "") + "</section>";
  html += '<div class="figs tres"><div class="fig"><span class="v num">' + logrados.length + '</span><span class="s">cumplidos</span></div><div class="fig"><span class="v num">' + marcha.length + '</span><span class="s">en marcha</span></div><div class="fig"><span class="v num">' + pausa.length + '</span><span class="s">en pausa</span></div></div>';
  if (marcha.length) html += bloque("En marcha", '<div class="panel lista">' + marcha.map(filaObjetivo).join("") + "</div>");
  if (pausa.length) html += bloque("En pausa", '<div class="panel lista">' + pausa.map(filaObjetivo).join("") + "</div>");
  if (logrados.length) html += bloque("Cumplidos", '<div class="linea-tiempo">' + logrados.map(function (o) {
    return '<button type="button" class="hito" data-a="verObj:' + o.id + '"><span class="num f">' + mesAnio(o.logrado.fecha) + '</span><span class="emo">' + esc(o.emoji || "🌟") + "</span><span class=\"txt\"><b>" + esc(tituloVisible(o.titulo)) + "</b>" +
      (o.clase === "dinero" ? '<small class="num">' + eur(o.logrado.valor) + "</small>" : "") + (o.porque ? '<small class="porque">«' + esc(o.porque) + "»</small>" : "") + "</span></button>";
  }).join("") + "</div>");
  html += '<p class="tiny" style="text-align:center;margin-top:18px">Logrado se queda logrado: si después el mercado baja, el logro no se borra.</p>';
  html += '<button class="btn ancho" data-a="nuevoObj">' + icono("mas", 18) + "Nuevo objetivo</button>";
  return html;
}
/* Etiquetas de dónde sale el dinero: «a mano», «práctica», «apartado». */
function etiquetasObj(o) {
  if (o.clase === "vida") return "";
  var u = usoObjetivo(o), h = "";
  if (u === "manual") h += ' <span class="etiqueta amano">a mano</span>';
  if ((o.fuente || {}).tipo === "apartados") h += ' <span class="etiqueta apartado">apartado</span>';
  if (idsFuente(o).some(function (id) { return esPractica(S, id); })) h += ' <span class="etiqueta practica">práctica</span>';
  return h;
}
function filaObjetivo(o) {
  var t = textosObjetivo(o), c = colorObj(o);
  return '<button type="button" class="fila" data-a="verObj:' + o.id + '"><span class="emo-fila" style="background:' + rgba(c, 0.18) + '">' + esc(o.emoji || "🎯") + "</span>" +
    '<span class="txt"><strong>' + esc(tituloVisible(o.titulo)) + etiquetasObj(o) + (t.estado && t.estado !== "logrado" && t.estado !== "hecho" ? ' <span class="etiqueta estado-' + t.estado.replace(" ", "-") + '">' + t.estado + "</span>" : "") + "</strong><small>" + esc(t.sub) + "</small><small class=\"ritmo-f\" style=\"color:" + c + '">' + esc(t.ritmo) + "</small></span>" + anilloObj(t.pct, c, 40, "sin-anim") + "</button>";
}

/* Ritual de fin de año: los objetivos del año, sin obligación */
function hojaRitual(y) {
  var delAnio = S.objetivos.filter(function (o) { var l = fechaLimite(o); return o.plazo === "anio" || (l && l.slice(0, 4) === String(y)); });
  abrirHoja("Tus objetivos de " + y, '<p class="flujo-sub" style="margin-top:0">Un momento para elegir qué quieres que pase en ' + y + ". Pocos y claros funcionan mejor que muchos.</p>" +
    (delAnio.length ? '<div class="panel lista">' + delAnio.map(filaObjetivo).join("") + "</div>" : '<div class="nota">Aún no tienes ninguno para ' + y + ".</div>") +
    '<div class="botonera"><button type="button" class="btn" data-h="luego">Ahora no</button><button type="button" class="btn prim" data-h="nuevo">' + icono("mas", 18) + "Añadir uno</button></div>", {
    alAccion: function (a) {
      if (a === "luego") { ui.ritualVisto = true; cerrarHoja(); pintar(); }
      if (a === "nuevo") hojaFormObjetivo(null, { clase: "dinero", titulo: "", emoji: "✨", meta: null, cuenta: "valor", fuente: { tipo: "total", ids: [] }, plazo: "anio", fecha: y + "-12-31", repite: null, porque: "", pasos: [], color: 1, fotos: [] });
    }
  });
}

Object.assign(ACC_EXTRA, {
  subObj: function (x) { ui.subObj = x; if (x === "lista" || x === "tablero") { S.settings.vistaObj = x; guardar(); } if (x !== "tablero") { ui.editarTablero = false; ui.herr = "mover"; } pintar(true); desplazador().scrollTop = 0; },
  editarTablero: function () { ui.editarTablero = !ui.editarTablero; ui.herr = "mover"; pintar(); },
  herr: function (x) { ui.herr = ui.herr === x && x !== "mover" ? "mover" : x; pintar(); if (x === "emoji" && ui.herr === "emoji") setTimeout(function () { var i = $("#buscaEmoji"); if (i && matchMedia("(pointer:fine)").matches) i.focus(); }, 50); },
  colorTrazo: function (x) { ui.colorTrazo = +x; pintar(); },
  deshacerTrazo: function () { if (S.trazos.length) { S.trazos.pop(); guardar(); pintar(); } },
  catEmoji: function (x) { ui.catEmoji = +x; ui.busca = ""; refrescarBandeja(); },
  pegarEmoji: function (e) { pegarEmojis([e]); },
  pegarTecleados: function () { pegarEmojis(sacarEmojis(ui.busca)); },
  nuevaDeco: function (t) {
    var s = sitioLibre();
    var d = t === "nota" ? { t: "nota", w: 150, texto: "Escribe aquí tu idea", tinte: rgba(COLOR_OBJ[0], 0.28) } : { t: "foto", w: 150, texto: "" };
    d.id = uid("d"); d.x = s.x; d.y = s.y; d.rot = Math.round(Math.random() * 8 - 4); d.z = siguienteZ();
    S.lienzo.push(d); ui.herr = "mover"; guardar(); pintar(); hojaEditarItem(d.id);
  },
  nuevoObj: function () { hojaFormObjetivo(null); },
  verObj: function (id) { hojaDetalleObjetivo(id); },
  estrella: function (id) { ui.estrella = id; pintar(); },
  ritual: function (y) { hojaRitual(+y); }
});
