import { useState } from 'react';
import { router } from 'expo-router';

import { spacing } from '@/core/theme/tokens';
import { Banner, Button, Card, KeyValue, Screen, Section, TextField, useDialog } from '@/core/ui';
import { useAuth, useCurrentUser } from '@/modules/auth/context/AuthProvider';
import { errorMessage } from '@/modules/auth/services/authErrors';
import { userService, validateProfile } from '@/modules/users/services/userService';

export function EditProfileScreen() {
  const user = useCurrentUser();
  const { role } = useAuth();
  const dialog = useDialog();
  const [form, setForm] = useState({
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    position: user.position,
    area: user.area,
  });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof form) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const save = async () => {
    const input = { ...form, warehouseId: user.warehouseId };
    const errs = validateProfile(input);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    setError(null);
    try {
      await userService.updateProfile(user.id, user.id, input);
      dialog.toast('Perfil actualizado.');
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen footer={<Button title="Guardar cambios" icon="save-outline" onPress={save} loading={saving} />}>
      {error && <Banner tone="danger" message={error} />}
      <Section title="Información personal">
        <Card style={{ gap: spacing.lg }}>
          <TextField label="Nombre completo" required icon="person-outline" value={form.fullName} onChangeText={set('fullName')} error={errors.fullName} autoCapitalize="words" />
          <TextField label="Correo" required icon="mail-outline" value={form.email} onChangeText={set('email')} error={errors.email} keyboardType="email-address" autoCapitalize="none" />
          <TextField label="Teléfono" icon="call-outline" value={form.phone} onChangeText={set('phone')} error={errors.phone} keyboardType="phone-pad" />
          <TextField label="Cargo" required icon="briefcase-outline" value={form.position} onChangeText={set('position')} error={errors.position} />
          <TextField label="Área" icon="business-outline" value={form.area} onChangeText={set('area')} />
        </Card>
      </Section>
      <Section title="Datos administrados por la empresa" footer="Solo un administrador puede modificar tu usuario, rol o almacén asignado.">
        <Card style={{ gap: 2 }}>
          <KeyValue label="Usuario" value={`@${user.username}`} />
          <KeyValue label="Rol" value={role?.name ?? '—'} />
        </Card>
      </Section>
    </Screen>
  );
}
