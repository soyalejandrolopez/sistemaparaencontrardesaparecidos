import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Stats } from '@/lib/parser';
import { Colors, Radius, Shadows, Spacing } from '@/lib/theme';

export type StatsSelection = '' | 'missing' | 'found';

interface Props {
  stats: Stats | null;
  selected: StatsSelection;
  onSelect: (value: StatsSelection) => void;
}

interface StatItem {
  key: StatsSelection;
  value: string | null;
  label: string;
  color: string;
  soft: string;
}

export default function StatsBar({ stats, selected, onSelect }: Props) {
  const items: StatItem[] = [
    { key: '', value: stats?.total ?? null, label: 'Personas registradas', color: Colors.primary, soft: '#e8edf7' },
    { key: 'missing', value: stats?.missing ?? null, label: 'Por localizar', color: Colors.missing, soft: Colors.missingSoft },
    { key: 'found', value: stats?.found ?? null, label: 'Localizadas', color: Colors.found, soft: Colors.foundSoft },
  ];

  return (
    <View style={styles.row}>
      {items.map((item) => {
        const active = selected === item.key;
        return (
          <Pressable
            key={item.key}
            onPress={() => onSelect(item.key)}
            style={[
              styles.card,
              active && { borderColor: item.color, backgroundColor: item.soft },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`${item.label}: ${item.value}`}
          >
            <Text style={[styles.value, { color: item.color }]}>
              {item.value ?? '—'}
            </Text>
            <Text style={styles.label} numberOfLines={1}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  card: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
    ...Shadows.card,
  },
  value: {
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  label: {
    fontSize: 10.5,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginTop: 2,
    textAlign: 'center',
  },
});
