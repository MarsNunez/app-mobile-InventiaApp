export interface ThemeColors {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  primary: string;
  primaryPressed: string;
  onPrimary: string;
  primarySoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  overlay: string;
  inputBackground: string;
  skeleton: string;
}

export const lightColors: ThemeColors = {
  background: '#F4F6FB',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF1F8',
  border: '#E2E7F0',
  borderStrong: '#C9D1E0',
  text: '#0F172A',
  textMuted: '#475569',
  textSubtle: '#8391A7',
  primary: '#2F5BEA',
  primaryPressed: '#2449C4',
  onPrimary: '#FFFFFF',
  primarySoft: '#E5ECFF',
  success: '#0E9F6E',
  successSoft: '#DDF7EC',
  warning: '#C27803',
  warningSoft: '#FEF3D7',
  danger: '#DC2626',
  dangerSoft: '#FDE4E4',
  info: '#0284C7',
  infoSoft: '#DFF2FC',
  overlay: 'rgba(15, 23, 42, 0.45)',
  inputBackground: '#F8FAFD',
  skeleton: '#E6EAF2',
};

export const darkColors: ThemeColors = {
  background: '#0B1220',
  surface: '#131C2E',
  surfaceAlt: '#1A2539',
  border: '#24314A',
  borderStrong: '#33425F',
  text: '#E8EDF7',
  textMuted: '#A5B1C6',
  textSubtle: '#71809A',
  primary: '#5B82FF',
  primaryPressed: '#4A6FE6',
  onPrimary: '#FFFFFF',
  primarySoft: '#1C2A4D',
  success: '#34D399',
  successSoft: '#123327',
  warning: '#FBBF24',
  warningSoft: '#3A2D0E',
  danger: '#F87171',
  dangerSoft: '#3D1719',
  info: '#38BDF8',
  infoSoft: '#0F2E40',
  overlay: 'rgba(0, 0, 0, 0.6)',
  inputBackground: '#0F1828',
  skeleton: '#1E2A40',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
};

export const font = {
  caption: 12,
  small: 13,
  body: 15,
  bodyLg: 16,
  title: 18,
  h2: 22,
  h1: 28,
};
