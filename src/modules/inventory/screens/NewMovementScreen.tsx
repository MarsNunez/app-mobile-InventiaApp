import { useMemo, useState } from 'react';
import { Modal, Pressable, FlatList, StyleSheet, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { MovementType, Product } from '@/core/models';
import { PERMISSIONS } from '@/core/security/permissions';
import { useDbQuery } from '@/core/storage/useDb';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Banner, Button, Card, ChipGroup, Icon, LoadingView, Screen, SearchBar, Section, SegmentedControl, TextField, useDialog } from '@/core/ui';
import { formatNumber } from '@/core/utils/format';
import { useAuth } from '@/modules/auth/context/AuthProvider';
import { errorMessage } from '@/modules/auth/services/authErrors';

import { StockBadge } from '../components/InventoryItems';
import { inventoryService, MOVEMENT_META } from '../services/inventoryService';

export function NewMovementScreen() {
  const params = useLocalSearchParams<{ productId?: string; type?: MovementType }>();
  const { colors } = useAppTheme();
  const { can, user } = useAuth();
  const dialog = useDialog();

  const canCreate = can(PERMISSIONS.MOVEMENTS_CREATE);
  const canAdjust = can(PERMISSIONS.MOVEMENTS_ADJUST);
  const initialType: MovementType = params.type === 'ADJUST' && canAdjust ? 'ADJUST' : canCreate ? (params.type === 'OUT' ? 'OUT' : 'IN') : 'ADJUST';

  const [type, setType] = useState<MovementType>(initialType);
  const [productId, setProductId] = useState<string | undefined>(params.productId);
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState(MOVEMENT_META[initialType].reasons[0]);
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [picker, setPicker] = useState(false);

  const data = useDbQuery((d) => ({ products: d.products.filter((p) => p.active).sort((a, b) => a.name.localeCompare(b.name)) }));
  const product = data?.products.find((p) => p.id === productId);

  if (!data) return <LoadingView />;
  if (!canCreate && !canAdjust) {
    return (
      <Screen>
        <Banner tone="danger" title="Acceso denegado" message="Tu rol no puede registrar movimientos de inventario." />
      </Screen>
    );
  }

  const qty = Number(quantity);
  const validQty = /^\d+$/.test(quantity) && (type === 'ADJUST' ? qty >= 0 : qty > 0);
  const resulting = !product || !validQty ? null : type === 'IN' ? product.stock + qty : type === 'OUT' ? product.stock - qty : qty;
  const meta = MOVEMENT_META[type];

  const changeType = (t: MovementType) => {
    setType(t);
    setReason(MOVEMENT_META[t].reasons[0]);
    setError(null);
  };

  const submit = async () => {
    if (!product) return setError('Selecciona un producto.');
    if (!validQty) return setError('Ingresa una cantidad válida.');
    if (resulting !== null && resulting < 0) return setError(`Stock insuficiente: solo hay ${product.stock} ${product.unit}.`);

    if (user?.preferences.movementConfirmations) {
      const ok = await dialog.confirm({
        title: `Confirmar ${meta.label.toLowerCase()}`,
        message: `${product.name}\nStock: ${product.stock} → ${resulting} ${product.unit}\nMotivo: ${reason}`,
        confirmText: 'Registrar',
        icon: meta.icon,
      });
      if (!ok) return;
    }

    setSaving(true);
    setError(null);
    try {
      await inventoryService.registerMovement(user!.id, { productId: product.id, type, quantity: qty, reason, reference, note });
      dialog.toast(`${meta.label} registrada. Nuevo stock: ${resulting} ${product.unit}.`);
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: `Registrar ${meta.label.toLowerCase()}` }} />
      <Screen footer={<Button title={`Registrar ${meta.label.toLowerCase()}`} icon={meta.icon} onPress={submit} loading={saving} disabled={!product || !validQty} />}>
        <SegmentedControl<MovementType>
          value={type}
          onChange={changeType}
          options={[
            { value: 'IN', label: 'Entrada', icon: 'arrow-down', disabled: !canCreate },
            { value: 'OUT', label: 'Salida', icon: 'arrow-up', disabled: !canCreate },
            { value: 'ADJUST', label: 'Ajuste', icon: 'construct-outline', disabled: !canAdjust },
          ]}
        />
        {!canAdjust && <AppText variant="caption" tone="subtle">Los ajustes de inventario requieren el privilegio “Ajustes de inventario”.</AppText>}

        {error && <Banner tone="danger" message={error} />}

        <Section title="Producto">
          <Card onPress={() => setPicker(true)} style={styles.productCard}>
            {product ? (
              <>
                <View style={{ flex: 1, gap: 3 }}>
                  <AppText variant="bodyStrong">{product.name}</AppText>
                  <AppText variant="caption" tone="subtle">
                    {product.sku} · {product.location}
                  </AppText>
                  <StockBadge product={product} />
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <AppText variant="title">{formatNumber(product.stock)}</AppText>
                  <AppText variant="caption" tone="subtle">
                    {product.unit} actuales
                  </AppText>
                </View>
              </>
            ) : (
              <>
                <Icon name="search" size={20} color={colors.primary} />
                <AppText tone="primary" style={{ flex: 1, fontWeight: '700' }}>
                  Seleccionar producto
                </AppText>
              </>
            )}
            <Icon name="chevron-forward" size={18} color={colors.textSubtle} />
          </Card>
        </Section>

        <Section title="Detalle del movimiento">
          <Card style={{ gap: spacing.lg }}>
            <TextField
              label={type === 'ADJUST' ? 'Stock contado (físico)' : 'Cantidad'}
              required
              icon="calculator-outline"
              value={quantity}
              onChangeText={(t) => setQuantity(t.replace(/\D/g, ''))}
              keyboardType="number-pad"
              placeholder="0"
            />
            {resulting !== null && product && (
              <View style={[styles.preview, { backgroundColor: resulting < 0 ? colors.dangerSoft : colors.primarySoft }]}>
                <AppText variant="small">Stock resultante</AppText>
                <AppText variant="bodyStrong" style={{ color: resulting < 0 ? colors.danger : colors.primary }}>
                  {product.stock} → {resulting} {product.unit}
                </AppText>
              </View>
            )}
            <View style={{ gap: 6 }}>
              <AppText variant="small" tone="muted" style={{ fontWeight: '600' }}>
                Motivo
              </AppText>
              <ChipGroup value={reason} onChange={setReason} options={meta.reasons.map((r) => ({ value: r, label: r }))} scroll={false} />
            </View>
            <TextField label="Documento de referencia" icon="document-outline" value={reference} onChangeText={setReference} placeholder="ej. OC-2026-0160, GR-001-3400" autoCapitalize="characters" />
            <TextField label="Observación" icon="chatbox-ellipses-outline" value={note} onChangeText={setNote} multiline />
          </Card>
        </Section>
      </Screen>

      <ProductPicker
        visible={picker}
        products={data.products}
        onClose={() => setPicker(false)}
        onSelect={(p) => {
          setProductId(p.id);
          setPicker(false);
        }}
      />
    </>
  );
}

function ProductPicker({ visible, products, onClose, onSelect }: { visible: boolean; products: Product[]; onClose: () => void; onSelect: (p: Product) => void }) {
  const { colors } = useAppTheme();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? products.filter((p) => p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s)) : products;
  }, [products, q]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={styles.pickerHeader}>
          <AppText variant="title" style={{ flex: 1 }}>
            Seleccionar producto
          </AppText>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Cerrar">
            <Icon name="close" size={26} color={colors.text} />
          </Pressable>
        </View>
        <View style={{ paddingHorizontal: spacing.lg }}>
          <SearchBar value={q} onChangeText={setQ} placeholder="Nombre o SKU…" />
        </View>
        <FlatList
          data={list}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Card onPress={() => onSelect(item)} style={styles.productCard}>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="bodyStrong">{item.name}</AppText>
                <AppText variant="caption" tone="subtle">
                  {item.sku}
                </AppText>
              </View>
              <AppText variant="bodyStrong">
                {item.stock} <AppText variant="caption" tone="subtle">{item.unit}</AppText>
              </AppText>
            </Card>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  productCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  preview: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, borderRadius: radius.md },
  pickerHeader: { flexDirection: 'row', alignItems: 'center', padding: spacing.lg },
});
