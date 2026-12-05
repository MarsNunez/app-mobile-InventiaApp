import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState } from 'react-native';

import { findUser, toSafeUser } from '@/core/data/helpers';
import type { Role, SafeUser, Session } from '@/core/models';
import type { Permission } from '@/core/security/permissions';
import { db } from '@/core/storage/database';
import { devicePrefs } from '@/core/storage/devicePrefs';
import { useAppTheme } from '@/core/theme/ThemeProvider';

import { authService } from '../services/authService';
import { biometricService } from '../services/biometricService';

type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

interface AuthContextValue {
  status: AuthStatus;
  user: SafeUser | null;
  role: Role | null;
  session: Session | null;
  permissions: ReadonlySet<Permission>;
  /** Motivo del último cierre de sesión forzado (inactividad, cuenta desactivada…). */
  signOutReason: string | null;
  can: (permission: Permission) => boolean;
  canAny: (...permissions: Permission[]) => boolean;
  signIn: (identifier: string, password: string) => Promise<void>;
  signInWithBiometric: () => Promise<void>;
  signOut: (reason?: string) => Promise<void>;
  markActivity: () => void;
  clearSignOutReason: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const ACTIVITY_PERSIST_MS = 60_000;
const CHECK_INTERVAL_MS = 15_000;

export function AuthProvider({ children }: PropsWithChildren) {
  const { setPreference } = useAppTheme();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<SafeUser | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [signOutReason, setSignOutReason] = useState<string | null>(null);

  const lastActivity = useRef(Date.now());
  const lastPersistedActivity = useRef(0);
  const sessionRef = useRef<Session | null>(null);
  sessionRef.current = session;

  const applyAuth = useCallback(
    async (nextUser: SafeUser, nextSession: Session) => {
      const data = await db.get();
      setUser(nextUser);
      setRole(data.roles.find((r) => r.id === nextUser.roleId) ?? null);
      setSession(nextSession);
      setSignOutReason(null);
      setPreference(nextUser.preferences.theme);
      lastActivity.current = Date.now();
      setStatus('signedIn');
    },
    [setPreference],
  );

  const resetAuth = useCallback((reason: string | null) => {
    setUser(null);
    setRole(null);
    setSession(null);
    setSignOutReason(reason);
    setStatus('signedOut');
  }, []);

  // Restaurar la sesión guardada en SecureStore al abrir la app.
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const restored = await authService.restoreSession();
        if (!mounted) return;
        if (restored) await applyAuth(restored.user, restored.session);
        else resetAuth(null);
      } catch {
        if (mounted) resetAuth(null);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [applyAuth, resetAuth]);

  // Evita que el cierre de sesión se dispare de nuevo mientras está en curso: al revocar la
  // sesión se escribe en la base, eso notifica a `sync`, que vería la sesión revocada y
  // volvería a llamar a signOut en un bucle infinito.
  const signingOut = useRef(false);

  const signOut = useCallback(
    async (reason?: string) => {
      if (signingOut.current) return;
      signingOut.current = true;
      const sessionId = sessionRef.current?.id ?? null;
      try {
        await authService.logout(sessionId, reason ?? 'Cierre de sesión manual', !!reason);
      } catch {
        // Aunque falle la escritura local, la sesión se cierra en la app.
      } finally {
        resetAuth(reason ?? null);
        signingOut.current = false;
      }
    },
    [resetAuth],
  );

  // Mantener usuario/rol sincronizados con la base local y validar la sesión en caliente.
  useEffect(() => {
    if (status !== 'signedIn' || !session) return;
    const sync = () => {
      if (signingOut.current) return;
      const data = db.peek();
      if (!data) return;
      const check = authService.checkSession(data, session.id);
      if (!check.ok) {
        signOut(check.reason);
        return;
      }
      const fresh = findUser(data, session.userId);
      if (!fresh) return;
      const safe = toSafeUser(fresh);
      setUser((prev) => (JSON.stringify(prev) === JSON.stringify(safe) ? prev : safe));
      const freshRole = data.roles.find((r) => r.id === fresh.roleId) ?? null;
      setRole((prev) => (JSON.stringify(prev) === JSON.stringify(freshRole) ? prev : freshRole));
    };
    sync();
    return db.subscribe(sync);
  }, [status, session, signOut]);

  // Cierre automático por inactividad y por expiración del token.
  const timeoutMin = user?.preferences.sessionTimeoutMin ?? 15;
  useEffect(() => {
    if (status !== 'signedIn') return;
    const check = () => {
      const idleMs = Date.now() - lastActivity.current;
      if (idleMs > timeoutMin * 60_000) {
        signOut(`Tu sesión se cerró tras ${timeoutMin} minutos de inactividad.`);
        return;
      }
      const data = db.peek();
      if (data && sessionRef.current) {
        const result = authService.checkSession(data, sessionRef.current.id);
        if (!result.ok) signOut(result.reason);
      }
    };
    const interval = setInterval(check, CHECK_INTERVAL_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [status, timeoutMin, signOut]);

  const markActivity = useCallback(() => {
    lastActivity.current = Date.now();
    const current = sessionRef.current;
    if (current && Date.now() - lastPersistedActivity.current > ACTIVITY_PERSIST_MS) {
      lastPersistedActivity.current = Date.now();
      authService.touchSession(current.id).catch(() => undefined);
    }
  }, []);

  const signIn = useCallback(
    async (identifier: string, password: string) => {
      const result = await authService.login(identifier, password);
      const prefs = await devicePrefs.get();
      await devicePrefs.update({ lastUsername: prefs.rememberUsername ? result.user.username : '' });
      await applyAuth(result.user, result.session);
    },
    [applyAuth],
  );

  const signInWithBiometric = useCallback(async () => {
    const credential = await biometricService.getCredential();
    if (!credential) throw new Error('No hay una cuenta vinculada a la biometría en este dispositivo.');
    await biometricService.authenticate(`Ingresar como ${credential.fullName}`);
    const result = await authService.loginWithBiometricKey(credential.userId, credential.key);
    await applyAuth(result.user, result.session);
  }, [applyAuth]);

  const permissions = useMemo<ReadonlySet<Permission>>(() => new Set(role?.permissions ?? []), [role]);
  const can = useCallback((p: Permission) => permissions.has(p), [permissions]);
  const canAny = useCallback((...ps: Permission[]) => ps.some((p) => permissions.has(p)), [permissions]);
  const clearSignOutReason = useCallback(() => setSignOutReason(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      role,
      session,
      permissions,
      signOutReason,
      can,
      canAny,
      signIn,
      signInWithBiometric,
      signOut,
      markActivity,
      clearSignOutReason,
    }),
    [status, user, role, session, permissions, signOutReason, can, canAny, signIn, signInWithBiometric, signOut, markActivity, clearSignOutReason],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}

/** Usuario autenticado garantizado (para pantallas dentro del grupo protegido). */
export function useCurrentUser(): SafeUser {
  const { user } = useAuth();
  if (!user) throw new Error('No hay un usuario autenticado.');
  return user;
}
