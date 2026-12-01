import { useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  UserPlus,
  X,
} from "lucide-react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import * as authApi from "../api/auth.api";
import { SESSION_NOTICE_STORAGE_KEY } from "../api/axiosClient";
import { useAuth } from "../context/AuthContext";

const getSafeInternalRedirect = (value: string | null): string | null => {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return null;
  }

  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
};

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [sessionNotice, setSessionNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMotivo, setResetMotivo] = useState("");
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetSuccess, setResetSuccess] = useState("");
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (
    location.state as {
      from?: { pathname?: string; search?: string; hash?: string };
    } | null
  )?.from;
  const redirect = new URLSearchParams(location.search).get("redirect");

  useEffect(() => {
    try {
      const notice = window.sessionStorage.getItem(SESSION_NOTICE_STORAGE_KEY);
      if (notice) {
        setSessionNotice(notice);
        window.sessionStorage.removeItem(SESSION_NOTICE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!isResetModalOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSendingReset) {
        setIsResetModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isResetModalOpen, isSendingReset]);

  const openResetModal = () => {
    setResetEmail(email.trim());
    setResetMotivo("");
    setResetError("");
    setResetSuccess("");
    setIsResetModalOpen(true);
  };

  const closeResetModal = () => {
    if (isSendingReset) return;
    setIsResetModalOpen(false);
  };

  async function submitResetRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResetError("");
    setResetSuccess("");

    if (!resetEmail.trim()) {
      setResetError("Ingresá tu correo institucional para enviar la solicitud.");
      return;
    }

    try {
      setIsSendingReset(true);
      const confirmation = await authApi.requestPasswordReset(
        resetEmail,
        resetMotivo,
      );
      setResetSuccess(confirmation);
      setResetMotivo("");
    } catch (err) {
      setResetError(
        err instanceof Error
          ? err.message
          : "No se pudo enviar la solicitud al administrador.",
      );
    } finally {
      setIsSendingReset(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSessionNotice("");

    if (!email.trim() || !password) {
      setError("Ingresá tu correo institucional y contraseña para continuar.");
      return;
    }

    try {
      setIsSubmitting(true);
      const userData = await authApi.login(email, password);
      login(userData);
      const isAuthor =
        userData.is_author === true || String(userData.role) === "AUTOR";
      const safeRedirect = isAuthor
        ? getSafeInternalRedirect(redirect)
        : null;
      const returnTo = safeRedirect ?? (from?.pathname
        ? `${from.pathname}${from.search || ""}${from.hash || ""}`
        : "/dashboard");
      navigate(returnTo, { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error al conectar con el servidor.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="relative grid min-h-[100dvh] bg-[#f2f7f4] lg:grid-cols-[1.05fr_.95fr]">
      <Link
        to="/"
        className="absolute left-5 top-5 z-20 inline-flex h-11 items-center gap-2 rounded-xl border border-[#cfe4dc] bg-white/95 px-4 text-sm font-semibold text-[#102f2d] shadow-sm backdrop-blur-sm transition hover:bg-white hover:text-[#07584f] focus:outline-none focus:ring-4 focus:ring-[#bce8d8]/70 sm:left-8 sm:top-7"
      >
        <ArrowLeft size={16} />
        Volver al portal
      </Link>

      <section className="relative hidden overflow-hidden bg-[#063b3a] px-[8%] pb-12 pt-24 text-[#f3fffa] lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-32 -top-32 h-[570px] w-[570px] rounded-full border border-[#a8ead5]/20" />
        <div className="absolute -right-12 -top-12 h-[330px] w-[330px] rounded-full border border-[#a8ead5]/25" />
        <div className="absolute bottom-[-260px] left-[-170px] h-[560px] w-[560px] rounded-full border border-[#a8ead5]/15" />

        <div className="relative flex items-center gap-3.5">
          <img
            src="/images/evita_1.jpg"
            alt="Hospital Interdistrital Evita"
            className="h-12 w-12 rounded-xl border border-white/25 object-cover shadow-md"
          />
          <div>
            <p className="text-sm font-bold tracking-[.1em] text-white">
              HOSPITAL INTERDISTRITAL EVITA
            </p>
            <p className="mt-0.5 text-xs uppercase tracking-[.14em] text-[#c7f0df]">
              Revista Científica · HIEF
            </p>
          </div>
        </div>

        <div className="relative max-w-[540px] pb-10">
          <p className="mb-5 flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[.18em] text-[#cdeee0]">
            <span className="h-px w-8 bg-[#9bdcc4]" />
            Acceso institucional
          </p>
          <h1 className="font-editorial text-[clamp(42px,4.8vw,68px)] leading-[1.02] tracking-[-.035em] text-white">
            La evidencia
            <br />
            <i className="font-medium text-[#c0f2df]">mejora la atención.</i>
          </h1>
          <p className="mt-6 max-w-[440px] text-base leading-7 text-[#e0f4eb]">
            Plataforma de investigación y divulgación científica del Hospital
            Interdistrital Evita junto al Instituto Politécnico Formosa.
          </p>
        </div>

        <div className="relative flex items-center justify-between border-t border-[#b3e8d3]/25 pt-5 text-xs text-[#d0f2e3]">
          <span>Producción científica · Formosa</span>
          <img
            src="/images/Escudo%201-1.png"
            alt="Escudo Instituto Politécnico Formosa"
            className="h-9 w-auto object-contain"
          />
        </div>
      </section>

      <section className="relative flex min-h-[100dvh] items-center justify-center px-6 pb-12 pt-20 sm:px-12 lg:py-12">
        <div className="w-full max-w-[420px] page-enter">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <img
              src="/images/evita_1.jpg"
              alt="Hospital Interdistrital Evita"
              className="h-11 w-11 rounded-xl border border-[#cfe4dc] object-cover"
            />
            <div>
              <p className="text-sm font-bold tracking-[.08em] text-[#102f2d]">
                HOSPITAL EVITA
              </p>
              <p className="text-xs uppercase tracking-[.14em] text-[#355d55]">
                Revista HIEF
              </p>
            </div>
          </div>

          <h2 className="font-editorial text-4xl leading-tight tracking-[-.03em] text-[#102f2d]">
            Iniciar sesión
          </h2>
          <p className="mt-2 text-sm text-[#35534d]">
            Ingresá con tu correo institucional y contraseña.
          </p>

          {sessionNotice && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
            >
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-700" />
              <p className="leading-snug font-medium">{sessionNotice}</p>
            </div>
          )}

          <form onSubmit={submit} className="mt-7 space-y-5">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-[#173d3b]">
                Correo institucional
              </span>
              <input
                type="email"
                autoComplete="username"
                required
                disabled={isSubmitting}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="usuario@hief.gob.ar"
                className="h-12 w-full rounded-xl border border-[#b9d8ca] bg-white px-4 text-sm text-[#102f2d] outline-none transition focus:border-[#087d70] focus:ring-4 focus:ring-[#bce8d8]/70"
              />
            </label>

            <div className="block">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="login-password"
                  className="text-sm font-semibold text-[#173d3b]"
                >
                  Contraseña
                </label>
                <button
                  type="button"
                  onClick={openResetModal}
                  disabled={isSubmitting}
                  className="text-xs font-semibold text-[#087d70] transition hover:text-[#07584f] hover:underline focus:outline-none focus:underline disabled:opacity-60"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </div>
              <span className="relative block">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  disabled={isSubmitting}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-12 w-full rounded-xl border border-[#b9d8ca] bg-white px-4 pr-12 text-sm text-[#102f2d] outline-none transition focus:border-[#087d70] focus:ring-4 focus:ring-[#bce8d8]/70"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={isSubmitting}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#355d55] hover:text-[#07584f]"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#087d70] text-sm font-semibold text-white shadow-sm transition hover:bg-[#07584f] focus:outline-none focus:ring-4 focus:ring-[#bce8d8] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting ? "Ingresando..." : "Ingresar al sistema"}
              {!isSubmitting && (
                <ArrowRight
                  size={17}
                  className="transition-transform group-hover:translate-x-1"
                />
              )}
            </button>
          </form>

          <div className="mt-7 rounded-xl border border-[#cfe4dc] bg-white p-4 text-sm text-[#35534d]">
            <p className="font-medium text-[#102f2d]">
              ¿Sos profesional de la salud y querés publicar?
            </p>
            <Link
              to="/registro"
              className="mt-2 inline-flex items-center gap-1.5 font-semibold text-[#087d70] hover:text-[#07584f] hover:underline"
            >
              <UserPlus size={16} />
              Solicitar registro de autor
            </Link>
          </div>
        </div>
      </section>

      {isResetModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#063b3a]/55 p-4 backdrop-blur-[2px]"
          onClick={closeResetModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-password-title"
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[#cfe4dc] bg-[#fcfefd] shadow-[0_24px_65px_rgba(6,59,58,.28)]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#e1eee8] bg-[#f4faf7] px-5 py-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e7f4ee] text-[#087d70]">
                  <KeyRound size={18} />
                </span>
                <div>
                  <h3
                    id="reset-password-title"
                    className="text-base font-bold text-[#102f2d]"
                  >
                    Solicitar restablecimiento de contraseña
                  </h3>
                  <p className="mt-0.5 text-xs text-[#526e68]">
                    Enviaremos un aviso al Administrador para que genere una clave temporal.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeResetModal}
                disabled={isSendingReset}
                aria-label="Cerrar ventana"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#526e68] transition hover:bg-[#e7f4ee] hover:text-[#102f2d]"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={submitResetRequest} className="space-y-4 p-5">
              {resetSuccess ? (
                <div
                  role="status"
                  className="flex items-start gap-3 rounded-xl border border-[#bfe2d5] bg-[#edf8f3] p-4 text-sm text-[#07584f]"
                >
                  <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[#087d70]" />
                  <p className="leading-relaxed font-medium">{resetSuccess}</p>
                </div>
              ) : (
                <>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold text-[#173d3b]">
                      Correo institucional
                    </span>
                    <input
                      type="email"
                      required
                      disabled={isSendingReset}
                      value={resetEmail}
                      onChange={(event) => setResetEmail(event.target.value)}
                      placeholder="usuario@hief.gob.ar"
                      className="h-11 w-full rounded-xl border border-[#b9d8ca] bg-white px-3.5 text-sm text-[#102f2d] outline-none transition focus:border-[#087d70] focus:ring-4 focus:ring-[#bce8d8]/70"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold text-[#173d3b]">
                      Observación adicional (opcional)
                    </span>
                    <textarea
                      rows={2}
                      maxLength={300}
                      disabled={isSendingReset}
                      value={resetMotivo}
                      onChange={(event) => setResetMotivo(event.target.value)}
                      placeholder="Ej.: Bloqueo por intentos o cambio de equipo"
                      className="w-full rounded-xl border border-[#b9d8ca] bg-white px-3.5 py-2.5 text-sm text-[#102f2d] outline-none transition focus:border-[#087d70] focus:ring-4 focus:ring-[#bce8d8]/70"
                    />
                  </label>

                  {resetError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800"
                    >
                      {resetError}
                    </div>
                  )}
                </>
              )}

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeResetModal}
                  disabled={isSendingReset}
                  className="h-10 rounded-xl border border-[#cfe4dc] bg-white px-4 text-sm font-semibold text-[#385f56] transition hover:bg-[#f4faf7] disabled:opacity-60"
                >
                  {resetSuccess ? "Cerrar" : "Cancelar"}
                </button>
                {!resetSuccess && (
                  <button
                    type="submit"
                    disabled={isSendingReset}
                    className="h-10 rounded-xl bg-[#087d70] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#07584f] disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {isSendingReset ? "Enviando..." : "Enviar solicitud al Admin"}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

export { Login };
