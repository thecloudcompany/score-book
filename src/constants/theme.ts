// Scorebook light theme. One paper-white world, ink type, court blue as the
// single action colour, trophy amber only for winners. Corners: 4 / 6 / 8px.

export const Font = {
  regular: 'Figtree_400Regular',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
};

export const Colors = {
  // Surfaces
  bg: '#F5F6F8', // paper
  bgElevated: '#FFFFFF', // card
  surface: '#EDEFF3', // pressed / track fills

  // Lines
  border: '#E1E4E9',
  borderLight: '#E1E4E9',

  // Ink
  text: '#111318',
  textSecondary: '#4A4F5C',
  textMuted: '#868B97',
  textInverse: '#FFFFFF',

  // Court blue: buttons, active tab, selections, Live.
  primary: '#2B4FD6',
  primaryDark: '#1E3BA8',
  primaryDeep: '#1E3BA8',
  primaryMuted: '#EAEFFD',
  primarySoft: 'rgba(43, 79, 214, 0.16)',

  // Trophy amber: 1st place and the champion only.
  gold: '#E9A825',
  goldSoft: '#FCF1D8',
  goldText: '#8A5A00',

  live: '#2B4FD6',
  success: '#4A4F5C',
  danger: '#B4441F',

  overlay: 'rgba(17, 19, 24, 0.35)',
};

export const Radius = {
  xs: 4, // tags
  sm: 6, // buttons, inputs
  md: 6,
  lg: 8, // cards, sheets
  xl: 8,
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

// Four sizes: 28 / 17 / 15 / 13.
export const Type = {
  title: 28,
  section: 17,
  body: 15,
  meta: 13,
};

// Scores and table columns use tabular figures so digits line up.
export const Numeric = {
  fontVariant: ['tabular-nums'] as ['tabular-nums'],
};

export function statusColor(status: string): string {
  switch (status) {
    case 'completed':
      return Colors.textSecondary;
    case 'in_progress':
    case 'active':
      return Colors.primary;
    case 'upcoming':
    default:
      return Colors.textMuted;
  }
}

export const Motion = {
  duration: { modal: 200, layout: 200, reveal: 200, enter: 420 },
  stagger: 55,
  easeOut: [0.23, 1, 0.32, 1] as const,
  drawer: [0.32, 0.72, 0, 1] as const,
};

// Flat by default. Only sheets and dialogs lift off the page.
export const Shadow = {
  card: {
    shadowColor: '#111318',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 0,
  },
  lift: {
    shadowColor: '#111318',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 6,
  },
};
