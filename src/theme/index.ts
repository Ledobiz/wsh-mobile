/**
 * Design tokens taken from the Women Skills Hub website (globals.css / tailwind.config.ts)
 * and the app's UI design. Values match the design files one to one.
 */
export const colors = {
  primary: '#6A1B9A',
  primaryDark: '#4E1373',
  primaryLight: '#F4EEF7',
  primaryTint: '#FAF7FC',
  primaryOnDark: '#E9D9F2',
  amber: '#F6A823',
  amberText: '#1A1A1A',
  amberBg: '#FEF3DE',
  amberBgSoft: '#FEF8EC',
  amberBorder: '#F2C46D',
  amberDeep: '#B26F00',
  amberInk: '#6B4200',
  amberMuted: '#8A5600',
  foreground: '#1C1C22',
  body: '#52525B',
  muted: '#6B6B76',
  placeholder: '#8A8A94',
  border: '#E4E2E8',
  borderSoft: '#EEECF1',
  borderDashed: '#D9D4E0',
  segment: '#F0EEF3',
  chip: '#F4F3F6',
  background: '#FAF9FB',
  white: '#FFFFFF',
  success: '#1E8A57',
  successInk: '#1E6B45',
  successBg: '#E7F5EE',
  danger: '#C0262D',
  dangerBg: '#FDECEC',
  dark: '#0E0B12',
  darkCard: '#2A2033',
} as const;

export type FontWeight = 300 | 400 | 500 | 600 | 700;

/** Outfit families as loaded in the root layout. React Native needs one family per weight. */
export const fontFamily: Record<FontWeight, string> = {
  300: 'Outfit_300Light',
  400: 'Outfit_400Regular',
  500: 'Outfit_500Medium',
  600: 'Outfit_600SemiBold',
  700: 'Outfit_700Bold',
};

export const shadows = {
  button: '0px 4px 14px 0px rgba(106,27,154,0.25)',
  hero: '0px 12px 32px -8px rgba(106,27,154,0.35)',
  card: '0px 4px 24px -4px rgba(106,27,154,0.08)',
  segment: '0px 1px 3px 0px rgba(28,28,34,0.08)',
  logo: '0px 16px 40px -10px rgba(14,11,18,0.45)',
} as const;
