import { useState } from 'react';
import { View } from 'react-native';

import type { SafeUser } from '@/core/models';
import { spacing } from '@/core/theme/tokens';
import { Banner, Button, TextField } from '@/core/ui';

import { errorMessage } from '../services/authErrors';
import { authService } from '../services/authService';
import { evaluatePassword, PASSWORD_HISTORY_SIZE } from '../services/passwordPolicy';
import { PasswordStrength } from './PasswordStrength';

/** Formulario de actualización de contraseña (perfil y cambio obligatorio). */
export function ChangePasswordForm({
  user,
  currentLabel = 'Contraseña actual',
  submitLabel = 'Actualizar contraseña',
  onSuccess,
}: {
  user: SafeUser;
  currentLabel?: string;
  submitLabel?: string;
  onSuccess: () => void;
}) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const errs: typeof errors = {};
    if (!current) errs.current = 'Ingresa tu contraseña actual.';
    if (!evaluatePassword(next, { username: user.username }).valid) errs.next = 'La nueva contraseña no cumple la política.';
    else if (next === current) errs.next = 'La nueva contraseña debe ser distinta de la actual.';
    if (confirm !== next) errs.confirm = 'Las contraseñas no coinciden.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setLoading(true);
    setError(null);
    try {
      await authService.changePassword(user.id, current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      onSuccess();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ gap: spacing.lg }}>
      {error && <Banner tone="danger" message={error} />}
      <TextField label={currentLabel} icon="lock-open-outline" password value={current} onChangeText={setCurrent} error={errors.current} />
      <TextField label="Nueva contraseña" icon="lock-closed-outline" password value={next} onChangeText={setNext} error={errors.next} />
      <PasswordStrength password={next} username={user.username} />
      <TextField label="Confirmar nueva contraseña" icon="lock-closed-outline" password value={confirm} onChangeText={setConfirm} error={errors.confirm} />
      <Banner tone="info" message={`Por seguridad no podrás reutilizar tus últimas ${PASSWORD_HISTORY_SIZE} contraseñas.`} />
      <Button title={submitLabel} icon="save-outline" onPress={submit} loading={loading} />
    </View>
  );
}
