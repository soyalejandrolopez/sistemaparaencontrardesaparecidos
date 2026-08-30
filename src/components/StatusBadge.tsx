import { StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/lib/theme';
import type { PersonStatus } from '@/lib/parser';

interface Props {
  status: PersonStatus;
  compact?: boolean;
}

export default function StatusBadge({ status, compact = false }: Props) {
  const isMissing = status === 'missing';
  return (
    <View
      style={[
        styles.badge,
        compact && styles.compact,
        isMissing ? styles.missing : styles.found,
      ]}
    >
      <View
        style={[styles.dot, isMissing ? styles.dotMissing : styles.dotFound]}
      />
      <Text style={[styles.text, compact && styles.textCompact]}>
        {isMissing ? 'Por localizar' : 'Localizada'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
  compact: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  missing: {
    backgroundColor: Colors.missingSoft,
  },
  found: {
    backgroundColor: Colors.foundSoft,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dotMissing: {
    backgroundColor: Colors.missing,
  },
  dotFound: {
    backgroundColor: Colors.found,
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.missing,
  },
  textCompact: {
    fontSize: 11,
  },
});
