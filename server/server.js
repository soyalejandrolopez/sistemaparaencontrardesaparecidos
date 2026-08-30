/**
 * Servidor de Cloud Run para la versión web de "Colombia te busca".
 *
 * Reemplaza a Cloudflare Pages + Functions:
 *  - Sirve los estáticos de Expo (dist/) con SPA fallback a index.html.
 *  - Inyecta las etiquetas SEO (Open Graph, JSON-LD…) en el HTML.
 *  - Reenvía /ctb/* a colombiatebusca.com por el lado del servidor
 *    (evita el bloqueo CORS del sitio en el navegador).
 *  - Las imágenes (/ctb/media.php…) se reescalan a WebP con sharp y se
 *    cachean en memoria (TTL 1 día) para que carguen rápido en scroll.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 8080);

const TARGET = 'https://colombiatebusca.com';

/** URL pública del sitio, usada en las etiquetas de SEO. */
const SITE_URL = process.env.SITE_URL || 'https://colombiatebusca-app.run.app';

const SITE_NAME = 'Colombia te busca';
const DESCRIPTION =
  'Registro ciudadano para encontrar a personas desaparecidas o por localizar en Colombia. Busca por nombre, cédula, código o ubicación y comparte su ficha para ayudarlas a volver a casa.';
const TITLE = `${SITE_NAME} | Personas desaparecidas en Colombia`;

const SEO_HEAD = `
  <title>${TITLE}</title>
  <meta name="description" content="${DESCRIPTION}" />
  <meta name="keywords" content="personas desaparecidas Colombia, buscar desaparecidos, localizar personas, desaparecidos, por localizar, búsqueda de personas, registro ciudadano" />
  <meta name="author" content="Hamster Software" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${SITE_URL}/" />
  <meta name="theme-color" content="#0b2f6b" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="${SITE_NAME}" />
  <meta property="og:locale" content="es_CO" />
  <meta property="og:title" content="${TITLE}" />
  <meta property="og:description" content="${DESCRIPTION}" />
  <meta property="og:url" content="${SITE_URL}/" />
  <meta property="og:image" content="${SITE_URL}/og-image.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="Colombia te busca — personas desaparecidas o por localizar en Colombia" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${TITLE}" />
  <meta name="twitter:description" content="${DESCRIPTION}" />
  <meta name="twitter:image" content="${SITE_URL}/og-image.png" />
  <link rel="preconnect" href="https://colombiatebusca.com" />
  <link rel="dns-prefetch" href="https://colombiatebusca.com" />
  <script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: SITE_NAME,
        description: DESCRIPTION,
        inLanguage: 'es',
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${SITE_URL}/?tab=persons&q={search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: SITE_URL,
        logo: { '@type': 'ImageObject', url: `${SITE_URL}/og-image.png` },
      },
    ],
  })}</script>
`;

const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.js': 'text/javascript; charset=UTF-8',
  '.mjs': 'text/javascript; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.txt': 'text/plain; charset=UTF-8',
  '.xml': 'application/xml; charset=UTF-8',
  '.map': 'application/json; charset=UTF-8',
};

/** TTL de caché de imágenes (1 día). */
const MEDIA_CACHE_TTL = 60 * 60 * 24;

/** Caché en memoria: clave → { data, expiresAt } */
const cache = new Map();

function cacheGet(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function cacheSet(key, data, ttlSeconds) {
  cache.set(key, { data, expiresAt: Date.now() + ttlSeconds * 1000 });
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=UTF-8',
    'Access-Control-Allow-Origin': '*',
    ...headers,
  });
  res.end(body);
}

/** Convierte la cabecera Cache-Control de Node (s-maxage) a algo válido. */
function sMaxAge(seconds) {
  return `public, max-age=0, s-maxage=${seconds}, must-revalidate`;
}

async function proxyToSite(req, res, targetPath, search) {
  const target = `${TARGET}${targetPath}${search}`;
  const isMedia = targetPath.includes('/media.php');
  const isThumb = new URLSearchParams(search).get('type') === 'thumb';

  if (isMedia) {
    const cacheKey = `media:${target}`;
    const cached = cacheGet(cacheKey);
    if (cached) {
      res.writeHead(200, {
        'Content-Type': cached.type,
        'Cache-Control': `public, max-age=${MEDIA_CACHE_TTL}`,
        'Access-Control-Allow-Origin': '*',
        'X-Cache-Status': 'HIT',
      });
      res.end(cached.data);
      return;
    }

    try {
      const upstream = await fetch(target, {
        method: req.method,
        headers: {
          Accept: '*/*',
          'User-Agent':
            'Mozilla/5.0 (compatible; ColombiaTeBuscaApp/1.0; +https://colombiatebusca.com)',
        },
      });
      const buf = Buffer.from(await upstream.arrayBuffer());

      let type = upstream.headers.get('Content-Type') ?? 'image/jpeg';
      let data = buf;
      // Reescala a WebP (miniaturas ~5× más ligeras) como hacía Cloudflare.
      try {
        const width = isThumb ? 180 : 800;
        data = await sharp(buf)
          .resize({ width, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 80 })
          .toBuffer();
        type = 'image/webp';
      } catch {
        // Si sharp no puede procesar, se sirve el original.
      }

      cacheSet(cacheKey, { data, type }, MEDIA_CACHE_TTL);

      res.writeHead(upstream.status, {
        'Content-Type': type,
        'Cache-Control': `public, max-age=${MEDIA_CACHE_TTL}`,
        'Access-Control-Allow-Origin': '*',
        'X-Cache-Status': 'MISS',
      });
      res.end(data);
    } catch {
      send(res, 502, 'Error al conectar con colombiatebusca.com');
    }
    return;
  }

  try {
    const upstream = await fetch(target, {
      method: req.method,
      headers: {
        Accept: 'text/html,application/xhtml+xml',
        'User-Agent':
          'Mozilla/5.0 (compatible; ColombiaTeBuscaApp/1.0; +https://colombiatebusca.com)',
      },
    });
    const body = await upstream.text();
    res.writeHead(upstream.status, {
      'Content-Type': upstream.headers.get('Content-Type') ?? 'text/html; charset=UTF-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': sMaxAge(60),
    });
    res.end(body);
  } catch {
    send(res, 502, 'Error al conectar con colombiatebusca.com');
  }
}

/** Inyecta las etiquetas SEO en el HTML generado por Expo. */
function injectSeo(html) {
  return html
    .replace('<html lang="en">', '<html lang="es">')
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .replace('</head>', `${SEO_HEAD}\n  </head>`);
}

function serveStatic(res, filePath, status = 200) {
  const ext = path.extname(filePath).toLowerCase();
  const type = MIME_TYPES[ext] ?? 'application/octet-stream';
  fs.readFile(filePath, (err, data) => {
    if (err) {
      send(res, 404, 'Not found');
      return;
    }
    res.writeHead(status, {
      'Content-Type': type,
      'Cache-Control': type.startsWith('text/html')
        ? 'no-cache'
        : 'public, max-age=31536000, immutable',
    });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`);

  // Proxy de datos a colombiatebusca.com.
  if (url.pathname.startsWith('/ctb')) {
    const targetPath = url.pathname.replace(/^\/ctb/, '') || '/';
    proxyToSite(req, res, targetPath, url.search);
    return;
  }

  // Servir archivos estáticos reales.
  const candidate = path.normalize(path.join(DIST_DIR, url.pathname));
  if (candidate.startsWith(DIST_DIR)) {
    fs.stat(candidate, (err, stat) => {
      if (!err && stat.isFile()) {
        serveStatic(res, candidate);
        return;
      }
      // SPA fallback: cualquier ruta no estática sirve index.html.
      fs.readFile(path.join(DIST_DIR, 'index.html'), (e2, html) => {
        if (e2) {
          send(res, 500, 'index.html no encontrado');
          return;
        }
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=UTF-8',
          'Cache-Control': 'no-cache',
        });
        res.end(injectSeo(html.toString()));
      });
    });
    return;
  }

  send(res, 400, 'Bad request');
});

server.listen(PORT, () => {
  console.log(`colombiatebusca-app server listening on :${PORT}`);
});