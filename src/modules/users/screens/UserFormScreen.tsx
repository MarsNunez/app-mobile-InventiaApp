import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';

import { COMPANY, SECURITY_QUESTIONS } from '@/core/data/seed';
import type { RoleId } from '@/core/models';
import { generateTemporaryPassword } from '@/core/security/crypto';
import { PERMISSIONS } from '@/core/security/permissions';
import { useDbQuery } from '@/core/storage/useDb';
import { spacing } from '@/core/theme/tokens';
import { AppText, Banner, Button, Card, ChipGroup, LoadingView, Screen, Section, SwitchRow, TextField, useDialog } from '@/core/ui';
import { PasswordStrength } from '@/modules/auth/components/PasswordStrength';
import { RequirePermission } from '@/modules/auth/components/Guards';
import { RolePicker } from '@/modules/auth/components/RolePicker';
import { SecurityQuestionPicker } from '@/modules/auth/components/SecurityQuestionPicker';
import { useAuth } from '@/modules/auth/context/AuthProvider';
import { errorMessage } from '@/modules/auth/services/authErrors';
import { validateRegister } from '@/modules/auth/services/authService';

import { userService, validateProfile } from '../services/userService';

interface FormState {
  fullName: string;
  email: string;
  phone: string;
  position: string;
  area: string;
  warehouseId: string;
  username: string;
  password: string;
  securityQuestion: string;
  securityAnswer: string;
}

const EMPTY: FormState = {
  fullName: '',
  email: '',
  phone: '',
  position: '',
  area: '',
  warehouseId: 'ALL',
  username: '',
  password: '',
  securityQuestion: SECURITY_QUESTIONS[0],
  securityAnswer: '',
};

export function UserFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEdit = !!id;
  return (
    <RequirePermission permission={isEdit ? PERMISSIONS.USERS_EDIT : PERMISSIONS.USERS_CREATE}>
      <UserForm id={id} />
    </RequirePermission>
  );
}

function UserForm({ id }: { id?: string }) {
  const isEdit = !!id;
  const dialog = useDialog();
  const { user: me, role: myRole } = useAuth();
  const data = useDbQuery((d) => ({ roles: d.roles, warehouses: d.warehouses, target: d.users.find((u) => u.id === id) }), [id]);

  const [form, setForm] = useState<FormState>(EMPTY);
  const [roleId, setRoleId] = useState<RoleId>('OPERADOR');
  const [mustChange, setMustChange] = useState(true);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(!isEdit);

  useEffect(() => {
    if (isEdit && data?.target && !loaded) {
      const t = data.target;
      setForm({ ...EMPTY, fullName: t.fullName, email: t.email, phone: t.phone, position: t.position, area: t.area, warehouseId: t.warehouseId ?? 'ALL', username: t.username });
      setLoaded(true);
    }
  }, [isEdit, data, loaded]);

  if (!data || !loaded) return <LoadingView />;

  const set = (key: keyof FormState) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const assignableRoles = data.roles.filter((r) => r.level <= (myRole?.level ?? 0));
  const warehouseOptions = [{ value: 'ALL', label: 'Todos' }, ...data.warehouses.map((w) => ({ value: w.id, label: w.name }))];

  const save = async () => {
    const profile = {
      fullName: form.fullName,
      email: form.email,
      phone: form.phone,
      position: form.position,
      area: form.area,
      warehouseId: form.warehouseId === 'ALL' ? null : form.warehouseId,
    };
    const errs = isEdit
      ? validateProfile(profile)
      : { ...validateProfile(profile), ...validateRegister({ ...profile, ...form, roleId }) };
    setErrors(errs as typeof errors);
    if (Object.keys(errs).length) {
      setSubmitError('Revisa los campos marcados.');
      return;
    }

    setSaving(true);
    setSubmitError(null);
    try {
      if (isEdit) {
        await userService.updateProfile(me!.id, id!, profile);
        dialog.toast('Datos actualizados.');
        router.back();
      } else {
        const created = await userService.create(me!.id, { ...profile, ...form, roleId, warehouseId: profile.warehouseId }, { mustChangePassword: mustChange });
        await dialog.alert({
          title: 'Usuario registrado',
          message: `Entrega estas credenciales a ${created.fullName}.${mustChange ? ' Deberá cambiar la contraseña en su primer ingreso.' : ''}`,
          highlight: `${created.username}\n${form.password}`,
          tone: 'success',
          icon: 'person-add',
        });
        router.replace(`/users/${created.id}`);
      }
    } catch (e) {
      setSubmitError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: isEdit ? 'Editar usuario' : 'Registrar usuario' }} />
      <Screen footer={<Button title={isEdit ? 'Guardar cambios' : 'Registrar usuario'} icon="save-outline" onPress={save} loading={saving} />}>
        {submitError && <Banner tone="danger" message={submitError} />}

        <Section title="Datos personales">
          <Card style={{ gap: spacing.lg }}>
            <TextField label="Nombre completo" required icon="person-outline" value={form.fullName} onChangeText={set('fullName')} error={errors.fullName} autoCapitalize="words" />
            <TextField label="Correo" required icon="mail-outline" value={form.email} onChangeText={set('email')} error={errors.email} keyboardType="email-address" autoCapitalize="none" placeholder={`nombre@${COMPANY.emailDomain}`} />
            <TextField label="Teléfono" icon="call-outline" value={form.phone} onChangeText={set('phone')} error={errors.phone} keyboardType="phone-pad" />
            <TextField label="Cargo" required icon="briefcase-outline" value={form.position} onChangeText={set('position')} error={errors.position} />
            <TextField label="Área" icon="business-outline" value={form.area} onChangeText={set('area')} />
            <View style={{ gap: 6 }}>
              <AppText variant="small" tone="muted" style={{ fontWeight: '600' }}>
                Almacén asignado
              </AppText>
              <ChipGroup value={form.warehouseId} onChange={set('warehouseId')} options={warehouseOptions} scroll={false} />
            </View>
          </Card>
        </Section>

        {!isEdit && (
          <>
            <Section title="Rol y privilegios" footer="El rol define qué módulos y acciones podrá usar. Puedes cambiarlo después.">
              <RolePicker roles={assignableRoles} value={roleId} onChange={setRoleId} />
            </Section>

            <Section title="Credenciales de acceso">
              <Card style={{ gap: spacing.lg }}>
                <TextField
                  label="Nombre de usuario"
                  required
                  icon="at-outline"
                  value={form.username}
                  onChangeText={(t) => set('username')(t.toLowerCase().replace(/\s/g, ''))}
                  error={errors.username}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <TextField label="Contraseña inicial" required icon="lock-closed-outline" password value={form.password} onChangeText={set('password')} error={errors.password} />
                <PasswordStrength password={form.password} username={form.username} />
                <Button title="Generar contraseña segura" icon="sparkles-outline" variant="secondary" onPress={() => set('password')(generateTemporaryPassword())} />
              </Card>
            </Section>

            <Section title="Seguridad">
              <Card padded={false}>
                <SwitchRow icon="key-outline" title="Exigir cambio en el primer ingreso" subtitle="Recomendado: la contraseña inicial se considera temporal." value={mustChange} onChange={setMustChange} />
              </Card>
              <Card style={{ gap: spacing.lg }}>
                <SecurityQuestionPicker value={form.securityQuestion} onChange={set('securityQuestion')} error={errors.securityQuestion} />
                <TextField label="Respuesta de seguridad" required icon="help-circle-outline" value={form.securityAnswer} onChangeText={set('securityAnswer')} error={errors.securityAnswer} hint="Permite al usuario recuperar su acceso sin ayuda del administrador." />
              </Card>
            </Section>
          </>
        )}

        {isEdit && (
          <Banner tone="info" message="El rol, el estado y la contraseña se gestionan desde las acciones del detalle del usuario." />
        )}
      </Screen>
    </>
  );
}
