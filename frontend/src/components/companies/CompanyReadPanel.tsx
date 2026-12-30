import React from 'react';
import { ChevronDown, ChevronUp, Mail, MessageSquare, Phone, Calendar, Ellipsis } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Panel } from '../ui/Panel';
import { StatusDot } from '../ui/StatusDot';
import { cn } from '../ui/cn';
import { formatCnpj, formatDate } from './company-format';
import type { CompanyActivityRow, CompanyLeadRow } from './useCompanyDirectory';
import { formatCurrency } from '../leads/lead-format';
import type { CompanyApiResponse } from '../../services/companies.service';
import type { ActivityTypeApi } from '../../services/activities.service';
import { leadDisplayStatus } from '../leads/lead-types';
import { COMPANY_STATUS_LABELS } from '../../schemas/company.schema';

export interface CompanyReadPanelProps {
  company: CompanyApiResponse;
  leads: CompanyLeadRow[];
  activities: CompanyActivityRow[];
  isLoadingLeads: boolean;
  leadsError: string | null;
  canGoPrevious: boolean;
  canGoNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onOpenLead: (leadId: number) => void;
  className?: string;
}

const ACTIVITY_ICONS: Record<ActivityTypeApi, LucideIcon> = {
  call: Phone,
  meeting: Calendar,
  email: Mail,
  whatsapp: MessageSquare,
  other: Ellipsis,
};

/**
 * Painel de leitura da empresa selecionada: dados cadastrais, leads
 * vinculados (com total) e últimas atividades dos leads. Sem ações de escrita.
 */
export const CompanyReadPanel: React.FC<CompanyReadPanelProps> = ({
  company,
  leads,
  activities,
  isLoadingLeads,
  leadsError,
  canGoPrevious,
  canGoNext,
  onPrevious,
  onNext,
  onOpenLead,
  className,
}) => {
  const totalValue = leads.reduce((sum, lead) => sum + Number(lead.estimated_value ?? 0), 0);
  const isActive = company.is_active;

  return (
    <Panel as="aside" className={cn('flex min-w-0 flex-1 flex-col overflow-hidden', className)} aria-label={`Dados de ${company.name}`}>
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-5 pb-3.5 pt-4">
        <div className="min-w-0">
          <h2 className="truncate text-[18px] font-semibold leading-[26px] text-ink" title={company.name}>
            {company.name}
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-[13px] leading-[18px] text-ink-2">
            <span
              className={cn('inline-block size-2 shrink-0 rounded-full', isActive ? 'bg-sage' : 'bg-lost')}
              aria-hidden
            />
            {isActive ? 'Ativo' : 'Inativo'}
            <span className="text-ink-3" aria-hidden>·</span>
            <span>{COMPANY_STATUS_LABELS[company.status] ?? company.status}</span>
            {company.sector ? (
              <>
                <span className="text-ink-3" aria-hidden>·</span>
                <span className="truncate capitalize">{company.sector}</span>
              </>
            ) : null}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onPrevious}
            disabled={!canGoPrevious}
            aria-label="Empresa anterior"
            title="Empresa anterior"
            className="flex size-[30px] items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-surface-hover hover:text-ink disabled:pointer-events-none disabled:opacity-40"
          >
            <ChevronUp className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={!canGoNext}
            aria-label="Próxima empresa"
            title="Próxima empresa"
            className="flex size-[30px] items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-surface-hover hover:text-ink disabled:pointer-events-none disabled:opacity-40"
          >
            <ChevronDown className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin px-5 py-4">
        <dl className="grid grid-cols-3 gap-x-4">
          <div>
            <dt className="text-[12px] font-medium uppercase tracking-[0.04em] text-ink-3">CNPJ</dt>
            <dd className="tabular mt-0.5 text-[14px] text-ink">{formatCnpj(company.cnpj)}</dd>
          </div>
          <div>
            <dt className="text-[12px] font-medium uppercase tracking-[0.04em] text-ink-3">Criado em</dt>
            <dd className="tabular mt-0.5 text-[14px] text-ink">{formatDate(company.created_at)}</dd>
          </div>
          <div>
            <dt className="text-[12px] font-medium uppercase tracking-[0.04em] text-ink-3">
              Atualizado em
            </dt>
            <dd className="tabular mt-0.5 text-[14px] text-ink">
              {formatDate(company.updated_at ?? company.created_at)}
            </dd>
          </div>
        </dl>

        <section className="mt-[18px] border-t border-line pt-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold leading-5 text-ink">Leads vinculados</h3>
            <span className="tabular text-[13px] text-ink-3">
              {leads.length} {leads.length === 1 ? 'lead' : 'leads'}
            </span>
          </div>

          {leadsError ? (
            <p className="mt-2 text-[13px] text-ink-3">{leadsError}</p>
          ) : isLoadingLeads ? (
            <p className="mt-2 text-[13px] text-ink-3">Carregando leads...</p>
          ) : leads.length === 0 ? (
            <p className="mt-2 text-[13px] text-ink-3">Nenhum lead vinculado a esta empresa.</p>
          ) : (
            <>
              <table className="mt-2 w-full table-fixed border-collapse text-left">
                <colgroup>
                  <col style={{ width: 172 }} />
                  <col />
                  <col style={{ width: 132 }} />
                  <col style={{ width: 118 }} />
                </colgroup>
                <thead>
                  <tr className="h-8 bg-surface-muted text-[12px] font-medium uppercase tracking-[0.04em] text-ink-3">
                    <th scope="col" className="border-b border-line pr-2 font-medium">Lead</th>
                    <th scope="col" className="border-b border-line px-2 font-medium">Assunto</th>
                    <th scope="col" className="border-b border-line px-2 font-medium">Etapa</th>
                    <th scope="col" className="border-b border-line pl-2 text-right font-medium">
                      Valor estimado
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((lead) => (
                    <tr
                      key={lead.id}
                      onClick={() => onOpenLead(lead.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          onOpenLead(lead.id);
                        }
                      }}
                      tabIndex={0}
                      className="h-9 cursor-pointer border-b border-line last:border-b-0 hover:bg-surface-muted focus-visible:bg-surface-muted"
                    >
                      <td className="truncate pr-2 text-[13px] font-medium text-ink">{lead.name}</td>
                      <td className="truncate px-2 text-[13px] text-ink-2" title={lead.subject}>
                        {lead.subject || '—'}
                      </td>
                      <td className="px-2">
                        <StatusDot status={leadDisplayStatus(lead)} />
                      </td>
                      <td className="tabular whitespace-nowrap pl-2 text-right text-[13px] font-medium text-ink">
                        {formatCurrency(lead.estimated_value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-2 flex items-baseline justify-between border-t border-line-strong pt-2.5">
                <span className="text-[13px] font-medium text-ink-2">
                  Valor estimado dos {leads.length} {leads.length === 1 ? 'lead' : 'leads'}
                </span>
                <span className="tabular text-[13px] font-semibold text-ink">
                  {formatCurrency(totalValue)}
                </span>
              </div>
            </>
          )}
        </section>

        <section className="mt-[18px] border-t border-line pt-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold leading-5 text-ink">Últimas atividades</h3>
            <span className="text-[13px] text-ink-3">Dos leads desta empresa</span>
          </div>

          {isLoadingLeads ? (
            <p className="mt-1.5 text-[13px] text-ink-3">Carregando atividades...</p>
          ) : activities.length === 0 ? (
            <p className="mt-1.5 text-[13px] text-ink-3">Nenhuma atividade registrada nos leads desta empresa.</p>
          ) : (
            <ul className="mt-1.5 flex flex-col">
              {activities.slice(0, 8).map((activity) => {
                const Icon = ACTIVITY_ICONS[activity.type] ?? ACTIVITY_ICONS.other;
                return (
                  <li
                    key={activity.id}
                    className="flex items-center gap-2.5 border-b border-line py-2 last:border-b-0"
                  >
                    <Icon className="size-[15px] shrink-0 text-ink-3" aria-hidden />
                    <span className="w-[150px] shrink-0 truncate text-[13px] text-ink">
                      {activity.typeLabel}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13px] text-ink-2" title={activity.description}>
                      {activity.description}
                    </span>
                    <span className="w-[112px] shrink-0 truncate text-[13px] text-ink-3" title={activity.author}>
                      {activity.author}
                    </span>
                    <span className="tabular w-[104px] shrink-0 text-right text-[13px] text-ink-3">
                      {activity.when}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </Panel>
  );
};
