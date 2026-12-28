import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from './cn';

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
  /** Quantos números mostrar ao redor da página atual. */
  siblingCount?: number;
}

function buildPages(page: number, totalPages: number, siblingCount: number): (number | 'gap')[] {
  const totalSlots = siblingCount * 2 + 5;

  if (totalPages <= totalSlots) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const left = Math.max(2, page - siblingCount);
  const right = Math.min(totalPages - 1, page + siblingCount);
  const pages: (number | 'gap')[] = [1];

  if (left > 2) pages.push('gap');
  for (let index = left; index <= right; index += 1) pages.push(index);
  if (right < totalPages - 1) pages.push('gap');
  pages.push(totalPages);

  return pages;
}

/** Números em terracota/sálvia são reservados a estados; a página atual usa preenchimento sálvia. */
export const Pagination: React.FC<PaginationProps> = ({
  page,
  totalPages,
  onPageChange,
  className,
  siblingCount = 1,
}) => {
  if (totalPages <= 1) return null;

  const pages = buildPages(page, totalPages, siblingCount);

  return (
    <nav className={cn('flex items-center gap-1', className)} aria-label="Paginação">
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label="Página anterior"
        className={cn(
          'flex h-7 items-center gap-1 rounded-md border px-2 text-[13px] transition-colors',
          page <= 1
            ? 'cursor-not-allowed border-dashed border-line-strong text-ink-3'
            : 'border-line-strong font-medium text-ink-2 hover:border-line-hover',
        )}
      >
        <ChevronLeft className="size-3.5" aria-hidden />
        <span className="hidden sm:inline">Anterior</span>
      </button>

      <ul className="flex items-center gap-1">
        {pages.map((item, index) =>
          item === 'gap' ? (
            <li key={`gap-${index}`} className="px-1 text-[13px] text-ink-3" aria-hidden>
              …
            </li>
          ) : (
            <li key={item}>
              <button
                type="button"
                onClick={() => onPageChange(item)}
                aria-label={`Ir para a página ${item}`}
                aria-current={item === page ? 'page' : undefined}
                className={cn(
                  'tabular flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-[13px] transition-colors',
                  item === page
                    ? 'bg-sage-fill font-semibold text-sage-deep'
                    : 'font-medium text-ink-2 hover:bg-surface-hover',
                )}
              >
                {item}
              </button>
            </li>
          ),
        )}
      </ul>

      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Próxima página"
        className={cn(
          'flex h-7 items-center gap-1 rounded-md border px-2 text-[13px] transition-colors',
          page >= totalPages
            ? 'cursor-not-allowed border-dashed border-line-strong text-ink-3'
            : 'border-line-strong font-medium text-ink-2 hover:border-line-hover',
        )}
      >
        <span className="hidden sm:inline">Próxima</span>
        <ChevronRight className="size-3.5" aria-hidden />
      </button>
    </nav>
  );
};

