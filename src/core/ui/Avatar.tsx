import { Image, StyleSheet, View } from 'react-native';

import { useAppTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';

interface AvatarProps {
  name: string;
  uri?: string | null;
  size?: number;
  color?: string;
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] ?? '';
  const second = parts.length > 1 ? parts[1][0] : (parts[0][1] ?? '');
  return (first + second).toUpperCase();
}

export function Avatar({ name, uri, size = 44, color }: AvatarProps) {
  const { colors } = useAppTheme();
  const bg = color ?? colors.primary;
  const shape = { width: size, height: size, borderRadius: size / 2 };

  if (uri) {
    return <Image source={{ uri }} style={[shape, { backgroundColor: colors.surfaceAlt }]} accessibilityLabel={`Foto de ${name}`} />;
  }
  return (
    <View style={[styles.fallback, shape, { backgroundColor: `${bg}26` }]}>
      <AppText style={{ color: bg, fontWeight: '800', fontSize: size * 0.38 }}>{initialsOf(name)}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center' },
});
