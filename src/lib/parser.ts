/**
 * Parser del HTML renderizado por el servidor (SSR) de colombiatebusca.com.
 *
 * colombiatebusca.com no expone una API JSON documentada; el sitio renderiza
 * las personas en HTML con parámetros GET (`?tab=persons&q=&status=&category=
 * &sort=&page=`). Este módulo extrae la información de ese HTML.
 */

export type PersonStatus = 'missing' | 'found';

export interface Stats {
  total: string;
  missing: string;
  found: string;
}

export interface PersonCard {
  id: string;
  mediaId: string | null;
  name: string;
  status: PersonStatus;
  statusLabel: string;
  category: string | null;
  code: string | null;
  documentMasked: string | null;
  ageYears: number | null;
  gender: string | null;
  location: string | null;
  registeredAt: string | null;
  privacyReduced: boolean;
  /** URL pública de la publicación en colombiatebusca.com */
  shareUrl: string;
  /** Texto de difusión, p. ej. "Ayúdanos a localizar a ... en Colombia." */
  shareText: string;
}

export interface Pagination {
  page: number;
  totalPages: number;
  totalResults: number;
  hasNext: boolean;
}

export interface PersonDetailField {
  label: string;
  value: string;
}

export interface PersonDetail extends PersonCard {
  fullPhotoUrl: string | null;
  fields: PersonDetailField[];
  whatsappUrl: string | null;
  facebookUrl: string | null;
  twitterUrl: string | null;
  posterUrl: string | null;
  /** true si la publicación permite "Tengo información" */
  hasInfoAction: boolean;
}

const UUID_RE = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

/** Decodifica las entidades HTML más comunes. */
export function decodeEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCharCode(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCharCode(Number(dec)),
    );
}

/** Elimina las etiquetas HTML de un fragmento y decodifica entidades. */
function cleanHtml(fragment: string): string {
  return decodeEntities(fragment.replace(/<[^>]*>/g, '').trim());
}

export function parseStats(html: string): Stats | null {
  const grab = (className: string) => {
    const m = html.match(
      new RegExp(`class="${className}"[\\s\\S]*?<strong>([\\d.]+)<\\/strong>`),
    );
    return m ? m[1] : null;
  };
  const total = grab('stat stat-total');
  const missing = grab('stat stat-missing');
  const found = grab('stat stat-found');
  if (!total && !missing && !found) return null;
  return { total: total ?? '—', missing: missing ?? '—', found: found ?? '—' };
}

export function parsePagination(html: string): Pagination | null {
  const m = html.match(/Página (\d+) de (\d+) · ([\d.]+) resultados/);
  if (!m) return null;
  const page = Number(m[1]);
  const totalPages = Number(m[2]);
  const totalResults = Number(m[3].replace(/\./g, ''));
  // La página siguiente existe si hay un enlace con page= dentro del nav
  const nav = html.match(/<nav class="pagination"[^>]*>([\s\S]*?)<\/nav>/);
  const hasNext = nav ? /page=\d+/.test(nav[1]) : page < totalPages;
  return { page, totalPages, totalResults, hasNext };
}

/** Extrae los campos de una tarjeta `<article class="card">`. */
function parseCard(block: string): PersonCard | null {
  const idMatch = block.match(new RegExp(`person=(${UUID_RE})`));
  if (!idMatch) return null;
  const id = idMatch[1];

  const mediaMatch = block.match(
    new RegExp(`media\\.php\\?id=(${UUID_RE})&type=thumb`),
  );
  const nameMatch = block.match(
    /class="card-body"[\s\S]*?<h2><a[^>]*>([\s\S]*?)<\/a><\/h2>/,
  );
  const codeMatch = block.match(/class="card-code">([\s\S]*?)<\/p>/);
  const statusMatch = block.match(/badge badge-(missing|found)">([\s\S]*?)<\/span>/);
  const categoryMatch = block.match(/badge badge-category">([\s\S]*?)<\/span>/);

  let status: PersonStatus = 'missing';
  if (statusMatch && statusMatch[1] === 'found') status = 'found';

  // Líneas meta de la tarjeta
  const metaRe = /class="meta([^"]*)">([\s\S]*?)<\/p>/g;
  let meta: RegExpExecArray | null;
  let documentMasked: string | null = null;
  let ageYears: number | null = null;
  let gender: string | null = null;
  let location: string | null = null;
  let registeredAt: string | null = null;
  let privacyReduced = false;
  while ((meta = metaRe.exec(block)) !== null) {
    const extra = meta[1];
    const content = decodeEntities(meta[2]).trim();
    if (extra.includes('privacy-reduced')) {
      privacyReduced = true;
      continue;
    }
    if (content.startsWith('▣')) {
      const parts = content
        .replace(/^▣\s*/, '')
        .split('-')
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length > 0) documentMasked = parts[0];
      const rest = parts.slice(1).join(' - ');
      const ageMatch = rest.match(/(\d+)\s*años?/);
      if (ageMatch) ageYears = Number(ageMatch[1]);
      const genderMatch = rest.match(
        /(masculino|femenino|no binario|sin especificar)/i,
      );
      if (genderMatch) gender = genderMatch[1].toLowerCase();
    } else if (content.startsWith('⌖')) {
      location = content.replace(/^⌖\s*/, '').trim() || null;
    } else if (content.startsWith('▦')) {
      registeredAt = content.replace(/^▦\s*/, '').trim() || null;
    }
  }

  const name = nameMatch ? cleanHtml(nameMatch[1]) : 'Persona sin nombre';
  return {
    id,
    mediaId: mediaMatch ? mediaMatch[1] : null,
    name,
    status,
    statusLabel: status === 'missing' ? 'Por localizar' : 'Localizada',
    category: categoryMatch ? cleanHtml(categoryMatch[1]) : null,
    code: codeMatch ? cleanHtml(codeMatch[1]) : null,
    documentMasked,
    ageYears,
    gender,
    location,
    registeredAt,
    privacyReduced,
    shareUrl: `https://colombiatebusca.com/?person=${id}`,
    shareText: `Ayúdanos a localizar a ${name} en Colombia.`,
  };
}

/** Parsea la lista de tarjetas de personas de la página. */
export function parseCardsList(html: string): PersonCard[] {
  const cards: PersonCard[] = [];
  const re = /<article class="card">([\s\S]*?)<\/article>/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    const card = parseCard(match[1]);
    if (card) cards.push(card);
  }
  return cards;
}

/** Parsea el panel de detalle (`/?person=<uuid>`). */
export function parsePersonDetail(html: string): PersonDetail | null {
  const drawer = html.match(
    /<aside class="drawer[^"]*" id="detailDrawer"[\s\S]*?<\/aside>/,
  );
  if (!drawer) return null;
  const block = drawer[0];

  const nameMatch = block.match(/<h1>([\s\S]*?)<\/h1>/);
  const photoMatch = block.match(
    new RegExp(`media\\.php\\?id=(${UUID_RE})&type=full`),
  );
  const statusMatch = block.match(/badge badge-(missing|found)"/);
  const status: PersonStatus = statusMatch && statusMatch[1] === 'found' ? 'found' : 'missing';

  // Campos <dl> del bloque "Detalles"
  const dlMatch = block.match(/class="detail-box"[\s\S]*?<dl>([\s\S]*?)<\/dl>/);
  const fields: PersonDetailField[] = [];
  if (dlMatch) {
    const pairRe = /<dt>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g;
    let pair: RegExpExecArray | null;
    while ((pair = pairRe.exec(dlMatch[1])) !== null) {
      const label = cleanHtml(pair[1]);
      const value = cleanHtml(pair[2]);
      if (label && value) fields.push({ label, value });
    }
  }

  const get = (label: string) =>
    fields.find((f) => f.label.toLowerCase().includes(label))?.value ?? null;

  const actionsMatch = block.match(
    /class="drawer-actions"[^>]*>([\s\S]*?)(?=<\/div>)/,
  );
  const actions = actionsMatch ? actionsMatch[1] : block;

  const wa = actions.match(/href="(https:\/\/wa\.me\/[^"]+)"/);
  const fb = actions.match(/href="(https:\/\/www\.facebook\.com\/sharer[^"]+)"/);
  const tw = actions.match(/href="(https:\/\/twitter\.com\/intent[^"]+)"/);
  const poster = actions.match(/href="(\/poster\.php\?person=[^"]+)"/);

  const idMatch = block.match(new RegExp(`person=(${UUID_RE})`)) ?? html.match(new RegExp(`person=(${UUID_RE})`));
  const id = idMatch ? idMatch[1] : '';

  const name = nameMatch ? cleanHtml(nameMatch[1]) : 'Persona sin nombre';
  const ageMatch = (get('edad') ?? '').match(/(\d+)\s*años?/);

  return {
    id,
    mediaId: photoMatch ? photoMatch[1] : null,
    name,
    status,
    statusLabel: status === 'missing' ? 'Por localizar' : 'Localizada',
    category: get('categoría'),
    code: get('código'),
    documentMasked: get('documento'),
    ageYears: ageMatch ? Number(ageMatch[1]) : null,
    gender: get('género'),
    location: get('último lugar visto'),
    registeredAt: get('registrado'),
    privacyReduced: fields.length === 0 || !!get('estado')?.includes('Localizada'),
    shareUrl: `https://colombiatebusca.com/?person=${id}`,
    shareText: `Ayúdanos a localizar a ${name} en Colombia.`,
    fullPhotoUrl: photoMatch
      ? `https://colombiatebusca.com/media.php?id=${photoMatch[1]}&type=full`
      : null,
    fields,
    whatsappUrl: wa ? decodeEntities(wa[1]) : null,
    facebookUrl: fb ? decodeEntities(fb[1]) : null,
    twitterUrl: tw ? decodeEntities(tw[1]) : null,
    posterUrl: poster ? `https://colombiatebusca.com${poster[1]}` : null,
    hasInfoAction: /data-open="infoModal"/.test(block),
  };
}
