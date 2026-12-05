import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';

import type { ProductUnit } from '@/core/models';
import { PERMISSIONS } from '@/core/security/permissions';
import { useDbQuery } from '@/core/storage/useDb';
import { spacing } from '@/core/theme/tokens';
import { AppText, Banner, Button, Card, ChipGroup, LoadingView, Screen, Section, TextField, useDialog, type IconName } from '@/core/ui';
import { RequirePermission } from '@/modules/auth/components/Guards';
import { useAuth } from '@/modules/auth/context/AuthProvider';
import { errorMessage } from '@/modules/auth/services/authErrors';

import { inventoryService, UNITS, validateProduct, type ProductInput } from '../services/inventoryService';

const EMPTY: ProductInput = {
  sku: '',
  name: '',
  description: '',
  categoryId: '',
  warehouseId: 'ALM-01',
  location: '',
  unit: 'und',
  cost: '',
  price: '',
  minStock: '0',
  initialStock: '0',
};

export function ProductFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <RequirePermission permission={id ? PERMISSIONS.PRODUCTS_EDIT : PERMISSIONS.PRODUCTS_CREATE}>
      <ProductForm id={id} />
    </RequirePermission>
  );
}

function ProductForm({ id }: { id?: string }) {
  const isEdit = !!id;
  const dialog = useDialog();
  const { user } = useAuth();
  const data = useDbQuery((d) => ({ categories: d.categories, warehouses: d.warehouses, product: d.products.find((p) => p.id === id) }), [id]);
  const [form, setForm] = useState<ProductInput>(EMPTY);
  const [loaded, setLoaded] = useState(!isEdit);
  const [errors, setErrors] = useState<Partial<Record<keyof ProductInput, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isEdit && data?.product && !loaded) {
      const p = data.product;
      setForm({
        sku: p.sku,
        name: p.name,
        description: p.description,
        categoryId: p.categoryId,
        warehouseId: p.warehouseId,
        location: p.location,
        unit: p.unit,
        cost: String(p.cost),
        price: String(p.price),
        minStock: String(p.minStock),
        initialStock: String(p.stock),
      });
      setLoaded(true);
    }
  }, [isEdit, data, loaded]);

  if (!data || !loaded) return <LoadingView />;

  const set = (key: keyof ProductInput) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const save = async () => {
    const errs = validateProduct(form, !isEdit);
    setErrors(errs);
    if (Object.keys(errs).length) {
      setError('Revisa los campos marcados.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const productId = await inventoryService.saveProduct(user!.id, form, id);
      dialog.toast(isEdit ? 'Producto actualizado.' : 'Producto registrado.');
      if (isEdit) router.back();
      else router.replace(`/products/${productId}`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: isEdit ? 'Editar producto' : 'Nuevo producto' }} />
      <Screen footer={<Button title={isEdit ? 'Guardar cambios' : 'Registrar producto'} icon="save-outline" onPress={save} loading={saving} />}>
        {error && <Banner tone="danger" message={error} />}
        <Section title="Identificación">
          <Card style={{ gap: spacing.lg }}>
            <TextField label="Código SKU" required icon="barcode-outline" value={form.sku} onChangeText={(t) => set('sku')(t.toUpperCase())} error={errors.sku} autoCapitalize="characters" placeholder="ej. FER-0004" />
            <TextField label="Nombre" required icon="pricetag-outline" value={form.name} onChangeText={set('name')} error={errors.name} />
            <TextField label="Descripción" icon="document-text-outline" value={form.description} onChangeText={set('description')} multiline />
            <View style={{ gap: 6 }}>
              <AppText variant="small" tone="muted" style={{ fontWeight: '600' }}>
                Categoría <AppText variant="small" tone="danger">*</AppText>
              </AppText>
              <ChipGroup value={form.categoryId} onChange={set('categoryId')} options={data.categories.map((c) => ({ value: c.id, label: c.name, icon: c.icon as IconName }))} scroll={false} />
              {errors.categoryId && <AppText variant="caption" tone="danger">{errors.categoryId}</AppText>}
            </View>
            <View style={{ gap: 6 }}>
              <AppText variant="small" tone="muted" style={{ fontWeight: '600' }}>
                Unidad de medida
              </AppText>
              <ChipGroup<ProductUnit> value={form.unit} onChange={(u) => setForm((f) => ({ ...f, unit: u }))} options={UNITS} scroll={false} />
            </View>
          </Card>
        </Section>

        <Section title="Ubicación">
          <Card style={{ gap: spacing.lg }}>
            <ChipGroup value={form.warehouseId} onChange={set('warehouseId')} options={data.warehouses.map((w) => ({ value: w.id, label: w.name, icon: 'business-outline' as IconName }))} scroll={false} />
            <TextField label="Ubicación en almacén" icon="location-outline" value={form.location} onChangeText={set('location')} placeholder="Pasillo-Rack-Nivel (ej. A-01-02)" autoCapitalize="characters" />
          </Card>
        </Section>

        <Section title="Precios y stock">
          <Card style={{ gap: spacing.lg }}>
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <View style={{ flex: 1 }}>
                <TextField label="Costo (S/)" required value={form.cost} onChangeText={set('cost')} error={errors.cost} keyboardType="decimal-pad" />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label="Precio (S/)" required value={form.price} onChangeText={set('price')} error={errors.price} keyboardType="decimal-pad" />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <View style={{ flex: 1 }}>
                <TextField label="Stock mínimo" required value={form.minStock} onChangeText={set('minStock')} error={errors.minStock} keyboardType="number-pad" />
              </View>
              <View style={{ flex: 1 }}>
                <TextField
                  label={isEdit ? 'Stock actual' : 'Stock inicial'}
                  value={form.initialStock}
                  onChangeText={set('initialStock')}
                  error={errors.initialStock}
                  keyboardType="number-pad"
                  editable={!isEdit}
                  hint={isEdit ? 'Se modifica con movimientos.' : undefined}
                />
              </View>
            </View>
          </Card>
        </Section>
      </Screen>
    </>
  );
}
