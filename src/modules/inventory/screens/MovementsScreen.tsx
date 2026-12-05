import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { router } from 'expo-router';

import type { MovementType } from '@/core/models';
import { PERMISSIONS } from '@/core/security/permissions';
import { useDbQuery } from '@/core/storage/useDb';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Button, ChipGroup, EmptyState, LoadingView, SearchBar, useDialog, type IconName } from '@/core/ui';
import { useAuth } from '@/modules/auth/context/AuthProvider';
import { errorMessage } from '@/modules/auth/services/authErrors';

import { MovementRow } from '../components/InventoryItems';
import { exportMovementsPdf } from '../services/movementsPdf';

type Filter = 'ALL' | MovementType | 'MINE';

const FILTERS: { value: Filter; label: string; icon?: IconName }[] = [
  { value: 'ALL', label: 'Todos' },
  { value: 'IN', label: 'Entradas', icon: 'arrow-down' },
  { value: 'OUT', label: 'Salidas', icon: 'arrow-up' },
  { value: 'ADJUST', label: 'Ajustes', icon: 'construct-outline' },
  { value: 'MINE', label: 'Mis registros', icon: 'person-outline' },
];

export function MovementsScreen() {
  const { colors } = useAppTheme();
  const { can, user } = useAuth();
  const dialog = useDialog();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [query, setQuery] = useState('');
  const [exporting, setExporting] = useState(false);

  const data = useDbQuery((d) => ({
    movements: d.movements,
    products: new Map(d.products.map((p) => [p.id, p])),
    users: new Map(d.users.map((u) => [u.id, u.fullName])),
  }));

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.movements
      .filter((m) => (filter === 'ALL' ? true : filter === 'MINE' ? m.userId === user?.id : m.type === filter))
      .filter((m) => {
        if (!q) return true;
        const p = data.products.get(m.productId);
        return [p?.name ?? '', p?.sku ?? '', m.reference, m.reason].some((f) => f.toLowerCase().includes(q));
      });
  }, [data, filter, query, user?.id]);

  if (!data) return <LoadingView />;

  const exportPdf = async () => {
    setExporting(true);
    try {
      await exportMovementsPdf({
        movements: filtered,
        filterLabel: FILTERS.find((f) => f.value === filter)?.label ?? 'Todos',
        query,
        products: data.products,
        users: data.users,
        generatedBy: user?.fullName ?? '—',
      });
    } catch (e) {
      dialog.alert({ title: 'No se pudo exportar', message: errorMessage(e) });
    } finally {
      setExporting(false);
    }
  };

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}
      data={filtered}
      keyExtractor={(m) => m.id}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={{ gap: spacing.md, marginBottom: spacing.md }}>
          {(can(PERMISSIONS.MOVEMENTS_CREATE) || can(PERMISSIONS.MOVEMENTS_ADJUST)) && (
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              {can(PERMISSIONS.MOVEMENTS_CREATE) && (
                <Button title="Entrada" icon="arrow-down-circle-outline" fullWidth={false} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/movements/new', params: { type: 'IN' } })} />
              )}
              {can(PERMISSIONS.MOVEMENTS_CREATE) && (
                <Button title="Salida" icon="arrow-up-circle-outline" variant="secondary" fullWidth={false} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/movements/new', params: { type: 'OUT' } })} />
              )}
              {can(PERMISSIONS.MOVEMENTS_ADJUST) && (
                <Button title="Ajuste" icon="construct-outline" variant="outline" fullWidth={false} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/movements/new', params: { type: 'ADJUST' } })} />
              )}
            </View>
          )}
          <SearchBar value={query} onChangeText={setQuery} placeholder="Buscar por producto, SKU o documento…" />
          <ChipGroup<Filter> value={filter} onChange={setFilter} options={FILTERS} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <AppText variant="caption" tone="subtle">
              {filtered.length} movimiento(s)
            </AppText>
            <Button
              title="Exportar PDF"
              icon="document-text-outline"
              variant="ghost"
              size="sm"
              fullWidth={false}
              loading={exporting}
              disabled={filtered.length === 0}
              onPress={exportPdf}
            />
          </View>
        </View>
      }
      renderItem={({ item, index }) => (
        <View
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderLeftWidth: 1,
            borderRightWidth: 1,
            borderTopWidth: index === 0 ? 1 : 0,
            borderBottomWidth: 1,
            borderTopLeftRadius: index === 0 ? radius.lg : 0,
            borderTopRightRadius: index === 0 ? radius.lg : 0,
            borderBottomLeftRadius: index === filtered.length - 1 ? radius.lg : 0,
            borderBottomRightRadius: index === filtered.length - 1 ? radius.lg : 0,
          }}>
          <MovementRow movement={item} productName={data.products.get(item.productId)?.name} userName={data.users.get(item.userId)?.split(' ')[0]} />
        </View>
      )}
      ListEmptyComponent={<EmptyState icon="swap-vertical-outline" title="Sin movimientos" message="No hay registros para este filtro." />}
    />
  );
}
