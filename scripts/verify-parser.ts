/**
 * Verifica el parser contra el HTML real de colombiatebusca.com.
 * Uso: npx tsx scripts/verify-parser.ts
 */
import { fetchPersonDetail, fetchPersonsPage } from '../src/lib/api';

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error(`  ✗ ${msg}`);
    process.exitCode = 1;
  } else {
    console.log(`  ✓ ${msg}`);
  }
}

async function main() {
  console.log('▶ Página 1 (todas las personas)…');
  const page = await fetchPersonsPage({}, 1);
  assert(page.items.length > 0, `tarjetas parseadas (${page.items.length})`);
  assert(page.pagination !== null, 'paginación presente');
  console.log('  paginación:', JSON.stringify(page.pagination));
  console.log('  stats:', JSON.stringify(page.stats));

  const first = page.items[0];
  console.log('  primera persona:', first.name, '|', first.statusLabel, '|', first.code);
  assert(!!first.id, 'id presente');
  assert(!!first.shareUrl, 'shareUrl presente');
  if (first.mediaId) console.log('  mediaId:', first.mediaId);

  // personas sin foto / datos reducidos
  const missing = await fetchPersonsPage({ status: 'missing' }, 1);
  const found = await fetchPersonsPage({ status: 'found' }, 1);
  console.log('▶ Por localizar:', missing.items.length, '| Localizadas:', found.items.length);
  const privacyItem = found.items.find((p) => p.privacyReduced);
  console.log('  muestra con privacidad reducida:', privacyItem ? privacyItem.name : '(ninguna)');

  // detalle
  console.log('▶ Detalle de', first.name, '…');
  const detail = await fetchPersonDetail(first.id);
  assert(detail.name.length > 0, `nombre: ${detail.name}`);
  assert(detail.fields.length > 0, `campos de detalle (${detail.fields.length})`);
  console.log('  campos:', detail.fields.map((f) => `${f.label}=${f.value}`).join(' | '));
  console.log('  foto full:', detail.fullPhotoUrl ? 'sí' : 'no');
  console.log('  whatsapp:', detail.whatsappUrl ? 'sí' : 'no');
  console.log('  poster:', detail.posterUrl ? 'sí' : 'no');
  console.log('  tiene acción "Tengo información":', detail.hasInfoAction);

  // búsqueda
  console.log('▶ Búsqueda "Caraballo"…');
  const search = await fetchPersonsPage({ q: 'Caraballo' }, 1);
  console.log('  resultados:', search.items.length, '| total:', search.pagination?.totalResults);
  assert(search.items.length > 0, 'búsqueda devuelve resultados');
  assert(search.items.some((p) => p.name.includes('Caraballo')), 'algún resultado contiene "Caraballo"');

  console.log(process.exitCode ? '\n✗ HUBO ERRORES' : '\n✓ Todo correcto');
}

main().catch((e) => {
  console.error('Error fatal:', e);
  process.exitCode = 1;
});
