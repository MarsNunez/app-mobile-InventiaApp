import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { DEMO_ACCOUNTS, DEMO_SECURITY_ANSWER } from '@/core/data/seed';
import { DEFAULT_ROLES } from '@/core/security/roles';
import { devicePrefs } from '@/core/storage/devicePrefs';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Badge, Banner, Button, Card, Divider, Icon, Screen, TextField } from '@/core/ui';

import { BrandHeader } from '../components/BrandHeader';
import { useAuth } from '../context/AuthProvider';
import { AuthError, errorMessage } from '../services/authErrors';
import { biometricService, type BiometricCredential, type BiometricSupport } from '../services/biometricService';

export function LoginScreen() {
  const { colors } = useAppTheme();
  const { signIn, signInWithBiometric, signOutReason, clearSignOutReason } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [bioLoading, setBioLoading] = useState(false);
  const [error, setError] = useState<{ message: string; locked: boolean } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ identifier?: string; password?: string }>({});
  const [bio, setBio] = useState<{ support: BiometricSupport; credential: BiometricCredential } | null>(null);
  const [showDemo, setShowDemo] = useState(false);
  const passwordRef = useRef<TextInput>(null);

  useEffect(() => {
    devicePrefs.get().then((p) => {
      setRemember(p.rememberUsername);
      if (p.rememberUsername && p.lastUsername) setIdentifier(p.lastUsername);
    });
    (async () => {
      const [support, credential] = await Promise.all([biometricService.getSupport(), biometricService.getCredential()]);
      if (support.available && support.enrolled && credential) setBio({ support, credential });
    })();
  }, []);

  const handleLogin = async () => {
    const errs: typeof fieldErrors = {};
    if (!identifier.trim()) errs.identifier = 'Ingresa tu usuario o correo.';
    if (!password) errs.password = 'Ingresa tu contraseña.';
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;

    setLoading(true);
    setError(null);
    clearSignOutReason();
    try {
      await devicePrefs.update({ rememberUsername: remember });
      await signIn(identifier, password);
    } catch (e) {
      setError({ message: errorMessage(e), locked: e instanceof AuthError && e.code === 'ACCOUNT_LOCKED' });
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

  const handleBiometric = async () => {
    setBioLoading(true);
    setError(null);
    clearSignOutReason();
    try {
      await signInWithBiometric();
    } catch (e) {
      if (!(e instanceof AuthError && e.code === 'BIOMETRIC_CANCELLED')) {
        setError({ message: errorMessage(e), locked: e instanceof AuthError && e.code === 'ACCOUNT_LOCKED' });
      }
    } finally {
      setBioLoading(false);
    }
  };

  const fillDemo = (username: string, pass: string) => {
    setIdentifier(username);
    setPassword(pass);
    setFieldErrors({});
    setError(null);
  };

  return (
    <Screen edges={['top', 'bottom']} contentStyle={styles.content}>
      <BrandHeader />

      {signOutReason && <Banner tone="warning" title="Sesión finalizada" message={signOutReason} />}

      <Card style={{ gap: spacing.lg }}>
        <View style={{ gap: 2 }}>
          <AppText variant="title">Iniciar sesión</AppText>
          <AppText variant="small" tone="muted">
            Ingresa con las credenciales asignadas por tu empresa.
          </AppText>
        </View>

        {error && (
          <Banner
            tone="danger"
            message={error.message}
            action={
              error.locked ? (
                <Pressable onPress={() => router.push('/forgot-password')} style={{ marginTop: 6 }}>
                  <AppText variant="small" tone="primary" style={{ fontWeight: '700' }}>
                    Restablecer mi contraseña →
                  </AppText>
                </Pressable>
              ) : undefined
            }
          />
        )}

        <TextField
          testID="login-identifier"
          label="Usuario o correo"
          icon="person-outline"
          placeholder="ej. operador"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          keyboardType="email-address"
          returnKeyType="next"
          value={identifier}
          onChangeText={(t) => {
            setIdentifier(t);
            setFieldErrors((f) => ({ ...f, identifier: undefined }));
          }}
          onSubmitEditing={() => passwordRef.current?.focus()}
          error={fieldErrors.identifier}
        />
        <TextField
          testID="login-password"
          ref={passwordRef}
          label="Contraseña"
          icon="lock-closed-outline"
          placeholder="••••••••"
          password
          autoComplete="password"
          returnKeyType="go"
          value={password}
          onChangeText={(t) => {
            setPassword(t);
            setFieldErrors((f) => ({ ...f, password: undefined }));
          }}
          onSubmitEditing={handleLogin}
          error={fieldErrors.password}
        />

        <View style={styles.row}>
          <View style={styles.remember}>
            <Switch
              value={remember}
              onValueChange={setRemember}
              trackColor={{ true: colors.primary, false: colors.borderStrong }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Recordar usuario"
            />
            <AppText variant="small">Recordar usuario</AppText>
          </View>
          <Pressable onPress={() => router.push('/forgot-password')} hitSlop={8}>
            <AppText variant="small" tone="primary" style={{ fontWeight: '700' }}>
              ¿Olvidaste tu contraseña?
            </AppText>
          </Pressable>
        </View>

        <Button testID="login-submit" title="Ingresar" icon="log-in-outline" onPress={handleLogin} loading={loading} size="lg" />

        {bio && (
          <Button
            title={`Ingresar con ${bio.support.label} (${bio.credential.fullName.split(' ')[0]})`}
            icon={bio.support.icon}
            variant="secondary"
            onPress={handleBiometric}
            loading={bioLoading}
          />
        )}
      </Card>

      <View style={styles.registerRow}>
        <AppText tone="muted">¿Eres nuevo en la empresa?</AppText>
        <Pressable onPress={() => router.push('/register')} hitSlop={8}>
          <AppText tone="primary" style={{ fontWeight: '700' }}>
            Solicitar acceso
          </AppText>
        </Pressable>
      </View>

      <Card padded={false}>
        <Pressable style={styles.demoHeader} onPress={() => setShowDemo((s) => !s)}>
          <Icon name="flask-outline" size={18} color={colors.primary} />
          <AppText variant="bodyStrong" style={{ flex: 1 }}>
            Cuentas de demostración
          </AppText>
          <Icon name={showDemo ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSubtle} />
        </Pressable>
        {showDemo && (
          <View>
            <AppText variant="caption" tone="muted" style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
              Toca una cuenta para autocompletar. Respuesta de seguridad: "{DEMO_SECURITY_ANSWER}".
            </AppText>
            {DEMO_ACCOUNTS.map((acc) => {
              const role = DEFAULT_ROLES.find((r) => r.id === acc.roleId)!;
              return (
                <View key={acc.username}>
                  <Divider />
                  <Pressable
                    onPress={() => fillDemo(acc.username, acc.password)}
                    style={({ pressed }) => [styles.demoItem, pressed && { backgroundColor: colors.surfaceAlt }]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <AppText variant="small" style={{ fontWeight: '700' }}>
                        {acc.username} · <AppText variant="small" tone="muted">{acc.password}</AppText>
                      </AppText>
                      <AppText variant="caption" tone="subtle">
                        {acc.fullName}
                      </AppText>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <Badge label={role.name} color={role.color} />
                      {acc.status !== 'ACTIVE' && (
                        <Badge label={acc.status === 'PENDING' ? 'Pendiente' : 'Inactivo'} tone={acc.status === 'PENDING' ? 'warning' : 'neutral'} />
                      )}
                    </View>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </Card>

      <View style={styles.footer}>
        <Icon name="shield-checkmark-outline" size={14} color={colors.textSubtle} />
        <AppText variant="caption" tone="subtle" center>
          Modo local · Datos almacenados en el dispositivo · v1.0.0
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: 520, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm },
  remember: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  registerRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' },
  demoHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.lg, borderRadius: radius.lg },
  demoItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
