import { useEffect, useState } from 'react';
import { View } from 'react-native';

import type { ThemePreference, UserPreferences } from '@/core/models';
import { devicePrefs } from '@/core/storage/devicePrefs';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { spacing } from '@/core/theme/tokens';
import { AppText, Card, ChipGroup, Screen, Section, SegmentedControl, SwitchRow, useDialog } from '@/core/ui';
import { useCurrentUser } from '@/modules/auth/context/AuthProvider';
import { AuthError, errorMessage } from '@/modules/auth/services/authErrors';
import { biometricService, type BiometricSupport } from '@/modules/auth/services/biometricService';

import { profileService } from '../services/profileService';

const TIMEOUTS = [5, 15, 30, 60];

export function PreferencesScreen() {
  const user = useCurrentUser();
  const dialog = useDialog();
  const { setPreference } = useAppTheme();
  const prefs = user.preferences;

  const [support, setSupport] = useState<BiometricSupport | null>(null);
  const [bioEnabled, setBioEnabled] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  const [rememberUser, setRememberUser] = useState(true);

  useEffect(() => {
    biometricService.getSupport().then(setSupport);
    biometricService.isEnabledFor(user.id).then(setBioEnabled);
    devicePrefs.get().then((p) => setRememberUser(p.rememberUsername));
  }, [user.id]);

  const update = (patch: Partial<UserPreferences>) => {
    profileService.updatePreferences(user.id, patch).catch((e) => dialog.alert({ title: 'Error', message: errorMessage(e), tone: 'danger' }));
  };

  const changeTheme = (theme: ThemePreference) => {
    setPreference(theme);
    update({ theme });
  };

  const toggleBiometric = async (on: boolean) => {
    setBioBusy(true);
    try {
      if (on) {
        await biometricService.enable(user);
        setBioEnabled(true);
        dialog.toast(`Ingreso con ${support?.label ?? 'biometría'} activado.`);
      } else {
        await biometricService.disable(user.id);
        setBioEnabled(false);
        dialog.toast('Ingreso biométrico desactivado.', 'info');
      }
    } catch (e) {
      if (!(e instanceof AuthError && e.code === 'BIOMETRIC_CANCELLED')) {
        dialog.alert({ title: 'Biometría', message: errorMessage(e), tone: 'warning' });
      }
    } finally {
      setBioBusy(false);
    }
  };

  const bioSubtitle = !support
    ? 'Comprobando el dispositivo…'
    : !support.available
      ? 'No disponible en este dispositivo.'
      : !support.enrolled
        ? 'Registra una huella o rostro en los ajustes del sistema.'
        : `Ingresa con tu ${support.label} sin escribir la contraseña.`;

  return (
    <Screen>
      <Section title="Apariencia">
        <Card style={{ gap: spacing.md }}>
          <AppText variant="bodyStrong">Tema</AppText>
          <SegmentedControl<ThemePreference>
            value={prefs.theme}
            onChange={changeTheme}
            options={[
              { value: 'system', label: 'Sistema', icon: 'phone-portrait-outline' },
              { value: 'light', label: 'Claro', icon: 'sunny-outline' },
              { value: 'dark', label: 'Oscuro', icon: 'moon-outline' },
            ]}
          />
        </Card>
      </Section>

      <Section title="Seguridad" grouped>
        <SwitchRow
          icon={support?.icon ?? 'finger-print'}
          title="Ingreso biométrico"
          subtitle={bioSubtitle}
          value={bioEnabled}
          onChange={toggleBiometric}
          disabled={bioBusy || !support?.available || !support?.enrolled}
        />
        <SwitchRow
          icon="person-circle-outline"
          title="Recordar mi usuario"
          subtitle="Autocompletar el usuario en el inicio de sesión."
          value={rememberUser}
          onChange={(v) => {
            setRememberUser(v);
            devicePrefs.update({ rememberUsername: v, lastUsername: v ? user.username : '' });
          }}
        />
      </Section>

      <Section title="Cierre automático por inactividad" footer="Por seguridad la sesión se cierra si no usas la app durante este tiempo. El token además expira a las 8 horas.">
        <Card>
          <ChipGroup<string>
            value={String(prefs.sessionTimeoutMin)}
            onChange={(v) => update({ sessionTimeoutMin: Number(v) })}
            options={TIMEOUTS.map((t) => ({ value: String(t), label: `${t} min`, icon: 'timer-outline' }))}
            scroll={false}
          />
        </Card>
      </Section>

      <Section title="Inventario" grouped>
        <SwitchRow
          icon="alert-circle-outline"
          title="Alertas de stock bajo"
          subtitle="Mostrar avisos en el panel cuando un producto llegue a su stock mínimo."
          value={prefs.lowStockAlerts}
          onChange={(v) => update({ lowStockAlerts: v })}
        />
        <SwitchRow
          icon="checkmark-done-outline"
          title="Confirmar movimientos"
          subtitle="Pedir confirmación antes de registrar entradas, salidas y ajustes."
          value={prefs.movementConfirmations}
          onChange={(v) => update({ movementConfirmations: v })}
        />
      </Section>

      <View style={{ height: spacing.md }} />
    </Screen>
  );
}
