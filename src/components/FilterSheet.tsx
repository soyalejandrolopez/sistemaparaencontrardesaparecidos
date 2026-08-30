import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CATEGORIES, SORT_OPTIONS, type ListFilters } from '@/lib/api';
import { Colors, Radius, Spacing } from '@/lib/theme';

interface Props {
  visible: boolean;
  filters: ListFilters;
  onChange: (filters: ListFilters) => void;
  onClose: () => void;
}

export default function FilterSheet({ visible, filters, onChange, onClose }: Props) {
  const hasActive = filters.category !== '' || filters.sort !== 'recent';

  const reset = () => {
    onChange({ ...filters, category: '', sort: 'recent' });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Cerrar filtros" />
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Filtros</Text>
            <Pressable onPress={reset} hitSlop={8} disabled={!hasActive}>
              <Text style={[styles.reset, !hasActive && styles.resetDisabled]}>Limpiar</Text>
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll}>
            <Text style={styles.sectionTitle}>Categoría</Text>
            <View style={styles.group}>
              {CATEGORIES.map((cat) => {
                const active = filters.category === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => onChange({ ...filters, category: cat.id })}
                    style={[styles.option, active && styles.optionActive]}
                  >
                    <Text style={[styles.optionLabel, active && styles.optionLabelActive]}>
                      {cat.label}
                    </Text>
                    <View style={[styles.radio, active && styles.radioActive]}>
                      {active ? <View style={styles.radioDot} /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.sectionTitle}>Ordenar por</Text>
            <View style={styles.group}>
              {SORT_OPTIONS.map((sort) => {
                const active = filters.sort === sort.id;
                return (
                  <Pressable
                    key={sort.id}
                    onPress={() => onChange({ ...filters, sort: sort.id })}
                    style={[styles.option, active && styles.optionActive]}
                  >
                    <Text style={[styles.optionLabel, active && styles.optionLabelActive]}>
                      {sort.label}
                    </Text>
                    <View style={[styles.radio, active && styles.radioActive]}>
                      {active ? <View style={styles.radioDot} /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <Pressable style={styles.apply} onPress={onClose}>
            <Text style={styles.applyText}>Ver resultados</Text>
          </Pressable>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.overlay,
  },
  sheet: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.text,
  },
  reset: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
  },
  resetDisabled: {
    color: Colors.textMuted,
  },
  scroll: {
    flexGrow: 0,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: Spacing.sm,
    marginTop: Spacing.md,
  },
  group: {
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md + 2,
  },
  optionActive: {
    backgroundColor: '#e8edf7',
  },
  optionLabel: {
    fontSize: 15,
    color: Colors.text,
    fontWeight: '500',
  },
  optionLabelActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: {
    borderColor: Colors.primary,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },
  apply: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingVertical: Spacing.lg,
    alignItems: 'center',
    marginVertical: Spacing.lg,
  },
  applyText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
