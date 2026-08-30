# Colombia te busca — App móvil

App en **React Native (Expo)** para consultar a las **personas desaparecidas o por
localizar en Colombia** registradas en la plataforma ciudadana
[colombiatebusca.com](https://colombiatebusca.com).

## ¿Cómo obtiene los datos?

colombiatebusca.com **no expone una API JSON documentada**. El sitio renderiza
las personas en el servidor (SSR) y su interfaz se consume con parámetros GET:

- **Lista**: `/?tab=persons&q=&status=&category=&sort=&page=` → HTML con las
  tarjetas de personas (cada página trae 20 registros; el total supera los
  5.000).
- **Detalle**: `/?person=<uuid>` → panel lateral con todos los datos.
- **Fotos**: `/media.php?id=<uuid>&type=thumb|full`.
- **Filtros**: estado (`missing`/`found`), categoría (`1`–`12`), orden
  (`recent`, `oldest`, `missing_first`, `found_first`).

La app descarga ese HTML y lo parsea en
[`src/lib/parser.ts`](src/lib/parser.ts); el cliente HTTP vive en
[`src/lib/api.ts`](src/lib/api.ts). Al no haber CORS en React Native, el
`fetch` funciona de forma directa en iOS y Android.

> ⚠️ En la **web** (`npm run web`) el navegador bloquea el fetch por CORS
> (el sitio no envía cabeceras `Access-Control-Allow-Origin`). La app móvil no
> tiene esta limitación. La capa de datos se puede verificar con
> `npx tsx scripts/verify-parser.ts`.

## Funcionalidades

- Lista de todas las personas con **scroll infinito** y *pull-to-refresh*.
- **Búsqueda** por nombre, cédula, código o ubicación (con debounce).
- **Filtros**: estado (por localizar / localizadas) vía tarjetas de
  estadísticas o chips, categoría y orden en una hoja inferior.
- **Detalle** de cada persona: foto, documento, edad, género, último lugar
  visto, fecha de registro.
- **Acciones de difusión**: compartir por WhatsApp, Facebook, X, copiar
  enlace, afiche imprimible y abrir la publicación original.
- Teléfonos de emergencia (123, 112, 132, 144, 119) con llamada directa.
- Las personas **localizadas** muestran sus datos reducidos por privacidad.

## Ejecutar

```bash
npm install
npx expo start        # QR con Expo Go, o presiona a / i / w
```

## Estructura

```
src/
  app/                 # Rutas (expo-router)
    index.tsx          # Lista + búsqueda + filtros
    person/[id].tsx    # Detalle de persona
  components/          # Tarjetas, filtros, estados, emergencia…
  lib/
    api.ts             # Cliente HTTP y construcción de URLs
    parser.ts          # Parser del HTML de colombiatebusca.com
    theme.ts           # Colores de marca (#0b2f6b, #f6bd00…)
scripts/
  verify-parser.ts     # Verifica el parser contra datos reales del sitio
```

## Verificación

```bash
npx tsc --noEmit       # typecheck
npx expo lint          # lint
npx tsx scripts/verify-parser.ts   # prueba la capa de datos en vivo
```

## Despliegue en Cloudflare Pages

La versión web está publicada en **https://colombiatebusca-app.pages.dev**.

- La app en web consulta los datos vía el proxy `/ctb` de
  [`functions/ctb/[[path]].ts`](functions/ctb/[[path]].ts), que reenvía las
  peticiones a colombiatebusca.com por el lado del servidor (evita el bloqueo
  CORS del sitio). En móvil el HTML se consulta directo al sitio, pero **las
  fotos siempre pasan por el proxy** de Cloudflare: se cachean en el CDN y se
  redimensionan a WebP (miniaturas ~5× más ligeras) para que carguen lo más
  rápido posible en web y en móvil.

Redesplegar:

```bash
npm run deploy:web
# o manualmente:
# npx expo export --platform web
# CLOUDFLARE_ACCOUNT_ID=0a752097fea8d3d143836ffcb796bdc1 \
#   npx wrangler pages deploy dist --project-name colombiatebusca-app --branch main
```

Requiere sesión en Cloudflare (`npx wrangler login`). El proyecto vive en la
cuenta **Business.alejandrolopezmurillo@gmail.com** (id
`0a752097fea8d3d143836ffcb796bdc1`); el deploy se fuerza con
`CLOUDFLARE_ACCOUNT_ID` porque wrangler puede resolver a otra cuenta con el
mismo token.
