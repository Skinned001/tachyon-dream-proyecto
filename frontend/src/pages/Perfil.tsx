import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Bell,
  Camera,
  CheckCircle2,
  Edit3,
  IdCard,
  Mail,
  PenTool,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { changePassword, updateProfile } from '../api/auth.api';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { InputPassword } from '../components/ui/InputPassword';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/user.types';
import { getProfileImageUrl } from '../utils/profileImage';

type Message = {
  type: 'success' | 'error';
  text: string;
};

const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
const allowedAvatarTypes = ['image/jpeg', 'image/png', 'image/webp'];

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrador',
  EDITOR: 'Editor de Revista',
  COMITE: 'Comité Científico',
  DDI: 'Docencia e Investigación (DDI)',
  STAFF: 'Personal / Investigador',
};

export const Perfil = () => {
  const { user, login } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    first_name: '',
    last_name: '',
    username: '',
  });
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<Message | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [passwordData, setPasswordData] = useState({
    current: '',
    new: '',
    confirm: '',
  });
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<Message | null>(null);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview(null);
      return;
    }

    const previewUrl = URL.createObjectURL(avatarFile);
    setAvatarPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [avatarFile]);

  const startEditing = () => {
    setEditData({
      first_name: user?.first_name ?? '',
      last_name: user?.last_name ?? '',
      username: user?.username ?? '',
    });
    setAvatarFile(null);
    setProfileMessage(null);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    if (isUpdatingProfile) return;
    setAvatarFile(null);
    setProfileMessage(null);
    setIsEditing(false);
  };

  const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;

    if (!allowedAvatarTypes.includes(file.type)) {
      setProfileMessage({
        type: 'error',
        text: 'La imagen debe ser JPG, PNG o WebP.',
      });
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      setProfileMessage({
        type: 'error',
        text: 'La imagen no puede superar los 5 MB.',
      });
      return;
    }

    setProfileMessage(null);
    setAvatarFile(file);
  };

  const handleUpdateProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileMessage(null);

    const firstName = editData.first_name.trim();
    const lastName = editData.last_name.trim();
    const username = editData.username.trim();
    if (!firstName || !lastName || !username) {
      setProfileMessage({
        type: 'error',
        text: 'Nombre, apellido y nombre de usuario son obligatorios.',
      });
      return;
    }

    const formData = new FormData();
    formData.append('first_name', firstName);
    formData.append('last_name', lastName);
    formData.append('username', username);
    if (avatarFile) {
      formData.append('avatar', avatarFile);
    }

    setIsUpdatingProfile(true);
    try {
      const updatedUser = await updateProfile(formData);
      login(updatedUser);
      setAvatarFile(null);
      setIsEditing(false);
      setProfileMessage({
        type: 'success',
        text: 'Perfil actualizado correctamente.',
      });
    } catch (error: unknown) {
      setProfileMessage({
        type: 'error',
        text:
          error instanceof Error ? error.message : 'Error al actualizar perfil.',
      });
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handleChangePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordMessage(null);

    if (passwordData.new !== passwordData.confirm) {
      setPasswordMessage({
        type: 'error',
        text: 'Las contraseñas nuevas no coinciden.',
      });
      return;
    }
    if (passwordData.new.length < 6) {
      setPasswordMessage({
        type: 'error',
        text: 'La nueva contraseña debe tener al menos 6 caracteres.',
      });
      return;
    }

    setIsChangingPassword(true);
    try {
      await changePassword(passwordData.current, passwordData.new);
      setPasswordData({ current: '', new: '', confirm: '' });
      setPasswordMessage({
        type: 'success',
        text: 'Contraseña actualizada correctamente.',
      });
    } catch (error: unknown) {
      setPasswordMessage({
        type: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'Error al cambiar la contraseña.',
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const imageUrl = useMemo(
    () =>
      getProfileImageUrl(
        user?.profile_image,
        user?.profile_image ? Date.now() : undefined,
      ),
    [user?.profile_image],
  );
  const previewUrl = avatarPreview || imageUrl;
  const fullName = user
    ? `${user.first_name} ${user.last_name}`.trim()
    : 'Usuario';
  const initials = `${user?.first_name?.charAt(0) ?? ''}${user?.last_name?.charAt(0) ?? ''}`;
  const roleLabel = user?.role ? ROLE_LABELS[user.role] : 'Usuario';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[.17em] text-[#52766d]">
            Cuenta institucional
          </p>
          <h2 className="font-editorial mt-1.5 text-[30px] leading-tight tracking-[-.03em] text-[#173d3b] sm:text-[34px]">
            Mi Perfil
          </h2>
          <p className="mt-1 text-sm text-[#526e68]">
            Consultá tus datos institucionales y administrá la seguridad de tu cuenta.
          </p>
        </div>
        {!isEditing && (
          <Button
            type="button"
            onClick={startEditing}
            variant="primary"
            className="w-full gap-2 sm:w-auto"
          >
            <Edit3 className="h-4 w-4" />
            Editar perfil
          </Button>
        )}
      </header>

      {profileMessage && !isEditing && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
            profileMessage.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-[#bfe2d5] bg-[#edf8f3] text-[#07584f]'
          }`}
          role={profileMessage.type === 'error' ? 'alert' : 'status'}
        >
          {profileMessage.type === 'success' && (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#087d70]" />
          )}
          <span>{profileMessage.text}</span>
        </div>
      )}

      {isEditing ? (
        <section className="overflow-hidden rounded-2xl border border-[#cfe4dc] bg-[#fcfefd] shadow-[0_8px_30px_rgba(23,61,59,.06)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e1eee8] bg-[#f4faf7] px-5 py-4 sm:px-6">
            <div>
              <h3 className="text-base font-bold text-[#173d3b]">
                Editar datos personales
              </h3>
              <p className="mt-0.5 text-xs text-[#526e68]">
                Actualizá tu nombre visible, usuario o fotografía de perfil.
              </p>
            </div>
            <button
              type="button"
              onClick={cancelEditing}
              disabled={isUpdatingProfile}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#385f56] transition-colors hover:bg-[#e7f4ee] hover:text-[#07584f] disabled:opacity-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Volver al perfil
            </button>
          </div>

          <form
            onSubmit={handleUpdateProfile}
            className="space-y-5 p-5 sm:p-6"
          >
            <div className="flex flex-col items-start gap-4 rounded-xl border border-[#dcebe4] bg-[#f4faf7] p-4 sm:flex-row sm:items-center">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#bfe2d5] bg-[#087d70] text-xl font-bold text-white shadow-sm">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Vista previa de la foto de perfil"
                    className="h-full w-full object-cover"
                  />
                ) : initials ? (
                  initials
                ) : (
                  <UserRound className="h-9 w-9" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  ref={fileInputRef}
                  className="hidden"
                  onChange={handleAvatarChange}
                  disabled={isUpdatingProfile}
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUpdatingProfile}
                  className="gap-2"
                >
                  <Camera className="h-4 w-4" />
                  Cambiar fotografía
                </Button>
                <p className="mt-1.5 text-xs text-[#526e68]">
                  Formatos admitidos: JPG, PNG o WebP. Tamaño máximo: 5 MB.
                </p>
                {avatarFile && (
                  <p className="mt-1 max-w-sm truncate text-xs font-medium text-[#087d70]">
                    Archivo seleccionado: {avatarFile.name}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Nombre"
                name="first_name"
                autoComplete="given-name"
                value={editData.first_name}
                onChange={(event) =>
                  setEditData((current) => ({
                    ...current,
                    first_name: event.target.value,
                  }))
                }
                disabled={isUpdatingProfile}
                required
              />
              <Input
                label="Apellido"
                name="last_name"
                autoComplete="family-name"
                value={editData.last_name}
                onChange={(event) =>
                  setEditData((current) => ({
                    ...current,
                    last_name: event.target.value,
                  }))
                }
                disabled={isUpdatingProfile}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Nombre de usuario"
                name="username"
                autoComplete="username"
                value={editData.username}
                onChange={(event) =>
                  setEditData((current) => ({
                    ...current,
                    username: event.target.value,
                  }))
                }
                disabled={isUpdatingProfile}
                required
              />
              <Input
                label="Correo electrónico (no editable)"
                value={user?.email ?? ''}
                disabled
                className="bg-[#f4faf7] text-[#526e68]"
              />
            </div>

            {profileMessage && (
              <p
                className={`rounded-xl border px-4 py-3 text-sm font-medium ${
                  profileMessage.type === 'error'
                    ? 'border-red-200 bg-red-50 text-red-700'
                    : 'border-[#bfe2d5] bg-[#edf8f3] text-[#07584f]'
                }`}
                role={profileMessage.type === 'error' ? 'alert' : 'status'}
              >
                {profileMessage.text}
              </p>
            )}

            <div className="flex flex-col-reverse gap-2.5 border-t border-[#e1eee8] pt-4 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="ghost"
                onClick={cancelEditing}
                disabled={isUpdatingProfile}
                className="w-full sm:w-auto"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={isUpdatingProfile}
                className="w-full sm:w-auto"
              >
                Guardar cambios
              </Button>
            </div>
          </form>
        </section>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-[#cfe4dc] bg-[#fcfefd] shadow-[0_8px_30px_rgba(23,61,59,.06)]">
          <div className="h-24 bg-gradient-to-r from-[#0d2f2c] via-[#13443f] to-[#087d70] sm:h-28" />

          <div className="px-5 pb-6 sm:px-7">
            <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-end">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt="Foto de perfil"
                    crossOrigin="anonymous"
                    className="h-24 w-24 rounded-2xl border-4 border-[#fcfefd] bg-[#edf8f3] object-cover shadow-md sm:h-28 sm:w-28"
                  />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-2xl border-4 border-[#fcfefd] bg-[#087d70] text-2xl font-bold text-white shadow-md sm:h-28 sm:w-28 sm:text-3xl">
                    {initials || <UserRound className="h-11 w-11" />}
                  </div>
                )}

                <div className="pb-0.5">
                  <h3 className="font-editorial text-2xl leading-tight text-[#173d3b] sm:text-[26px]">
                    {fullName}
                  </h3>
                  <p className="mt-0.5 text-sm font-medium text-[#526e68]">
                    @{user?.username}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#bfe2d5] bg-[#e7f4ee] px-3 py-1 text-xs font-semibold text-[#07584f]">
                  <BadgeCheck className="h-3.5 w-3.5 text-[#087d70]" />
                  {roleLabel}
                </span>
                {user?.is_author && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d6e7e0] bg-[#f4faf7] px-3 py-1 text-xs font-semibold text-[#2e5b52]">
                    <PenTool className="h-3.5 w-3.5 text-[#087d70]" />
                    Autor habilitado
                  </span>
                )}
              </div>
            </div>

            <dl className="mt-6 grid grid-cols-1 gap-3 border-t border-[#e1eee8] pt-5 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl border border-[#e1eee8] bg-[#f7fbf9] p-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e7f4ee] text-[#087d70]">
                  <Mail className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-[.08em] text-[#5c7a73]">
                    Correo electrónico
                  </dt>
                  <dd className="mt-0.5 break-all text-sm font-medium text-[#173d3b]">
                    {user?.email ?? 'No disponible'}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-[#e1eee8] bg-[#f7fbf9] p-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e7f4ee] text-[#087d70]">
                  <UserRound className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-[.08em] text-[#5c7a73]">
                    Estado de la cuenta
                  </dt>
                  <dd className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-[#173d3b]">
                    <span className="h-2 w-2 rounded-full bg-[#087d70]" />
                    {user?.active === false ? 'Inactiva' : 'Activa y verificada'}
                  </dd>
                </div>
              </div>

              {user?.dni && (
                <div className="flex items-start gap-3 rounded-xl border border-[#e1eee8] bg-[#f7fbf9] p-3.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e7f4ee] text-[#087d70]">
                    <IdCard className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-[11px] font-semibold uppercase tracking-[.08em] text-[#5c7a73]">
                      Documento (DNI)
                    </dt>
                    <dd className="mt-0.5 text-sm font-medium text-[#173d3b]">
                      {user.dni}
                    </dd>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-3 rounded-xl border border-[#e1eee8] bg-[#f7fbf9] p-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e7f4ee] text-[#087d70]">
                  <Bell className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-[.08em] text-[#5c7a73]">
                    Avisos de convocatorias
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-[#173d3b]">
                    {user?.recibirNotificaciones === false
                      ? 'Silenciados'
                      : 'Activados'}
                  </dd>
                </div>
              </div>
            </dl>
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-[#cfe4dc] bg-[#fcfefd] shadow-[0_8px_30px_rgba(23,61,59,.06)]">
        <div className="flex items-start gap-3 border-b border-[#e1eee8] bg-[#f4faf7] px-5 py-4 sm:px-6">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e7f4ee] text-[#087d70]">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-base font-bold text-[#173d3b]">
              Seguridad y contraseña
            </h3>
            <p className="mt-0.5 text-xs text-[#526e68]">
              Actualizá tu contraseña periódicamente para proteger tu acceso institucional.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleChangePassword}
          className="space-y-5 p-5 sm:p-6"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <InputPassword
              label="Contraseña actual"
              name="current_password_manual"
              autoComplete="off"
              value={passwordData.current}
              onChange={(event) =>
                setPasswordData((current) => ({
                  ...current,
                  current: event.target.value,
                }))
              }
              disabled={isChangingPassword}
              required
            />
            <InputPassword
              label="Nueva contraseña"
              name="new"
              autoComplete="new-password"
              value={passwordData.new}
              onChange={(event) =>
                setPasswordData((current) => ({
                  ...current,
                  new: event.target.value,
                }))
              }
              disabled={isChangingPassword}
              minLength={6}
              required
            />
            <InputPassword
              label="Confirmar contraseña"
              name="confirm"
              autoComplete="new-password"
              value={passwordData.confirm}
              onChange={(event) =>
                setPasswordData((current) => ({
                  ...current,
                  confirm: event.target.value,
                }))
              }
              disabled={isChangingPassword}
              minLength={6}
              required
            />
          </div>

          {passwordMessage && (
            <div
              className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
                passwordMessage.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : 'border-[#bfe2d5] bg-[#edf8f3] text-[#07584f]'
              }`}
              role={passwordMessage.type === 'error' ? 'alert' : 'status'}
            >
              {passwordMessage.type === 'success' && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#087d70]" />
              )}
              <span>{passwordMessage.text}</span>
            </div>
          )}

          <div className="flex justify-end border-t border-[#e1eee8] pt-4">
            <Button
              type="submit"
              variant="primary"
              isLoading={isChangingPassword}
              className="w-full sm:w-auto"
            >
              Actualizar contraseña
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
};
