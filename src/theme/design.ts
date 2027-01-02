/** Look of the app: fonts, colors, and corner radius. */
export const design = {
  fonts: {
    title: 'AlfaSlabOne_400Regular',
    display: 'SairaExtraCondensed_800ExtraBold',
    body: 'SairaSemiCondensed_500Medium',
    strong: 'SairaSemiCondensed_600SemiBold',
    heavy: 'SairaSemiCondensed_700Bold',
  },
  radius: 10,

  background: '#0B3D2E',
  panel: '#146C4B',
  ink: '#F2F0E4',
  muted: '#D6E5DC',

  card: '#F2F0E4',
  cardInk: '#10231A',
  cardMuted: '#4A5D52',
  cardRule: '#C9CDBB',
  cardScore: '#146C4B',

  /** Circles behind ranks 1, 2 and 3. */
  medals: ['#E8C547', '#B9C0C4', '#CC8E57'],
  medalInk: '#10231A',

  field: '#F2F0E4',
  fieldInk: '#10231A',
  placeholder: '#4F5A54',

  primary: '#E8C547',
  primaryInk: '#10231A',
  secondary: '#146C4B',
  secondaryInk: '#F2F0E4',
  /** Only for ending the round. */
  danger: '#A63A2C',
  dangerInk: '#F2F0E4',

  accent: '#E8C547',
  accentInk: '#10231A',
  error: '#FFB3A6',
  errorRing: '#E5533D',
  segmentOff: '#1B6B4D',

  sheet: '#F2F0E4',
  sheetInk: '#10231A',
  sheetRule: '#C9CDBB',

  hint: '#E8C547',
  missed: '#FFC9BE',
  pitch: '#146C4B',
  pitchStripe: '#126345',
  pitchLine: 'rgba(242,240,228,0.6)',
} as const;

export type FontRole = keyof typeof design.fonts;
