/* =========================================================================
   M1M0NEY 2 · Imagine: ideas y proyectos sin presión (pantalla 12)
   Aquí no hay fechas ni porcentajes. Solo ideas, hasta que una madure.
   ========================================================================= */

var TINTES_IDEA = ["rgba(201,138,232,.2)", "rgba(240,112,95,.2)", "rgba(224,170,46,.2)", "rgba(90,169,240,.2)", "rgba(69,201,194,.2)", "rgba(194,161,132,.2)"];
var COLOR_ETAPA = { semilla: ["#a8ffcf", "rgba(168,255,207,.14)"], explorando: ["#8fe3ff", "rgba(143,227,255,.14)"], lista: ["#e0b8f5", "rgba(201,138,232,.2)"], objetivo: ["#0b1018", "rgba(255,255,255,.9)"] };
ui.filtroIdeas = "todas"; ui.horiz = 5;

function etapaDe(d) { return ETAPAS.filter(function (e) { return e[0] === d.etapa; })[0] || ETAPAS[0]; }
function enFiltroIdea(d, f) {
  if (f === "arch") return !!d.archivada;
  if (d.archivada) return false;
  if (f === "todas") return d.etapa !== "objetivo";
  if (f === "obj") return d.etapa === "objetivo";
  return d.etapa === f;
}
function ideaOlvidada() {
  var hoy = hoyISO();
  return S.ideas.filter(function (d) { return !d.archivada && d.etapa !== "objetivo" && diasEntre((d.tocada || d.creada || hoy).slice(0, 10), hoy) >= 120 && d.olvidoVisto !== hoy.slice(0, 7); })
    .sort(function (a, b) { return (a.tocada || a.creada) < (b.tocada || b.creada) ? -1 : 1; })[0];
}
function haceTiempo(iso) {
  var dd = diasEntre(iso.slice(0, 10), hoyISO()), m = Math.round(dd / 30.4);
  return dd < 45 ? "hace " + dd + " días" : m < 12 ? "Hace " + m + " meses" : "Hace más de un año";
}

VISTAS.imagine = function () {
  var cielo = '<div class="k">Imagine</div><div class="cielo-titulo">¿Qué podría hacer?</div><p class="frase" style="margin-top:6px">Prueba cosas sin tocar nada y guarda tus ideas hasta que una madure.</p>';
  var html = '<form class="captura" id="captura" autocomplete="off"><button type="button" class="emo" data-a="emojiCaptura" aria-label="Cambiar emoji">' + esc(ui.emojiCaptura || "✨") + "</button>" +
    '<input name="idea" placeholder="Apunta una idea…" enterkeyhint="done" maxlength="120"><button type="submit" class="btn mini prim">Guardar</button></form>';
  if (!S.ideas.length) {
    html += '<div class="fantasmas bajos"><div class="fantasma" style="left:4%;top:0;width:44%;height:150px;transform:rotate(-1.5deg)"><span>🚐</span><i></i></div><div class="fantasma" style="right:4%;top:24px;width:44%;height:120px;transform:rotate(2deg)"><span>🍷</span><i></i></div></div>' +
      '<div class="vacio-txt"><h3>Tu cuaderno de ideas</h3><p>Esa furgo camper, la vinoteca, el año sabático. Cuando una madure, conviértela en objetivo.</p>' + ejemploVacio("un mes en Japón") + '<button type="button" class="btn prim" data-a="primeraIdea">' + icono("mas", 18) + "Apuntar una idea</button></div>";
    return { cielo: cielo, html: html, despues: montarCaptura };
  }
  var olv = ideaOlvidada();
  if (olv) html += '<div class="olvidada panel"><span class="emo">' + esc(olv.emoji || "💡") + '</span><div><div class="k">Idea olvidada</div><p>' + haceTiempo(olv.tocada || olv.creada) + " que no tocas <b>" + esc(tituloVisible(olv.titulo)) + "</b>. ¿Sigue viva?</p>" +
    '<div class="botones"><button class="chip" data-a="olvido:viva:' + olv.id + '">Sigue viva</button><button class="chip" data-a="olvido:archivar:' + olv.id + '">Archivar</button><button class="chip" data-a="olvido:objetivo:' + olv.id + '">🎯 Objetivo</button></div></div></div>';
  var filtros = [["todas", "✨", "Todas"]].concat(ETAPAS.slice(0, 3).map(function (e) { return [e[0], e[1], e[3]]; })).concat([["obj", "🎯", "Convertidas"], ["arch", "🗄️", "Archivo"]]);
  html += '<div class="chips scroll">' + filtros.map(function (f) {
    var n = S.ideas.filter(function (d) { return enFiltroIdea(d, f[0]); }).length;
    return '<button class="chip ' + (ui.filtroIdeas === f[0] ? "on" : "") + '" data-a="filtroIdeas:' + f[0] + '">' + f[1] + " " + f[2] + ' <span class="num cuenta">' + n + "</span></button>";
  }).join("") + "</div>";
  var vis = S.ideas.filter(function (d) { return enFiltroIdea(d, ui.filtroIdeas); }).sort(function (a, b) { return (b.tocada || b.creada || "") > (a.tocada || a.creada || "") ? 1 : -1; });
  if (!vis.length) html += '<p class="tiny" style="text-align:center;padding:30px 0">Nada por aquí todavía.</p>';
  var cols = [[], []], alt = [0, 0];
  vis.forEach(function (d, i) { var h = altoIdea(d); var k = alt[0] <= alt[1] ? 0 : 1; cols[k].push(tarjetaIdea(d, i)); alt[k] += h; });
  html += '<div class="masonry"><div>' + cols[0].join("") + "</div><div>" + cols[1].join("") + "</div></div>";
  return { cielo: cielo, html: html, despues: montarCaptura };
};
function altoIdea(d) { return ((d.fotos || []).length ? 130 : 80) + (d.nota ? 40 : 0) + 90; }
function tarjetaIdea(d, i) {
  var e = etapaDe(d), col = COLOR_ETAPA[d.etapa] || COLOR_ETAPA.semilla, foto = (d.fotos || [])[0];
  var fh = foto ? 110 + (d.id.charCodeAt(d.id.length - 1) % 3) * 20 : 70 + (d.id.charCodeAt(d.id.length - 1) % 3) * 10;
  var tinte = TINTES_IDEA[d.id.charCodeAt(d.id.length - 1) % TINTES_IDEA.length];
  return '<button type="button" class="idea' + (d.nueva ? " brota" : "") + '" data-a="verIdea:' + d.id + '" style="--i:' + i + (d.archivada ? ";opacity:.6" : "") + '">' +
    (foto ? '<div class="img" style="height:' + fh + 'px"><img' + fotoSrcAttr(foto) + ' alt=""><span>' + esc(d.emoji || "💡") + "</span></div>" : '<div class="img sin" style="height:' + fh + "px;background:" + tinte + '"><span>' + esc(d.emoji || "💡") + "</span></div>") +
    '<div class="cuerpo"><strong>' + esc(tituloVisible(d.titulo)) + "</strong>" + (d.nota ? "<small>" + esc(d.nota) + "</small>" : "") +
    (d.coste || d.tiempo ? '<small class="num cifras">' + esc([d.coste, d.tiempo].filter(Boolean).join(" · ")) + "</small>" : "") +
    '<span class="etapa" style="color:' + (d.archivada ? "rgba(255,255,255,.8)" : col[0]) + ";background:" + (d.archivada ? "rgba(255,255,255,.08)" : col[1]) + '">' + (d.archivada ? "🗄️ Archivada" : e[1] + " " + e[2]) + "</span></div></button>";
}
function montarCaptura() {
  var f = $("#captura"); if (!f) return;
  f.onsubmit = function (e) {
    e.preventDefault();
    var t = f.idea.value.trim(); if (!t) return f.idea.focus();
    var emojis = sacarEmojis(t), emo = ui.emojiCaptura || emojis[0] || "💡";
    if (emojis[0] && !ui.emojiCaptura) t = t.replace(emojis[0], "").trim() || t;
    var d = { id: uid("i"), titulo: t, emoji: emo, etapa: "semilla", nota: "", que: "", coste: "", tiempo: "", paso: "", pros: [], contras: [], sim: null, fotos: [], creada: hoyISO(), tocada: hoyISO(), archivada: false, nueva: true };
    ui.emojiCaptura = null; ui.filtroIdeas = "todas";
    cambiar(function () { S.ideas.unshift(d); }, "Idea guardada");
    setTimeout(function () { delete d.nueva; }, 1200);
  };
}

/* ---------- Ficha de una idea ---------- */

function hojaIdea(id, foco) {
  var d = porId(S.ideas, id); if (!d) return;
  var foto = (d.fotos || [])[0], e = etapaDe(d);
  var lista = function (k, signo, ph) {
    return '<div class="proscons ' + k + '"><div class="k">' + (k === "pros" ? "A favor" : "En contra") + "</div>" + (d[k] || []).map(function (x, i) {
      return '<span class="pc">' + signo + " " + esc(x) + '<button type="button" data-h="quitaPC:' + k + ":" + i + '" aria-label="Quitar">×</button></span>';
    }).join("") + '<input name="nuevo_' + k + '" placeholder="' + ph + '" enterkeyhint="done"></div>';
  };
  var cuerpo = /* 2.4 · 6.5 [M13]: tres bloques plegables */ (foto ? '<div class="portada"><img' + fotoSrcAttr(foto, "full") + ' alt=""><span class="emoji-portada">' + esc(d.emoji || "💡") + "</span></div>" : "") +
        '<details class="bloque-pl" open><summary>La idea</summary>' +
    '<div class="fila-emoji">' + campo("Emoji", '<input name="emoji" class="emoji-in" value="' + esc(d.emoji || "") + '" maxlength="8">') + campo("La idea", texto("titulo", d.titulo)) + "</div>" +
    campo("Etapa", selector("etapa", ETAPAS.slice(0, 3).map(function (x) { return { v: x[0], t: x[1] + " " + x[2] }; }), d.etapa === "objetivo" ? "" : d.etapa)) +
    campo("Qué es", '<textarea name="que" rows="2" placeholder="Una camper camperizada a mano para pasar los veranos en ruta.">' + esc(d.que || "") + "</textarea>") +
    campo("Nota", texto("nota", d.nota, "Con placa solar y ducha exterior")) +
    campo("Fotos", bloqueFotos(d.fotos) + '<div class="lugares-mini">' + LUGARES.map(function (l) { return '<button type="button" data-h="fotoLugar:' + l[0] + '" style="background-image:url(' + fotoLugar(l[0], franja()) + ')" aria-label="Usar ' + l[1] + '"></button>'; }).join("") + "</div>") +
    '</details>' +
    '<details class="bloque-pl"><summary>Números</summary>' +
    '<div class="una-col">' + campo("Coste", texto("coste", d.coste, "15.000 €")) + campo("Tiempo", texto("tiempo", d.tiempo, "6 meses")) + campo("1.er paso", texto("paso", d.paso, "Mirar 3 furgos")) + "</div>" +
    '<div class="una-col">' + lista("pros", "+", "Añadir algo a favor") + lista("contras", "−", "Añadir algo en contra") + "</div>" +
    '</details>' +
    '<details class="bloque-pl"' + (ui.simAbierto ? ' open' : '') + '><summary>¿Y si…?</summary>' +
    '<div class="panel pad" id="simulador">' + htmlSimulador(d) + "</div>" +
    '</details>' +
    '<div class="pie-idea">' + (d.etapa === "objetivo" && d.objetivoId && porId(S.objetivos, d.objetivoId) ? '<button type="button" class="textlink" data-h="verObj">Ver el objetivo</button>' : '<button type="button" class="textlink" data-h="convertir">Convertir en objetivo</button>') +
    ' · <button type="button" class="textlink" data-h="archivar">' + (d.archivada ? "Recuperar" : "Archivar") + '</button> · <button type="button" class="textlink peligro" data-h="borrar">Borrar</button></div>' +
    '<p class="tiny" style="text-align:center">Creada el ' + fecha(d.creada || hoyISO()) + (d.tocada && d.tocada !== d.creada ? " · tocada el " + fecha(d.tocada) : "") + "</p>";
  var guardarCampos = function (form) {
    var v = leerForm(form);
    d.titulo = v.titulo.trim() || d.titulo; d.emoji = sacarEmojis(v.emoji || "")[0] || d.emoji; d.que = v.que; d.coste = v.coste; d.tiempo = v.tiempo; d.paso = v.paso; d.nota = v.nota;
    if (v.etapa && d.etapa !== "objetivo") d.etapa = v.etapa;
    d.tocada = hoyISO();
  };
  abrirHoja(e[1] + " Idea", cuerpo, {
    foco: foco,
    alCambiar: function (ev, form) {
      var n = ev.target.name || "";
      if (n.indexOf("sim_") === 0) ui.simAbierto = true; return cambioSim(d, ev.target, form);
      if (n.indexOf("nuevo_") === 0) return;
      guardarCampos(form); guardarPronto();
    },
    alAccion: function (a, b, form) {
      if (a.indexOf("sel:etapa:") === 0) { guardarCampos(form); guardar(); pintar(); return; }
      if (a.indexOf("horiz:") === 0) { ui.horiz = +a.slice(6); $("#simulador").innerHTML = htmlSimulador(d); return; }
      if (a.indexOf("quitaPC:") === 0) { var p = a.split(":"); guardarCampos(form); d[p[1]].splice(+p[2], 1); guardar(); return hojaIdea(id); }
      if (a === "foto+") return elegirFotos(function (ids) { guardarCampos(form); d.fotos = ids.concat(d.fotos || []).slice(0, 6); guardar(); pintar(); hojaIdea(id); });
      if (a.indexOf("fotox:") === 0) { guardarCampos(form); d.fotos = d.fotos.filter(function (f) { return f !== a.slice(6); }); guardar(); pintar(); return hojaIdea(id); }
      if (a.indexOf("fotoLugar:") === 0) { guardarCampos(form); d.fotos = ["lugar:" + a.slice(10) + "-" + FRANJA_FOTO[franja().id]].concat((d.fotos || []).filter(function (f) { return f.indexOf("lugar:") !== 0; })); guardar(); pintar(); return hojaIdea(id); }
      if (a === "archivar") { guardarCampos(form); cerrarHoja(); if (!d.archivada) arenaDe("archivar"); return cambiar(function () { d.archivada = !d.archivada; }, d.archivada ? "Idea recuperada" : "Idea archivada"); }
      if (a === "borrar") { cerrarHoja(); return cambiar(function () { S.ideas = S.ideas.filter(function (x) { return x.id !== id; }); }, "Idea borrada"); }
      if (a === "verObj") { cerrarHoja(); ui.tab = "objetivos"; pintar(true); return setTimeout(function () { hojaDetalleObjetivo(d.objetivoId); }, 280); }
      if (a === "convertir") { guardarCampos(form); guardar(); return convertirIdea(d); }
    },
    alEnviar: function (v, form) {
      var act = document.activeElement;
      if (act && act.name && act.name.indexOf("nuevo_") === 0) {
        var k = act.name.slice(6), t = act.value.trim(); if (!t) return;
        guardarCampos(form); d[k] = (d[k] || []).concat([t]); guardar(); return hojaIdea(id, '[name="nuevo_' + k + '"]');
      }
      guardarCampos(form); guardar(); pintar(); cerrarHoja();
    }
  });
}
function convertirIdea(d) {
  var meta = d.sim && d.sim.ini ? d.sim.ini : aCent(String(d.coste || "").replace(/[^\d.,]/g, "") || "0");
  hojaFormObjetivo(null, { _idea: d.id, clase: meta > 0 ? "dinero" : "vida", titulo: d.titulo, emoji: d.emoji, meta: meta || null, cuenta: "valor", fuente: { tipo: "total", ids: [] }, plazo: "sin", fecha: null, repite: null,
    porque: d.que || d.nota || "", pasos: d.paso && d.paso !== "—" ? [{ id: uid("p"), t: d.paso, hecho: false }] : [], color: 2, fotos: (d.fotos || []).slice(0, 1) });
}

/* ---------- Simulador «¿Y si lo hago?» ---------- */

var SIM_CAMPOS = [["ini", "Inversión inicial", 0, 30000000, 50000], ["mens", "Lo que pones cada mes", 0, 1000000, 5000], ["ventas", "Lo que entra cada mes", 0, 2000000, 5000], ["crec", "Crecen las ventas al año", -20, 100, 1]];
function htmlSimulador(d) {
  var sim = d.sim || { ini: 0, mens: 0, ventas: 0, crec: 0 };
  return '<div class="chips">' + [1, 3, 5, 10].map(function (h) { return '<button type="button" class="chip ' + (ui.horiz === h ? "on" : "") + '" data-h="horiz:' + h + '">' + h + (h === 1 ? " año" : " años") + "</button>"; }).join("") + "</div>" +
    SIM_CAMPOS.map(function (c) {
      var v = sim[c[0]] || 0, pctC = c[0] === "crec";
      return '<div class="sim-fila"><div class="sim-et"><span>' + c[1] + '</span><input class="importe sim-v" name="simv_' + c[0] + '" type="text" inputmode="decimal" value="' + (pctC ? numTexto(v) + " %" : centTexto(v).replace(/,00$/, "") + " €") + '" aria-label="' + c[1] + '"></div>' +
        '<input type="range" name="sim_' + c[0] + '" min="' + c[2] + '" max="' + c[3] + '" step="' + c[4] + '" value="' + Math.max(c[2], Math.min(c[3], v)) + '" aria-label="' + c[1] + '"></div>';
    }).join("") + '<div id="simGraf">' + graficaSim(sim) + "</div>" +
    '<p class="tiny">Simulación aproximada: cada mes suma lo que entra y resta lo que pones. Las ventas crecen con el porcentaje anual. No toca tus datos ni es una previsión.</p>';
}
function cambioSim(d, el, form) {
  var k = el.name.slice(4); d.sim = d.sim || { ini: 0, mens: 0, ventas: 0, crec: 0 };
  d.sim[k] = Number(el.value);
  var vi = form["simv_" + k]; if (vi) vi.value = k === "crec" ? numTexto(d.sim[k]) + " %" : centTexto(d.sim[k]).replace(/,00$/, "") + " €";
  $("#simGraf").innerHTML = graficaSim(d.sim); d.tocada = hoyISO(); guardarPronto();
}
/* Escribir una cifra exacta en lugar de arrastrar */
document.addEventListener("change", function (e) {
  var el = e.target; if (!el.name || el.name.indexOf("simv_") !== 0) return;
  var form = el.form, k = el.name.slice(5), r = form["sim_" + k];
  var v = k === "crec" ? parseNum(el.value.replace("%", "")) || 0 : aCent(el.value.replace("€", "") || "0");
  r.value = v; r.dispatchEvent(new Event("input", { bubbles: true }));
});
function graficaSim(sim) {
  var H = ui.horiz, M = H * 12, r = simularIdea(sim, H), cum = r.serie, cubre = null;
  for (var m = 1; m <= M; m++) { var v = sim.ventas * Math.pow(1 + (sim.crec || 0) / 100, (m - 1) / 12); if (cubre == null && sim.ventas > 0 && v >= sim.mens) { cubre = m; break; } }
  var mx = Math.max.apply(null, [0].concat(cum)), mn = Math.min.apply(null, [0].concat(cum)), rango = (mx - mn) || 1;
  var X = function (m) { return (m / M * 320).toFixed(1); }, Y = function (v) { return (8 + (mx - v) / rango * 124).toFixed(1); };
  var curva = cum.map(function (v, m) { return (m ? "L" : "M") + X(m) + " " + Y(v); }).join(" "), y0 = Y(0);
  var mesTxt = function (m) { var d = fechaDe(hoyISO()); d.setDate(1); d.setMonth(d.getMonth() + m); return MESES_L[d.getMonth()] + " " + d.getFullYear(); };
  var dur = function (m) { return m < 12 ? m + (m === 1 ? " mes" : " meses") : (m / 12).toFixed(m % 12 ? 1 : 0).replace(".", ",") + " años"; };
  var t = totales(S, ultimoCorte(S)).val, color = r.final >= 0 ? "#a8ffcf" : "#ff9f9f";
  return '<svg viewBox="0 0 320 140" width="100%" height="140" preserveAspectRatio="none" role="img" aria-label="Dinero acumulado del proyecto">' +
    '<line x1="0" x2="320" y1="' + y0 + '" y2="' + y0 + '" stroke="rgba(255,255,255,.25)" stroke-dasharray="3 4"/>' +
    '<path d="' + curva + " L320 " + y0 + " L0 " + y0 + 'Z" fill="' + rgba(color === "#a8ffcf" ? "#a8ffcf" : "#ff9f9f", 0.12) + '"/>' +
    '<path d="' + curva + '" fill="none" stroke="' + color + '" stroke-width="2.2" vector-effect="non-scaling-stroke"/>' +
    (r.recupera ? '<circle cx="' + X(r.recupera) + '" cy="' + y0 + '" r="4" fill="#fff"/>' : "") + "</svg>" +
    '<div class="tiny" style="display:flex;justify-content:space-between"><span>hoy</span><span>dinero acumulado del proyecto</span><span>' + mesTxt(M) + "</span></div>" +
    '<div class="partes dos">' +
    '<div><span class="k">Recuperas la inversión</span><b>' + (r.recupera ? esc(mesTxt(r.recupera)) : sim.ini ? "No en " + H + (H === 1 ? " año" : " años") : "—") + "</b><small>" + (r.recupera ? "en " + dur(r.recupera) : sim.ini ? "con estas cifras" : "sin inversión inicial") + "</small></div>" +
    '<div><span class="k">Resultado en ' + H + (H === 1 ? " año" : " años") + '</span><b class="num ' + sgn(r.final) + '">' + eurS(r.final) + "</b><small>" + (sim.ini && r.final > 0 ? "× " + ((r.final + sim.ini) / sim.ini).toFixed(1).replace(".", ",") + " lo invertido" : r.final < 0 ? "lo que te costaría" : "") + "</small></div>" +
    '<div><span class="k">Las ventas cubren los gastos</span><b>' + (cubre ? (cubre === 1 ? "Desde el principio" : esc(mesTxt(cubre))) : sim.mens ? "Todavía no" : "—") + "</b></div>" +
    '<div><span class="k">Hoy sale de tu patrimonio</span><b class="num">' + (t ? pct(Math.min(999, (sim.ini || 0) / t * 100)) : "—") + "</b><small>" + (t ? "te quedarían " + eur(Math.max(0, t - (sim.ini || 0))) : "") + "</small></div></div>";
}

Object.assign(ACC_EXTRA, {
  filtroIdeas: function (f) { ui.filtroIdeas = f; pintar(); },
  verIdea: function (id) { hojaIdea(id); },
  emojiCaptura: function () {
    var r = recientesEmoji().concat(["💡", "🚐", "🍷", "🌏", "🎸", "🏝️", "🤖", "🧀", "📚", "🏠", "🎨", "🚀"]).filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 24);
    abrirHoja("Elige un emoji", '<div class="rejilla-emoji grande">' + r.map(function (e) { return '<button type="button" data-h="e:' + e + '">' + e + "</button>"; }).join("") + "</div>" +
      campo("O escríbelo", '<input name="emoji" class="emoji-in" placeholder="🙂">'), {
      alAccion: function (a) { if (a.indexOf("e:") === 0) { ui.emojiCaptura = a.slice(2); cerrarHoja(); pintar(); setTimeout(function () { var i = $("#captura input"); if (i) i.focus(); }, 300); } },
      alEnviar: function (v) { var e = sacarEmojis(v.emoji || "")[0]; if (e) { ui.emojiCaptura = e; usarEmoji(e); } cerrarHoja(); pintar(); }
    });
  },
  olvido: function (x) {
    var p = x.split(":"), d = porId(S.ideas, p[1]); if (!d) return;
    if (p[0] === "viva") cambiar(function () { d.tocada = hoyISO(); }, "Sigue viva");
    if (p[0] === "archivar") arenaDe("archivar"), cambiar(function () { d.archivada = true; }, "Idea archivada");
    if (p[0] === "objetivo") convertirIdea(d);
  }
});

ACC_EXTRA.primeraIdea = function () { var f = $("#captura"); if (!f) return; f.scrollIntoView({ block: "center" }); f.idea.focus(); };
