import { useEffect } from 'react';
import { View } from 'react-native';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppThemeProvider, useAppTheme } from '@/core/theme/ThemeProvider';
import { DialogProvider } from '@/core/ui';
import { AuthProvider, useAuth } from '@/modules/auth/context/AuthProvider';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <DialogProvider>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </DialogProvider>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}

/**
 * Navegación raíz protegida por el estado de sesión:
 *  - sin sesión            → grupo (auth): login, registro, recuperación
 *  - con clave temporal    → cambio de contraseña obligatorio
 *  - con sesión válida     → grupo (app): pestañas y pantallas internas
 */
function RootNavigator() {
  const { status, user, markActivity } = useAuth();
  const { colors, isDark } = useAppTheme();

  useEffect(() => {
    if (status !== 'loading') SplashScreen.hide();
  }, [status]);

  const signedIn = status === 'signedIn';
  const mustChangePassword = !!user?.mustChangePassword;

  return (
    <View
      style={{ flex: 1, backgroundColor: colors.background }}
      onStartShouldSetResponderCapture={() => {
        // Cualquier toque cuenta como actividad para el cierre por inactividad.
        markActivity();
        return false;
      }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={signedIn && !mustChangePassword}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && mustChangePassword}>
          <Stack.Screen name="change-password-required" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </View>
  );
}
