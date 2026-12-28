import React from 'react';
import { cn } from './cn';

export interface Column<T> {
  key: string;
  header: React.ReactNode;
  /** Célula da linha. */
  render: (row: T) => React.ReactNode;
  /** Largura fixa em px (recomendado em tabelas ao lado de painel). */
  width?: number;
  align?: 'left' | 'right';
  /** Classes extras do cabeçalho (ex.: hidden lg:table-cell). */
  headerClassName?: string;
  cellClassName?: string;
}

export type TableDensity = 'compact' | 'default' | 'roomy';

const densityRowClass: Record<TableDensity, string> = {
  compact: 'h-9',
  default: 'h-10',
  roomy: 'h-12',
};

export interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  getRowId: (row: T) => string;
  /** Linha selecionada recebe o preenchimento sálvia. */
  selectedId?: string | null;
  onRowClick?: (row: T) => void;
  density?: TableDensity;
  /** Ações reveladas ao passar o mouse / focar a linha. */
  renderRowActions?: (row: T) => React.ReactNode;
  rowActionsWidth?: number;
  emptyMessage?: string;
  className?: string;
  /** Fixed evita truncamentos inesperados quando a tabela fica ao lado de um painel. */
  layout?: 'auto' | 'fixed';
  caption?: string;
}

export function DataTable<T>({
  columns,
  rows,
  getRowId,
  selectedId,
  onRowClick,
  density = 'default',
  renderRowActions,
  rowActionsWidth = 88,
  emptyMessage = 'Nenhum registro encontrado.',
  className,
  layout = 'auto',
  caption,
}: DataTableProps<T>) {
  const hasActions = Boolean(renderRowActions);

  return (
    <div className={cn('overflow-x-auto scroll-thin', className)}>
      <table
        className={cn(
          'w-full border-collapse text-left',
          layout === 'fixed' && 'table-fixed',
        )}
      >
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <colgroup>
          {columns.map((column) => (
            <col key={column.key} style={column.width ? { width: column.width } : undefined} />
          ))}
          {hasActions ? <col style={{ width: rowActionsWidth }} /> : null}
        </colgroup>

        <thead>
          <tr className="h-8 bg-surface-muted text-[12px] font-medium uppercase tracking-[0.04em] text-ink-3">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  'border-b border-line px-2 font-medium whitespace-nowrap',
                  'first:pl-4 last:pr-4',
                  column.align === 'right' && 'text-right',
                  column.headerClassName,
                )}
              >
                {column.header}
              </th>
            ))}
            {hasActions ? (
              <th
                scope="col"
                className="border-b border-line pl-2 pr-4 text-right font-medium whitespace-nowrap"
              >
                Ações
              </th>
            ) : null}
          </tr>
        </thead>

        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length + (hasActions ? 1 : 0)}
                className="border-b border-line px-4 py-10 text-center text-[13px] text-ink-3"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row) => {
              const id = getRowId(row);
              const isSelected = selectedId === id;
              const isInteractive = Boolean(onRowClick);

              return (
                <tr
                  key={id}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={
                    onRowClick
                      ? (event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onRowClick(row);
                          }
                        }
                      : undefined
                  }
                  tabIndex={isInteractive ? 0 : undefined}
                  aria-selected={isInteractive ? isSelected : undefined}
                  className={cn(
                    'group border-b border-line last:border-b-0',
                    densityRowClass[density],
                    isInteractive && 'cursor-pointer',
                    isSelected
                      ? 'bg-sage-fill'
                      : 'hover:bg-surface-muted focus-visible:bg-surface-muted',
                  )}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={cn(
                        'px-2 align-middle text-[13px]',
                        'first:pl-4 last:pr-4',
                        column.align === 'right' && 'text-right tabular',
                        isSelected ? 'text-sage-deep' : 'text-ink-2',
                        column.cellClassName,
                      )}
                    >
                      {column.render(row)}
                    </td>
                  ))}
                  {hasActions ? (
                    <td className="pl-2 pr-4 text-right align-middle">
                      <div className="flex items-center justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 group-aria-selected:opacity-100">
                        {renderRowActions?.(row)}
                      </div>
                    </td>
                  ) : null}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export interface TableFooterProps {
  /** Ex.: "1–10 de 26". */
  rangeLabel: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

export const TableFooter: React.FC<TableFooterProps> = ({ rangeLabel, children, className }) => (
  <div
    className={cn(
      'flex h-12 shrink-0 items-center justify-between gap-3 border-t border-line px-4',
      className,
    )}
  >
    <span className="tabular text-[13px] text-ink-3">{rangeLabel}</span>
    {children}
  </div>
);
