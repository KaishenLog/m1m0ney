/* =========================================================================
   2.22 · La arena: miles de granos de vidrio que dibujan tus datos.
   Un solo lienzo, dentro de lo que se desplaza (la app o la hoja abierta), pegado a su sitio.
   Cada dibujo es un hueco <span class="arena"> con su forma y sus datos: al pintar la pantalla, los granos van a él.
   La mueve la tarjeta gráfica (WebGL, sin librerías); si no hay, un lienzo normal con menos granos.
   2.29 · Lo que tiene suelo y final (tarros, columnas, rellenos de gráficos) cuaja en una masa viscosa; lo demás, los granos flotan muy juntos y dibujan la figura.
   Reglas: siempre agrupada, cada movimiento con un motivo, se frena sola y a los 20 s se para.
   ========================================================================= */
/* Los mismos colores para lo sólido que acompaña a la arena */
var ARENA_CSS = { 13: "#b8c6d8", 14: "#46acf0", 15: "#f8a030", 16: "#1cba86", 17: "#f45a66", 18: "#be70f4", 19: "#3a80ff" };
var _arenas = [], _arenaN = 0;

/* El hueco de un dibujo. clave: el mismo dibujo entre pintadas; principal: sus granos viajan de una pantalla a otra. */
function arena(forma, datos, op) {
  op = op || {}; _arenaN++;
  _arenas[_arenaN % 400] = { forma: forma, d: datos || {} };
  return '<span class="arena ' + (op.clase || "") + '" aria-hidden="true" data-ar="' + (_arenaN % 400) + '" data-k="' + (op.k || forma) + '"' + (op.principal ? ' data-principal="1"' : "") + (op.n ? ' data-n="' + op.n + '"' : "") + (op.estilo ? ' style="' + op.estilo + '"' : "") + "></span>";
}

var ARENA = (function () {
  var TAU = Math.PI * 2, MG = 110, AZ = [];
  (function () { var s = 11; for (var i = 0; i < 16000; i++) { s = (s * 16807) % 2147483647; AZ.push((s - 1) / 2147483646); } })();
  /* 0 y 1 reparten por igual, sin claros ni grumos; 2 es azar de verdad */
  var az = function (k, i) { return k === 2 ? AZ[i % 16000] : ((i + 1) * (k ? .5698402909980532 : .7548776662466927) + AZ[(i * 7 + k * 5003) % 16000] * .03) % 1; };
  function lz(a, b, t) { return a + (b - a) * t; }
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function suave(x) { x = cl(x); return x * x * (3 - 2 * x); }

  /* ---------- Los vidrios: un fondo, un cuerpo y una luz por color ---------- */
  function vidrio(hex) {
    var n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { return v / 255; }), m = (c[0] + c[1] + c[2]) / 3;
    var b = c.map(function (v) { return cl(m + (v - m) * 1.3) * .94; });
    return [b.map(function (v) { return v * v * .42; }), b, b.map(function (v) { return lz(v, 1, .74); })];
  }
  var MAT = COLORES_HEX.concat(["#b8c6d8", "#46acf0", "#f8a030", "#1cba86", "#f45a66", "#be70f4", "#3a80ff"]).slice(0, 20).map(vidrio);

  /* ---------- Una nube de granos ---------- */
  function Nube(n) { this.n = n; this.a = new Float32Array(n * 12); this.f = new Float32Array(n * 8); this.t0 = -9; this.dur = 1; this.ret = .4; this.tw = .7; this.fase = 0; this.lenta = .2; this.pos = [0, 0, 1, 0, 0]; this.org = [0, 0]; this.al = 1; this.gr = null; this.curva = 0; this.alto = 0; this.sucio = true; for (var i = 0; i < n; i++) this.f[i * 8 + 7] = az(2, i); }
  var P = Nube.prototype;
  P.pon = function (i, bx, by, hn, u, ox, oy, ph, s, c, al, g) { if (i >= this.n) return; s = s < .9 ? .9 : s > 1.2 ? 1.2 : s; var a = this.a, j = i * 12; a[j] = bx; a[j + 1] = by; a[j + 2] = hn; a[j + 3] = u; a[j + 4] = ox; a[j + 5] = oy; a[j + 6] = ph; a[j + 7] = s; a[j + 8] = c; a[j + 9] = al == null ? 1 : al; a[j + 10] = g || 0; a[j + 11] = cl(u * .75 + az(2, i) * .25); };
  P.tubo = function (i, x, y, nx, ny, r, u, s, c, al, g) { var q = r * (.5 + .5 * Math.sqrt(az(0, i))); this.pon(i, x, y, 0, u, nx * q, ny * q, az(1, i) * TAU, s, c, al, g); };
  P.bola = function (i, x, y, r, u, s, c, al, g) { var h = az(0, i) * 2 - 1, q = r * .95 * (.9 + .1 * az(2, i)), o = Math.sqrt(Math.max(0, 1 - h * h)); this.pon(i, x - .259 * h * q, y + .966 * h * q, h, u, .966 * o * q, .259 * o * q, az(1, i) * TAU, s, c, al, g); };
  P.nada = function (i, x, y) { for (; i < this.n; i++) this.pon(i, x, y, 0, 0, .1, 0, 0, .6, 13, 0); };
  /* La misma cuenta que hace la tarjeta gráfica: dónde está cada grano ahora (en las medidas de su hueco) */
  P.donde = function (i, t, en, o) {
    var a = this.a, j = i * 12, f = this.f, k = i * 8, p = this.pos, w = cl((t - this.t0 - a[j + 11] * this.ret) / this.dur), e = w * w * w * (w * (w * 6 - 15) + 10);
    var ph = a[j + 6] + this.fase * (.7 + .6 * f[k + 7]), ol = Math.hypot(a[j + 4], a[j + 5]) + 1e-5, g = 1 + en * 1.5 * Math.sin(a[j + 3] * 31 - t * 6.5), c = Math.cos(ph) * g, s = Math.sin(ph) * g, x = a[j] + a[j + 4] * c, y = a[j + 1] + a[j + 5] * c, z = ol * s, cg = Math.cos(p[3]), sg = Math.sin(p[3]), x1 = x * cg - y * sg, y1 = x * sg + y * cg, cx = Math.cos(p[4]), sx = Math.sin(p[4]);
    var X = p[0] + x1 * p[2], Y = p[1] + (y1 * cx - z * sx) * p[2], Z = (y1 * sx + z * cx) * p[2], dx = X - f[k], dy = Y - f[k + 1], m = Math.sin(Math.PI * w), q = m * .13 * Math.sin(a[j + 3] * 9 + f[k + 7] * 1.6);
    o[0] = f[k] + dx * e - dy * q - m * this.curva; o[1] = f[k + 1] + dy * e + dx * q - m * this.alto; o[2] = lz(f[k + 2], Z, e); o[3] = lz(f[k + 3], a[j + 7], e); o[4] = e < .5 ? f[k + 4] : a[j + 8]; o[5] = lz(f[k + 5], a[j + 9], e); o[6] = ol > .01 ? s * .5 + .5 : 1; return o;
  };
  /* Los granos de «otra» pasan a ser el punto de partida de esta (dx, dy: de un hueco al otro) */
  P.desde = function (otra, t, en, dx, dy) { var o = [], f = this.f, i, k; for (i = 0; i < this.n; i++) { var m = otra === this ? i : Math.floor(i * otra.n / this.n); otra.donde(m, t, en, o); k = i * 8; f[k] = o[0] + dx; f[k + 1] = o[1] + dy; f[k + 2] = o[2]; f[k + 3] = o[3]; f[k + 4] = o[4]; f[k + 5] = o[5] * otra.al; } this.sucio = true; };
  /* Sin nadie de quien venir, se recoge de los alrededores */
  P.deCerca = function () { for (var i = 0; i < this.n; i++) { var j = i * 12, k = i * 8, a = az(0, i) * TAU, d = 10 + az(1, i) * 34; this.f[k] = this.a[j] * this.pos[2] + this.pos[0] + Math.cos(a) * d * .6; this.f[k + 1] = this.a[j + 1] * this.pos[2] + this.pos[1] + 8 + d * .5; this.f[k + 2] = 0; this.f[k + 3] = .6; this.f[k + 4] = this.a[j + 8]; this.f[k + 5] = 0; } this.sucio = true; };

  /* ---------- Caminos ---------- */
  function camino(Q) { var T = [0], i; for (i = 1; i < Q.length; i++) T.push(T[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); return function (u) { var d = cl(u) * T[T.length - 1], i = 0; while (i < T.length - 2 && T[i + 1] < d) i++; var l = T[i + 1] - T[i] || 1, f = (d - T[i]) / l, dx = (Q[i + 1][0] - Q[i][0]) / l, dy = (Q[i + 1][1] - Q[i][1]) / l; return [lz(Q[i][0], Q[i + 1][0], f), lz(Q[i][1], Q[i + 1][1], f), -dy, dx]; }; }
  function marco(x, y, w, h, r, u) {
    var l = w - 2 * r, k = h - 2 * r, a = Math.PI * r / 2, d = ((u % 1) + 1) % 1 * (2 * l + 2 * k + 4 * a), z, L = [l, a, k, a, l, a, k, a], i = 0; while (i < 7 && d >= L[i]) { d -= L[i]; i++; }
    if (i === 0) return [x + r + d, y, 0, -1]; if (i === 2) return [x + w, y + r + d, 1, 0]; if (i === 4) return [x + w - r - d, y + h, 0, 1]; if (i === 6) return [x, y + h - r - d, -1, 0];
    z = d / r + [0, -.5, 0, 0, 0, .5, 0, 1][i] * Math.PI; return [(i < 4 ? x + w - r : x + r) + r * Math.cos(z), (i === 1 || i === 7 ? y + r : y + h - r) + r * Math.sin(z), Math.cos(z), Math.sin(z)];
  }
  function trazo(f) { var Q = []; for (var j = 0; j <= 40; j++) Q.push(f(j / 40)); return Q; }
  function hilera(n, i, m, Q, r0, r1, c, s, a0, a1, g) { var q = camino(Q); for (var j = 0; j < m; j++, i++) { var u = (j + .5) / m, e = q(u); n.tubo(i, e[0], e[1], e[2], e[3], lz(r0, r1, u), u, s || 1, c, lz(a0 == null ? 1 : a0, a1 == null ? 1 : a1, u), g); } return i; }
  function monton(n, i, m, x, y, r, c, al, s, g) { for (var j = 0; j < m; j++, i++) n.bola(i, x, y, r, .5, s || 1.1, c, al, g); return i; }
  function columna(n, i, m, x, y, h, r, c, g, s) { for (var j = 0; j < m; j++, i++) n.tubo(i, x, y - h * (j + .5) / m, 1, 0, r, j / m, s || 1.3, c, 1, g); return i; }
  /* Reparte n granos según [[color, parte], …] */
  function reparto(partes) { var s = partes.reduce(function (a, p) { return a + p[1]; }, 0) || 1, ac = 0, L = partes.map(function (p) { ac += p[1] / s; return ac; }); return function (u) { for (var k = 0; k < L.length; k++) if (u < L[k]) return k; return L.length - 1; }; }
  var NEUTRO = [[1, 1], [4, 1], [2, 1], [9, 1]];
  /* 2.23 · Un solo grano para toda la app: de 0,9 a 1,2. Donde hay más sitio van más granos, no granos más grandes. */
  function densidad(n, area) { return Math.max(.9, Math.min(1.2, Math.sqrt(area / n) * 1.28)); }
  function cuantos(w, h, pr) { var a = w * h; return Math.round(pr ? Math.max(12500, Math.min(17000, a * .25)) : Math.max(2400, Math.min(5400, a * .34))); }

  /* ---------- Las formas. w, h: el hueco; d: tus datos; V: cifras ocultas ---------- */
  var F = {
    /* d.partes: [[color, cuánto, grupo], …]. d.abre: el grupo desmontado (-1, todos): se aparta del aro y deja ver sus trozos */
    aro: function (n, w, h, d, V) {
      var q = V ? NEUTRO : d.partes, de = reparto(q), ab = V ? null : d.abre, r = Math.min(w, h) / 2 / (ab == null ? 1.17 : 1.25), s = densidad(n.n, TAU * r * r * .3) * .95, t = q.reduce(function (a, p) { return a + p[1]; }, 0) || 1, ini = [], ac = 0, G = {};
      q.forEach(function (p, k) { var g = p[2] == null ? k : p[2]; ini.push(ac); (G[g] = G[g] || [ac, 0])[1] = ac += p[1] / t; }); n.pos = [w / 2, h / 2, r, -Math.PI / 2, 0]; n.tw = .8;
      for (var i = 0; i < n.n; i++) {
        var u = (i + .5) / n.n, k = de(u), g = q[k][2] == null ? k : q[k][2], a = u * TAU, x = 0, y = 0, al = V ? 1 : q[k][3] || 1;
        if (ab != null && (ab < 0 || ab === g)) { var f = q[k][1] / t * TAU, hu = Math.min(.05, f * .3), m = (G[g][0] + G[g][1]) * Math.PI, solo = G[g][1] - G[g][0] > .97; a = ini[k] * TAU + hu / 2 + (a - ini[k] * TAU) * (1 - hu / f); if (!solo) { x = Math.cos(m) * .1; y = Math.sin(m) * .1; } }
        else if (d.sep && !V && q.length > 1) { var f2 = q[k][1] / t * TAU, h2 = Math.min(.06, f2 * .3); a = ini[k] * TAU + h2 / 2 + (a - ini[k] * TAU) * (1 - h2 / f2); }
        n.tubo(i, Math.cos(a) + x, Math.sin(a) + y, Math.cos(a), Math.sin(a), .132, u, s, q[k][0], al, Math.min(g, 11));
      }
    },
    avance: function (n, w, h, d) { /* aro que se completa en verde */
      var r = Math.min(w, h) / 2 / 1.17; n.pos = [w / 2, h / 2, r, -Math.PI / 2, 0]; n.tw = .8;
      for (var i = 0; i < n.n; i++) { var u = (i + .5) / n.n, a = u * TAU, ok = u < d.f; n.tubo(i, Math.cos(a), Math.sin(a), Math.cos(a), Math.sin(a), .132, u, ok ? 1.25 : .95, ok ? 16 : 13, ok ? 1 : .3); }
    },
    /* 2.23 · Relleno de un gráfico: debajo, lo tuyo; entre las dos líneas, el mercado (coral si te ha quitado). La línea la pone el gráfico, sólida.
       d.p: [[x, y de lo que vale, y de lo aportado], …] de 0 a 1 en el hueco; d.b: dónde está el suelo */
    capas: function (n, w, h, d) {
      var p = d.p, m = p.length, K = 56, zonas = [], tot = 0, b = (d.b == null ? 1 : d.b) * h, k, i = 0;
      var en = function (x, c) { var j = 1; while (j < m - 1 && p[j][0] < x) j++; var a = p[j - 1], z = p[j], q = cl((x - a[0]) / ((z[0] - a[0]) || 1)); return lz(a[c], z[c], q) * h; };
      var x0 = p[0][0], x1 = p[m - 1][0], dx = (x1 - x0) / K;
      for (k = 0; k < K; k++) { var x = x0 + dx * (k + .5), v = en(x, 1), a = en(x, 2), mer = Math.abs(a - v), suelo = Math.max(v, a), t = Math.max(0, b - suelo); zonas.push([x, Math.min(v, a), suelo, a < v ? 17 : 18, mer * 1.35, 0], [x, suelo, b, 19, t * .8, 1]); tot += mer * 1.35 + t * .8; }
      zonas.forEach(function (z, q) { var c = q === zonas.length - 1 ? n.n - i : Math.round(n.n * z[4] / (tot || 1)), alto = z[2] - z[1];
        for (var j = 0; j < c && i < n.n; j++, i++) { var f = az(0, i), y = 2 + f * Math.max(0, alto - 3.5); n.pon(i, (z[0] + (az(1, i) - .5) * dx) * w, z[1] + y, 0, z[0], .9, .8, az(2, i) * TAU, 1, z[3], .92); } });
      n.nada(i, w / 2, b - 4); n.tw = .28; var Z = []; /* la masa: justo entre las líneas; donde se cruzan, cambia de color */
      for (k = 1; k < m; k++) { var A = p[k - 1], B = p[k], da = A[2] - A[1], db = B[2] - B[1], cr = da * db < 0 ? da / (da - db) : 0, tr = cr ? [[A, [lz(A[0], B[0], cr), lz(A[1], B[1], cr), lz(A[1], B[1], cr)], da], [[lz(A[0], B[0], cr), lz(A[1], B[1], cr), lz(A[1], B[1], cr)], B, db]] : [[A, B, da + db]];
        tr.forEach(function (q) { var a = q[0], c = q[1], s0 = Math.max(a[1], a[2]) * h, s1 = Math.max(c[1], c[2]) * h; if (q[2]) Z.push([a[0] * w, Math.min(a[1], a[2]) * h, s0, c[0] * w, Math.min(c[1], c[2]) * h, s1, q[2] > 0 ? 18 : 17]); Z.push([a[0] * w, s0, Math.max(s0, b), c[0] * w, s1, Math.max(s1, b), 19]); }); }
      n.cuerpo = cuerpo(Z, b, w);
    },
    /* Capas una sobre otra. d.p: [[x, alto 0, alto 1, …], …] de abajo arriba, de 0 a 1; d.c: el color de cada capa */
    estratos: function (n, w, h, d) {
      var p = d.p, m = p.length, K = 56, zonas = [], tot = 0, i = 0, k, q, x0 = p[0][0], dx = (p[m - 1][0] - x0) / K; n.tw = .28;
      var en = function (x, c) { var j = 1; while (j < m - 1 && p[j][0] < x) j++; var a = p[j - 1], z = p[j]; return lz(a[c], z[c], cl((x - a[0]) / ((z[0] - a[0]) || 1))); };
      for (k = 0; k < K; k++) { var x = x0 + dx * (k + .5), y = 0; for (q = 0; q < d.c.length; q++) { var t = en(x, q + 1); if (t > .001) { zonas.push([x, y, t, d.c[q]]); tot += t; } y += t; } }
      zonas.forEach(function (z, v) { var c = v === zonas.length - 1 ? n.n - i : Math.round(n.n * z[2] / (tot || 1)), alto = Math.max(0, z[2] * h - 3); for (var j = 0; j < c && i < n.n; j++, i++) n.pon(i, (z[0] + (az(2, i) - .5) * dx) * w, h - z[1] * h - 1.5 - az(0, i) * alto, 0, z[0], .9, .8, az(1, i) * TAU, 1, z[3], .92); });
      n.nada(i, w / 2, h / 2); var Z = []; for (k = 1; k < m; k++) { var A = p[k - 1], B = p[k], y0 = h, y1 = h; for (q = 0; q < d.c.length; q++) { var t0 = y0 - A[q + 1] * h, t1 = y1 - B[q + 1] * h; if (A[q + 1] + B[q + 1] > .0005) Z.push([A[0] * w, t0, y0, B[0] * w, t1, y1, d.c[q]]); y0 = t0; y1 = t1; } } n.cuerpo = cuerpo(Z, h, w);
    },
    /* Un montón que se separa: cada parte, su color y su trozo */
    separa: function (n, w, h, d, V) {
      var q = V ? NEUTRO : d.partes.filter(function (x) { return x[1] > 0; }), t = q.reduce(function (a, x) { return a + x[1]; }, 0) || 1, hueco = q.length > 1 ? 9 : 0, r = Math.min(h / 2 - 2, 15), util = w - 4 - hueco * (q.length - 1), x = 2, i = 0; n.tw = .28;
      var largos = q.map(function (z) { return Math.max(r * .9, z[1] / t * util); }), sob = largos.reduce(function (a, z) { return a + z; }, 0) - util; largos[0] -= Math.max(0, sob);
      q.forEach(function (z, k) { var L = largos[k], c = k === q.length - 1 ? n.n - i : Math.round(n.n * L / util); for (var j = 0; j < c && i < n.n; j++, i++) { var u = (j + .5) / c, e = Math.min(1, Math.sqrt(Math.min(u * L, (1 - u) * L) / r + .06)); n.tubo(i, x + u * L, h / 2, 0, 1, r * e, u, 1.05, z[0], 1, k); } x += L + hueco; });
    },
    /* Una pieza por dentro: abajo lo que pusiste, encima lo que ha ganado */
    pieza: function (n, w, h, d, V) {
      var r = Math.min(w, h) / 2 - 3, q = V ? [[7, .7], [13, .3]] : d.partes, de = reparto(q); n.tw = .28;
      for (var i = 0; i < n.n; i++) { var u = (i + .5) / n.n, y = 1 - 2 * u, o = Math.sqrt(Math.max(0, 1 - y * y)), a = az(1, i) * TAU, s = r * (.86 + .14 * az(2, i)), k = de(u); n.pon(i, w / 2, h / 2 + y * s, -y, u, o * s, 0, a, 1.05, q[k][0], 1); }
    },
    linea: function (n, w, h, d, V) {
      var v = V ? [0, .2, .3, .45, .55, .7, .8, 1] : d.v, m = v.length, y = function (q) { return 8 + (1 - q) * (h - 24); }, q = camino(v.map(function (z, k) { return [3 + k / (m - 1) * (w - 14), y(z)]; })), nb = Math.min(800, n.n * .09 | 0), i; n.tw = .6;
      for (i = 0; i < n.n; i++) { var u = az(2, i), e = q(u); if (i >= n.n - nb) n.bola(i, w - 11, y(v[m - 1]), 6.2, 1, .95, 19); else if (i % 10 < 4) n.tubo(i, e[0], e[1], e[2], e[3], 1.7, u, .95, 19, 1); else { var k = az(0, i); k *= k; n.pon(i, e[0], e[1] + 2 + k * Math.max(0, h - 4 - e[1]), 0, u, 0, .8, az(1, i) * TAU, .85, 19, .6 * (1 - k * .8)); } }
    },
    /* Columnas apiladas: cada una, [[color, alto 0–1], …] */
    columnas: function (n, w, h, d, V) {
      var alto = d.justo ? h : h - 10, pie = d.justo ? h : h - 4, C = V && d.priv !== false ? d.c.map(function (c, k) { return [[(k % 9) + 1, .55]]; }) : d.c, m = C.length, paso = w / m, r = Math.min(17, paso * (d.g || .36)), tot = 0, i = 0; n.tw = .6;
      C.forEach(function (c) { c.forEach(function (x) { tot += Math.max(0, x[1]) + .012; }); });
      var s = densidad(n.n, tot * h * r * 2);
      var Z = []; C.forEach(function (c, k) { var y = pie, Tp = pie - c.reduce(function (z, x) { return z + (x[1] > 0 ? Math.max(2, x[1] * alto) : 0); }, 0), cx = paso * (k + .5); c.forEach(function (x) { if (!(x[1] > 0)) return; var a = Math.max(2, x[1] * alto); Z.push([cx - r, y - a, y, cx + r, y - a, y, x[0], r, Tp]); var q = Math.min(n.n - i, Math.round((x[1] + .012) / tot * n.n)); for (var j = 0; j < q; j++, i++) { var yy = y - a * (j + .5) / q, b = Math.max(0, 1 - (yy - Tp) / r); n.pon(i, cx + (az(0, i) * 2 - 1) * (r - 2.4) * (1 - b * b * .3), Math.max(Tp + 2, yy), 0, j / q, 1.6, .8, az(1, i) * TAU, 1, x[0], .92, k); } y -= a; }); });
      n.nada(i, w / 2, h - 6); n.cuerpo = cuerpo(Z, pie, w);
    },
    rios: function (n, w, h) { var i = 0, m = n.n / 3 | 0; n.tw = .6; for (var k = 0; k < 3; k++) i = hilera(n, i, m, trazo(function (u) { return [u * w, h * .5 + (k - 1) * lz(h * .27, 5, suave(u * 1.15)) + Math.sin(u * 7 + k * 2.1) * lz(8, 2, u)]; }), 3, 3, [19, 16, 18][k], .95, .1, 1); n.nada(i, w, h / 2); },
    curva: function (n, w, h) { var Y = h - 6, x = w * .6, y = Y - h * .5, i = hilera(n, 0, n.n * .42 | 0, trazo(function (u) { return [u * x, Y - h * .5 * Math.pow(u, 1.7)]; }), 1, 4.6, 14, .95, .15, 1); for (var k = 0; k < 3; k++) i = hilera(n, i, n.n * .11 | 0, [[x, y], [w - 2, y - h * .5 * (.06 + k * .32)]], 2.4, 1, 14, .9, .9, .1); i = monton(n, i, n.n - i, x, y, 10.5, 14); },
    /* Tarro: lleno es la meta; las capas, los colores de donde sale el dinero. El vidrio y la masa los pinta «vaso»; aquí, los granos de dentro */
    tarro: function (n, w, h, d, V) {
      var q = V ? NEUTRO : d.partes, pct = cl(d.pct), de = reparto(q), a = Math.min(w / 2 - 3, h * .36), k = a / 62, x = w / 2, pie = h - 7 * k, H = h - 34 * k - 3, T = Math.round(n.n * pct), R = 12 * k, t = q.reduce(function (z, p) { return z + p[1]; }, 0) || 1, ac = 0, i; n.tw = .2;
      for (i = 0; i < T; i++) { var u = (i + .5) / n.n, y = H * u, b = y < R ? R - Math.sqrt(R * R - (R - y) * (R - y)) : 0, l = a - b - 3.2; n.pon(i, x + (az(0, i) * 2 - 1) * l, Math.min(pie - b - 1, pie - 1 - y + (az(1, i) - .5) * 5), 0, u, 2.2, .9, az(2, i) * TAU, 1, q[de((i + .5) / T)][0], .92, 1); }
      for (; i < n.n; i++) n.pon(i, x + (az(0, i) - .5) * 9 * k, pie - 2, 0, 1, .1, 0, 0, .9, 13, 0, 1);
      n.vaso = { w: w, h: h, x: x, a: a, k: k, pie: pie, H: H, T: T, c: q.slice(0, 8).map(function (p) { ac += p[1] / t; return [p[0], ac]; }), meta: H * pct, niv: H * pct, cuaja: 0, m: [0, 0, 0, 0, 0, 0], cae: 0 };
    },
    /* Pasos: verde, hecho; ámbar, el siguiente; perla, lo que queda */
    pasos: function (n, w, h, d) {
      var m = Math.max(1, Math.min(12, d.n)), r = Math.min(h / 2 - 1, (w / m) / 2, 16), sube = d.sube ? Math.min(12, (h - 2 * r) / Math.max(1, m - 1)) : 0, c = n.n / m | 0, i = 0, s = densidad(c, 3.14 * r * r * 1.6); n.tw = .35;
      for (var j = 0; j < m; j++) { var he = j < d.h, si = j === d.h; i = monton(n, i, c, (d.sube ? (w - m * r * 2) : 0) + r + j * r * 2, (d.sube ? h - r - j * sube : h / 2), he || si ? r : r * .82, he ? 16 : si ? 15 : 13, he || si ? 1 : .36, s); } n.nada(i, r, h / 2);
    },
    /* Tu cielo: cada logro, una perla; un hilo las une por orden */
    cielo: function (n, w, h, d) {
      var Q = d.p.map(function (p) { return [p[0] * w, p[1] * h]; }), m = Q.length, r = d.r || Math.max(7, Math.min(17, w / m / 3.2)), hilo = m > 1 ? n.n * .24 | 0 : 0, i = 0; n.tw = .35;
      if (m > 1) i = hilera(n, 0, hilo, Q, 1.1, 1.1, 14, .85, .75, .75, 11); var c = (n.n - i) / Math.max(1, m) | 0; Q.forEach(function (q, k) { i = monton(n, i, c, q[0], q[1], d.ult && k === m - 1 ? r * 1.35 : r, 13, 1, densidad(c, 3.14 * r * r * 2), Math.min(10, k)); }); n.nada(i, w / 2, h / 2);
    },
    marcos: function (n, w, h) { var i = 0; n.tw = .5; [[w * .3, h * .52, w * .46, h * .84, -.12, 14], [w * .76, h * .48, w * .4, h * .74, .1, 13]].forEach(function (r) { var m = n.n / 2 | 0; for (var j = 0; j < m; j++, i++) { var b = marco(-r[2] / 2, -r[3] / 2, r[2], r[3], 12, j / m), c = Math.cos(r[4]), s = Math.sin(r[4]); n.tubo(i, r[0] + b[0] * c - b[1] * s, r[1] + b[0] * s + b[1] * c, b[2] * c - b[3] * s, b[2] * s + b[3] * c, 2, j / m, .9, r[5], 1); } }); n.nada(i, w / 2, h / 2); },
    semillas: function (n, w, h) { var i = monton(n, 0, n.n * .09 | 0, w * .1, h * .72, h * .065, 14); i = monton(n, i, n.n * .24 | 0, w * .33, h * .64, h * .14, 14); monton(n, i, n.n - i, w * .74, h * .52, h * .3, 14, 1, 1.25); n.tw = .35; },
    perla: function (n, w, h) { var r = Math.min(w, h) / 2 - 4; monton(n, 0, n.n, w / 2, h / 2, r, 13, 1, densidad(n.n, 3.14 * r * r * 1.7)); n.tw = .35; },
    bolas: function (n, w, h) { var m = n.n / 6 | 0, i = 0; for (var k = 0; k < 6; k++) i = monton(n, i, m, 9 + k * 21, h / 2, 8, 13, 1, 1.1); n.nada(i, 9, h / 2); n.tw = .35; },
    collar: function (n, w, h, d) { var q = d.partes ? (ARENA.velado ? NEUTRO : d.partes) : [[14, 1]], de = reparto(q); for (var i = 0; i < n.n; i++) { var u = (i + .5) / n.n, b = marco(4, 4, w - 8, h - 8, Math.min(h / 2 - 4, d.r || 28), u); n.tubo(i, b[0], b[1], b[2], b[3], 2.8, u, 1, q[de(u)][0], 1); } n.tw = .7; },
    /* Meses de vida: cada bola, un mes; cada fila, un año */
    meses: function (n, w, h, d) { var T = Math.max(1, Math.min(120, d.t)), por = 12, p = Math.min(w / por, h / Math.ceil(T / por)), i; if (d.por) { por = d.por; p = Math.min(w / por, h / Math.ceil(T / por)); } var c = n.n / T | 0, s = densidad(c, 3.14 * p * p * .42); for (i = 0; i < n.n; i++) { var m = Math.min(T - 1, i / c | 0); n.bola(i, p * (m % por + .5), p * (Math.floor(m / por) + .5), p / 2, m / T, s, m < d.s ? 16 : 19, 1); } n.tw = .35; },
    /* Balanza: a la izquierda, hoy; a la derecha, lo que pruebas */
    balanza: function (n, w, h, d, V) {
      var e = Math.min(w / 306, h / 200), cx = w / 2, py = 10 * e + 8, dif = d.b / (d.a || 1) - 1, an = -Math.max(-.16, Math.min(.16, dif * .9)), i = 0, g = Math.max(.72, e), sz = e < .8 ? .95 : 1.1, q = V ? NEUTRO : d.partes, de = reparto(q); n.tw = .2;
      if (V) an = .1;
      var Z = function (x, y) { return [cx + x * e, py + y * e]; }, lin = function (m, a, b, r, c, al) { i = hilera(n, i, m, [a, b], r, r, c, sz, al, al); }, K = n.n / 12000;
      lin(900 * K | 0, Z(0, 0), Z(0, 180), 3 * g, 13, .8); lin(450 * K | 0, Z(-38, 183), Z(38, 183), 3.4 * g, 13, .8);
      var X = 105 * Math.cos(an), Y = 105 * Math.sin(an), pl = [[-X, Y + 96], [X, -Y + 96]]; lin(800 * K | 0, Z(-X, Y), Z(X, -Y), 2.4 * g, 13, 1); i = monton(n, i, 300 * K | 0, cx, py, 7 * g, 14);
      pl.forEach(function (c, s) { var f = s ? Z(X, -Y) : Z(-X, Y); lin(170 * K | 0, f, Z(c[0] - 45, c[1]), .7 * g, 13, .6); lin(170 * K | 0, f, Z(c[0] + 45, c[1]), .7 * g, 13, .6); i = hilera(n, i, 400 * K | 0, trazo(function (u) { u = u * 2 - 1; return Z(c[0] + u * 46, c[1] + 6 * (1 - u * u)); }), 1.7 * g, 1.7 * g, 13, sz); });
      var may = Math.max(d.a, d.b) || 1, M = (n.n - i) / 2 | 0;
      pl.forEach(function (c, s) {
        var v = (s ? d.b : d.a) / may, falta = s && d.b < d.a ? 1 - v : 0, gana = s && d.b > d.a ? 1 - d.a / d.b : 0, tam = falta ? 1 : Math.cbrt(Math.max(.05, v));
        for (var j = 0; j < M; j++, i++) { var u = (j + .5) / M, t = 1 - Math.sqrt(1 - u), sep = u > 1 - falta, mas = gana && u > 1 - gana, k = de(cl(u / (1 - falta - gana || 1)) * .9999), r = 41 * tam * Math.pow(1 - t, .7) * (.3 + .7 * Math.sqrt(az(0, i))), p = Z(c[0], c[1] + 2 - 50 * tam * t), on = az(1, i) * TAU;
          n.pon(i, p[0], p[1] - (sep ? 9 * e : 0) + Math.sin(on * 2) * 1.2 * e, -.35, u, r * e, 0, on, e < .8 ? 1.1 : 1.6, sep ? d.col : mas ? 15 : q[k][0], sep && d.col === 13 ? .45 : 1); }
      }); n.nada(i, cx, py);
    }
  };

  /* ---------- Los programas de la tarjeta gráfica ---------- */
  var VS = "attribute vec4 a0,a1,a2,f0,f1;uniform vec4 uP,uV;uniform vec2 uO;uniform vec4 uJ,uW;uniform vec2 uY;uniform float uX,uT,uE,uMin,uDur,uRet,uFase,uEn,uA,uCurva,uAlto,uD,uL,uGr[12];uniform mediump float uHalo;uniform vec3 uM[60];varying vec3 vF,vC,vL,vI;" +
    "void main(){float w=clamp((uE-a2.w*uRet)/uDur,0.,1.),e=w*w*w*(w*(w*6.-15.)+10.),r=f1.w,ph=a1.z+uFase*(.7+.6*r),ol=length(a1.xy)+1e-5,g=1.+uEn*1.5*sin(a0.w*31.-uT*6.5);vec2 d=a1.xy/ol;" +
    "vec3 P=vec3(a0.xy+a1.xy*cos(ph)*g,ol*sin(ph)*g);float rr=sqrt(max(0.,1.-a0.z*a0.z));vec3 n=vec3(d*cos(ph)*rr+vec2(-d.y,d.x)*a0.z,sin(ph)*rr);float c=cos(uP.w),s=sin(uP.w);P.xy=vec2(P.x*c-P.y*s,P.x*s+P.y*c);n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);c=cos(uX);s=sin(uX);P.yz=vec2(P.y*c-P.z*s,P.y*s+P.z*c);n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);" +
    "P=P*uP.z+vec3(uP.xy,0.);vec2 ee=vec2(e);if(uJ.y>0.){float b=clamp((P.x-uJ.x)/uJ.y*.5+.5,0.,1.)*3.14159;P.y-=(dot(uW,cos(b*vec4(1.,2.,3.,4.)))+dot(uY,cos(b*vec2(5.,6.))))*clamp((uJ.z-P.y)/uJ.w,0.,1.);P.y=max(P.y,uJ.z-uJ.w-dot(uW,cos(b*vec4(1.,2.,3.,4.)))-dot(uY,cos(b*vec2(5.,6.)))+1.6);if(a2.z>1.5)ee.x=pow(w,9.);}vec2 D=P.xy-f0.xy;float m=sin(3.14159*w);vec2 p=f0.xy+D*ee+vec2(-D.y,D.x)*m*(a2.z>1.5&&uJ.y>0.?0.:.13)*sin(a0.w*9.+r*1.6);p-=m*vec2(uCurva,uAlto);float z=mix(f0.z,P.z,e),al=mix(f1.y,a2.y,e)*uA*mix(1.,uGr[int(a2.z+.5)],e);if(uCurva+abs(uAlto)>0.)al*=smoothstep(0.,.1,w)*smoothstep(1.,.88,w);p+=uO;" +
    "float luz=mix(.55,clamp(dot(n,vec3(-.42,-.6,.68)),uMin,1.),e),ola=pow(max(0.,sin(a0.w*6.283-uL*.9)),28.),ch=step(r,.04)*pow(max(0.,sin(uL*1.3+r*900.)),30.);vI=vec3(al,.42+.72*luz+.26*ola,ch);" +
    "int k=int(f1.x+.5)*3,j=int(a2.x+.5)*3;vF=mix(uM[k],uM[j],e);vC=mix(uM[k+1],uM[j+1],e);vL=mix(uM[k+2],uM[j+2],e);" +
    "float S=mix(f0.w,a1.w,e)*(.72+.56*r)*(1.+z*.0016);gl_PointSize=uHalo>.5?(S*13.+13.)*uD:max(1.6,S*uD*1.12+.8);gl_Position=al<.012?vec4(3.,3.,0.,1.):vec4(p.x/uV.x*2.-1.,1.-p.y/uV.y*2.,clamp(-z/300.,-.9,.9),1.);}";
  var FS = "precision mediump float;varying vec3 vF,vC,vL,vI;uniform mediump float uHalo;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(uHalo>.5){float h=max(0.,1.-sqrt(r));gl_FragColor=vec4(vC,1.)*h*h*.12*vI.x;return;}if(r>1.)discard;float z=sqrt(1.-r),l=max(0.,dot(vec3(q,z),vec3(-.44,-.62,.65)));" +
    "float alma=exp(-r*2.6);vec3 c=(vF*.7+vC*(.28+.8*l)+vL*(.3*alma*l+.75*pow(l,12.)))*vI.y;c+=vL*vI.z*.45;c=1.-exp(-c*1.55);float a=vI.x*smoothstep(1.,.62,r);gl_FragColor=vec4(c*a,a);}";
  var U = ["uP", "uV", "uO", "uX", "uT", "uE", "uDur", "uRet", "uFase", "uEn", "uA", "uCurva", "uAlto", "uD", "uL", "uGr", "uHalo", "uM", "uJ", "uW", "uY", "uMin"];
  /* 2.29 · El recipiente: vidrio sólido y, dentro, la masa por capas. Una sola cara con toda la cuenta en cada punto */
  var VB = "attribute vec2 q;uniform vec4 uV,uB;varying vec2 v;void main(){v=q*(uB.zw+16.)-8.;vec2 p=v+uB.xy;gl_Position=vec4(p.x/uV.x*2.-1.,1.-p.y/uV.y*2.,0.,1.);}";
  var FB = "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec2 v;uniform vec4 uJ,uW,uC[8];uniform vec2 uY;uniform vec3 uK;uniform float uA,uD;" +
    "float an(float y){return mix(67.*uK.x,49.6*uK.x,smoothstep(uK.y+4.*uK.x,uK.y+16.*uK.x,y));}" +
    "void main(){float k=uK.x,dx=abs(v.x-uJ.x),px=1./uD,b=clamp((v.x-uJ.x)/uJ.y*.5+.5,0.,1.)*3.14159,eta=dot(uW,cos(b*vec4(1.,2.,3.,4.)))+dot(uY,cos(b*vec2(5.,6.))),ys=uJ.z-uJ.w-eta,R=12.*k;" +
    /* el vidrio */
    "float y=uJ.z+5.*k-v.y,e=14.*k,A=an(y),s=an(y+.5)-an(y-.5),d=abs(dx-A)/sqrt(1.+s*s),in1=step(dx,A)*step(0.,y);if(y<e){vec2 z=vec2(dx-67.*k+e,e-y);if(z.x>0.){float l=length(z)-e;d=abs(l);in1=step(l,0.);}else d=abs(y);}" +
    "float top=uK.y+26.*k,li=smoothstep(.75+px,.75-px*.5,d)*step(y,top),bo=smoothstep(1.2+px,1.2-px*.5,length(vec2(max(0.,dx-53.*k),y-top)));in1*=step(y,top);" +
    "float luz=exp(-pow((v.x-uJ.x+50.*k)/(5.*k),2.))*smoothstep(4.*k,30.*k,y)*smoothstep(uK.y+4.*k,uK.y-22.*k,y);vec4 o=vec4(.86,.92,1.,1.)*(max(li*.62,bo*.7)+in1*(.045+.1*luz));" +
    /* la masa */
    "vec2 z=vec2(dx-uJ.y+R,v.y-uJ.z+R);float dm=min(max(z.x,z.y),0.)+length(max(z,0.))-R,ma=smoothstep(px,-px,dm)*smoothstep(-px,px,v.y-ys)*uK.z;" +
    "if(ma>.003){float al=max(1.,uJ.z-ys),f=clamp((uJ.z-v.y)/al,0.,1.);vec3 c=uC[0].rgb;for(int i=1;i<8;i++){if(uC[i].a<=0.)break;c=mix(c,uC[i].rgb,smoothstep(-.035,.035,f-uC[i-1].a));}float p=v.y-ys,x=(v.x-uJ.x)/uJ.y;" +
    "c*=.5+.24*f;c+=.2*exp(-pow((x+.8)/.13,2.))*(.4+.6*f)+.09*exp(-pow((x-.9)/.07,2.));c+=c*.5*exp(-p/(9.*k));c+=vec3(.8)*exp(-pow((p-1.)/1.05,2.))*.62;ma*=.93;o=vec4(c*ma,ma)+o*(1.-ma*.85);}" +
    "gl_FragColor=o*uA;}";
  /* Masa con forma: cada trozo va de una cara de arriba a una de abajo. Sube desde el suelo, sin rebotar, hasta su sitio. Z: [x0, arriba0, abajo0, x1, arriba1, abajo1, color, medio ancho, techo de la columna] */
  function cuerpo(Z, pie, w) {
    var o = [], i; Z.forEach(function (z) {
      var c = MAT[z[6]][1], R = z[7] || 0, H = z[7] ? z[8] : 0, V = function (x, y, T, B, l) { var t = R ? H : T, b = R ? pie : B; o.push(x, y, y - t, (b - y) / Math.max(1, b - t), R ? l : 0, R, pie - y, x / w, c[0], c[1], c[2]); };
      for (i = 0; i < 2; i++) { V(z[0], z[1], z[1], z[2], -1); if (i) { V(z[3], z[5], z[4], z[5], 1); V(z[0], z[2], z[1], z[2], -1); } else { V(z[3], z[4], z[4], z[5], 1); V(z[3], z[5], z[4], z[5], 1); } }
    });
    return { v: new Float32Array(o), n: o.length / 11, z: Z, pie: pie, cuaja: 0, sube: 0 };
  }
  var VC = "attribute vec4 a,b;attribute vec3 c;uniform vec4 uV;uniform vec3 uO;uniform float uS;varying vec4 va,vb;varying vec3 vc;void main(){va=a;vb=b;vc=c;float s=clamp(uS*1.35-b.w*.35,0.,1.);s=1.-(1.-s)*(1.-s)*(1.-s);vec2 p=vec2(a.x,uO.z-(uO.z-a.y)*s)+uO.xy;gl_Position=vec4(p.x/uV.x*2.-1.,1.-p.y/uV.y*2.,0.,1.);}";
  var FC = "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec4 va,vb;varying vec3 vc;uniform float uA,uD;" +
    "void main(){float p=va.z,f=va.w,px=1./uD,m=1.;vec3 c=vc*(.5+.26*f);if(vb.y>0.){float x=abs(vb.x)*vb.y,R=min(vb.y*.62,7.),r=min(vb.y*.5,4.);vec2 z=vec2(x-vb.y+R,R-p),y=vec2(x-vb.y+r,r-vb.z);float d=x-vb.y;if(z.x>0.&&z.y>0.)d=length(z)-R;if(y.x>0.&&y.y>0.)d=max(d,length(y)-r);m=smoothstep(px*.5,-px,d)*smoothstep(-.1,px,p+.1);" +
    "c*=1.-.34*vb.x*vb.x;c+=vc*.5*exp(-pow((vb.x+.42)/.3,2.))+.17*exp(-pow((vb.x+.5)/.13,2.))*smoothstep(1.,8.,p);c+=.55*exp(-pow((p-1.3)/1.1,2.))*(1.-.6*abs(vb.x));}else c+=vc*.2*exp(-p/9.);float a=uA*m*.93;gl_FragColor=vec4(c*a,a);}";
  var UB = ["uV", "uB", "uJ", "uW", "uY", "uK", "uC", "uA", "uD"];
  function programa(gl, v, f) { var pr = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) { var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); gl.attachShader(pr, o); }); gl.linkProgram(pr); return pr; }

  /* ---------- Un lienzo con sus nubes ---------- */
  function Lienzo(clase) {
    var c = this.c = document.createElement("canvas"), yo = this; c.className = "arena-lienzo " + (clase || ""); c.setAttribute("aria-hidden", "true");
    this.t = 0; this.tl = 0; this.en = 0; this.N = {}; this.sueltas = []; this.W = this.H = 0; this.arriba = 0; this.host = null; this.uno = new Float32Array(12).fill(1); this.vivo = false; this.paso = this.paso.bind(this);
    c.addEventListener("webglcontextlost", function (e) { e.preventDefault(); yo.perdido = true; });
    c.addEventListener("webglcontextrestored", function () { yo.perdido = false; yo.gl = null; yo.iniciar(); yo.cada(function (n) { n.b = null; n.sucio = true; if (n.cuerpo) n.cuerpo.b = null; }); yo.despertar(); });
  }
  var L = Lienzo.prototype;
  L.cada = function (f) { for (var k in this.N) f(this.N[k], k); this.sueltas.forEach(f); };
  L.iniciar = function () {
    if (this.gl || this.dos) return; var gl = null; try { gl = ARENA.plano ? null : this.c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: true, powerPreference: "low-power" }); } catch (e) {}
    if (gl) {
      var pr = programa(gl, VS, FS);
      if (gl.getProgramParameter(pr, gl.LINK_STATUS) || gl.isContextLost()) {
        this.pr = pr; this.pv = this.pc = null; gl.useProgram(pr); var u = this.u = {}; U.forEach(function (k) { u[k] = gl.getUniformLocation(pr, k); }); this.at = ["a0", "a1", "a2", "f0", "f1"].map(function (k) { return gl.getAttribLocation(pr, k); }); this.at.forEach(function (a) { if (a >= 0) gl.enableVertexAttribArray(a); });
        var m = []; MAT.forEach(function (c) { c.forEach(function (x) { m.push(x[0], x[1], x[2]); }); }); gl.uniform3fv(u.uM, new Float32Array(m)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 0); this.gl = gl; return;
      }
      ARENA.fallo = gl.getProgramInfoLog(pr); ARENA.plano = true; /* esta tarjeta no puede: lienzo normal */
      var otro = this.c.cloneNode(); if (this.c.parentNode) this.c.parentNode.replaceChild(otro, this.c); this.c = otro;
    }
    this.dos = this.c.getContext("2d");
  };
  L.medir = function (w, h) { this.c.style.width = w + "px"; this.c.style.height = h + "px"; if (w === this.W && h === this.H) return; var d = this.dpr = Math.min(3, window.devicePixelRatio || 1, Math.sqrt(4.6e6 / Math.max(1, w * h))); this.W = w; this.H = h; this.c.width = Math.round(w * d); this.c.height = Math.round(h * d); };
  /* Con el dedo leyendo un gráfico grande, la arena se posa y espera: todo el móvil es para la lectura */
  L.pausar = function (si) { if (this.pausa === si) return; this.pausa = si; if (si) { this.vivo = false; this.quieta(); } else this.despertar(); };
  L.despertar = function () { this.ultimo = performance.now(); if (this.pausa || document.hidden) return; if (quieto()) { this.vivo = false; return this.quieta(); } if (this.vivo) return; this.vivo = true; this.ult = 0; requestAnimationFrame(this.paso); };
  L.quieta = function () { var yo = this; this.cada(function (n) { n.t0 = yo.t - 9; if (n.fin) n.al = 0; if (n.vaso) { n.vaso.cuaja = 1; n.vaso.niv = n.vaso.meta; n.vaso.m = [0, 0, 0, 0, 0, 0]; } if (n.cuerpo) n.cuerpo.cuaja = n.cuerpo.sube = 1; }); this.sueltas = []; this.pintar(); };
  L.paso = function (ahora) {
    if (!this.vivo) return; if (this.perdido || document.hidden || !this.c.isConnected) { this.vivo = false; return; }
    /* Con algo a pantalla completa encima, descansa y mira cada medio segundo si ya se ve */
    if (tapada(this)) { this.vivo = false; var yo = this; clearTimeout(this.mira); this.mira = setTimeout(function () { if (!yo.vivo && yo.ultimo + 20000 > performance.now()) { yo.vivo = true; yo.ult = 0; requestAnimationFrame(yo.paso); } }, 500); return; }
    var t0 = performance.now(), calma = t0 - this.ultimo; if (!this.ult) this.ult = ahora - 16; var dt = Math.min(.034, (ahora - this.ult) / 1000);
    /* Asentada, 30 imágenes por segundo; tras 20 s sin tocar nada, quieta del todo. */
    if (calma > 2600 && dt < .028) { requestAnimationFrame(this.paso); return; } this.ult = ahora;
    var freno = this.busca ? 1 : calma > 17000 ? cl(1 - (calma - 17000) / 3000) : 1; if (freno <= 0) { this.vivo = false; return; }
    this.mover(dt * freno); this.pintar(); requestAnimationFrame(this.paso);
  };
  function tapada(l) { if (l.c.classList.contains("arena-cine")) return false; if (l.host && l.host.id === "hud") return !!document.getElementById("cerrojo"); if (document.getElementById("hud") || document.getElementById("patio") || document.getElementById("mesaapp") || document.getElementById("cerrojo") || document.getElementById("visor")) return true; var f = document.getElementById("flujo"); return !!(f && !f.hidden && !f.contains(l.c) && !(l.host && l.host.id === "hoja")); }
  L.mover = function (dt) {
    var yo = this, e = 1 - Math.exp(-dt * 7); this.t += dt; this.en *= Math.exp(-dt * 2.4); var viva = 0;
    this.cada(function (n) {
      var v = lz(1, n.lenta, suave((yo.t - n.t0 - n.dur - n.ret) / 2.6)); viva = Math.max(viva, v); n.fase += dt * n.tw * (n.gira ? 1 : v);
      if (n.gira != null) { n.pos[4] += ((n.gira ? 1.05 : 0) - n.pos[4]) * e; if (n.gira) { n.pos[3] += dt * 1.6; } else { var z = -Math.PI / 2 + Math.round((n.pos[3] + Math.PI / 2) / TAU) * TAU; n.pos[3] += (z - n.pos[3]) * e; } }
      if (n.vaso) agita(n, dt, yo.t); if (n.cuerpo) llena(n, dt, yo.t);
      if (n.fin && yo.t > n.fin) n.al += (0 - n.al) * (1 - Math.exp(-dt * 9)); if (n.sel !== undefined) { n.gr = n.gr || new Float32Array(12).fill(1); for (var k = 0; k < 12; k++) n.gr[k] += ((n.sel == null || k === n.sel || k === 11 ? 1 : .45) - n.gr[k]) * e; }
    });
    this.tl += dt * (this.busca ? 3.2 : lz(.3, 1, viva));
    this.sueltas = this.sueltas.filter(function (n) { var v = yo.t - n.t0 < n.dur + n.ret + .3; if (!v) yo.soltar(n); return v; });
    for (var k in this.N) if (this.N[k].fin && this.N[k].al < .02) { this.soltar(this.N[k]); delete this.N[k]; }
  };
  /* La masa: se alisa sin rebotar. Lo que cae hace un montículo; la altura media nunca cambia, así que el nivel es siempre tu dinero */
  function agita(n, dt, t) {
    var v = n.vaso, d = t - n.t0, i, z = n.dur + n.ret; if (v.huye) { v.cuaja = Math.max(0, v.cuaja - dt * 3.4); n.al = v.cuaja; return; }
    v.cuaja += ((d > z * (v.sigue ? 0 : .52) ? 1 : 0) - v.cuaja) * (1 - Math.exp(-dt * 5)); if (d > (v.sigue ? .4 : 0)) v.niv += (v.meta - v.niv) * (1 - Math.exp(-dt * (v.sigue ? 1.9 : 9)));
    if (!v.sigue && !v.ola && v.cuaja > .2) { v.ola = true; v.m[0] += 5 * v.k; v.m[1] -= 3 * v.k; }
    var cae = v.cae && d > .45 && d < z, g = Math.min(1, v.niv / (26 * v.k));
    for (i = 0; i < 6; i++) { var m = i + 1; if (cae) v.m[i] += dt * 34 * v.k * g * v.cae * Math.cos(m * Math.PI * .5) * Math.exp(-m * m * .03); v.m[i] *= Math.exp(-dt * 1.5 * Math.pow(m, 1.5)); }
  }
  function llena(n, dt, t) { var v = n.cuerpo, d = t - n.t0, z = n.dur + n.ret; if (v.huye) { v.cuaja = Math.max(0, v.cuaja - dt * 3.4); return; } if (d < z * (v.sigue ? .12 : .34)) return; v.cuaja += (1 - v.cuaja) * (1 - Math.exp(-dt * (v.sigue ? 7 : 4.5))); v.sube = Math.min(1, v.sube + dt / .95); }
  L.soltar = function (n) { var gl = this.gl; if (gl && n.b) n.b.forEach(function (b) { gl.deleteBuffer(b); }); n.b = null; if (gl && n.cuerpo && n.cuerpo.b) { gl.deleteBuffer(n.cuerpo.b); n.cuerpo.b = null; } };
  L.pintar = function () { var l = []; this.cada(function (n) { if (n.al > .02 && n.listo !== false) l.push(n); }); this.iniciar(); if (this.gl) this.enGL(l); else if (this.dos) this.enPlano(l); };
  L.enGL = function (l) {
    var gl = this.gl, u = this.u, at = this.at, yo = this; gl.viewport(0, 0, this.c.width, this.c.height); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform4f(u.uV, this.W, this.H, 0, 0); gl.uniform1f(u.uD, this.dpr); gl.uniform1f(u.uT, this.t); gl.uniform1f(u.uL, this.tl);
    l.forEach(function (n) {
      if (n.vaso) yo.recipiente(n); if (n.cuerpo) yo.masa(n); if (!n.n) return;
      if (!n.b) n.b = [0, 0, 0, 0].map(function () { return gl.createBuffer(); });
      if (n.sucio) { var z, i, q = Math.floor(n.n / 40), ha = new Float32Array(q * 12), hf = new Float32Array(q * 8); for (z = 0; z < q; z++) { for (i = 0; i < 12; i++) ha[z * 12 + i] = n.a[z * 480 + i]; for (i = 0; i < 8; i++) hf[z * 8 + i] = n.f[z * 320 + i]; } n.q = q; [n.a, n.f, ha, hf].forEach(function (x, k) { gl.bindBuffer(gl.ARRAY_BUFFER, n.b[k]); gl.bufferData(gl.ARRAY_BUFFER, x, gl.STATIC_DRAW); }); n.sucio = false; }
      gl.uniform4f(u.uP, n.pos[0], n.pos[1], n.pos[2], n.pos[3]); gl.uniform2f(u.uO, n.org[0], n.org[1] - yo.arriba); gl.uniform1f(u.uX, n.pos[4]); gl.uniform1f(u.uE, yo.t - n.t0); gl.uniform1f(u.uDur, n.dur); gl.uniform1f(u.uRet, n.ret); gl.uniform1f(u.uFase, n.fase); gl.uniform1f(u.uEn, n.vibra ? yo.en : 0); gl.uniform1f(u.uA, n.al); gl.uniform1f(u.uCurva, n.curva); gl.uniform1f(u.uAlto, n.alto); gl.uniform1fv(u.uGr, n.gr || yo.uno); var J = n.vaso; gl.uniform1f(u.uMin, J || n.cuerpo ? .62 : -.4); if (J) { gl.uniform4f(u.uJ, J.x, J.a, J.pie, Math.max(1, J.niv)); gl.uniform4f(u.uW, J.m[0], J.m[1], J.m[2], J.m[3]); gl.uniform2f(u.uY, J.m[4], J.m[5]); } else gl.uniform4f(u.uJ, 0, 0, 0, 1);
      var ata = function (p) { gl.bindBuffer(gl.ARRAY_BUFFER, n.b[p]); for (var i = 0; i < 3; i++) gl.vertexAttribPointer(at[i], 4, gl.FLOAT, false, 48, i * 16); gl.bindBuffer(gl.ARRAY_BUFFER, n.b[p + 1]); gl.vertexAttribPointer(at[3], 4, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(at[4], 4, gl.FLOAT, false, 32, 16); };
      gl.disable(gl.DEPTH_TEST); gl.uniform1f(u.uHalo, 1); ata(2); gl.drawArrays(gl.POINTS, 0, n.q); gl.enable(gl.DEPTH_TEST); gl.uniform1f(u.uHalo, 0); ata(0); gl.drawArrays(gl.POINTS, 0, n.n);
    });
  };
  L.recipiente = function (n) {
    var gl = this.gl, v = n.vaso, u = this.uv; if (!this.pv) { this.pv = programa(gl, VB, FB); u = this.uv = {}; var pv = this.pv; UB.forEach(function (k) { u[k] = gl.getUniformLocation(pv, k); }); this.bv = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.bv); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); this.aq = gl.getAttribLocation(pv, "q"); }
    var c = new Float32Array(32); v.c.forEach(function (p, i) { var m = MAT[p[0]][1]; c.set([m[0], m[1], m[2], p[1]], i * 4); });
    gl.useProgram(this.pv); gl.disable(gl.DEPTH_TEST); gl.bindBuffer(gl.ARRAY_BUFFER, this.bv); gl.enableVertexAttribArray(this.aq); gl.vertexAttribPointer(this.aq, 2, gl.FLOAT, false, 0, 0);
    gl.uniform4f(u.uV, this.W, this.H, 0, 0); gl.uniform4f(u.uB, n.org[0], n.org[1] - this.arriba, v.w, v.h); gl.uniform4f(u.uJ, v.x, v.a, v.pie, v.niv); gl.uniform4f(u.uW, v.m[0], v.m[1], v.m[2], v.m[3]); gl.uniform2f(u.uY, v.m[4], v.m[5]); gl.uniform3f(u.uK, v.k, v.H, v.niv < 1 ? 0 : v.cuaja); gl.uniform4fv(u.uC, c); gl.uniform1f(u.uA, n.al * (v.huye ? 1 : Math.max(v.cuaja, .25))); gl.uniform1f(u.uD, this.dpr);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); var at = this.at; if (at.indexOf(this.aq) < 0) gl.disableVertexAttribArray(this.aq); gl.useProgram(this.pr);
  };
  L.masa = function (n) {
    var gl = this.gl, v = n.cuerpo; if (v.cuaja < .01 || !v.n) return; if (!this.pc) { var pc = this.pc = programa(gl, VC, FC), q = this.uc = {}; ["uV", "uO", "uS", "uA", "uD"].forEach(function (k) { q[k] = gl.getUniformLocation(pc, k); }); this.ac = ["a", "b", "c"].map(function (k) { return gl.getAttribLocation(pc, k); }); }
    var u = this.uc, at = this.at; gl.useProgram(this.pc); gl.disable(gl.DEPTH_TEST); if (!v.b) { v.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, v.b); gl.bufferData(gl.ARRAY_BUFFER, v.v, gl.STATIC_DRAW); } else gl.bindBuffer(gl.ARRAY_BUFFER, v.b);
    at.forEach(function (a) { if (a >= 0) gl.disableVertexAttribArray(a); }); this.ac.forEach(function (a, i) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, i < 2 ? 4 : 3, gl.FLOAT, false, 44, i * 16); });
    gl.uniform4f(u.uV, this.W, this.H, 0, 0); gl.uniform3f(u.uO, n.org[0], n.org[1] - this.arriba, v.pie); gl.uniform1f(u.uS, v.sube); gl.uniform1f(u.uA, v.cuaja * (v.huye ? 1 : n.al)); gl.uniform1f(u.uD, this.dpr); gl.drawArrays(gl.TRIANGLES, 0, v.n);
    this.ac.forEach(function (a) { gl.disableVertexAttribArray(a); }); at.forEach(function (a) { if (a >= 0) gl.enableVertexAttribArray(a); }); gl.useProgram(this.pr);
  };
  function planoMasa(g, n, oy) { var v = n.cuerpo; g.globalAlpha = n.al * v.cuaja * .9; v.z.forEach(function (z) { var x = n.org[0], s = function (y) { return oy + v.pie - (v.pie - y) * v.sube; }; g.fillStyle = "rgb(" + MAT[z[6]][1].map(function (c) { return Math.round(c * 160); }) + ")"; g.beginPath(); g.moveTo(x + z[0], s(z[1])); g.lineTo(x + z[3], s(z[4])); g.lineTo(x + z[3], s(z[5])); g.lineTo(x + z[0], s(z[2])); g.fill(); }); }
  /* Sin tarjeta gráfica: el mismo tarro, con trazos */
  function planoVaso(g, n, oy) {
    var v = n.vaso, k = v.k, x = v.x + n.org[0], p = v.pie + oy, A = 67 * k, R = 12 * k, y0 = p + 5 * k, e = 14 * k, T = y0 - v.H; g.save(); g.globalAlpha = n.al * v.cuaja * .9;
    g.beginPath(); g.moveTo(x - v.a, p - v.niv); g.lineTo(x + v.a, p - v.niv); g.lineTo(x + v.a, p - R); g.quadraticCurveTo(x + v.a, p, x + v.a - R, p); g.lineTo(x - v.a + R, p); g.quadraticCurveTo(x - v.a, p, x - v.a, p - R); g.closePath(); g.save(); g.clip();
    var b = 0; v.c.forEach(function (c) { g.fillStyle = "rgb(" + MAT[c[0]][1].map(function (z) { return Math.round(z * 155); }) + ")"; g.fillRect(x - v.a, p - v.niv * c[1], v.a * 2, v.niv * (c[1] - b) + 1); b = c[1]; }); if (v.niv > 1) { g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect(x - v.a, p - v.niv, v.a * 2, 1.4); } g.restore();
    g.globalAlpha = n.al; g.strokeStyle = "rgba(220,234,250,.6)"; g.lineWidth = 1.5; g.beginPath(); [-1, 1].forEach(function (s) { g.moveTo(x, y0); g.lineTo(x + s * (A - e), y0); g.quadraticCurveTo(x + s * A, y0, x + s * A, y0 - e); g.lineTo(x + s * A, T - 4 * k); g.bezierCurveTo(x + s * A, T - 10 * k, x + s * 49.6 * k, T - 10 * k, x + s * 49.6 * k, T - 16 * k); g.lineTo(x + s * 49.6 * k, T - 26 * k); g.lineTo(x, T - 26 * k); }); g.stroke(); g.restore();
  }
  L.enPlano = function (l) { var g = this.dos, t = this.t, d = this.dpr, yo = this, o = [], S4 = ARENA.tinta || (ARENA.tinta = MAT.map(function (m) { return [0, .35, .7, 1].map(function (q) { return "rgb(" + [0, 1, 2].map(function (h) { return Math.round(255 * lz(m[0][h], lz(m[1][h], m[2][h], .35), q)); }) + ")"; }); })); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.W, this.H); l.forEach(function (n) { var oy = n.org[1] - yo.arriba; if (n.vaso) planoVaso(g, n, oy); if (n.cuerpo) planoMasa(g, n, oy); for (var i = 0; i < n.n; i += 5) { n.donde(i, t, n.vibra ? yo.en : 0, o); var a = o[5] * n.al * (n.gr ? n.gr[n.a[i * 12 + 10]] : 1), s = o[3] * 1.5; if (a < .03) continue; g.globalAlpha = a; g.fillStyle = S4[o[4]][Math.min(3, Math.floor(o[6] * 4))]; g.fillRect(o[0] + n.org[0] - s / 2, o[1] + oy - s / 2, s, s); } }); g.globalAlpha = 1; };

  /* ---------- Los huecos de la pantalla ---------- */
  var uno = null, pend = false, prisa = null, desliz = 0, scrollDe = 0;
  function mio() { if (!uno) { uno = new Lienzo(); document.addEventListener("visibilitychange", function () { if (!document.hidden) uno.despertar(); }); window.addEventListener("resize", function () { ARENA.pintar(); }); ["touchstart", "click"].forEach(function (t) { document.addEventListener(t, function () { if (uno.host) uno.despertar(); }, { passive: true, capture: true }); }); } return uno; }
  /* Dónde está algo dentro de lo que se desplaza, sin contar animaciones */
  function sitio(el, host) { var x = 0, y = 0, e = el; while (e && e !== host) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; if (e && e !== host && e.contains(host)) break; if (e) { x += e.clientLeft; y += e.clientTop; } } return [x, y]; }
  function anfitrion() { if (typeof HUD !== "undefined" && HUD && HUD.el) return HUD.el; var h = document.getElementById("hoja"), f = document.getElementById("flujo"); if (h && !h.hidden && h.querySelector(".arena")) return h; if (f && !f.hidden && f.querySelector(".arena")) return f; return desplazador(); }
  function colocar(l, forzar) { var s = l.host.scrollTop, alto = l.host.clientHeight + 2 * MG, max = Math.max(0, l.fondo - alto); var y = Math.max(0, Math.min(max, Math.round(s - MG))); scrollDe = s; if (forzar || Math.abs(y - l.arriba) > MG * .55 || (y === 0 && l.arriba)) { l.arriba = y; l.c.style.top = y + "px"; return true; } return false; }
  function alDesplazar() { var l = uno; if (!l || !l.host) return; if (colocar(l)) { l.pintar(); } scrollDe = l.host.scrollTop; if (!l.vivo && performance.now() - l.ultimo > 17000) { l.ultimo = performance.now() - 2700; l.vivo = true; l.ult = 0; if (quieto()) l.vivo = false; else requestAnimationFrame(l.paso); } }
  var MASA = { capas: .62, estratos: .62, columnas: .7 };
  /* De un tarro al mismo tarro: lo que había no se mueve y lo nuevo cae en hilo por la boca. De un tarro a otra cosa: la masa se deshace y salen los granos */
  function trasvase(nu, de, l, salto) {
    var a = de && de.vaso, v = nu.vaso, i;
    if (a && v && Math.abs(a.w - v.w) < 1 && Math.abs(a.h - v.h) < 1) { v.sigue = true; v.niv = a.niv; v.cuaja = a.cuaja; v.m = a.m.slice(); var n0 = Math.round(a.T * nu.n / de.n);
      if (v.T > n0) { v.cae = Math.min(1, .35 + (v.T - n0) / nu.n * 3); nu.dur = .9; nu.ret = 1.1; for (i = n0; i < v.T; i++) { var k = i * 8, j = i * 12; nu.f[k] = v.x + (az(0, i) - .5) * 3.4 * v.k; nu.f[k + 1] = v.pie - v.H - 34 * v.k - az(1, i) * 5; nu.f[k + 3] = 1; nu.f[k + 4] = nu.a[j + 8]; nu.f[k + 5] = 0; nu.a[j + 10] = 2; nu.a[j + 11] = (i - n0) / (v.T - n0); } } }
    else if (a && !a.huye && !salto && !quieto() && a.cuaja > .1) { var g = new Nube(0), c = {}; for (i in a) c[i] = a[i]; c.huye = true; g.vaso = c; g.org = de.org.slice(); g.t0 = l.t; g.dur = .3; g.ret = .1; l.sueltas.push(g); }
  }
  function firma(x, w, h, V) { return x.forma + "|" + Math.round(w) + "x" + Math.round(h) + "|" + (V ? 1 : 0) + JSON.stringify(x.d, function (k, v) { return k === "sel" ? undefined : typeof v === "number" ? Math.round(v * 1e4) / 1e4 : v; }); }
  function pintar() {
    pend = false; var host = anfitrion(), l = mio(), els, viejoP = null, antesScroll = scrollDe, k, V = ARENA.velado = !!(typeof INCOG !== "undefined" && INCOG.on); if (!host) return;
    var salto = l.host !== host; els = Array.prototype.slice.call(host.querySelectorAll(".arena")).filter(function (e) { return e.offsetWidth > 4 && e.offsetHeight > 4; });
    if (salto) { for (k in l.N) if (l.N[k].principal && !l.N[k].fin && l.host) { viejoP = l.N[k]; viejoP.org = [viejoP.org[0] + l.host.offsetLeft, viejoP.org[1] + l.host.offsetTop - antesScroll]; antesScroll = 0; }
      if (l.host) l.host.removeEventListener("scroll", alDesplazar); l.cada(function (n) { l.soltar(n); }); l.N = {}; l.sueltas = []; l.host = host; host.appendChild(l.c); host.addEventListener("scroll", alDesplazar, { passive: true }); }
    else if (l.c.parentNode !== host) host.appendChild(l.c);
    l.c.hidden = !els.length && !Object.keys(l.N).length;
    if (!els.length) { for (k in l.N) if (!l.N[k].fin) { l.soltar(l.N[k]); delete l.N[k]; } l.c.style.height = l.H + "px"; if (l.gl || l.dos) l.pintar(); l.c.style.height = "0px"; return; }
    l.c.style.height = "0px"; var vis = host.id === "app" && document.getElementById("vista"), fondo = vis ? Math.max(host.clientHeight, vis.offsetTop + vis.offsetHeight) : host.scrollHeight; l.fondo = fondo; l.medir(host.clientWidth, Math.min(fondo, host.clientHeight + 2 * MG)); colocar(l, true); l.iniciar();
    if (!salto) for (k in l.N) if (l.N[k].principal && !l.N[k].fin) viejoP = l.N[k];
    var hx = salto ? host.offsetLeft : 0, hy = salto ? host.offsetTop : 0;
    var quedan = {}, nuevas = [], sem = ARENA.semilla; ARENA.semilla = null;
    els.forEach(function (e) {
      var x = _arenas[e.dataset.ar]; if (!x || !F[x.forma]) return; var k = e.dataset.k, w = e.offsetWidth, h = e.offsetHeight, s = sitio(e, host), f = firma(x, w, h, V), n = l.N[k], pr = !!e.dataset.principal;
      if (n && !n.fin && n.firma === f) { n.org = s; if ("sel" in x.d) n.sel = x.d.sel; if (n.gira != null) n.gira = !!l.busca; quedan[k] = n; return; }
      var nu = new Nube(Number(e.dataset.n) || (x.forma === "tarro" ? Math.round(Math.max(1500, Math.min(5200, w * h * .17))) : Math.round(cuantos(w, h, pr) * (MASA[x.forma] || 1)))); nu.org = s; nu.firma = f; nu.principal = pr; nu.vibra = !!x.d.vibra; nu.hacer = function () {
        F[x.forma](nu, w, h, x.d, V); nu.tw = nu.tw >= .5 ? .5 : .28; /* dos velocidades: líneas y montones */ if (x.forma === "aro") nu.gira = !!l.busca; if ("sel" in x.d) nu.sel = x.d.sel;
        var don = ARENA.dones[k]; delete ARENA.dones[k]; var de = don || (n && !n.fin ? n : pr ? viejoP : null); if (de === viejoP && de && de !== n) { nu.desde(de, l.t, 0, de.org[0] - nu.org[0] + desliz - hx, de.org[1] - antesScroll + host.scrollTop - hy - nu.org[1]); }
        else if (de) nu.desde(de, l.t, 0, de.org[0] - nu.org[0], de.org[1] - nu.org[1]); else if (pr && sem) { for (var i = 0; i < nu.n; i++) { var a = i / nu.n * TAU - Math.PI / 2, j = i * 8; nu.f[j] = sem.x + Math.cos(a) * sem.r - nu.org[0]; nu.f[j + 1] = sem.y + Math.sin(a) * sem.r + host.scrollTop - nu.org[1]; nu.f[j + 2] = 0; nu.f[j + 3] = .9; nu.f[j + 4] = nu.a[i * 12 + 8]; nu.f[j + 5] = 1; } } else nu.deCerca();
        nu.t0 = quieto() ? l.t - 9 : l.t; nu.dur = de ? .95 : .85; nu.ret = .38; if (nu.vaso || (de && de.vaso)) trasvase(nu, de, l, salto); if (de && de.cuerpo && !de.cuerpo.huye && !salto && !quieto() && de.cuerpo.cuaja > .1) { var ido = new Nube(0), cu = de.cuerpo; ido.cuerpo = { v: cu.v, n: cu.n, z: cu.z, pie: cu.pie, cuaja: cu.cuaja, sube: cu.sube, huye: true }; ido.org = de.org.slice(); ido.t0 = l.t; ido.dur = .3; ido.ret = .1; l.sueltas.push(ido); if (nu.cuerpo && de === n) { nu.cuerpo.sigue = true; nu.cuerpo.sube = 1; } } nu.sucio = true; nu.listo = true;
      }; nu.listo = false; quedan[k] = nu; if (ARENA.dones[k]) nu.ya = true; (pr || n ? nuevas.unshift(nu) : nuevas.push(nu));
    });
    for (k in l.N) if (quedan[k] !== l.N[k]) { if (l.N[k].fin) { quedan["fin-" + k] = l.N[k]; } else l.basura = (l.basura || []).concat([l.N[k]]); } l.N = quedan;
    /* La principal, ya; las demás, una por imagen: abrir una pantalla no da tirones */
    var primera = nuevas.filter(function (n) { return n.principal || n.ya || quieto(); }); nuevas = nuevas.filter(function (n) { return primera.indexOf(n) < 0; }); primera.forEach(function (n) { n.hacer(); }); desliz = 0;
    (l.basura || []).forEach(function (n) { l.soltar(n); }); l.basura = [];
    clearTimeout(prisa); (function sig() { var n = nuevas.shift(); if (!n) return; if (Object.keys(l.N).some(function (k) { return l.N[k] === n; })) n.hacer(); prisa = setTimeout(sig, 16); })();
    l.despertar(); if (!l.vivo) l.pintar();
  }
  return {
    F: F, Nube: Nube, Lienzo: Lienzo, velado: false, plano: false, semilla: null, dones: {},
    /* Una nube hecha aparte es el punto de partida del dibujo «clave» que se va a pintar */
    donar: function (clave, n) { this.dones[clave] = n; },
    /* Y al revés: el dibujo «clave» se convierte en esta nube, que se apaga cuando ya está formada */
    formar: function (n, clave) { var l = uno, v = l && l.N[clave]; if (!l) return; if (v) n.desde(v, l.t, 0, v.org[0] - n.org[0], v.org[1] - n.org[1]); else n.deCerca(); n.t0 = l.t; n.dur = .62; n.ret = .28; n.fin = l.t + .92; n.listo = true; if (v) { l.soltar(v); delete l.N[clave]; } l.N["cifra-" + l.t] = n; l.c.hidden = false; l.despertar(); },
    /* Se llama tras pintar una pantalla o una hoja: espera a que todo esté en su sitio */
    pintar: function () { if (pend || typeof requestAnimationFrame === "undefined") return; pend = true; if (uno && uno.host) uno.c.style.height = "0px"; /* que el lienzo de antes no alargue la pantalla nueva */ requestAnimationFrame(pintar); },
    lienzo: function () { return uno; },
    /* Al deslizar entre pestañas, la arena va con la pantalla */
    capa: function () { return uno && uno.host === desplazador() ? uno.c : null; },
    deslizada: function (x) { desliz = x; },
    pulso: function (x) { if (!uno || quieto()) return; uno.en = Math.min(1, uno.en + (x || .35)); uno.cada(function (n) { if (n.vaso && !n.vaso.huye) { n.vaso.m[0] += 7 * n.vaso.k * (x || .35); } }); uno.despertar(); },
    /* Mientras se piden los precios, el aro se abre y gira lo que tarde la respuesta */
    buscar: function (si) { var l = uno; if (!l) return; l.busca = si; for (var k in l.N) if (l.N[k].gira != null) l.N[k].gira = si; if (si) l.en = Math.max(l.en, .5); /* barrido mientras se revisa */ if (!quieto()) l.despertar(); },
    /* Un chorro de un sitio a otro (elementos o puntos): dinero que se mueve */
    chorro: function (de, a, c0, c1, op) {
      if (quieto() || !uno || !uno.host || !uno.W) return; op = op || {}; var host = uno.host, l = uno; if (!l.c.isConnected) return;
      var pt = function (z) { if (!z) return null; if (z.x != null && !z.getBoundingClientRect) return z; var r = z.getBoundingClientRect(), h = host.getBoundingClientRect(); return { x: r.left - h.left + r.width / 2, y: r.top - h.top + r.height / 2 + host.scrollTop }; }, p = pt(de), q = pt(a); if (!p || !q) return;
      var n = new Nube(800); n.dur = .8; n.ret = .5; n.curva = op.lado == null ? 26 : op.lado; n.alto = op.alto || .01; n.t0 = l.t; for (var i = 0; i < n.n; i++) { n.bola(i, q.x, q.y, 4, i / n.n, 1.25, c1, 1); var k = i * 8; n.f[k] = p.x + az(0, i) * 8 - 4; n.f[k + 1] = p.y + az(1, i) * 8 - 4; n.f[k + 3] = 1.25; n.f[k + 4] = c0; n.f[k + 5] = 1; } l.c.hidden = false; l.sueltas.push(n); l.despertar();
    },
    /* Una cifra hecha de arena, en el sitio exacto de un elemento */
    letras: function (el, host) {
      var cs = getComputedStyle(el), s = sitio(el, host), w = Math.ceil(el.offsetWidth) + 8, h = el.offsetHeight, c = document.createElement("canvas"), n = new Nube(3000), Q = [], g, d, X, Y, base = el.getBoundingClientRect(); c.width = w * 2; c.height = h * 2; g = c.getContext("2d", { willReadFrequently: true }); g.scale(2, 2); g.fillStyle = "#fff"; g.textBaseline = "alphabetic";
      var anda = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), t; while ((t = anda.nextNode())) { var z = getComputedStyle(t.parentNode), rg = document.createRange(); g.font = z.fontWeight + " " + z.fontSize + " " + z.fontFamily; for (var i = 0; i < t.length; i++) { rg.setStart(t, i); rg.setEnd(t, i + 1); var r = rg.getBoundingClientRect(); if (r.width) g.fillText(t.data[i], r.left - base.left, r.top - base.top + r.height * .5 + parseFloat(z.fontSize) * .36); } }
      d = g.getImageData(0, 0, c.width, c.height).data; for (Y = 0; Y < c.height; Y++) for (X = 0; X < c.width; X++) if (d[(Y * c.width + X) * 4 + 3] > 130) Q.push([X / 2, Y / 2]);
      for (i = 0; i < n.n; i++) { var p = Q[Math.floor((i + az(0, i)) / n.n * Q.length) % Q.length] || [0, 0]; n.pon(i, p[0], p[1], -.3, i / n.n, .3, 0, az(1, i) * TAU, 1.05, 13, 1); } n.org = s; n.tw = .35; return n;
    }
  };
})();
