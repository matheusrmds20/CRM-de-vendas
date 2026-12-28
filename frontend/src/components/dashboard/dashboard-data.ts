import type { LeadRecord } from '../leads/lead-types';
import { leadDisplayStatus } from '../leads/lead-types';
import type { ProposalApiResponse } from '../../services/proposals.service';
import type { CompanyApiResponse } from '../../services/companies.service';
import type { ActivityApiResponse } from '../../services/activities.service';
import { CLOSED_STATUSES, FUNNEL_STAGE_STATUSES, type LeadStatus } from '../../constants/lead-status';

export type PeriodKey = '7d' | '30d' | '90d' | 'all';

export const PERIOD_OPTIONS: { value: PeriodKey; label: string; days: number | null }[] = [
  { value: '7d', label: 'Últimos 7 dias', days: 7 },
  { value: '30d', label: 'Últimos 30 dias', days: 30 },
  { value: '90d', label: 'Últimos 90 dias', days: 90 },
  { value: 'all', label: 'Todo o período', days: null },
];

export interface DashboardMetrics {
  totalLeads: number;
  openLeads: number;
  closedLeads: number;
  openValue: number;
  openAverage: number;
  pendingProposalsCount: number;
  pendingProposalsLeads: number;
  pendingProposalsValue: number;
  acceptedProposalsValue: number;
  funnel: { status: LeadStatus; count: number; share: number }[];
  results: { won: number; lost: number };
  recentLeads: LeadRecord[];
  chart: { buckets: { date: Date; count: number; isToday: boolean }[]; max: number };
  linkedCompanies: number;
  companyCounts: Map<number, number>;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86_400_000);
}

export function periodStart(key: PeriodKey, now = new Date()): Date | null {
  const days = PERIOD_OPTIONS.find((option) => option.value === key)?.days ?? null;
  if (days === null) return null;
  return addDays(startOfDay(now), -(days - 1));
}

/**
 * Constrói as métricas do dashboard a partir dos leads (já filtrados pelo
 * período e pela carteira) e das propostas/atividades por lead.
 *
 * Só existem endpoints de propostas por lead, por isso o chamador precisa
 * carregar as propostas de cada lead do período e passá-las aqui.
 */
export function buildDashboardMetrics(
  leads: LeadRecord[],
  proposalsByLead: Map<number, ProposalApiResponse[]>,
  _activitiesByLead: Map<number, ActivityApiResponse[]>,
  companies: CompanyApiResponse[],
  now = new Date(),
): DashboardMetrics {
  const active = leads.filter((lead) => lead.is_active);
  const open = active.filter((lead) => !CLOSED_STATUSES.includes(leadDisplayStatus(lead)));
  const closed = active.length - open.length;

  const openValue = open.reduce((sum, lead) => sum + Number(lead.estimated_value ?? 0), 0);
  const openAverage = open.length > 0 ? openValue / open.length : 0;

  const allProposals = Array.from(proposalsByLead.values()).flat();
  const pending = allProposals.filter((proposal) => proposal.status === 'pending');
  const accepted = allProposals.filter((proposal) => proposal.status === 'accepted');
  const pendingLeadIds = new Set(pending.map((proposal) => proposal.lead_id));

  const stageCounts = new Map<LeadStatus, number>();
  for (const lead of active) {
    const status = leadDisplayStatus(lead);
    stageCounts.set(status, (stageCounts.get(status) ?? 0) + 1);
  }
  const maxStage = Math.max(1, ...Array.from(stageCounts.values()));

  const funnel = FUNNEL_STAGE_STATUSES.map((status) => ({
    status,
    count: stageCounts.get(status) ?? 0,
    share: (stageCounts.get(status) ?? 0) / maxStage,
  }));

  const results = {
    won: stageCounts.get('Ganho') ?? 0,
    lost: stageCounts.get('Perdido') ?? 0,
  };

  const recentLeads = [...active]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 8);

  const companyCounts = new Map<number, number>();
  for (const lead of active) {
    if (lead.company_id !== null) {
      companyCounts.set(lead.company_id, (companyCounts.get(lead.company_id) ?? 0) + 1);
    }
  }
  const linkedCompanies = companies.filter((company) => companyCounts.has(company.id)).length;

  const chart = buildDailyBuckets(active, now);

  return {
    totalLeads: active.length,
    openLeads: open.length,
    closedLeads: closed,
    openValue,
    openAverage,
    pendingProposalsCount: pending.length,
    pendingProposalsLeads: pendingLeadIds.size,
    pendingProposalsValue: pending.reduce((sum, proposal) => sum + Number(proposal.value ?? 0), 0),
    acceptedProposalsValue: accepted.reduce((sum, proposal) => sum + Number(proposal.value ?? 0), 0),
    funnel,
    results,
    recentLeads,
    chart,
    linkedCompanies,
    companyCounts,
  };
}

function buildDailyBuckets(leads: LeadRecord[], now: Date) {
  const today = startOfDay(now);
  const first = leads.reduce<Date | null>((min, lead) => {
    const created = startOfDay(new Date(lead.created_at));
    return min === null || created < min ? created : min;
  }, null);

  const rangeStart = first && daysBetween(first, today) <= 29 ? first : addDays(today, -29);
  const days = Math.min(30, Math.max(1, daysBetween(rangeStart, today) + 1));

  const buckets: { date: Date; count: number; isToday: boolean }[] = [];
  for (let index = 0; index < days; index += 1) {
    const date = addDays(rangeStart, index);
    buckets.push({ date, count: 0, isToday: date.getTime() === today.getTime() });
  }

  for (const lead of leads) {
    const index = daysBetween(rangeStart, new Date(lead.created_at));
    if (index >= 0 && index < buckets.length) buckets[index].count += 1;
  }

  const max = Math.max(1, ...buckets.map((bucket) => bucket.count));
  return { buckets, max };
}
