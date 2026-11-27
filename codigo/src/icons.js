/* =========================================================================
   Iconos de línea (24×24, trazo 1,75) dibujados para la app. Sin librerías.
   Identidad = icono + forma + color.
   ========================================================================= */

var ICONOS = {
  lupa: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  puntos: '<circle cx="5.5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="18.5" cy="12" r="1.6" fill="currentColor"/>',
  subir: '<path d="M5 19L19 5"/><path d="M10 5h9v9"/>',
  mano: '<path d="M8 13V5.5a1.5 1.5 0 013 0V11"/><path d="M11 10.5V4a1.5 1.5 0 013 0v6.5"/><path d="M14 10.5V5.5a1.5 1.5 0 013 0V13"/><path d="M17 9.5a1.5 1.5 0 013 0V14a7 7 0 01-7 7h-1a7 7 0 01-5.6-2.8L3.6 15a1.5 1.5 0 012.3-1.9L8 15"/>',
  lapiz: '<path d="M4 20l4-1 11-11a2.1 2.1 0 00-3-3L5 16l-1 4z"/><path d="M14 7l3 3"/>',
  texto: '<path d="M5 6V4.5h14V6"/><path d="M12 4.5v15"/><path d="M9 19.5h6"/>',
  /* navegación */
  inicio: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
  patrimonio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12l6 6"/>',
  objetivos: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  imagine: '<path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  ajustes: '<path d="M4 7h10"/><path d="M18 7h2"/><circle cx="16" cy="7" r="2"/><path d="M4 17h4"/><path d="M12 17h8"/><circle cx="10" cy="17" r="2"/>',
  /* acciones */
  mas: '<path d="M12 5v14M5 12h14"/>',
  cerrar: '<path d="M6 6l12 12M18 6L6 18"/>',
  atras: '<path d="M15 5l-7 7 7 7"/>',
  adelante: '<path d="M9 5l7 7-7 7"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  editar: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
  borrar: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>',
  foto: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>',
  compartir: '<path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7h14v-7"/>',
  descargar: '<path d="M12 4v11"/><path d="M8 11l4 4 4-4"/><path d="M5 19h14"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  aviso: '<path d="M12 4l9 16H3z"/><path d="M12 10v4"/><path d="M12 17h.01"/>',
  ojo: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  candado: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  deshacer: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-2"/>',
  /* corte: una regla con marcas, nada de cámaras */
  corte: '<path d="M4 18L18 4l2 2L6 20z"/><path d="M8 14l1.5 1.5M10.5 11.5l1.5 1.5M13 9l1.5 1.5M15.5 6.5L17 8"/>',
  /* movimientos */
  meter: '<path d="M12 4v12"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>',
  sacar: '<path d="M12 20V8"/><path d="M7 13l5-5 5 5"/><path d="M5 4h14"/>',
  comprar: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/>',
  vender: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8"/>',
  mover: '<path d="M4 8h14"/><path d="M15 5l3 3-3 3"/><path d="M20 16H6"/><path d="M9 13l-3 3 3 3"/>',
  ingreso: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9h.01M18 15h.01"/>',
  /* identidad de tipos, proveedores y fuentes */
  banco: '<path d="M3 10l9-5 9 5"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8"/><path d="M3 20h18"/>',
  grafica: '<path d="M4 19h16"/><path d="M5 15l4-4 3 3 6-7"/><path d="M15 7h3v3"/>',
  velas: '<path d="M7 4v16M17 6v12"/><rect x="5" y="8" width="4" height="7" rx="1"/><rect x="15" y="9" width="4" height="5" rx="1"/><path d="M12 3v18"/><rect x="10" y="6" width="4" height="9" rx="1"/>',
  moneda: '<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2A3 3 0 0 0 12 8c-1.7 0-3 .9-3 2s1.3 1.6 3 2 3 .9 3 2-1.3 2-3 2a3 3 0 0 1-2.8-1.2"/><path d="M12 6v2M12 16v2"/>',
  lingote: '<path d="M3 17l3-6h12l3 6z"/><path d="M8 11l2-4h4l2 4"/>',
  casa: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><rect x="10" y="13" width="4" height="7"/>',
  edificio: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/>',
  hucha: '<path d="M5 12a7 6 0 0 1 12-3l3-1v4l-1 1a7 6 0 0 1-3 5v2h-3v-1.5h-3V21H7v-2.5A6.5 6 0 0 1 5 12z"/><path d="M15 11h.01"/>',
  escudo: '<path d="M12 3l8 3v6c0 4.5-3.5 8-8 9-4.5-1-8-4.5-8-9V6z"/>',
  maletin: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2"/><path d="M3 12h18"/>',
  herramienta: '<path d="M14 6a4 4 0 0 0 5 5l-9 9-3-3 9-9a4 4 0 0 1-2-2z"/>',
  etiqueta: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
  regalo: '<rect x="3" y="9" width="18" height="11" rx="1"/><path d="M12 9v11M3 13h18"/><path d="M12 9c-2-4-6-4-6-1.5S10 9 12 9c2 0 6 1 6-1.5S14 5 12 9z"/>',
  punto: '<circle cx="12" cy="12" r="3"/>',
  planeta: '<circle cx="12" cy="12" r="6"/><path d="M3 15c3 2 15-3 18-6"/>',
  hoja: '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19l8-8"/>',
  coche: '<path d="M4 16v-4l2-5h12l2 5v4"/><path d="M3 16h18v2H3z"/><circle cx="7.5" cy="16" r="1.5"/><circle cx="16.5" cy="16" r="1.5"/>',
  reloj: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  arte: '<circle cx="12" cy="12" r="8.5"/><circle cx="8.5" cy="10" r="1.2"/><circle cx="12" cy="7.5" r="1.2"/><circle cx="15.5" cy="10" r="1.2"/><path d="M12 20.5a3 3 0 0 1 0-6"/>',
  rayo: '<path d="M13 3L5 13h6l-1 8 8-10h-6z"/>',
  estrella: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8 6.8 19.6l1-5.8L3.5 9.7l5.9-.9z"/>',
  corazon: '<path d="M12 20s-8-4.6-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.4 12 20 12 20z"/>',
  libro: '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
  avion: '<path d="M3 13l18-8-6 16-3-7z"/><path d="M12 14l3-3"/>',
  globo: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z"/>',
  cartera: '<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1z"/><path d="M4 7l11-3v3"/><circle cx="16" cy="13.5" r="1.2"/>'
};
/* Los que se ofrecen al elegir identidad, en este orden. */
var ICONOS_ELEGIBLES = ["grafica", "velas", "moneda", "banco", "hucha", "lingote", "casa", "edificio", "escudo", "planeta",
  "maletin", "herramienta", "etiqueta", "regalo", "hoja", "coche", "reloj", "arte", "rayo", "estrella", "corazon", "libro",
  "avion", "globo", "cartera", "ingreso", "punto"];


/* 2.4 · uno por concepto, nunca repetido (§2.7) */
Object.assign(ICONOS, {
  fotoMes: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 16l5-5 4 4 3-3 6 6"/><circle cx="16.5" cy="9" r="1.6"/>',
  entro: '<path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M5 20h14"/>',
  salio: '<path d="M12 15V4"/><path d="M7.5 8.5L12 4l4.5 4.5"/><path d="M5 20h14"/>',
  movi: '<path d="M4 8h14"/><path d="M15 4.5L18.5 8 15 11.5"/><path d="M20 16H6"/><path d="M9 12.5L5.5 16 9 19.5"/>',
  posicion: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7"/><path d="M8.5 12h7"/>',
  billete: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5"/><path d="M18 9.5v5"/>',
  diana: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  rueda: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8M18.5 18.5l-1.8-1.8M7.3 7.3L5.5 5.5"/><circle cx="12" cy="12" r="6.5"/>',
  altavoz: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 010 6"/><path d="M18 6.5a7.5 7.5 0 010 11"/>',
  vibrar: '<rect x="8" y="3.5" width="8" height="17" rx="2"/><path d="M4.5 8.5v7"/><path d="M19.5 8.5v7"/><path d="M2 10.5v3"/><path d="M22 10.5v3"/>',
  pausa: '<circle cx="12" cy="12" r="8.5"/><path d="M10 9v6"/><path d="M14 9v6"/>',
  contraste: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 010 17z" fill="currentColor"/>',
  repetir: '<path d="M4 11a7 7 0 0112-4.9L18 8"/><path d="M18 4v4h-4"/><path d="M20 13a7 7 0 01-12 4.9L6 16"/><path d="M6 20v-4h4"/>',
  capas: '<path d="M12 4l8.5 4.5L12 13 3.5 8.5z"/><path d="M3.5 12.5L12 17l8.5-4.5"/><path d="M3.5 16.5L12 21l8.5-4.5"/>',
  planificar: '<circle cx="11" cy="13" r="7.5"/><circle cx="11" cy="13" r="3.5"/><path d="M11 13l9-9"/><path d="M16.5 4H20v3.5"/>',
  deslizadores: '<path d="M4 7h9"/><path d="M17 7h3"/><circle cx="15" cy="7" r="2"/><path d="M4 17h3"/><path d="M11 17h9"/><circle cx="9" cy="17" r="2"/>',
  copiaArriba: '<path d="M4 11v8a1 1 0 001 1h14a1 1 0 001-1v-8"/><path d="M12 15V4"/><path d="M8 7.5L12 4l4 3.5"/>',
  copiaDerecha: '<path d="M14 5H5a1 1 0 00-1 1v12a1 1 0 001 1h9"/><path d="M10 12h10"/><path d="M16.5 8.5L20 12l-3.5 3.5"/>',
  cara: '<path d="M4 8V6a2 2 0 012-2h2"/><path d="M16 4h2a2 2 0 012 2v2"/><path d="M20 16v2a2 2 0 01-2 2h-2"/><path d="M8 20H6a2 2 0 01-2-2v-2"/><path d="M9 9.5v1.5"/><path d="M15 9.5v1.5"/><path d="M12 9.5v4h-1"/><path d="M9.5 16a3.5 3.5 0 005 0"/>',
  racha: '<path d="M12 21c4 0 6.5-2.6 6.5-6.2 0-3.6-2.6-5.7-4-8.8-.6 2.2-1.8 3.3-3 3.8.2-2.4-.8-4.6-3-6.3.2 3.4-3 5.6-3 10.6C5.5 18.4 8 21 12 21z"/>',
  expandir: '<path d="M14 4h6v6"/><path d="M20 4l-7 7"/><path d="M10 20H4v-6"/><path d="M4 20l7-7"/>'
});

function icono(nombre, tam, extra) {
  return '<svg class="ic' + (extra ? " " + extra : "") + '" width="' + (tam || 20) + '" height="' + (tam || 20) +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (ICONOS[nombre] || ICONOS.punto) + "</svg>";
}

/* Formas contenedoras (viewBox 40×40). */
var FORMAS_SVG = {
  circulo: '<circle cx="20" cy="20" r="18"/>',
  cuadrado: '<rect x="2.5" y="2.5" width="35" height="35" rx="10"/>',
  hexagono: '<path d="M20 2l15.6 9v18L20 38 4.4 29V11z"/>',
  gota: '<path d="M20 2C11 2 3 9.5 3 19.5 3 29 11 38 20 38s17-9 17-18.5V2z"/>',
  rombo: '<path d="M20 1.5l18.5 18.5L20 38.5 1.5 20z" transform="rotate(0 20 20)"/>'
};
/* Ficha de identidad: forma rellena del color, con el icono encima. color = índice 1..12 o 0 (neutro). */
function insignia(ico, forma, color, tam) {
  tam = tam || 40;
  var c = color ? "var(--c" + color + ")" : "var(--ink-3)";
  return '<span class="insignia" style="--ins:' + c + ";width:" + tam + "px;height:" + tam + 'px">' +
    '<svg viewBox="0 0 40 40" width="' + tam + '" height="' + tam + '" aria-hidden="true">' +
    (FORMAS_SVG[forma] || FORMAS_SVG.circulo) + "</svg>" + icono(ico || "punto", Math.round(tam * 0.5)) + "</span>";
}
