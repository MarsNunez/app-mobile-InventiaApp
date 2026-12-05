import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';

import { toSafeUser } from '@/core/data/helpers';
import type { RoleId } from '@/core/models';
import { PERMISSIONS } from '@/core/security/permissions';
import { useDbQuery } from '@/core/storage/useDb';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { spacing } from '@/core/theme/tokens';
import { AppText, Button, ChipGroup, EmptyState, LoadingView, SearchBar } from '@/core/ui';
import { useAuth } from '@/modules/auth/context/AuthProvider';

import { UserCard } from '../components/UserBadges';
import { matchesUserFilter, type UserFilter } from '../services/userService';

export function UsersListScreen() {
  const { colors } = useAppTheme();
  const { can, user: me } = useAuth();
  const params = useLocalSearchParams<{ filter?: UserFilter }>();
  const [filter, setFilter] = useState<UserFilter>(params.filter ?? 'ALL');
  const [roleFilter, setRoleFilter] = useState<RoleId | 'ALL'>('ALL');
  const [query, setQuery] = useState('');

  const data = useDbQuery((d) => ({ users: d.users.map(toSafeUser), roles: d.roles }));

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.users
      .filter((u) => matchesUserFilter(u, filter))
      .filter((u) => roleFilter === 'ALL' || u.roleId === roleFilter)
      .filter((u) => !q || [u.fullName, u.username, u.email, u.position, u.area].some((f) => f.toLowerCase().includes(q)))
      .sort((a, b) => (a.status === 'PENDING' ? -1 : b.status === 'PENDING' ? 1 : a.fullName.localeCompare(b.fullName)));
  }, [data, filter, roleFilter, query]);

  if (!data) return <LoadingView />;

  const count = (f: UserFilter) => data.users.filter((u) => matchesUserFilter(u, f)).length;

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: can(PERMISSIONS.USERS_CREATE)
            ? () => <Button title="Nuevo" icon="person-add-outline" size="sm" variant="ghost" fullWidth={false} onPress={() => router.push('/users/form')} />
            : undefined,
        }}
      />
      <FlatList
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl }}
        data={filtered}
        keyExtractor={(u) => u.id}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: spacing.md, marginBottom: spacing.xs }}>
            <SearchBar value={query} onChangeText={setQuery} placeholder="Buscar por nombre, usuario, correo…" />
            <ChipGroup<UserFilter>
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'ALL', label: 'Todos', count: count('ALL') },
                { value: 'ACTIVE', label: 'Activos', count: count('ACTIVE') },
                { value: 'PENDING', label: 'Pendientes', count: count('PENDING') },
                { value: 'LOCKED', label: 'Bloqueados', count: count('LOCKED') },
                { value: 'INACTIVE', label: 'Inactivos', count: count('INACTIVE') },
              ]}
            />
            <ChipGroup<RoleId | 'ALL'>
              value={roleFilter}
              onChange={setRoleFilter}
              options={[{ value: 'ALL', label: 'Todos los roles' }, ...data.roles.map((r) => ({ value: r.id, label: r.name }))]}
            />
            <AppText variant="caption" tone="subtle">
              {filtered.length} resultado(s)
            </AppText>
          </View>
        }
        renderItem={({ item }) => (
          <UserCard
            user={item}
            role={data.roles.find((r) => r.id === item.roleId)}
            isMe={item.id === me?.id}
            onPress={() => router.push(`/users/${item.id}`)}
          />
        )}
        ListEmptyComponent={<EmptyState icon="people-outline" title="Sin resultados" message="No hay usuarios que coincidan con los filtros." />}
      />
    </>
  );
}
