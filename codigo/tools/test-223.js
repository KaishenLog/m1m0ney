/* 2.23 · Apuntes más usados y piezas de la mesa (sin DOM) */
const fs = require("fs"), path = require("path"), src = f => fs.readFileSync(path.join(__dirname, "../src", f), "utf8");
const mesa = src("mesa.js"), S = JSON.parse(fs.readFileSync("/home/claude/demo/demo.json"));
const f = new Function("S", "module", src("core.js") + "\nfunction base(){return S.settings.base||'EUR'}\n" + src("arrastre.js").split("/* Los apuntes que más repites")[1].replace(/^[^\n]*\n/, "").split("function opcionesRapidas")[0] +
  "\n" + src("arrastre.js").match(/function parDe.*\n/)[0] + mesa.split("/* El movimiento que saldría")[0] + "\nreturn {apuntesUsados,piezasMesa,destinosMesa,estadoAlDia,totales,impuestoLatente,hoyISO};");
const m = f(S, undefined); let b = 0, x = 0; const ok = (n, c, d) => { c ? b++ : (x++, console.log("✗ " + n, JSON.stringify(d))); }, H = "2026-12-25";
let a = m.apuntesUsados(S, "movi", H); ok("dos apuntes de Moví", a.length === 2 && a.every(z => z.desde && z.hacia && z.cent > 0), a);
ok("entre los que más se repiten está el plan", a.some(z => z.hacia === "p-pp"), a); ok("nada de práctica", ["entro", "salio", "movi"].every(v => m.apuntesUsados(S, v, H).every(z => z.desde !== "p-sim" && z.hacia !== "p-sim")));
ok("con el tiempo se olvidan", m.apuntesUsados(S, "movi", "2030-01-01").length === 0); ok("app vacía", m.apuntesUsados({ movimientos: [], posiciones: [] }, "movi", H).length === 0);
const L = m.piezasMesa(S), h = L.F.length - 1, uc = m.estadoAlDia(S), s = q => L.P.reduce((t, p) => t + p[q][h], 0), t = m.totales(S, uc);
ok("las piezas suman el patrimonio al céntimo", s("v") === t.val, [s("v"), t.val]); ok("y lo aportado", s("i") === t.inv, [s("i"), t.inv]);
L.F.forEach((d, k) => { const c = L.estados[k]; if (L.P.reduce((q, p) => q + p.v[k], 0) !== m.totales(S, c).val) ok("suma en " + d, false); }); ok("cada foto suma lo suyo", true);
ok("Hacienda, la de la app", Math.abs(L.hacEn(h).reduce((q, v) => q + v, 0) - m.impuestoLatente(S, uc).total) < 2); ok("nombres cortos sin repetir", new Set(L.P.map(p => p.s)).size === L.P.length, L.P.map(p => p.s)); ok("sin práctica", !L.P.some(p => p.id === "p-sim" || p.id === "p-ref"));
const D = m.destinosMesa(S, L, "p-nom"); ok("destinos: cuatro, el último mes delante", D.l.length === 4 && D.l[0].como > 0 && D.mes === "octubre", D); ok("no se reparte a sí misma", !D.l.some(z => z.id === "p-nom"));
console.log((x ? "" : "✓ ") + b + " pruebas bien, " + x + " mal");
