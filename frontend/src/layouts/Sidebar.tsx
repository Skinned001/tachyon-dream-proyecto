import {
  Activity,
  BarChart3,
  BookOpen,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileSearch,
  FileText,
  FileUp,
  FolderOpen,
  Globe,
  HelpCircle,
  Inbox,
  LogOut,
  Megaphone,
  Menu,
  Newspaper,
  ShieldCheck,
  Stethoscope,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/user.types';

type SidebarLink = {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  allowedRoles?: UserRole[];
  requireAuthor?: boolean;
};

type SidebarSection = {
  title: string;
  links: SidebarLink[];
};

type SidebarProps = {
  onSignOut: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
};

const sections: SidebarSection[] = [
  {
    title: 'General',
    links: [
      { to: '/dashboard', label: 'Inicio', icon: Activity, end: true },
      { to: '/biblioteca', label: 'Biblioteca', icon: BookOpen },
      { to: '/ayuda', label: 'Guía de Uso', icon: HelpCircle },
    ],
  },
  {
    title: 'Flujo Editorial',
    links: [
      {
        to: '/articulos',
        label: 'Mis Artículos',
        icon: FileText,
        requireAuthor: true,
      },
      {
        to: '/mesa-entrada',
        label: 'Mesa de Entrada',
        icon: Inbox,
        allowedRoles: ['DDI', 'ADMIN'],
      },
      {
        to: '/revisiones',
        label: 'Panel de Revisión',
        icon: CheckSquare,
        allowedRoles: ['COMITE', 'ADMIN'],
      },
      {
        to: '/editor',
        label: 'Panel del Editor',
        icon: FileUp,
        allowedRoles: ['EDITOR', 'ADMIN'],
      },
      {
        to: '/analisis-similitud',
        label: 'Similitud IA',
        icon: FileSearch,
        allowedRoles: ['DDI', 'COMITE', 'EDITOR', 'ADMIN'],
      },
    ],
  },
  {
    title: 'Gestión',
    links: [
      {
        to: '/convocatorias',
        label: 'Convocatorias',
        icon: Megaphone,
        allowedRoles: ['ADMIN', 'EDITOR'],
      },
      {
        to: '/recursos-biblioteca',
        label: 'Documentos',
        icon: FolderOpen,
        allowedRoles: ['ADMIN', 'EDITOR'],
      },
      {
        to: '/gestion-portal',
        label: 'Portal y Revista',
        icon: Newspaper,
        allowedRoles: ['ADMIN', 'EDITOR'],
      },
    ],
  },
  {
    title: 'Administración',
    links: [
      {
        to: '/admin/usuarios',
        label: 'Usuarios',
        icon: Users,
        allowedRoles: ['ADMIN'],
      },
      {
        to: '/admin/especialidades',
        label: 'Especialidades',
        icon: Stethoscope,
        allowedRoles: ['ADMIN'],
      },
      {
        to: '/admin/metricas',
        label: 'Estadísticas',
        icon: BarChart3,
        allowedRoles: ['ADMIN', 'EDITOR'],
      },
      {
        to: '/admin/auditoria',
        label: 'Auditoría',
        icon: ShieldCheck,
        allowedRoles: ['ADMIN'],
      },
    ],
  },
];

const isRouteInSection = (pathname: string, section: SidebarSection): boolean =>
  section.links.some(({ to }) => {
    if (to === '/articulos' && pathname.startsWith('/mis-articulos')) {
      return true;
    }
    return pathname === to || pathname.startsWith(`${to}/`);
  });

const getSidebarStorageKey = (userId?: number): string | null =>
  typeof userId === 'number' && Number.isInteger(userId) && userId > 0
    ? `hief:sidebar-sections:${userId}`
    : null;

const readSavedSections = (storageKey: string | null): string[] | null => {
  if (!storageKey || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return null;
  }
};

export function Sidebar({
  onSignOut,
  collapsed,
  onToggleCollapsed,
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();
  const { pathname } = useLocation();
  const storageKey = getSidebarStorageKey(user?.id);
  const [openSections, setOpenSections] = useState<string[]>(['General']);
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);

  const canSeeLink = ({ allowedRoles, requireAuthor }: SidebarLink): boolean => {
    if (!allowedRoles && !requireAuthor) return true;
    if (!user) return false;
    if (allowedRoles && allowedRoles.includes(user.role)) return true;
    if (requireAuthor && (user.is_author || user.role === 'ADMIN')) return true;
    return false;
  };

  const visibleSections = useMemo(
    () =>
      sections
        .map((section) => ({
          ...section,
          links: section.links.filter(canSeeLink),
        }))
        .filter((section) => section.links.length > 0),
    [user],
  );

  const activeSectionTitle = useMemo(
    () =>
      visibleSections.find((section) => isRouteInSection(pathname, section))
        ?.title ?? null,
    [pathname, visibleSections],
  );

  useEffect(() => {
    const saved = readSavedSections(storageKey);
    const initial = saved ?? ['General'];
    const withActive =
      activeSectionTitle && !initial.includes(activeSectionTitle)
        ? [...initial, activeSectionTitle]
        : initial;
    setOpenSections(withActive);
    setHydratedKey(storageKey);
  }, [storageKey]);

  useEffect(() => {
    if (!activeSectionTitle) return;
    setOpenSections((current) =>
      current.includes(activeSectionTitle)
        ? current
        : [...current, activeSectionTitle],
    );
  }, [activeSectionTitle]);

  useEffect(() => {
    if (!storageKey || hydratedKey !== storageKey || typeof window === 'undefined') {
      return;
    }
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(openSections));
    } catch {
      // Ignorar errores de acceso a localStorage
    }
  }, [hydratedKey, openSections, storageKey]);

  const toggleSection = (title: string) => {
    setOpenSections((current) =>
      current.includes(title)
        ? current.filter((item) => item !== title)
        : [...current, title],
    );
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
        className="fixed left-3.5 top-2.5 z-50 flex h-10 w-10 items-center justify-center rounded-xl border border-[#b9d8ca] bg-white text-[#063b3a] shadow-sm md:hidden"
      >
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {mobileOpen && (
        <button
          type="button"
          aria-label="Cerrar menú lateral"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-[#052928]/45 backdrop-blur-[1px] md:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-[#063b3a] text-[#e6f5ee] shadow-xl transition-all duration-300 md:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'md:w-[84px]' : 'md:w-[264px]'} w-[264px]`}
      >
        <div className="flex h-[76px] shrink-0 items-center gap-3 border-b border-white/12 px-4">
          <Link
            to="/dashboard"
            onClick={() => setMobileOpen(false)}
            className={`flex min-w-0 items-center gap-3 ${collapsed ? 'md:mx-auto' : ''}`}
          >
            <img
              src="/images/evita_1.jpg"
              alt="Hospital Interdistrital Evita"
              className="h-10 w-10 shrink-0 rounded-xl border border-white/25 object-cover shadow-sm"
            />
            <div className={`min-w-0 ${collapsed ? 'md:hidden' : ''}`}>
              <p className="truncate text-sm font-bold tracking-wide text-white">
                HOSPITAL EVITA
              </p>
              <p className="truncate text-xs font-medium text-[#a8e2ce]">
                Revista HIEF
              </p>
            </div>
          </Link>
        </div>

        <nav
          aria-label="Navegación principal"
          className="scrollbar-subtle flex-1 space-y-3 overflow-y-auto px-3 py-5"
        >
          {visibleSections.map((section) => {
            const isSectionOpen = openSections.includes(section.title);
            return (
              <div key={section.title}>
                <button
                  type="button"
                  onClick={() => toggleSection(section.title)}
                  aria-expanded={isSectionOpen}
                  className={`mb-1.5 flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-[.12em] text-[#8bc9b5] transition hover:bg-white/10 hover:text-[#d6f0e6] ${
                    collapsed ? 'md:hidden' : ''
                  }`}
                >
                  <span>{section.title}</span>
                  <ChevronRight
                    size={14}
                    className={`shrink-0 transition-transform duration-200 ${
                      isSectionOpen ? 'rotate-90' : ''
                    }`}
                  />
                </button>
                <div
                  className={`space-y-1 ${
                    isSectionOpen
                      ? 'block'
                      : collapsed
                        ? 'hidden md:block'
                        : 'hidden'
                  }`}
                >
                  {section.links.map(({ to, label, icon: Icon, end }) => (
                    <NavLink
                      end={end}
                      key={to}
                      title={collapsed ? label : undefined}
                      onClick={() => setMobileOpen(false)}
                      to={to}
                      className={({ isActive }) =>
                        `group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                          collapsed ? 'md:justify-center md:px-0' : ''
                        } ${
                          isActive
                            ? 'bg-[#087d70] text-white shadow-sm ring-1 ring-white/15'
                            : 'text-[#d6f0e6] hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      <Icon size={19} strokeWidth={1.85} className="shrink-0" />
                      <span className={collapsed ? 'md:hidden' : ''}>{label}</span>
                    </NavLink>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="shrink-0 space-y-1 border-t border-white/12 px-3 py-3.5">
          <Link
            to="/"
            title={collapsed ? 'Ver Portal Público' : undefined}
            onClick={() => setMobileOpen(false)}
            className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#cdeee0] transition hover:bg-white/10 hover:text-white ${
              collapsed ? 'md:justify-center md:px-0' : ''
            }`}
          >
            <Globe size={18} className="shrink-0" />
            <span className={collapsed ? 'md:hidden' : ''}>Portal Público</span>
          </Link>

          <button
            type="button"
            onClick={onToggleCollapsed}
            className="hidden w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-medium text-[#a8e2ce] transition hover:bg-white/10 hover:text-white md:flex"
          >
            {collapsed ? (
              <ChevronRight size={17} />
            ) : (
              <>
                <ChevronLeft size={16} />
                <span>Contraer menú</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onSignOut}
            title={collapsed ? 'Cerrar sesión' : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#ffd8d8] transition hover:bg-rose-500/20 hover:text-white ${
              collapsed ? 'md:justify-center md:px-0' : ''
            }`}
          >
            <LogOut size={18} className="shrink-0" />
            <span className={collapsed ? 'md:hidden' : ''}>Cerrar sesión</span>
          </button>
        </div>
      </aside>
    </>
  );
}
