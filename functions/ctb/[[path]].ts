/**
 * Proxy de Cloudflare Pages para la versión web.
 *
 * colombiatebusca.com no envía cabeceras CORS, por lo que el navegador
 * bloquea los fetch directos. Esta función recibe las peticiones a
 * `/ctb?...` (ver src/lib/api.ts) y las reenvía al sitio por el lado del
 * servidor (Workers), devolviendo el HTML sin restricciones de CORS.
 *
 * Las imágenes (`/ctb/media.php?...`) se reenvían como binario (sin tocar
 * los bytes) y se guardan en la caché de Cloudflare (Cache API + s-maxage)
 * para que las fotos de las personas carguen lo más rápido posible en
 * visitas repetidas y al hacer scroll, sin golpear al sitio (que es lento).
 */

const TARGET = 'https://colombiatebusca.com';

/** Duración de caché de las imágenes (en segundos): 1 día. */
const MEDIA_CACHE_TTL = 60 * 60 * 24;

interface ProxyContext {
  request: Request;
}

/** Extensión de Cloudflare Workers: opciones de caché y resizing del CDN. */
interface FetchInitWithCF extends RequestInit {
  cf?: {
    cacheTtl?: number;
    cacheEverything?: boolean;
    image?: {
      width?: number;
      fit?: string;
      format?: string;
    };
  };
}

export const onRequest = async (context: ProxyContext) => {
  const url = new URL(context.request.url);
  // /ctb?tab=persons... → /?tab=persons...
  const targetPath = url.pathname.replace(/^\/ctb/, '') || '/';
  const isMedia = targetPath.includes('/media.php');
  const isThumb = url.searchParams.get('type') === 'thumb';
  const target = `${TARGET}${targetPath}${url.search}`;

  if (isMedia) {
    // caches.default es la caché por defecto de Cloudflare Workers (el
    // tipado del DOM solo expone caches.open).
    const cache = (caches as unknown as { default: Cache }).default;
    const cacheKey = new Request(target);

    // 1) Intenta servir desde la caché de Cloudflare.
    const cached = await cache.match(cacheKey);
    if (cached) {
      return new Response(cached.body, {
        status: cached.status,
        headers: {
          'Content-Type': cached.headers.get('Content-Type') ?? 'image/jpeg',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control':
            cached.headers.get('Cache-Control') ?? `public, max-age=${MEDIA_CACHE_TTL}`,
          'X-Cache-Status': 'HIT',
        },
      });
    }

    // 2) Descarga el binario del sitio y lo devuelve tal cual.
    try {
      const res = await fetch(target, {
        method: context.request.method,
        headers: {
          Accept: '*/*',
          'User-Agent':
            'Mozilla/5.0 (compatible; ColombiaTeBuscaApp/1.0; +https://colombiatebusca.com)',
        },
        // Además, pide al CDN que guarde la respuesta del sitio. Si la cuenta
        // tiene Image Resizing, las imágenes se reescalan a WebP (mucho más
        // ligeras); si no, la opción se ignora y llega el original.
        cf: {
          cacheTtl: MEDIA_CACHE_TTL,
          cacheEverything: true,
          image: isThumb
            ? { width: 180, fit: 'scale-down', format: 'webp' }
            : { width: 800, fit: 'scale-down', format: 'webp' },
        },
      } as FetchInitWithCF);

      const contentType = res.headers.get('Content-Type') ?? 'image/jpeg';
      const body = await res.arrayBuffer();
      const response = new Response(body, {
        status: res.status,
        headers: {
          'Content-Type': contentType,
          'Access-Control-Allow-Origin': '*',
          // Cache en navegador (max-age) y en CDN (s-maxage).
          'Cache-Control': `public, max-age=${MEDIA_CACHE_TTL}, s-maxage=${MEDIA_CACHE_TTL}`,
          'X-Cache-Status': 'MISS',
        },
      });

      // 3) Guarda en la caché para la próxima visita (solo respuestas OK).
      if (res.status === 200) {
        await cache.put(cacheKey, response.clone());
      }
      return response;
    } catch {
      return new Response('Error al conectar con colombiatebusca.com', {
        status: 502,
        headers: {
          'Content-Type': 'text/plain; charset=UTF-8',
          'Access-Control-Allow-Origin': '*',
        },
      });
    }
  }

  // HTML: se reenvía sin cachear en el navegador, pero con 60 s de caché en
  // el CDN para que las visitas repetidas carguen antes (y sus fotos también).
  try {
    const res = await fetch(target, {
      method: context.request.method,
      headers: {
        Accept: 'text/html,application/xhtml+xml',
        'User-Agent':
          'Mozilla/5.0 (compatible; ColombiaTeBuscaApp/1.0; +https://colombiatebusca.com)',
      },
    });
    const body = await res.text();
    return new Response(body, {
      status: res.status,
      headers: {
        'Content-Type': res.headers.get('Content-Type') ?? 'text/html; charset=UTF-8',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=0, s-maxage=60, must-revalidate',
      },
    });
  } catch {
    return new Response('Error al conectar con colombiatebusca.com', {
      status: 502,
      headers: {
        'Content-Type': 'text/plain; charset=UTF-8',
        'Access-Control-Allow-Origin': '*',
      },
    });
  }
};
