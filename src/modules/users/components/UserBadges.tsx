import { StyleSheet, View } from 'react-native';

import { isLocked } from '@/core/data/helpers';
import type { Role, SafeUser } from '@/core/models';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { spacing } from '@/core/theme/tokens';
import { AppText, Avatar, Badge, Card, Icon, type IconName } from '@/core/ui';
import { timeAgo } from '@/core/utils/format';

import { STATUS_LABELS } from '../services/userService';

export function RoleBadge({ role }: { role: Pick<Role, 'name' | 'color' | 'icon'> | undefined }) {
  if (!role) return <Badge label="Sin rol" />;
  return <Badge label={role.name} color={role.color} icon={role.icon as IconName} />;
}

export function StatusBadge({ user }: { user: Pick<SafeUser, 'status' | 'lockedUntil'> }) {
  if (isLocked(user)) return <Badge label="Bloqueado" tone="danger" icon="lock-closed" />;
  const tone = user.status === 'ACTIVE' ? 'success' : user.status === 'PENDING' ? 'warning' : 'neutral';
  const icon: IconName = user.status === 'ACTIVE' ? 'checkmark-circle' : user.status === 'PENDING' ? 'time' : 'remove-circle';
  return <Badge label={STATUS_LABELS[user.status]} tone={tone} icon={icon} />;
}

export function UserCard({ user, role, onPress, isMe }: { user: SafeUser; role?: Role; onPress?: () => void; isMe?: boolean }) {
  const { colors } = useAppTheme();
  return (
    <Card onPress={onPress} style={styles.card} testID={`user-${user.username}`}>
      <Avatar name={user.fullName} uri={user.avatarUri} color={role?.color} size={46} />
      <View style={{ flex: 1, gap: 4 }}>
        <View style={styles.titleRow}>
          <AppText variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
            {user.fullName}
          </AppText>
          {isMe && <Badge label="Tú" tone="primary" />}
        </View>
        <AppText variant="small" tone="muted" numberOfLines={1}>
          @{user.username} · {user.position || 'Sin cargo'}
        </AppText>
        <View style={styles.badges}>
          <RoleBadge role={role} />
          <StatusBadge user={user} />
        </View>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6 }}>
        <Icon name="chevron-forward" size={18} color={colors.textSubtle} />
        <AppText variant="caption" tone="subtle">
          {user.status === 'PENDING' ? `solicitó ${timeAgo(user.createdAt)}` : timeAgo(user.lastLoginAt)}
        </AppText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
