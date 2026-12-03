import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, BookMarked, BookOpen, ChevronLeft, ChevronRight, Eye, FileText, Search, SlidersHorizontal, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import {
  getFavoriteKey,
  getFavoritosBiblioteca,
  getRecursosBiblioteca,
  readGuestFavorites,
  toggleFavoritoBiblioteca,
  writeGuestFavorites,
  type FavoriteTargetType,
  type RecursoBiblioteca,
} from '../api/biblioteca.api';
import { getConvocatoriasPublicas } from '../api/convocatorias.api';
import {
  trackBibliotecaVisit,
  trackDocumentDownload,
  trackDocumentView,
} from '../api/metricas.api';
import { useAuth } from '../context/AuthContext';

const FAVORITES_FILTER = '__GUARDADOS__';
const ITEMS_PER_PAGE = 12;

const categoryLabels: Record<string, string> = {
  MANUAL: 'Manual',
  PROTOCOLO: 'Protocolo',
  GUIA: 'Guía clínica',
  NORMATIVA: 'Normativa',
  OTRO: 'Otro',
};

const getCategoryLabel = (value: string): string =>
  categoryLabels[value] ?? value;

const extractDownloadFileName = (
  disposition: string | null,
): string | null => {
  if (!disposition) return null;
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]).trim();
    } catch {
      // Fallback to quoted filename below
    }
  }
  const asciiMatch = /filename="?([^";]+)"?/i.exec(disposition);
  return asciiMatch?.[1]?.trim() || null;
};

const sanitizePdfDownloadName = (candidate: string): string => {
  const cleaned = candidate.replace(/[\\/:*?"<>|]+/g, '_').trim();
  const base = cleaned || 'documento.pdf';
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
};

export const BibliotecaHome = () => {
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [recursos, setRecursos] = useState<RecursoBiblioteca[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  useEffect(() => {
    void trackBibliotecaVisit();
  }, []);

  const handleDownload = async (resource: RecursoBiblioteca) => {
    if (!resource.archivoUrl) return;
    const key = `${resource.source}-${resource.id}`;
    setDownloadingKey(key);
    try {
      const response = await fetch(resource.archivoUrl, {
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error('No se pudo descargar el archivo.');
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const preferredName =
        extractDownloadFileName(response.headers.get('Content-Disposition')) ||
        resource.nombreArchivo ||
        resource.titulo ||
        `documento-${resource.id}`;
      link.href = objectUrl;
      link.download = sanitizePdfDownloadName(preferredName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);

      trackDocumentDownload(
        resource.source === 'articulo' ? 'ARTICULO' : 'RECURSO_BIBLIOTECA',
        resource.id,
      );
    } catch {
      window.open(resource.archivoUrl, '_blank', 'noreferrer');
    } finally {
      setDownloadingKey(null);
    }
  };
  const [category, setCategory] = useState(() =>
    searchParams.get('guardados') === '1'
      ? FAVORITES_FILTER
      : 'Todos los recursos',
  );
  const [savedKeys, setSavedKeys] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [notice, setNotice] = useState('');
  const [loadError, setLoadError] = useState('');
  const [activeConvocationTitle, setActiveConvocationTitle] = useState('');
  const [reloadCounter, setReloadCounter] = useState(0);

  const searchInput = useRef<HTMLInputElement>(null);
  const catalogTopRef = useRef<HTMLElement>(null);
  const convocatoriaIdParam = searchParams.get('convocatoriaId');
  const convocatoriaId =
    convocatoriaIdParam !== null ? Number(convocatoriaIdParam) : undefined;
  const invalidConvocatoriaId =
    convocatoriaIdParam !== null &&
    (!Number.isSafeInteger(convocatoriaId) || (convocatoriaId ?? 0) < 1);

  useEffect(() => {
    if (searchParams.get('focus') === 'search') {
      searchInput.current?.focus();
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('focus');
      setSearchParams(nextParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    let isCurrent = true;

    const cargarRecursos = async () => {
      setLoading(true);
      setLoadError('');
      setActiveConvocationTitle('');

      if (invalidConvocatoriaId) {
        setRecursos([]);
        setLoadError('El identificador de convocatoria no es válido.');
        setLoading(false);
        return;
      }

      try {
        const [resources, publicConvocatorias] = await Promise.all([
          getRecursosBiblioteca(convocatoriaId),
          convocatoriaId !== undefined
            ? getConvocatoriasPublicas()
            : Promise.resolve(null),
        ]);
        if (!isCurrent) return;

        setRecursos(Array.isArray(resources) ? resources : []);
        if (convocatoriaId !== undefined && publicConvocatorias) {
          const todas = [
            ...(publicConvocatorias.abiertas ?? []),
            ...(publicConvocatorias.proximas ?? []),
            ...(publicConvocatorias.cerradas ?? []),
          ];
          setActiveConvocationTitle(
            todas.find((item) => item.id === convocatoriaId)?.title ?? '',
          );
        }
      } catch (error) {
        if (!isCurrent) return;
        setRecursos([]);
        setLoadError(
          error instanceof Error
            ? error.message
            : 'No se pudo cargar la biblioteca.',
        );
      } finally {
        if (isCurrent) setLoading(false);
      }
    };

    void cargarRecursos();
    return () => {
      isCurrent = false;
    };
  }, [convocatoriaId, convocatoriaIdParam, invalidConvocatoriaId, reloadCounter]);

  const tiposDisponibles = useMemo(() => {
    const uniqueTypes = Array.from(
      new Set(
        recursos
          .map((resource) => resource.tipo?.trim())
          .filter((value): value is string => Boolean(value)),
      ),
    );
    return ['Todos los recursos', ...uniqueTypes];
  }, [recursos]);

  useEffect(() => {
    if (searchParams.get('guardados') === '1') {
      setCategory(FAVORITES_FILTER);
    }
  }, [searchParams]);

  useEffect(() => {
    let isCurrent = true;
    if (!isAuthenticated) {
      setSavedKeys(readGuestFavorites());
      return;
    }

    getFavoritosBiblioteca()
      .then((items) => {
        if (isCurrent) {
          setSavedKeys(
            items.map((item) => getFavoriteKey(item.targetType, item.targetId)),
          );
        }
      })
      .catch(() => {
        if (isCurrent) setSavedKeys([]);
      });

    return () => {
      isCurrent = false;
    };
  }, [isAuthenticated]);

  const toTargetType = (source: RecursoBiblioteca['source']): FavoriteTargetType =>
    source === 'articulo' ? 'ARTICULO' : 'RECURSO';

  const savedCountInView = useMemo(
    () =>
      recursos.filter((resource) =>
        savedKeys.includes(
          getFavoriteKey(toTargetType(resource.source), resource.id),
        ),
      ).length,
    [recursos, savedKeys],
  );

  const visibleResources = useMemo(() => recursos.filter(resource => {
    // Protección contra valores nulos en la búsqueda
    const titulo = resource.titulo || '';
    const descripcion = resource.descripcion || '';
    const area = resource.area || '';
    const tipo = resource.tipo || '';
    const autor = resource.autor || '';
    const favKey = getFavoriteKey(toTargetType(resource.source), resource.id);

    const textToSearch = `${titulo} ${descripcion} ${area} ${tipo} ${autor}`.toLowerCase();
    const matchesQuery = textToSearch.includes(query.toLowerCase());
    const matchesType =
      category === 'Todos los recursos' ||
      (category === FAVORITES_FILTER
        ? savedKeys.includes(favKey)
        : tipo === category);
    return matchesQuery && matchesType;
  }), [query, category, recursos, savedKeys]);

  useEffect(() => {
    setCurrentPage(1);
  }, [query, category, convocatoriaId]);

  const totalPages = Math.max(1, Math.ceil(visibleResources.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedResources = visibleResources.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const goToPage = (page: number) => {
    const nextPage = Math.max(1, Math.min(page, totalPages));
    setCurrentPage(nextPage);
    catalogTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  async function toggleSaved(resource: RecursoBiblioteca) {
    const targetType = toTargetType(resource.source);
    const key = getFavoriteKey(targetType, resource.id);
    const wasSaved = savedKeys.includes(key);
    const optimistic = wasSaved
      ? savedKeys.filter((item) => item !== key)
      : [...savedKeys, key];

    setSavedKeys(optimistic);

    if (!isAuthenticated) {
      writeGuestFavorites(optimistic);
      setNotice(
        wasSaved
          ? 'Se quitó de tus guardados locales.'
          : 'Se agregó a tus guardados locales.',
      );
      window.setTimeout(() => setNotice(''), 2600);
      return;
    }

    try {
      const result = await toggleFavoritoBiblioteca(targetType, resource.id);
      setNotice(
        result.saved
          ? 'Se agregó a tus favoritos.'
          : 'Se quitó de tus favoritos.',
      );
      window.setTimeout(() => setNotice(''), 2600);
    } catch {
      setSavedKeys(savedKeys);
      setNotice('No se pudo actualizar tus guardados.');
      window.setTimeout(() => setNotice(''), 2600);
    }
  }

  const getVisualProps = (titulo: string | undefined, index: number) => {
    const colors = ['sage', 'sand', 'blue', 'rose'];
    const color = colors[index % colors.length];
    // Fallback: si el título viene vacío de la base de datos, usamos 'SA' (Sin Asignar)
    const safeTitulo = titulo || 'SA';
    const initials = safeTitulo.substring(0, 2).toUpperCase();
    return { color, initials };
  };

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[22px] bg-[#063b3a] px-6 py-8 text-[#f3fffa] md:px-9 md:py-9">
        <div className="absolute -right-12 -top-28 h-[380px] w-[380px] rounded-full border border-[#b3e8d3]/25" />
        <div className="absolute -right-1 -top-16 h-[250px] w-[250px] rounded-full border border-[#b3e8d3]/30" />
        <div className="relative max-w-[640px]">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.16em] text-[#cdeee0]">
            <BookOpen size={15} /> Biblioteca Virtual HIEF
          </p>
          <h2 className="font-editorial mt-3 text-4xl leading-tight tracking-[-.03em] md:text-5xl">
            Artículos, manuales y protocolos.
          </h2>
        </div>
      </section>

      {convocatoriaId !== undefined && !invalidConvocatoriaId && (
        <section
          aria-live="polite"
          className="flex flex-col justify-between gap-3 rounded-2xl border border-[#9bcfbb] bg-[#f3fffa] p-4 sm:flex-row sm:items-center"
        >
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#52766d]">
              Filtro de convocatoria
            </p>
            <p className="mt-1 text-sm font-semibold text-[#244f47]">
              {activeConvocationTitle || `Convocatoria #${convocatoriaId}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const nextParams = new URLSearchParams(searchParams);
              nextParams.delete('convocatoriaId');
              setSearchParams(nextParams);
            }}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#087d70]/30 px-3 text-[11px] font-semibold text-[#087d70] transition hover:bg-[#e1f3eb]"
          >
            <X size={13} />
            Ver todos los artículos
          </button>
        </section>
      )}

      <section ref={catalogTopRef} className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <h3 className="font-editorial text-3xl tracking-[-.02em] text-[#102f2d]">
          Explorar catálogo
        </h3>
        <div className="relative w-full md:max-w-[380px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#355d55]" size={17} />
          <input ref={searchInput} type="search" placeholder="Buscar por título, autor o área..." value={query} onChange={e => setQuery(e.target.value)} className="h-12 w-full rounded-xl border border-[#b9d8ca] bg-white pl-11 pr-10 text-sm text-[#102f2d] outline-none focus:border-[#087d70] focus:ring-4 focus:ring-[#bce8d8]" />
          {query && <button onClick={() => setQuery('')} aria-label="Limpiar búsqueda" className="absolute right-3 top-1/2 -translate-y-1/2 text-[#355d55]"><X size={16} /></button>}
        </div>
      </section>

      <section className="grid gap-7 lg:grid-cols-[215px_1fr]">
        <aside className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#102f2d]">
            <SlidersHorizontal size={16} /> Categorías
          </div>
          <div className="scrollbar-subtle flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            <button
              type="button"
              onClick={() => {
                setCategory(FAVORITES_FILTER);
                const next = new URLSearchParams(searchParams);
                next.set('guardados', '1');
                setSearchParams(next, { replace: true });
              }}
              className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm transition ${
                category === FAVORITES_FILTER
                  ? 'bg-[#bce8d8] font-semibold text-[#07584f] shadow-[inset_3px_0_0_#087d70]'
                  : 'text-[#244f47] hover:bg-[#dff2e9]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <BookMarked size={15} />
                Mis guardados
              </span>
              <span className="font-data rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold">
                {savedCountInView}
              </span>
            </button>
            {tiposDisponibles.map(type => (
              <button
                key={type}
                type="button"
                onClick={() => {
                  setCategory(type);
                  if (searchParams.has('guardados')) {
                    const next = new URLSearchParams(searchParams);
                    next.delete('guardados');
                    setSearchParams(next, { replace: true });
                  }
                }}
                className={`shrink-0 rounded-xl px-3.5 py-2.5 text-left text-sm transition ${category === type ? 'bg-[#bce8d8] font-semibold text-[#07584f] shadow-[inset_3px_0_0_#087d70]' : 'text-[#244f47] hover:bg-[#dff2e9]'}`}
              >
                {type === 'Todos los recursos' ? type : getCategoryLabel(type)}
              </button>
            ))}
          </div>
        </aside>

        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-[#35534d]">
              {loading ? (
                'Cargando catálogo...'
              ) : visibleResources.length === 0 ? (
                <>Mostrando <span className="font-bold text-[#102f2d]">0</span> resultados</>
              ) : (
                <>
                  Mostrando{' '}
                  <span className="font-bold text-[#102f2d]">
                    {startIndex + 1}–{Math.min(startIndex + ITEMS_PER_PAGE, visibleResources.length)}
                  </span>{' '}
                  de{' '}
                  <span className="font-bold text-[#102f2d]">{visibleResources.length}</span>{' '}
                  resultados
                </>
              )}
            </p>
            {(category !== 'Todos los recursos' || query) && (
              <button onClick={() => { setCategory('Todos los recursos'); setQuery(''); }} className="flex items-center gap-1.5 text-xs font-semibold text-[#087d70] hover:text-[#07584f]"><X size={14} /> Borrar filtros</button>
            )}
          </div>

          {loading ? (
            <div role="status" className="py-16 text-center text-sm text-[#52766d]">Cargando recursos desde el servidor...</div>
          ) : loadError ? (
            <div role="alert" className="rounded-2xl border border-[#e7c6bb] bg-[#fff9f6] px-6 py-8 text-center">
              <p className="text-[13px] font-semibold text-[#7b342d]">No pudimos cargar la biblioteca</p>
              <p className="mt-2 text-[12px] text-[#765b55]">{loadError}</p>
              <button
                type="button"
                onClick={() => setReloadCounter((current) => current + 1)}
                className="mt-4 rounded-xl bg-[#087d70] px-4 py-2 text-[11px] font-semibold text-white hover:bg-[#07584f]"
              >
                Reintentar
              </button>
            </div>
          ) : visibleResources.length ? (
            <>
            <div className="grid gap-3 md:grid-cols-2">
              {paginatedResources.map((resource, i) => {
                const visual = getVisualProps(resource.titulo, startIndex + i);
                const safeTitulo = resource.titulo || 'Documento sin título';
                const isSaved = savedKeys.includes(
                  getFavoriteKey(toTargetType(resource.source), resource.id),
                );

                return (
                  <article key={`${resource.source}-${resource.id}`} className="group rounded-2xl border border-[#d5e6df] bg-[#fcfefd] p-6 transition hover:-translate-y-0.5 hover:border-[#82c4a9] hover:shadow-[0_8px_24px_rgba(7,88,79,.09)]">
                    <div className="flex items-start justify-between gap-3">
                      <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-sm font-bold tracking-wide ${visual.color === 'sage' ? 'bg-[#d7f2e6] text-[#08745e]' : visual.color === 'sand' ? 'bg-[#fff0cf] text-[#85500b]' : visual.color === 'blue' ? 'bg-[#dcecf4] text-[#28677c]' : 'bg-[#ffe3dc] text-[#9a4939]'}`}>{visual.initials}</div>
                      <button
                        type="button"
                        aria-label={isSaved ? 'Quitar de guardados' : 'Guardar en favoritos'}
                        title={isSaved ? 'Quitar de guardados' : 'Guardar en favoritos'}
                        onClick={() => void toggleSaved(resource)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                          isSaved
                            ? 'border-[#7bc9ad] bg-[#d4f2e6] text-[#07584f]'
                            : 'border-[#cfe4dc] bg-[#f4fbf8] text-[#173d3b] hover:border-[#82c4a9] hover:bg-[#dff2e9] hover:text-[#07584f]'
                        }`}
                      >
                        <BookMarked fill={isSaved ? 'currentColor' : 'none'} size={16} />
                        {isSaved ? 'Guardado' : 'Guardar'}
                      </button>
                    </div>
                    <div className="mt-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#e1f3eb] px-3 py-1 text-xs font-semibold text-[#134e3f]">{getCategoryLabel(resource.tipo || 'General')}</span>
                        <span className="text-xs font-medium text-[#2d584f]">{resource.area || 'Sin área'}</span>
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${resource.visibilidad === 'PUBLICO' ? 'bg-slate-100 text-slate-700' : resource.visibilidad === 'INTERNO' ? 'bg-blue-100 text-blue-800' : 'bg-red-100 text-red-800'}`}>{resource.visibilidad || 'PÚBLICO'}</span>
                      </div>
                      <h4 className="mt-3 text-lg font-bold leading-snug text-[#102f2d]">{safeTitulo}</h4>
                      {resource.autor && (
                        <p className="mt-1 text-sm font-medium text-[#2d584f]">{resource.autor}</p>
                      )}
                      <p className="mt-2 min-h-[44px] text-sm leading-relaxed text-[#35534d] line-clamp-2">{resource.descripcion || 'Sin descripción'}</p>
                    </div>
                    <div className="mt-5 flex items-center justify-between border-t border-[#e3eee9] pt-4">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[#35534d]"><FileText size={15} />PDF</div>
                      {resource.archivoUrl ? (
                        <div className="flex items-center gap-2.5">
                          <a
                            href={resource.vistaUrl || resource.archivoUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() =>
                              trackDocumentView(
                                resource.source === 'articulo'
                                  ? 'ARTICULO'
                                  : 'RECURSO_BIBLIOTECA',
                                resource.id,
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#b9d8ca] bg-white px-3.5 py-2 text-sm font-semibold text-[#102f2d] transition hover:border-[#087d70] hover:bg-[#edf6f2]"
                          >
                            <Eye size={16} /> Ver
                          </a>
                          <button
                            type="button"
                            disabled={
                              downloadingKey ===
                              `${resource.source}-${resource.id}`
                            }
                            onClick={() => void handleDownload(resource)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#087d70] px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#07584f] disabled:opacity-50"
                          >
                            <ArrowDownToLine size={16} />
                            {downloadingKey ===
                            `${resource.source}-${resource.id}`
                              ? 'Descargando...'
                              : 'Descargar'}
                          </button>
                        </div>
                      ) : (
                        <span className="text-sm text-[#526e68]">PDF no disponible</span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            {totalPages > 1 && (
              <nav
                aria-label="Paginación de biblioteca"
                className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#cfe4dc] bg-[#f7fbf9] px-4 py-3"
              >
                <span className="text-xs font-medium text-[#526e68]">
                  Página <strong className="text-[#173d3b]">{safePage}</strong> de{' '}
                  <strong className="text-[#173d3b]">{totalPages}</strong>
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => goToPage(safePage - 1)}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#cfe4dc] bg-white px-3 text-xs font-semibold text-[#173d3b] transition hover:bg-[#e7f4ee] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ChevronLeft size={14} /> Anterior
                  </button>
                  {Array.from({ length: totalPages }, (_, index) => index + 1)
                    .filter(
                      (page) =>
                        page === 1 ||
                        page === totalPages ||
                        Math.abs(page - safePage) <= 1,
                    )
                    .map((page, idx, visiblePages) => {
                      const prevPage = visiblePages[idx - 1];
                      const showEllipsis = prevPage !== undefined && page - prevPage > 1;
                      return (
                        <span key={page} className="inline-flex items-center gap-1.5">
                          {showEllipsis && (
                            <span className="px-1 text-xs text-[#668079]">…</span>
                          )}
                          <button
                            type="button"
                            onClick={() => goToPage(page)}
                            aria-current={page === safePage ? 'page' : undefined}
                            className={`h-9 min-w-[36px] rounded-xl border px-2.5 text-xs font-semibold transition ${
                              page === safePage
                                ? 'border-[#087d70] bg-[#087d70] text-white shadow-sm'
                                : 'border-[#cfe4dc] bg-white text-[#173d3b] hover:bg-[#e7f4ee]'
                            }`}
                          >
                            {page}
                          </button>
                        </span>
                      );
                    })}
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => goToPage(safePage + 1)}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#cfe4dc] bg-white px-3 text-xs font-semibold text-[#173d3b] transition hover:bg-[#e7f4ee] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Siguiente <ChevronRight size={14} />
                  </button>
                </div>
              </nav>
            )}
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#a9d2c1] bg-[#f3faf6] px-6 py-16 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#d7f2e6] text-[#087366]"><Search size={20} /></div>
              <h4 className="font-editorial mt-4 text-[22px] text-[#244f47]">
                {convocatoriaId !== undefined && recursos.length === 0
                  ? 'Aún no hay artículos publicados en esta convocatoria'
                  : 'No se encontraron recursos'}
              </h4>
              <p className="mt-2 text-[11px] text-[#526e68]">
                {convocatoriaId !== undefined && recursos.length === 0
                  ? 'Las publicaciones aparecerán aquí cuando estén disponibles.'
                  : 'Intenta con otra búsqueda o comunícate con Docencia e Investigación.'}
              </p>
              <button onClick={() => { setCategory('Todos los recursos'); setQuery(''); }} className="mt-4 text-[11px] font-semibold text-[#087366] hover:underline">Borrar filtros</button>
            </div>
          )}
        </div>
      </section>

      {notice && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-[#9bcfbb] bg-[#f3fffa] px-4 py-3 text-[11px] text-[#244f47] shadow-lg">
          <BookMarked size={15} />{notice}<button onClick={() => setNotice('')} className="ml-2"><X size={13} /></button>
        </div>
      )}
    </div>
  );
};
export default BibliotecaHome;