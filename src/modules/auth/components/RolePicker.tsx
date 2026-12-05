import { Pressable, StyleSheet, View } from 'react-native';

import type { Role, RoleId } from '@/core/models';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Icon, type IconName } from '@/core/ui';

type RoleLike = Pick<Role, 'id' | 'name' | 'description' | 'color' | 'icon' | 'permissions'>;

/** Selector de rol con descripción y cantidad de privilegios. */
export function RolePicker({
  roles,
  value,
  onChange,
  disabledIds = [],
}: {
  roles: RoleLike[];
  value: RoleId;
  onChange: (id: RoleId) => void;
  disabledIds?: RoleId[];
}) {
  const { colors } = useAppTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      {roles.map((role) => {
        const selected = role.id === value;
        const disabled = disabledIds.includes(role.id);
        return (
          <Pressable
            key={role.id}
            disabled={disabled}
            onPress={() => onChange(role.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            style={[
              styles.card,
              {
                borderColor: selected ? role.color : colors.border,
                backgroundColor: selected ? `${role.color}14` : colors.surface,
                opacity: disabled ? 0.45 : 1,
              },
            ]}>
            <View style={[styles.icon, { backgroundColor: `${role.color}22` }]}>
              <Icon name={role.icon as IconName} size={20} color={role.color} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="bodyStrong">{role.name}</AppText>
              <AppText variant="caption" tone="muted">
                {role.description}
              </AppText>
              <AppText variant="caption" style={{ color: role.color, fontWeight: '700' }}>
                {role.permissions.length} privilegios
              </AppText>
            </View>
            <Icon
              name={selected ? 'checkmark-circle' : 'ellipse-outline'}
              size={22}
              color={selected ? role.color : colors.textSubtle}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1.5,
  },
  icon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
