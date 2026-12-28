import { useEffect, useMemo, useState } from 'react';
import { leadsService, type LeadApiResponse } from '../../services/leads.service';
import { usersService } from '../../services/users.service';
import {
  activitiesService,
  type ActivityApiResponse,
  type ActivityTypeApi,
} from '../../services/activities.service';
import type { UserResponse } from '../../services/auth.service';
import { apiToStatus } from '../../schemas/lead.schema';
import { leadDisplayStatus, type LeadRecord } from '../leads/lead-types';
import { formatShortDateTime } from './company-format';

export interface CompanyLeadRow extends LeadRecord {
  /** Etapa exibida (uma das seis; o backend ainda devolve só quatro). */
  stage: string;
}

export interface CompanyActivityRow {
  id: number;
  type: ActivityTypeApi;
  typeLabel: string;
  description: string;
  author: string;
  when: string;
}

const ACTIVITY_TYPE_LABELS: Record<ActivityTypeApi, string> = {
  call: 'Ligação',
  meeting: 'Reunião',
  email: 'E-mail enviado',
  whatsapp: 'WhatsApp',
  other: 'Outro',
};

const ACTIVITY_CONCURRENCY = 6;

export interface CompanyDirectory {
  leads: LeadRecord[];
  leadsByCompany: Map<number, CompanyLeadRow[]>;
  activitiesByCompany: Map<number, CompanyActivityRow[]>;
  isLoading: boolean;
  /** Falha ao carregar leads/atividades; a lista de contas continua utilizável sem eles. */
  leadsError: string | null;
  userName: (id: number | null | undefined) => string | undefined;
  reload: () => void;
}

function toRecord(lead: LeadApiResponse): LeadRecord {
  return {
    ...lead,
    user_id: lead.user_id ?? null,
    statusExibido: apiToStatus[lead.status] ?? 'Novo',
  };
}

/**
 * Dados do painel de leitura por empresa. A API não tem endpoint por empresa,
 * então leads e atividades são agregados no cliente: `GET /leads` e, para
 * cada lead com empresa, `GET /activities/lead_id/{id}` (concorrência 6).
 */
export function useCompanyDirectory(): CompanyDirectory {
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [activities, setActivities] = useState<ActivityApiResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [leadsError, setLeadsError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setLeadsError(null);

    Promise.all([leadsService.getAll(), usersService.getAll().catch(() => [] as UserResponse[])])
      .then(async ([leadData, userList]) => {
        if (!isMounted) return;
        setUsers(userList);

        const records = leadData.map(toRecord);
        setLeads(records);

        const companyLeadIds = records
          .filter((lead) => lead.company_id !== null)
          .map((lead) => lead.id);

        const collected: ActivityApiResponse[] = [];
        let cursor = 0;

        async function worker() {
          while (cursor < companyLeadIds.length) {
            const index = cursor;
            cursor += 1;
            try {
              const list = await activitiesService.getByLeadId(companyLeadIds[index]);
              collected.push(...list);
            } catch {
              // Um lead sem permissão de leitura de atividades não bloqueia os demais.
            }
          }
        }

        await Promise.all(
          Array.from({ length: Math.min(ACTIVITY_CONCURRENCY, companyLeadIds.length) }, () =>
            worker(),
          ),
        );
        if (isMounted) setActivities(collected);
      })
      .catch(() => {
        if (!isMounted) return;
        setLeadsError('Não foi possível carregar os leads das empresas.');
        setLeads([]);
        setActivities([]);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [reloadToken]);

  const userName = (id: number | null | undefined) =>
    id === null || id === undefined ? undefined : users.find((u) => u.id === id)?.username;

  const leadsByCompany = useMemo(() => {
    const map = new Map<number, CompanyLeadRow[]>();
    for (const lead of leads) {
      if (lead.company_id === null) continue;
      const list = map.get(lead.company_id) ?? [];
      list.push({ ...lead, stage: leadDisplayStatus(lead) });
      map.set(lead.company_id, list);
    }
    return map;
  }, [leads]);

  const activitiesByCompany = useMemo(() => {
    const leadById = new Map(leads.map((lead) => [lead.id, lead]));
    const userById = new Map(users.map((user) => [user.id, user.username]));
    const grouped = new Map<number, (CompanyActivityRow & { sortKey: number })[]>();

    for (const activity of activities) {
      const lead = leadById.get(activity.lead_id);
      if (!lead || lead.company_id === null) continue;
      const list = grouped.get(lead.company_id) ?? [];
      const when = activity.done_at ?? activity.created_at;
      list.push({
        id: activity.id,
        type: activity.activity_type,
        typeLabel: ACTIVITY_TYPE_LABELS[activity.activity_type] ?? 'Outro',
        description: activity.description,
        author: userById.get(activity.user_id) ?? 'Usuário',
        when: formatShortDateTime(when),
        sortKey: new Date(when).getTime(),
      });
      grouped.set(lead.company_id, list);
    }

    const result = new Map<number, CompanyActivityRow[]>();
    for (const [companyId, list] of grouped) {
      result.set(
        companyId,
        list
          .sort((a, b) => b.sortKey - a.sortKey)
          .map(({ sortKey: _sortKey, ...row }) => row),
      );
    }
    return result;
  }, [leads, activities, users]);

  return {
    leads,
    leadsByCompany,
    activitiesByCompany,
    isLoading,
    leadsError,
    userName,
    reload: () => setReloadToken((token) => token + 1),
  };
}
