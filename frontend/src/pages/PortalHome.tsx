import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookMarked,
  BookOpen,
  BookOpenCheck,
  Building2,
  CalendarDays,
  Download,
  ExternalLink,
  Eye,
  FileText,
  GraduationCap,
  Megaphone,
  Newspaper,
  Search,
  Star,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { articulosApi, type PublishedArticle } from '../api/articulos.api';
import {
  getFavoritosBiblioteca,
  toggleFavoritoBiblioteca,
} from '../api/biblioteca.api';
import { Modal } from '../components/ui/Modal';
import {
  getConvocatoriasPublicas,
  type Convocatoria,
  type ConvocatoriaCerrada,
} from '../api/convocatorias.api';
import { useAuth } from '../context/AuthContext';
import {
  trackDocumentDownload,
  trackDocumentView,
  trackPortalVisit,
} from '../api/metricas.api';
import {
  getPortalFileUrl,
  getPortalPublicContent,
  type PortalNovedad,
  type PortalPublicContent,
  type RevistaEdicion,
} from '../api/portal.api';

const apiBaseUrl = (
  import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
).replace(/\/$/, '');

const PORTAL_ARTICLES_LIMIT = 6;
const PORTAL_PAST_EDITIONS_LIMIT = 6;

const formatDate = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'fecha no disponible';
  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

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

export function PortalHome() {
  const [articles, setArticles] = useState<PublishedArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedYear, setSelectedYear] = useState('all');
  const [abiertas, setAbiertas] = useState<Convocatoria[]>([]);
  const [proximas, setProximas] = useState<Convocatoria[]>([]);
  const [cerradas, setCerradas] = useState<ConvocatoriaCerrada[]>([]);
  const [loadingConvocatorias, setLoadingConvocatorias] = useState(true);
  const [convocatoriaError, setConvocatoriaError] = useState('');
  const [showAllPastEditions, setShowAllPastEditions] = useState(false);
  const [selectedNovedad, setSelectedNovedad] = useState<PortalNovedad | null>(
    null,
  );
  const [convocatoriaParaParticipar, setConvocatoriaParaParticipar] =
    useState<Convocatoria | null>(null);
  const [savedArticleIds, setSavedArticleIds] = useState<number[]>([]);
  const [downloadingArticleId, setDownloadingArticleId] = useState<number | null>(
    null,
  );
  const [downloadingRevistaId, setDownloadingRevistaId] = useState<number | null>(
    null,
  );
  const [portalContent, setPortalContent] = useState<PortalPublicContent>({
    featuredEdition: null,
    pastEditions: [],
    news: [],
  });
  const { user, isLoading: isAuthLoading } = useAuth();

  useEffect(() => {
    void trackPortalVisit();
  }, []);

  useEffect(() => {
    if (!selectedNovedad) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedNovedad(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNovedad]);

  async function loadArticles() {
    setLoading(true);
    setError('');
    try {
      setArticles(await articulosApi.listPublished());
    } catch (loadError: unknown) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : 'No se pudo cargar el archivo público.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadConvocatorias() {
    setLoadingConvocatorias(true);
    setConvocatoriaError('');
    try {
      const convocatorias = await getConvocatoriasPublicas();
      setAbiertas(
        Array.isArray(convocatorias?.abiertas) ? convocatorias.abiertas : [],
      );
      setProximas(
        Array.isArray(convocatorias?.proximas) ? convocatorias.proximas : [],
      );
      setCerradas(
        Array.isArray(convocatorias?.cerradas) ? convocatorias.cerradas : [],
      );
    } catch (loadError: unknown) {
      setConvocatoriaError(
        loadError instanceof Error
          ? loadError.message
          : 'No se pudieron cargar las convocatorias.',
      );
      setAbiertas([]);
      setProximas([]);
      setCerradas([]);
    } finally {
      setLoadingConvocatorias(false);
    }
  }

  useEffect(() => {
    void loadArticles();
    void loadConvocatorias();
    void getPortalPublicContent()
      .then(setPortalContent)
      .catch(() => {
        // Keep empty fallback if portal content fails
      });
  }, []);

  useEffect(() => {
    if (!user) {
      setSavedArticleIds([]);
      return;
    }
    let active = true;
    getFavoritosBiblioteca()
      .then((items) => {
        if (active) {
          setSavedArticleIds(
            items
              .filter((item) => item.targetType === 'ARTICULO')
              .map((item) => item.targetId),
          );
        }
      })
      .catch(() => {
        if (active) setSavedArticleIds([]);
      });
    return () => {
      active = false;
    };
  }, [user]);

  async function handleToggleArticleFavorite(articleId: number) {
    if (!user) return;
    const wasSaved = savedArticleIds.includes(articleId);
    setSavedArticleIds((current) =>
      wasSaved
        ? current.filter((id) => id !== articleId)
        : [...current, articleId],
    );
    try {
      await toggleFavoritoBiblioteca('ARTICULO', articleId);
    } catch {
      setSavedArticleIds((current) =>
        wasSaved
          ? [...current, articleId]
          : current.filter((id) => id !== articleId),
      );
    }
  }

  async function handleDownloadArticle(article: PublishedArticle) {
    const pdfUrl = `${apiBaseUrl}/articulos/publicados/${article.id}/pdf`;
    setDownloadingArticleId(article.id);
    try {
      const response = await fetch(pdfUrl, { credentials: 'include' });
      if (!response.ok) {
        throw new Error('No se pudo descargar el PDF.');
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const preferredName =
        extractDownloadFileName(response.headers.get('Content-Disposition')) ||
        article.originalFilename ||
        article.title ||
        `articulo-${article.id}`;
      link.href = objectUrl;
      link.download = sanitizePdfDownloadName(preferredName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);

      trackDocumentDownload('ARTICULO', article.id, article.specialty?.id);
    } catch {
      window.open(pdfUrl, '_blank', 'noreferrer');
    } finally {
      setDownloadingArticleId(null);
    }
  }

  async function handleDownloadRevista(edition: RevistaEdicion) {
    const pdfUrl = getPortalFileUrl(edition.pdfUrl);
    if (!pdfUrl) return;
    setDownloadingRevistaId(edition.id);
    try {
      const response = await fetch(pdfUrl, { credentials: 'include' });
      if (!response.ok) throw new Error('No se pudo descargar la revista.');
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const preferredName =
        edition.pdfFileName || edition.title || `revista-hief-${edition.id}`;
      link.href = objectUrl;
      link.download = sanitizePdfDownloadName(preferredName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(pdfUrl, '_blank', 'noreferrer');
    } finally {
      setDownloadingRevistaId(null);
    }
  }

  const years = useMemo(
    () =>
      [
        ...new Set(
          articles.map((article) => new Date(article.createdAt).getFullYear()),
        ),
      ]
        .filter(Number.isFinite)
        .sort((left, right) => right - left),
    [articles],
  );

  const filteredArticles = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase('es');
    return articles.filter((article) => {
      const articleYear = new Date(article.createdAt).getFullYear().toString();
      const matchesYear =
        selectedYear === 'all' || articleYear === selectedYear;
      const searchableText = [
        article.title,
        article.summary,
        article.authorName,
        article.specialty?.name,
        article.editionNumber,
        article.doi,
        ...(article.keywords ?? []),
        ...(article.coauthors ?? []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase('es');
      return (
        matchesYear &&
        (!normalizedSearch || searchableText.includes(normalizedSearch))
      );
    });
  }, [articles, search, selectedYear]);

  const isAuthor = user?.is_author === true || String(user?.role) === 'AUTOR';
  const canManagePortal =
    user?.role === 'ADMIN' || user?.role === 'EDITOR';

  return (
    <main className="min-h-screen bg-[#f2f7f4] text-[#173d3b]">
      <header className="sticky top-0 z-30 border-b border-[#d5e6df] bg-[#f8fcfa]/95 backdrop-blur-md">
        <nav className="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-5 py-3.5 md:px-8">
          <a
            href="#inicio"
            className="flex min-w-0 items-center gap-3"
            aria-label="Hospital Interdistrital Evita e Instituto Politécnico Formosa, inicio"
          >
            <img
              src="/images/evita_1.jpg"
              alt="Emblema Hospital Interdistrital Evita"
              className="h-10 w-10 shrink-0 rounded-xl border border-[#cfe4dc] object-cover shadow-sm sm:h-11 sm:w-11"
            />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-xs font-bold tracking-[.08em] text-[#102f2d] sm:text-sm sm:tracking-[.1em]">
                HOSPITAL INTERDISTRITAL EVITA
              </span>
              <span className="mt-0.5 block truncate text-[11px] font-medium uppercase tracking-[.12em] text-[#355d55] sm:tracking-[.14em]">
                Revista Científica · HIEF
              </span>
            </span>
            <span
              className="mx-1 hidden h-8 w-px bg-[#cfe4dc] lg:block"
              aria-hidden="true"
            />
            <img
              src="/images/Horizontal%201-1.png"
              alt="Instituto Politécnico Formosa Dr. Alberto Marcelo Zorrilla"
              className="hidden h-9 w-auto object-contain lg:block"
            />
          </a>

          <div className="flex items-center gap-4 md:gap-6">
            <a
              href="#convocatorias-abiertas"
              className="hidden text-sm font-medium text-[#2d524b] transition hover:text-[#07584f] md:inline"
            >
              Convocatorias
            </a>
            <Link
              to="/biblioteca"
              className="hidden text-sm font-medium text-[#2d524b] transition hover:text-[#07584f] sm:inline"
            >
              Biblioteca
            </Link>
            <a
              href="#archivo"
              className="hidden text-sm font-medium text-[#2d524b] transition hover:text-[#07584f] md:inline"
            >
              Publicaciones
            </a>
            <Link
              to={user ? '/dashboard' : '/login'}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#087d70] px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#07584f] sm:gap-2 sm:px-4 sm:text-sm"
            >
              {user ? 'Ir al Panel' : 'Acceso institucional'}{' '}
              <ArrowRight size={15} className="shrink-0" />
            </Link>
          </div>
        </nav>
      </header>

      <section
        id="inicio"
        className="relative overflow-hidden bg-[#063b3a] text-[#f3fffa]"
      >
        <img
          src="/images/evita_2.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-25"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#053533]/95 via-[#07584f]/88 to-[#087366]/78"
          aria-hidden="true"
        />
        <div className="relative mx-auto grid max-w-[1240px] items-center gap-10 px-5 py-14 md:px-8 md:py-20 lg:grid-cols-[1.15fr_.85fr]">
          <div className="page-enter">
            <p className="mb-5 flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[.18em] text-[#cdeee0]">
              <span className="h-px w-8 bg-[#9bdcc4]" />
              Producción científica · Formosa
            </p>
            <h1 className="font-editorial max-w-[720px] text-[clamp(40px,6vw,70px)] leading-[1.02] tracking-[-.035em] text-white">
              Conocimiento científico que{' '}
              <i className="font-medium text-[#c0f2df]">transforma.</i>
            </h1>
            <p className="mt-5 max-w-[590px] text-[15px] leading-7 text-[#e3f6ee] md:text-base">
              Portal institucional de investigación del{' '}
              <strong className="font-semibold text-white">
                Hospital Interdistrital Evita (HIEF)
              </strong>{' '}
              junto al{' '}
              <strong className="font-semibold text-white">
                Instituto Politécnico Formosa
              </strong>
              . Consulta artículos revisados por pares, manuales y convocatorias
              vigentes en acceso abierto.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#archivo"
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-[#d7f2e6] px-5 text-sm font-semibold text-[#063b3a] shadow-sm transition hover:bg-white"
              >
                Explorar publicaciones <ArrowDown size={16} />
              </a>
              <Link
                to="/biblioteca"
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-[#b3e8d3]/50 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                <BookOpen size={16} />
                Ir a la Biblioteca
              </Link>
            </div>
          </div>

          <aside className="relative overflow-hidden rounded-2xl border border-[#b3e8d3]/35 bg-[#042d2c]/65 shadow-2xl backdrop-blur-md">
            <div className="relative aspect-[16/10] w-full overflow-hidden">
              <img
                src="/images/evita_2.jpg"
                alt="Acceso principal del Hospital Interdistrital Evita Formosa (HIEF)"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#042d2c]/85 via-transparent to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#063b3a]/90 px-3 py-1 text-[11px] font-semibold text-[#d7f2e6] backdrop-blur-sm">
                  <Building2 size={13} />
                  HIEF · Formosa
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-[#063b3a]">
                  <FileText size={13} />
                  Acceso abierto
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 divide-x divide-[#b3e8d3]/20 px-4 py-4 text-center">
              <div className="px-2">
                <p className="font-editorial text-2xl font-semibold text-white">
                  {loading ? '—' : articles.length}
                </p>
                <p className="mt-0.5 text-[11px] text-[#cdeee0]">
                  Publicaciones
                </p>
              </div>
              <div className="px-2">
                <p className="font-editorial text-2xl font-semibold text-white">
                  {loadingConvocatorias ? '—' : abiertas.length}
                </p>
                <p className="mt-0.5 text-[11px] text-[#cdeee0]">
                  Convocatorias
                </p>
              </div>
              <div className="px-2">
                <p className="font-editorial text-2xl font-semibold text-white">
                  Libre
                </p>
                <p className="mt-0.5 text-[11px] text-[#cdeee0]">
                  Sin cuenta
                </p>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 pt-10 md:px-8 md:pt-12">
        <div className="grid items-center gap-6 rounded-2xl border border-[#cfe4dc] bg-white p-6 shadow-sm md:p-8 lg:grid-cols-[1.15fr_.85fr]">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.16em] text-[#087d70]">
              <GraduationCap size={15} />
              Articulación institucional
            </p>
            <h2 className="font-editorial mt-2 text-2xl leading-snug text-[#102f2d] md:text-3xl">
              Respaldo académico y sanitario para la comunidad médica
            </h2>
            <p className="mt-3 text-sm leading-7 text-[#35534d]">
              Este repositorio reúne la producción científica del{' '}
              <strong className="font-semibold text-[#102f2d]">
                Hospital Interdistrital Evita (HIEF)
              </strong>{' '}
              —a través de su Departamento de Docencia e Investigación (DDI) y
              Comité Editorial— con el desarrollo tecnológico y académico del{' '}
              <strong className="font-semibold text-[#102f2d]">
                Instituto Politécnico Formosa &ldquo;Dr. Alberto Marcelo
                Zorrilla&rdquo;
              </strong>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 rounded-xl border border-[#e3eee9] bg-[#f7fbf9] p-5 sm:justify-around">
            <div className="flex items-center gap-3">
              <img
                src="/images/evita_1.jpg"
                alt="Hospital Interdistrital Evita"
                className="h-14 w-14 rounded-xl border border-[#cfe4dc] object-cover shadow-sm"
              />
              <div className="text-left">
                <p className="text-xs font-bold uppercase tracking-wide text-[#102f2d]">
                  Hospital Evita
                </p>
                <p className="text-xs text-[#35534d]">
                  Docencia e Investigación
                </p>
              </div>
            </div>
            <span
              className="hidden h-12 w-px bg-[#cfe4dc] sm:block"
              aria-hidden="true"
            />
            <img
              src="/images/Horizontal%201-1.png"
              alt="Instituto Politécnico Formosa Dr. Alberto Marcelo Zorrilla"
              className="h-12 w-auto object-contain"
            />
          </div>
        </div>
      </section>

      {(portalContent.featuredEdition || canManagePortal) && (
        <section
          id="revista-oficial"
          className="mx-auto max-w-[1240px] px-5 pt-12 md:px-8 md:pt-14"
        >
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.16em] text-[#087d70]">
                <Star size={14} fill="currentColor" />
                Publicación destacada del hospital
              </p>
              <h2 className="font-editorial mt-1.5 text-[32px] tracking-[-.03em] text-[#102f2d] md:text-[40px]">
                Revista Oficial HIEF
              </h2>
            </div>
            {canManagePortal && (
              <Link
                to="/gestion-portal"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#b9d8ca] bg-white px-4 text-sm font-semibold text-[#087d70] transition hover:bg-[#edf6f2]"
              >
                Gestionar ediciones <ArrowRight size={15} />
              </Link>
            )}
          </div>

          {portalContent.featuredEdition ? (
            <div className="space-y-6">
              <article className="overflow-hidden rounded-3xl border border-[#9bcfbb] bg-gradient-to-br from-[#063b3a] via-[#07584f] to-[#087d70] text-white shadow-xl">
                <div className="grid items-center gap-8 p-6 md:p-10 lg:grid-cols-[280px_1fr]">
                  <div className="mx-auto w-full max-w-[260px] overflow-hidden rounded-2xl border border-white/20 bg-white/10 shadow-2xl">
                    {portalContent.featuredEdition.coverImageUrl ? (
                      <img
                        src={getPortalFileUrl(
                          portalContent.featuredEdition.coverImageUrl,
                        )}
                        alt={`Portada ${portalContent.featuredEdition.title}`}
                        className="aspect-[3/4] w-full object-cover"
                      />
                    ) : (
                      <div className="flex aspect-[3/4] flex-col items-center justify-center gap-4 bg-[#052e2d] p-6 text-center">
                        <img
                          src="/images/evita_1.jpg"
                          alt="Hospital Interdistrital Evita"
                          className="h-16 w-16 rounded-2xl object-cover shadow"
                        />
                        <div>
                          <p className="text-xs font-bold uppercase tracking-[.16em] text-[#a8ead5]">
                            Revista Oficial
                          </p>
                          <p className="font-editorial mt-1 text-xl text-white">
                            {portalContent.featuredEdition.editionLabel}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#d7f2e6] px-3.5 py-1 text-xs font-bold uppercase tracking-wide text-[#063b3a]">
                      <BookOpenCheck size={14} />
                      {portalContent.featuredEdition.editionLabel}
                    </span>
                    <h3 className="font-editorial mt-4 text-3xl leading-tight text-white md:text-4xl">
                      {portalContent.featuredEdition.title}
                    </h3>
                    {portalContent.featuredEdition.summary && (
                      <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#e3f6ee]">
                        {portalContent.featuredEdition.summary}
                      </p>
                    )}
                    <div className="mt-7 flex flex-wrap items-center gap-3">
                      <a
                        href={getPortalFileUrl(
                          portalContent.featuredEdition.pdfUrl,
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-[#063b3a] shadow-sm transition hover:bg-[#e6f5ee]"
                      >
                        <Eye size={17} />
                        Leer revista online
                      </a>
                      <button
                        type="button"
                        disabled={
                          downloadingRevistaId ===
                          portalContent.featuredEdition.id
                        }
                        onClick={() =>
                          void handleDownloadRevista(
                            portalContent.featuredEdition!,
                          )
                        }
                        className="inline-flex h-12 items-center gap-2 rounded-xl border border-[#b3e8d3]/60 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 disabled:opacity-60"
                      >
                        <Download size={17} />
                        {downloadingRevistaId ===
                        portalContent.featuredEdition.id
                          ? 'Descargando...'
                          : 'Descargar edición completa'}
                      </button>
                    </div>
                  </div>
                </div>
              </article>

              {portalContent.pastEditions.length > 0 && (
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold uppercase tracking-[.14em] text-[#355d55]">
                      Ediciones anteriores ({portalContent.pastEditions.length})
                    </h3>
                    {portalContent.pastEditions.length > PORTAL_PAST_EDITIONS_LIMIT && (
                      <button
                        type="button"
                        onClick={() => setShowAllPastEditions((prev) => !prev)}
                        className="text-xs font-semibold text-[#087d70] hover:text-[#07584f] hover:underline"
                      >
                        {showAllPastEditions
                          ? 'Ver menos ediciones'
                          : `Ver todas las ediciones (${portalContent.pastEditions.length})`}
                      </button>
                    )}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {(showAllPastEditions
                      ? portalContent.pastEditions
                      : portalContent.pastEditions.slice(0, PORTAL_PAST_EDITIONS_LIMIT)
                    ).map((edition) => (
                      <article
                        key={edition.id}
                        className="flex flex-col justify-between rounded-2xl border border-[#cfe4dc] bg-white p-5 shadow-sm"
                      >
                        <div>
                          <span className="rounded-full bg-[#e6f5ee] px-2.5 py-1 text-xs font-semibold text-[#07584f]">
                            {edition.editionLabel}
                          </span>
                          <h4 className="font-editorial mt-3 text-xl leading-snug text-[#102f2d]">
                            {edition.title}
                          </h4>
                          {edition.summary && (
                            <p className="mt-2 line-clamp-2 text-sm text-[#35534d]">
                              {edition.summary}
                            </p>
                          )}
                        </div>
                        <div className="mt-4 flex items-center gap-2 border-t border-[#e3eee9] pt-4">
                          <a
                            href={getPortalFileUrl(edition.pdfUrl)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#b9d8ca] bg-white px-3 py-1.5 text-xs font-semibold text-[#102f2d] hover:bg-[#edf6f2]"
                          >
                            <Eye size={14} /> Ver
                          </a>
                          <button
                            type="button"
                            disabled={downloadingRevistaId === edition.id}
                            onClick={() => void handleDownloadRevista(edition)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#087d70] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#07584f]"
                          >
                            <Download size={14} /> Descargar
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#a9d2c1] bg-[#f7fbf9] p-8 text-center">
              <p className="text-base font-semibold text-[#173d3b]">
                Aún no hay ediciones publicadas de la Revista Oficial HIEF.
              </p>
              <Link
                to="/gestion-portal"
                className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-[#087d70] px-4 text-sm font-semibold text-white hover:bg-[#07584f]"
              >
                Publicar primera edición <ArrowRight size={15} />
              </Link>
            </div>
          )}
        </section>
      )}

      {portalContent.news.length > 0 && (
        <section
          id="novedades"
          className="mx-auto max-w-[1240px] px-5 pt-14 md:px-8"
        >
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.16em] text-[#355d55]">
                <Newspaper size={14} className="text-[#087d70]" />
                Actualidad institucional
              </p>
              <h2 className="font-editorial mt-1.5 text-[32px] tracking-[-.03em] text-[#102f2d] md:text-[38px]">
                Novedades y Comunicados
              </h2>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {portalContent.news.map((item) => (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#cfe4dc] bg-white shadow-sm transition hover:border-[#82c4a9]"
              >
                {item.imageUrl && (
                  <img
                    src={getPortalFileUrl(item.imageUrl)}
                    alt={item.title}
                    className="h-44 w-full object-cover"
                  />
                )}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#e6f5ee] px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-[#07584f]">
                      {item.category}
                    </span>
                    <span className="text-xs text-[#526e68]">
                      {new Intl.DateTimeFormat('es-AR', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      }).format(new Date(item.createdAt))}
                    </span>
                  </div>
                  <h3 className="font-editorial mt-3 text-xl leading-snug text-[#102f2d]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 line-clamp-4 flex-1 whitespace-pre-line text-sm leading-relaxed text-[#35534d]">
                    {item.summary}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#e3eee9] pt-4">
                    <button
                      type="button"
                      onClick={() => setSelectedNovedad(item)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#087d70] transition hover:text-[#07584f] hover:underline"
                    >
                      Leer completo <ArrowRight size={13} />
                    </button>
                    {(item.attachmentUrl || item.externalLink) && (
                      <div className="flex flex-wrap items-center gap-2">
                        {item.attachmentUrl && (
                          <a
                            href={getPortalFileUrl(item.attachmentUrl)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#087d70] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#07584f]"
                          >
                            <FileText size={14} /> PDF
                          </a>
                        )}
                        {item.externalLink && (
                          <a
                            href={item.externalLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#b9d8ca] px-3 py-1.5 text-xs font-semibold text-[#102f2d] hover:bg-[#edf6f2]"
                          >
                            Enlace <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {selectedNovedad && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#063b3a]/60 p-4 backdrop-blur-[3px] sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedNovedad(null);
          }}
        >
          <article
            role="dialog"
            aria-modal="true"
            aria-labelledby="novedad-reader-title"
            className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#cfe4dc] bg-[#fcfefd] shadow-[0_28px_70px_rgba(6,59,58,.32)]"
          >
            {selectedNovedad.imageUrl && (
              <div className="relative h-52 w-full shrink-0 overflow-hidden bg-[#063b3a] sm:h-64">
                <img
                  src={getPortalFileUrl(selectedNovedad.imageUrl)}
                  alt={selectedNovedad.title}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setSelectedNovedad(null)}
                  aria-label="Cerrar comunicado"
                  className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-[#063b3a]/75 text-white shadow-md backdrop-blur-sm transition hover:bg-[#063b3a]"
                >
                  <X size={18} />
                </button>
              </div>
            )}

            <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#e1eee8] bg-[#f4faf7] px-6 py-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#e1f3eb] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#07584f]">
                    {selectedNovedad.category}
                  </span>
                  <span className="text-xs font-medium text-[#526e68]">
                    {new Intl.DateTimeFormat('es-AR', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    }).format(new Date(selectedNovedad.createdAt))}
                  </span>
                </div>
                <h2
                  id="novedad-reader-title"
                  className="font-editorial mt-2.5 text-2xl leading-snug tracking-[-.02em] text-[#102f2d] sm:text-[28px]"
                >
                  {selectedNovedad.title}
                </h2>
              </div>

              {!selectedNovedad.imageUrl && (
                <button
                  type="button"
                  onClick={() => setSelectedNovedad(null)}
                  aria-label="Cerrar comunicado"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#cfe4dc] bg-white text-[#385f56] transition hover:bg-[#e7f4ee] hover:text-[#102f2d]"
                >
                  <X size={18} />
                </button>
              )}
            </header>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              <p className="whitespace-pre-line text-[15px] leading-7 text-[#244f47]">
                {selectedNovedad.summary}
              </p>
            </div>

            <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#e1eee8] bg-[#f7fbf9] px-6 py-4">
              <div className="flex flex-wrap items-center gap-2.5">
                {selectedNovedad.attachmentUrl && (
                  <a
                    href={getPortalFileUrl(selectedNovedad.attachmentUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#087d70] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#07584f]"
                  >
                    <FileText size={15} /> Ver documento PDF
                  </a>
                )}
                {selectedNovedad.externalLink && (
                  <a
                    href={selectedNovedad.externalLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#b9d8ca] bg-white px-4 text-xs font-semibold text-[#102f2d] transition hover:bg-[#edf6f2]"
                  >
                    Más información <ExternalLink size={14} />
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedNovedad(null)}
                className="inline-flex h-10 items-center rounded-xl border border-[#cfe4dc] bg-white px-5 text-xs font-semibold text-[#173d3b] transition hover:bg-[#e7f4ee]"
              >
                Cerrar
              </button>
            </footer>
          </article>
        </div>
      )}

      <section
        id="convocatorias-abiertas"
        className="mx-auto max-w-[1240px] px-5 pt-12 md:px-8 md:pt-14"
      >
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.16em] text-[#355d55]">
              Recepción de manuscritos
            </p>
            <h2 className="font-editorial mt-1.5 text-[32px] tracking-[-.03em] text-[#102f2d] md:text-[38px]">
              Convocatorias Abiertas
            </h2>
          </div>
          {!loadingConvocatorias && (
            <span className="rounded-full bg-[#e1f3eb] px-3.5 py-1 text-xs font-semibold text-[#07584f]">
              {abiertas.length}
            </span>
          )}
        </div>

        {loadingConvocatorias ? (
          <div
            role="status"
            className="rounded-2xl border border-[#d5e6df] bg-white p-8 text-center text-sm text-[#355d55]"
          >
            Cargando convocatorias…
          </div>
        ) : convocatoriaError ? (
          <div
            role="alert"
            className="rounded-2xl border border-[#e7c6bb] bg-[#fff9f6] p-5 text-sm text-[#7b342d]"
          >
            <p>No se pudieron cargar las convocatorias: {convocatoriaError}</p>
            <button
              type="button"
              onClick={() => void loadConvocatorias()}
              className="mt-3 font-semibold text-[#087366] hover:text-[#07584f]"
            >
              Reintentar
            </button>
          </div>
        ) : abiertas.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#a9d2c1] bg-[#f3faf6] px-6 py-10 text-center">
            <Megaphone className="mx-auto text-[#77a995]" size={26} />
            <p className="mt-3 text-base font-semibold text-[#173d3b]">
              No hay convocatorias abiertas en este momento.
            </p>
            <p className="mt-1 text-sm text-[#35534d]">
              Vuelve pronto para conocer nuevas oportunidades de publicación.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {abiertas.map((convocatoria) => (
              <article
                key={convocatoria.id}
                className="flex flex-col justify-between rounded-2xl border border-[#cfe4dc] bg-white p-6 shadow-sm transition hover:border-[#9bcfbb] hover:shadow-[0_12px_30px_rgba(23,61,59,.07)]"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f5ee] px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-[#07584f]">
                    <Megaphone size={13} />
                    ABIERTA
                  </span>
                  <h3 className="font-editorial mt-4 text-2xl leading-tight text-[#102f2d]">
                    {convocatoria.title}
                  </h3>
                  <p className="mt-3 flex items-center gap-2 text-sm text-[#35534d]">
                    <CalendarDays size={15} />
                    Cierra el {formatDate(convocatoria.fechaFin)}
                  </p>
                </div>
                <div className="mt-6">
                  {isAuthLoading ? (
                    <span className="inline-flex h-11 items-center rounded-xl bg-slate-100 px-4 text-sm font-semibold text-slate-500">
                      Verificando sesión…
                    </span>
                  ) : isAuthor ? (
                    <Link
                      to={`/articulos?convocatoriaId=${convocatoria.id}`}
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#087d70] px-5 text-sm font-semibold text-white transition hover:bg-[#07584f]"
                    >
                      Postular manuscrito <ArrowUpRight size={16} />
                    </Link>
                  ) : user ? (
                    <button
                      type="button"
                      disabled
                      title="La postulación está disponible para usuarios con cuenta de Autor."
                      className="inline-flex h-11 cursor-not-allowed items-center rounded-xl bg-slate-100 px-4 text-sm font-medium text-slate-600"
                    >
                      Solo autores
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConvocatoriaParaParticipar(convocatoria)}
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#087d70] px-5 text-sm font-semibold text-white transition hover:bg-[#07584f]"
                    >
                      Participar <ArrowUpRight size={16} />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {!loadingConvocatorias && !convocatoriaError && proximas.length > 0 && (
        <section className="mx-auto max-w-[1240px] px-5 pt-14 md:px-8">
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-[.16em] text-[#355d55]">
              Próximamente
            </p>
            <h2 className="font-editorial mt-1.5 text-[32px] tracking-[-.03em] text-[#102f2d] md:text-[38px]">
              Próximas Aperturas
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {proximas.map((convocatoria) => (
              <article
                key={convocatoria.id}
                className="rounded-2xl border border-[#d5e6df] bg-[#fcfefd] p-6"
              >
                <span className="inline-flex rounded-full bg-[#fff0cf] px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-[#85500b]">
                  PROGRAMADA
                </span>
                <h3 className="font-editorial mt-4 text-2xl leading-tight text-[#102f2d]">
                  {convocatoria.title}
                </h3>
                <p className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#fff8e9] px-3 py-2 text-sm font-semibold text-[#85500b]">
                  <CalendarDays size={15} />
                  A abrir el {formatDate(convocatoria.fechaInicio)}
                </p>
                <p className="mt-3 text-sm text-[#35534d]">
                  La postulación estará disponible al abrirse la convocatoria.
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {!loadingConvocatorias && !convocatoriaError && cerradas.length > 0 && (
        <section className="mx-auto max-w-[1240px] px-5 pt-14 md:px-8">
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-[.16em] text-[#355d55]">
              Convocatorias finalizadas recientemente
            </p>
            <h2 className="font-editorial mt-1.5 text-[32px] tracking-[-.03em] text-[#102f2d] md:text-[38px]">
              Historial Reciente
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {cerradas.map((convocatoria) => {
              const publishedCount = convocatoria.articulosPublicadosCount ?? 0;
              return (
                <article
                  key={convocatoria.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#d5e6df] bg-white p-6"
                >
                  <div>
                    <span className="inline-flex rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                      CERRADA
                    </span>
                    <h3 className="font-editorial mt-4 text-2xl leading-tight text-[#102f2d]">
                      {convocatoria.title}
                    </h3>
                    <p className="mt-3 flex items-center gap-2 text-sm text-[#35534d]">
                      <CalendarDays size={15} />
                      Cerró el {formatDate(convocatoria.fechaFin)}
                    </p>
                    <p className="mt-2 text-sm font-medium text-[#173d3b]">
                      {publishedCount}{' '}
                      {publishedCount === 1
                        ? 'artículo publicado'
                        : 'artículos publicados'}
                    </p>
                  </div>
                  <Link
                    to={`/biblioteca?convocatoriaId=${convocatoria.id}`}
                    className="mt-5 inline-flex h-10 w-fit items-center gap-2 rounded-xl border border-[#087d70]/35 px-4 text-sm font-semibold text-[#087d70] transition hover:bg-[#e8f5f1]"
                  >
                    Ver en Biblioteca <ArrowRight size={15} />
                  </Link>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <Modal
        isOpen={convocatoriaParaParticipar !== null}
        onClose={() => setConvocatoriaParaParticipar(null)}
        title="Participar de la convocatoria"
      >
        {convocatoriaParaParticipar && (
          <div className="space-y-5">
            <p className="text-sm leading-6 text-slate-600">
              Para participar en{' '}
              <span className="font-semibold text-[#173d3b]">
                {convocatoriaParaParticipar.title}
              </span>{' '}
              necesitás acceder con tu cuenta de Autor.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              {[
                ['/login', 'Iniciar sesión'],
                ['/register', 'Registrarse'],
              ].map(([route, label]) => {
                const redirect = `/articulos?convocatoriaId=${convocatoriaParaParticipar.id}`;
                return (
                  <Link
                    key={route}
                    to={`${route}?redirect=${encodeURIComponent(redirect)}`}
                    onClick={() => setConvocatoriaParaParticipar(null)}
                    className={`inline-flex h-10 items-center justify-center rounded-xl px-4 text-sm font-semibold transition ${
                      route === '/login'
                        ? 'bg-[#087d70] text-white hover:bg-[#07584f]'
                        : 'border border-[#087d70]/30 bg-white text-[#087d70] hover:bg-[#e8f5f1]'
                    }`}
                  >
                    {label}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </Modal>

      <section
        id="archivo"
        className="mx-auto max-w-[1240px] px-5 py-16 md:px-8 md:py-20"
      >
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.16em] text-[#355d55]">
              Biblioteca digital
            </p>
            <h2 className="font-editorial mt-1.5 text-[36px] leading-tight tracking-[-.03em] text-[#102f2d] md:text-[46px]">
              Archivo de publicaciones
            </h2>
            <p className="mt-2 max-w-[580px] text-sm leading-6 text-[#35534d]">
              Manuscritos científicos publicados por el Hospital Interdistrital
              Evita, disponibles para lectura y descarga gratuita.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {!loading && !error && (
              <span className="rounded-full bg-[#e1f3eb] px-3.5 py-1.5 text-xs font-semibold text-[#07584f]">
                {articles.length}{' '}
                {articles.length === 1
                  ? 'publicación disponible'
                  : 'publicaciones disponibles'}
              </span>
            )}
            <Link
              to="/biblioteca"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#b9d8ca] bg-white px-4 text-sm font-semibold text-[#102f2d] transition hover:border-[#087d70] hover:bg-[#edf6f2]"
            >
              Ver Biblioteca completa <ArrowRight size={15} />
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-3 rounded-2xl border border-[#d5e6df] bg-[#fcfefd] p-4 md:grid-cols-[1fr_210px] md:p-5">
          <label className="relative block">
            <span className="sr-only">Buscar publicaciones</span>
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[#52766d]"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por título, autor, especialidad o palabra clave..."
              className="h-12 w-full rounded-xl border border-[#cfe4dc] bg-[#f8fcfa] pl-11 pr-4 text-sm text-[#102f2d] outline-none transition placeholder:text-[#668079] focus:border-[#087d70] focus:ring-4 focus:ring-[#bce8d8]/60"
            />
          </label>
          <label className="relative block">
            <span className="sr-only">Filtrar por año</span>
            <CalendarDays
              size={17}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#52766d]"
            />
            <select
              value={selectedYear}
              onChange={(event) => setSelectedYear(event.target.value)}
              className="h-12 w-full appearance-none rounded-xl border border-[#cfe4dc] bg-[#f8fcfa] pl-11 pr-4 text-sm font-medium text-[#173d3b] outline-none transition focus:border-[#087d70] focus:ring-4 focus:ring-[#bce8d8]/60"
            >
              <option value="all">Todos los años</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-6">
          {loading && (
            <div
              className="rounded-2xl border border-[#d5e6df] bg-[#fcfefd] px-6 py-12 text-center text-sm text-[#35534d]"
              role="status"
            >
              Cargando publicaciones...
            </div>
          )}
          {!loading && error && (
            <div className="rounded-2xl border border-[#e7c6bb] bg-[#fff9f6] px-6 py-8 text-center">
              <p className="text-sm font-semibold text-[#7b342d]">
                No pudimos cargar el archivo
              </p>
              <p className="mt-2 text-sm text-[#765b55]">{error}</p>
              <button
                type="button"
                onClick={() => void loadArticles()}
                className="mt-5 rounded-xl bg-[#087d70] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#07584f]"
              >
                Reintentar
              </button>
            </div>
          )}
          {!loading && !error && filteredArticles.length > 0 && (
            <>
              <div className="grid gap-5 md:grid-cols-2">
                {filteredArticles.slice(0, PORTAL_ARTICLES_LIMIT).map((article) => {
                const isSaved = savedArticleIds.includes(article.id);
                const pdfUrl = `${apiBaseUrl}/articulos/publicados/${article.id}/pdf`;

                return (
                  <article
                    key={article.id}
                    className="flex flex-col rounded-2xl border border-[#d5e6df] bg-[#fcfefd] p-6 transition hover:border-[#82c4a9] hover:shadow-[0_12px_30px_rgba(23,61,59,.07)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f5ee] px-3 py-1 text-xs font-semibold text-[#07584f]">
                          <CalendarDays size={13} />{' '}
                          {new Date(
                            article.publishedAt || article.createdAt,
                          ).getFullYear()}
                        </span>
                        {article.specialty?.name && (
                          <span className="rounded-full border border-[#cfe4dc] bg-[#f4fbf8] px-3 py-1 text-xs font-semibold text-[#244f47]">
                            {article.specialty.name}
                          </span>
                        )}
                      </div>

                      {user && (
                        <button
                          type="button"
                          aria-label={
                            isSaved
                              ? 'Quitar de guardados'
                              : 'Guardar en favoritos'
                          }
                          title={
                            isSaved
                              ? 'Quitar de guardados'
                              : 'Guardar en favoritos'
                          }
                          onClick={() =>
                            void handleToggleArticleFavorite(article.id)
                          }
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                            isSaved
                              ? 'border-[#7bc9ad] bg-[#d4f2e6] text-[#07584f]'
                              : 'border-[#cfe4dc] bg-[#f4fbf8] text-[#173d3b] hover:border-[#82c4a9] hover:bg-[#dff2e9]'
                          }`}
                        >
                          <BookMarked
                            size={15}
                            fill={isSaved ? 'currentColor' : 'none'}
                          />
                          {isSaved ? 'Guardado' : 'Guardar'}
                        </button>
                      )}
                    </div>

                    <h3 className="font-editorial mt-4 text-2xl leading-snug text-[#102f2d]">
                      {article.title}
                    </h3>
                    {article.summary && (
                      <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[#35534d]">
                        {article.summary}
                      </p>
                    )}
                    {(article.authorName ||
                      (article.coauthors && article.coauthors.length > 0)) && (
                      <p className="mt-3 text-sm font-medium text-[#2d584f]">
                        {[article.authorName, ...(article.coauthors ?? [])]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                    {(article.editionNumber || article.doi) && (
                      <p className="font-data mt-2 text-xs text-[#526e68]">
                        {[
                          article.editionNumber,
                          article.doi ? `DOI: ${article.doi}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                    {article.keywords && article.keywords.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {article.keywords.slice(0, 4).map((keyword) => (
                          <span
                            key={keyword}
                            className="rounded-md bg-[#eef6f2] px-2.5 py-1 text-xs font-medium text-[#2d584f]"
                          >
                            {keyword}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-[#e3eee9] pt-5 mt-5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#35534d]">
                        <FileText size={15} /> Documento PDF
                      </span>
                      {article.pdfAvailable ? (
                        <div className="flex items-center gap-2.5">
                          <a
                            href={`${pdfUrl}?inline=1`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() =>
                              trackDocumentView(
                                'ARTICULO',
                                article.id,
                                article.specialty?.id,
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#b9d8ca] bg-white px-3.5 py-2 text-sm font-semibold text-[#102f2d] transition hover:border-[#087d70] hover:bg-[#edf6f2]"
                          >
                            <Eye size={16} /> Ver
                          </a>
                          <button
                            type="button"
                            disabled={downloadingArticleId === article.id}
                            onClick={() => void handleDownloadArticle(article)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#087d70] px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#07584f] disabled:opacity-50"
                          >
                            <Download size={16} />
                            {downloadingArticleId === article.id
                              ? 'Descargando...'
                              : 'Descargar PDF'}
                          </button>
                        </div>
                      ) : (
                        <span className="text-sm text-[#526e68]">
                          PDF no disponible
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
              </div>

              {filteredArticles.length > PORTAL_ARTICLES_LIMIT && (
                <div className="mt-6 flex flex-col items-center justify-between gap-3 rounded-2xl border border-[#cfe4dc] bg-[#f4faf7] px-5 py-4 sm:flex-row">
                  <p className="text-sm text-[#35534d]">
                    Mostrando las{' '}
                    <strong className="text-[#102f2d]">
                      {PORTAL_ARTICLES_LIMIT}
                    </strong>{' '}
                    publicaciones más recientes de{' '}
                    <strong className="text-[#102f2d]">
                      {filteredArticles.length}
                    </strong>{' '}
                    encontradas.
                  </p>
                  <Link
                    to="/biblioteca"
                    className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-[#087d70] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#07584f]"
                  >
                    Ver catálogo completo en Biblioteca <ArrowRight size={15} />
                  </Link>
                </div>
              )}
            </>
          )}
          {!loading && !error && filteredArticles.length === 0 && (
            <div className="rounded-2xl border border-[#d5e6df] bg-[#fcfefd] px-6 py-12 text-center">
              <BookOpen className="mx-auto text-[#77a995]" size={28} />
              <p className="mt-3 text-base font-semibold text-[#173d3b]">
                {articles.length === 0
                  ? 'Todavía no hay publicaciones en el archivo.'
                  : 'No encontramos publicaciones con esos filtros.'}
              </p>
              {articles.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setSelectedYear('all');
                  }}
                  className="mt-3 text-sm font-semibold text-[#087366] hover:text-[#07584f]"
                >
                  Limpiar filtros
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 pb-12 md:px-8">
        <div className="overflow-hidden rounded-2xl border border-[#cfe4dc] shadow-md">
          <img
            src="/images/evita_banner.jpg"
            alt="Hospital Interdistrital Evita Formosa · Ministerio de Desarrollo Humano · Gobierno de Formosa"
            className="h-auto w-full object-cover"
          />
        </div>
      </section>

      <footer className="border-t border-[#cfe4dc] bg-[#e7f4ee]">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-6 px-5 py-8 md:flex-row md:items-center md:justify-between md:px-8">
          <div className="flex flex-wrap items-center gap-4">
            <img
              src="/images/Escudo%201-1.png"
              alt="Escudo Instituto Politécnico Formosa"
              className="h-11 w-auto object-contain"
            />
            <div>
              <p className="text-sm font-bold text-[#102f2d]">
                Hospital Interdistrital Evita · Instituto Politécnico Formosa
              </p>
              <p className="mt-0.5 text-xs text-[#35534d]">
                © {new Date().getFullYear()} Revista HIEF · Formosa,
                Argentina
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-sm font-semibold text-[#07584f]">
            <Link to="/biblioteca" className="hover:underline">
              Biblioteca
            </Link>
            <a href="#convocatorias-abiertas" className="hover:underline">
              Convocatorias
            </a>
            <Link
              to={user ? '/dashboard' : '/login'}
              className="inline-flex items-center gap-1 hover:underline"
            >
              {user ? 'Ir al Panel' : 'Acceso para autores y personal'}{' '}
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
