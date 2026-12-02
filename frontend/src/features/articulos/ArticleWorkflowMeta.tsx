import {
  AlertCircle,
  BookMarked,
  Bot,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  MessageSquare,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  getArticuloPdfUrl,
  type AIReport,
  type ArticleState,
  type ArticleVersion,
  type ReviewVerdict,
} from '../../api/articulos.api';
import { formatDateTime } from '../../utils/formatDate';

const stateConfig: Record<
  ArticleState,
  { label: string; className: string }
> = {
  BORRADOR: {
    label: 'Borrador',
    className: 'bg-slate-100 text-slate-700',
  },
  PENDIENTE: {
    label: 'Pendiente DDI',
    className: 'bg-[#fff0cf] text-[#85500b]',
  },
  EN_REVISION: {
    label: 'En revisión (Comité)',
    className: 'bg-[#dcecf4] text-[#28677c]',
  },
  REVISION_MENOR: {
    label: 'Aprobado con correcciones',
    className: 'bg-amber-100 text-amber-900',
  },
  REVISION_MAYOR: {
    label: 'Requiere correcciones',
    className: 'bg-amber-100 text-amber-900',
  },
  PENDIENTE_DECISION: {
    label: 'Pendiente de decisión',
    className: 'bg-violet-100 text-violet-800',
  },
  APROBADO: {
    label: 'Aprobado para publicación',
    className: 'bg-[#d7f2e6] text-[#126443]',
  },
  ACEPTADO: {
    label: 'Aprobado para publicación',
    className: 'bg-[#d7f2e6] text-[#126443]',
  },
  RECHAZADO: {
    label: 'Rechazado',
    className: 'bg-rose-100 text-rose-800',
  },
  PUBLICADO: {
    label: 'Publicado',
    className: 'bg-[#087d70] text-white',
  },
};

const verdictConfig: Record<
  ReviewVerdict,
  { label: string; className: string }
> = {
  APROBAR: {
    label: 'Aprobado sin cambios',
    className: 'bg-[#d7f2e6] text-[#126443]',
  },
  APROBAR_CON_CORRECCIONES: {
    label: 'Aprobado con correcciones',
    className: 'bg-amber-100 text-amber-900',
  },
  RECHAZAR: {
    label: 'Rechazado',
    className: 'bg-rose-100 text-rose-800',
  },
};

const PROVIDER_LABELS: Record<string, string> = {
  internal_corpus: 'Corpus HIEF',
  openalex: 'OpenAlex',
  crossref: 'Crossref',
  europe_pmc: 'Europe PMC',
  open_web: 'Web abierta',
  uploaded: 'PDF cargado',
  synthetic: 'Sintética',
};

const apiRoot = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api')
  .replace(/\/api\/?$/, '')
  .replace(/\/$/, '');

const resolveSafeSourceUrl = (url: string | null | undefined): string | null => {
  if (!url) return null;
  if (url.startsWith('https://') || url.startsWith('http://')) {
    return url;
  }
  if (url.startsWith('/')) {
    return apiRoot ? `${apiRoot}${url}` : url;
  }
  return null;
};

export function ArticleStateBadge({ state }: { state: ArticleState }) {
  const config = stateConfig[state] ?? {
    label: state.replace(/_/g, ' '),
    className: 'bg-[#e5edf0] text-[#415e68]',
  };
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[10px] font-semibold ${config.className}`}
    >
      {config.label}
    </span>
  );
}

export function VerdictBadge({ verdict }: { verdict: ReviewVerdict }) {
  const config = verdictConfig[verdict];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${config.className}`}
    >
      {verdict === 'APROBAR' ? (
        <CheckCircle2 size={12} />
      ) : verdict === 'RECHAZAR' ? (
        <XCircle size={12} />
      ) : (
        <Clock size={12} />
      )}
      {config.label}
    </span>
  );
}

export function AiPreliminaryCard({
  report,
  onReanalyze,
  reanalyzing = false,
}: {
  report: AIReport | null | undefined;
  onReanalyze?: () => void;
  reanalyzing?: boolean;
}) {
  if (!report) {
    return (
      <div className="rounded-xl border border-dashed border-[#b9d8ca] bg-[#f5fbf8] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-[#385f56]">
            <Bot size={15} className="text-[#087d70]" />
            Análisis automático de similitud (IA)
          </div>
          {onReanalyze && (
            <button
              type="button"
              disabled={reanalyzing}
              onClick={onReanalyze}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#b9d8ca] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#087366] transition hover:bg-[#e7f4ee] disabled:opacity-50"
            >
              {reanalyzing ? (
                <Loader2 className="animate-spin" size={12} />
              ) : (
                <RefreshCw size={12} />
              )}
              {reanalyzing ? 'Analizando...' : 'Analizar ahora'}
            </button>
          )}
        </div>
        <p className="mt-1.5 text-[11px] leading-5 text-[#58786f]">
          El análisis automático de similitud todavía está en proceso o pendiente para esta versión. Se actualizará aquí al completarse (o podés ejecutarlo manualmente).
        </p>
      </div>
    );
  }

  const findings = Array.isArray(report.findings) ? report.findings : [];
  const warnings = Array.isArray(report.warnings) ? report.warnings : [];
  const queriedProviders = Array.isArray(report.queriedProviders)
    ? report.queriedProviders
    : [];
  const exactCount = findings.filter((item) => item.matchType === 'exact').length;
  const lexicalCount = findings.length - exactCount;

  const isError = report.status === 'error';
  const isNotEvaluable = report.status === 'not_evaluable';

  const containerClass = isError
    ? 'border-rose-200 bg-rose-50/70'
    : isNotEvaluable
      ? 'border-amber-200 bg-amber-50/60'
      : 'border-[#b9e2d2] bg-[#f1faf6]';

  return (
    <div className={`rounded-xl border p-4 ${containerClass}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#07584f]">
          {isError ? (
            <AlertCircle size={15} className="text-rose-700" />
          ) : isNotEvaluable ? (
            <AlertCircle size={15} className="text-amber-700" />
          ) : (
            <Sparkles size={15} />
          )}
          <span className={isError ? 'text-rose-900' : isNotEvaluable ? 'text-amber-900' : 'text-[#07584f]'}>
            Análisis de similitud asistido (apoyo editorial)
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              isError
                ? 'bg-rose-100 text-rose-800'
                : isNotEvaluable
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-[#d7f2e6] text-[#07584f]'
            }`}
          >
            {isError
              ? 'Error de servicio'
              : isNotEvaluable
                ? 'No evaluable'
                : findings.length > 0
                  ? `${findings.length} coincidencia(s)`
                  : 'Sin coincidencias'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-data text-[10px] text-[#52766d]">
            {formatDateTime(report.analyzedAt)}
          </span>
          {onReanalyze && (
            <button
              type="button"
              disabled={reanalyzing}
              onClick={onReanalyze}
              className="inline-flex items-center gap-1 rounded-lg border border-[#b9d8ca] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#087366] transition hover:bg-[#e7f4ee] disabled:opacity-50"
            >
              {reanalyzing ? (
                <Loader2 className="animate-spin" size={11} />
              ) : (
                <RefreshCw size={11} />
              )}
              {reanalyzing ? 'Analizando...' : isError ? 'Reintentar' : 'Re-analizar'}
            </button>
          )}
        </div>
      </div>

      <p
        className={`mt-2 text-xs leading-5 ${
          isError ? 'text-rose-800' : isNotEvaluable ? 'text-amber-900' : 'text-[#244f47]'
        }`}
      >
        {report.message}
      </p>

      {!isError && (
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <div className="rounded-lg border border-[#d5e6df] bg-white px-3 py-2">
            <p className="text-[10px] text-[#58786f]">Coincidencias literales</p>
            <p className="font-data mt-0.5 text-xs font-semibold text-[#173d3b]">
              {exactCount}
            </p>
          </div>
          <div className="rounded-lg border border-[#d5e6df] bg-white px-3 py-2">
            <p className="text-[10px] text-[#58786f]">Similitudes léxicas</p>
            <p className="font-data mt-0.5 text-xs font-semibold text-[#173d3b]">
              {lexicalCount}
            </p>
          </div>
          <div className="rounded-lg border border-[#d5e6df] bg-white px-3 py-2">
            <p className="text-[10px] text-[#58786f]">Fuentes evaluadas</p>
            <p className="font-data mt-0.5 text-xs font-semibold text-[#173d3b]">
              {report.sourcesEvaluated}
            </p>
          </div>
        </div>
      )}

      {queriedProviders.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-semibold text-[#52766d]">Fuentes:</span>
          {queriedProviders.map((provider) => (
            <span
              key={provider}
              className="rounded-full border border-[#cfe4dc] bg-white px-2 py-0.5 text-[10px] font-medium text-[#385f56]"
            >
              {PROVIDER_LABELS[provider] ?? provider}
            </span>
          ))}
        </div>
      )}

      {warnings.map((warning) => (
        <p
          key={warning}
          className="mt-2 rounded-lg bg-[#fff7e6] px-2.5 py-1.5 text-[11px] text-[#85500b]"
        >
          {warning}
        </p>
      ))}

      {findings.length > 0 && (
        <details className="mt-3 rounded-lg border border-[#d5e6df] bg-white px-3 py-2">
          <summary className="cursor-pointer text-[11px] font-semibold text-[#07584f]">
            Ver detalle de coincidencias ({findings.length})
          </summary>
          <div className="mt-2.5 space-y-2.5">
            {findings.slice(0, 10).map((finding, index) => {
              const safeUrl = resolveSafeSourceUrl(finding.sourceUrl);
              return (
                <div
                  key={`${finding.sourceLabel}-${finding.sourcePage}-${index}`}
                  className="rounded-lg border border-[#e3eee9] bg-[#f8fcfa] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#d7f2e6] px-2 py-0.5 text-[10px] font-semibold text-[#07584f]">
                        {PROVIDER_LABELS[finding.provider] ?? finding.provider}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          finding.matchType === 'exact'
                            ? 'bg-[#fce8e6] text-[#9b2c25]'
                            : 'bg-[#fff3d6] text-[#85500b]'
                        }`}
                      >
                        {finding.matchType === 'exact'
                          ? 'Coincidencia literal'
                          : `Similitud léxica · ${finding.similarityScore}%`}
                      </span>
                      {finding.isCited && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f0ff] px-2 py-0.5 text-[10px] font-semibold text-[#1e4d8c]">
                          <BookMarked size={10} /> Citada en bibliografía
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-[#52766d]">
                      <span>
                        Pág. obj. {finding.targetPage} · fuente {finding.sourcePage}
                      </span>
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#087d70] hover:underline"
                        >
                          Fuente <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] font-semibold text-[#173d3b]">
                    {finding.sourceLabel}
                    {finding.year ? ` (${finding.year})` : ''}
                  </p>
                  <blockquote className="mt-1.5 border-l-2 border-[#82c4a9] pl-2.5 text-[11px] leading-relaxed text-[#244f47]">
                    “{finding.excerpt}”
                  </blockquote>
                  {finding.sourceExcerpt && finding.matchType !== 'exact' && (
                    <blockquote className="mt-1 border-l-2 border-[#cfe4dc] pl-2.5 text-[11px] leading-relaxed text-[#52766d]">
                      Fuente: “{finding.sourceExcerpt}”
                    </blockquote>
                  )}
                </div>
              );
            })}
            {findings.length > 10 && (
              <p className="text-[10px] text-[#58786f]">
                Se muestran las 10 coincidencias principales de {findings.length}.
              </p>
            )}
          </div>
        </details>
      )}

      <p className="mt-2.5 border-t border-[#d5e6df]/70 pt-2 text-[10px] leading-4 text-[#58786f]">
        {report.disclaimer}
      </p>
    </div>
  );
}

export function VersionHistoryPanel({
  articleId,
  versions,
  showReviewerNames = false,
}: {
  articleId: number;
  versions: ArticleVersion[];
  showReviewerNames?: boolean;
}) {
  if (versions.length === 0) {
    return (
      <p className="text-xs text-[#58786f]">
        No hay versiones cargadas para este manuscrito.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {versions.map((version, idx) => {
        const isLatest = idx === 0;
        return (
          <div
            key={version.id}
            className={`rounded-xl border p-4 ${
              isLatest
                ? 'border-[#a7d5c3] bg-[#f7fcf9]'
                : 'border-[#dcebe5] bg-white'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="font-data rounded-md bg-[#087d70] px-2 py-0.5 text-[10px] font-semibold text-white">
                  v{version.version_number}
                </span>
                {isLatest && (
                  <span className="rounded-full bg-[#d7f2e6] px-2 py-0.5 text-[10px] font-semibold text-[#07584f]">
                    Versión vigente
                  </span>
                )}
                <span className="text-[11px] text-[#58786f]">
                  {formatDateTime(version.createdAt)}
                </span>
              </div>
              {version.pdf_path && (
                <a
                  href={getArticuloPdfUrl(articleId, version.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#b9d8ca] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#087366] transition hover:bg-[#e7f4ee]"
                >
                  <FileText size={13} />
                  Ver PDF v{version.version_number}
                </a>
              )}
            </div>

            {version.version_number >= 2 && version.body_text && (
              <div className="mt-3 rounded-lg border border-[#dcebe5] bg-white p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#52766d]">
                  Nota de corrección del autor
                </p>
                <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#244f47]">
                  {version.body_text}
                </p>
              </div>
            )}

            {!isLatest && version.ai_report && (
              <div className="mt-3">
                <AiPreliminaryCard report={version.ai_report} />
              </div>
            )}

            {version.reviews.length > 0 && (
              <div className="mt-3 space-y-2.5 border-t border-[#e3eee9] pt-3">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#52766d]">
                  <MessageSquare size={12} />
                  Dictámenes del Comité ({version.reviews.length})
                </p>
                {version.reviews.map((review) => (
                  <div
                    key={review.id}
                    className="rounded-lg border border-[#dcebe5] bg-white p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#173d3b]">
                        {showReviewerNames && review.reviewerName
                          ? `${review.reviewerLabel} (${review.reviewerName})`
                          : review.reviewerLabel}
                        {review.isOwnReview ? ' · Tu evaluación' : ''}
                      </span>
                      <VerdictBadge verdict={review.verdict} />
                    </div>
                    {review.observations.length > 0 && (
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#244f47]">
                        {review.observations.map((obs, obsIdx) => (
                          <li key={obsIdx}>{obs}</li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#45665f]">
                      {review.comments}
                    </p>
                    <p className="mt-2 text-[10px] text-[#78918a]">
                      {formatDateTime(review.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
