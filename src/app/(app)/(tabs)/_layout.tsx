import type { ColorValue } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';

import { PERMISSIONS as P } from '@/core/security/permissions';
import { useDbQuery } from '@/core/storage/useDb';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { Icon, type IconName } from '@/core/ui';
import { useAuth } from '@/modules/auth/context/AuthProvider';

function tabIcon(name: IconName, focusedName: IconName) {
  return ({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) => (
    <Icon name={focused ? focusedName : name} size={size} color={color as string} />
  );
}

/** Las pestañas visibles dependen de los privilegios del rol del usuario. */
export default function TabsLayout() {
  const { colors } = useAppTheme();
  const { can, canAny } = useAuth();
  const pending = useDbQuery((d) => d.users.filter((u) => u.status === 'PENDING').length) ?? 0;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSubtle,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarLabelStyle: { fontWeight: '600', fontSize: 11 },
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Protected guard={can(P.DASHBOARD_VIEW)}>
        <Tabs.Screen name="index" options={{ title: 'Inicio', headerTitle: 'Inventia Stock', tabBarIcon: tabIcon('home-outline', 'home') }} />
      </Tabs.Protected>
      <Tabs.Protected guard={can(P.PRODUCTS_VIEW)}>
        <Tabs.Screen name="products" options={{ title: 'Productos', headerTitle: 'Catálogo de productos', tabBarIcon: tabIcon('cube-outline', 'cube') }} />
      </Tabs.Protected>
      <Tabs.Protected guard={can(P.MOVEMENTS_VIEW)}>
        <Tabs.Screen name="movements" options={{ title: 'Movimientos', headerTitle: 'Kardex de movimientos', tabBarIcon: tabIcon('swap-vertical-outline', 'swap-vertical') }} />
      </Tabs.Protected>
      <Tabs.Protected guard={canAny(P.USERS_VIEW, P.ROLES_VIEW, P.AUDIT_VIEW)}>
        <Tabs.Screen
          name="admin"
          options={{
            title: 'Admin',
            headerTitle: 'Administración',
            tabBarIcon: tabIcon('shield-outline', 'shield'),
            tabBarBadge: can(P.USERS_STATUS) && pending > 0 ? pending : undefined,
          }}
        />
      </Tabs.Protected>
      <Tabs.Screen name="profile" options={{ title: 'Perfil', headerTitle: 'Mi perfil', tabBarIcon: tabIcon('person-circle-outline', 'person-circle') }} />
    </Tabs>
  );
}
