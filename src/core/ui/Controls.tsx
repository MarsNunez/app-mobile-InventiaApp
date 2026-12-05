import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { useAppTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../theme/tokens';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

/* ---------- SwitchRow ---------- */

interface SwitchRowProps {
  title: string;
  subtitle?: string;
  icon?: IconName;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}

export function SwitchRow({ title, subtitle, icon, value, onChange, disabled }: SwitchRowProps) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.switchRow, disabled && { opacity: 0.5 }]}>
      {icon && (
        <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
          <Icon name={icon} size={19} color={colors.primary} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="bodyStrong">{title}</AppText>
        {subtitle && (
          <AppText variant="small" tone="muted">
            {subtitle}
          </AppText>
        )}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: colors.primary, false: colors.borderStrong }}
        thumbColor="#FFFFFF"
        accessibilityLabel={title}
      />
    </View>
  );
}

/* ---------- SegmentedControl ---------- */

interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
  disabled?: boolean;
}

interface SegmentedProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: colors.surfaceAlt }]}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            disabled={opt.disabled}
            onPress={() => onChange(opt.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active, disabled: opt.disabled }}
            style={[
              styles.segment,
              active && { backgroundColor: colors.surface, shadowOpacity: 0.08 },
              opt.disabled && { opacity: 0.4 },
            ]}>
            {opt.icon && <Icon name={opt.icon} size={16} color={active ? colors.primary : colors.textMuted} />}
            <AppText variant="small" style={{ fontWeight: '700', color: active ? colors.primary : colors.textMuted }}>
              {opt.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- Chips ---------- */

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  count?: number;
}

export function Chip({ label, selected, onPress, icon, count }: ChipProps) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.primary : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}>
      {icon && <Icon name={icon} size={14} color={selected ? colors.onPrimary : colors.textMuted} />}
      <AppText variant="small" style={{ fontWeight: '600', color: selected ? colors.onPrimary : colors.text }}>
        {label}
      </AppText>
      {count !== undefined && (
        <View style={[styles.count, { backgroundColor: selected ? 'rgba(255,255,255,0.25)' : colors.surfaceAlt }]}>
          <AppText variant="caption" style={{ fontWeight: '700', color: selected ? colors.onPrimary : colors.textMuted }}>
            {count}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

interface ChipGroupProps<T extends string> {
  options: { value: T; label: string; icon?: IconName; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  scroll?: boolean;
}

export function ChipGroup<T extends string>({ options, value, onChange, scroll = true }: ChipGroupProps<T>) {
  const chips = options.map((o) => (
    <Chip key={o.value} label={o.label} icon={o.icon} count={o.count} selected={o.value === value} onPress={() => onChange(o.value)} />
  ));
  if (!scroll) return <View style={styles.chipWrap}>{chips}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
      {chips}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 60,
  },
  iconBox: { width: 38, height: 38, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  segmented: { flexDirection: 'row', borderRadius: radius.md, padding: 4, gap: 4 },
  segment: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: radius.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    shadowOpacity: 0,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  count: { paddingHorizontal: 6, borderRadius: radius.pill, minWidth: 20, alignItems: 'center' },
  chipScroll: { gap: spacing.sm, paddingRight: spacing.lg },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
