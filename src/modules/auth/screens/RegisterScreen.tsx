import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { COMPANY, SECURITY_QUESTIONS } from '@/core/data/seed';
import type { RoleId } from '@/core/models';
import { SELF_REGISTER_ROLES } from '@/core/security/roles';
import { useDbQuery } from '@/core/storage/useDb';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { spacing } from '@/core/theme/tokens';
import { AppText, Banner, Button, Card, Icon, Screen, TextField, useDialog } from '@/core/ui';
import * as v from '@/core/utils/validators';

import { PasswordStrength } from '../components/PasswordStrength';
import { RolePicker } from '../components/RolePicker';
import { SecurityQuestionPicker } from '../components/SecurityQuestionPicker';
import { Stepper } from '../components/Stepper';
import { errorMessage } from '../services/authErrors';
import { authService, validateRegister, type RegisterInput } from '../services/authService';

const STEPS = ['Datos', 'Credenciales', 'Rol y seguridad'];

type Form = Omit<RegisterInput, 'roleId'> & { confirmPassword: string };

const INITIAL: Form = {
  fullName: '',
  email: '',
  phone: '',
  position: '',
  area: '',
  username: '',
  password: '',
  confirmPassword: '',
  securityQuestion: SECURITY_QUESTIONS[0],
  securityAnswer: '',
};

export function RegisterScreen() {
  const { colors } = useAppTheme();
  const dialog = useDialog();
  const roles = useDbQuery((d) => d.roles.filter((r) => SELF_REGISTER_ROLES.includes(r.id))) ?? [];

  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(INITIAL);
  const [roleId, setRoleId] = useState<RoleId>('OPERADOR');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof Form | 'terms', string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const set = (key: keyof Form) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const validateStep = (index: number): boolean => {
    const all = validateRegister({ ...form, roleId });
    const fieldsByStep: (keyof Form)[][] = [
      ['fullName', 'email', 'phone', 'position', 'area'],
      ['username', 'password', 'confirmPassword'],
      ['securityQuestion', 'securityAnswer'],
    ];
    const stepErrors: typeof errors = {};
    for (const field of fieldsByStep[index]) {
      const err = all[field as keyof RegisterInput];
      if (err) stepErrors[field] = err;
    }
    if (index === 0) {
      const positionErr = v.required('El cargo')(form.position);
      if (positionErr) stepErrors.position = positionErr;
    }
    if (index === 1 && form.confirmPassword !== form.password) {
      stepErrors.confirmPassword = 'Las contraseñas no coinciden.';
    }
    if (index === 2 && !acceptTerms) stepErrors.terms = 'Debes aceptar la política de uso.';
    setErrors(stepErrors);
    return Object.keys(stepErrors).length === 0;
  };

  const next = () => {
    if (validateStep(step)) setStep((s) => s + 1);
  };

  const submit = async () => {
    if (!validateStep(2)) return;
    setLoading(true);
    setSubmitError(null);
    try {
      await authService.register({ ...form, roleId });
      await dialog.alert({
        title: 'Solicitud enviada',
        message: `Tu cuenta "${form.username.trim().toLowerCase()}" fue registrada y está pendiente de aprobación. Un administrador revisará tu solicitud y te asignará el acceso.`,
        tone: 'success',
        buttonText: 'Volver al inicio de sesión',
      });
      router.back();
    } catch (e) {
      setSubmitError(errorMessage(e));
      const msg = errorMessage(e).toLowerCase();
      if (msg.includes('usuario') || msg.includes('correo')) setStep(msg.includes('correo') ? 0 : 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen
      edges={['bottom']}
      contentStyle={styles.content}
      footer={
        <View style={styles.footerRow}>
          {step > 0 && (
            <Button title="Atrás" variant="outline" icon="arrow-back" onPress={() => setStep((s) => s - 1)} fullWidth={false} style={{ flex: 1 }} />
          )}
          {step < STEPS.length - 1 ? (
            <Button title="Continuar" iconRight="arrow-forward" onPress={next} fullWidth={false} style={{ flex: 2 }} />
          ) : (
            <Button title="Enviar solicitud" icon="paper-plane-outline" onPress={submit} loading={loading} fullWidth={false} style={{ flex: 2 }} />
          )}
        </View>
      }>
      <View style={{ gap: 4 }}>
        <AppText variant="h2">Solicitar acceso</AppText>
        <AppText tone="muted">
          Registra tus credenciales para {COMPANY.appName}. Un administrador aprobará tu cuenta y confirmará tu rol.
        </AppText>
      </View>

      <Stepper steps={STEPS} current={step} />

      {submitError && <Banner tone="danger" message={submitError} />}

      {step === 0 && (
        <Card style={styles.card}>
          <TextField label="Nombre completo" required icon="person-outline" value={form.fullName} onChangeText={set('fullName')} error={errors.fullName} placeholder="Nombres y apellidos" autoCapitalize="words" />
          <TextField label="Correo corporativo" required icon="mail-outline" value={form.email} onChangeText={set('email')} error={errors.email} placeholder={`nombre@${COMPANY.emailDomain}`} keyboardType="email-address" autoCapitalize="none" />
          <TextField label="Teléfono" icon="call-outline" value={form.phone} onChangeText={set('phone')} error={errors.phone} placeholder="999 999 999" keyboardType="phone-pad" />
          <TextField label="Cargo" required icon="briefcase-outline" value={form.position} onChangeText={set('position')} error={errors.position} placeholder="ej. Operador de almacén" />
          <TextField label="Área" icon="business-outline" value={form.area} onChangeText={set('area')} placeholder="ej. Operaciones" />
        </Card>
      )}

      {step === 1 && (
        <Card style={styles.card}>
          <TextField
            label="Nombre de usuario"
            required
            icon="at-outline"
            value={form.username}
            onChangeText={(t) => set('username')(t.toLowerCase().replace(/\s/g, ''))}
            error={errors.username}
            hint="Minúsculas, números, punto o guion bajo (4 a 24 caracteres)."
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TextField label="Contraseña" required icon="lock-closed-outline" password value={form.password} onChangeText={set('password')} error={errors.password} />
          <PasswordStrength password={form.password} username={form.username} />
          <TextField label="Confirmar contraseña" required icon="lock-closed-outline" password value={form.confirmPassword} onChangeText={set('confirmPassword')} error={errors.confirmPassword} />
        </Card>
      )}

      {step === 2 && (
        <>
          <Card style={styles.card}>
            <AppText variant="bodyStrong">Rol solicitado</AppText>
            <AppText variant="small" tone="muted">
              El rol de Administrador solo puede asignarlo otro administrador.
            </AppText>
            <RolePicker roles={roles} value={roleId} onChange={setRoleId} />
          </Card>
          <Card style={styles.card}>
            <SecurityQuestionPicker value={form.securityQuestion} onChange={set('securityQuestion')} error={errors.securityQuestion} />
            <TextField
              label="Respuesta"
              required
              icon="key-outline"
              value={form.securityAnswer}
              onChangeText={set('securityAnswer')}
              error={errors.securityAnswer}
              hint="Se usará para recuperar tu contraseña. No distingue mayúsculas ni tildes."
            />
          </Card>
          <Pressable style={styles.terms} onPress={() => { setAcceptTerms((a) => !a); setErrors((e) => ({ ...e, terms: undefined })); }} accessibilityRole="checkbox" accessibilityState={{ checked: acceptTerms }}>
            <Icon name={acceptTerms ? 'checkbox' : 'square-outline'} size={22} color={errors.terms ? colors.danger : colors.primary} />
            <AppText variant="small" style={{ flex: 1 }}>
              Acepto la política de uso aceptable y de protección de datos de {COMPANY.name}. Entiendo que mis acciones quedarán registradas en la bitácora de auditoría.
            </AppText>
          </Pressable>
          {errors.terms && (
            <AppText variant="caption" tone="danger">
              {errors.terms}
            </AppText>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: 560, width: '100%', alignSelf: 'center' },
  card: { gap: spacing.lg },
  footerRow: { flexDirection: 'row', gap: spacing.sm },
  terms: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
});
