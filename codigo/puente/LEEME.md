# Puente de precios de M1M0NEY

Un Cloudflare Worker gratuito que la app usa para traer el último precio de fondos, ETF, acciones y cripto
desde Yahoo Finance (Yahoo no deja que una web le pregunte directamente). Recibe solo códigos (ISIN o ticker),
nunca importes ni participaciones, y no guarda nada. El plan gratuito de Cloudflare permite 100.000
peticiones al día; la app hace unas pocas al mes.

## Ponerlo en marcha (una vez, unos 5 minutos)

1. Crea una cuenta gratuita en https://dash.cloudflare.com/sign-up (no pide tarjeta).
2. En el panel: **Compute (Workers) › Workers & Pages › Create › Create Worker** (o «Start with Hello World»).
   Ponle de nombre `precios` y pulsa **Deploy**.
3. Pulsa **Edit code**, borra lo que hay, pega entero el contenido de `worker.js` y pulsa **Deploy**.
4. Copia la dirección que aparece arriba: `https://precios.<tu-subdominio>.workers.dev`.
5. (Opcional) **Settings › Variables and Secrets › Add**: tipo *Secret*, nombre `CLAVE`, una palabra que solo tú sepas.
6. En la app: **Ajustes › Precios de mercado** → pega la dirección (y la clave si la pusiste) → **Probar** → enciende → **Guardar**.
7. En la ficha de cada posición, **Más detalles › Precio de mercado › Buscar por ISIN o ticker**, y elige el mercado donde la tienes.

## Lo que contesta

- `GET /` → `{ ok, nombre: "puente-m1m0ney", version }`
- `GET /buscar?q=IE00B03HCZ61` → hasta 6 mercados, cada uno con símbolo, nombre, mercado, clase, precio, moneda y fecha
- `GET /precios?s=0P00000RQC.F,BTC-EUR` → precio, moneda y fecha de cada símbolo (hasta 30)

Solo contesta a la app publicada (`https://kaishenlog.github.io`; se cambia con la variable `ORIGENES`) y, si hay
`CLAVE`, a quien envíe la misma clave en la cabecera `X-Clave`.

## Probarlo

`cp worker.js worker.mjs && node prueba.mjs` hace 14 comprobaciones contra Yahoo de verdad (Node 18 o posterior).

## Límites

- Yahoo no tiene una API oficial: si cambia, se arregla este archivo sin tocar la app.
- Los fondos dan el valor liquidativo de uno a tres días antes; los ETF y las acciones, con unos 15 minutos de retraso.
- Los planes de pensiones se buscan por su código de la DGS (`N` y cuatro cifras) en Finect, con
  unos días de retraso. Es una página web, no un servicio de datos: si cambia de aspecto, se arregla este archivo.
  QueFondos no sirve: recorta la ficha cuando se le pregunta desde Cloudflare.
- Las cuentas del banco no tienen precio público: se siguen tecleando.
