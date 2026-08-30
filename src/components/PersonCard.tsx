import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { mediaUrl } from '@/lib/api';
import type { PersonCard as PersonCardData } from '@/lib/parser';
import { Colors, Radius, Shadows, Spacing } from '@/lib/theme';
import StatusBadge from '@/components/StatusBadge';

interface Props {
  person: PersonCardData;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

export default function PersonCard({ person }: Props) {
  const openDetail = () => {
    // Precalienta la foto grande en caché mientras carga el detalle.
    if (person.mediaId) {
      void Image.prefetch(mediaUrl(person.mediaId, 'full'));
    }
    router.push({ pathname: '/person/[id]', params: { id: person.id } });
  };

  return (
    <Pressable
      onPress={openDetail}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      accessibilityRole="button"
      accessibilityLabel={`Ver detalles de ${person.name}`}
    >
      <View style={styles.photoWrap}>
        {person.mediaId ? (
          <Image
            source={{ uri: mediaUrl(person.mediaId, 'thumb') }}
            style={styles.photo}
            contentFit="cover"
            transition={200}
            cachePolicy="memory-disk"
            recyclingKey={person.id}
            accessibilityLabel={`Foto de ${person.name}`}
          />
        ) : (
          <View
            style={[
              styles.photo,
              styles.photoPlaceholder,
              person.status === 'missing' ? styles.placeholderMissing : styles.placeholderFound,
            ]}
          >
            <Text style={styles.initials}>{initials(person.name)}</Text>
          </View>
        )}
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={2}>
            {person.name}
          </Text>
        </View>

        <View style={styles.badges}>
          <StatusBadge status={person.status} compact />
          {person.category ? (
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryText} numberOfLines={1}>
                {person.category}
              </Text>
            </View>
          ) : null}
        </View>

        {person.code ? <Text style={styles.code}>{person.code}</Text> : null}

        {person.privacyReduced ? (
          <Text style={styles.privacyNote} numberOfLines={2}>
            Caso localizado · datos reducidos por privacidad
          </Text>
        ) : (
          <View style={styles.meta}>
            {person.documentMasked && person.documentMasked !== 'Sin documento público' ? (
              <Text style={styles.metaText} numberOfLines={1}>
                <Text style={styles.metaIcon}>▣ </Text>
                {[person.documentMasked, person.ageYears ? `${person.ageYears} años` : null, person.gender]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            ) : null}
            {person.location ? (
              <Text style={styles.metaText} numberOfLines={1}>
                <Text style={styles.metaIcon}>⌖ </Text>
                {person.location}
              </Text>
            ) : null}
            {person.registeredAt ? (
              <Text style={styles.metaTextDim} numberOfLines={1}>
                <Text style={styles.metaIcon}>▦ </Text>
                {person.registeredAt}
              </Text>
            ) : null}
          </View>
        )}
      </View>

      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    gap: Spacing.md,
    ...Shadows.card,
  },
  cardPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  photoWrap: {
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  photo: {
    width: 84,
    height: 96,
    borderRadius: Radius.md,
    backgroundColor: Colors.border,
  },
  photoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderMissing: {
    backgroundColor: Colors.missingSoft,
  },
  placeholderFound: {
    backgroundColor: Colors.foundSoft,
  },
  initials: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.primary,
  },
  body: {
    flex: 1,
    gap: Spacing.xs + 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  name: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
    lineHeight: 20,
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  categoryBadge: {
    backgroundColor: Colors.background,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 2,
    maxWidth: 130,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  code: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
    fontVariant: ['tabular-nums'],
  },
  meta: {
    gap: 2,
  },
  metaText: {
    fontSize: 12.5,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  metaTextDim: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 18,
  },
  metaIcon: {
    fontWeight: '700',
    color: Colors.textMuted,
  },
  privacyNote: {
    fontSize: 12,
    color: Colors.found,
    fontStyle: 'italic',
    lineHeight: 16,
  },
  chevron: {
    fontSize: 22,
    color: Colors.textMuted,
    alignSelf: 'center',
    marginTop: Spacing.xl,
  },
});
