import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import type { AuditAction, AuditCategory, AuditEntry } from '@/core/models';
import { useDbQuery } from '@/core/storage/useDb';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Card, ChipGroup, EmptyState, Icon, LoadingView, SearchBar, type IconName } from '@/core/ui';
import { formatDateTime } from '@/core/utils/format';

type Filter = 'ALL' | AuditCategory | 'SECURITY';

const SECURITY_ACTIONS: AuditAction[] = ['LOGIN_FAILED', 'LOGIN_BLOCKED', 'PASSWORD_RESET_BY_ADMIN', 'SESSIONS_REVOKED', 'USER_DEACTIVATED', 'ROLE_PERMISSIONS_UPDATED'];

const CATEGORY_META: Record<AuditCategory, { icon: IconName; label: string }> = {
  AUTH: { icon: 'log-in-outline', label: 'Accesos' },
  USERS: { icon: 'people-outline', label: 'Usuarios' },
  ROLES: { icon: 'shield-checkmark-outline', label: 'Roles' },
  INVENTORY: { icon: 'cube-outline', label: 'Inventario' },
  PROFILE: { icon: 'person-circle-outline', label: 'Perfil' },
};

export function AuditLogScreen() {
  const { colors } = useAppTheme();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [query, setQuery] = useState('');
  const audit = useDbQuery((d) => d.audit);

  const items = useMemo(() => {
    if (!audit) return [];
    const q = query.trim().toLowerCase();
    return audit
      .filter((a) => (filter === 'ALL' ? true : filter === 'SECURITY' ? SECURITY_ACTIONS.includes(a.action) : a.category === filter))
      .filter((a) => !q || a.message.toLowerCase().includes(q) || a.actorName.toLowerCase().includes(q));
  }, [audit, filter, query]);

  if (!audit) return <LoadingView />;

  const toneOf = (a: AuditEntry) =>
    SECURITY_ACTIONS.includes(a.action) ? colors.danger : a.action === 'LOGIN_SUCCESS' ? colors.success : colors.primary;

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl }}
      data={items}
      keyExtractor={(a) => a.id}
      initialNumToRender={20}
      ListHeaderComponent={
        <View style={{ gap: spacing.md, marginBottom: spacing.sm }}>
          <SearchBar value={query} onChangeText={setQuery} placeholder="Buscar en la bitácora…" />
          <ChipGroup<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'ALL', label: 'Todo' },
              { value: 'SECURITY', label: 'Alertas', icon: 'warning-outline' },
              ...(Object.keys(CATEGORY_META) as AuditCategory[]).map((c) => ({ value: c, label: CATEGORY_META[c].label, icon: CATEGORY_META[c].icon })),
            ]}
          />
          <AppText variant="caption" tone="subtle">
            {items.length} evento(s) · se conservan los últimos 500
          </AppText>
        </View>
      }
      renderItem={({ item }) => {
        const tone = toneOf(item);
        return (
          <Card style={styles.item}>
            <View style={[styles.icon, { backgroundColor: `${tone}1F` }]}>
              <Icon name={CATEGORY_META[item.category].icon} size={18} color={tone} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <AppText variant="small" style={{ fontWeight: '600' }}>
                {item.message}
              </AppText>
              <AppText variant="caption" tone="subtle">
                {item.actorName} · {formatDateTime(item.at)} · {item.action}
              </AppText>
            </View>
          </Card>
        );
      }}
      ListEmptyComponent={<EmptyState icon="document-text-outline" title="Sin eventos" message="No hay eventos para este filtro." />}
    />
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, alignItems: 'flex-start' },
  icon: { width: 34, height: 34, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
});
