# M1M0NEY 2 · código fuente

Aquí están las fuentes de la v2, la app que se publica en `/v2/`. La app publicada es un solo
`v2/index.html`, generado a partir de estos archivos. Funciona sin conexión y no carga nada de fuera
(ni CDN, ni fuentes, ni librerías).

## Qué hay

| Carpeta | Qué es |
|---|---|
| `src/*.js` | La lógica, por módulos: `core` (cálculo, sin DOM), `intercambio` (copias y CSV), `icons`, `sol`, `ui`, `formularios`, `objetivos`, `imagine`, `plan`, `hud` (gráficos a pantalla completa y Comparar), `entrada`, `cerrojo`, `precios` (precios de mercado, 2.10), `arena` (los dibujos de granos, 2.22), `arrastre` (el «+»), `mesa` (tu dinero por piezas), `portadas`, `dime` y `flujos` |
| `src/styles.css`, `src/index.html` | Estilos y plantilla (`/*@CSS*/` y `/*@JS*/` se sustituyen al construir) |
| `src/cielo`, `src/fondos` | Fotos de fondo (WebP), que se incrustan en el HTML |
| `src/fuentes` | Geist y Geist Mono (licencia OFL 1.1, en `OFL.txt`) |
| `static/` | Iconos, manifiesto y service worker |
| `puente/` | El puente de precios (Cloudflare Worker) que se publica aparte, en la cuenta de Cloudflare de Joan; ver `puente/LEEME.md` |
| `tools/` | Construcción, datos de la demo (inventados) y pruebas |

## Construir

```
python3 tools/build.py        # → dist/index.html (todo dentro)
python3 tools/deploy_v2.py    # → deploy/v2/ (rutas para /m1m0ney/v2/)
tools/chk.sh                  # comprueba la sintaxis del JS montado
```

`deploy/v2/index.html`, `manifest.webmanifest` y `sw.js` son los archivos que se publican en `v2/`.
En cada publicación se sube el número de caché de `v2/sw.js` (`m1m0ney2-vN`), y siempre después de `index.html`.

## Pruebas

```
node tools/test-core.js && node tools/test-fiscal.js && node tools/test-intercambio.js && node tools/test-24.js && node tools/test-25.js
python3 tools/test-fase7.py   # Playwright, 393×852 (requiere servir la web en :8765)
python3 tools/test-hud.py     # Playwright: modo HUD y Comparar
```

Las pruebas de Playwright y el generador de la demo usan rutas del entorno de trabajo (`/home/claude/...`):
antes de usarlos en otro sitio, ajusta esas rutas.

Los datos de `tools/demo-gen.js` son inventados. Ningún dato real va al repositorio: lo de cada
persona vive solo en su móvil.
