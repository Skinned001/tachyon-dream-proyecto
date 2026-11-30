import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Clock,
  Download,
  Eye,
  Loader2,
  PieChart,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import {
  getMetricsOverview,
  type MetricsOverviewDTO,
  type MetricsPeriod,
} from '../api/metricas.api';

const periodLabels: Record<MetricsPeriod, string> = {
  '30d': 'Últimos 30 días',
  '90d': 'Últimos 90 días',
  all: 'Histórico completo',
};

const formatDays = (value: number | null): string =>
  value === null ? '—' : `${value} días`;

const DONUT_RADIUS = 42;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

export const AdminMetricas = () => {
  const [period, setPeriod] = useState<MetricsPeriod>('30d');
  const [data, setData] = useState<MetricsOverviewDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMetrics = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      setData(await getMetricsOverview(period));
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar las estadísticas.',
      );
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  const maxSpecialtyMetric = useMemo(() => {
    if (!data || data.bySpecialty.length === 0) return 1;
    return Math.max(
      1,
      ...data.bySpecialty.map((item) => Math.max(item.visits, item.downloads)),
    );
  }, [data]);

  const maxTopDownload = useMemo(() => {
    if (!data || data.topDownloaded.length === 0) return 1;
    return Math.max(1, ...data.topDownloaded.map((item) => item.downloads));
  }, [data]);

  const maxMonthlyCount = useMemo(() => {
    if (!data || data.editorial.monthlyTrend.length === 0) return 1;
    return Math.max(
      1,
      ...data.editorial.monthlyTrend.map((item) =>
        Math.max(item.submissions, item.publications),
      ),
    );
  }, [data]);

  const donutSegments = useMemo(() => {
    if (!data) return null;
    const approved = data.editorial.approvedOrPublishedCount;
    const rejected = data.editorial.rejectedCount;
    const inProgress = Math.max(
      0,
      data.editorial.totalSubmissions - approved - rejected,
    );
    const total = approved + rejected + inProgress;
    if (total === 0) {
      return { total: 0, approved, rejected, inProgress, segments: [] };
    }

    const raw = [
      {
        key: 'approved',
        label: 'Aprobados / Publicados',
        count: approved,
        strokeClass: 'stroke-[#087d70]',
        dotClass: 'bg-[#087d70]',
      },
      {
        key: 'inProgress',
        label: 'En evaluación',
        count: inProgress,
        strokeClass: 'stroke-[#d97706]',
        dotClass: 'bg-[#d97706]',
      },
      {
        key: 'rejected',
        label: 'Rechazados',
        count: rejected,
        strokeClass: 'stroke-[#dc2626]',
        dotClass: 'bg-[#dc2626]',
      },
    ];

    let cumulativeLength = 0;
    const segments = raw
      .filter((item) => item.count > 0)
      .map((item) => {
        const length = (item.count / total) * DONUT_CIRCUMFERENCE;
        const offset = -cumulativeLength;
        cumulativeLength += length;
        return {
          ...item,
          pct: Math.round((item.count / total) * 100),
          dashArray: `${length} ${DONUT_CIRCUMFERENCE - length}`,
          dashOffset: offset,
        };
      });

    return { total, approved, rejected, inProgress, segments };
  }, [data]);

  const trendChart = useMemo(() => {
    if (!data || data.editorial.monthlyTrend.length === 0) return null;
    const points = data.editorial.monthlyTrend;
    const chartWidth = 600;
    const chartHeight = 190;
    const padLeft = 36;
    const padRight = 24;
    const padTop = 22;
    const padBottom = 34;
    const plotWidth = chartWidth - padLeft - padRight;
    const plotHeight = chartHeight - padTop - padBottom;
    const stepX = plotWidth / Math.max(1, points.length);

    const coords = points.map((point, index) => {
      const centerX = padLeft + stepX * index + stepX / 2;
      const subBarHeight = Math.round(
        (point.submissions / maxMonthlyCount) * plotHeight,
      );
      const pubY =
        padTop +
        plotHeight -
        Math.round((point.publications / maxMonthlyCount) * plotHeight);
      return {
        ...point,
        centerX,
        subBarX: centerX - 16,
        subBarY: padTop + plotHeight - subBarHeight,
        subBarHeight,
        pubY,
      };
    });

    const linePath = coords
      .map((pt, index) => `${index === 0 ? 'M' : 'L'} ${pt.centerX} ${pt.pubY}`)
      .join(' ');

    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].centerX} ${padTop + plotHeight} L ${coords[0].centerX} ${padTop + plotHeight} Z`
        : '';

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      y: padTop + plotHeight - Math.round(ratio * plotHeight),
      value: Math.round(ratio * maxMonthlyCount),
    }));

    return {
      chartWidth,
      chartHeight,
      padLeft,
      padRight,
      padTop,
      plotHeight,
      coords,
      linePath,
      areaPath,
      gridLines,
    };
  }, [data, maxMonthlyCount]);

  return (
    <div className="space-y-7">
      <section className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h2 className="font-editorial text-3xl tracking-[-.02em] text-[#102f2d] md:text-4xl">
            Estadísticas del Repositorio
          </h2>
          <p className="mt-1 text-sm text-[#35534d]">
            Uso público, descargas por especialidad y rendimiento editorial.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-[#b9d8ca] bg-white p-1 shadow-sm">
            {(['30d', '90d', 'all'] as MetricsPeriod[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setPeriod(option)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  period === option
                    ? 'bg-[#087d70] text-white shadow-sm'
                    : 'text-[#244f47] hover:bg-[#edf6f2]'
                }`}
              >
                {periodLabels[option]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadMetrics()}
            disabled={loading}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#b9d8ca] bg-white px-4 text-sm font-semibold text-[#173d3b] hover:bg-[#edf6f2] disabled:opacity-60"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            Actualizar
          </button>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#d5e6df] bg-white py-20 text-sm text-[#355d55]">
          <Loader2 className="animate-spin" size={22} /> Cargando estadísticas...
        </div>
      ) : (
        data && (
          <>
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <article className="rounded-2xl border border-[#d5e6df] bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#244f47]">
                    Visitas al portal
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#d7f2e6] text-[#08745e]">
                    <Eye size={19} />
                  </span>
                </div>
                <p className="font-editorial mt-3 text-4xl text-[#102f2d]">
                  {data.summary.totalVisits.toLocaleString('es-AR')}
                </p>
                <p className="mt-1 text-xs font-medium text-[#355d55]">
                  {data.summary.uniqueVisitors.toLocaleString('es-AR')} visitantes únicos
                </p>
              </article>

              <article className="rounded-2xl border border-[#d5e6df] bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#244f47]">
                    Descargas de PDF
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#dcecf4] text-[#28677c]">
                    <Download size={19} />
                  </span>
                </div>
                <p className="font-editorial mt-3 text-4xl text-[#102f2d]">
                  {data.summary.totalDownloads.toLocaleString('es-AR')}
                </p>
                <p className="mt-1 text-xs font-medium text-[#355d55]">
                  Artículos y manuales
                </p>
              </article>

              <article className="rounded-2xl border border-[#d5e6df] bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#244f47]">
                    Artículos publicados
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e6edc9] text-[#526d1c]">
                    <BookOpen size={19} />
                  </span>
                </div>
                <p className="font-editorial mt-3 text-4xl text-[#102f2d]">
                  {data.summary.totalPublishedArticles.toLocaleString('es-AR')}
                </p>
                <p className="mt-1 text-xs font-medium text-[#355d55]">
                  Aprobación:{' '}
                  {data.editorial.approvalRate !== null
                    ? `${data.editorial.approvalRate}%`
                    : 'Sin dictámenes aún'}
                </p>
              </article>

              <article className="rounded-2xl border border-[#d5e6df] bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#244f47]">
                    Tiempo a publicación
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff0cf] text-[#985b08]">
                    <Clock size={19} />
                  </span>
                </div>
                <p className="font-editorial mt-3 text-4xl text-[#102f2d]">
                  {formatDays(data.editorial.avgDaysToPublish)}
                </p>
                <p className="mt-1 text-xs font-medium text-[#355d55]">
                  Primer dictamen: {formatDays(data.editorial.avgDaysToFirstReview)}
                </p>
              </article>
            </section>

            {/* Fila 1 de Gráficos: Evolución mensual (Área + Barras) + Dona de Dictámenes */}
            <section className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
              <div className="rounded-2xl border border-[#d5e6df] bg-white p-5 shadow-sm md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e3eee9] pb-4">
                  <div className="flex items-center gap-2">
                    <TrendingUp size={18} className="text-[#087d70]" />
                    <h3 className="text-base font-bold text-[#102f2d]">
                      Evolución mensual (6 meses)
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#244f47]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded-sm bg-[#a8e2ce]" />
                      Envíos
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded-full bg-[#087d70]" />
                      Publicaciones
                    </span>
                  </div>
                </div>

                {trendChart && (
                  <div className="mt-4">
                    <svg
                      viewBox={`0 0 ${trendChart.chartWidth} ${trendChart.chartHeight}`}
                      role="img"
                      aria-label="Gráfico de evolución mensual de envíos y publicaciones"
                      className="h-56 w-full"
                    >
                      <defs>
                        <linearGradient id="pubAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#087d70" stopOpacity="0.28" />
                          <stop offset="100%" stopColor="#087d70" stopOpacity="0.02" />
                        </linearGradient>
                      </defs>

                      {trendChart.gridLines.map((line, idx) => (
                        <g key={idx}>
                          <line
                            x1={trendChart.padLeft}
                            y1={line.y}
                            x2={trendChart.chartWidth - trendChart.padRight}
                            y2={line.y}
                            className="stroke-[#e3eee9]"
                            strokeWidth="1"
                          />
                          <text
                            x={trendChart.padLeft - 8}
                            y={line.y + 4}
                            textAnchor="end"
                            className="fill-[#526e68] text-[10px]"
                          >
                            {line.value}
                          </text>
                        </g>
                      ))}

                      {trendChart.coords.map((pt) => (
                        <g key={`bar-${pt.month}`}>
                          <rect
                            x={pt.subBarX}
                            y={pt.subBarY}
                            width="32"
                            height={Math.max(2, pt.subBarHeight)}
                            rx="5"
                            className="fill-[#a8e2ce] transition-opacity hover:opacity-80"
                          >
                            <title>{`${pt.label}: ${pt.submissions} envíos`}</title>
                          </rect>
                          {pt.submissions > 0 && (
                            <text
                              x={pt.centerX}
                              y={pt.subBarY - 5}
                              textAnchor="middle"
                              className="fill-[#355d55] text-[10px] font-semibold"
                            >
                              {pt.submissions}
                            </text>
                          )}
                        </g>
                      ))}

                      {trendChart.areaPath && (
                        <path d={trendChart.areaPath} fill="url(#pubAreaGrad)" />
                      )}

                      {trendChart.linePath && (
                        <path
                          d={trendChart.linePath}
                          fill="none"
                          className="stroke-[#087d70]"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}

                      {trendChart.coords.map((pt) => (
                        <g key={`pt-${pt.month}`}>
                          <circle
                            cx={pt.centerX}
                            cy={pt.pubY}
                            r="5"
                            className="fill-white stroke-[#087d70]"
                            strokeWidth="2.8"
                          >
                            <title>{`${pt.label}: ${pt.publications} publicaciones`}</title>
                          </circle>
                          <text
                            x={pt.centerX}
                            y={trendChart.chartHeight - 10}
                            textAnchor="middle"
                            className="fill-[#244f47] text-[11px] font-semibold capitalize"
                          >
                            {pt.label}
                          </text>
                        </g>
                      ))}
                    </svg>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[#d5e6df] bg-white p-5 shadow-sm md:p-6">
                <div className="flex items-center justify-between border-b border-[#e3eee9] pb-4">
                  <div className="flex items-center gap-2">
                    <PieChart size={18} className="text-[#087d70]" />
                    <h3 className="text-base font-bold text-[#102f2d]">
                      Resultado de manuscritos
                    </h3>
                  </div>
                  <span className="rounded-full bg-[#e6f5ee] px-2.5 py-0.5 text-xs font-semibold text-[#07584f]">
                    {data.editorial.totalSubmissions} envíos
                  </span>
                </div>

                {!donutSegments || donutSegments.total === 0 ? (
                  <p className="py-14 text-center text-sm text-[#526e68]">
                    Sin envíos registrados en este período.
                  </p>
                ) : (
                  <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
                    <div className="relative h-40 w-40 shrink-0">
                      <svg
                        viewBox="0 0 110 110"
                        role="img"
                        aria-label="Distribución proporcional de resultados editoriales"
                        className="h-full w-full -rotate-90"
                      >
                        <circle
                          cx="55"
                          cy="55"
                          r={DONUT_RADIUS}
                          fill="none"
                          className="stroke-[#eaf3ef]"
                          strokeWidth="15"
                        />
                        {donutSegments.segments.map((seg) => (
                          <circle
                            key={seg.key}
                            cx="55"
                            cy="55"
                            r={DONUT_RADIUS}
                            fill="none"
                            strokeWidth="15"
                            strokeDasharray={seg.dashArray}
                            strokeDashoffset={seg.dashOffset}
                            className={seg.strokeClass}
                          >
                            <title>{`${seg.label}: ${seg.count} (${seg.pct}%)`}</title>
                          </circle>
                        ))}
                      </svg>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="font-editorial text-2xl font-bold text-[#102f2d]">
                          {data.editorial.approvalRate !== null
                            ? `${data.editorial.approvalRate}%`
                            : '—'}
                        </span>
                        <span className="text-[11px] font-semibold text-[#355d55]">
                          Aprobación
                        </span>
                      </div>
                    </div>

                    <ul className="w-full space-y-3">
                      {donutSegments.segments.map((seg) => (
                        <li
                          key={seg.key}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[#f7fbf9] px-3.5 py-2.5 text-sm"
                        >
                          <span className="flex items-center gap-2 font-medium text-[#173d3b]">
                            <span className={`h-3 w-3 rounded-full ${seg.dotClass}`} />
                            {seg.label}
                          </span>
                          <span className="font-data text-xs font-bold text-[#102f2d]">
                            {seg.count} ({seg.pct}%)
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>

            {/* Fila 2 de Gráficos: Comparativa Visitas vs Descargas por Especialidad + Top 5 */}
            <section className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#d5e6df] bg-white p-5 shadow-sm md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e3eee9] pb-4">
                  <h3 className="text-base font-bold text-[#102f2d]">
                    Actividad por especialidad
                  </h3>
                  <div className="flex items-center gap-3 text-xs font-medium text-[#244f47]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#6bc3a8]" />
                      Visitas
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#087d70]" />
                      Descargas
                    </span>
                  </div>
                </div>

                {data.bySpecialty.length === 0 ? (
                  <p className="py-12 text-center text-sm text-[#526e68]">
                    No hay especialidades activas registradas.
                  </p>
                ) : (
                  <div className="mt-5 space-y-4">
                    {data.bySpecialty.map((item) => {
                      const visitPct = Math.round(
                        (item.visits / maxSpecialtyMetric) * 100,
                      );
                      const downloadPct = Math.round(
                        (item.downloads / maxSpecialtyMetric) * 100,
                      );
                      return (
                        <div key={item.specialtyId} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-sm">
                            <span className="font-semibold text-[#102f2d]">
                              {item.specialtyName}
                            </span>
                            <span className="font-data text-xs text-[#355d55]">
                              {item.visits} visitas · {item.downloads} descargas
                            </span>
                          </div>
                          <div className="space-y-1">
                            <svg
                              viewBox="0 0 100 6"
                              preserveAspectRatio="none"
                              aria-hidden="true"
                              className="h-2 w-full overflow-hidden rounded-full bg-[#edf5f1]"
                            >
                              <rect
                                x="0"
                                y="0"
                                width={item.visits === 0 ? 0 : Math.max(4, visitPct)}
                                height="6"
                                rx="3"
                                className="fill-[#6bc3a8]"
                              />
                            </svg>
                            <svg
                              viewBox="0 0 100 6"
                              preserveAspectRatio="none"
                              aria-hidden="true"
                              className="h-2 w-full overflow-hidden rounded-full bg-[#edf5f1]"
                            >
                              <rect
                                x="0"
                                y="0"
                                width={
                                  item.downloads === 0 ? 0 : Math.max(4, downloadPct)
                                }
                                height="6"
                                rx="3"
                                className="fill-[#087d70]"
                              />
                            </svg>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[#d5e6df] bg-white p-5 shadow-sm md:p-6">
                <div className="flex items-center justify-between border-b border-[#e3eee9] pb-4">
                  <div className="flex items-center gap-2">
                    <Award size={18} className="text-[#087d70]" />
                    <h3 className="text-base font-bold text-[#102f2d]">
                      Documentos más descargados
                    </h3>
                  </div>
                  <span className="text-xs font-semibold text-[#355d55]">Top 5</span>
                </div>

                {data.topDownloaded.length === 0 ? (
                  <p className="py-12 text-center text-sm text-[#526e68]">
                    Aún no se registraron descargas en este período.
                  </p>
                ) : (
                  <ol className="mt-5 space-y-4">
                    {data.topDownloaded.map((item, index) => {
                      const pct = Math.round(
                        (item.downloads / maxTopDownload) * 100,
                      );
                      return (
                        <li
                          key={`${item.entityType}-${item.entityId}`}
                          className="space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-data text-xs font-bold text-[#087d70]">
                                  #{index + 1}
                                </span>
                                <span className="rounded-full border border-[#cfe4dc] bg-[#f2f7f4] px-2.5 py-0.5 text-xs font-semibold text-[#173d3b]">
                                  {item.entityType === 'ARTICULO'
                                    ? 'Artículo'
                                    : 'Biblioteca'}
                                </span>
                                {item.specialtyName && (
                                  <span className="truncate text-xs text-[#355d55]">
                                    {item.specialtyName}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 truncate text-sm font-semibold text-[#102f2d]">
                                {item.title}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-xl bg-[#e1f3eb] px-3 py-1 font-data text-sm font-bold text-[#07584f]">
                              {item.downloads}
                            </span>
                          </div>
                          <svg
                            viewBox="0 0 100 5"
                            preserveAspectRatio="none"
                            aria-hidden="true"
                            className="h-1.5 w-full overflow-hidden rounded-full bg-[#edf5f1]"
                          >
                            <rect
                              x="0"
                              y="0"
                              width={Math.max(6, pct)}
                              height="5"
                              rx="2.5"
                              className="fill-[#087d70]"
                            />
                          </svg>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </section>
          </>
        )
      )}
    </div>
  );
};
