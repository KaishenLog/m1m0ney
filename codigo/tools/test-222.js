/* 2.22 · Dime: qué entiende cada frase (sin DOM) */
const fs = require("fs"), path = require("path"), src = f => fs.readFileSync(path.join(__dirname, "../src", f), "utf8");
const core = src("core.js"), dime = src("dime.js").split("/* ---------- La hoja ---------- */")[0];
const { entenderFrase, dimeImporte } = new Function(core + "\n" + dime + "\nreturn {entenderFrase,dimeImporte};")();
const S = JSON.parse(fs.readFileSync("/home/claude/demo/demo.json")); S.plantillas = S.plantillas || []; let b = 0, m = 0;
const ok = (n, c, d) => { c ? b++ : (m++, console.log("✗ " + n, JSON.stringify(d))); }, H = "2026-12-25", e = t => entenderFrase(S, t, H);
const mov = (t, v, c, d, h, f) => { const r = e(t); ok(t, r && r.tipo === "mov" && r.verbo === v && r.cent === c && r.desde === d && r.hacia === h && (!f || r.fecha === f), r); };
S.plantillas = [];
mov("Metí 200 en MSCI ayer", "entro", 20000, null, "p-msci", "2026-12-24"); mov("Saqué 50 de la cuenta nómina", "salio", 5000, "p-nom", null); mov("Moví 1.500,50 de nómina a remunerada", "movi", 150050, "p-nom", "p-rem");
mov("Compré 300 € de bitcoin desde la nómina el lunes", "movi", 30000, "p-nom", "p-btc", "2026-12-21"); mov("Vendí 500 de ethereum a la cuenta remunerada", "movi", 50000, "p-eth", "p-rem"); mov("Entraron 2 mil en nómina", "entro", 200000, null, "p-nom");
mov("ingresé 2.600 en la cuenta nómina el 3 de diciembre", "entro", 260000, null, "p-nom", "2026-12-03"); mov("metí 100 en s&p 500", "entro", 10000, null, "p-sp"); mov("aporté 100 al plan de pensiones anteayer", "entro", 10000, null, "p-pp", "2026-12-23"); mov("saqué 20 de nómina el viernes", "salio", 2000, "p-nom", null, "2026-12-18"); mov("pasé 1000 de la remunerada al MSCI World", "movi", 100000, "p-rem", "p-msci");
S.plantillas = [{ posId: "p-msci", counterId: "p-nom", amount: 10000 }]; mov("Metí 200 en MSCI", "movi", 20000, "p-nom", "p-msci");
let r = e("Metí 200"); ok("falta el sitio", r.faltan.join() === "donde", r); r = e("Compré bitcoin"); ok("faltan importe y origen", r.faltan.join() === "cuanto,desde" && r.hacia === "p-btc", r);
r = e("Idea: aprender a navegar"); ok("idea", r.tipo === "idea" && r.titulo === "Aprender a navegar", r);
[["¿Cuánto es mío?", "mio"], ["¿Cuándo llego al piso?", "meta"], ["¿Qué ha cambiado?", "cambio"], ["¿Cuántos meses viviría sin ingresar?", "vida"], ["¿cuánto me falta para el piso?", "meta"]].forEach(([t, i]) => { const x = e(t); ok(t, x && x.tipo === "pregunta" && x.id === i, x); });
r = e("¿Y si meto 300 más al mes?"); ok("y si meto", r.tipo === "ysi" && r.modo === "mas" && r.extra === 300, r); r = e("¿y si cae un 30 %?"); ok("y si cae", r.modo === "caida" && r.caida === 30, r); r = e("cuánto tengo en bitcoin"); ok("saldo", r.tipo === "saldo" && r.pos === "p-btc", r);
["", "hola", "me gusta el café", "ab"].forEach(t => ok("nada: " + t, e(t) === null, e(t))); [["1.950,50", 195050], ["200", 20000], ["12,5", 1250], ["3k", 300000], ["10.000", 1000000]].forEach(([t, c]) => ok(t, dimeImporte(t) === c, dimeImporte(t)));
console.log(b + " bien, " + m + " mal"); process.exit(m ? 1 : 0);
