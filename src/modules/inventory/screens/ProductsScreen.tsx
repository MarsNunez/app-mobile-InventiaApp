import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { router } from 'expo-router';

import { PERMISSIONS } from '@/core/security/permissions';
import { useDbQuery } from '@/core/storage/useDb';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { spacing } from '@/core/theme/tokens';
import { AppText, Button, ChipGroup, EmptyState, LoadingView, SearchBar, type IconName } from '@/core/ui';
import { useAuth } from '@/modules/auth/context/AuthProvider';

import { ProductCard } from '../components/InventoryItems';
import { stockLevel, type StockLevel } from '../services/inventoryService';

export function ProductsScreen() {
  const { colors } = useAppTheme();
  const { can } = useAuth();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');
  const [level, setLevel] = useState<StockLevel | 'ALL'>('ALL');

  const data = useDbQuery((d) => ({ products: d.products.filter((p) => p.active), categories: d.categories, warehouses: d.warehouses }));

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.products
      .filter((p) => category === 'ALL' || p.categoryId === category)
      .filter((p) => level === 'ALL' || stockLevel(p) === level)
      .filter((p) => !q || [p.name, p.sku, p.description, p.location].some((f) => f.toLowerCase().includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data, query, category, level]);

  if (!data) return <LoadingView />;
  const countLevel = (l: StockLevel) => data.products.filter((p) => stockLevel(p) === l).length;

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl }}
      data={filtered}
      keyExtractor={(p) => p.id}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={{ gap: spacing.md, marginBottom: spacing.xs }}>
          <SearchBar value={query} onChangeText={setQuery} placeholder="Buscar por nombre, SKU o ubicación…" />
          <ChipGroup
            value={category}
            onChange={setCategory}
            options={[{ value: 'ALL', label: 'Todas' }, ...data.categories.map((c) => ({ value: c.id, label: c.name, icon: c.icon as IconName }))]}
          />
          <ChipGroup<StockLevel | 'ALL'>
            value={level}
            onChange={setLevel}
            options={[
              { value: 'ALL', label: 'Todo el stock', count: data.products.length },
              { value: 'OK', label: 'Disponible', count: countLevel('OK') },
              { value: 'LOW', label: 'Stock bajo', count: countLevel('LOW') },
              { value: 'OUT', label: 'Agotado', count: countLevel('OUT') },
            ]}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <AppText variant="caption" tone="subtle">
              {filtered.length} producto(s)
            </AppText>
            {can(PERMISSIONS.PRODUCTS_CREATE) && (
              <Button title="Nuevo producto" icon="add" size="sm" variant="secondary" fullWidth={false} onPress={() => router.push('/products/form')} />
            )}
          </View>
        </View>
      }
      renderItem={({ item }) => (
        <ProductCard
          product={item}
          category={data.categories.find((c) => c.id === item.categoryId)}
          showPrice={can(PERMISSIONS.REPORTS_VIEW)}
          onPress={() => router.push(`/products/${item.id}`)}
        />
      )}
      ListEmptyComponent={<EmptyState icon="cube-outline" title="Sin productos" message="Ajusta los filtros o registra un nuevo producto." />}
    />
  );
}
