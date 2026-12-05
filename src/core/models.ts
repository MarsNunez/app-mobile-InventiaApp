/**
 * Modelos de dominio de Inventia Stock.
 * Todo se persiste en un único archivo JSON local (ver core/storage/database.ts).
 * Cuando el backend en la nube exista, estos mismos tipos servirán como contrato de la API.
 */
import type { Permission } from './security/permissions';

export type RoleId = 'ADMIN' | 'SUPERVISOR' | 'OPERADOR' | 'AUDITOR';

export interface Role {
  id: RoleId;
  name: string;
  description: string;
  /** Mayor nivel = más jerarquía. Un usuario no puede asignar roles de nivel superior al suyo. */
  level: number;
  color: string;
  icon: string;
  permissions: Permission[];
  /** El rol ADMIN siempre conserva todos los permisos. */
  locked: boolean;
  updatedAt: string;
}

export type UserStatus = 'ACTIVE' | 'PENDING' | 'INACTIVE';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface UserPreferences {
  theme: ThemePreference;
  /** Minutos sin actividad antes de cerrar la sesión automáticamente. */
  sessionTimeoutMin: number;
  lowStockAlerts: boolean;
  movementConfirmations: boolean;
}

export interface User {
  id: string;
  username: string;
  email: string;
  fullName: string;
  phone: string;
  position: string;
  area: string;
  warehouseId: string | null;
  roleId: RoleId;
  status: UserStatus;
  avatarUri: string | null;

  passwordHash: string;
  salt: string;
  /** Hashes de las últimas contraseñas para impedir su reutilización. */
  passwordHistory: string[];
  passwordUpdatedAt: string;
  mustChangePassword: boolean;

  securityQuestion: string;
  securityAnswerHash: string;

  failedAttempts: number;
  lockedUntil: string | null;
  biometricKeyHash: string | null;

  preferences: UserPreferences;

  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
  approvedBy: string | null;
  lastLoginAt: string | null;
}

/** Vista pública del usuario (nunca expone hashes ni sales). */
export type SafeUser = Omit<
  User,
  'passwordHash' | 'salt' | 'passwordHistory' | 'securityAnswerHash' | 'biometricKeyHash'
>;

export type LoginMethod = 'password' | 'biometric';

export interface Session {
  /** Identificador corto y público de la sesión (para mostrar y auditar). */
  id: string;
  /** SHA-256 del token. El token real solo vive en SecureStore del dispositivo. */
  tokenHash: string;
  userId: string;
  method: LoginMethod;
  device: string;
  createdAt: string;
  expiresAt: string;
  lastActivityAt: string;
  revokedAt: string | null;
  revokeReason: string | null;
}

export interface RecoveryRequest {
  userId: string;
  codeHash: string;
  expiresAt: string;
  attempts: number;
  /** Token de un solo uso emitido después de verificar identidad. */
  resetTokenHash: string | null;
  createdAt: string;
}

export type AuditCategory = 'AUTH' | 'USERS' | 'ROLES' | 'INVENTORY' | 'PROFILE';

export type AuditAction =
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGIN_BLOCKED'
  | 'LOGOUT'
  | 'SESSION_EXPIRED'
  | 'PASSWORD_CHANGED'
  | 'PASSWORD_RECOVERY_REQUESTED'
  | 'PASSWORD_RECOVERED'
  | 'PASSWORD_RESET_BY_ADMIN'
  | 'BIOMETRIC_ENABLED'
  | 'BIOMETRIC_DISABLED'
  | 'USER_REGISTERED'
  | 'USER_CREATED'
  | 'USER_UPDATED'
  | 'USER_APPROVED'
  | 'USER_REJECTED'
  | 'USER_ACTIVATED'
  | 'USER_DEACTIVATED'
  | 'USER_UNLOCKED'
  | 'USER_ROLE_CHANGED'
  | 'SESSIONS_REVOKED'
  | 'ROLE_PERMISSIONS_UPDATED'
  | 'PROFILE_UPDATED'
  | 'AVATAR_UPDATED'
  | 'PRODUCT_CREATED'
  | 'PRODUCT_UPDATED'
  | 'PRODUCT_DELETED'
  | 'MOVEMENT_CREATED';

export interface AuditEntry {
  id: string;
  at: string;
  category: AuditCategory;
  action: AuditAction;
  actorId: string | null;
  actorName: string;
  targetId: string | null;
  message: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
}

export interface Warehouse {
  id: string;
  name: string;
  code: string;
  address: string;
}

export type ProductUnit = 'und' | 'caja' | 'kg' | 'lt' | 'paq' | 'rollo';

export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  categoryId: string;
  warehouseId: string;
  location: string;
  unit: ProductUnit;
  cost: number;
  price: number;
  stock: number;
  minStock: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
}

export type MovementType = 'IN' | 'OUT' | 'ADJUST';

export interface Movement {
  id: string;
  productId: string;
  type: MovementType;
  /** Para IN/OUT es la cantidad movida; para ADJUST es el stock contado final. */
  quantity: number;
  stockBefore: number;
  stockAfter: number;
  reason: string;
  reference: string;
  note: string;
  userId: string;
  at: string;
}

export interface DatabaseSchema {
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
  roles: Role[];
  users: User[];
  sessions: Session[];
  recoveryRequests: RecoveryRequest[];
  audit: AuditEntry[];
  categories: Category[];
  warehouses: Warehouse[];
  products: Product[];
  movements: Movement[];
}
