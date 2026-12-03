import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Fingerprint,
  Info,
  LockKeyhole,
  Mail,
  MessageSquare,
  UploadCloud,
  User,
  UserPlus,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { register } from '../api/auth.api';
import {
  getConvocatoriasPublicas,
  type Convocatoria,
} from '../api/convocatorias.api';
import {
  getEspecialidades,
  type Especialidad,
} from '../api/especialidades.api';
import { useForm } from '../hooks/useForm';

type RegistrationFormData = {
  username: string;
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  dni: string;
  specialtyId: string;
};

const initialFormData: RegistrationFormData = {
  username: '',
  email: '',
  password: '',
  first_name: '',
  last_name: '',
  dni: '',
  specialtyId: '',
};

const inputClassName =
  'h-11 w-full rounded-xl border border-[#b9d8ca] bg-white px-3.5 text-[13px] text-[#173d3b] outline-none transition placeholder:text-[#7b958c] focus:border-[#087d70] focus:ring-4 focus:ring-[#bce8d8]/70 disabled:cursor-not-allowed disabled:opacity-60';

export const Registro = () => {
  const [searchParams] = useSearchParams();
  const { formulario, handleChange } =
    useForm<RegistrationFormData>(initialFormData);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [credencial, setCredencial] = useState<File | null>(null);
  const [comentarios, setComentarios] = useState('');
  const [especialidades, setEspecialidades] = useState<Especialidad[]>([]);
  const [especialidadesError, setEspecialidadesError] = useState('');
  const [convocatoriasAbiertas, setConvocatoriasAbiertas] = useState<
    Convocatoria[]
  >([]);
  const [selectedConvocatoriaId, setSelectedConvocatoriaId] = useState<string>(
    () => searchParams.get('convocatoriaId') ?? '',
  );

  useEffect(() => {
    let active = true;
    getEspecialidades()
      .then((items) => {
        if (active) setEspecialidades(items);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setEspecialidadesError(
            requestError instanceof Error
              ? requestError.message
              : 'No se pudieron cargar las especialidades.',
          );
        }
      });

    getConvocatoriasPublicas()
      .then((data) => {
        if (active) {
          setConvocatoriasAbiertas(data.abiertas);
        }
      })
      .catch(() => {
        // Optional selector; ignore silently if unavailable
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    if (formulario.password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (formulario.password !== confirmPassword) {
      setError('Las contraseñas no coinciden. Verificá ambos campos.');
      return;
    }
    if (credencial && credencial.size > 5 * 1024 * 1024) {
      setError('La documentación debe pesar 5 MB o menos.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { specialtyId, ...registrationData } = formulario;
      const message = await register(
        {
          ...registrationData,
          ...(specialtyId ? { specialtyId: Number(specialtyId) } : {}),
          ...(selectedConvocatoriaId
            ? { convocatoriaId: Number(selectedConvocatoriaId) }
            : {}),
        },
        { credencial, comentarios },
      );
      setSuccessMessage(message);
      setIsSuccess(true);
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Error al registrar usuario.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-[100dvh] bg-[#f2f7f4] lg:grid-cols-[0.92fr_1.08fr]">
      <section className="relative hidden overflow-hidden bg-[#063b3a] px-[8%] py-10 text-[#f3fffa] lg:sticky lg:top-0 lg:flex lg:h-[100dvh] lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-32 -top-32 h-[540px] w-[540px] rounded-full border border-[#a8ead5]/20" />
        <div className="pointer-events-none absolute -right-12 -top-12 h-[320px] w-[320px] rounded-full border border-[#a8ead5]/25" />
        <div className="pointer-events-none absolute bottom-[-240px] left-[-160px] h-[520px] w-[520px] rounded-full border border-[#a8ead5]/15" />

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

        <div className="relative max-w-[500px]">
          <p className="mb-4 flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[.18em] text-[#cdeee0]">
            <span className="h-px w-8 bg-[#9bdcc4]" />
            Registro de autores
          </p>
          <h1 className="font-editorial text-[clamp(40px,4.2vw,62px)] leading-[1.02] tracking-[-.035em] text-white">
            La ciencia
            <br />
            <i className="font-medium text-[#c0f2df]">
              al servicio de la comunidad.
            </i>
          </h1>
          <p className="mt-5 max-w-[430px] text-[15px] leading-7 text-[#e0f4eb]">
            Sumate a la red de investigadores del Hospital Interdistrital Evita,
            postulá tus manuscritos y compartí evidencia médica en Formosa.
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

      <section className="flex min-h-[100dvh] items-start justify-center px-5 py-7 sm:px-10 sm:py-9 lg:px-12">
        <div className="w-full max-w-[600px] page-enter">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#cfe4dc] bg-white px-3.5 text-xs font-semibold text-[#102f2d] shadow-sm transition hover:bg-[#f4faf7] hover:text-[#07584f]"
            >
              <ArrowLeft size={15} />
              Volver al portal
            </Link>
            <Link
              to="/login"
              className="text-xs font-semibold text-[#087d70] hover:text-[#07584f] hover:underline"
            >
              ¿Ya tenés cuenta? Iniciar sesión
            </Link>
          </div>

          <div className="mb-5 flex items-center gap-3 lg:hidden">
            <img
              src="/images/evita_1.jpg"
              alt="Hospital Interdistrital Evita"
              className="h-10 w-10 rounded-xl border border-[#cfe4dc] object-cover"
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

          <p className="text-[11px] font-semibold uppercase tracking-[.17em] text-[#52766d]">
            Espacio de investigación
          </p>
          <h2 className="font-editorial mt-1.5 text-[32px] leading-tight tracking-[-.03em] text-[#102f2d] sm:text-[36px]">
            Solicitud de acceso
          </h2>
          <p className="mt-1.5 text-sm text-[#35534d]">
            Completá tus datos para postularte como autor invitado en las convocatorias.
          </p>

          {isSuccess ? (
            <div
              className="mt-6 rounded-2xl border border-[#bfe2d5] bg-[#edf8f3] p-6 shadow-sm"
              role="status"
            >
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-[#d7efe5] text-[#087d70]">
                <Check size={22} />
              </div>
              <h3 className="text-base font-bold text-[#102f2d]">
                Solicitud enviada correctamente
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#244f47]">
                {successMessage ||
                  'Tu cuenta quedó pendiente de aprobación. Un administrador revisará tu solicitud antes de que puedas ingresar.'}
              </p>
              <Link
                to="/login"
                className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#087d70] px-5 text-sm font-semibold text-white transition hover:bg-[#07584f] focus:outline-none focus:ring-4 focus:ring-[#bce8d8]/70"
              >
                Ir al inicio de sesión
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#173d3b]">
                    Nombre <span className="text-red-600">*</span>
                  </span>
                  <input
                    required
                    type="text"
                    name="first_name"
                    autoComplete="given-name"
                    disabled={isSubmitting}
                    value={formulario.first_name}
                    onChange={handleChange}
                    className={inputClassName}
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#173d3b]">
                    Apellido <span className="text-red-600">*</span>
                  </span>
                  <input
                    required
                    type="text"
                    name="last_name"
                    autoComplete="family-name"
                    disabled={isSubmitting}
                    value={formulario.last_name}
                    onChange={handleChange}
                    className={inputClassName}
                  />
                </label>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#173d3b]">
                    DNI <span className="text-red-600">*</span>
                  </span>
                  <span className="relative block">
                    <Fingerprint
                      aria-hidden="true"
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64877c]"
                      size={16}
                    />
                    <input
                      required
                      type="text"
                      name="dni"
                      inputMode="numeric"
                      autoComplete="off"
                      disabled={isSubmitting}
                      value={formulario.dni}
                      onChange={handleChange}
                      className={`${inputClassName} pl-10`}
                    />
                  </span>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#173d3b]">
                    Nombre de usuario <span className="text-red-600">*</span>
                  </span>
                  <span className="relative block">
                    <User
                      aria-hidden="true"
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64877c]"
                      size={16}
                    />
                    <input
                      required
                      type="text"
                      name="username"
                      autoComplete="username"
                      disabled={isSubmitting}
                      value={formulario.username}
                      onChange={handleChange}
                      className={`${inputClassName} pl-10`}
                    />
                  </span>
                </label>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#173d3b]">
                  Correo electrónico institucional <span className="text-red-600">*</span>
                </span>
                <span className="relative block">
                  <Mail
                    aria-hidden="true"
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64877c]"
                    size={16}
                  />
                  <input
                    required
                    type="email"
                    name="email"
                    autoComplete="email"
                    disabled={isSubmitting}
                    value={formulario.email}
                    onChange={handleChange}
                    placeholder="usuario@hief.gob.ar"
                    className={`${inputClassName} pl-10`}
                  />
                </span>
              </label>

              <div
                className={`grid gap-3.5 ${
                  convocatoriasAbiertas.length > 0 ? 'sm:grid-cols-2' : ''
                }`}
              >
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#173d3b]">
                    Especialidad (opcional)
                  </span>
                  <select
                    name="specialtyId"
                    value={formulario.specialtyId}
                    onChange={handleChange}
                    disabled={isSubmitting || especialidades.length === 0}
                    className={inputClassName}
                  >
                    <option value="">Seleccione una especialidad</option>
                    {especialidades.map((especialidad) => (
                      <option key={especialidad.id} value={especialidad.id}>
                        {especialidad.name}
                      </option>
                    ))}
                  </select>
                  {especialidadesError && (
                    <span className="mt-1 block text-xs text-red-600" role="alert">
                      {especialidadesError}
                    </span>
                  )}
                </label>

                {convocatoriasAbiertas.length > 0 && (
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-[#173d3b]">
                      Convocatoria de postulación (opcional)
                    </span>
                    <select
                      name="convocatoriaId"
                      disabled={isSubmitting}
                      value={selectedConvocatoriaId}
                      onChange={(event) =>
                        setSelectedConvocatoriaId(event.target.value)
                      }
                      className={inputClassName}
                    >
                      <option value="">Registro general</option>
                      {convocatoriasAbiertas.map((conv) => (
                        <option key={conv.id} value={conv.id}>
                          {conv.title}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#173d3b]">
                    Contraseña <span className="text-red-600">*</span>
                  </span>
                  <span className="relative block">
                    <LockKeyhole
                      aria-hidden="true"
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64877c]"
                      size={16}
                    />
                    <input
                      required
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={72}
                      disabled={isSubmitting}
                      value={formulario.password}
                      onChange={handleChange}
                      placeholder="Mínimo 8 caracteres"
                      className={`${inputClassName} pl-10 pr-10`}
                    />
                    <button
                      type="button"
                      aria-label={
                        showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                      }
                      onClick={() => setShowPassword((prev) => !prev)}
                      disabled={isSubmitting}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#52766d] hover:text-[#07584f]"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </span>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#173d3b]">
                    Confirmar contraseña <span className="text-red-600">*</span>
                  </span>
                  <span className="relative block">
                    <LockKeyhole
                      aria-hidden="true"
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64877c]"
                      size={16}
                    />
                    <input
                      required
                      type={showConfirmPassword ? 'text' : 'password'}
                      name="confirmPassword"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={72}
                      disabled={isSubmitting}
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      placeholder="Repetí tu contraseña"
                      className={`${inputClassName} pl-10 pr-10`}
                    />
                    <button
                      type="button"
                      aria-label={
                        showConfirmPassword
                          ? 'Ocultar confirmación'
                          : 'Mostrar confirmación'
                      }
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      disabled={isSubmitting}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#52766d] hover:text-[#07584f]"
                    >
                      {showConfirmPassword ? (
                        <EyeOff size={16} />
                      ) : (
                        <Eye size={16} />
                      )}
                    </button>
                  </span>
                </label>
              </div>
              {confirmPassword && formulario.password !== confirmPassword && (
                <p className="text-xs font-medium text-rose-700" role="alert">
                  Las contraseñas ingresadas no coinciden.
                </p>
              )}

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#173d3b]">
                  Documentación respaldatoria (opcional)
                </span>
                <span className="relative flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-[#bfe0d4] bg-[#f7fbf9] px-4 py-3.5 transition hover:border-[#087d70] hover:bg-[#edf8f3]">
                  <UploadCloud
                    aria-hidden="true"
                    className="shrink-0 text-[#087d70]"
                    size={22}
                  />
                  <span className="min-w-0 text-xs font-medium text-[#385f56]">
                    {credencial ? (
                      <span className="block truncate font-semibold text-[#07584f]">
                        {credencial.name}
                      </span>
                    ) : (
                      'Subí tu matrícula, diploma o certificado (PDF, JPG o PNG; hasta 5 MB)'
                    )}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    aria-label="Subir documentación respaldatoria"
                    className="sr-only"
                    disabled={isSubmitting}
                    onChange={(event) =>
                      setCredencial(event.target.files?.[0] ?? null)
                    }
                  />
                </span>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#173d3b]">
                  Comentarios adicionales (opcional)
                </span>
                <span className="relative block">
                  <MessageSquare
                    aria-hidden="true"
                    className="absolute left-3.5 top-3 text-[#64877c]"
                    size={16}
                  />
                  <textarea
                    rows={2}
                    maxLength={2000}
                    placeholder="Ej.: Residente de 3er año en el Hospital Evita..."
                    value={comentarios}
                    disabled={isSubmitting}
                    onChange={(event) => setComentarios(event.target.value)}
                    className="w-full rounded-xl border border-[#b9d8ca] bg-white py-2.5 pl-10 pr-3.5 text-[13px] text-[#173d3b] outline-none transition placeholder:text-[#7b958c] focus:border-[#087d70] focus:ring-4 focus:ring-[#bce8d8]/70 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </span>
              </label>

              <div className="flex items-start gap-3 rounded-xl border border-[#cfe4dc] bg-[#e6f5ee] p-3.5">
                <Info
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-[#087366]"
                  size={16}
                />
                <p className="text-xs leading-5 text-[#244f47]">
                  <strong>Proceso de validación:</strong> la solicitud quedará
                  pendiente hasta que un administrador revise tus datos y habilite la
                  cuenta.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#087d70] text-sm font-semibold text-white shadow-sm transition hover:bg-[#07584f] focus:outline-none focus:ring-4 focus:ring-[#bce8d8] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? 'Enviando solicitud…' : 'Enviar solicitud'}
                {!isSubmitting && (
                  <UserPlus
                    size={17}
                    className="transition-transform group-hover:translate-x-1"
                  />
                )}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-[11px] text-[#607c73]">
            © {new Date().getFullYear()} Hospital Interdistrital Evita · Instituto Politécnico Formosa
          </p>
        </div>
      </section>
    </main>
  );
};
