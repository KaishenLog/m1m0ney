/* =========================================================================
   M1M0NEY 2 · Cerrojo (pantalla 16)
   Vive en su propia clave y nunca viaja en copias ni mudanzas.
   Face ID / huella (WebAuthn, solo en este móvil) y PIN de 6 cifras con PBKDF2 (250.000 vueltas).
   5 fallos dan 30 s de espera. Se cierra tras unos minutos sin usar la app y tapa la pantalla en la multitarea.
   Aviso honesto: impide mirar la app; no cifra los datos guardados en el móvil.
   ========================================================================= */

var KEY_CERROJO = "m1m0ney2.cerrojo";
var _cerrado = false, _ocultaDesde = null;

function cerrojoConf() { try { return JSON.parse(localStorage.getItem(KEY_CERROJO) || "null"); } catch (e) { return null; } }
function cerrojoGuardar(c) { if (c) localStorage.setItem(KEY_CERROJO, JSON.stringify(c)); else localStorage.removeItem(KEY_CERROJO); }
function b64(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))); }
function deB64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
function azar(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return a; }
function hashPin(pin, salt, iter) {
  var enc = new TextEncoder();
  return crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveBits"]).then(function (k) {
    return crypto.subtle.deriveBits({ name: "PBKDF2", salt: salt, iterations: iter, hash: "SHA-256" }, k, 256);
  }).then(b64);
}
function puedeBiometria() {
  return !!(window.PublicKeyCredential && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) ?
    PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(function () { return false; }) : Promise.resolve(false);
}
function crearBiometria() {
  return navigator.credentials.create({ publicKey: {
    challenge: azar(32), rp: { name: "M1M0NEY" }, user: { id: azar(16), name: "m1m0ney", displayName: "M1M0NEY" },
    pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" }, timeout: 60000, attestation: "none"
  } }).then(function (cred) { return b64(cred.rawId); });
}
function pedirBiometria(id) {
  return navigator.credentials.get({ publicKey: { challenge: azar(32), allowCredentials: [{ type: "public-key", id: deB64(id) }], userVerification: "required", timeout: 60000 } });
}

/* Registro de los intentos automáticos de Face ID / huella (solo en este móvil, para poder diagnosticar). */
function bioAnotar(x) {
  var l; try { l = JSON.parse(localStorage.getItem("m1m0ney2.bioAuto") || "[]"); } catch (e) { l = []; }
  if (!Array.isArray(l)) l = [];
  try {
    x.t = new Date().toISOString().slice(0, 16).replace("T", " "); l.push(x);
    localStorage.setItem("m1m0ney2.bioAuto", JSON.stringify(l.slice(-6)));
  } catch (e) {}
}
function bioResumen() {
  var l; try { l = JSON.parse(localStorage.getItem("m1m0ney2.bioAuto") || "[]"); } catch (e) { l = []; }
  if (!Array.isArray(l) || !l.length) return "Aún no ha habido ningún intento";
  var i = l.length - 1; while (i > 0 && l[i].n !== 1) i--;
  var u = l[i], reint = l.length - 1 - i;
  return (reint ? "Primer intento: " : "") + u.t + " · intento " + u.n + " · " + (u.err === "ok" ? "funcionó" : u.err + " en " + u.ms + " ms") + " · " + (u.vis ? "visible" : "oculta") + " · " + (u.foco ? "con foco" : "sin foco") + (reint ? " · " + reint + (reint === 1 ? " reintento" : " reintentos") + ", el último " + (l[l.length - 1].err === "ok" ? "funcionó" : l[l.length - 1].err) : "");
}

/* Con el cerrojo puesto, lo de detrás no existe para el teclado ni para VoiceOver: ni se lee ni se pulsa. */
function inertesCerrojo(si) {
  if (si && typeof _rueda !== "undefined" && _rueda && _rueda.st.abierta) _rueda.cerrar(true);
  if (si && typeof HUD !== "undefined" && HUD) cerrarHud(true);
  ["app", "tabbar", "hoja", "flujo", "velo", "fondo", "rueda", "patio", "mesaapp"].forEach(function (id) {
    var el = document.getElementById(id); if (!el) return;
    el.inert = !!si; if (si) el.setAttribute("aria-hidden", "true"); else el.removeAttribute("aria-hidden");
  });
  /* 2.6: con el campo abierto, lo de debajo sigue inerte al abrir el cerrojo */
  if (!si && typeof PATIO !== "undefined" && PATIO && !PATIO.op.cerrojo) PATIO.inertes.forEach(function (x) { x.inert = true; });
}

/* ---------- Modo incógnito (2.9.2) ----------
   Se enciende o se apaga en la pantalla del cerrojo y se queda como lo dejaste. Vive en su propia clave, en este móvil:
   no viaja en copias ni mudanzas, igual que el cerrojo. Ver las cifras desde dentro pide Face ID (o el PIN) una vez. */
var KEY_INCOG = "m1m0ney2.incognito";
function incogPref() { return localStorage.getItem(KEY_INCOG) === "1"; }
function incogBoton() {
  var on = incogPref();
  return '<button type="button" class="interruptor cerrojo-incog" data-c="incog" role="switch" aria-checked="' + on + '">' + icono("ojo", 20) +
    '<span class="txt"><b>Modo incógnito</b><small>' + (on ? "Las cifras de dinero saldrán como ****" : "Entrar sin enseñar las cifras de dinero") + '</small></span><i class="pista"></i></button>';
}
function revelarCifras() {
  var conf = cerrojoConf();
  if (!conf) return cambiarIncognito(false);
  if (!conf.bio) return cerrar({ revelar: true });
  pedirBiometria(conf.bio).then(function () { cambiarIncognito(false); avisar("Cifras a la vista hasta que se cierre la app"); },
    function () { avisar("No se ha reconocido. Prueba otra vez"); });
}
ACC_EXTRA.verCifras = revelarCifras;
INCOG.on = !!cerrojoConf() && incogPref();

/* ---------- Pantalla de cerrojo ---------- */

function cerrar(opciones) {
  var conf = cerrojoConf(); if (!conf || _cerrado) return;
  _cerrado = true;
  var revelar = !!(opciones && opciones.revelar), ultimoMsg = "";
  if (!revelar) INCOG.on = incogPref();
  var c = document.getElementById("cerrojo") || document.createElement("div");
  c.id = "cerrojo"; c.setAttribute("role", "dialog"); c.setAttribute("aria-modal", "true"); c.setAttribute("aria-label", "App cerrada");
  document.body.appendChild(c);
  inertesCerrojo(true);
  var pin = "", modo = conf.bio ? "bio" : "pin";
  function espera() { var h = Number(localStorage.getItem("m1m0ney2.cerrojoEspera") || 0); return Math.max(0, Math.ceil((h - Date.now()) / 1000)); }
  function pintarC(msg, mal) {
    ultimoMsg = msg || "";
    var f = franja(), w = espera(), incog = revelar ? "" : incogBoton();
    c.innerHTML = '<div class="cerrojo-in"><div class="k">' + fechaLarga(hoyISO()) + '</div><div class="hola">' + f.saludo + (S && S.settings.nombre ? ", " + esc(S.settings.nombre) : "") + "</div>" +
      '<div class="marca-c">M1M0NEY</div>' +
      (modo === "bio" ? dialC() + '<div class="cerrojo-msg"><b>' + esc(msg || "Desbloquea para ver tus cifras") + "</b></div>" +
        /* 2.4 · 6.6 [M15]: «Desbloquear» y «Usar el PIN» en la zona del pulgar; icono de cara */
        '<div class="cerrojo-abajo">' + incog + '<button class="btn prim ancho" data-c="bio">' + icono("cara", 18) + "Desbloquear</button>" +
        '<button class="btn ancho" data-c="usarPin" style="margin-top:10px">Usar el PIN</button></div>' :
        '<div class="k" style="margin-top:20px">Escribe tu PIN</div><div class="puntos-pin' + (mal ? " mal" : "") + '">' + [0, 1, 2, 3, 4, 5].map(function (i) { return "<i" + (i < pin.length ? ' class="on"' : "") + "></i>"; }).join("") + "</div>" +
        '<p class="tiny" style="min-height:18px">' + esc(w ? "Demasiados intentos. Espera " + w + " s" : msg || "") + "</p>" +
        '<div class="teclado pin">' + ["1", "2", "3", "4", "5", "6", "7", "8", "9", conf.bio ? "bio" : "", "0", "⌫"].map(function (k) {
          return k ? '<button type="button" data-c="k:' + k + '" aria-label="' + (k === "bio" ? "Face ID o huella" : k === "⌫" ? "Borrar" : k) + '"' + (w ? " disabled" : "") + ">" + (k === "bio" ? icono("cara", 22) : k) + "</button>" : "<span></span>";
        }).join("") + '</div>' + incog + '<button class="textlink" data-c="olvido" style="margin-top:12px">¿Has olvidado el PIN?</button>') + "</div>";
    if (w) setTimeout(function () { if (_cerrado && modo === "pin") pintarC(); }, 1000);
  }
  /* Las 120 marcas del dial de la entrada: se encienden mientras Face ID mira */
  function dialC() {
    var h = '<svg class="dial-c" viewBox="0 0 140 140" aria-hidden="true">';
    for (var i = 0; i < 120; i++) { var a = i * 3 * Math.PI / 180, r1 = 58, r2 = i % 10 ? 64 : 67; h += '<line style="--i:' + i + '" x1="' + (70 + r1 * Math.sin(a)).toFixed(1) + '" y1="' + (70 - r1 * Math.cos(a)).toFixed(1) + '" x2="' + (70 + r2 * Math.sin(a)).toFixed(1) + '" y2="' + (70 - r2 * Math.cos(a)).toFixed(1) + '"/>'; }
    return h + '</svg>';
  }
  var mirando = function (si) { c.classList.toggle("mirando", !!si); };
  function abrir() {
    _cerrado = false; localStorage.removeItem("m1m0ney2.cerrojoFallos"); inertesCerrojo(false);
    INCOG.on = revelar ? false : incogPref(); pintar();
    c.classList.add("fuera"); setTimeout(function () { c.remove(); }, 400);
    document.body.classList.remove("tapado", "en-cine");
    setTimeout(cineTrasAbrir, 420);
  }
  function bio() {
    mirando(true);
    pedirBiometria(conf.bio).then(function (r) { mirando(false); abrir(r); }, function () { mirando(false); modo = "bio"; pintarC("No se ha reconocido. Prueba otra vez o usa el PIN"); });
  }
  /* Tras la animación, Face ID / huella saltan solos (iOS 17.4+ ya no exige tocar). Si el sistema aún no está listo
     (la app recién abierta a veces no tiene el foco), se reintenta al recibirlo y un par de veces más, con calma.
     Si al final no se puede, queda el botón y vale tocar en cualquier sitio; el motivo se guarda para poder verlo. */
  var intentos = 0, enCurso = false, esperas = 0;
  window._bioAuto = function () {
    if (!conf.bio || modo !== "bio" || !_cerrado || enCurso || intentos >= 3) return;
    /* Safari solo regala un intento sin toque por carga: no gastarlo si la app aún no está a la vista y con el foco. */
    var foco = document.hasFocus ? document.hasFocus() : true, vis = document.visibilityState === "visible";
    if ((!vis || !foco) && esperas < 12) { esperas++; return setTimeout(window._bioAuto, 150); }
    intentos++; enCurso = true;
    try { window.focus(); } catch (e) {}
    var t0 = Date.now();
    mirando(true);
    pedirBiometria(conf.bio).then(function (r) { enCurso = false; mirando(false); bioAnotar({ n: intentos, vis: vis, foco: foco, ms: Date.now() - t0, err: "ok" }); abrir(r); }, function (err) {
      enCurso = false; mirando(false);
      var nombre = (err && err.name) || "Error", ms = Date.now() - t0;
      bioAnotar({ n: intentos, vis: vis, foco: foco, ms: ms, err: nombre, msg: String((err && err.message) || "").slice(0, 120) });
      if (_cerrado && modo === "bio") pintarC(ms < 400 && nombre === "NotAllowedError" ? "El móvil no ha dejado lanzar Face ID solo. Toca en cualquier sitio" : "No se ha reconocido. Toca para probar otra vez o usa el PIN");
      /* Cancelado por ti: no insistir. Si fue porque no tenía el foco o iba demasiado rápido, reintentar. */
      if (nombre !== "AbortError" && intentos < 3 && _cerrado) setTimeout(window._bioAuto, intentos * 900);
    });
  };
  if (!window._bioFoco) { window._bioFoco = true; window.addEventListener("focus", function () { if (_cerrado && window._bioAuto) window._bioAuto(); }); }
  if (opciones && opciones.auto) setTimeout(window._bioAuto, 150);
  function tecla(k) {
    if (espera()) return;
    if (k === "bio") return bio();
    vibrar("ligero");
    if (k === "⌫") { pin = pin.slice(0, -1); return pintarC(); }
    if (pin.length >= 6) return;
    pin += k; pintarC();
    if (pin.length === 6) hashPin(pin, deB64(conf.pin.salt), conf.pin.iter).then(function (h) {
      if (h === conf.pin.hash) return abrir();
      var n = Number(localStorage.getItem("m1m0ney2.cerrojoFallos") || 0) + 1;
      localStorage.setItem("m1m0ney2.cerrojoFallos", String(n)); pin = ""; vibrar("error");
      if (n >= 5) { localStorage.setItem("m1m0ney2.cerrojoEspera", String(Date.now() + 30000)); localStorage.setItem("m1m0ney2.cerrojoFallos", "0"); }
      pintarC(n >= 5 ? "" : "PIN incorrecto · " + (5 - n) + (5 - n === 1 ? " intento" : " intentos") + " antes de esperar", true);
    }).catch(function () { pin = ""; pintarC("No se ha podido comprobar el PIN. Prueba otra vez", true); });
  }
  c.onclick = function (e) {
    var b = e.target.closest("[data-c]");
    if (!b) { if (modo === "bio" && conf.bio && !enCurso) bio(); return; } /* si el móvil pidió un toque, vale tocar en cualquier sitio */
    var a = b.dataset.c;
    if (a === "bio") return bio();
    if (a === "usarPin") { modo = "pin"; return pintarC(""); }
    if (a === "incog") { if (incogPref()) localStorage.removeItem(KEY_INCOG); else localStorage.setItem(KEY_INCOG, "1"); INCOG.on = incogPref(); vibrar("ligero"); return pintarC(ultimoMsg); }
    if (a.indexOf("k:") === 0) return tecla(a.slice(2));
    if (a === "olvido") {
      c.querySelector(".cerrojo-in").insertAdjacentHTML("beforeend", '<div class="olvido panel pad"><b>Sin PIN no hay atajo</b><p>M1M0NEY no tiene servidor ni cuenta, así que nadie puede recuperar tu PIN.</p>' +
        "<p>" + (conf.bio ? "• Prueba con Face ID o huella: si funciona, entras y cambias el PIN en Ajustes.<br>" : "") + "• O empieza de cero y trae tu última copia: se borra lo que hay en este móvil y se restaura la copia.</p>" +
        '<button class="btn ancho" data-c="cerrarOlvido">Entendido</button></div>');
    }
    if (a === "cerrarOlvido") { var o = c.querySelector(".olvido"); if (o) o.remove(); }
  };
  document.addEventListener("keydown", function teclas(e) {
    if (!_cerrado) return document.removeEventListener("keydown", teclas);
    if (modo === "pin" && /^[0-9]$/.test(e.key)) tecla(e.key); else if (modo === "pin" && e.key === "Backspace") tecla("⌫");
  });
  pintarC();
}

/* Al pasar a segundo plano: la multitarea enseña el cielo, nunca tus cifras. Al volver tras los minutos elegidos, se cierra. */
function vigilarCerrojo() {
  document.addEventListener("visibilitychange", function () {
    var conf = cerrojoConf(); if (!conf) return;
    if (document.hidden) { _ocultaDesde = Date.now(); document.body.classList.add("tapado"); }
    else {
      /* Se recarga la app en vez de cerrarla sin más: así, tras la animación, Face ID / huella se piden solos.
         Safari deja pedirlos sin tocar una sola vez por cada carga de la página. */
      if (_ocultaDesde && Date.now() - _ocultaDesde > (conf.minutos || 5) * 60000) { _ocultaDesde = null; location.reload(); return; }
      else if (!_cerrado) document.body.classList.remove("tapado");
      _ocultaDesde = null;
    }
  });
  window.addEventListener("pagehide", function () { if (cerrojoConf()) document.body.classList.add("tapado"); });
}

/* ---------- Ajustes del cerrojo ---------- */

function hojaCerrojo(cambiando) {
  var conf = cerrojoConf();
  puedeBiometria().then(function (hayBio) {
    var cuerpo = '<div class="nota">' + icono("candado", 16) + " El cerrojo impide que alguien que coja tu móvil vea la app. No cifra los datos: protege la vista, no el archivo. Vive solo en este móvil y no viaja en copias ni mudanzas.</div>";
    if (!conf || cambiando) cuerpo += '<p class="flujo-sub">' + (cambiando ? "Escribe tu PIN nuevo." : "Elige un PIN de 6 cifras. Después podrás añadir Face ID o huella.") + '</p>' + campo("PIN nuevo", '<input name="pin1" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" placeholder="••••••">') +
      campo("Repítelo", '<input name="pin2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" placeholder="••••••">') + botonera(cambiando ? "Guardar PIN" : "Activar cerrojo");
    else cuerpo += '<div class="panel lista">' +
      '<div class="fila"><span class="txt"><strong>PIN de 6 cifras</strong><small>Activo</small></span><button type="button" class="btn mini" data-h="cambiarPin">Cambiar</button></div>' +
      '<div class="fila"><span class="txt"><strong>Face ID o huella</strong><small>' + (conf.bio ? "Activo en este móvil" : hayBio ? "Disponible" : "Este navegador no lo ofrece") + "</small></span>" +
      (conf.bio ? '<button type="button" class="btn mini" data-h="quitarBio">Quitar</button>' : hayBio ? '<button type="button" class="btn mini prim" data-h="bio">Activar</button>' : "") + "</div>" +
      '<div class="fila"><span class="txt"><strong>Modo incógnito</strong><small>' + (incogPref() ? "Encendido" : "Apagado") + " · se enciende o se apaga en la pantalla del cerrojo</small></span></div>" +
      (conf.bio ? '<div class="fila"><span class="txt"><strong>Último Face ID automático</strong><small>' + esc(bioResumen()) + "</small></span></div>" : "") + "</div>" +
      campo("Cerrar tras", selector("minutos", [1, 5, 15, 60].map(function (m) { return { v: m, t: m === 60 ? "1 hora" : m + " min" }; }), conf.minutos || 5), "Sin usar la app. En la multitarea del móvil se ve el cielo, nunca tus cifras.") +
      '<div class="botonera"><button type="button" class="btn" data-h="probar">Cerrar ahora</button><button type="button" class="btn peligro" data-h="quitar">Quitar cerrojo</button></div>';
    abrirHoja("Cerrojo", cuerpo, {
      alAccion: function (a) {
        if (a.indexOf("sel:minutos:") === 0) { conf.minutos = Number(a.slice(12)); cerrojoGuardar(conf); pintar(); }
        if (a === "bio") crearBiometria().then(function (id) { conf.bio = id; cerrojoGuardar(conf); avisar("Face ID o huella activados"); hojaCerrojo(); }, function () { avisar("No se ha podido activar"); });
        if (a === "quitarBio") { delete conf.bio; cerrojoGuardar(conf); hojaCerrojo(); }
        if (a === "cambiarPin") hojaCerrojo(true);
        if (a === "quitar") { cerrojoGuardar(null); localStorage.removeItem(KEY_INCOG); INCOG.on = false; cerrarHoja(); pintar(); avisar("Cerrojo quitado"); }
        if (a === "probar") { cerrarHoja(); setTimeout(cerrar, 300); }
      },
      alEnviar: function (v) {
        if (!/^\d{6}$/.test(v.pin1 || "")) return avisarCampo("pin1", "El PIN son 6 cifras");
        if (v.pin1 !== v.pin2) return avisarCampo("pin2", "Los dos PIN no coinciden");
        var salt = azar(16), vieja = conf;
        avisar("Guardando…");
        hashPin(v.pin1, salt, 250000).then(function (h) {
          cerrojoGuardar({ pin: { salt: b64(salt), hash: h, iter: 250000 }, bio: vieja && vieja.bio, minutos: (vieja && vieja.minutos) || 5 });
          avisar(vieja ? "PIN cambiado" : "Cerrojo activado"); pintar(); hojaCerrojo();
        });
      }
    });
  });
}
ACC_EXTRA.cerrojo = function () { if (!window.crypto || !crypto.subtle) return avisar("El cerrojo necesita abrir la app desde su dirección segura (https)"); hojaCerrojo(); };
