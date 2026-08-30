import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/lib/theme';

const NUMBERS: { number: string; label: string }[] = [
  { number: '123', label: 'Línea de emergencia' },
  { number: '112', label: 'Policía Nacional' },
  { number: '132', label: 'Cruz Roja Colombiana' },
  { number: '144', label: 'Defensa Civil' },
  { number: '119', label: 'Bomberos' },
];

export default function EmergencyBox() {
  const call = (number: string) => Linking.openURL(`tel:${number}`);

  return (
    <View style={styles.box}>
      <Text style={styles.title}>☎ Teléfonos de emergencia</Text>
      <View style={styles.grid}>
        {NUMBERS.map((item) => (
          <Pressable key={item.number} style={styles.item} onPress={() => call(item.number)}>
            <Text style={styles.number}>{item.number}</Text>
            <Text style={styles.label} numberOfLines={1}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  title: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
    marginBottom: Spacing.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  number: {
    color: Colors.accent,
    fontSize: 16,
    fontWeight: '800',
  },
  label: {
    color: '#e6ebf5',
    fontSize: 12,
    fontWeight: '600',
  },
});
