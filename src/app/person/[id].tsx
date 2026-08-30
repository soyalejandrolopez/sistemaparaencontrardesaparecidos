import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import Head from 'expo-router/head';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fetchPersonDetail, mediaUrl } from '@/lib/api';
import type { PersonDetail } from '@/lib/parser';
import { Colors, Radius, Shadows, Spacing } from '@/lib/theme';

import EmergencyBox from '@/components/EmergencyBox';
import HamsterCredit from '@/components/HamsterCredit';
import StatusBadge from '@/components/StatusBadge';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

export default function PersonDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();

  const [detail, setDetail] = useState<PersonDetail | null>(null);
  // Proporción (ancho/alto) real de la foto para mostrarla completa.
  const [photoRatio, setPhotoRatio] = useState<number | null>(null);

  // Altura natural si se ajusta a la proporción real de la imagen.
  const naturalHeight = photoRatio ? windowWidth / photoRatio : null;
  const PHOTO_MIN = 240;
  const PHOTO_MAX = 400;
  const photoHeight = naturalHeight
    ? Math.min(Math.max(naturalHeight, PHOTO_MIN), PHOTO_MAX)
    : 260;
  // 'cover' solo cuando la caja coincide con la proporción real (sin recortar);
  // en cualquier otro caso 'contain' muestra la imagen completa.
  const photoFits =
    naturalHeight !== null && naturalHeight >= PHOTO_MIN && naturalHeight <= PHOTO_MAX;
  const photoContentFit = photoFits ? 'cover' : 'contain';
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!id) {
      setLoading(false);
      setError('Persona no encontrada');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPersonDetail(id);
      setDetail(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error de conexión');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    // Carga inicial de datos desde el servidor externo.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const openLink = (url: string | null) => {
    if (url) void WebBrowser.openBrowserAsync(url);
  };

  // Retrocede si hay historial; si no (p. ej. enlace directo a la persona
  // en web), vuelve a la pantalla de inicio.
  const goBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }, []);

  const shareNative = async () => {
    if (!detail) return;
    try {
      await Share.share({ message: detail.shareText, url: detail.shareUrl });
    } catch {
      // el usuario canceló
    }
  };

  const copyLink = async () => {
    if (!detail) return;
    await Clipboard.setStringAsync(detail.shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.centerText}>Cargando información…</Text>
      </View>
    );
  }

  if (error || !detail) {
    return (
      <View style={styles.center}>
        <Pressable
          style={styles.backFloating}
          onPress={goBack}
          accessibilityLabel="Volver"
        >
          <Text style={styles.backIcon}>←</Text>
        </Pressable>
        <Text style={styles.errorEmoji}>⚠️</Text>
        <Text style={styles.errorTitle}>No se pudo cargar</Text>
        <Text style={styles.centerText}>{error ?? 'Persona no encontrada'}</Text>
        <Pressable style={styles.retryButton} onPress={load}>
          <Text style={styles.retryText}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Head>
        <title>{`${detail.name} · ${detail.statusLabel} | Colombia te busca`}</title>
        <meta name="description" content={detail.shareText} />
        <meta property="og:title" content={`${detail.name} · ${detail.statusLabel} | Colombia te busca`} />
        <meta property="og:description" content={detail.shareText} />
        <meta property="og:type" content="profile" />
      </Head>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Spacing.xxl }}>
        {/* Foto */}
        <View style={styles.photoWrap}>
          {detail.mediaId ? (
            <Image
              source={{ uri: mediaUrl(detail.mediaId, 'full') }}
              style={[styles.photo, { height: photoHeight }]}
              contentFit={photoContentFit}
              transition={250}
              cachePolicy="memory-disk"
              onLoad={(e) => {
                if (e.source.width > 0 && e.source.height > 0) {
                  setPhotoRatio(e.source.width / e.source.height);
                }
              }}
              accessibilityLabel={`Foto de ${detail.name}`}
            />
          ) : (
            <View style={[styles.photo, styles.photoPlaceholder, { height: 250 }]}>
              <Text style={styles.initials}>{initials(detail.name)}</Text>
            </View>
          )}
          <LinearGradientOverlay />
          <Pressable
            style={[styles.backButton, { top: insets.top + Spacing.sm }]}
            onPress={goBack}
            accessibilityLabel="Volver"
          >
            <Text style={styles.backIcon}>←</Text>
          </Pressable>
          <Pressable
            style={[styles.shareButton, { top: insets.top + Spacing.sm }]}
            onPress={shareNative}
            accessibilityLabel="Compartir"
          >
            <Text style={styles.shareIcon}>↗</Text>
          </Pressable>
        </View>

        {/* Encabezado */}
        <View style={styles.body}>
          <Text style={styles.name}>{detail.name}</Text>
          <View style={styles.badges}>
            <StatusBadge status={detail.status} />
            {detail.category ? (
              <View style={styles.categoryBadge}>
                <Text style={styles.categoryText}>{detail.category}</Text>
              </View>
            ) : null}
          </View>
          {detail.code ? <Text style={styles.code}>{detail.code}</Text> : null}

          {detail.privacyReduced ? (
            <View style={styles.privacyBanner}>
              <Text style={styles.privacyText}>
                Caso localizado · los datos públicos se reducen por privacidad.
              </Text>
            </View>
          ) : null}

          {/* Detalles */}
          {detail.fields.length > 0 ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Detalles</Text>
              <View style={styles.divider} />
              {detail.fields.map((field, index) => (
                <View
                  key={`${field.label}-${index}`}
                  style={[styles.fieldRow, index > 0 && styles.fieldRowBorder]}
                >
                  <Text style={styles.fieldLabel}>{field.label}</Text>
                  {field.label === 'Estado' ? (
                    <StatusBadge status={detail.status} compact />
                  ) : (
                    <Text style={styles.fieldValue}>{field.value}</Text>
                  )}
                </View>
              ))}
            </View>
          ) : null}

          {/* Acciones */}
          <Text style={styles.sectionTitle}>Comparte y ayuda a encontrar</Text>
          {detail.whatsappUrl ? (
            <Pressable
              style={styles.whatsappButton}
              onPress={() => openLink(detail.whatsappUrl)}
            >
              <Text style={styles.whatsappIcon}>🟢</Text>
              <Text style={styles.whatsappText}>Compartir por WhatsApp</Text>
            </Pressable>
          ) : null}

          <View style={styles.actionGrid}>
            {detail.facebookUrl ? (
              <ActionButton label="Facebook" icon="📘" onPress={() => openLink(detail.facebookUrl)} />
            ) : null}
            {detail.twitterUrl ? (
              <ActionButton label="X" icon="𝕏" onPress={() => openLink(detail.twitterUrl)} />
            ) : null}
            <ActionButton label={copied ? 'Copiado ✓' : 'Copiar enlace'} icon="🔗" onPress={copyLink} />
            {detail.posterUrl ? (
              <ActionButton label="Afiche" icon="🖨️" onPress={() => openLink(detail.posterUrl)} />
            ) : null}
            <ActionButton label="Publicación" icon="🌐" onPress={() => openLink(detail.shareUrl)} />
          </View>

          {detail.hasInfoAction ? (
            <Pressable style={styles.infoButton} onPress={() => openLink(detail.shareUrl)}>
              <Text style={styles.infoButtonText}>
                💬 ¿Tienes información? Contáctanos desde la publicación
              </Text>
            </Pressable>
          ) : null}
        </View>

        <EmergencyBox />

        <Text style={styles.disclaimer}>
          Colombia te busca es una plataforma ciudadana y voluntaria. No reemplaza a las
          autoridades ni a los organismos de emergencia. Verifica la información antes de difundirla.
        </Text>

        <HamsterCredit />
      </ScrollView>
    </View>
  );
}

function LinearGradientOverlay() {
  return (
    <View
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 0,
        height: 120,
        backgroundColor: 'rgba(6, 20, 48, 0.25)',
      }}
      pointerEvents="none"
    />
  );
}

interface ActionButtonProps {
  label: string;
  icon: string;
  onPress: () => void;
}

function ActionButton({ label, icon, onPress }: ActionButtonProps) {
  return (
    <Pressable style={({ pressed }) => [styles.actionItem, pressed && styles.actionPressed]} onPress={onPress}>
      <Text style={styles.actionIcon}>{icon}</Text>
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  centerText: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  errorEmoji: {
    fontSize: 40,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.text,
  },
  retryButton: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: Radius.pill,
  },
  retryText: {
    color: '#fff',
    fontWeight: '700',
  },
  backFloating: {
    position: 'absolute',
    top: 52,
    left: Spacing.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.header,
  },
  photoWrap: {
    backgroundColor: Colors.primaryDark,
  },
  photo: {
    width: '100%',
    backgroundColor: Colors.primaryDark,
  },
  photoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontSize: 44,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.55)',
  },
  backButton: {
    position: 'absolute',
    left: Spacing.lg,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.header,
  },
  backIcon: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.primary,
    marginTop: -2,
  },
  shareButton: {
    position: 'absolute',
    right: Spacing.lg,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.header,
  },
  shareIcon: {
    fontSize: 19,
    fontWeight: '800',
    color: Colors.primary,
  },
  body: {
    padding: Spacing.md,
    gap: Spacing.sm + 2,
  },
  name: {
    fontSize: 21,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: -0.3,
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  categoryBadge: {
    backgroundColor: Colors.card,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 1,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  code: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
    fontVariant: ['tabular-nums'],
  },
  privacyBanner: {
    backgroundColor: Colors.foundSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  privacyText: {
    color: Colors.found,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    ...Shadows.card,
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm + 1,
    gap: Spacing.md,
  },
  fieldRowBorder: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  fieldLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '600',
    flexShrink: 0,
    maxWidth: '42%',
  },
  fieldValue: {
    fontSize: 14,
    color: Colors.text,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'right',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: Spacing.sm,
  },
  whatsappButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: '#25D366',
    borderRadius: Radius.md,
    paddingVertical: Spacing.md,
  },
  whatsappIcon: {
    fontSize: 18,
  },
  whatsappText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  actionPressed: {
    opacity: 0.8,
  },
  actionIcon: {
    fontSize: 15,
  },
  actionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  infoButton: {
    backgroundColor: '#e8edf7',
    borderRadius: Radius.md,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  infoButtonText: {
    color: Colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  disclaimer: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 17,
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
  },
});
