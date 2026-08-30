/**
 * Cliente de datos para colombiatebusca.com.
 *
 * El sitio no expone una API JSON: se consume su interfaz HTML
 * server-rendered vía parámetros GET y se parsea con src/lib/parser.ts.
 */

import {
  parseCardsList,
  parsePagination,
  parsePersonDetail,
  parseStats,
  type Pagination,
  type PersonCard,
  type PersonDetail,
  type Stats,
} from './parser';

export const BASE_URL = 'https://colombiatebusca.com';

/**
 * En web, las peticiones pasan por el proxy del servidor (server/server.js)
 * para evitar el bloqueo CORS del sitio. En móvil (sin CORS) y en Node
 * (scripts) se usa el sitio directamente.
 */
const IS_WEB =
  typeof window !== 'undefined' && typeof window.document !== 'undefined';

export const API_BASE: string = IS_WEB ? '/ctb' : BASE_URL;

/**
 * Base para las imágenes. En web se usa el proxy relativo `/ctb`; en móvil
 * el proxy absoluto de Cloud Run (server/server.js): cachea las fotos en
 * memoria y las redimensiona a WebP, por lo que cargan mucho más rápido
 * que directas al sitio (que tarda ~1 s por imagen).
 */
const MEDIA_BASE: string = IS_WEB
  ? '/ctb'
  : 'https://tebusca.hamstersoftware.com/ctb';

const DEFAULT_HEADERS = {
  Accept: 'text/html,application/xhtml+xml',
  'User-Agent':
    'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
};

export interface ListFilters {
  /** Texto: nombre, cédula, código o ubicación */
  q?: string;
  /** Estado: '' todos, 'missing' por localizar, 'found' localizadas */
  status?: '' | 'missing' | 'found';
  /** Categoría por id ('1'..'12') o '' para todas */
  category?: string;
  /** Orden de resultados */
  sort?: 'recent' | 'oldest' | 'missing_first' | 'found_first';
}

export const DEFAULT_FILTERS: ListFilters = {
  q: '',
  status: '',
  category: '',
  sort: 'recent',
};

export const CATEGORIES: { id: string; label: string }[] = [
  { id: '', label: 'Todas las categorías' },
  { id: '1', label: 'Desastre natural' },
  { id: '2', label: 'Terremoto' },
  { id: '3', label: 'Inundación' },
  { id: '4', label: 'Deslizamiento' },
  { id: '5', label: 'Emergencia hospitalaria' },
  { id: '6', label: 'Persona extraviada' },
  { id: '7', label: 'Adulto mayor desorientado' },
  { id: '8', label: 'Menor de edad desaparecido' },
  { id: '9', label: 'Persona con discapacidad' },
  { id: '10', label: 'Conflicto familiar' },
  { id: '11', label: 'Reporte comunitario' },
  { id: '12', label: 'Otra' },
];

export const SORT_OPTIONS: { id: ListFilters['sort']; label: string }[] = [
  { id: 'recent', label: 'Más recientes' },
  { id: 'oldest', label: 'Más antiguas' },
  { id: 'missing_first', label: 'Por localizar primero' },
  { id: 'found_first', label: 'Localizadas primero' },
];

export function categoryLabel(id: string): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

export function mediaUrl(mediaId: string, type: 'thumb' | 'full' = 'thumb'): string {
  // Pasa por el proxy /ctb (Cloudflare), que cachea las imágenes en el CDN,
  // las redimensiona a WebP y acelera la carga en web y en móvil.
  return `${MEDIA_BASE}/media.php?id=${mediaId}&type=${type}`;
}

/** Construye la URL de la lista. Se arma a mano para compatibilidad con Hermes. */
export function buildListUrl(filters: ListFilters, page: number): string {
  const parts: string[] = ['tab=persons'];
  if (filters.q) parts.push(`q=${encodeURIComponent(filters.q)}`);
  if (filters.status) parts.push(`status=${filters.status}`);
  if (filters.category) parts.push(`category=${filters.category}`);
  if (filters.sort) parts.push(`sort=${filters.sort}`);
  if (page > 1) parts.push(`page=${page}`);
  return `${API_BASE}?${parts.join('&')}`;
}

export interface ListPage {
  items: PersonCard[];
  pagination: Pagination | null;
  stats: Stats | null;
}

async function fetchHtml(url: string): Promise<string> {
  const res = await fetch(url, { headers: DEFAULT_HEADERS });
  if (!res.ok) {
    throw new Error(`Error ${res.status} al consultar colombiatebusca.com`);
  }
  return res.text();
}

/** Trae una página de personas con los filtros indicados. */
export async function fetchPersonsPage(
  filters: ListFilters,
  page = 1,
): Promise<ListPage> {
  const html = await fetchHtml(buildListUrl(filters, page));
  return {
    items: parseCardsList(html),
    pagination: parsePagination(html),
    stats: parseStats(html),
  };
}

/** Trae el detalle completo de una persona. */
export async function fetchPersonDetail(id: string): Promise<PersonDetail> {
  const html = await fetchHtml(`${API_BASE}?person=${encodeURIComponent(id)}`);
  const detail = parsePersonDetail(html);
  if (!detail) {
    throw new Error('No se pudo cargar el detalle de la persona');
  }
  return detail;
}
