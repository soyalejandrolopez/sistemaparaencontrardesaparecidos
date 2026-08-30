import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  DEFAULT_FILTERS,
  fetchPersonsPage,
  mediaUrl,
  type ListFilters,
} from '@/lib/api';
import type { Pagination, PersonCard as PersonCardData, Stats } from '@/lib/parser';
import { Colors, Radius, Shadows, Spacing } from '@/lib/theme';

import EmergencyBox from '@/components/EmergencyBox';
import FilterSheet from '@/components/FilterSheet';
import HamsterCredit from '@/components/HamsterCredit';
import { EmptyState, ErrorState, LoadingState } from '@/components/ListStates';
import PersonCard from '@/components/PersonCard';
import StatsBar, { type StatsSelection } from '@/components/StatsBar';

const STATUS_CHIPS: { value: StatsSelection; label: string; color: string }[] = [
  { value: '', label: 'Todas', color: Colors.primary },
  { value: 'missing', label: 'Por localizar', color: Colors.missing },
  { value: 'found', label: 'Localizadas', color: Colors.found },
];

function useDebouncedValue<T>(value: T, delay = 600): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

interface FiltersRef {
  filters: ListFilters;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();

  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query);
  const [filters, setFilters] = useState<ListFilters>(DEFAULT_FILTERS);

  const [items, setItems] = useState<PersonCardData[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterVisible, setFilterVisible] = useState(false);

  const requestSeq = useRef(0);
  const filtersRef = useRef<FiltersRef>({ filters: { ...DEFAULT_FILTERS, q: '' } });

  const loadPage = useCallback(async (f: ListFilters, targetPage: number, append: boolean) => {
    const seq = ++requestSeq.current;
    try {
      // No se toca estado sincrónicamente aquí: los flags de carga los
      // establecen los llamadores (efecto, refresh o scroll infinito).
      const result = await fetchPersonsPage(f, targetPage);
      if (seq !== requestSeq.current) return;
      setItems((prev) => (append ? [...prev, ...result.items] : result.items));
      setStats(result.stats);
      setPagination(result.pagination);
      setPage(targetPage);
      setError(null);
      // Precalienta las miniaturas de la página recién cargada para que
      // aparezcan al instante al hacer scroll (caché de expo-image).
      if (append) {
        const urls = result.items
          .map((item) => (item.mediaId ? mediaUrl(item.mediaId, 'thumb') : null))
          .filter((u): u is string => u !== null);
        if (urls.length > 0) void Image.prefetch(urls);
      }
    } catch (e) {
      if (seq !== requestSeq.current) return;
      setError(e instanceof Error ? e.message : 'Error de conexión');
      if (!append) setItems([]);
    } finally {
      if (seq !== requestSeq.current) return;
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, []);

  // Recarga cuando cambian los filtros (con la búsqueda debounceada).
  // El efecto sincroniza con un sistema externo (la API del sitio): los
  // cambios de estado iniciales son intencionales y se desactiva la regla.
  useEffect(() => {
    const f: ListFilters = { ...filters, q: debouncedQuery.trim() };
    filtersRef.current.filters = f;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    // Reinicia también los flags de paginación/refresh: si una carga
    // previa quedó en vuelo, su respuesta obsoleta se descarta (seq guard)
    // y no volvería a limpiar estos estados.
    setLoadingMore(false);
    setRefreshing(false);
    setError(null);
    void loadPage(f, 1, false);
  }, [debouncedQuery, filters, loadPage]);

  const handleEndReached = () => {
    if (loading || loadingMore || refreshing) return;
    if (!pagination?.hasNext) return;
    setLoadingMore(true);
    void loadPage(filtersRef.current.filters, page + 1, true);
  };

  const handleRefresh = () => {
    setRefreshing(true);
    void loadPage(filtersRef.current.filters, 1, false);
  };

  const changeStatus = (value: StatsSelection) => {
    setFilters((prev) => ({ ...prev, status: value }));
  };

  const hasActiveFilters = filters.category !== '' || filters.sort !== 'recent';

  const logoMark = (
    <View style={styles.logoBadge}>
      <Image
        source={require('@/assets/images/hamster-logo.png')}
        style={styles.heroLogo}
        contentFit="contain"
        transition={200}
        accessibilityLabel="Logo de Hamster Software"
      />
    </View>
  );

  const searchBox = (
    <View style={styles.searchWrap}>
      <Text style={styles.searchIcon}>🔍</Text>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Buscar nombre, cédula, código o ubicación"
        placeholderTextColor={Colors.textMuted}
        style={styles.searchInput}
        returnKeyType="search"
        autoCorrect={false}
      />
      {query.length > 0 ? (
        <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Limpiar búsqueda">
          <Text style={styles.clearIcon}>✕</Text>
        </Pressable>
      ) : null}
    </View>
  );

  const header = (
    <View>
      <LinearGradient
        colors={['#061d45', '#0b2f6b', '#14428f']}
        style={[styles.hero, { paddingTop: insets.top + Spacing.lg }]}
      >
        {logoMark}
        <Text style={styles.kicker}>● Iniciativa ciudadana · Colombia</Text>
        <Text style={styles.heroTitle}>Colombia te busca</Text>
        <Text style={styles.heroSubtitle}>
          Registro ciudadano para encontrar a personas desaparecidas o por
          localizar. Si no logras comunicarte con alguien, búscala aquí.
        </Text>
        {searchBox}
      </LinearGradient>

      <View style={styles.statsWrap}>
        <StatsBar stats={stats} selected={filters.status ?? ''} onSelect={changeStatus} />
      </View>

      <View style={styles.toolbar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsContent}
        >
          {STATUS_CHIPS.map((chip) => {
            const active = (filters.status ?? '') === chip.value;
            return (
              <Pressable
                key={chip.value}
                onPress={() => changeStatus(chip.value)}
                style={[styles.chip, active && { backgroundColor: chip.color, borderColor: chip.color }]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{chip.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Pressable
          onPress={() => setFilterVisible(true)}
          style={[styles.filterButton, hasActiveFilters && styles.filterButtonActive]}
        >
          <Text style={[styles.filterText, hasActiveFilters && styles.filterTextActive]}>
            ⚙ Filtros{hasActiveFilters ? ' •' : ''}
          </Text>
        </Pressable>
      </View>

      <Text style={styles.countText}>
        {pagination
          ? `${pagination.totalResults.toLocaleString('es-CO')} personas registradas`
          : items.length > 0
            ? `${items.length} resultados`
            : 'Buscando personas…'}
      </Text>
    </View>
  );

  const footer = loadingMore ? (
    <View style={styles.footer}>
      <ActivityIndicator color={Colors.primary} />
      <Text style={styles.footerText}>Cargando más personas…</Text>
    </View>
  ) : (
    <View>
      {items.length > 0 && !pagination?.hasNext ? (
        <View style={styles.footer}>
          <Text style={styles.footerEnd}>— Has visto todos los registros —</Text>
        </View>
      ) : null}
      {items.length > 0 ? <EmergencyBox /> : null}
      {items.length > 0 ? <HamsterCredit /> : null}
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <PersonCard person={item} />}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        ListEmptyComponent={
          loading ? (
            <LoadingState />
          ) : error ? (
            <ErrorState message={error} onRetry={handleRefresh} />
          ) : (
            <EmptyState />
          )
        }
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={Colors.primary} />
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      <FilterSheet
        visible={filterVisible}
        filters={filters}
        onChange={setFilters}
        onClose={() => setFilterVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  hero: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxl,
    borderBottomLeftRadius: Radius.xl,
    borderBottomRightRadius: Radius.xl,
  },
  logoBadge: {
    alignSelf: 'center',
    backgroundColor: '#fff',
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    marginBottom: Spacing.md,
    ...Shadows.card,
  },
  heroLogo: {
    width: 52,
    height: 38,
  },
  kicker: {
    color: Colors.accent,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  heroTitle: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 13.5,
    lineHeight: 20,
    marginTop: Spacing.sm,
    maxWidth: 420,
    alignSelf: 'center',
    textAlign: 'center',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    height: 48,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  searchIcon: {
    fontSize: 15,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    color: Colors.text,
    height: '100%',
  },
  clearIcon: {
    fontSize: 14,
    color: Colors.textMuted,
    fontWeight: '700',
  },
  statsWrap: {
    marginTop: -Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
  },
  chipsContent: {
    gap: Spacing.sm,
    paddingRight: Spacing.sm,
  },
  chip: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radius.pill,
    backgroundColor: Colors.card,
    borderWidth: 1.5,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  chipTextActive: {
    color: '#fff',
  },
  filterButton: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    ...Shadows.card,
  },
  filterButtonActive: {
    borderColor: Colors.primary,
    backgroundColor: '#e8edf7',
  },
  filterText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  filterTextActive: {
    color: Colors.primary,
  },
  countText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.textMuted,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  listContent: {
    paddingBottom: Spacing.xxl,
    flexGrow: 1,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
    gap: Spacing.sm,
  },
  footerText: {
    fontSize: 12.5,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  footerEnd: {
    fontSize: 12,
    color: Colors.textMuted,
    fontWeight: '600',
  },
});
