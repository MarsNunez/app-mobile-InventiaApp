import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { PERMISSIONS } from '@/core/security/permissions';
import { useDbQuery } from '@/core/storage/useDb';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Avatar, Badge, Banner, Button, Card, Icon, LoadingView, Screen, Section, StatCard, type IconName } from '@/core/ui';
import { formatDate, formatMoney, formatNumber } from '@/core/utils/format';
import { useAuth, useCurrentUser } from '@/modules/auth/context/AuthProvider';

import { MovementRow } from '../components/InventoryItems';
import { stockLevel } from '../services/inventoryService';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}

export function DashboardScreen() {
  const { colors } = useAppTheme();
  const user = useCurrentUser();
  const { role, can } = useAuth();

  const data = useDbQuery((d) => {
    const products = d.products.filter((p) => p.active);
    const today = new Date().toDateString();
    return {
      products,
      units: products.reduce((s, p) => s + p.stock, 0),
      value: products.reduce((s, p) => s + p.stock * p.cost, 0),
      alerts: products.filter((p) => stockLevel(p) !== 'OK').sort((a, b) => a.stock / Math.max(1, a.minStock) - b.stock / Math.max(1, b.minStock)),
      todayMovements: d.movements.filter((m) => new Date(m.at).toDateString() === today).length,
      recent: d.movements.slice(0, 5),
      productNames: new Map(d.products.map((p) => [p.id, p.name])),
      userNames: new Map(d.users.map((u) => [u.id, u.fullName.split(' ')[0]])),
      pending: d.users.filter((u) => u.status === 'PENDING').length,
      byCategory: d.categories.map((c) => ({
        ...c,
        value: products.filter((p) => p.categoryId === c.id).reduce((s, p) => s + p.stock * p.cost, 0),
      })),
    };
  });

  if (!data) return <LoadingView />;

  const maxCategory = Math.max(1, ...data.byCategory.map((c) => c.value));
  const actions: { label: string; icon: IconName; color: string; onPress: () => void; show: boolean }[] = [
    { label: 'Entrada', icon: 'arrow-down-circle', color: colors.success, show: can(PERMISSIONS.MOVEMENTS_CREATE), onPress: () => router.push({ pathname: '/movements/new', params: { type: 'IN' } }) },
    { label: 'Salida', icon: 'arrow-up-circle', color: colors.danger, show: can(PERMISSIONS.MOVEMENTS_CREATE), onPress: () => router.push({ pathname: '/movements/new', params: { type: 'OUT' } }) },
    { label: 'Ajuste', icon: 'construct', color: colors.info, show: can(PERMISSIONS.MOVEMENTS_ADJUST), onPress: () => router.push({ pathname: '/movements/new', params: { type: 'ADJUST' } }) },
    { label: 'Producto', icon: 'add-circle', color: colors.primary, show: can(PERMISSIONS.PRODUCTS_CREATE), onPress: () => router.push('/products/form') },
    { label: 'Usuario', icon: 'person-add', color: '#7C3AED', show: can(PERMISSIONS.USERS_CREATE), onPress: () => router.push('/users/form') },
    { label: 'Catálogo', icon: 'search', color: colors.primary, show: can(PERMISSIONS.PRODUCTS_VIEW), onPress: () => router.push('/products') },
  ];
  const visibleActions = actions.filter((a) => a.show).slice(0, 4);

  return (
    <Screen>
      <Card style={styles.hello}>
        <Avatar name={user.fullName} uri={user.avatarUri} size={52} color={role?.color} />
        <View style={{ flex: 1, gap: 4 }}>
          <AppText variant="small" tone="muted">
            {greeting()} · {formatDate(new Date().toISOString())}
          </AppText>
          <AppText variant="title" numberOfLines={1}>
            {user.fullName.split(' ')[0]}
          </AppText>
          {role && <Badge label={role.name} color={role.color} icon={role.icon as IconName} />}
        </View>
        <Pressable onPress={() => router.push('/profile/permissions')} hitSlop={8} style={{ alignItems: 'center' }}>
          <Icon name="shield-checkmark" size={22} color={role?.color ?? colors.primary} />
          <AppText variant="caption" tone="muted">
            {role?.permissions.length ?? 0} priv.
          </AppText>
        </Pressable>
      </Card>

      {data.pending > 0 && can(PERMISSIONS.USERS_STATUS) && (
        <Banner
          tone="warning"
          title={`${data.pending} solicitud(es) de acceso`}
          message="Hay usuarios esperando aprobación."
          action={
            <Pressable onPress={() => router.push({ pathname: '/users', params: { filter: 'PENDING' } })} style={{ marginTop: 4 }}>
              <AppText variant="small" tone="primary" style={{ fontWeight: '700' }}>
                Revisar solicitudes →
              </AppText>
            </Pressable>
          }
        />
      )}

      <View style={styles.grid}>
        <StatCard label="Productos activos" value={String(data.products.length)} icon="cube" onPress={can(PERMISSIONS.PRODUCTS_VIEW) ? () => router.push('/products') : undefined} />
        <StatCard label="Unidades en stock" value={formatNumber(data.units)} icon="layers" color={colors.info} />
      </View>
      <View style={styles.grid}>
        {can(PERMISSIONS.REPORTS_VIEW) ? (
          <StatCard label="Valor del inventario" value={formatMoney(data.value)} icon="cash" color={colors.success} hint="A costo de compra" />
        ) : (
          <StatCard label="Movimientos hoy" value={String(data.todayMovements)} icon="swap-vertical" color={colors.success} />
        )}
        <StatCard label="Alertas de stock" value={String(data.alerts.length)} icon="warning" color={data.alerts.length ? colors.warning : colors.success} hint={data.alerts.length ? 'Bajo mínimo o agotado' : 'Todo en orden'} />
      </View>

      {visibleActions.length > 0 && (
        <Section title="Acciones rápidas">
          <View style={styles.actions}>
            {visibleActions.map((a) => (
              <Pressable
                key={a.label}
                onPress={a.onPress}
                accessibilityRole="button"
                style={({ pressed }) => [styles.action, { backgroundColor: pressed ? colors.surfaceAlt : colors.surface, borderColor: colors.border }]}>
                <View style={[styles.actionIcon, { backgroundColor: `${a.color}1F` }]}>
                  <Icon name={a.icon} size={22} color={a.color} />
                </View>
                <AppText variant="caption" style={{ fontWeight: '700' }}>
                  {a.label}
                </AppText>
              </Pressable>
            ))}
          </View>
        </Section>
      )}

      {user.preferences.lowStockAlerts && data.alerts.length > 0 && can(PERMISSIONS.PRODUCTS_VIEW) && (
        <Section title="Requieren reposición">
          <Card padded={false}>
            {data.alerts.slice(0, 4).map((p, i) => {
              const out = p.stock <= 0;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => router.push(`/products/${p.id}`)}
                  style={({ pressed }) => [styles.alertRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }, pressed && { backgroundColor: colors.surfaceAlt }]}>
                  <Icon name={out ? 'close-circle' : 'alert-circle'} size={20} color={out ? colors.danger : colors.warning} />
                  <View style={{ flex: 1 }}>
                    <AppText variant="small" style={{ fontWeight: '600' }} numberOfLines={1}>
                      {p.name}
                    </AppText>
                    <AppText variant="caption" tone="subtle">
                      {p.sku} · mínimo {p.minStock} {p.unit}
                    </AppText>
                  </View>
                  <AppText variant="bodyStrong" style={{ color: out ? colors.danger : colors.warning }}>
                    {p.stock}
                  </AppText>
                </Pressable>
              );
            })}
          </Card>
        </Section>
      )}

      {can(PERMISSIONS.MOVEMENTS_VIEW) && (
        <Section title="Últimos movimientos" action={<Button title="Ver kardex" variant="ghost" size="sm" fullWidth={false} onPress={() => router.push('/movements')} />}>
          <Card padded={false}>
            {data.recent.map((m) => (
              <MovementRow key={m.id} movement={m} productName={data.productNames.get(m.productId)} userName={data.userNames.get(m.userId)} />
            ))}
          </Card>
        </Section>
      )}

      {can(PERMISSIONS.REPORTS_VIEW) && (
        <Section title="Valorización por categoría">
          <Card style={{ gap: spacing.md }}>
            {data.byCategory
              .filter((c) => c.value > 0)
              .sort((a, b) => b.value - a.value)
              .map((c) => (
                <View key={c.id} style={{ gap: 4 }}>
                  <View style={styles.catRow}>
                    <AppText variant="small" style={{ fontWeight: '600' }}>
                      {c.name}
                    </AppText>
                    <AppText variant="small" tone="muted">
                      {formatMoney(c.value)}
                    </AppText>
                  </View>
                  <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
                    <View style={[styles.fill, { width: `${(c.value / maxCategory) * 100}%`, backgroundColor: colors.primary }]} />
                  </View>
                </View>
              ))}
          </Card>
        </Section>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hello: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grid: { flexDirection: 'row', gap: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: spacing.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  actionIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  alertRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  catRow: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
});
