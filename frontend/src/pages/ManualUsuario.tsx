import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  CheckSquare,
  FileSearch,
  FileText,
  FileUp,
  HelpCircle,
  Inbox,
  ShieldCheck,
  Sparkles,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

type RoleGuideKey = 'AUTOR' | 'DDI' | 'COMITE' | 'EDITOR' | 'ADMIN';

interface RoleStep {
  title: string;
  description: string;
}

interface RoleShortcut {
  label: string;
  to: string;
}

interface RoleGuide {
  key: RoleGuideKey;
  label: string;
  badge: string;
  icon: LucideIcon;
  summary: string;
  steps: RoleStep[];
  shortcuts: RoleShortcut[];
}

const roleGuides: RoleGuide[] = [
  {
    key: 'AUTOR',
    label: 'Autor / Personal',
    badge: 'Envío y seguimiento',
    icon: FileText,
    summary:
      'Postulá trabajos científicos en convocatorias abiertas, seguí las devoluciones anónimas del Comité y subí correcciones.',
    steps: [
      {
        title: 'Postulá tu manuscrito (v1)',
        description:
          'Entrá en Mis Artículos, elegí una convocatoria ABIERTA, completá título, resumen, especialidad, coautores (con autoguardado automático) y adjuntá el PDF (máx. 10 MB).',
      },
      {
        title: 'Seguí el estado en tiempo real',
        description:
          'Recibís avisos en la campana de notificaciones cuando DDI deriva tu trabajo, cuando el Comité dicta resultado o cuando se publica.',
      },
      {
        title: 'Enviá correcciones (v2+)',
        description:
          'Si el estado pasa a Revisión menor, leé las observaciones anónimas ("Revisor 1..3") y subí el nuevo PDF corregido sin perder la versión anterior.',
      },
      {
        title: 'Guardá tus favoritos',
        description:
          'Marcá artículos o manuales en la Biblioteca para acceder a ellos directo desde Inicio → Mis guardados.',
      },
    ],
    shortcuts: [
      { label: 'Ir a Mis Artículos', to: '/articulos' },
      { label: 'Abrir Biblioteca', to: '/biblioteca' },
    ],
  },
  {
    key: 'DDI',
    label: 'Docencia e Inv. (DDI)',
    badge: 'Mesa de Entrada',
    icon: Inbox,
    summary:
      'Realizá la evaluación inicial de pertinencia de los trabajos recibidos, consultá el análisis automático de similitud IA y derivá cada expediente al Comité Científico.',
    steps: [
      {
        title: 'Revisá los ingresos pendientes',
        description:
          'En Mesa de Entrada aparecen los manuscritos nuevos en estado PENDIENTE junto a su PDF, metadatos y coautores.',
      },
      {
        title: 'Consultá la asistencia por IA',
        description:
          'Al ingresar un manuscrito (o v2+), el sistema ejecuta un análisis automático de similitud contra el Corpus HIEF y bases científicas abiertas. Si fallara o quedara pendiente, podés presionar "Re-analizar" o abrir Similitud IA.',
      },
      {
        title: 'Rechazo en escritorio (si no aplica)',
        description:
          'Si el trabajo no cumple requisitos básicos, rechazalo indicando el motivo claro para el autor.',
      },
      {
        title: 'Asigná 1 o 3 revisores del Comité',
        description:
          'Seleccioná exactamente 1 o 3 integrantes activos de COMITE. El sistema notifica automáticamente al autor y a los jueces.',
      },
    ],
    shortcuts: [
      { label: 'Abrir Mesa de Entrada', to: '/mesa-entrada' },
      { label: 'Similitud IA', to: '/analisis-similitud' },
    ],
  },
  {
    key: 'COMITE',
    label: 'Comité Científico',
    badge: 'Evaluación por pares',
    icon: CheckSquare,
    summary:
      'Evaluá los manuscritos asignados de forma confidencial, apoyate en el reporte de similitud asistido por IA y emití tu dictamen fundamentado.',
    steps: [
      {
        title: 'Consultá tu bandeja de revisión',
        description:
          'En Panel de Revisión solo ves los manuscritos asignados a tu cuenta (con identidad del autor oculta por doble ciego) y acceso al PDF de cada versión.',
      },
      {
        title: 'Apoyate en el reporte de Similitud IA',
        description:
          'Dentro de cada expediente encontrás la tarjeta de Análisis de similitud con coincidencias literales, similitud léxica (%), citas en bibliografía y enlace a fuentes. También podés hacer comparaciones libres en Similitud IA.',
      },
      {
        title: 'Emití tu dictamen fundamentado',
        description:
          'Elegí Aprobar, Aprobar con correcciones o Rechazar, escribí tus comentarios y agregá observaciones puntuales para el autor.',
      },
      {
        title: 'Verificación de versiones corregidas',
        description:
          'Cuando el autor sube v2+, recibís una notificación y un nuevo análisis IA automático para verificar los ajustes y confirmar la aprobación final.',
      },
    ],
    shortcuts: [
      { label: 'Abrir Panel de Revisión', to: '/revisiones' },
      { label: 'Similitud IA', to: '/analisis-similitud' },
    ],
  },
  {
    key: 'EDITOR',
    label: 'Editor',
    badge: 'Publicación y Portal',
    icon: FileUp,
    summary:
      'Publicá manuscritos aprobados (con control final y respaldo IA), administrá convocatorias, documentos de biblioteca, la Revista Oficial HIEF y estadísticas.',
    steps: [
      {
        title: 'Publicá o retirá artículos',
        description:
          'En Panel del Editor revisá el historial completo (incluyendo el análisis IA), cargá número de edición, DOI o palabras clave y publicá al instante. Retirar exige motivo y contraseña.',
      },
      {
        title: 'Gestioná Convocatorias v2',
        description:
          'Creá múltiples convocatorias simultáneas (Borrador, Programada o Abierta). Editar fechas o finalizar antes de tiempo requiere confirmar contraseña.',
      },
      {
        title: 'Administrá Revista Oficial y Portada',
        description:
          'Subí o editá ediciones completas de la Revista HIEF (PDF hasta 100 MB) y avisos de portada desde Portal y Revista, y manuales/protocolos desde Documentos.',
      },
      {
        title: 'Consultá Estadísticas',
        description:
          'Revisá visitas, descargas por especialidad y tiempos editoriales en la pestaña Estadísticas.',
      },
    ],
    shortcuts: [
      { label: 'Ir al Panel del Editor', to: '/editor' },
      { label: 'Similitud IA', to: '/analisis-similitud' },
      { label: 'Gestionar Convocatorias', to: '/convocatorias' },
      { label: 'Portal y Revista', to: '/gestion-portal' },
      { label: 'Ver Estadísticas', to: '/admin/metricas' },
    ],
  },
  {
    key: 'ADMIN',
    label: 'Administrador',
    badge: 'Gobierno del sistema',
    icon: ShieldCheck,
    summary:
      'Control total sobre cuentas, solicitudes de registro, restablecimientos de clave, especialidades médicas, auditoría inmutable y supervisión editorial/IA.',
    steps: [
      {
        title: 'Aprobá solicitudes y gestioná usuarios',
        description:
          'En Usuarios revisá la credencial adjunta y convocatoria de postulación, consultá la ficha Ver detalles, atendé pedidos de "¿Olvidaste tu contraseña?" o deshabilitá cuentas en tiempo real.',
      },
      {
        title: 'Supervisá el flujo editorial y la asistencia IA',
        description:
          'Tenés acceso completo a Mesa de Entrada, Panel de Revisión, Panel del Editor y Similitud IA para destrabar expedientes o re-ejecutar análisis si hace falta.',
      },
      {
        title: 'Mantené el catálogo de Especialidades',
        description:
          'Creá nuevas especialidades médicas o deshabilitalas de forma lógica sin perder artículos históricos.',
      },
      {
        title: 'Auditá todas las acciones críticas',
        description:
          'En Auditoría filtrá por módulo, fecha o palabra clave para ver el registro inmutable de cada cambio en el sistema.',
      },
    ],
    shortcuts: [
      { label: 'Administrar Usuarios', to: '/admin/usuarios' },
      { label: 'Similitud IA', to: '/analisis-similitud' },
      { label: 'Ver Especialidades', to: '/admin/especialidades' },
      { label: 'Abrir Auditoría', to: '/admin/auditoria' },
      { label: 'Ver Estadísticas', to: '/admin/metricas' },
    ],
  },
];

const aiFeatures = [
  {
    title: 'Análisis automático en cada envío',
    description:
      'Al enviar un manuscrito (v1) o una versión corregida (v2+), el microservicio IA lo analiza en segundo plano y adjunta el reporte directo al expediente.',
  },
  {
    title: 'Fuentes consultadas con privacidad',
    description:
      'Compara contra el Corpus interno del HIEF y bases científicas abiertas (OpenAlex, Crossref y Europe PMC) enviando solo frases clave breves, nunca el PDF completo.',
  },
  {
    title: 'Lectura del reporte y comparación libre',
    description:
      'Distingue coincidencias literales, similitudes léxicas (%), si el fragmento figura citado y páginas exactas. En Similitud IA también podés comparar contra hasta 5 PDFs propios.',
  },
  {
    title: 'Asistencia no vinculante',
    description:
      'La IA es una herramienta de apoyo preliminar para DDI, Comité y Editor: nunca aprueba, rechaza ni emite dictámenes de plagio de forma automática.',
  },
];

const faqs = [
  {
    q: '¿La Inteligencia Artificial decide si un manuscrito se aprueba o rechaza?',
    a: 'No. El análisis de similitud IA es solo un apoyo técnico preliminar para DDI, Comité y Editor. Toda admisión, observación o dictamen es 100% humano y justificado.',
  },
  {
    q: '¿Se envía el PDF completo o datos privados al consultar APIs científicas?',
    a: 'No. Al consultar bases abiertas (OpenAlex, Crossref, Europe PMC) el servicio extrae únicamente frases técnicas breves como búsqueda, sin subir el PDF ni datos identificatorios.',
  },
  {
    q: '¿El autor puede saber quién revisó su manuscrito?',
    a: 'No. Para garantizar objetividad, al autor se le muestran únicamente etiquetas anónimas ("Revisor 1", "Revisor 2", "Revisor 3").',
  },
  {
    q: '¿Qué pasa si subo una versión corregida (v2)?',
    a: 'Se crea una nueva versión inmutable en el historial sin borrar v1, se re-ejecuta el análisis IA y el expediente vuelve al Comité asignado.',
  },
  {
    q: '¿Por qué me pide contraseña al editar una convocatoria o retirar un artículo?',
    a: 'Es una doble verificación de seguridad para proteger acciones de alto impacto y dejar respaldo en la Auditoría.',
  },
  {
    q: '¿Se pueden cargar datos de pacientes o historias clínicas?',
    a: 'No. Por restricción legal, la plataforma es exclusivamente académica y bibliográfica.',
  },
];

export function ManualUsuario() {
  const { user } = useAuth();

  const defaultTab = useMemo<RoleGuideKey>(() => {
    if (!user) return 'AUTOR';
    if (user.role === 'ADMIN') return 'ADMIN';
    if (user.role === 'EDITOR') return 'EDITOR';
    if (user.role === 'DDI') return 'DDI';
    if (user.role === 'COMITE') return 'COMITE';
    return 'AUTOR';
  }, [user]);

  const canSeeAllRoles = user?.role === 'ADMIN' || user?.role === 'EDITOR';

  const visibleGuides = useMemo<RoleGuide[]>(() => {
    if (canSeeAllRoles) return roleGuides;
    return roleGuides.filter(
      (guide) =>
        guide.key === defaultTab ||
        (guide.key === 'AUTOR' && user?.is_author === true),
    );
  }, [canSeeAllRoles, defaultTab, user?.is_author]);

  const [selectedRole, setSelectedRole] = useState<RoleGuideKey>(defaultTab);

  useEffect(() => {
    setSelectedRole(defaultTab);
  }, [defaultTab]);

  const activeGuide =
    visibleGuides.find((item) => item.key === selectedRole) ??
    visibleGuides[0] ??
    roleGuides[0];
  const ActiveIcon = activeGuide.icon;

  return (
    <div className="mx-auto max-w-6xl space-y-7">
      <section className="rounded-2xl bg-[#063b3a] p-6 text-white shadow-sm md:p-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[.15em] text-[#a8e2ce]">
              <HelpCircle size={15} />
              Manual interactivo por perfil
            </p>
            <h2 className="font-editorial mt-2 text-3xl leading-tight text-white md:text-4xl">
              Guía de Uso del Portal HIEF
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#dff5ec]">
              {canSeeAllRoles
                ? 'Elegí cualquier rol para consultar qué tareas realiza y cómo usar cada sección del sistema.'
                : 'Consultá paso a paso las funciones y herramientas habilitadas para tu perfil.'}
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-[#d7f2e6]">
            <Users size={16} />
            Tu perfil actual: {roleGuides.find((r) => r.key === defaultTab)?.label}
          </span>
        </div>
      </section>

      {/* Selector de pestañas por rol (visible si tiene acceso a más de un rol) */}
      {visibleGuides.length > 1 && (
        <div
          role="tablist"
          aria-label="Seleccionar guía por rol"
          className="flex flex-wrap gap-2"
        >
          {visibleGuides.map((guide) => {
            const Icon = guide.icon;
            const isSelected = guide.key === activeGuide.key;
            const isOwnRole = guide.key === defaultTab;
            return (
              <button
                key={guide.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedRole(guide.key)}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                  isSelected
                    ? 'border-[#087d70] bg-[#087d70] text-white shadow-sm'
                    : 'border-[#cfe4dc] bg-white text-[#173d3b] hover:border-[#82c4a9] hover:bg-[#edf6f2]'
                }`}
              >
                <Icon size={17} />
                <span>{guide.label}</span>
                {isOwnRole && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-[#dff3ea] text-[#07584f]'
                    }`}
                  >
                    Tu rol
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Contenido de la guía activa */}
      <section className="rounded-2xl border border-[#d5e6df] bg-white p-6 shadow-sm md:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[#e3eee9] pb-5 md:flex-row md:items-center">
          <div className="flex items-start gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#dff3ea] text-[#087d70]">
              <ActiveIcon size={24} />
            </span>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#087d70]">
                {activeGuide.badge}
              </span>
              <h3 className="font-editorial mt-0.5 text-2xl text-[#102f2d]">
                {activeGuide.label}
              </h3>
              <p className="mt-1 text-sm text-[#35534d]">{activeGuide.summary}</p>
            </div>
          </div>

          {activeGuide.key === defaultTab ||
          user?.role === 'ADMIN' ||
          (activeGuide.key === 'AUTOR' && user?.is_author) ? (
            <div className="flex flex-wrap gap-2">
              {activeGuide.shortcuts.map((shortcut) => (
                <Link
                  key={shortcut.to}
                  to={shortcut.to}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#e7f4ee] px-3.5 py-2 text-sm font-semibold text-[#07584f] transition hover:bg-[#cdece0]"
                >
                  {shortcut.label}
                  <ArrowRight size={15} />
                </Link>
              ))}
            </div>
          ) : null}
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {activeGuide.steps.map((step, index) => (
            <article
              key={step.title}
              className="rounded-2xl border border-[#dcebe5] bg-[#f8fcfa] p-5"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#087d70] text-xs font-bold text-white">
                  {index + 1}
                </span>
                <h4 className="text-base font-bold text-[#102f2d]">
                  {step.title}
                </h4>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-[#35534d]">
                {step.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Sección dedicada: Revisión y asistencia con IA */}
      {(user?.role === 'DDI' ||
        user?.role === 'COMITE' ||
        user?.role === 'EDITOR' ||
        user?.role === 'ADMIN') && (
        <section className="rounded-2xl border border-[#b9e2d2] bg-[#f1faf6] p-6 shadow-sm md:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-[#cfe4dc] pb-5 md:flex-row md:items-center">
            <div className="flex items-start gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#087d70] text-white">
                <Bot size={24} />
              </span>
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#087d70]">
                  <Sparkles size={13} /> Apoyo editorial inteligente
                </span>
                <h3 className="font-editorial mt-0.5 text-2xl text-[#102f2d]">
                  Revisión y Asistencia con Inteligencia Artificial
                </h3>
                <p className="mt-1 max-w-2xl text-sm text-[#35534d]">
                  El sistema integra análisis de similitud textual para asistir la revisión científica sin reemplazar el criterio humano.
                </p>
              </div>
            </div>
            <Link
              to="/analisis-similitud"
              className="inline-flex w-fit shrink-0 items-center gap-2 rounded-xl bg-[#087d70] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#07584f]"
            >
              Abrir Similitud IA <ArrowRight size={15} />
            </Link>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {aiFeatures.map((item, idx) => (
              <article
                key={item.title}
                className="rounded-2xl border border-[#d5e6df] bg-white p-5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#dff3ea] text-xs font-bold text-[#07584f]">
                    {idx + 1}
                  </span>
                  <h4 className="text-base font-bold text-[#102f2d]">
                    {item.title}
                  </h4>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#35534d]">
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Flujo resumido y Preguntas frecuentes */}
      <section className="grid gap-6 lg:grid-cols-[1fr_1.15fr]">
        <div className="rounded-2xl border border-[#d5e6df] bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <BookOpen size={18} className="text-[#087d70]" />
            <h3 className="text-base font-bold text-[#102f2d]">
              Recorrido de un manuscrito
            </h3>
          </div>
          <ol className="mt-4 space-y-3">
            {[
              ['1. Envío (Autor)', 'Sube v1 en una convocatoria abierta → queda PENDIENTE y se dispara el análisis IA automático.'],
              ['2. Mesa de Entrada (DDI)', 'Valida pertinencia con el reporte IA a la vista y asigna 1 o 3 revisores del Comité.'],
              ['3. Revisión (Comité)', 'Evaluación doble ciego apoyada por el reporte IA; votación por mayoría y ronda de correcciones v2+.'],
              ['4. Publicación (Editor)', 'Carga metadatos (edición/DOI) y lo publica en el Portal y la Biblioteca.'],
            ].map(([title, desc]) => (
              <li
                key={title}
                className="flex items-start gap-3 rounded-xl bg-[#f7fbf9] p-3.5"
              >
                <CheckCircle2
                  size={18}
                  className="mt-0.5 shrink-0 text-[#087d70]"
                />
                <div>
                  <p className="text-sm font-bold text-[#102f2d]">{title}</p>
                  <p className="mt-0.5 text-sm text-[#35534d]">{desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="rounded-2xl border border-[#d5e6df] bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <FileSearch size={18} className="text-[#087d70]" />
            <h3 className="text-base font-bold text-[#102f2d]">
              Preguntas frecuentes
            </h3>
          </div>
          <div className="mt-4 divide-y divide-[#e3eee9]">
            {faqs.map((faq) => (
              <div key={faq.q} className="py-3.5 first:pt-0 last:pb-0">
                <p className="text-sm font-bold text-[#102f2d]">{faq.q}</p>
                <p className="mt-1 text-sm leading-relaxed text-[#35534d]">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default ManualUsuario;
