import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, RefreshCw, User } from 'lucide-react';
import { SelectFilter } from '../components/ui/FilterBar';
import { ErrorState, LoadingState } from '../components/ui/Feedback';
import { KpiStrip } from '../components/dashboard/KpiStrip';
import { DailyLeadsChart } from '../components/dashboard/DashboardChart';
import { DashboardFunnel } from '../components/dashboard/DashboardFunnel';
import { RecentLeadsTable } from '../components/dashboard/RecentLeadsTable';
import { buildDashboardMetrics, PERIOD_OPTIONS, periodStart, type PeriodKey } from '../components/dashboard/dashboard-data';
import { useLeadDirectory } from '../components/leads/useLeadDirectory';
import { apiToStatus } from '../schemas/lead.schema';
import { leadsService } from '../services/leads.service';
import { proposalsService, type ProposalApiResponse } from '../services/proposals.service';
import { activitiesService, type ActivityApiResponse } from '../services/activities.service';
import { getApiErrorStatus, getApiErrorMessage } from '../services/apiError';
import { leadDisplayStatus, type LeadRecord } from '../components/leads/lead-types';

const RECENT_LIMIT = 8;
const PROPOSAL_CONCURRENCY = 6;

/** Carrega propostas e atividades de cada lead com concorrência limitada. */
async function loadPerLead<T>(
  leadIds: number[],
  loader: (leadId: number) => Promise<T[]>,
): Promise<Map<number, T[]>> {
  const result = new Map<number, T[]>();
  let cursor = 0;

  async function worker() {
    while (cursor < leadIds.length) {
      const index = cursor;
      cursor += 1;
      const leadId = leadIds[index];
      try {
        result.set(leadId, await loader(leadId));
      } catch {
        result.set(leadId, []);
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(PROPOSAL_CONCURRENCY, leadIds.length) }, () => worker()),
  );
  return result;
}

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const directory = useLeadDirectory();

  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [proposalsByLead, setProposalsByLead] = useState<Map<number, ProposalApiResponse[]>>(new Map());
  const [activitiesByLead, setActivitiesByLead] = useState<Map<number, ActivityApiResponse[]>>(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [period, setPeriod] = useState<PeriodKey>('30d');
  const [ownerFilter, setOwnerFilter] = useState('all');

  const ownerOptions = useMemo(() => {
    const ids = new Set<number>();
    leads.forEach((lead) => {
      if (lead.user_id !== null) ids.add(lead.user_id);
    });
    return [
      { value: 'all', label: 'Todas as carteiras' },
      ...Array.from(ids).map((id) => ({
        value: String(id),
        label: directory.userName(id) ?? `Usuário #${id}`,
      })),
    ];
  }, [leads, directory]);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setError(null);

    leadsService
      .getAll()
      .then(async (data) => {
        const records: LeadRecord[] = data.map((lead) => ({
          ...lead,
          user_id: lead.user_id ?? null,
          statusExibido: apiToStatus[lead.status] ?? 'Novo',
        }));
        if (!isMounted) return;

        const recentIds = [...records]
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
          .slice(0, RECENT_LIMIT * 3)
          .map((lead) => lead.id);

        const [propMap, actMap] = await Promise.all([
          loadPerLead(recentIds, (id) => proposalsService.getByLeadId(id)),
          loadPerLead(recentIds, (id) => activitiesService.getByLeadId(id)),
        ]);
        if (!isMounted) return;

        setLeads(records);
        setProposalsByLead(propMap);
        setActivitiesByLead(actMap);
      })
      .catch((err) => {
        if (!isMounted) return;
        setError(
          getApiErrorStatus(err) === 403
            ? 'Você não tem permissão para visualizar o dashboard.'
            : getApiErrorMessage(err, 'Não foi possível carregar o dashboard. Tente novamente.'),
        );
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [reloadToken]);

  const handleRefresh = useCallback(() => setReloadToken((token) => token + 1), []);

  const companyName = useCallback(
    (companyId: number | null) =>
      directory.companyById(companyId)?.name ?? (companyId === null ? 'Sem empresa' : `Empresa #${companyId}`),
    [directory],
  );

  const ownerName = useCallback(
    (userId: number | null) => directory.userName(userId) ?? (userId === null ? 'Não atribuído' : `Usuário #${userId}`),
    [directory],
  );

  /** Leads do período (criação) e da carteira selecionada. */
  const periodLeads = useMemo(() => {
    const start = periodStart(period);
    return leads.filter((lead) => {
      if (period !== 'all' && start && new Date(lead.created_at) < start) return false;
      if (ownerFilter !== 'all' && String(lead.user_id) !== ownerFilter) return false;
      return true;
    });
  }, [leads, period, ownerFilter]);

  const metrics = useMemo(
    () => buildDashboardMetrics(periodLeads, proposalsByLead, activitiesByLead, directory.companies),
    [periodLeads, proposalsByLead, activitiesByLead, directory.companies],
  );

  const ownerLabel = ownerFilter === 'all' ? 'Todas as carteiras' : ownerName(Number(ownerFilter));

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-hidden p-5">
      {/* Cabeçalho + filtros */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-4">
        <div className="flex min-w-0 items-baseline gap-3">
          <h1 className="truncate text-[20px] font-semibold leading-7 text-ink">Dashboard</h1>
          <span className="shrink-0 text-[13px] text-ink-3">Responsável: {ownerLabel}</span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <SelectFilter
            label="Filtrar por carteira"
            value={ownerFilter}
            onValueChange={setOwnerFilter}
            options={ownerOptions}
            icon={<User className="size-3.5" aria-hidden />}
            className="w-[190px]"
          />
          <SelectFilter
            label="Período"
            value={period}
            onValueChange={(value) => setPeriod(value as PeriodKey)}
            options={PERIOD_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
            icon={<Calendar className="size-3.5" aria-hidden />}
            className="w-[168px]"
          />
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            className="flex h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-ink-2 transition-colors hover:bg-surface-hover hover:text-ink disabled:opacity-50"
          >
            <RefreshCw className={isLoading ? 'size-4 animate-spin' : 'size-4'} aria-hidden />
            Atualizar
          </button>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={handleRefresh} />
      ) : isLoading ? (
        <div className="flex min-h-0 flex-1 items-center justify-center rounded-lg border border-line bg-surface">
          <LoadingState message="Carregando dashboard..." />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto scroll-thin">
          <KpiStrip
            totalLeads={metrics.totalLeads}
            openLeads={metrics.openLeads}
            openValue={metrics.openValue}
            openAverage={metrics.openAverage}
            pendingProposalsCount={metrics.pendingProposalsCount}
            pendingProposalsLeads={metrics.pendingProposalsLeads}
            pendingProposalsValue={metrics.pendingProposalsValue}
            acceptedProposalsValue={metrics.acceptedProposalsValue}
          />

          <div className="grid h-[300px] shrink-0 grid-cols-[660px_516px] gap-4">
            <DailyLeadsChart buckets={metrics.chart.buckets} max={metrics.chart.max} />
            <DashboardFunnel
              funnel={metrics.funnel}
              openLeads={metrics.openLeads}
              results={metrics.results}
              totalLeads={metrics.totalLeads}
            />
          </div>

          <RecentLeadsTable
            leads={metrics.recentLeads}
            companyName={companyName}
            ownerName={ownerName}
            linkedCompanies={metrics.linkedCompanies}
            onSelect={(lead) => navigate('/leads', { state: { leadId: lead.id } })}
          />
        </div>
      )}
    </div>
  );
};

/** Mantém o tipo importado usado para o filtro de status quando chegarem leads filtrados. */
export { leadDisplayStatus };
