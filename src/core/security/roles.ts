import type { Role, RoleId } from '../models';
import { ALL_PERMISSIONS, PERMISSIONS as P, type Permission } from './permissions';

/**
 * Matriz de roles por defecto. Se copia a la base local en el primer arranque;
 * luego el administrador puede ajustar los permisos desde "Roles y privilegios".
 */
export const DEFAULT_ROLES: Omit<Role, 'updatedAt'>[] = [
  {
    id: 'ADMIN',
    name: 'Administrador',
    description: 'Control total: usuarios, roles, privilegios, auditoría e inventario.',
    level: 100,
    color: '#7C3AED',
    icon: 'shield-checkmark',
    permissions: [...ALL_PERMISSIONS],
    locked: true,
  },
  {
    id: 'SUPERVISOR',
    name: 'Supervisor de almacén',
    description: 'Gestiona el catálogo, aprueba ajustes y supervisa la operación del almacén.',
    level: 70,
    color: '#2563EB',
    icon: 'briefcase',
    permissions: [
      P.DASHBOARD_VIEW,
      P.REPORTS_VIEW,
      P.PRODUCTS_VIEW,
      P.PRODUCTS_CREATE,
      P.PRODUCTS_EDIT,
      P.MOVEMENTS_VIEW,
      P.MOVEMENTS_CREATE,
      P.MOVEMENTS_ADJUST,
      P.USERS_VIEW,
      P.ROLES_VIEW,
    ],
    locked: false,
  },
  {
    id: 'OPERADOR',
    name: 'Operador de almacén',
    description: 'Registra entradas y salidas de mercadería y consulta el stock.',
    level: 40,
    color: '#059669',
    icon: 'cube',
    permissions: [P.DASHBOARD_VIEW, P.PRODUCTS_VIEW, P.MOVEMENTS_VIEW, P.MOVEMENTS_CREATE],
    locked: false,
  },
  {
    id: 'AUDITOR',
    name: 'Auditor',
    description: 'Acceso de solo lectura a inventario, reportes, usuarios y bitácora.',
    level: 50,
    color: '#D97706',
    icon: 'search',
    permissions: [
      P.DASHBOARD_VIEW,
      P.REPORTS_VIEW,
      P.PRODUCTS_VIEW,
      P.MOVEMENTS_VIEW,
      P.USERS_VIEW,
      P.ROLES_VIEW,
      P.AUDIT_VIEW,
    ],
    locked: false,
  },
];

/** Roles que un usuario puede solicitar al auto-registrarse (Administrador solo lo asigna otro admin). */
export const SELF_REGISTER_ROLES: RoleId[] = ['OPERADOR', 'SUPERVISOR', 'AUDITOR'];

export function roleHasPermission(role: Pick<Role, 'permissions'> | null | undefined, permission: Permission) {
  return !!role && role.permissions.includes(permission);
}
