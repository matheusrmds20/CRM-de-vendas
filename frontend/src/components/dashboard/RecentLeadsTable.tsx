import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Building2 } from 'lucide-react';
import { Panel } from '../ui/Panel';
import { StatusDot } from '../ui/StatusDot';
import { cn } from '../ui/cn';
import { leadDisplayStatus, type LeadRecord } from '../leads/lead-types';
import { formatCurrency, formatShortDate, displayUserName } from '../leads/lead-format';

export interface RecentLeadsTableProps {
  leads: LeadRecord[];
  companyName: (companyId: number | null) => string;
  ownerName: (userId: number | null) => string;
  linkedCompanies: number;
  onSelect: (lead: LeadRecord) => void;
}

/** Tabela "Leads recentes" do dashboard — clique abre o lead na tela de Leads. */
export const RecentLeadsTable: React.FC<RecentLeadsTableProps> = ({
  leads,
  companyName,
  ownerName,
  linkedCompanies,
  onSelect,
}) => (
  <Panel as="section" className="flex shrink-0 flex-col">
    <div className="flex h-11 shrink-0 items-center justify-between border-b border-line px-4">
      <div className="flex items-center gap-3">
        <h2 className="text-[14px] font-semibold leading-5 text-ink">Leads recentes</h2>
        <button
          type="button"
          onClick={() => {
            if (leads[0]) onSelect(leads[0]);
          }}
          title="Ver empresa do lead mais recente"
          className="flex h-6 items-center gap-1.5 rounded-md border border-line px-2 text-[13px] text-ink-2 transition-colors hover:border-line-hover hover:text-ink"
        >
          <Building2 className="size-3.5 text-ink-3" aria-hidden />
          Empresas vinculadas
          <span className="tabular rounded bg-surface-hover px-1.5 text-[12px] leading-4 text-ink-2">
            {linkedCompanies}
          </span>
          <ChevronRight className="size-3.5 text-ink-3" aria-hidden />
        </button>
      </div>
      <Link
        to="/leads"
        className="text-[13px] font-medium text-ink-2 hover:text-ink hover:underline"
      >
        Ver todos os leads
      </Link>
    </div>

    <div className="overflow-x-auto scroll-thin">
      <table className="w-full table-fixed border-collapse text-left">
        <colgroup>
          <col style={{ width: '27%' }} />
          <col style={{ width: '22%' }} />
          <col style={{ width: '16%' }} />
          <col style={{ width: '14%' }} />
          <col style={{ width: '12%' }} />
          <col style={{ width: '9%' }} />
        </colgroup>
        <thead>
          <tr className="h-8 bg-surface-muted text-[12px] font-medium uppercase tracking-[0.04em] text-ink-3">
            <th scope="col" className="border-b border-line px-4 font-medium">
              Lead
            </th>
            <th scope="col" className="border-b border-line px-2 font-medium">
              Empresa
            </th>
            <th scope="col" className="border-b border-line px-2 font-medium">
              Responsável
            </th>
            <th scope="col" className="border-b border-line px-2 font-medium">
              Etapa
            </th>
            <th scope="col" className="border-b border-line px-2 text-right font-medium">
              Valor estimado
            </th>
            <th scope="col" className="whitespace-nowrap border-b border-line px-4 text-right font-medium">
              Criado em
            </th>
          </tr>
        </thead>
        <tbody>
          {leads.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-4 py-8 text-center text-[13px] text-ink-3">
                Nenhum lead no período selecionado.
              </td>
            </tr>
          ) : (
            leads.map((lead) => (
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
                className="h-9 cursor-pointer border-b border-line last:border-b-0 hover:bg-surface-muted focus-visible:bg-surface-muted"
              >
                <td className="truncate px-4 text-[13px]">
                  <span className="font-medium text-ink">{lead.name}</span>
                  {lead.subject ? (
                    <span className="text-ink-3"> · {lead.subject}</span>
                  ) : null}
                </td>
                <td className="truncate px-2 text-[13px] text-ink-2" title={companyName(lead.company_id)}>
                  {companyName(lead.company_id)}
                </td>
                <td className="truncate px-2 text-[13px] text-ink-2" title={ownerName(lead.user_id)}>
                  {displayUserName(ownerName(lead.user_id))}
                </td>
                <td className="px-2">
                  <StatusDot status={leadDisplayStatus(lead)} />
                </td>
                <td className={cn('tabular whitespace-nowrap px-2 text-right text-[13px] font-medium text-ink')}>
                  {formatCurrency(lead.estimated_value)}
                </td>
                <td className="tabular whitespace-nowrap px-4 text-right text-[13px] text-ink-3">
                  {formatShortDate(lead.created_at)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </Panel>
);
