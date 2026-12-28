import React from 'react';
import { TableFooter } from '../ui/Table';
import { Pagination } from '../ui/Pagination';
import { StatusDot } from '../ui/StatusDot';
import { cn } from '../ui/cn';
import { leadDisplayStatus, type LeadRecord } from './lead-types';
import { formatCurrency, formatShortDate } from './lead-format';

export interface LeadsTableProps {
  leads: LeadRecord[];
  selectedId: string | null;
  onSelect: (lead: LeadRecord) => void;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  companyName: (companyId: number | null) => string;
  ownerName: (userId: number | null) => string;
  /** Quando o painel está fechado, a tabela cresce e ganha a coluna Responsável. */
  showOwner?: boolean;
  className?: string;
}

export const LeadsTable: React.FC<LeadsTableProps> = ({
  leads,
  selectedId,
  onSelect,
  page,
  totalPages,
  onPageChange,
  companyName,
  ownerName,
  showOwner = false,
  className,
}) => (
  <section
    className={cn(
      'flex min-h-0 flex-col overflow-hidden rounded-lg border border-line bg-surface',
      showOwner ? 'min-w-[656px] flex-1' : 'w-[656px] shrink-0',
      className,
    )}
    aria-label="Lista de leads"
  >
    <div className="min-h-0 flex-1 overflow-y-auto scroll-thin">
      <table className="w-full table-fixed border-collapse text-left">
        <colgroup>
          <col />
          <col style={{ width: 118 }} />
          <col style={{ width: 150 }} />
          {showOwner ? <col style={{ width: 132 }} /> : null}
          <col style={{ width: 122 }} />
          <col style={{ width: 84 }} />
        </colgroup>

        <thead className="sticky top-0 z-10">
          <tr className="h-8 bg-surface-muted text-[12px] font-medium uppercase tracking-[0.02em] text-ink-3">
            <th scope="col" className="border-b border-line pl-4 pr-1.5 font-medium">
              Lead
            </th>
            <th scope="col" className="border-b border-line px-1.5 font-medium">
              Status
            </th>
            <th scope="col" className="border-b border-line px-1.5 font-medium">
              Empresa
            </th>
            {showOwner ? (
              <th scope="col" className="border-b border-line px-1.5 font-medium">
                Responsável
              </th>
            ) : null}
            <th scope="col" className="border-b border-line px-1.5 text-right font-medium">
              Valor est.
            </th>
            <th scope="col" className="whitespace-nowrap border-b border-line pl-1.5 pr-4 text-right font-medium">
              Criado em
            </th>
          </tr>
        </thead>

        <tbody>
          {leads.map((lead) => {
            const isSelected = selectedId === String(lead.id);
            const company = companyName(lead.company_id);

            return (
              <tr
                key={lead.id}
                onClick={() => onSelect(lead)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelect(lead);
                  }
                }}
                tabIndex={0}
                aria-selected={isSelected}
                className={cn(
                  'h-[46px] cursor-pointer border-b border-line last:border-b-0',
                  isSelected ? 'bg-sage-fill' : 'hover:bg-surface-muted focus-visible:bg-surface-muted',
                )}
              >
                <td className="pl-4 pr-1.5">
                  <span
                    className={cn(
                      'block truncate text-[14px] leading-[18px]',
                      isSelected ? 'font-semibold text-[#22392A]' : 'font-medium text-ink',
                    )}
                  >
                    {lead.name}
                  </span>
                  <span
                    className={cn(
                      'block truncate text-[13px] leading-4',
                      isSelected ? 'text-[#48604F]' : 'text-ink-3',
                    )}
                  >
                    {lead.subject || '—'}
                  </span>
                </td>

                <td className={cn('whitespace-nowrap px-1.5', isSelected && 'text-[#22392A]')}>
                  <StatusDot status={leadDisplayStatus(lead)} />
                </td>

                <td
                  className={cn(
                    'truncate px-1.5 text-[13px]',
                    isSelected ? 'text-[#3F5446]' : 'text-ink-2',
                  )}
                  title={company}
                >
                  {company}
                </td>

                {showOwner ? (
                  <td
                    className={cn(
                      'truncate px-1.5 text-[13px]',
                      isSelected ? 'text-[#3F5446]' : 'text-ink-2',
                    )}
                    title={ownerName(lead.user_id)}
                  >
                    {ownerName(lead.user_id)}
                  </td>
                ) : null}

                <td
                  className={cn(
                    'tabular whitespace-nowrap px-1.5 text-right text-[13px]',
                    isSelected ? 'font-semibold text-[#22392A]' : 'font-medium text-ink',
                  )}
                >
                  {formatCurrency(lead.estimated_value)}
                </td>

                <td
                  className={cn(
                    'tabular whitespace-nowrap pl-1.5 pr-4 text-right text-[13px]',
                    isSelected ? 'text-[#48604F]' : 'text-ink-3',
                  )}
                >
                  {formatShortDate(lead.created_at)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>

    <TableFooter
      rangeLabel={
        leads.length === 0
          ? 'Nenhum lead'
          : `Página ${page} de ${Math.max(1, totalPages)}`
      }
    >
      <Pagination page={page} totalPages={totalPages} onPageChange={onPageChange} />
    </TableFooter>
  </section>
);
