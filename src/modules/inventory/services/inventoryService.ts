import { nowIso, pushAudit } from '@/core/data/helpers';
import type { MovementType, Product, ProductUnit } from '@/core/models';
import { assertPermission } from '@/core/security/authorization';
import { generateId } from '@/core/security/crypto';
import { PERMISSIONS } from '@/core/security/permissions';
import { db } from '@/core/storage/database';
import * as v from '@/core/utils/validators';
import { AuthError } from '@/modules/auth/services/authErrors';

export type StockLevel = 'OK' | 'LOW' | 'OUT';

export function stockLevel(p: Pick<Product, 'stock' | 'minStock'>): StockLevel {
  if (p.stock <= 0) return 'OUT';
  if (p.stock <= p.minStock) return 'LOW';
  return 'OK';
}

export const STOCK_LABELS: Record<StockLevel, string> = { OK: 'Disponible', LOW: 'Stock bajo', OUT: 'Agotado' };

export const UNITS: { value: ProductUnit; label: string }[] = [
  { value: 'und', label: 'Unidad' },
  { value: 'caja', label: 'Caja' },
  { value: 'paq', label: 'Paquete' },
  { value: 'kg', label: 'Kilogramo' },
  { value: 'lt', label: 'Litro' },
  { value: 'rollo', label: 'Rollo' },
];

export const MOVEMENT_META: Record<MovementType, { label: string; verb: string; icon: 'arrow-down-circle' | 'arrow-up-circle' | 'construct'; reasons: string[] }> = {
  IN: { label: 'Entrada', verb: 'Ingresar', icon: 'arrow-down-circle', reasons: ['Compra a proveedor', 'Devolución de cliente', 'Transferencia recibida', 'Producción'] },
  OUT: { label: 'Salida', verb: 'Retirar', icon: 'arrow-up-circle', reasons: ['Despacho a cliente', 'Consumo interno', 'Transferencia enviada', 'Merma o daño'] },
  ADJUST: { label: 'Ajuste', verb: 'Ajustar', icon: 'construct', reasons: ['Conteo físico', 'Corrección de registro', 'Inventario anual'] },
};

export interface ProductInput {
  sku: string;
  name: string;
  description: string;
  categoryId: string;
  warehouseId: string;
  location: string;
  unit: ProductUnit;
  cost: string;
  price: string;
  minStock: string;
  initialStock: string;
}

export function validateProduct(input: ProductInput, isNew: boolean) {
  const rules: Partial<Record<keyof ProductInput, v.Validator>> = {
    sku: v.compose(v.required('El código SKU'), (s) => (/^[A-Z0-9-]{3,20}$/.test(s.trim().toUpperCase()) ? null : 'Usa letras, números y guiones (3-20).')),
    name: v.compose(v.required('El nombre'), v.minLength(3, 'El nombre')),
    categoryId: v.required('La categoría'),
    warehouseId: v.required('El almacén'),
    cost: v.positiveNumber('El costo', { allowZero: true }),
    price: v.positiveNumber('El precio', { allowZero: true }),
    minStock: v.integer('El stock mínimo'),
  };
  if (isNew) rules.initialStock = v.integer('El stock inicial');
  return v.validateForm(input as unknown as Record<string, string>, rules as Record<string, v.Validator>) as Partial<Record<keyof ProductInput, string>>;
}

export const inventoryService = {
  async saveProduct(actorId: string, input: ProductInput, productId?: string): Promise<string> {
    const errors = validateProduct(input, !productId);
    const first = Object.values(errors)[0];
    if (first) throw new AuthError('VALIDATION', first);

    return db.write((draft) => {
      const { user: actor } = assertPermission(draft, actorId, productId ? PERMISSIONS.PRODUCTS_EDIT : PERMISSIONS.PRODUCTS_CREATE);
      const sku = input.sku.trim().toUpperCase();
      if (draft.products.some((p) => p.sku === sku && p.id !== productId && p.active)) {
        throw new AuthError('VALIDATION', `Ya existe un producto con el SKU ${sku}.`);
      }
      const base = {
        sku,
        name: input.name.trim(),
        description: input.description.trim(),
        categoryId: input.categoryId,
        warehouseId: input.warehouseId,
        location: input.location.trim().toUpperCase(),
        unit: input.unit,
        cost: v.parseDecimal(input.cost),
        price: v.parseDecimal(input.price),
        minStock: Number(input.minStock),
        updatedAt: nowIso(),
      };

      if (productId) {
        const product = draft.products.find((p) => p.id === productId);
        if (!product) throw new AuthError('VALIDATION', 'Producto no encontrado.');
        Object.assign(product, base);
        pushAudit(draft, { category: 'INVENTORY', action: 'PRODUCT_UPDATED', actor, targetId: product.id, message: `Editó el producto ${sku} · ${product.name}.` });
        return product.id;
      }

      const stock = Number(input.initialStock);
      const product: Product = { ...base, id: generateId(), stock, active: true, createdAt: nowIso(), createdBy: actor.id };
      draft.products.unshift(product);
      if (stock > 0) {
        draft.movements.unshift({
          id: generateId(),
          productId: product.id,
          type: 'IN',
          quantity: stock,
          stockBefore: 0,
          stockAfter: stock,
          reason: 'Stock inicial',
          reference: 'ALTA',
          note: '',
          userId: actor.id,
          at: nowIso(),
        });
      }
      pushAudit(draft, { category: 'INVENTORY', action: 'PRODUCT_CREATED', actor, targetId: product.id, message: `Registró el producto ${sku} · ${product.name} (stock ${stock}).` });
      return product.id;
    });
  },

  /** Baja lógica: el producto deja de listarse pero su kardex se conserva. */
  async deleteProduct(actorId: string, productId: string): Promise<void> {
    await db.write((draft) => {
      const { user: actor } = assertPermission(draft, actorId, PERMISSIONS.PRODUCTS_DELETE);
      const product = draft.products.find((p) => p.id === productId);
      if (!product) throw new AuthError('VALIDATION', 'Producto no encontrado.');
      product.active = false;
      product.updatedAt = nowIso();
      pushAudit(draft, { category: 'INVENTORY', action: 'PRODUCT_DELETED', actor, targetId: product.id, message: `Dio de baja el producto ${product.sku} · ${product.name}.` });
    });
  },

  async registerMovement(
    actorId: string,
    input: { productId: string; type: MovementType; quantity: number; reason: string; reference: string; note: string },
  ): Promise<void> {
    if (!Number.isInteger(input.quantity) || input.quantity < 0 || (input.type !== 'ADJUST' && input.quantity === 0)) {
      throw new AuthError('VALIDATION', 'Ingresa una cantidad válida.');
    }
    if (!input.reason.trim()) throw new AuthError('VALIDATION', 'Selecciona el motivo del movimiento.');

    await db.write((draft) => {
      const { user: actor } = assertPermission(
        draft,
        actorId,
        input.type === 'ADJUST' ? PERMISSIONS.MOVEMENTS_ADJUST : PERMISSIONS.MOVEMENTS_CREATE,
      );
      const product = draft.products.find((p) => p.id === input.productId && p.active);
      if (!product) throw new AuthError('VALIDATION', 'Producto no encontrado.');
      const before = product.stock;
      let after = before;
      if (input.type === 'IN') after = before + input.quantity;
      if (input.type === 'OUT') {
        if (input.quantity > before) throw new AuthError('VALIDATION', `Stock insuficiente: solo hay ${before} ${product.unit}.`);
        after = before - input.quantity;
      }
      if (input.type === 'ADJUST') {
        if (input.quantity === before) throw new AuthError('VALIDATION', 'El stock contado es igual al actual; no hay nada que ajustar.');
        after = input.quantity;
      }
      product.stock = after;
      product.updatedAt = nowIso();
      draft.movements.unshift({
        id: generateId(),
        productId: product.id,
        type: input.type,
        quantity: input.quantity,
        stockBefore: before,
        stockAfter: after,
        reason: input.reason,
        reference: input.reference.trim().toUpperCase(),
        note: input.note.trim(),
        userId: actor.id,
        at: nowIso(),
      });
      pushAudit(draft, {
        category: 'INVENTORY',
        action: 'MOVEMENT_CREATED',
        actor,
        targetId: product.id,
        message: `${MOVEMENT_META[input.type].label} de ${product.sku}: ${before} → ${after} ${product.unit} (${input.reason}).`,
      });
    });
  },
};
