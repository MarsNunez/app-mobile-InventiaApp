import { StyleSheet, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';

import { PERMISSIONS } from '@/core/security/permissions';
import { useDbQuery } from '@/core/storage/useDb';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, EmptyState, Icon, KeyValue, LoadingView, Screen, Section, useDialog, type IconName } from '@/core/ui';
import { formatDateTime, formatMoney, formatNumber } from '@/core/utils/format';
import { useAuth } from '@/modules/auth/context/AuthProvider';
import { errorMessage } from '@/modules/auth/services/authErrors';

import { MovementRow, StockBadge } from '../components/InventoryItems';
import { inventoryService, UNITS } from '../services/inventoryService';

export function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { can, user } = useAuth();
  const dialog = useDialog();

  const data = useDbQuery(
    (d) => {
      const product = d.products.find((p) => p.id === id && p.active);
      if (!product) return null;
      return {
        product,
        category: d.categories.find((c) => c.id === product.categoryId),
        warehouse: d.warehouses.find((w) => w.id === product.warehouseId),
        movements: d.movements.filter((m) => m.productId === id).slice(0, 15),
        userNames: new Map(d.users.map((u) => [u.id, u.fullName.split(' ')[0]])),
      };
    },
    [id],
  );

  if (data === undefined) return <LoadingView />;
  if (data === null) return <Screen><EmptyState icon="cube-outline" title="Producto no disponible" message="Fue dado de baja o no existe." /></Screen>;

  const { product } = data;
  const showMoney = can(PERMISSIONS.REPORTS_VIEW);
  const pct = Math.min(1, product.stock / Math.max(1, product.minStock * 2));
  const barColor = product.stock <= 0 ? colors.danger : product.stock <= product.minStock ? colors.warning : colors.success;

  const remove = async () => {
    const ok = await dialog.confirm({
      title: 'Dar de baja producto',
      message: `${product.name} dejará de aparecer en el catálogo. Su historial (kardex) se conserva.`,
      confirmText: 'Dar de baja',
      destructive: true,
    });
    if (!ok) return;
    try {
      await inventoryService.deleteProduct(user!.id, product.id);
      dialog.toast('Producto dado de baja.');
      router.back();
    } catch (e) {
      dialog.alert({ title: 'No se pudo eliminar', message: errorMessage(e), tone: 'danger' });
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: product.sku }} />
      <Screen>
        <Card style={{ gap: spacing.md }}>
          <View style={styles.titleRow}>
            <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
              <Icon name={(data.category?.icon ?? 'cube-outline') as IconName} size={26} color={colors.primary} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="title">{product.name}</AppText>
              <AppText variant="small" tone="muted">
                {data.category?.name} · {data.warehouse?.name}
              </AppText>
            </View>
          </View>
          {product.description ? <AppText tone="muted">{product.description}</AppText> : null}
          <View style={styles.stockRow}>
            <View>
              <AppText variant="caption" tone="subtle">
                Stock actual
              </AppText>
              <AppText variant="h1" style={{ color: barColor }}>
                {formatNumber(product.stock)} <AppText tone="muted">{product.unit}</AppText>
              </AppText>
            </View>
            <StockBadge product={product} />
          </View>
          <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
            <View style={[styles.fill, { width: `${Math.max(3, pct * 100)}%`, backgroundColor: barColor }]} />
          </View>
          <AppText variant="caption" tone="subtle">
            Stock mínimo: {product.minStock} {product.unit}
          </AppText>
        </Card>

        {(can(PERMISSIONS.MOVEMENTS_CREATE) || can(PERMISSIONS.MOVEMENTS_ADJUST)) && (
          <View style={styles.actions}>
            {can(PERMISSIONS.MOVEMENTS_CREATE) && (
              <Button title="Entrada" icon="arrow-down-circle-outline" variant="secondary" fullWidth={false} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/movements/new', params: { productId: product.id, type: 'IN' } })} />
            )}
            {can(PERMISSIONS.MOVEMENTS_CREATE) && (
              <Button title="Salida" icon="arrow-up-circle-outline" variant="secondary" fullWidth={false} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/movements/new', params: { productId: product.id, type: 'OUT' } })} />
            )}
            {can(PERMISSIONS.MOVEMENTS_ADJUST) && (
              <Button title="Ajuste" icon="construct-outline" variant="secondary" fullWidth={false} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/movements/new', params: { productId: product.id, type: 'ADJUST' } })} />
            )}
          </View>
        )}

        <Section title="Detalle">
          <Card style={{ gap: 2 }}>
            <KeyValue label="SKU" value={product.sku} mono />
            <KeyValue label="Unidad" value={UNITS.find((u) => u.value === product.unit)?.label ?? product.unit} />
            <KeyValue label="Ubicación" value={product.location || '—'} />
            {showMoney && <KeyValue label="Costo unitario" value={formatMoney(product.cost)} />}
            {showMoney && <KeyValue label="Precio de venta" value={formatMoney(product.price)} />}
            {showMoney && <KeyValue label="Valor en stock" value={formatMoney(product.cost * product.stock)} />}
            <KeyValue label="Actualizado" value={formatDateTime(product.updatedAt)} />
          </Card>
          {!showMoney && (
            <AppText variant="caption" tone="subtle">
              Los costos y precios requieren el privilegio “Ver reportes y valorización”.
            </AppText>
          )}
        </Section>

        <Section title="Kardex (últimos movimientos)">
          <Card padded={false}>
            {data.movements.length === 0 && <AppText tone="muted" style={{ padding: spacing.lg }}>Sin movimientos registrados.</AppText>}
            {data.movements.map((m) => (
              <MovementRow key={m.id} movement={m} userName={data.userNames.get(m.userId)} />
            ))}
          </Card>
        </Section>

        {can(PERMISSIONS.PRODUCTS_EDIT) && (
          <Button title="Editar producto" icon="create-outline" variant="outline" onPress={() => router.push({ pathname: '/products/form', params: { id: product.id } })} />
        )}
        {can(PERMISSIONS.PRODUCTS_DELETE) && <Button title="Dar de baja" icon="trash-outline" variant="danger" onPress={remove} />}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  stockRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  actions: { flexDirection: 'row', gap: spacing.sm },
});
