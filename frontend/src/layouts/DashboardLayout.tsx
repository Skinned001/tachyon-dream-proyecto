import { ChevronDown, HelpCircle, LogOut, User } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { NotificacionesBell } from '../features/notificaciones/NotificacionesBell';
import { getProfileImageUrl } from '../utils/profileImage';
import { Sidebar } from './Sidebar';

type DashboardLayoutProps = {
  children: ReactNode;
  onSignOut: () => void;
};

const roleDisplayNames: Record<string, string> = {
  ADMIN: 'Administrador',
  EDITOR: 'Editor',
  DDI: 'Docencia e Inv.',
  COMITE: 'Comité Científico',
  STAFF: 'Autor / Personal',
};

export function DashboardLayout({
  children,
  onSignOut,
}: DashboardLayoutProps) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [profileImageError, setProfileImageError] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const profileImageUrl = getProfileImageUrl(user?.profile_image);

  useEffect(() => {
    setProfileImageError(false);
  }, [profileImageUrl]);

  useEffect(() => {
    if (!isProfileMenuOpen) return;
    const handleOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target)
      ) {
        setIsProfileMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsProfileMenuOpen(false);
    };
    window.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isProfileMenuOpen]);

  const getTitle = () => {
    if (pathname.includes('recursos-biblioteca')) return 'Documentos de Biblioteca';
    if (pathname.includes('biblioteca')) return 'Biblioteca Virtual';
    if (pathname.includes('analisis-similitud')) return 'Análisis de Similitud';
    if (pathname.includes('articulos')) return 'Mis Artículos';
    if (pathname.includes('mesa-entrada')) return 'Mesa de Entrada (DDI)';
    if (pathname.includes('revisiones')) return 'Panel de Revisión';
    if (pathname.includes('editor')) return 'Panel del Editor';
    if (pathname.includes('convocatorias')) return 'Convocatorias';
    if (pathname.includes('gestion-portal')) return 'Portal y Revista Oficial';
    if (pathname.includes('admin/metricas')) return 'Estadísticas';
    if (pathname.includes('admin/auditoria')) return 'Auditoría';
    if (pathname.includes('admin/usuarios')) return 'Usuarios';
    if (pathname.includes('admin/especialidades')) return 'Especialidades';
    if (pathname.includes('notificaciones')) return 'Notificaciones';
    if (pathname.includes('ayuda')) return 'Guía de Uso';
    if (pathname.includes('perfil')) return 'Mi Perfil';
    return 'Inicio';
  };

  return (
    <div className="min-h-[100dvh] bg-[#f2f7f4]">
      <Sidebar
        collapsed={collapsed}
        onSignOut={onSignOut}
        onToggleCollapsed={() => setCollapsed((value) => !value)}
      />
      <div
        className={`min-h-[100dvh] transition-[padding] duration-300 ${
          collapsed ? 'md:pl-[84px]' : 'md:pl-[264px]'
        }`}
      >
        {pathname !== '/perfil' && (
          <header className="sticky top-0 z-20 flex h-[60px] items-center justify-between gap-2 border-b border-[#cfe4dc] bg-white/95 px-3.5 pl-[64px] shadow-[0_1px_8px_rgba(6,59,58,.04)] backdrop-blur md:h-[70px] md:px-9 md:pl-9">
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-bold tracking-[-.02em] text-[#102f2d] sm:text-lg md:text-xl">
                {getTitle()}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
              <Link
                to="/ayuda"
                title="Guía de Uso"
                aria-label="Guía de Uso"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#cfe4dc] bg-[#f7fbf9] text-sm font-medium text-[#173d3b] transition hover:border-[#82c4a9] hover:bg-[#e7f4ee] hover:text-[#07584f] sm:h-10 sm:w-auto sm:gap-1.5 sm:px-3.5"
              >
                <HelpCircle size={17} />
                <span className="hidden sm:inline">Ayuda</span>
              </Link>

              {user && <NotificacionesBell />}

              <div ref={profileMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setIsProfileMenuOpen((isOpen) => !isOpen)}
                  aria-haspopup="menu"
                  aria-expanded={isProfileMenuOpen}
                  aria-label="Menú de perfil"
                  className="flex items-center gap-1 rounded-xl border border-transparent px-1.5 py-1 transition hover:border-[#cfe4dc] hover:bg-[#f4faf7] sm:gap-2.5 sm:px-2.5 sm:py-1.5"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#d4f2e6] text-xs font-bold text-[#07584f] ring-1 ring-[#9bcfbb] sm:h-9 sm:w-9">
                    {profileImageUrl && !profileImageError ? (
                      <img
                        src={profileImageUrl}
                        alt="Perfil"
                        crossOrigin="anonymous"
                        className="h-full w-full object-cover"
                        onError={() => setProfileImageError(true)}
                      />
                    ) : (
                      <>
                        {user?.first_name?.charAt(0) ?? 'U'}
                        {user?.last_name?.charAt(0) ?? ''}
                      </>
                    )}
                  </span>
                  <span className="hidden text-left sm:block">
                    <span className="block text-sm font-semibold leading-tight text-[#102f2d]">
                      {user
                        ? `${user.first_name} ${user.last_name}`.trim()
                        : 'Mi Perfil'}
                    </span>
                    <span className="block text-xs font-medium text-[#355d55]">
                      {user ? roleDisplayNames[user.role] ?? user.role : 'HIEF'}
                    </span>
                  </span>
                  <ChevronDown className="text-[#355d55]" size={15} />
                </button>

                {isProfileMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full z-50 mt-2 w-52 rounded-xl border border-[#cfe4dc] bg-white py-1.5 shadow-lg"
                  >
                    <Link
                      to="/perfil"
                      role="menuitem"
                      onClick={() => setIsProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#173d3b] hover:bg-[#edf6f2]"
                    >
                      <User className="h-4 w-4 text-[#087d70]" />
                      Mi Perfil
                    </Link>
                    <Link
                      to="/ayuda"
                      role="menuitem"
                      onClick={() => setIsProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#173d3b] hover:bg-[#edf6f2]"
                    >
                      <HelpCircle className="h-4 w-4 text-[#087d70]" />
                      Guía de Uso
                    </Link>
                    <div className="my-1 border-t border-[#e3eee9]" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        onSignOut();
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium text-rose-700 hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Cerrar Sesión
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>
        )}
        <main className="page-enter mx-auto max-w-[1440px] px-5 py-7 md:px-9 md:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}
