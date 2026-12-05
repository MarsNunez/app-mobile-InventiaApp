import { StyleSheet, View } from 'react-native';

import type { Category, Movement, Product } from '@/core/models';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Badge, Card, Icon, type IconName } from '@/core/ui';
import { formatDateTime, formatMoney, formatNumber } from '@/core/utils/format';

import { MOVEMENT_META, STOCK_LABELS, stockLevel } from '../services/inventoryService';

export function StockBadge({ product }: { product: Pick<Product, 'stock' | 'minStock'> }) {
  const level = stockLevel(product);
  return (
    <Badge
      label={STOCK_LABELS[level]}
      tone={level === 'OK' ? 'success' : level === 'LOW' ? 'warning' : 'danger'}
      icon={level === 'OK' ? 'checkmark-circle' : level === 'LOW' ? 'alert-circle' : 'close-circle'}
    />
  );
}

export function ProductCard({
  product,
  category,
  showPrice,
  onPress,
}: {
  product: Product;
  category?: Category;
  showPrice: boolean;
  onPress?: () => void;
}) {
  const { colors } = useAppTheme();
  const level = stockLevel(product);
  const stockColor = level === 'OK' ? colors.text : level === 'LOW' ? colors.warning : colors.danger;
  return (
    <Card onPress={onPress} style={styles.card} testID={`product-${product.sku}`}>
      <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
        <Icon name={(category?.icon ?? 'cube-outline') as IconName} size={22} color={colors.primary} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {product.name}
        </AppText>
        <AppText variant="caption" tone="subtle" numberOfLines={1}>
          {product.sku} · {category?.name ?? 'Sin categoría'} · {product.location}
        </AppText>
        <StockBadge product={product} />
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <AppText variant="title" style={{ color: stockColor }}>
          {formatNumber(product.stock)}
        </AppText>
        <AppText variant="caption" tone="subtle">
          {product.unit} · mín {product.minStock}
        </AppText>
        {showPrice && (
          <AppText variant="caption" tone="muted">
            {formatMoney(product.price)}
          </AppText>
        )}
      </View>
    </Card>
  );
}

export function MovementRow({
  movement,
  productName,
  userName,
}: {
  movement: Movement;
  productName?: string;
  userName?: string;
}) {
  const { colors } = useAppTheme();
  const meta = MOVEMENT_META[movement.type];
  const color = movement.type === 'IN' ? colors.success : movement.type === 'OUT' ? colors.danger : colors.info;
  const delta = movement.stockAfter - movement.stockBefore;
  return (
    <View style={styles.movement}>
      <View style={[styles.mIcon, { backgroundColor: `${color}1F` }]}>
        <Icon name={meta.icon} size={20} color={color} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="small" style={{ fontWeight: '700' }} numberOfLines={1}>
          {productName ?? meta.label}
        </AppText>
        <AppText variant="caption" tone="muted" numberOfLines={1}>
          {meta.label} · {movement.reason}
          {movement.reference ? ` · ${movement.reference}` : ''}
        </AppText>
        <AppText variant="caption" tone="subtle" numberOfLines={1}>
          {formatDateTime(movement.at)}
          {userName ? ` · ${userName}` : ''}
        </AppText>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <AppText variant="bodyStrong" style={{ color }}>
          {delta > 0 ? '+' : ''}
          {formatNumber(delta)}
        </AppText>
        <AppText variant="caption" tone="subtle">
          saldo {formatNumber(movement.stockAfter)}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  icon: { width: 46, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  movement: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  mIcon: { width: 38, height: 38, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
