/**
 * Tema visual de la app.
 * Colores basados en la marca de colombiatebusca.com
 * (--brand-primary: #0b2f6b, --brand-secondary: #f6bd00,
 *  --brand-danger: #d11f36, --brand-success: #047857)
 */

export const Colors = {
  primary: '#0b2f6b',
  primaryDark: '#061d45',
  accent: '#f6bd00',
  missing: '#d11f36',
  missingSoft: '#fdecef',
  found: '#047857',
  foundSoft: '#e6f5f0',
  background: '#f2f4f8',
  card: '#ffffff',
  text: '#0f172a',
  textSecondary: '#5b6472',
  textMuted: '#98a2b3',
  border: '#e5e8ef',
  overlay: 'rgba(6, 20, 48, 0.6)',
  danger: '#d11f36',
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Shadows = {
  card: {
    shadowColor: '#0b2f6b',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  header: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
} as const;
