/* =========================================================================
   2.27 · Puertas: lo que abre los gráficos a pantalla completa, la mesa y el patio.
   Su código (unos 400 KB) viaja en el mismo index.html, pero el móvil no lo lee hasta que abres uno por primera vez.
   No descarga nada: está dentro del archivo y funciona sin conexión.
   ========================================================================= */
function cargarModulo(id) {
  var m = document.getElementById(id); if (!m || m.dataset.listo) return; m.dataset.listo = "1";
  var s = document.createElement("script"); s.textContent = m.textContent; document.head.appendChild(s); s.remove(); m.textContent = "";
}
var HUD = null;
/* Cada puerta carga su módulo, que define la función de verdad con el mismo nombre, y le pasa la llamada */
function abrirHud() { cargarModulo("mod-graficos"); return window.abrirHud.apply(null, arguments); }
function abrirComparar() { cargarModulo("mod-graficos"); return window.abrirComparar.apply(null, arguments); }
ACC_EXTRA.chuleta = function () { cargarModulo("mod-graficos"); return ACC_EXTRA.chuleta(); };
function motorPatio() { cargarModulo("mod-patio"); return window.PatioMotor; }
function hudFuenteObjetivo(o) {
  var of = o.fuente || { tipo: "total" }, ids = of.ids || [];
  if (of.tipo === "familia" || of.tipo === "tipo" || of.tipo === "proveedor") return ids.length === 1 ? { tipo: of.tipo, id: ids[0] } : null;
  if (of.tipo === "posiciones") return ids.length === 1 ? { tipo: "posicion", id: ids[0] } : null;
  if (of.tipo === "apartados") { var ps = {}; partesFuente(o).forEach(function (x) { ps[x.posId] = 1; }); var k = Object.keys(ps); return k.length === 1 ? { tipo: "posicion", id: k[0] } : null; }
  if (of.tipo === "manual") return null;
  return { tipo: "total" };
}
function hudAniosDisp() { var a = {}; S.cortes.forEach(function (c) { a[c.date.slice(0, 4)] = 1; }); return Object.keys(a).sort(); }
ACC_EXTRA.girarSolo = function () {
  if (S.settings.girarSolo) { S.settings.girarSolo = false; guardar(); return pintar(); }
  var activar = function () { S.settings.girarSolo = true; guardar(); pintar(); };
  if (typeof DeviceOrientationEvent === "undefined") { avisar("Este móvil no dice cómo lo tienes: usa el botón «Girar» del gráfico."); return pintar(); }
  if (typeof DeviceOrientationEvent.requestPermission === "function") {
    DeviceOrientationEvent.requestPermission().then(function (r) { if (r === "granted") activar(); else { avisar("Sin permiso del sensor: usa el botón «Girar» del gráfico."); pintar(); } },
      function () { avisar("Sin permiso del sensor: usa el botón «Girar» del gráfico."); pintar(); });
  } else activar();
};

/* ---------- Botón ⤢ en las tarjetas con gráfico ---------- */
function hudBoton(arg, nombre) {
  return '<button type="button" class="hud-abre" data-hudabre="' + esc(arg) + '" aria-label="Ver ' + esc(nombre) + ' a pantalla completa">' + icono("expandir", 18) + "</button>";
}
function hudAbrirDesde(arg, el) {
  var p = arg.split(":"), op = {};
  if (p[0] === "total") op.fuente = { tipo: "total" };
  else if (p[0] === "proy") { op.fuente = { tipo: "total" }; op.proyeccion = true; }
  else if (p[0] === "posicion" || p[0] === "familia" || p[0] === "tipo" || p[0] === "proveedor") op.fuente = { tipo: p[0], id: p.slice(1).join(":") };
  else if (p[0] === "obj") { var o = porId(S.objetivos, p[1]); op.fuente = (o && hudFuenteObjetivo(o)) || { tipo: "total" }; op.objId = p[1]; }
  else if (p[0] === "anio") {
    cargarModulo("mod-graficos");
    var y = p[1], cs = cortesOrdenados(S), antes = cs.filter(function (c) { return c.date.slice(0, 4) < y; }).pop(), del = cs.filter(function (c) { return c.date.slice(0, 4) === y; });
    op.fuente = { tipo: "total" }; if (del.length) op.ventana = { t0: hudT((antes || del[0]).date), t1: hudT(del[del.length - 1].date) };
  } else op.fuente = { tipo: "total" };
  abrirHud(op, el);
}
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-hudabre]"); if (!b || HUD) return;
  e.stopPropagation(); hudAbrirDesde(b.dataset.hudabre, b);
}, true);
document.addEventListener("keydown", function (e) {
  if ((e.key === "Enter" || e.key === " ") && e.target && e.target.matches && e.target.matches('[data-hudabre][role="button"]')) { e.preventDefault(); hudAbrirDesde(e.target.dataset.hudabre, e.target); }
});

/* ---------- Entradas desde la app ---------- */
function hudCmpDesde(arg, el) {
  var p = arg.split(":");
  if (p[0] === "mejor") {
    var uc = ultimoCorte(S), filas = uc ? filasVisibles(S, uc).filter(function (r) { return !esParado(S, r.pos); }).sort(function (a, b) { return b.val - a.val; }).slice(0, 4) : [];
    return abrirComparar({ modo: "rendimiento", series: filas.map(function (r) { return { tipo: "posicion", id: r.pos.id }; }), refs: ["infl"] }, el);
  }
  if (p[0] === "pos") return abrirComparar({ modo: "rendimiento", series: [{ tipo: "posicion", id: p.slice(1).join(":") }], elegir: true }, el);
  if (p[0] === "anios") { var A = hudAniosDisp(), y = p[1], i = A.indexOf(y); return abrirComparar({ modo: "anios", anios: i > 0 ? [A[i - 1], y] : A.slice(-3) }, el); }
  if (p[0] === "peso") return abrirComparar({ modo: "peso", dim: p[1] || "familia" }, el);
}
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-hudcmp]"); if (!b || HUD) return;
  e.stopPropagation(); hudCmpDesde(b.dataset.hudcmp, b);
}, true);

/* Ajustes › Acerca de › Novedades */
ACC_EXTRA.novedades = function () {
  if (S.settings.novedadesVista !== APP_VERSION) { S.settings.novedadesVista = APP_VERSION; guardar(); setTimeout(pintar, 0); }
  var n = [["objetivos", "Tarros que se llenan de verdad", "Dentro de un tarro tu dinero es una masa: lo nuevo cae por la boca y se alisa. Fuera, los granos flotan más juntos y dibujan mejor cada figura."],
    ["rayo", "Planes de pensiones, con su precio", "Pon el código DGS de tu plan (N y cuatro cifras) en su ficha, donde el código de mercado, y su valor se actualiza solo."],
    ["borrar", "Limpiar movimientos", "En la ficha de cada posición: marca los que estén mal, o todos, y verás qué cambia antes de borrarlos."],
    ["copiaDerecha", "Tablas para Excel", "En Ajustes › Copias y datos eliges qué tablas sacar, de qué fechas y con qué columnas. Salen en CSV."],
    ["estrella", "Informe del año, en PDF", "Tu año en una o dos hojas: evolución, cada inversión, reparto y lo que verá Hacienda. También desde Laboratorio › Rendimiento, al tocar un año."],
    ["reloj", "Versiones anteriores", "Tus datos de los tres últimos días en que cambiaste algo, guardados solos. Y cada copia se vuelve a abrir para comprobar que está bien."],
    ["mas", "Suma al teclear", "«+» y «−» junto a los números: 200 + 150 sin salir a la calculadora."],
    ["lupa", "Busca desde el «+»", "Escribe en Dime el nombre de una posición, un ajuste o un movimiento y ve directo."],
    ["objetivos", "¿Vas por donde toca?", "Una raya en el tarro marca dónde deberías ir hoy para cumplir tu fecha. En la ficha, prueba cuánto adelantas con 50 € más al mes."],
    ["grafica", "Más cuentas claras", "Tu mayor caída y cuánto tardó en recuperarse, lo que tus comisiones te restarían en diez años, lo que metes marcado bajo la línea y, en la Máquina del tiempo, si acertaste hace un año."],
    ["patrimonio", "Posiciones a tu gusto", "Ordénalas por valor, ganancia o lo que rinden este año, y pasa de una ficha a la siguiente deslizando."],
    ["movi", "Historial", "El mes se queda arriba mientras bajas y, al buscar o filtrar, ves cuánto suma."],
    ["editar", "Corregir una foto antigua", "Antes de guardar ves qué cambia: esa foto y tu patrimonio de hoy."],
    ["atras", "Vuelve y avanza desde los bordes", "Desliza desde el borde izquierdo y vuelves a la pantalla anterior; desde el derecho, a la siguiente. También cierra lo que tengas abierto."],
    ["patrimonio", "Mantén el dedo en una posición", "Se aparta lo demás y ves lo suyo, con tres atajos. Deslizar una fila a la izquierda enseña dos más: actualizar y comprar, o repetir y borrar un movimiento."],
    ["grafica", "Rentabilidad año a año", "En Laboratorio › Rendimiento, cada año por separado y, al tocarlo, lo que rindió cada inversión. En la ficha, también cada compra que hiciste."],
    ["check", "Lo que toca, en una tarjeta", "Todo lo pendiente está junto: desliza de una cosa a la siguiente. Tocar la hora de Yahoo actualiza los precios."],
    ["puntos", "Tus mezclas, con nombre", "En la mesa, mantén pulsado el vacío y elige Mezclas. Dos toques en la fecha te llevan a hace un año."],
    ["editar", "Editar, por partes", "Una posición enseña solo lo que has rellenado; lo demás está en «Añadir»."],
    ["puntos", "La mesa, más a mano", "Gira el anillo: la pieza de arriba es la que lees. Al viajar en el tiempo, un aro enseña lo que vale hoy cada pieza; toca la fecha y comparas dos momentos. Mantén pulsada una pieza para llevarla a un objetivo, actualizarla o probar «¿Y si…?». En el vacío, la foto del mes."],
    ["expandir", "Todos los gráficos se abren igual", "Mismo fondo, mismos colores y la misma arena, que viaja de la tarjeta a la pantalla completa. Mantén pulsado o separa dos dedos sobre cualquier gráfico para verlo en grande. Se cierra con la «✕», arriba a la derecha, o deslizando la cabecera hacia abajo."],
    ["puntos", "Desmonta los gráficos", "Un toque en el aro aparta ese sector y enseña sus posiciones. Dos toques lo desmontan entero o lo montan. Mantener pulsado abre la mesa."],
    ["patrimonio", "La mesa, por familias", "Doble toque en el vacío junta tus piezas en renta variable, renta fija y las demás; con otra luz, por moneda o por sitio. Doble toque en un grupo lo abre. En el anillo, tira de un sector para sacarlo de la cuenta."],
    ["puntos", "La mesa", "En Patrimonio › Resumen, mantén pulsado el aro o separa dos dedos sobre él. Junta, corta, quita o amplía tus piezas y viaja a cualquier foto. En «?» están los gestos. Jugar no cambia nada."],
    ["entro", "Repartir, Sacar y Futuro", "Echa tu nómina en cada destino y apúntalo todo de una vez. Tira de una pieza y mira cuánto te llega. Dibuja la línea que quieres y te digo cuánto poner al mes."],
    ["mas", "Arrastra desde el «+»", "Sin soltar, ve a Foto, Entró, Salió o Moví; te enseño los dos apuntes que más repites y quedan rellenos. Sustituye a la rueda que salía tirando hacia abajo."],
    ["grafica", "Gráficos de arena y línea", "La arena azul es lo que has puesto y la violeta, lo del mercado. Encima, una línea sólida que se lee bien. En «Tu camino», tu mayor caída va marcada."],
    ["fotoMes", "La foto corta", "Si solo faltan tres cifras o menos, salen todas en una pantalla."],
    ["patrimonio", "La arena", "Miles de granos dibujan tu dinero, con el color de cada familia. La misma arena cambia de forma al pasar de una pantalla a otra. Se calma sola y se para a los 20 segundos."],
    ["mas", "Dime, en el «+»", "Escribe o dicta «Metí 200 en MSCI ayer» y te lo dejo relleno para que lo repases. También contesta preguntas y guarda ideas. Todo dentro del móvil."],
    ["check", "Ponme al día", "Lo que te espera, una cosa por pantalla. El collar del «+» tiene un tramo por cada una y se cierra en verde cuando no queda nada."],
    ["objetivos", "Objetivos, en cuatro tarjetas", "Con dinero (un tarro que se llena), De vida (paso a paso, con un botón «Hecho»), Tu cielo y Tablero."],
    ["imagine", "Imagine, en cuatro tarjetas", "La balanza de «¿Y si…?», la máquina del tiempo, tus meses de vida y tus ideas."],
    ["capas", "Patrimonio y Ajustes, por tarjetas", "Cada tarjeta explica qué hay dentro y enseña lo principal. Tócala para entrar; vuelves con «‹» o deslizando a la derecha. Tocar la pestaña te lleva siempre a la portada."],
    ["editar", "Dibujar, con el lápiz", "En el gráfico a pantalla completa, el lápiz abre un abanico con las 8 herramientas. Mantenlo pulsado para usar la última. El dibujo elegido lleva su píldora de colores, texto y borrar."],
    ["grafica", "Cruzar gráficos", "Comparar › Cruzar: 2 o 3 series en las mismas fechas. Enlazados, superpuestas o sus cifras, listas para copiar. Tus tendencias se miden sobre el rendimiento, para que se puedan comparar."],
    ["capas", "Serie y capas, juntas", "En el cajón del borde derecho. Y la tabla sube deslizando hacia arriba."],
    ["info", "Gestos y teclas del gráfico", "En Ajustes, o con la tecla «?»."],
    ["ojo", "Ocultar las cifras al momento", "Mantén pulsada la cifra del patrimonio y salen como ****. Otra vez, y vuelven (con Face ID si tienes cerrojo)."],
    ["reloj", "Tu calendario, sea cual sea", "El recordatorio de la foto y tus aportaciones de cada mes van a Google Calendar, a Outlook o a cualquier otro."],
    ["diana", "Qué toca este mes", "En Inicio, tu objetivo en foco dice cuánto te falta este mes, con un botón para apuntarlo ya rellenado."],
    ["etiqueta", "Texto más grande", "Ajustes › Tú › Tamaño del texto: tres tamaños, con cifras y botones."],
    ["repetir", "Vuelve donde estabas", "Si reabres la app antes de 30 minutos, sigues en la misma pantalla y a la misma altura."],
    ["info", "De dónde sale cada cifra", "Toca tu patrimonio y te digo de qué está hecho. Cada ficha empieza respondiendo «¿cómo va?». Y lo que has metido se llama siempre «Aportado»."],
    ["repetir", "Actualizar precios", "Un botón en Inicio y en Patrimonio: trae los precios de ahora de lo que lleva Yahoo y te dice cuánto cambia. Al lado, de cuándo son los que ves."],
    ["aviso", "Avisos que te llevan al sitio", "Si falta algo en un formulario, salto al campo y lo marco."],
    ["moneda", "Comisiones", "En la ficha de cada posición: lo que te cobran al comprar y al vender (con plantillas de partida), la custodia o cuota periódica y el coste del fondo. Al apuntar, la comisión sale propuesta; en Lo próximo te pregunto por la custodia cuando toca; y «Si vendieras hoy» ya la descuenta."],
    ["repetir", "Cada mes, con un toque", "Pon el día a una aportación rápida, o enciende «Cada mes» al apuntarla. Ese día Inicio pregunta si la has hecho: sí, otra cantidad o este mes no."],
    ["rayo", "Participaciones propuestas", "Al apuntar una compra o una venta, la app calcula las participaciones con el precio de mercado. Salen marcadas como «propuesta»: míralas y corrige si tu bróker dice otra cosa."],
    ["fotoMes", "La foto, sin perder nada", "Si la cierras a medias, al volver sigue donde estaba. «Deshacer» devuelve la última cifra. Si todo lo lleva Yahoo, solo tienes que guardarla."],
    ["editar", "Puntos de partida, seguidos", "Todas las posiciones pendientes, una por pantalla."],
    ["check", "Lo próximo, completo", "Aportaciones, puntos de partida y precios que no llegan, por orden. Inicio enseña tres y «Ver todo» el resto. Y la fecha de un movimiento se pone con un toque: Hoy, Ayer o la última foto."],
    ["grafica", "Gráficos «Tu mezcla»", "El gráfico a pantalla completa estrena aspecto: siempre oscuro sobre la foto de tu cielo, línea blanca, lo del mercado en violeta y un panel con Pusiste, Del mercado y el cambio del rango que miras. El gráfico ocupa todo el ancho, con el eje a la derecha. Arriba, la serie, Comparar y Girar; abajo, los rangos, el minimapa, el lápiz para dibujar y «Tabla». Las capas, en el asa del borde derecho. Para cerrar, el asa de arriba."],
    ["check", "Detalles", "Si un movimiento necesita participaciones, el teclado salta solo a ese campo. La calculadora de interés compuesto recuerda tus datos. En el patio, una planta sin ganancia ni pérdida ya no dice «beneficio 1 de 5», y el tamaño se explica como «% de tus inversiones». Las filas ya no cortan sus textos con «…»: pasan a dos líneas. Y los botones pequeños miden al menos 44 px."],
    ["aviso", "Sin mezclar cifras", "Una inversión con participaciones va siempre con participaciones: cada compra, venta o traspaso las pide y la foto del mes es precio × participaciones (ya no hay «Escribir el total»). Una cuenta va siempre en importes. Si una posición ya tenía mezcla, su ficha te pide una vez el punto de partida: participaciones y precio medio como dice tu bróker. Desde ahí, lo aportado y el beneficio no pueden descuadrar."],
    ["rayo", "Quién lleva la cuenta", "Cada posición con código de mercado la lleva Yahoo o la llevas tú a mano. Si la lleva Yahoo, vale tus participaciones × su último precio (con todos sus decimales), se ajusta sola al abrir la app y la foto del mes la guarda sin preguntarte. Lo aportado sale de tu precio medio de compra, así que la ficha y el beneficio ya no pueden contradecirse: si tus datos de antes no cuadran, la ficha te enseña las dos cifras y eliges. Cada fila de Patrimonio dice quién la lleva."],
    ["rayo", "Precios de mercado", "Opcional y apagado de serie. Con tu puente gratuito de Cloudflare, la foto del mes te propone el último precio de tus fondos, ETF, acciones y cripto (Yahoo Finance). Tú lo guardas o tecleas otro. Solo viajan los códigos, nunca tus importes. Se enciende en Ajustes › Dinero e impuestos › Precios de mercado y el código se pone en la ficha de cada posición."],
    ["ojo", "Modo incógnito", "En la pantalla del cerrojo, enciende «Modo incógnito» y entra con las cifras de dinero como ****. Los porcentajes se ven. Se queda como lo dejes. Para verlas, «Ver cifras» bajo tu patrimonio (pide Face ID una vez). La copia y la mudanza salen siempre con las cifras reales."],
    ["hoja", "Plantas a su tamaño", "En el patio, la altura de cada planta es proporcional a lo que vale: el doble de euros, el doble de alta. El baremo de Ajustes › Dinero e impuestos › El patio decide solo si es brote, arbusto o árbol."],
    ["hoja", "La rueda del Campo, en su sitio", "En los iPhone con isla dinámica, la rueda de la planta quedaba bajo la hora y la batería. Ahora baja a la altura de la cifra del patrimonio."],
    ["editar", "Dibuja en el gráfico", "En el gráfico a pantalla completa, «Dibujar»: tendencia, rayo, nivel, fecha, zona, medir y nota. El imán se pega a tus fotos; arrastra para mover; deshacer. Con teclado: D, T, R, H, V, Z, M, N, Supr y Ctrl+Z."],
    ["hoja", "El Campo, en la rueda", "Arriba a la derecha de Patrimonio, junto a la cifra: la rueda con la planta abre el Campo."],
    ["grafica", "Patrimonio, ordenado", "Resumen, Posiciones, Historial (antes Movimientos) y Laboratorio. En el Laboratorio: Reparto, Rendimiento, Calculadora y Hacienda."],
    ["capas", "Reparto", "Por familia, tipo, proveedor, moneda o riesgo; cuánto te desvías de tu objetivo en puntos y en euros; cómo volver solo con aportaciones; y cómo ha cambiado mes a mes."],
    ["planificar", "Calculadora de interés compuesto", "Cuánto tendrás, cuánto tiempo te falta, cuánto meter al mes o qué rentabilidad necesitas. Con inflación, aportación que sube, Hacienda al rescatar y tus datos de partida."],
    ["rayo", "¿Ha pasado algo?", "En la foto del mes, cada posición tiene «¿Ha pasado algo?»: metí o saqué dinero, compré, vendí o cobré un dividendo o intereses. Se apunta de verdad, con la fecha de la foto, y la foto lo cuenta al momento."],
    ["moneda", "Precio por participación", "Al apuntar una compra, una entrada o una venta, «+ Participaciones y precio»: con dos de los tres datos calculo el tercero."],
    ["hucha", "Objetivo del tanque a mano", "En Ajustes › Dinero e impuestos › El patio, el objetivo del fondo de seguridad puede ser una cifra fija, por si tu gasto de ahora no es el normal."],
    ["hoja", "El patio", "En Patrimonio › Campo: el flujo de tu dinero del último mes (lo que entra, lo que gastas, lo que inviertes y adónde va lo que queda). Cada inversión es un árbol que crece con lo que vale; toca cualquier cosa para ver sus cifras."],
    ["billete", "El gasto del mes", "Un solo número al mes, para ver cuánto ahorras. Se apunta tocando «Gastos» en el campo. No es un control de gastos."],
    ["deslizadores", "Ajustes › Dinero e impuestos › El patio", "Qué cuenta es tu fondo de seguridad y cuándo cambia de tamaño y de aspecto cada árbol."],
    ["expandir", "Gráficos a pantalla completa", "Toca ⤢ en cualquier gráfico (o el minigráfico de Inicio). Arrastra para ver una foto, dos dedos para medir entre dos fechas y pellizca para acercar."],
    ["grafica", "Girar", "«Girar» lo pone en horizontal sin girar el móvil. Si quieres que gire solo al ponerlo de lado, actívalo en Ajustes › Tú."],
    ["capas", "Capas", "Vale, pusiste, del mercado, tus objetivos, tus logros y la proyección con «cuándo llegas». No es una previsión."],
    ["moneda", "Una posición en modo precio", "Lo que vale cada participación contra lo que te costó de media, con tus compras."],
    ["copiaDerecha", "Tabla y «Copiar»", "Las cifras de cada foto, listas para pegar en Excel o Numbers."],
    ["diana", "Comparar", "Rendimiento sin contar lo que metiste, valor, peso contra tu objetivo y año contra año. Para compararte con el mercado, crea una posición de práctica y apunta su valor en la foto del mes."]];
  abrirHoja("Novedades de la " + APP_VERSION, '<div class="panel lista">' + n.map(function (x) { return '<div class="fila">' + insignia(x[0], "circulo", 0, 36) + '<span class="txt"><strong>' + x[1] + "</strong><small>" + x[2] + "</small></span></div>"; }).join("") + "</div>");
};
