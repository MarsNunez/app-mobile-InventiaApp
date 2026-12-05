import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { Animated, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../theme/tokens';
import { AppText } from './AppText';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';

/**
 * Diálogos y notificaciones multiplataforma (Alert.alert no funciona en web
 * y no respeta el tema de la app). Todas las funciones devuelven promesas.
 */
type Tone = 'info' | 'success' | 'warning' | 'danger';

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  icon?: IconName;
}

interface AlertOptions {
  title: string;
  message?: string;
  tone?: Tone;
  icon?: IconName;
  buttonText?: string;
  /** Texto destacado (p. ej. una contraseña temporal) que se muestra en un recuadro seleccionable. */
  highlight?: string;
}

interface SheetOption<T> {
  label: string;
  value: T;
  icon?: IconName;
  destructive?: boolean;
}

interface SheetOptions<T> {
  title: string;
  message?: string;
  options: SheetOption<T>[];
}

type DialogState =
  | { kind: 'confirm'; opts: ConfirmOptions; resolve: (v: boolean) => void }
  | { kind: 'alert'; opts: AlertOptions; resolve: () => void }
  | { kind: 'sheet'; opts: SheetOptions<unknown>; resolve: (v: unknown) => void };

interface ToastState {
  id: number;
  message: string;
  tone: Tone;
}

interface DialogApi {
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
  alert: (opts: AlertOptions) => Promise<void>;
  sheet: <T>(opts: SheetOptions<T>) => Promise<T | null>;
  toast: (message: string, tone?: Tone) => void;
}

const DialogContext = createContext<DialogApi | null>(null);

export function DialogProvider({ children }: PropsWithChildren) {
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const confirm = useCallback(
    (opts: ConfirmOptions) => new Promise<boolean>((resolve) => setDialog({ kind: 'confirm', opts, resolve })),
    [],
  );
  const alert = useCallback(
    (opts: AlertOptions) => new Promise<void>((resolve) => setDialog({ kind: 'alert', opts, resolve })),
    [],
  );
  const sheet = useCallback(
    <T,>(opts: SheetOptions<T>) =>
      new Promise<T | null>((resolve) =>
        setDialog({ kind: 'sheet', opts: opts as SheetOptions<unknown>, resolve: resolve as (v: unknown) => void }),
      ),
    [],
  );
  const showToast = useCallback((message: string, tone: Tone = 'success') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  const api = useMemo(() => ({ confirm, alert, sheet, toast: showToast }), [confirm, alert, sheet, showToast]);

  const close = (value?: unknown) => {
    if (!dialog) return;
    if (dialog.kind === 'confirm') dialog.resolve(Boolean(value));
    else if (dialog.kind === 'alert') dialog.resolve();
    else dialog.resolve(value ?? null);
    setDialog(null);
  };

  return (
    <DialogContext.Provider value={api}>
      {children}
      <DialogModal dialog={dialog} onClose={close} />
      <Toast toast={toast} onHide={() => setToast(null)} />
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogApi {
  const ctx = use(DialogContext);
  if (!ctx) throw new Error('useDialog debe usarse dentro de <DialogProvider>');
  return ctx;
}

function DialogModal({ dialog, onClose }: { dialog: DialogState | null; onClose: (value?: unknown) => void }) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  if (!dialog) return null;

  const toneColor = (tone: Tone = 'info') =>
    ({ info: colors.primary, success: colors.success, warning: colors.warning, danger: colors.danger })[tone];

  if (dialog.kind === 'sheet') {
    const { title, message, options } = dialog.opts;
    return (
      <Modal transparent animationType="fade" visible onRequestClose={() => onClose(null)}>
        <Pressable style={[styles.backdrop, styles.sheetBackdrop, { backgroundColor: colors.overlay }]} onPress={() => onClose(null)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: insets.bottom + spacing.lg }]}>
            <View style={[styles.grabber, { backgroundColor: colors.borderStrong }]} />
            <AppText variant="title">{title}</AppText>
            {message && <AppText tone="muted">{message}</AppText>}
            <View style={{ gap: spacing.xs, marginTop: spacing.sm }}>
              {options.map((o, i) => (
                <Pressable
                  key={i}
                  onPress={() => onClose(o.value)}
                  style={({ pressed }) => [styles.sheetOption, pressed && { backgroundColor: colors.surfaceAlt }]}>
                  {o.icon && <Icon name={o.icon} size={20} color={o.destructive ? colors.danger : colors.primary} />}
                  <AppText variant="bodyStrong" tone={o.destructive ? 'danger' : 'default'}>
                    {o.label}
                  </AppText>
                </Pressable>
              ))}
            </View>
            <Button title="Cancelar" variant="outline" onPress={() => onClose(null)} />
          </Pressable>
        </Pressable>
      </Modal>
    );
  }

  const isConfirm = dialog.kind === 'confirm';
  const opts = dialog.opts;
  const tone: Tone = isConfirm ? ((opts as ConfirmOptions).destructive ? 'danger' : 'info') : ((opts as AlertOptions).tone ?? 'info');
  const defaultIcon: Record<Tone, IconName> = {
    info: 'help-circle',
    success: 'checkmark-circle',
    warning: 'warning',
    danger: 'alert-circle',
  };
  const icon = opts.icon ?? (isConfirm ? defaultIcon[tone] : defaultIcon[tone]);
  const highlight = !isConfirm ? (opts as AlertOptions).highlight : undefined;

  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => onClose(false)}>
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <View style={[styles.dialog, { backgroundColor: colors.surface }]}>
          <View style={[styles.dialogIcon, { backgroundColor: `${toneColor(tone)}1F` }]}>
            <Icon name={icon} size={28} color={toneColor(tone)} />
          </View>
          <AppText variant="title" center>
            {opts.title}
          </AppText>
          {opts.message && (
            <AppText tone="muted" center>
              {opts.message}
            </AppText>
          )}
          {highlight && (
            <View style={[styles.highlight, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
              <AppText variant="title" selectable style={{ fontFamily: 'monospace', letterSpacing: 1 }}>
                {highlight}
              </AppText>
            </View>
          )}
          <View style={styles.actions}>
            {isConfirm ? (
              <>
                <Button
                  title={(opts as ConfirmOptions).cancelText ?? 'Cancelar'}
                  variant="outline"
                  onPress={() => onClose(false)}
                  style={{ flex: 1 }}
                  fullWidth={false}
                />
                <Button
                  title={(opts as ConfirmOptions).confirmText ?? 'Confirmar'}
                  variant={(opts as ConfirmOptions).destructive ? 'danger' : 'primary'}
                  onPress={() => onClose(true)}
                  style={{ flex: 1 }}
                  fullWidth={false}
                />
              </>
            ) : (
              <Button title={(opts as AlertOptions).buttonText ?? 'Entendido'} onPress={() => onClose()} />
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Toast({ toast, onHide }: { toast: ToastState | null; onHide: () => void }) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!toast) return;
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    const t = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => onHide());
    }, 2600);
    return () => clearTimeout(t);
  }, [toast, opacity, onHide]);

  if (!toast) return null;
  const color = { info: colors.info, success: colors.success, warning: colors.warning, danger: colors.danger }[toast.tone];
  const icon: IconName =
    toast.tone === 'success' ? 'checkmark-circle' : toast.tone === 'danger' ? 'close-circle' : toast.tone === 'warning' ? 'warning' : 'information-circle';

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.toast, { bottom: insets.bottom + 90, opacity, backgroundColor: colors.text }]}
      accessibilityLiveRegion="polite">
      <Icon name={icon} size={18} color={color} />
      <AppText variant="small" style={{ color: colors.background, flex: 1, fontWeight: '600' }}>
        {toast.message}
      </AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  sheetBackdrop: { justifyContent: 'flex-end', padding: 0 },
  dialog: {
    width: '100%',
    maxWidth: 400,
    borderRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.md,
    alignItems: 'center',
  },
  dialogIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  highlight: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  actions: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'stretch', marginTop: spacing.sm },
  sheet: {
    width: '100%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: spacing.sm },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  toast: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
