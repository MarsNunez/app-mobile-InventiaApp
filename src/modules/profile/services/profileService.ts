import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { findUser, nowIso, pushAudit } from '@/core/data/helpers';
import type { UserPreferences } from '@/core/models';
import { hashSecret, verifySecret } from '@/core/security/crypto';
import { db } from '@/core/storage/database';
import { AuthError } from '@/modules/auth/services/authErrors';
import { normalizeAnswer } from '@/modules/auth/services/authService';

export type PhotoSource = 'camera' | 'library';

const AVATAR_DIR = 'avatars';

/**
 * Abre la cámara o la galería y devuelve una URI persistente para la foto.
 * En Android/iOS la imagen se copia al directorio de documentos de la app
 * (la URI temporal del picker se borra al limpiar la caché).
 */
async function pickImage(source: PhotoSource): Promise<string | null> {
  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (Platform.OS !== 'web' && !permission.granted) {
    throw new AuthError(
      'FORBIDDEN',
      source === 'camera'
        ? 'Necesitamos permiso para usar la cámara. Actívalo en los ajustes del dispositivo.'
        : 'Necesitamos permiso para acceder a tus fotos. Actívalo en los ajustes del dispositivo.',
    );
  }

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.6,
    base64: Platform.OS === 'web',
  };
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];

  if (Platform.OS === 'web') {
    return asset.base64 ? `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}` : asset.uri;
  }
  return asset.uri;
}

function persistAvatar(userId: string, tempUri: string): string {
  if (Platform.OS === 'web') return tempUri;
  const dir = new Directory(Paths.document, AVATAR_DIR);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const ext = tempUri.split('.').pop()?.split('?')[0]?.toLowerCase() || 'jpg';
  const dest = new File(dir, `${userId}-${Date.now()}.${ext}`);
  new File(tempUri).copySync(dest);
  return dest.uri;
}

function deleteAvatarFile(uri: string | null) {
  if (!uri || Platform.OS === 'web' || !uri.includes(`/${AVATAR_DIR}/`)) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Si el archivo ya no existe no hay nada que limpiar.
  }
}

export const profileService = {
  async changePhoto(userId: string, source: PhotoSource): Promise<boolean> {
    const picked = await pickImage(source);
    if (!picked) return false;
    const uri = persistAvatar(userId, picked);
    await db.write((draft) => {
      const user = findUser(draft, userId);
      if (!user) throw new AuthError('USER_NOT_FOUND', 'Usuario no encontrado.');
      deleteAvatarFile(user.avatarUri);
      user.avatarUri = uri;
      user.updatedAt = nowIso();
      pushAudit(draft, { category: 'PROFILE', action: 'AVATAR_UPDATED', actor: user, targetId: user.id, message: 'Actualizó su foto de perfil.' });
    });
    return true;
  },

  async removePhoto(userId: string): Promise<void> {
    await db.write((draft) => {
      const user = findUser(draft, userId);
      if (!user) return;
      deleteAvatarFile(user.avatarUri);
      user.avatarUri = null;
      user.updatedAt = nowIso();
      pushAudit(draft, { category: 'PROFILE', action: 'AVATAR_UPDATED', actor: user, targetId: user.id, message: 'Eliminó su foto de perfil.' });
    });
  },

  async updatePreferences(userId: string, patch: Partial<UserPreferences>): Promise<void> {
    await db.write((draft) => {
      const user = findUser(draft, userId);
      if (!user) return;
      user.preferences = { ...user.preferences, ...patch };
      user.updatedAt = nowIso();
    });
  },

  async updateSecurityQuestion(userId: string, password: string, question: string, answer: string): Promise<void> {
    if (answer.trim().length < 3) throw new AuthError('VALIDATION', 'La respuesta debe tener al menos 3 caracteres.');
    await db.write(async (draft) => {
      const user = findUser(draft, userId);
      if (!user) throw new AuthError('USER_NOT_FOUND', 'Usuario no encontrado.');
      if (!(await verifySecret(password, user.salt, user.passwordHash))) {
        throw new AuthError('WRONG_CURRENT_PASSWORD', 'La contraseña no es correcta.');
      }
      user.securityQuestion = question;
      user.securityAnswerHash = await hashSecret(normalizeAnswer(answer), user.salt);
      user.updatedAt = nowIso();
      pushAudit(draft, { category: 'PROFILE', action: 'PROFILE_UPDATED', actor: user, targetId: user.id, message: 'Actualizó su pregunta de seguridad.' });
    });
  },
};
