import { useState } from 'react';
import { router } from 'expo-router';

import { spacing } from '@/core/theme/tokens';
import { AppText, Banner, Button, Card, Screen, TextField, useDialog } from '@/core/ui';
import { SecurityQuestionPicker } from '@/modules/auth/components/SecurityQuestionPicker';
import { useCurrentUser } from '@/modules/auth/context/AuthProvider';
import { errorMessage } from '@/modules/auth/services/authErrors';

import { profileService } from '../services/profileService';

export function SecurityQuestionScreen() {
  const user = useCurrentUser();
  const dialog = useDialog();
  const [question, setQuestion] = useState(user.securityQuestion);
  const [answer, setAnswer] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await profileService.updateSecurityQuestion(user.id, password, question, answer);
      dialog.toast('Pregunta de seguridad actualizada.');
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen footer={<Button title="Guardar" icon="save-outline" onPress={save} loading={saving} disabled={!answer.trim() || !password} />}>
      <AppText tone="muted">Se usa en “¿Olvidaste tu contraseña?” para restaurar tu acceso sin ayuda del administrador.</AppText>
      {error && <Banner tone="danger" message={error} />}
      <Card style={{ gap: spacing.lg }}>
        <SecurityQuestionPicker value={question} onChange={setQuestion} />
        <TextField label="Nueva respuesta" icon="key-outline" value={answer} onChangeText={setAnswer} autoCapitalize="none" hint="No distingue mayúsculas ni tildes." />
        <TextField label="Confirma con tu contraseña" icon="lock-closed-outline" password value={password} onChangeText={setPassword} />
      </Card>
    </Screen>
  );
}
