import React from 'react';
import { Panel } from '../ui/Panel';
import { Pagination } from '../ui/Pagination';
import { TableFooter } from '../ui/Table';
import { cn } from '../ui/cn';
import { formatCnpj, formatDayMonthYear } from './company-format';
import type { CompanyApiResponse } from '../../services/companies.service';

export interface CompaniesTableProps {
  companies: CompanyApiResponse[];
  selectedId: number | null;
  onSelect: (company: CompanyApiResponse) => void;
  total: number;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** Texto do rodapé: "1–10 de 26". */
  rangeLabel: string;
  className?: string;
}

/** Lista de contas da carteira (432px): Nome, CNPJ, Criado em. */
export const CompaniesTable: React.FC<CompaniesTableProps> = ({
  companies,
  selectedId,
  onSelect,
  total,
  page,
  totalPages,
  onPageChange,
  rangeLabel,
  className,
}) => (
  <Panel
    as="section"
    className={cn('flex min-h-0 w-[432px] shrink-0 flex-col', className)}
    aria-label="Carteira de contas"
  >
    <div className="flex h-11 shrink-0 items-center justify-between border-b border-line px-4">
      <h2 className="text-[14px] font-semibold leading-5 text-ink">Carteira de contas</h2>
      <span className="tabular rounded bg-surface-hover px-1.5 text-[12px] leading-4 text-ink-2">
        {total}
      </span>
    </div>

    <div className="min-h-0 flex-1 overflow-y-auto scroll-thin">
      <table className="w-full table-fixed border-collapse text-left">
        <colgroup>
          <col />
          <col style={{ width: 142 }} />
          <col style={{ width: 98 }} />
        </colgroup>
        <thead className="sticky top-0 z-10">
          <tr className="h-8 bg-surface-muted text-[12px] font-medium uppercase tracking-[0.04em] text-ink-3">
            <th scope="col" className="border-b border-line pl-4 pr-2 font-medium">
              Nome
            </th>
            <th scope="col" className="border-b border-line px-2 font-medium">
              CNPJ
            </th>
            <th scope="col" className="whitespace-nowrap border-b border-line pl-2 pr-3.5 text-right font-medium">
              Criado em
            </th>
          </tr>
        </thead>
        <tbody>
          {companies.map((company) => {
            const isSelected = selectedId === company.id;
            return (
              <tr
                key={company.id}
                onClick={() => onSelect(company)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelect(company);
                  }
                }}
                tabIndex={0}
                aria-selected={isSelected}
                className={cn(
                  'h-9 cursor-pointer border-b border-line last:border-b-0',
                  isSelected ? 'bg-sage-fill' : 'hover:bg-surface-muted focus-visible:bg-surface-muted',
                )}
              >
                <td className="pl-4 pr-2">
                  <span
                    className={cn(
                      'block truncate text-[13px] font-medium',
                      isSelected ? 'font-semibold text-[#22392A]' : 'text-ink',
                    )}
                    title={company.name}
                  >
                    {company.name}
                  </span>
                </td>
                <td
                  className={cn(
                    'tabular truncate px-2 text-[12.5px]',
                    isSelected ? 'text-[#3F5446]' : 'text-ink-2',
                  )}
                  title={formatCnpj(company.cnpj)}
                >
                  {formatCnpj(company.cnpj)}
                </td>
                <td
                  className={cn(
                    'tabular whitespace-nowrap pl-2 pr-3.5 text-right text-[12.5px]',
                    isSelected ? 'text-[#48604F]' : 'text-ink-3',
                  )}
                >
                  {formatDayMonthYear(company.created_at)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>

    <TableFooter rangeLabel={rangeLabel} className="h-11">
      <Pagination page={page} totalPages={totalPages} onPageChange={onPageChange} />
    </TableFooter>
  </Panel>
);
