import { useState, type FormEvent } from 'react';
import { KeyRound, LogOut, ShieldAlert } from 'lucide-react';
import { changePassword } from '../api/auth.api';
import { useAuth } from '../context/AuthContext';
import { Button } from './ui/Button';
import { InputPassword } from './ui/InputPassword';

interface ForcePasswordChangeModalProps {
  onSignOut: () => Promise<void>;
}

export function ForcePasswordChangeModal({
  onSignOut,
}: ForcePasswordChangeModalProps) {
  const { user, updateUser } = useAuth();
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!user || !user.must_change_password) {
    return null;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    const trimmedCurrent = temporaryPassword.trim();
    if (!trimmedCurrent) {
      setError('Ingresá la contraseña temporal que te compartió el Administrador.');
      return;
    }
    if (newPassword.length < 6) {
      setError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Las contraseñas nuevas no coinciden.');
      return;
    }
    if (newPassword === trimmedCurrent) {
      setError('La nueva contraseña debe ser diferente a la contraseña temporal.');
      return;
    }

    setIsSubmitting(true);
    try {
      await changePassword(trimmedCurrent, newPassword);
      updateUser({ ...user, must_change_password: false });
      setTemporaryPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo actualizar la contraseña. Verificá la clave temporal.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="force-password-title"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#063b3a]/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#cfe4dc] bg-[#fcfefd] shadow-[0_24px_70px_rgba(6,59,58,.35)]">
        <header className="flex items-start gap-3 border-b border-[#e1eee8] bg-[#0d2f2c] px-5 py-4 text-white">
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#134e48] text-[#9ce6cb]">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#9ce6cb]">
              Seguridad de la cuenta
            </p>
            <h2
              id="force-password-title"
              className="font-editorial text-xl leading-snug"
            >
              Cambiá tu contraseña temporal
            </h2>
          </div>
        </header>

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4 p-5">
          <div className="flex items-start gap-2.5 rounded-xl border border-[#bfe2d5] bg-[#edf8f3] p-3 text-xs leading-relaxed text-[#07584f]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#087d70]" />
            <p>
              Ingresaste con una clave temporal generada por el Administrador. Por
              seguridad, definí tu contraseña personal para continuar.
            </p>
          </div>

          <InputPassword
            id="force-temp-password"
            label="Contraseña temporal recibida"
            name="temp_password_once"
            autoComplete="one-time-code"
            value={temporaryPassword}
            onChange={(event) => setTemporaryPassword(event.target.value)}
            disabled={isSubmitting}
            required
          />

          <InputPassword
            id="force-new-password"
            label="Nueva contraseña"
            name="new_password_personal"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            disabled={isSubmitting}
            minLength={6}
            required
          />

          <InputPassword
            id="force-confirm-password"
            label="Confirmar nueva contraseña"
            name="confirm_password_personal"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            disabled={isSubmitting}
            minLength={6}
            required
          />

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2.5 border-t border-[#e1eee8] pt-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => void onSignOut()}
              disabled={isSubmitting}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#cfe4dc] bg-white px-3.5 text-xs font-semibold text-[#385f56] transition hover:bg-[#f4faf7] disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              Cerrar sesión
            </button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              className="w-full sm:w-auto"
            >
              Guardar nueva contraseña
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
