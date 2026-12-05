/**
 * Catálogo de privilegios (permisos) del sistema.
 * Cada pantalla y acción de la app se protege con uno de estos códigos.
 */
export const PERMISSIONS = {
  DASHBOARD_VIEW: 'dashboard.view',

  PRODUCTS_VIEW: 'products.view',
  PRODUCTS_CREATE: 'products.create',
  PRODUCTS_EDIT: 'products.edit',
  PRODUCTS_DELETE: 'products.delete',

  MOVEMENTS_VIEW: 'movements.view',
  MOVEMENTS_CREATE: 'movements.create',
  MOVEMENTS_ADJUST: 'movements.adjust',

  REPORTS_VIEW: 'reports.view',

  USERS_VIEW: 'users.view',
  USERS_CREATE: 'users.create',
  USERS_EDIT: 'users.edit',
  USERS_STATUS: 'users.status',
  USERS_RESET_PASSWORD: 'users.reset_password',

  ROLES_VIEW: 'roles.view',
  ROLES_MANAGE: 'roles.manage',

  AUDIT_VIEW: 'audit.view',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: Permission[] = Object.values(PERMISSIONS);

export interface PermissionInfo {
  code: Permission;
  label: string;
  description: string;
}

export interface PermissionGroup {
  id: string;
  title: string;
  icon: string;
  permissions: PermissionInfo[];
}

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    id: 'general',
    title: 'General',
    icon: 'grid-outline',
    permissions: [
      { code: 'dashboard.view', label: 'Ver panel principal', description: 'Indicadores y accesos rápidos.' },
      { code: 'reports.view', label: 'Ver reportes y valorización', description: 'Costos, valor del inventario y reportes.' },
    ],
  },
  {
    id: 'products',
    title: 'Productos',
    icon: 'cube-outline',
    permissions: [
      { code: 'products.view', label: 'Ver catálogo', description: 'Listar y consultar productos y stock.' },
      { code: 'products.create', label: 'Crear productos', description: 'Registrar nuevos productos.' },
      { code: 'products.edit', label: 'Editar productos', description: 'Modificar datos, precios y ubicación.' },
      { code: 'products.delete', label: 'Eliminar productos', description: 'Dar de baja productos del catálogo.' },
    ],
  },
  {
    id: 'movements',
    title: 'Movimientos',
    icon: 'swap-vertical-outline',
    permissions: [
      { code: 'movements.view', label: 'Ver movimientos', description: 'Historial de entradas y salidas (kardex).' },
      { code: 'movements.create', label: 'Registrar entradas/salidas', description: 'Ingresos por compra y salidas por despacho.' },
      { code: 'movements.adjust', label: 'Ajustes de inventario', description: 'Corregir stock tras un conteo físico.' },
    ],
  },
  {
    id: 'users',
    title: 'Usuarios',
    icon: 'people-outline',
    permissions: [
      { code: 'users.view', label: 'Ver usuarios', description: 'Consultar la lista de usuarios.' },
      { code: 'users.create', label: 'Crear usuarios', description: 'Registrar credenciales para cualquier rol.' },
      { code: 'users.edit', label: 'Editar usuarios y roles', description: 'Modificar datos y asignar roles.' },
      { code: 'users.status', label: 'Aprobar, activar o bloquear', description: 'Aprobar solicitudes, activar, desactivar y desbloquear.' },
      { code: 'users.reset_password', label: 'Restablecer contraseñas', description: 'Generar contraseñas temporales.' },
    ],
  },
  {
    id: 'security',
    title: 'Seguridad',
    icon: 'shield-checkmark-outline',
    permissions: [
      { code: 'roles.view', label: 'Ver roles y privilegios', description: 'Consultar la matriz de permisos.' },
      { code: 'roles.manage', label: 'Administrar privilegios', description: 'Otorgar o quitar permisos a los roles.' },
      { code: 'audit.view', label: 'Ver bitácora de auditoría', description: 'Accesos, cambios y eventos de seguridad.' },
    ],
  },
];

const PERMISSION_INDEX = new Map<Permission, PermissionInfo>(
  PERMISSION_GROUPS.flatMap((g) => g.permissions.map((p) => [p.code, p] as const)),
);

export function getPermissionInfo(code: Permission): PermissionInfo | undefined {
  return PERMISSION_INDEX.get(code);
}
