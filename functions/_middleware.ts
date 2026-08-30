/**
 * Middleware de Cloudflare Pages.
 *
 * La app web usa `output: "single"`, por lo que Expo genera un único
 * index.html mínimo. Este middleware inyecta en la respuesta HTML las
 * etiquetas de SEO (título, descripción, Open Graph, Twitter Cards y
 * JSON-LD) en el servidor, para que Google, Bing, Yahoo y demás buscadores
 * indexen la app aunque no ejecuten JavaScript.
 */

const SITE_URL = 'https://colombiatebusca-app.pages.dev';
const SITE_NAME = 'Colombia te busca';
const DESCRIPTION =
  'Registro ciudadano para encontrar a personas desaparecidas o por localizar en Colombia. Busca por nombre, cédula, código o ubicación y comparte su ficha para ayudarlas a volver a casa.';

const TITLE = `${SITE_NAME} | Personas desaparecidas en Colombia`;

const STRUCTURED_DATA = {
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
};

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
  <script type="application/ld+json">${JSON.stringify(STRUCTURED_DATA)}</script>
`;

interface MiddlewareContext {
  request: Request;
  next: () => Promise<Response>;
}

export const onRequest = async (context: MiddlewareContext) => {
  const url = new URL(context.request.url);
  // Los datos (/ctb/*) y los assets no se tocan: solo el HTML de la app.
  if (url.pathname.startsWith('/ctb')) {
    return context.next();
  }

  const response = await context.next();
  const contentType = response.headers.get('Content-Type') ?? '';
  if (!contentType.includes('text/html')) {
    return response;
  }

  let html = await response.text();
  html = html.replace('<html lang="en">', '<html lang="es">');
  // Quita el <title> estático que genera Expo para dejar solo el inyectado.
  html = html.replace(/<title>[\s\S]*?<\/title>/, '');
  html = html.replace('</head>', `${SEO_HEAD}\n  </head>`);

  return new Response(html, {
    status: response.status,
    headers: {
      ...Object.fromEntries(response.headers.entries()),
      'Content-Type': 'text/html; charset=UTF-8',
    },
  });
};
