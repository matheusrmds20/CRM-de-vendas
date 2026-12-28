import React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../ui/cn';
import { formatCurrency } from '../leads/lead-format';

export interface KpiStripProps {
  totalLeads: number;
  openLeads: number;
  openValue: number;
  openAverage: number;
  pendingProposalsCount: number;
  pendingProposalsLeads: number;
  pendingProposalsValue: number;
  acceptedProposalsValue: number;
}

const cellClass = 'flex flex-col justify-center border-r border-line px-4';

/**
 * Faixa de indicadores como uma única superfície com divisórias.
 * Célula hero (terracota) com o número em 36px; as demais em ink.
 */
export const KpiStrip: React.FC<KpiStripProps> = ({
  totalLeads,
  openLeads,
  openValue,
  openAverage,
  pendingProposalsCount,
  pendingProposalsLeads,
  pendingProposalsValue,
  acceptedProposalsValue,
}) => (
  <div className="grid h-[88px] shrink-0 grid-cols-4 overflow-hidden rounded-lg border border-line bg-surface">
    <Link
      to="/leads"
      className="flex flex-col justify-center bg-terra px-4 text-white transition-colors hover:bg-terra-hover"
    >
      <span className="text-[13px] font-medium leading-[18px] text-white/85">Leads abertos</span>
      <span className="tabular flex items-baseline gap-1.5">
        <span className="text-[36px] font-semibold leading-10 tracking-[-0.02em]">{openLeads}</span>
        <span className="text-[13px] leading-[18px] text-white/75">
          de {totalLeads} no período
        </span>
      </span>
    </Link>

    <div className={cn(cellClass, 'border-b-0')}>
      <span className="text-[13px] font-medium leading-[18px] text-ink-2">
        Valor estimado em aberto
      </span>
      <span className="tabular mt-1 flex items-baseline gap-1.5">
        <span className="text-[24px] font-semibold leading-[30px] tracking-[-0.01em] text-ink">
          {formatCurrencyCompact(openValue)}
        </span>
      </span>
      <span className="tabular text-[13px] leading-4 text-ink-3">
        média de {formatCurrencyCompact(openAverage)} por lead
      </span>
    </div>

    <div className={cellClass}>
      <span className="text-[13px] font-medium leading-[18px] text-ink-2">
        Propostas pendentes
      </span>
      <span className="tabular mt-1 flex items-baseline gap-1.5">
        <span className="text-[24px] font-semibold leading-[30px] tracking-[-0.01em] text-ink">
          {pendingProposalsCount}
        </span>
      </span>
      <span className="text-[13px] leading-4 text-ink-3">
        em {pendingProposalsLeads} {pendingProposalsLeads === 1 ? 'lead' : 'leads'}
      </span>
    </div>

    <div className="flex flex-col justify-center px-4">
      <span className="text-[13px] font-medium leading-[18px] text-ink-2">
        Valor de propostas pendentes
      </span>
      <span className="tabular mt-1 flex items-baseline gap-1.5">
        <span className="text-[24px] font-semibold leading-[30px] tracking-[-0.01em] text-ink">
          {formatCurrencyCompact(pendingProposalsValue)}
        </span>
      </span>
      <span className="tabular text-[13px] leading-4 text-ink-3">
        Aceitas no período: {formatCurrencyCompact(acceptedProposalsValue)}
      </span>
    </div>
  </div>
);

/** R$ 1.284.500 — sem centavos nos indicadores (como nas referências). */
function formatCurrencyCompact(value: number): string {
  return formatCurrency(value).replace(/,00$/, '');
}
