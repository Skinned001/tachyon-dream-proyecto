import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationBarProps {
  currentPage: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
  ariaLabel?: string;
  itemLabel?: string;
  className?: string;
}

export function PaginationBar({
  currentPage,
  totalItems,
  itemsPerPage,
  onPageChange,
  ariaLabel = 'Paginación',
  itemLabel = 'resultados',
  className = 'mt-6',
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  if (totalItems === 0 || totalPages <= 1) {
    return null;
  }

  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = (safePage - 1) * itemsPerPage + 1;
  const end = Math.min(safePage * itemsPerPage, totalItems);

  const visiblePages = Array.from(
    { length: totalPages },
    (_, index) => index + 1,
  ).filter(
    (page) =>
      page === 1 || page === totalPages || Math.abs(page - safePage) <= 1,
  );

  return (
    <nav
      aria-label={ariaLabel}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#cfe4dc] bg-[#f7fbf9] px-4 py-3 ${className}`}
    >
      <span className="text-sm font-medium text-[#526e68]">
        Mostrando{' '}
        <strong className="text-[#173d3b]">
          {start}–{end}
        </strong>{' '}
        de <strong className="text-[#173d3b]">{totalItems}</strong> {itemLabel}{' '}
        · Página <strong className="text-[#173d3b]">{safePage}</strong> de{' '}
        <strong className="text-[#173d3b]">{totalPages}</strong>
      </span>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#cfe4dc] bg-white px-3 text-xs font-semibold text-[#173d3b] transition hover:bg-[#e7f4ee] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <ChevronLeft size={15} /> Anterior
        </button>

        {visiblePages.map((page, index) => {
          const prevPage = visiblePages[index - 1];
          const showEllipsis = prevPage !== undefined && page - prevPage > 1;
          return (
            <span key={page} className="inline-flex items-center gap-1.5">
              {showEllipsis && (
                <span className="px-1 text-sm text-[#668079]">…</span>
              )}
              <button
                type="button"
                onClick={() => onPageChange(page)}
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
          onClick={() => onPageChange(safePage + 1)}
          className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#cfe4dc] bg-white px-3 text-xs font-semibold text-[#173d3b] transition hover:bg-[#e7f4ee] disabled:cursor-not-allowed disabled:opacity-45"
        >
          Siguiente <ChevronRight size={15} />
        </button>
      </div>
    </nav>
  );
}
