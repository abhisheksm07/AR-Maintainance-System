export const colors = {
  canvas: '#f2f0e9',
  surface: '#fbf9f4',
  surfaceRaised: '#ffffff',
  surfaceMuted: '#eae6dc',
  ink: '#171512',
  inkSoft: '#3b3732',
  muted: '#6f6a60',
  hairline: '#d8d2c5',
  accent: '#ff5a1f',
  accentPressed: '#e64a12',
  accentSoft: '#ffe5d8',
  accentInk: '#8c2b05',
  teal: '#0f766e',
  tealSoft: '#d8f0ed',
  blue: '#1d4ed8',
  blueSoft: '#dbe7ff',
  amber: '#b45309',
  amberSoft: '#fdecc8',
  red: '#b91c1c',
  redSoft: '#fde0dd',
  green: '#15803d',
  greenSoft: '#d9f0df',
  white: '#ffffff'
} as const;

export const fonts = {
  body: 'Archivo_400Regular',
  medium: 'Archivo_500Medium',
  semibold: 'Archivo_600SemiBold',
  bold: 'Archivo_700Bold',
  extrabold: 'Archivo_800ExtraBold',
  serifItalic: 'InstrumentSerif_400Regular_Italic',
  serif: 'InstrumentSerif_400Regular',
  mono: 'JetBrainsMono_400Regular',
  monoBold: 'JetBrainsMono_600SemiBold'
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32
} as const;

export const radii = {
  sm: 10,
  md: 14,
  lg: 20,
  pill: 999
} as const;

export const type = {
  display: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 36, color: colors.ink },
  title: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, color: colors.ink },
  section: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 23, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.ink },
  bodySoft: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: colors.inkSoft },
  muted: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.muted },
  label: { fontFamily: fonts.monoBold, fontSize: 11, lineHeight: 15, color: colors.muted, letterSpacing: 0.8 },
  mono: { fontFamily: fonts.mono, fontSize: 12, lineHeight: 18, color: colors.inkSoft }
} as const;

export const shadow = {
  shadowColor: '#2e281e',
  shadowOpacity: 0.07,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2
} as const;
