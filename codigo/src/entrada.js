/* =========================================================================
   M1M0NEY 2 · Entrada cinemática «Gravedad» con dial (pantalla 14)
   Cada vez que se entra en la app (decisión de Joan, 24 nov 2026): al abrirla y al volver tras 5 minutos fuera.
   Un toque la salta. No sale con «reducir movimiento».
   Las partículas son tus familias: el dial muestra tu reparto real.
   ========================================================================= */

var COLORES_HEX = ["#8fe3ff", "#f0803f", "#23c48c", "#e0aa2e", "#e46a9c", "#3fae5a", "#9085e9", "#5aa9f0", "#f0705f", "#b5c74a", "#c98ae8", "#45c9c2", "#c2a184"];
var CINE_FIN = 4800;

function motivoCinematica() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || (S && S.settings.reducirMovimiento)) return null;
  if (!S || !S.settings.entradaVista) return "primera";
  if (versionGrande(S.settings.entradaVista) !== versionGrande(APP_VERSION)) return "version"; /* 2.19 · en las pequeñas, solo un punto en Ajustes › Novedades */
  var hoy = hoyISO();
  try { if (localStorage.getItem("m1m0ney2.logroDia") === hoy && localStorage.getItem("m1m0ney2.cineLogro") !== hoy) return "logro"; } catch (e) {}
  /* 2.4 · 3.6 [A10]: completa solo la primera vez del día (cambio de fecha local desde la última apertura). */
  try { if (localStorage.getItem("m1m0ney2.ultimaApertura") !== hoy) return "dia"; } catch (e) {}
  return null;
}
/* Reparto para el dial: hasta 4 familias reales; sin datos, un dial neutro sin etiquetas. */
function familiasDial(privado) {
  var uc = privado ? null : ultimoCorte(S); /* con cerrojo, antes de desbloquear no se enseña tu reparto real */
  var g = uc ? agrupar(S, uc, "familia").filter(function (x) { return x.val > 0; }) : [];
  if (!g.length) return { fam: [["#8fe3ff", 40, ""], ["#45c9c2", 25, ""], ["#c2a184", 20, ""], ["#e0aa2e", 15, ""]], etiquetas: false };
  var top = g.slice(0, 4), resto = g.slice(4).reduce(function (a, x) { return a + x.peso; }, 0);
  var fam = top.map(function (x, i) { return [COLORES_HEX[x.grupo.color || 0] || COLORES_HEX[(i % 12) + 1], x.peso, x.grupo.nombre]; });
  if (resto > 0.5) fam[fam.length - 1] = [fam[fam.length - 1][0], fam[fam.length - 1][1] + resto, fam[fam.length - 1][2] + " y otras"];
  var suma = fam.reduce(function (a, f) { return a + f[1]; }, 0);
  fam.forEach(function (f) { f[1] = f[1] / suma * 100; });
  return { fam: fam, etiquetas: true };
}
function htmlCine(privado) {
  var CX = 195, CY = 422, D = familiasDial(privado), FAM = D.fam;
  var bounds = [], acc = 0; FAM.forEach(function (f) { bounds.push(acc); acc += f[1]; });
  var etis = D.etiquetas ? FAM.map(function (fa, j) {
    var mid = -90 + (bounds[j] + fa[1] / 2) * 3.6, x = CX + 122 * Math.cos(mid * Math.PI / 180), y = CY + 122 * Math.sin(mid * Math.PI / 180);
    return '<span class="eti4" style="left:' + x.toFixed(0) + "px;top:" + y.toFixed(0) + "px;--d:" + (2.25 + j * 0.08).toFixed(2) + 's"><b class="num" style="color:' + fa[0] + '">' + Math.round(fa[1]) + " %</b><small>" + esc(fa[2]) + "</small></span>";
  }).join("") : "";
  var slot = function (l, d) { return '<span class="s"><span class="ap" style="--d:' + d + 's">' + l + "</span></span>"; };
  return '<div class="escena"><span class="linea1"></span>' +
    '<div class="grafico encoge"><svg class="hil" width="390" height="844" viewBox="0 0 390 844" aria-hidden="true">' +
    '<circle class="draw" cx="195" cy="422" r="96" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="1" pathLength="100" transform="rotate(-90 195 422)" style="--d:1.85s;--dur:.7s"/>' +
    '<circle class="draw" cx="195" cy="422" r="52" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="1" pathLength="100" transform="rotate(90 195 422)" style="--d:1.95s;--dur:.7s"/></svg>' +
    '<span class="lente4 vidrio-c"><span class="k" style="font-size:8.5px;letter-spacing:.18em">Portfolio</span></span></div>' + etis +
    '<span class="impacto"></span><div class="marca">' + slot("M", 4.1) + '<span class="s"><span class="aguja" style="text-shadow:0 0 14px var(--accent)">1</span></span>' + slot("M", 4.16) +
    '<span class="s"><svg width="26" height="26" viewBox="-13 -13 26 26" aria-hidden="true" style="overflow:visible"><circle class="pulso glow" cx="0" cy="0" r="9.5" fill="none" stroke="var(--accent)" stroke-width="3"/></svg></span>' +
    slot("N", 4.22) + slot("E", 4.28) + slot("Y", 4.34) + '</div></div><span class="skip">Toca para saltar</span>';
}
/* 2.22 · La arena llega de todas partes, forma el dial con tu reparto y se recoge en el «0» del nombre */
function arenaCine(c, privado) {
  var FAM = familiasDial(privado).fam, l = new ARENA.Lienzo("arena-cine"), R0 = Math.random; c.firstChild.appendChild(l.c); l.medir(390, 844); l.iniciar();
  var partes = FAM.map(function (f) { return [Math.max(0, COLORES_HEX.indexOf(f[0])), f[1]]; }), n = new ARENA.Nube(10000); n.org = [195 - 86.6, 422 - 86.6]; ARENA.F.aro(n, 173.2, 173.2, { partes: partes }, false);
  for (var i = 0; i < n.n; i++) { var a = R0() * Math.PI * 2, d = 300 + R0() * 260, k = i * 8; n.f[k] = 86.6 + Math.cos(a) * d; n.f[k + 1] = 86.6 + Math.sin(a) * d * 1.35; n.f[k + 3] = 1.7; n.f[k + 4] = n.a[i * 12 + 8]; n.f[k + 5] = 0; }
  n.t0 = .1; n.dur = 1.35; n.ret = .55; n.lenta = .6; l.N = { d: n }; l.despertar();
  setTimeout(function () { if (!l.c.isConnected) return; var z = new ARENA.Nube(10000); z.org = [195 - 11.2, 422 - 11.2]; ARENA.F.aro(z, 22.4, 22.4, { partes: partes }, false); z.desde(n, l.t, 0, n.org[0] - z.org[0], n.org[1] - z.org[1]); z.t0 = l.t; z.dur = .62; z.ret = .2; l.soltar(n); l.N = { d: z }; l.despertar(); }, 3080);
  return function () { l.vivo = false; try { var e = l.gl && l.gl.getExtension("WEBGL_lose_context"); if (e) e.loseContext(); } catch (e) {} };
}
/* ---------- Sonido de la entrada ----------
   Original, sintetizado en el momento con Web Audio: ni archivos ni nada de fuera (funciona en modo avión).
   En re mayor, como una pequeña pieza: colchón que crece y brillos mientras las partículas se juntan, acorde al
   formarse el dial, campana al aparecer la lente, aliento hacia el golpe, silencio, golpe (grave + metal afinado)
   cuando cae el «1» y el acorde que se queda flotando en calma mientras entra la app. Sincronizado (4,8 s).
   En iPhone: una web no puede sonar hasta que la tocas una vez, y el interruptor de silencio la calla. */
var _audio = null;
function contextoAudio() {
  var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  if (!_audio) { try { _audio = new AC(); } catch (e) { return null; } }
  return _audio;
}
/* El primer toque en la app desbloquea el sonido para las siguientes entradas (regla de Safari). */
["pointerdown", "touchend", "keydown"].forEach(function (t) {
  document.addEventListener(t, function () { var a = contextoAudio(); if (a && a.state !== "running") a.resume().catch(function () {}); }, { passive: true, capture: true });
});
function sonidoEntradaActivo() { return !!(S && S.settings.sonidoEntrada !== false); }
function sonarEntrada(Aext) {
  if (!Aext && !sonidoEntradaActivo()) return null;
  var A = Aext || contextoAudio(); if (!A) return null;
  if (!Aext && A.state !== "running") {
    /* El audio aún no está listo (app recién abierta, o iOS lo tenía en pausa al volver). Se intenta arrancar,
       pero solo suena si llega a tiempo: nunca segundos después, descolocado de la animación
       (antes, el primer toque en la app soltaba de golpe un sonido que se había quedado esperando). */
    var cancel = false, stop = null, pedido = performance.now();
    A.resume().then(function () {
      if (!cancel && A.state === "running" && performance.now() - pedido < ENTRADA_TOLERANCIA) stop = vigilarSonido(A, reproducirEntrada(A));
    }).catch(function () {});
    setTimeout(function () { if (!stop) cancel = true; }, ENTRADA_TOLERANCIA);
    return function () { cancel = true; if (stop) stop(); };
  }
  return vigilarSonido(A, reproducirEntrada(A));
}
/* Imagen y sonido van atados: el sonido solo puede oírse mientras la animación está en pantalla.
   Cada cuarto de segundo se compara el reloj del audio con el de la pantalla. Si el audio no avanza
   (iOS a veces dice que está en marcha pero lo tiene congelado hasta que tocas) o se queda atrás,
   se corta del altavoz al momento: esa vez la entrada va sin sonido, pero nunca suena descolocada. */
var SONIDO_DESFASE = 0.15;
function vigilarSonido(A, parar) {
  var a0 = A.currentTime, p0 = performance.now(), cortado = false, base = null;
  var corta = function () { if (cortado) return; cortado = true; clearInterval(iv); parar(0.05); };
  var iv = setInterval(function () {
    var real = (performance.now() - p0) / 1000, audio = A.currentTime - a0, d = real - audio;
    if (base == null && audio > 0.02) base = d; /* el audio ya anda: su retraso de arranque (unas centésimas) es la referencia */
    if (A.state !== "running" || (base == null && real > 0.4) || d > 0.4 || (base != null && d - base > SONIDO_DESFASE)) corta();
    if (real > 9) { clearInterval(iv); document.removeEventListener("visibilitychange", oculta); }
  }, 250);
  var oculta = function () { if (document.hidden) corta(); };
  document.addEventListener("visibilitychange", oculta);
  return function (seg) { clearInterval(iv); document.removeEventListener("visibilitychange", oculta); if (!cortado) { cortado = true; parar(seg); } };
}
var ENTRADA_TOLERANCIA = 250, _bufs = null;
/* ---------- Sonidos de momentos con motivo (foto del mes guardada, objetivo logrado) ----------
   Siempre nacen de un toque tuyo (Guardar, Celebrar), así que el móvil deja sonar al momento.
   Cortos (1–2 s), con la misma tonalidad que la entrada y el mismo vigilante: si el audio no arranca
   a tiempo, ese momento va en silencio; nunca suena después. */
function sonarMomento(tipo) {
  if (!sonidoEntradaActivo()) return null;
  var A = contextoAudio(); if (!A) return null;
  if (A.state === "running") return vigilarSonido(A, tocarMomento(A, tipo));
  var cancel = false, stop = null, pedido = performance.now();
  A.resume().then(function () { if (!cancel && A.state === "running" && performance.now() - pedido < 150) stop = vigilarSonido(A, tocarMomento(A, tipo)); }).catch(function () {});
  setTimeout(function () { if (!stop) cancel = true; }, 150);
  return function () { cancel = true; if (stop) stop(); };
}
function tocarMomento(A, tipo) {
  var t0 = A.currentTime + 0.02, B = buffersEntrada(A);
  var bus = A.createGain(); bus.gain.value = 0.9;
  var lim = A.createDynamicsCompressor(); lim.threshold.value = -6; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.15;
  var sala = A.createConvolver(); sala.buffer = B.ir; var salaG = A.createGain(); salaG.gain.value = 0.25;
  bus.connect(lim); lim.connect(A.destination); sala.connect(salaG); salaG.connect(lim);
  /* campana: fundamental + parciales inarmónicos suaves, ataque corto y caída exponencial */
  function campana(f, t, vol, dur) {
    [[1, 1], [2.01, 0.32], [3.02, 0.12], [4.17, 0.05]].forEach(function (p) {
      var o = A.createOscillator(), g = A.createGain(); o.type = "sine"; o.frequency.value = f * p[0];
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * p[1], t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * (p[0] === 1 ? 1 : 0.55));
      o.connect(g); g.connect(bus); g.connect(sala); o.start(t); o.stop(t + dur + 0.05);
    });
  }
  if (tipo === "logro") {
    [[587.33, 0], [739.99, 0.11], [880, 0.22], [1174.66, 0.36]].forEach(function (n, i) { campana(n[0], t0 + n[1], i === 3 ? 0.22 : 0.16, i === 3 ? 1.8 : 0.9); });
    /* brillo: unas chispas agudas muy bajitas que acompañan a las estrellas */
    for (var k = 0; k < 7; k++) campana([2349.32, 2637.02, 2959.96][k % 3], t0 + 0.42 + k * 0.07, 0.025, 0.35);
  } else {
    campana(587.33, t0, 0.17, 0.8); campana(880, t0 + 0.13, 0.15, 1.1);
  }
  return function parar(seg) {
    seg = seg || 0.1; var ahora = A.currentTime;
    try { bus.gain.cancelScheduledValues(ahora); bus.gain.setValueAtTime(bus.gain.value, ahora); bus.gain.exponentialRampToValueAtTime(0.0001, ahora + seg); } catch (e) {}
    setTimeout(function () { try { lim.disconnect(); } catch (e) {} }, seg * 1000 + 100);
  };
}

/* Sala y ruido de la pieza, calculados una vez (durante el logo) para que el sonido arranque a la vez que la imagen. */
function buffersEntrada(A) {
  if (_bufs && _bufs.A === A) return _bufs;
  var R = Math.random, n = Math.floor(A.sampleRate * 3.2), ir = A.createBuffer(2, n, A.sampleRate), pre = Math.floor(A.sampleRate * 0.02);
  for (var ch = 0; ch < 2; ch++) { var d = ir.getChannelData(ch); for (var i = pre; i < n; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - (i - pre) / (n - pre), 2.8); }
  var bf = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d2 = bf.getChannelData(0); for (var j = 0; j < d2.length; j++) d2[j] = R() * 2 - 1;
  _bufs = { A: A, ir: ir, ruido: bf };
  return _bufs;
}
function prepararAudio() {
  if (!sonidoEntradaActivo()) return;
  var A = contextoAudio(); if (!A) return;
  try { buffersEntrada(A); } catch (e) {}
  if (A.state !== "running") A.resume().catch(function () {});
}
/* La pieza, en re mayor (tonalidad cálida, como la app): crece, se ordena, golpea y se resuelve en calma. */
function reproducirEntrada(A) {
  var t0 = A.currentTime + 0.05, R = Math.random;
  var hz = { D1: 36.71, D2: 73.42, A2: 110, D3: 146.83, Fs3: 185, A3: 220, D4: 293.66, Fs4: 369.99, A4: 440, D5: 587.33, E5: 659.26, Fs5: 739.99, A5: 880, B5: 987.77, D6: 1174.66, E6: 1318.51 };
  /* Mezcla: bus → compresor suave → limitador → salida. Reverb estéreo con pre-retardo y sin agudos chillones. */
  var bus = A.createGain(); bus.gain.value = 0.9;
  var comp = A.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.3;
  var lim = A.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12;
  bus.connect(comp); comp.connect(lim); lim.connect(A.destination);
  var B = buffersEntrada(A), sala = A.createConvolver();
  sala.buffer = B.ir; var salaLp = A.createBiquadFilter(); salaLp.type = "lowpass"; salaLp.frequency.value = 5500;
  var salaG = A.createGain(); salaG.gain.value = 0.42; sala.connect(salaLp); salaLp.connect(salaG); salaG.connect(bus);
  var ruido = B.ruido;
  var pan = function (v) { if (!A.createStereoPanner) return null; var p = A.createStereoPanner(); p.pan.value = v; return p; };
  /* salida de una voz: (paneo) → bus y, si se pide, a la sala */
  var salida = function (nodo, panV, envio) {
    var p = panV ? pan(panV) : null, ult = nodo; if (p) { nodo.connect(p); ult = p; }
    ult.connect(bus); if (envio) { var g = A.createGain(); g.gain.value = envio; ult.connect(g); g.connect(sala); }
  };
  var env = function (g, t, a, pico, r) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pico, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + r); };
  var osc = function (tipo, f, det) { var o = A.createOscillator(); o.type = tipo; o.frequency.value = f; if (det) o.detune.value = det; return o; };

  /* 1 · Colchón que crece mientras todo se junta (0 – 3,95 s), con el filtro abriéndose */
  [["D2", -0.25], ["A2", 0.25], ["D3", -0.1], ["Fs3", 0.15]].forEach(function (v) {
    var lp = A.createBiquadFilter(), g = A.createGain();
    lp.type = "lowpass"; lp.Q.value = 0.8; lp.frequency.setValueAtTime(180, t0); lp.frequency.exponentialRampToValueAtTime(1700, t0 + 3.6);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.055, t0 + 2.9); g.gain.setValueAtTime(0.055, t0 + 3.85); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.97);
    [-7, 7].forEach(function (det) { var o = osc("sawtooth", hz[v[0]], det); o.connect(lp); o.start(t0); o.stop(t0 + 4.0); });
    lp.connect(g); salida(g, v[1], 0.5);
  });
  /* grave profundo que sube por debajo */
  (function () { var o = osc("sine", hz.D1), g = A.createGain(); g.gain.setValueAtTime(0.0001, t0 + 0.4); g.gain.exponentialRampToValueAtTime(0.22, t0 + 3.8); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.96); o.connect(g); salida(g, 0, 0); o.start(t0 + 0.4); o.stop(t0 + 4); })();

  /* 2 · Brillos: cada partícula, una nota de la escala pentatónica, repartidas a izquierda y derecha (0,3 – 1,9 s) */
  var notas = [hz.D5, hz.E5, hz.Fs5, hz.A5, hz.B5, hz.D6];
  for (var k = 0; k < 26; k++) (function (k) {
    var x = k / 25, t = t0 + 0.3 + 1.55 * Math.pow(x, 0.7) + R() * 0.03, o = osc("sine", notas[Math.floor(R() * notas.length)]), g = A.createGain();
    env(g, t, 0.003, 0.012 + 0.022 * x, 0.28); o.connect(g); salida(g, R() * 1.6 - 0.8, 0.6); o.start(t); o.stop(t + 0.35);
  })(k);
  /* 3 · El dial queda formado (1,9 s): un acorde pulsado, suave */
  [hz.D4, hz.A4].forEach(function (f, k2) { var t = t0 + 1.9, o = osc("triangle", f), g = A.createGain(); env(g, t, 0.004, 0.05 - k2 * 0.015, 0.7); o.connect(g); salida(g, k2 ? 0.2 : -0.2, 0.4); o.start(t); o.stop(t + 0.8); });
  /* 4 · Aparece la lente (2,05 s): campana de cristal */
  [[hz.A5, 0.06], [hz.E6, 0.035], [hz.A5 * 2.76, 0.012]].forEach(function (p) { var t = t0 + 2.05, o = osc("sine", p[0]), g = A.createGain(); env(g, t, 0.003, p[1], 1.7); o.connect(g); salida(g, 0.1, 0.8); o.start(t); o.stop(t + 1.8); });
  /* 5 · Se encoge el gráfico: aliento que crece hacia el golpe (3,1 – 3,95 s) y corte seco: un instante de silencio */
  (function () { var r = A.createBufferSource(), hp = A.createBiquadFilter(), g = A.createGain(); r.buffer = ruido;
    hp.type = "highpass"; hp.Q.value = 0.9; hp.frequency.setValueAtTime(500, t0 + 3.1); hp.frequency.exponentialRampToValueAtTime(7000, t0 + 3.93);
    g.gain.setValueAtTime(0.0001, t0 + 3.1); g.gain.exponentialRampToValueAtTime(0.16, t0 + 3.92); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.96);
    r.connect(hp); hp.connect(g); salida(g, 0, 0.3); r.start(t0 + 3.1); r.stop(t0 + 3.98); })();

  /* 6 · El golpe al caer el «1» (4,03 s) */
  var T = t0 + 4.03;
  (function () { /* grave que cae, con un punto de saturación */
    var o = osc("sine", 68), sh = A.createWaveShaper(), g = A.createGain(), curva = new Float32Array(1024);
    for (var q = 0; q < 1024; q++) { var xx = q / 512 - 1; curva[q] = Math.tanh(2.2 * xx); } sh.curve = curva;
    o.frequency.setValueAtTime(68, T); o.frequency.exponentialRampToValueAtTime(36, T + 0.7);
    env(g, T, 0.004, 0.8, 1.5); o.connect(sh); sh.connect(g); salida(g, 0, 0.15); o.start(T); o.stop(T + 1.6); })();
  /* metal afinado en re: notas del acorde con un pelo de desafinación, como una placa grande */
  [[hz.D3, 1, 0.12, 2.0], [hz.A3, 1.003, 0.08, 1.6], [hz.D4, 0.997, 0.07, 1.4], [hz.Fs4, 1.006, 0.045, 1.1], [hz.D5, 1.011, 0.03, 0.8], [hz.D3 * 2.76, 1, 0.02, 0.6]].forEach(function (p, k3) {
    var o = osc(k3 ? "sine" : "triangle", p[0] * p[1]), g = A.createGain(); env(g, T, 0.002, p[2], p[3]); o.connect(g); salida(g, (k3 % 2 ? 0.25 : -0.25), 0.9); o.start(T); o.stop(T + p[3] + 0.1);
  });
  (function () { /* chasquido inicial */ var r = A.createBufferSource(), bp = A.createBiquadFilter(), g = A.createGain(); r.buffer = ruido;
    bp.type = "bandpass"; bp.frequency.value = 2400; bp.Q.value = 0.7; env(g, T, 0.001, 0.3, 0.07); r.connect(bp); bp.connect(g); salida(g, 0, 0.6); r.start(T); r.stop(T + 0.1); })();
  /* 7 · Las letras entran de izquierda a derecha: toques digitales que van del oído izquierdo al derecho */
  [4.1, 4.16, 4.22, 4.28, 4.34].forEach(function (dl, i2) { var t = t0 + dl, o = osc("sine", 2637), g = A.createGain(); env(g, t, 0.001, 0.022, 0.05); o.connect(g); salida(g, -0.6 + i2 * 0.3, 0.2); o.start(t); o.stop(t + 0.07); });
  /* 8 · Resolución: el acorde de re mayor se queda flotando y se apaga en calma (4,1 – 7 s) */
  (function () { var lp = A.createBiquadFilter(), g = A.createGain(); lp.type = "lowpass"; lp.frequency.value = 2200;
    g.gain.setValueAtTime(0.0001, t0 + 4.1); g.gain.exponentialRampToValueAtTime(0.07, t0 + 4.6); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 7.0);
    [[hz.D3, "triangle", -0.3], [hz.A3, "sine", 0.3], [hz.Fs4, "sine", -0.15], [hz.A4, "sine", 0.15]].forEach(function (v) {
      var o = osc(v[1], v[0], R() * 6 - 3), pv = pan(v[2]); if (pv) { o.connect(pv); pv.connect(lp); } else o.connect(lp); o.start(t0 + 4.1); o.stop(t0 + 7.05); });
    lp.connect(g); salida(g, 0, 0.7); })();

  /* Parar (al saltar la entrada): baja en 0,15 s y se desconecta */
  /* La desconexión va por el reloj de la pantalla, no por el del audio: aunque iOS congele el audio,
     a la hora dicha el sonido queda cortado del altavoz y ya no puede aparecer más tarde. */
  return function parar(seg) {
    seg = seg || 0.15;
    var ahora = A.currentTime;
    try { bus.gain.cancelScheduledValues(ahora); bus.gain.setValueAtTime(bus.gain.value, ahora); bus.gain.exponentialRampToValueAtTime(0.0001, ahora + seg); } catch (e) {}
    setTimeout(function () { try { lim.disconnect(); } catch (e) {} }, seg * 1000 + 100);
  };
}

/* ---------- La entrada completa: logo 1,5 s → animación con sonido y tacto → cerrojo con Face ID solo ----------
   Decisiones de Joan (25 nov 2026): Face ID / huella DESPUÉS de la animación y sin tener que tocar nada.
   Con cerrojo, la animación no enseña tu reparto real. */
/* Decisión de Joan (25 nov): sin «Toca para entrar». Solo los 1,5 s del logo. En iPhone, sin un toque previo
   el sonido no puede sonar al abrir la app; sí suena al volver a ella sin haberla cerrado. */
function necesitaToque() { return false; }
/* Pantalla de carga: fondo negro y el logo en el centro (como cualquier app al abrirse). Si hace falta un toque
   para que la entrada suene y vibre, debajo del logo aparece «Toca para entrar»; si no, sigue sola. */
var LOGO_M = '<div class="logo-m">M1M<span class="cero-m"></span>NEY</div>';
function pantallaLogo(ms, conToque, seguir) {
  var p = document.getElementById("puerta") || document.createElement("div");
  p.id = "puerta"; p.className = ""; p.innerHTML = LOGO_M + '<div class="pide-m"><span class="anillo-p"></span><span class="txt-p">Toca para entrar</span></div>';
  if (!p.parentNode) document.body.appendChild(p);
  /* 2.27 · Primero se pinta el logo; el sonido se prepara justo después (antes retrasaba la primera imagen) */
  requestAnimationFrame(function () { setTimeout(function () { try { prepararAudio(); } catch (e) {} }, 0); });
  var corta = ms <= 300, hecho = false;
  p.classList.toggle("corta", corta);
  var salir = function () { p.classList.add("fuera"); setTimeout(function () { p.remove(); }, corta ? 320 : 450); };
  /* Un toque salta siempre el logo. */
  if (!conToque) p.onclick = function () { if (hecho) return; hecho = true; clearTimeout(tl); seguir(); salir(); };
  var tl = setTimeout(function () {
    if (!conToque) { if (hecho) return; hecho = true; seguir(); return salir(); }
    p.classList.add("pide"); p.setAttribute("role", "button"); p.setAttribute("aria-label", "Toca para entrar");
    p.onclick = function () {
      p.onclick = null;
      var a = contextoAudio(); if (a && a.state !== "running") a.resume().catch(function () {});
      seguir(); salir();
    };
  }, Math.max(0, ms));
}
function secuenciaEntrada(motivo, alFinal, msLogo) {
  var conLlave = !!cerrojoConf();
  var fin = function () {
    if (conLlave) {
      var c = document.getElementById("cerrojo");
      if (c && _cerrado) { c.classList.remove("tras-cine"); if (window._bioAuto) window._bioAuto(); }
      else cerrar({ auto: true });
    }
    if (alFinal) alFinal();
  };
  var cine = function () { if (!motivo) return fin(); entradaCine(motivo, fin, { privado: conLlave }); };
  pantallaLogo(msLogo == null ? 1500 : msLogo, !!motivo && necesitaToque(), cine);
}
/* Al volver a la app tras un rato fuera también se entra: animación y, después, el cerrojo. */
var _fueraDesde = null, CINE_VUELTA_MIN = 5;
document.addEventListener("visibilitychange", function () {
  if (document.hidden) { _fueraDesde = Date.now(); return; }
  var msFuera = _fueraDesde ? Date.now() - _fueraDesde : 0, fuera = msFuera >= CINE_VUELTA_MIN * 60000; _fueraDesde = null;
  var conf = typeof cerrojoConf === "function" ? cerrojoConf() : null;
  if (conf && msFuera > (conf.minutos || 5) * 60000) return; /* con cerrojo vencido la app se recarga: animación y Face ID solos */
  if (!fuera || !S || !S.onboarded || document.getElementById("cine") || document.getElementById("mesaapp") || document.getElementById("patio") || document.getElementById("puerta") || !$("#flujo").hidden) return;
  setTimeout(function () { /* deja que el cerrojo se cierre primero; se esconde hasta que acabe la animación */
    var m = motivoCinematica(); if (!m) return;
    var c = document.getElementById("cerrojo"); if (c && typeof _cerrado !== "undefined" && _cerrado) c.classList.add("tras-cine");
    secuenciaEntrada(m, function () { pintar(true); }, 1500);
  }, 0);
});
var _cinePendiente = false;
function cineTrasAbrir() { if (!_cinePendiente) return; _cinePendiente = false; var m = motivoCinematica(); if (m && S && S.onboarded) entradaCine(m, function () { pintar(true); }); }
function entradaCine(motivo, alTerminar, opciones) {
  opciones = opciones || {};
  if (document.getElementById("cine")) return;
  if (document.getElementById("patio") || document.getElementById("mesaapp")) { if (alTerminar) alTerminar(); return; } /* con el campo abierto no hay cinemática */
  var c = document.createElement("div"); c.id = "cine"; c.className = "cn"; c.setAttribute("role", "img"); c.setAttribute("aria-label", "M1M0NEY");
  c.innerHTML = htmlCine(opciones.privado);
  document.body.appendChild(c);
  document.body.classList.add("en-cine");
  var inicio = Date.now();
  var ajustar = function () { var k = Math.min(window.innerWidth / 390, window.innerHeight / 844) * 1.0; c.firstChild.style.transform = "translate(-50%,-50%) scale(" + Math.max(0.7, Math.min(1.6, k)) + ")"; };
  ajustar(); window.addEventListener("resize", ajustar);
  var apagar = arenaCine(c, opciones.privado);
  var hecho = false, t = setTimeout(salir, CINE_FIN), parar = sonarEntrada();
  var golpes = []; /* 2.4 · 3.5 [M14]: sin vibración en la cinemática; solo vibran los toques */
  function salir() {
    if (hecho) return; hecho = true; clearTimeout(t); golpes.forEach(clearTimeout);
    /* Saltada: el sonido se corta ya. Si termina sola, la resolución final sigue sonando (2 s más) bajo el mismo vigilante. */
    if (parar && Date.now() - inicio < CINE_FIN - 100) parar(0.15);
    if (!S.settings.entradaVista) S.settings.novedadesVista = APP_VERSION; /* primera vez: no hay nada «nuevo» que contar */
    S.settings.entradaVista = APP_VERSION;
    if (motivo === "logro") try { localStorage.setItem("m1m0ney2.cineLogro", hoyISO()); } catch (e) {}
    try { localStorage.setItem("m1m0ney2.ultimaApertura", hoyISO()); } catch (e) {}
    guardar();
    /* Con cerrojo, su fondo es el de la animación: no se ve la pantalla de inicio entre una y otro. */
    c.classList.add("sale"); if (!opciones.privado) document.body.classList.remove("en-cine");
    window.removeEventListener("resize", ajustar);
    var kk = Math.max(0.7, Math.min(1.6, Math.min(window.innerWidth / 390, window.innerHeight / 844))); ARENA.semilla = { x: window.innerWidth / 2, y: window.innerHeight / 2, r: 9.6 * kk }; /* del «0» a la primera pantalla */
    setTimeout(function () { apagar(); c.remove(); }, 560);
    if (alTerminar) alTerminar();
  }
  c.onclick = salir;
  document.addEventListener("keydown", function k(e) { if (!hecho && (e.key === "Escape" || e.key === "Enter" || e.key === " ")) { salir(); } document.removeEventListener("keydown", k); });
}
