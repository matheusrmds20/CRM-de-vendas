import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { Panel } from '../ui/Panel';
import { cn } from '../ui/cn';
import type { LeadStatus } from '../../constants/lead-status';

export interface FunnelStage {
  status: LeadStatus;
  count: number;
  share: number;
}

export interface DashboardFunnelProps {
  funnel: FunnelStage[];
  openLeads: number;
  results: { won: number; lost: number };
  totalLeads: number;
}

const stageFillClass: Partial<Record<LeadStatus, string>> = {
  Novo: 'bg-sage-2',
  'Em Contato': 'bg-sage-2',
  Qualificado: 'bg-sage',
  Negociação: 'bg-committed',
};

/** "Funil da carteira": estágios em barras horizontais + resultado do período. */
export const DashboardFunnel: React.FC<DashboardFunnelProps> = ({
  funnel,
  openLeads,
  results,
  totalLeads,
}) => (
  <Panel as="section" className="flex min-w-0 flex-col px-4 pb-3 pt-3.5">
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 className="text-[14px] font-semibold leading-5 text-ink">Funil da carteira</h2>
        <p className="text-[13px] leading-[18px] text-ink-3">
          Status atual dos {openLeads} {openLeads === 1 ? 'lead aberto' : 'leads abertos'}
        </p>
      </div>
      <Link
        to="/leads"
        className="flex h-7 shrink-0 items-center gap-1 rounded-md px-1.5 text-[13px] font-medium text-ink-2 transition-colors hover:bg-surface-hover hover:text-ink"
      >
        Ver leads
        <ArrowUpRight className="size-3.5" aria-hidden />
      </Link>
    </div>

    <div className="mt-3 flex flex-col gap-2.5">
      {funnel.map((stage) => (
        <Link
          key={stage.status}
          to="/leads"
          state={{ status: stage.status }}
          className="group grid grid-cols-[86px_1fr_52px] items-center gap-2.5"
        >
          <span className="truncate text-[13px] font-medium text-ink-2 group-hover:text-ink">
            {stage.status}
          </span>
          <span className="relative h-3 overflow-hidden rounded-[2px] bg-surface-hover">
            <span
              className={cn('absolute inset-y-0 left-0 rounded-[2px]', stageFillClass[stage.status] ?? 'bg-sage-2')}
              style={{ width: `${Math.round(stage.share * 1000) / 10}%` }}
            />
          </span>
          <span className="tabular text-right text-[13px] font-semibold text-ink">{stage.count}</span>
        </Link>
      ))}
    </div>

    <div className="mt-1 border-t border-line pt-2">
      <div className="grid grid-cols-2 gap-4">
        <div className="flex items-baseline justify-between">
          <span className="flex items-center gap-1.5 text-[13px] text-ink-2">
            <span className="inline-block size-2 rounded-full bg-sage" aria-hidden />
            Ganho
          </span>
          <span className="tabular text-[13px] font-semibold text-ink">{results.won}</span>
        </div>
        <div className="flex items-baseline justify-between">
          <span className="flex items-center gap-1.5 text-[13px] text-ink-2">
            <span className="inline-block size-2 rounded-full bg-lost" aria-hidden />
            Perdido
          </span>
          <span className="tabular text-[13px] font-semibold text-ink">{results.lost}</span>
        </div>
      </div>
      <div className="mt-2 flex items-baseline justify-between border-t border-line pt-2">
        <span className="text-[13px] font-medium text-ink-2">Total no período</span>
        <span className="tabular text-[13px] font-semibold text-ink">
          {totalLeads} {totalLeads === 1 ? 'lead' : 'leads'}
        </span>
      </div>
    </div>
  </Panel>
);
