import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { useAppTheme } from '@/core/theme/ThemeProvider';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Banner, Button, Card, Icon, Screen, SegmentedControl, TextField, useDialog } from '@/core/ui';
import { formatTime, maskEmail } from '@/core/utils/format';

import { PasswordStrength } from '../components/PasswordStrength';
import { Stepper } from '../components/Stepper';
import { errorMessage } from '../services/authErrors';
import { AUTH_RULES, authService } from '../services/authService';

type Account = Awaited<ReturnType<typeof authService.findAccount>>;
type Method = 'code' | 'question';

export function ForgotPasswordScreen() {
  const { colors } = useAppTheme();
  const dialog = useDialog();

  const [step, setStep] = useState(0);
  const [identifier, setIdentifier] = useState('');
  const [account, setAccount] = useState<Account | null>(null);
  const [method, setMethod] = useState<Method>('code');
  const [sentCode, setSentCode] = useState<{ code: string; expiresAt: string } | null>(null);
  const [code, setCode] = useState('');
  const [answer, setAnswer] = useState('');
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setLoading(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const findAccount = () =>
    run(async () => {
      if (!identifier.trim()) throw new Error('Ingresa tu usuario o correo.');
      setAccount(await authService.findAccount(identifier));
      setStep(1);
    });

  const sendCode = () =>
    run(async () => {
      const result = await authService.requestRecoveryCode(account!.userId);
      setSentCode(result);
      setCode('');
    });

  const verify = () =>
    run(async () => {
      const token =
        method === 'code'
          ? await authService.verifyRecoveryCode(account!.userId, code)
          : await authService.verifySecurityAnswer(account!.userId, answer);
      setResetToken(token);
      setStep(2);
    });

  const reset = () =>
    run(async () => {
      if (password !== confirm) throw new Error('Las contraseñas no coinciden.');
      await authService.resetPassword(account!.userId, resetToken!, password);
      await dialog.alert({
        title: 'Acceso restaurado',
        message: 'Tu contraseña fue actualizada y tu cuenta desbloqueada. Ya puedes iniciar sesión con la nueva contraseña.',
        tone: 'success',
        buttonText: 'Ir al inicio de sesión',
      });
      router.back();
    });

  return (
    <Screen edges={['bottom']} contentStyle={styles.content}>
      <View style={{ gap: 4 }}>
        <AppText variant="h2">Recuperar acceso</AppText>
        <AppText tone="muted">Verifica tu identidad para crear una nueva contraseña y desbloquear tu cuenta.</AppText>
      </View>

      <Stepper steps={['Cuenta', 'Verificación', 'Nueva clave']} current={step} />

      {error && <Banner tone="danger" message={error} />}

      {step === 0 && (
        <Card style={styles.card}>
          <TextField
            label="Usuario o correo"
            icon="person-outline"
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="ej. operador"
            onSubmitEditing={findAccount}
          />
          <Button title="Buscar cuenta" icon="search" onPress={findAccount} loading={loading} />
        </Card>
      )}

      {step === 1 && account && (
        <>
          <Card style={[styles.card, styles.accountRow]}>
            <Icon name="person-circle" size={36} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong">{account.fullName}</AppText>
              <AppText variant="small" tone="muted">
                {maskEmail(account.email)}
              </AppText>
            </View>
          </Card>

          <SegmentedControl<Method>
            value={method}
            onChange={(m) => {
              setMethod(m);
              setError(null);
            }}
            options={[
              { value: 'code', label: 'Código por correo', icon: 'mail-outline' },
              { value: 'question', label: 'Pregunta secreta', icon: 'help-circle-outline' },
            ]}
          />

          {method === 'code' ? (
            <Card style={styles.card}>
              <AppText variant="small" tone="muted">
                Enviaremos un código de 6 dígitos a {maskEmail(account.email)}. Vence en {AUTH_RULES.RECOVERY_CODE_MINUTES} minutos.
              </AppText>
              <Button
                title={sentCode ? 'Reenviar código' : 'Enviar código'}
                variant={sentCode ? 'outline' : 'primary'}
                icon="paper-plane-outline"
                onPress={sendCode}
                loading={loading && !sentCode}
              />
              {sentCode && (
                <>
                  <View style={[styles.inbox, { backgroundColor: colors.infoSoft, borderColor: colors.info }]}>
                    <View style={styles.inboxHeader}>
                      <Icon name="mail-unread-outline" size={18} color={colors.info} />
                      <AppText variant="caption" style={{ color: colors.info, fontWeight: '700', flex: 1 }}>
                        BANDEJA SIMULADA · {formatTime(new Date().toISOString())}
                      </AppText>
                    </View>
                    <AppText variant="small">
                      Tu código de verificación de Inventia Stock es:
                    </AppText>
                    <AppText variant="h1" selectable style={{ letterSpacing: 8, fontFamily: 'monospace' }}>
                      {sentCode.code}
                    </AppText>
                    <AppText variant="caption" tone="muted">
                      Modo local sin servidor de correo: en la versión en la nube este código llegará a tu email. Vence a las {formatTime(sentCode.expiresAt)}.
                    </AppText>
                  </View>
                  <TextField
                    label="Código de verificación"
                    icon="keypad-outline"
                    value={code}
                    onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
                    keyboardType="number-pad"
                    maxLength={6}
                    placeholder="000000"
                  />
                  <Button title="Verificar código" icon="shield-checkmark-outline" onPress={verify} loading={loading} disabled={code.length !== 6} />
                </>
              )}
            </Card>
          ) : (
            <Card style={styles.card}>
              <AppText variant="label" tone="subtle">
                Tu pregunta de seguridad
              </AppText>
              <AppText variant="bodyStrong">{account.securityQuestion}</AppText>
              <TextField label="Respuesta" icon="key-outline" value={answer} onChangeText={setAnswer} autoCapitalize="none" onSubmitEditing={verify} />
              <Button title="Verificar respuesta" icon="shield-checkmark-outline" onPress={verify} loading={loading} disabled={!answer.trim()} />
            </Card>
          )}

          <Button title="Usar otra cuenta" variant="ghost" onPress={() => { setStep(0); setAccount(null); setSentCode(null); setError(null); }} />
        </>
      )}

      {step === 2 && account && (
        <Card style={styles.card}>
          <Banner tone="success" message="Identidad verificada. Crea una contraseña nueva que no hayas usado antes." />
          <TextField label="Nueva contraseña" icon="lock-closed-outline" password value={password} onChangeText={setPassword} />
          <PasswordStrength password={password} />
          <TextField
            label="Confirmar contraseña"
            icon="lock-closed-outline"
            password
            value={confirm}
            onChangeText={setConfirm}
            error={confirm && confirm !== password ? 'Las contraseñas no coinciden.' : null}
          />
          <Button title="Guardar y restaurar acceso" icon="checkmark-done" onPress={reset} loading={loading} />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: 560, width: '100%', alignSelf: 'center' },
  card: { gap: spacing.md },
  accountRow: { flexDirection: 'row', alignItems: 'center' },
  inbox: { borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
  inboxHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
