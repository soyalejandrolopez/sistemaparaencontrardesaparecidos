import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Colors, Radius, Shadows, Spacing } from '@/lib/theme';

/**
 * Enlace público de Hamster Software. Es el enlace de la publicación del logo
 * facilitado por el equipo; se puede cambiar por la página oficial cuando se
 * conozca.
 */
const HAMSTER_URL =
  'https://www.facebook.com/photo/?fbid=122117534961384294&set=a.122103864243384294';

export default function HamsterCredit() {
  const open = () => void WebBrowser.openBrowserAsync(HAMSTER_URL);

  return (
    <Pressable
      onPress={open}
      accessibilityRole="link"
      accessibilityLabel="Desarrollado por Hamster Software"
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
    >
      <Text style={styles.label}>Desarrollado por</Text>
      <Image
        source={require('@/assets/images/hamster-logo.png')}
        style={styles.logo}
        contentFit="contain"
        transition={200}
        accessibilityLabel="Logo de Hamster Software"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  pressed: {
    opacity: 0.75,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
    marginBottom: Spacing.xs,
  },
  logo: {
    width: 96,
    height: 70,
  },
});
